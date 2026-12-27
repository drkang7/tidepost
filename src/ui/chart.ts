import {type Point,bearing,clamp,degrees,distance,heading,local,meters,rng,shift,TAU} from '../core/math'
import {type Voyage,type Mark,type Destination,destination} from '../core/voyage'
import {portCourse,route,safePoint} from '../core/navigation'
import {completed} from '../core/archive'
import {EDGE,ports,relics,home} from '../content/world'
import {reefs,wonders} from '../content/shoals'
import {icon,strokes,wings} from './icons'
import {button,tool,tag,numeral,postmark,esc} from './dom'
import story from '../content/story.json'
import {postage} from './letters'

const dot=(n:number)=>n.toFixed(1)
const pt=(p:Point)=>dot(p.x)+' '+dot(p.z)
const roundLine=(xy:Point[])=>'M'+xy.map(pt).join('L')
const color:Record<Mark,string>={port:'#be4d35',reef:'#946329',wonder:'#654885',relic:'#865736',pin:'#c03e32'}
function glyph(id:string,x:number,y:number,r:number,c='currentColor'){
  return `<g stroke="${c}" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" transform="translate(${x-r},${y-r}) scale(${r/12})"><path d="${strokes[id]}" fill="none"/></g>`
}
function headland(index:number,x:number,z:number,base:number){
  const random=rng(index*873+2463)
  const radius=base*(1.08+random()*.33)
  const control=Array.from({length:19},(_,i)=>shift({x,z},i/19*TAU,radius*(1+random()*.35)))
  const line=(r:number,dx=0,dz=0)=>{
    const list=control.map(p=>({x:x+(p.x-x)*r+dx,z:z+(p.z-z)*r+dz}))
    return roundLine(list)+'Z'
  }
  return `<g class="map-land"><path d="${line(1.48)}" stroke="#216b72" stroke-width="1.3" fill="none" opacity=".37"/>
    <path d="${line(1.29)}" stroke="#51968b" stroke-width="1.5" fill="#6ab09d" fill-opacity=".24" />
    <path d="${line(1.04,0,4)}" fill="#64908b" stroke="#2f7774" stroke-width="1.6"/>
    <path d="${line(1)}" stroke="#6f7b60" fill="#edd89e" stroke-width="2"/>
    <path d="${line(.76,-2,-4)}" stroke="#72825c" stroke-width="1" fill="#9fb081"/></g>`
}

function rose(x:number,z:number){
  return `<g class="wind-rose" transform="translate(${x},${z})" stroke="#24666a" stroke-width="1.6" fill="none">
    <circle r="67"/><circle r="49"/><circle r="44" stroke-dasharray="2 5"/>
    ${Array.from({length:8},(_,i)=>`<g transform="rotate(${i*45}) scale(${i%2?.63:1})">
      <path d="M-12-12L0-73 12-12 0 0Z" fill="#f2e7c3"/>
      <path d="M-12-12L0-73 0 0Z" fill="${i===0?'#b84936':'#367679'}" />
    </g>`).join('')}
    <circle r="8.5" fill="#ead6a3"/>
    <text y="-81" font-size="24" stroke="none" fill="#124c5a" font-family="TideRoman" text-anchor="middle">N</text>
  </g>`
}
function waves(){
  const r=rng(715)
  let s=''
  for(let i=0;i<137;i++){
    const n=2+Math.floor(r()*5)
    const x=Math.round(r()*1220-610),z=Math.round(r()*1190-600)
    if([...reefs,...ports,...wonders].some(p=>distance({x,z},p)<84))continue
    s+=`<path d="M${x} ${z}${'q5 5 10 0t10 0'.repeat(n)}" opacity="${.25+r()*.55}"/>`
  }
  return `<g stroke="#377978" stroke-width="2.2" fill="none" opacity=".4">${s}</g>`
}
const chartBackground=`<defs>
  <pattern id="gridFine" width="50" height="50" patternUnits="userSpaceOnUse"><path d="M50 0H0V50" stroke="#35776f" opacity=".13" stroke-width="2" fill="none"/></pattern>
  <pattern id="gridThick" width="200" height="200" patternUnits="userSpaceOnUse"><path d="M200 0H0V200" stroke="#286760" opacity=".17" stroke-width="3" fill="none"/></pattern>
  <radialGradient id="blueSlip"><stop offset=".15" stop-color="#cae4cf"/><stop offset=".75" stop-color="#a8d0c4"/><stop offset="1" stop-color="#94bdb4"/></radialGradient>
</defs>
<rect x="-1500" y="-1500" width="3000" height="3000" fill="url(#blueSlip)"/>
<rect x="-1500" y="-1500" width="3000" height="3000" fill="url(#gridFine)"/>
<rect x="-1500" y="-1500" width="3000" height="3000" fill="url(#gridThick)"/>
<circle r="${EDGE}" fill="#e6edcd" fill-opacity=".17" stroke="#397570" stroke-dasharray="11 11" stroke-width="1.65"/>
<circle r="${EDGE+9}" stroke="#397570" stroke-width="1.16" fill="none" opacity=".46"/>
${waves()}${rose(468,456)}
<g opacity=".22" stroke="#447371" stroke-width="1.2">
  ${Array.from({length:12},(_,i)=>`<path d="M468 456l0 -2300" transform="rotate(${i*30} 468 456)"/>`).join('')}
</g>
<g font-family="TideRoman" text-anchor="middle" fill="#22515e" opacity=".48" font-size="25" letter-spacing="10">
 <text x="-73" y="-503">NORTH SEA</text><text x="-61" y="510">LETTER BAY</text>
</g>
${ports.map((p,i)=>headland(i,p.x,p.z,p.radius)).join('')}
${reefs.map((p,i)=>headland(i+131,p.x,p.z,p.radius+4)).join('')}`
type Layer='port'|'reef'|'wonder'|'relic'
const categories:[Layer,string,string][]=[['port','邮站','home'],['reef','小礁','anchor'],['wonder','奇遇','stars'],['relic','漂流物','bottle']]
function lookup(kind:Mark,i:number){
  return kind==='port'?ports[i]:kind==='relic'?relics[i]:kind==='reef'?reefs[i]:wonders[i]
}

export class Chart {
  selected:Destination
  layer:Layer='port'
  zoom=1
  cx=0
  cz=0
  oldX=0;oldY=0;dragging=false
  drag=0
  constructor(public v:Voyage) {
    this.selected=v.guide??v.storyTarget()??destination('port',6)
    if(this.selected.kind!=='pin')this.layer=this.selected.kind
  }
  get point(){return this.selected.point}
  get stops(){
    return this.selected.kind==='port'?portCourse(this.v.boat,ports[this.selected.index]).stops:route(this.v.boat,this.point)
  }
  get viewBox(){
    const r=628/this.zoom
    return `${this.cx-r} ${this.cz-r} ${r*2} ${r*2}`
  }
  setZoom(z:number,focus?:Point){
    const origin={x:this.cx,z:this.cz}
    const dest=focus??this.point
    const v=clamp(z,1,3.4),old=this.zoom
    this.zoom=v
    if(v>old){
      this.cx+=(dest.x-origin.x)*(1-old/v)
      this.cz+=(dest.z-origin.z)*(1-old/v)
    }
    this.bound()
  }
  bound(){
    const d=678-628/this.zoom
    this.cx=clamp(this.cx,-d,d);this.cz=clamp(this.cz,-d,d)
    if(this.zoom===1)this.cx=this.cz=0
  }
  choose(layer:Layer,index:number){
    this.selected=destination(layer,index)
    this.layer=layer
  }
  private badge(d:Destination,chosen:boolean,known:boolean,label:string,ico:string,special=false){
    const p=d.kind==='pin'?d.point:lookup(d.kind,d.index)
    const c=chosen?'#bc412e':special?'#134a54':known?'#477d70':color[d.kind]
    const d0=d.kind==='port'?31:special?23:20
    const f=(chosen?1.16:1)*Math.pow(this.zoom,-.58)
    const r=d0*f,scale=clamp(1/this.zoom**.55,.59,1)
    const name=d.kind==='port'||chosen
    const above=p.z>330||(d.kind==='port'&&d.index===6)
    const dy=above?-(r+50*scale):r+(d.kind==='port'?13:10)*scale
    return `<g class="map-symbol ${chosen?'selected':''}" transform="translate(${p.x},${p.z})" data-act="select-${d.kind}-${d.index}" role="button" tabindex="0" aria-label="${esc(label)}">
     <circle r="${Math.max(42/this.zoom,d0*1.23*scale)}" fill="transparent"/>
     ${chosen?`<circle class="float-ring" r="${r+7}" fill="none" stroke="#b84f36" stroke-width="2.6" stroke-dasharray="6 8"/>`:''}
     <circle cy="3" r="${r}" fill="#315f5b91"/>
     <circle r="${r}" stroke-width="2.65" stroke="#f3edd5" fill="${c}"/>
     ${glyph(ico,0,0,r*.64,'#fff6de')}
     ${name?`<g transform="translate(0,${dy}) scale(${scale})">
       <rect x="${-label.length*15-11}" width="${label.length*30+22}" height="41" rx="8" fill="${chosen?c:'#f6efd7'}" stroke="#25505847" stroke-width="1.5"/>
       <text text-anchor="middle" font-size="27" font-family="TideSerif,serif" font-weight="700" fill="${chosen?'#fff8e6':'#173e47'}" letter-spacing="2" y="30">${esc(label)}</text>
     </g>`:''}
   </g>`
  }
  private points(){
    const v=this.v,s=v.data
    const selected=(m:Mark,i:number)=>this.selected.kind===m&&this.selected.index===i
    const layer=this.layer
    const secondary=layer==='relic'?relics.map((p,i)=>this.badge(destination('relic',i),selected('relic',i),s.relics.includes(i),s.relics.includes(i)?p.name:'漂流物',s.relics.includes(i)?'check':p.kind)).join(''):
      layer==='reef'?reefs.map((p,i)=>this.badge(destination('reef',i),selected('reef',i),s.reefs.includes(i),p.name,s.reefs.includes(i)?'check':p.icon)).join(''):
      layer==='wonder'?wonders.map((p,i)=>this.badge(destination('wonder',i),selected('wonder',i),s.photos.includes(i),p.name,s.photos.includes(i)?'check':p.icon)).join(''):''
    const stations=ports.map((p,i)=>layer==='port'||selected('port',i)?this.badge(destination('port',i),selected('port',i),i<completed(s),p.name,i<completed(s)?'check':p.id,i===s.leg):
       `<g transform="translate(${p.x},${p.z})" fill="#1e5355">${glyph(p.id,0,0,18,'#204f54')}</g>`).join('')
    const trip=[home,...ports.slice(0,s.leg)]
    const past=trip.length<2?'':`<path d="${roundLine(trip)}" stroke="#2d796c" stroke-width="3.1" stroke-dasharray="4 9" stroke-linecap="round" fill="none" opacity=".73"/>`
    const pin=this.selected.kind==='pin'?this.badge(this.selected,true,false,'自定航标','flag'):''
    const path=roundLine([v.boat,...this.stops])
    return `${past}<path d="${path}" fill="none" stroke="#ffefbf" stroke-width="9" opacity=".93"/><path d="${path}" fill="none" class="chart-line" stroke="#b2422a" stroke-linecap="round" stroke-width="4.8" stroke-dasharray="12 13"/>
      ${stations}${secondary}${pin}
      <g transform="translate(${v.boat.x},${v.boat.z}) rotate(${degrees(v.boat.yaw)}) scale(${1/Math.sqrt(this.zoom)})" pointer-events="none">
        <circle r="25" fill="#ffedb7" stroke="#e5a757" stroke-width="2"/>
        <path d="M0-29l16 45L0 10 -16 16Z" stroke="#fff9df" stroke-width="4" fill="#14415a" stroke-linejoin="round"/>
      </g>`
  }
  private details(){
    const {kind,index:i,point:p}=this.selected,s=this.v.data
    const port=kind==='port'?ports[i]:null
    const visited=port?i<completed(s):false
    const found=s.relics.includes(i)
    const title=kind==='relic'&&!found?'未拾取的漂流物':this.selected.name
    const desc=port?visited?('已投递《'+story.letters[i].title+'》'):i===s.leg?'本次送给'+story.letters[i].to+'。驶向码头外侧的金圈。':'邮路第 '+(i+1)+' 站。可以提前去看看，等轮到这里再投信。':
      kind==='reef'?s.reefs.includes(i)?reefs[i].line:'到近处鸣一声汽笛，回应礁石上留下的信号。':
      kind==='relic'?found?relics[i].text:'靠近发着微光的小物件，邮票会帮你收好。':
      kind==='wonder'?wonders[i].desc+(s.photos.includes(i)?' 已留影。':' 进入海域后可开启相机。'):'已避开陆地并标出通往这里的安全航线。'
    const badge=port?visited?postmark(port):postage(port):icon(kind==='pin'?'flag':kind==='relic'?relics[i].kind:kind==='reef'?reefs[i].icon:wonders[i].icon,49,1.3)
    const trip=[this.v.boat,...this.stops]
    const length=trip.slice(1).reduce((n,p,j)=>n+distance(trip[j],p),0)
    return `<section class="map-description"><div class="destination-icon">${badge}</div><div class="chart-name">
       ${tag(port?'邮站  /  '+numeral(i+1):kind==='reef'?'应答小礁':kind==='relic'?'漂流物':kind==='wonder'?'海上奇遇':'临时目的地')}
       <h3>${title}</h3>
       <p>${desc}</p>
     </div><div class="map-numbers"><b>${icon('compass',17)} ${heading(bearing(this.v.boat,p))}</b><i></i><b>${icon('arrow',18)} ${meters(length)}</b></div>
     <div class="map-action">
       ${button('sailHere','自动领航','helm','solid-btn')}
       ${button('pinHere','只标记','flag','line-btn')}
       ${this.v.target?button('returnRoute','回到当前邮路','letter','link-btn'):button('clearPin','清除航标','close','link-btn')}
     </div>
    </section>`
  }
  render(){
    return `<section class="chart-sheet" role="dialog" aria-label="群岛海图">
      <header class="sheet-head">
        <div class="hgroup">${icon('map',29,1.55)}<div>${tag('TIDAL ARCHIPELAGO')}<h2>群岛海图</h2></div></div>
        <div class="map-filters">
         ${categories.map(([m,label,id])=>`<button type="button" class="choice ${m===this.layer?'chosen':''}" data-act="layer-${m}" aria-pressed="${m===this.layer}">${icon(id,17)}${label}</button>`).join('')}
        </div>${tool('close','收起海图','close','dark','M')}
      </header>
      <div class="chart-inner"><div class="map-space">
        <svg id="atlas" xmlns="http://www.w3.org/2000/svg" viewBox="${this.viewBox}" preserveAspectRatio="xMidYMid meet">
          ${chartBackground}${this.points()}
        </svg>
        <div class="map-fold"></div>
        <div class="chart-key">${icon('arrowhead',14)} 鹭鸶号</div>
        <div class="chart-buttons">
          ${tool('chart-plus','放大','plus','light')+tool('chart-minus','缩小','minus','light')+tool('chart-center','查看全图','focus','light')}
        </div>
      </div>
      ${this.details()}</div></section>`
  }
  bind(redraw:()=>void){
    const node=document.getElementById('atlas') as unknown as SVGSVGElement
    const point=(e:PointerEvent|MouseEvent|WheelEvent)=>{
      const vp=new DOMPoint(e.clientX,e.clientY).matrixTransform(node.getScreenCTM()!.inverse())
      return {x:vp.x,z:vp.y}
    }
    const update=()=>node.setAttribute('viewBox',this.viewBox)
    node.addEventListener('wheel',e=>{
      e.preventDefault()
      this.setZoom(this.zoom*(e.deltaY>0?.83:1.2),point(e))
      update()
    },{passive:false})
    node.addEventListener('pointerdown',e=>{
      this.drag=0;this.oldX=e.clientX;this.oldY=e.clientY;this.dragging=true
      if(!(e.target as Element).closest('.map-symbol'))node.setPointerCapture(e.pointerId)
    })
    node.addEventListener('pointermove',e=>{
      if(!this.dragging||!e.buttons)return
      const dx=e.clientX-this.oldX,dy=e.clientY-this.oldY
      this.oldX=e.clientX;this.oldY=e.clientY
      this.drag+=Math.abs(dx)+Math.abs(dy)
      if(this.drag<4)return
      const k=node.getScreenCTM()!.a
      this.cx-=dx/k;this.cz-=dy/k;this.bound();update()
    })
    node.addEventListener('pointerup',()=>{this.dragging=false})
    node.addEventListener('pointercancel',()=>{this.dragging=false})
    node.addEventListener('click',e=>{
      if(this.drag>6&&e.detail>0){e.stopPropagation();return}
      if((e.target as Element).closest('.map-symbol'))return
      e.stopPropagation()
      this.selected=destination('pin',0,point(e))
      redraw()
    })
    node.querySelectorAll<SVGElement>('[data-act]').forEach(n=>n.addEventListener('keydown',e=>{
      if(e.key==='Enter'||e.key===' '){e.preventDefault();e.stopPropagation();n.dispatchEvent(new MouseEvent('click',{bubbles:true}))}
    }))
  }
}
