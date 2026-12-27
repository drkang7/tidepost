import { clamp } from '../core/math'
import { icon, wings } from '../ui/icons'
import { exactTime } from './duel'
import { ReviewChart, position } from './reviewChart'
import { breakdown, currentLeg, type ReviewSource, type Leg, type ReviewBoat, type Period } from './reviewData'

const btn=(id:string,text:string,glyph='',label=text)=>`<button type="button" class="rg-button rg-log-${id}" data-act="regatta:log-${id}" aria-label="${label}">${glyph?icon(glyph,18):''}${text}</button>`
const sec=(n:number)=>(n/1000).toFixed(3)
function row(boat:ReviewBoat,p:Period,other=false){
  return `<tr class="${other?'rg-log-rival':''}">
    <th scope="row"><i></i>${boat.label}</th><td>${sec(p.duration)}</td><td>${sec(p.to)}</td>
  </tr>`
}
function difference(n:number,total=false){
  const what=n===0?'持平':n>0?total?'落后':'慢':total?'领先':'快'
  return `<td class="${n>0?'rg-later':n<0?'rg-earlier':''}"><span>${what}</span> ${sec(Math.abs(n))}</td>`
}
function numbers(source:ReviewSource,l:Leg){
  const compare=source.other&&l.reference&&l.delta!==undefined&&l.gap!==undefined?
    row(source.other,l.reference,true)+`<tr><th scope="row">差距</th>${difference(l.delta)}${difference(l.gap,true)}</tr>`:''
  const large=(l.reference?.to??0)>=1e6||l.main.to>=1e6
  return `<table class="${large?'rg-log-many':''}" aria-label="${l.name}用时，以秒为单位">
    <thead><tr><th scope="col">船影</th><th scope="col">本段 / 秒</th><th scope="col">累计 / 秒</th></tr></thead>
    <tbody>${row(source.primary,l.main)}${compare}</tbody>
  </table>`
}
const buttonFor=(id:string)=>'[data-act="regatta:log-'+id+'"]'
type MapState={sheet:ReturnType<ReviewChart['draw']>['chart'];mine:SVGGElement;other:SVGGElement|null}
type Clock={end:number;hold?:number}

/** An opt-in replay. It owns no timers, renderer or storage and never
 * touches the driving boat. Both markers always use the same race clock. */
export class Review {
  private data:ReturnType<typeof breakdown>
  private map:ReviewChart
  private shown!:MapState
  private focus=false
  private index=-1
  private ms=0
  private clock?:Clock
  private slider:HTMLInputElement
  private readout:HTMLElement
  private play:HTMLButtonElement
  private panel:HTMLElement
  constructor(root:HTMLElement,private source:ReviewSource){
    this.data=breakdown(source)
    this.map=new ReviewChart(source)
    const {duration,loss,gain,missed,first}=this.data
    const jump=(id:string,i:number,text:string)=>i<0?'':btn(id,text,'',text+'，'+this.data.legs[i].name)
    const shortcuts=jump('missed',missed,'看漏门')+jump('loss',loss,'丢时最多')+jump('gain',gain,'省时最多')
    root.innerHTML=`<div class="rg-curtain active-pointer">
      <section class="rg-paper rg-review" role="dialog" aria-label="航迹复盘，${source.track.name}">
        <div class="rg-airmail"></div>
        <header><div><p class="rg-kicker">${wings} TIDEPOST · LOG</p><h2>航迹复盘 <small>${source.track.name}</small></h2></div>
          <button class="rg-link" data-act="regatta:log-back">${icon('back',18)}返回约赛</button>
        </header>
        <div class="rg-log-player">
          <div class="rg-log-map"></div>
          <div class="rg-log-range"><span></span>
            <input aria-label="航迹回放时间" type="range" min="0" max="${duration}" step="1">
            <span>${exactTime(duration)}</span>
          </div>
          <div class="rg-log-tools">${btn('play','播放','play')}${btn('section','重看本段','reset')}${btn('zoom','放大本段','focus')}</div>
        </div>
        <div class="rg-log-notes">
          <div class="rg-log-pages">${btn('prev','','prev','上一段')}<h3></h3>${btn('next','','next','下一段')}</div>
          <div class="rg-log-table"></div>
          <p class="rg-log-tip"></p>
          ${shortcuts?`<div class="rg-log-jump">${shortcuts}</div>`:''}
        </div>
        <div class="rg-log-live" role="status"></div>
      </section>
    </div>`
    this.panel=root.querySelector('.rg-review')!
    this.slider=this.panel.querySelector('input')!
    this.readout=this.panel.querySelector('.rg-log-range span')!
    this.play=this.panel.querySelector(buttonFor('play'))!
    this.slider.oninput=()=>this.seek(this.slider.valueAsNumber)
    this.slider.onkeydown=e=>{
      if(e.altKey||e.ctrlKey||e.metaKey)return
      const steps:Record<string,number>={ArrowRight:250,ArrowUp:250,ArrowLeft:-250,ArrowDown:-250,
        PageUp:1000,PageDown:-1000,Home:-duration,End:duration}
      if(e.code==='Space'||e.code==='Enter'){
        if(!e.repeat)this.action('log-play')
      }else if(steps[e.code])this.seek(this.ms+steps[e.code])
      else return
      e.preventDefault()
    }
    // Return focus after dragging so a controller can take over immediately.
    this.slider.onpointerup=()=>this.play.focus({preventScroll:true})
    this.select(first)
    this.play.focus({preventScroll:true})
  }
  private select(index:number){
    const l=this.data.legs[index]
    this.seek(clamp(l.fault?.ms??l.main.to,l.main.from,l.main.to),index)
    const comparison=l.delta===undefined||!this.source.other?'':l.delta===0?'本段持平。':
      '比'+this.source.other.label+(l.delta<0?'快':'慢')+sec(Math.abs(l.delta))+' 秒。'
    this.panel.querySelector('.rg-log-live')!.textContent=l.name+'，本段 '+sec(l.main.duration)+' 秒。'+comparison+l.detail
  }
  private seek(ms:number,hold?:number){
    this.pause()
    this.render(clamp(ms,0,this.data.duration),hold)
  }
  private drawMap(l:Leg){
    const {chart,ink}=this.map.draw(l,this.focus)
    const map=this.panel.querySelector('.rg-log-map')!
    map.innerHTML=ink
    this.shown={sheet:chart,mine:map.querySelector('[data-rg="local-boat"]')!,other:map.querySelector('[data-rg="other-boat"]')}
  }
  private page(l:Leg){
    this.index=l.index
    this.panel.querySelector('h3')!.innerHTML=`${l.name} <small>共 ${this.data.legs.length} 段</small>`
    this.panel.querySelector('.rg-log-table')!.innerHTML=numbers(this.source,l)
    this.panel.querySelector('.rg-log-tip')!.textContent=l.detail
    for(const id of ['missed','gain','loss'] as const){
      this.panel.querySelector(buttonFor(id))?.setAttribute('aria-pressed',String(l.index===this.data[id]))
    }
    this.drawMap(l)
  }
  private render(ms:number,hold?:number){
    this.ms=ms
    const index=hold??currentLeg(this.data.legs,ms)
    const l=this.data.legs[index]
    if(index!==this.index)this.page(l)
    const now=exactTime(ms)
    this.readout.textContent=now
    this.slider.value=String(Math.round(ms))
    this.slider.setAttribute('aria-valuetext',now+'，'+l.name)
    const place=(g:SVGGElement,boat:ReviewBoat)=>{
      const p=position(this.shown.sheet,boat.record,ms)
      g.setAttribute('transform',p.transform)
      g.setAttribute('opacity',String(p.visible))
      g.classList.toggle('rg-log-off',p.off)
    }
    place(this.shown.mine,this.source.primary)
    if(this.shown.other&&this.source.other)place(this.shown.other,this.source.other)
  }
  private run(clock:Clock,start:number){
    this.clock=clock
    this.render(start,clock.hold)
    this.play.innerHTML=icon('pause',18)+'暂停'
    this.play.setAttribute('aria-label','暂停回放')
  }
  pause(){
    if(!this.clock)return
    this.clock=undefined
    this.play.innerHTML=icon('play',18)+'播放'
    this.play.setAttribute('aria-label','播放')
  }
  update(dt:number){
    const clock=this.clock
    if(!clock)return
    if(document.hidden||dt>.48){this.pause();return}
    const next=Math.min(clock.end,this.ms+dt*1000)
    this.render(next,clock.hold)
    if(next>=clock.end)this.pause()
  }
  key(e:KeyboardEvent){
    if(e.code==='ArrowLeft'||e.code==='ArrowRight')return this.action(e.code==='ArrowLeft'?'log-prev':'log-next')
    if(e.code==='Home'||e.code==='End'){this.seek(e.code==='Home'?0:this.data.duration);return true}
    return false
  }
  action(key:string){
    const {duration,legs}=this.data
    if(key==='log-play'||key==='enter'){
      if(this.clock)this.pause()
      else this.run({end:duration},this.ms>=duration?0:this.ms)
    }else if(key==='log-section'){
      const l=legs[this.index]
      const p=l.main.duration?l.main:l.reference??l.main
      this.run({end:p.to,hold:l.index},p.from)
    }else if(key==='log-zoom'){
      this.focus=!this.focus
      const button=this.panel.querySelector(buttonFor('zoom'))!
      const label=this.focus?'查看全图':'放大本段'
      button.innerHTML=icon(this.focus?'map':'focus',18)+label
      button.setAttribute('aria-label',label)
      this.drawMap(legs[this.index]);this.render(this.ms,this.index)
    }else if(key==='log-prev'||key==='log-next'){
      this.select((this.index+(key==='log-prev'?-1:1)+legs.length)%legs.length)
    }else{
      for(const id of ['missed','gain','loss'] as const){
        if(key==='log-'+id&&this.data[id]>=0)this.select(this.data[id])
      }
    }
    return true
  }
}
