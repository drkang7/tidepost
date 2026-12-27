import type {Voyage} from '../core/voyage'
import {type Stage} from '../view/stage'
import {bearing,clamp,clockText,degrees,delta,distance,heading,meters,RAD,wrap} from '../core/math'
import {type Settings} from '../core/archive'
import {touchMode} from '../core/input'
import {ports} from '../content/world'
import {reefs,wonders} from '../content/shoals'
import {el,button,tool,updateText,keycap,numeral,esc} from './dom'
import {icon,wings} from './icons'
import story from '../content/story.json'
const bearingLabels=['北','东北','东','东南','南','西南','西','西北']
const denseLabels=['N','NE','E','SE','S','SW','W','NW']
function compassHTML(){
  const five=12
  const marks=Array.from({length:109},(_,i)=>{
    const angle=(i-18)*5
    const isStar=angle%45===0
    const label=denseLabels[wrap(angle/45,8)]
    return `<i class="${isStar?'pole':angle%15===0?'mid':''}" style="left:${angle*five/5}px">${isStar?`<span>${label}</span>`:''}</i>`
  }).join('')
  return `<div class="bearing" aria-hidden="true"><div class="bearing-belt"><div class="tape" id="tape">${marks}</div>
   <i id="bearing-way"></i></div><span class="pin"></span><b id="azimuth"></b></div>`
}
function gauge(){
  const l=160
  const ticks=Array.from({length:37},(_,i)=>`<path d="M80 13v${i%6?4:8}" transform="rotate(${i*6-108},80,80)" opacity="${i%6?.5:.92}"/>`).join('')
  return `<svg aria-hidden="true" class="knot-dial" viewBox="0 0 160 160" fill="none" stroke="currentColor">
       <path d="M11.52 102.25A72 72 0 1 1 148.48 102.25" opacity=".35" stroke-width="2"/>
       <path id="power" d="M11.52 102.25A72 72 0 1 1 148.48 102.25" stroke="var(--gold)" stroke-width="4" stroke-linecap="round" pathLength="100" stroke-dasharray="100" stroke-dashoffset="100"/>
       <g stroke-width="1.6">${ticks}</g>
  </svg>`
}
export function hud(v:Voyage,s:Settings){
  const touch=touchMode(s)
  return `<section class="hud ${touch?'touch':''} ${s.contrast?'contrast':''} ${s.guidance?'':'no-hints'}" id="hud">
    <div class="top-shade"></div><div class="bottom-shade"></div>
    <div class="quest"><button data-act="route" id="quest" aria-label="查看当前邮路">
      <span class="quest-art">${wings}</span>
      <span class="quest-info"><span class="quest-tag" id="mission"></span><strong id="route-name"></strong></span>
      ${icon('next',17)}</button>
      <span class="ticket-tail" id="receiver"></span></div>
    ${compassHTML()}
    <nav class="hud-tools">
      ${v.isOpen?tool('almanac','天色与灯会','sun','light'):''}
      ${tool('map','海图','map','light','M')}
      ${tool('journal','邮差手记','book','light','J')}
      ${tool('photo','拍明信片','camera','light','P')}
      ${tool('menu','暂停','pause','light','Esc')}
    </nav>
    <div id="marker" class="nav-marker" aria-hidden="true">
      <div><span id="marker-name"></span><b id="marker-distance"></b></div>
      <i>${icon('arrowhead',17,1.7)}</i>
    </div>
    <div class="seastate">
      <div class="gauge">${gauge()}<span id="speed">0</span><small>kn</small><b id="engine"></b></div>
      <div class="readings"><span id="weather">${icon('sun',17)}</span><b id="clock">16:00</b></div>
    </div>
    <div class="action-area"><div id="nearby" aria-live="polite"></div><div class="pilot-line" id="pilot-line"></div></div>
    <div class="foot-guides">
      <div class="drive-guide">
        <span>${keycap('W')}${keycap('S')} 前进 / 倒车</span>
        <span>${keycap('A')}${keycap('D')} 转舵</span>
        <span>${keycap('Shift')} 加速</span>
        <span>${keycap('X')} 刹停</span>
      </div>
      <div class="ship-tools">
        ${button('pet','摸摸邮票','cat','ship-tool','T')}
        ${button('camera','视角','focus','ship-tool','C')}
        ${button('horn','鸣笛','horn','ship-tool','␣')}
        <button id="pilot" data-act="auto" class="ship-tool" aria-label="自动领航">${icon('compass',21)}<span>自动领航</span>${keycap('R')}</button>
      </div>
    </div>
    ${touch?`<div class="touch-wheel active-pointer" data-stick="wheel"><span>${icon('ship',25)}</span><i></i></div>
     <div class="touch-controls active-pointer">
       <button type="button" class="tool light" aria-label="刹停" data-press="brake">刹停</button>
       <button type="button" class="tool light" aria-label="加速" data-press="boost">${icon('up',21)}加速</button>
     </div>`:''}
  </section>`
}
/** Mutate the live HUD in place. Motion and clock ticks preserve focus. */
export class HUD {
  private last=''
  private card=''
  private ding=''
  private weather=''
  private knots=''
  private nodes=new Map<string,HTMLElement>()
  private node=(id:string)=>{
    let e=this.nodes.get(id)
    if(!e){e=el(id);this.nodes.set(id,e)}
    return e
  }
  private text=(id:string,value:string)=>updateText(this.node(id),value)
  update(stage:Stage,v:Voyage,s:Settings){
    const p=this.node
    p('hud').classList.toggle('bridge',stage.lens.mode===3)
    const g=v.guide,b=v.boat
    const auto=!!v.course
    const key=[v.data.leg,g?.kind,g?.index,auto,s.guidance].join('-')
    if(key!==this.last){
      this.last=key
      const main=!!v.target&&g?.kind==='port'&&g.index===v.data.leg
      this.text('mission',main?`第 ${numeral(v.data.leg+1)} 封  /  07`:g?'航行目的地':'七站邮路已完成')
      this.text('route-name',g?.name??'自由航行')
      this.text('receiver',main?('收件人　'+story.letters[v.data.leg].to):v.target?'待送往 '+v.target.name:'沿海图寻找奇遇')
      p('hud').classList.toggle('pilot-on',auto)
      p('pilot').classList.toggle('on',auto)
      updateText(p('pilot').querySelector('span'),auto?'收回领航':'自动领航')
      p('pilot').setAttribute('aria-label',auto?'收回领航':'自动领航')
      this.text('pilot-line',auto?'自动领航中 · 转舵即可接管':'')
    }
    const compass=wrap(-b.yaw/RAD,360)
    p('tape').style.transform=`translate3d(${-compass*2.4}px,0,0)`
    this.text('azimuth',heading(b.yaw))
    const next=v.guidedPoint
    p('bearing-way').hidden=!g||!s.guidance
    const near=v.near
    const dockTarget=near&&g?.kind==='port'&&ports[g.index]===near
    p('marker').hidden=!next||!g||!s.guidance||!!dockTarget
    if(g&&next&&s.guidance){
      const offset=delta(b.yaw,bearing(b,next))/RAD
      p('bearing-way').style.transform=`translate3d(${clamp(offset,-82,82)*2.4}px,0,0) rotate(45deg)`
      if(!dockTarget){
        const isTurn=distance(next,g.point)>6&&v.course&&v.goalDistance>50
        const tip=isTurn?next:g.point
        const point=stage.project(tip,isTurn?2.3:g.kind==='port'?6.3:3.2)
        // Perspective projection reverses x behind the eye. Use the camera,
        // which can face astern, for the edge marker. The compass follows the bow.
        const angle=point.behind?.5-point.x:point.x-.5
        const edge=point.behind||point.x<.09||point.x>.91
        const px=point.behind?(angle>0?.92:.08):clamp(point.x,.09,.91)
        const py=edge?.485:clamp(point.y,.295,.64)
        const mark=p('marker')
        mark.style.left=px*100+'%'
        mark.style.top=py*100+'%'
        mark.classList.toggle('edge',edge)
        mark.style.setProperty('--ack',edge?(angle<0?'-90deg':'90deg'):'180deg')
        this.text('marker-name',isTurn?'转向点':g.name)
        this.text('marker-distance',meters(distance(b,tip)))
      }
    }
    const speed=Math.abs(b.speed)*1.94384
    const knots=speed.toFixed(1)
    if(knots!==this.knots){
      this.knots=knots
      this.text('speed',knots)
      p('power').setAttribute('stroke-dashoffset',String(100-clamp(speed/35)*100))
    }
    this.text('engine',b.speed<-.06?'倒车':b.speed<.1?'停船':b.speed>13.25?'全速':'航行')
    const sky=v.wind>.22?'storm':stage.sea.light.night>.4?'moon':'sun'
    if(sky!==this.weather){
      this.weather=sky
      p('weather').innerHTML=icon(sky,17)
    }
    this.text('clock',clockText(v.day))
    const n=near&&!auto?near:null
    const reef=v.nearbyReef
    const atWonder=v.wonder>=0 && distance(b,wonders[v.wonder])<44
    const interaction=n?'port'+n.id:reef!==-1&&!v.data.reefs.includes(reef)?'horn'+reef:atWonder&&!v.data.photos.includes(v.wonder)?'snap'+v.wonder:''
    if(this.card!==interaction){
      this.card=interaction
      const prompt=p('nearby')
      prompt.innerHTML=!interaction?'':n?button('interact','靠泊 · '+n.name,'anchor','mooring','E'):reef!==-1?
        button('horn','鸣笛回应 · '+reefs[reef].name,'horn','mooring','␣'):
        button('photo','拍下 · '+wonders[v.wonder].name,'camera','mooring','P')
    }
  }
}
