import {ports} from '../../content/world'
import {icon} from '../../ui/icons'
import {type GlobeCommand,Turntable,portLabels} from './motion'
import type {FrameBox} from './framing'

const pad=(i:number)=>String(i).padStart(2,'0')
const snow=`<svg class="ico" width="22" height="22" viewBox="0 0 24 24" fill="none"
  stroke="currentColor" stroke-width="1.62" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  <path d="M5.5 16a7.36 7.36 0 1 1 13 0M5 17h14l1 4H4zM8 13q2-5 3-2t2 0 3 2M12 6v3m-1.5-1.5h3M3 4 1 8m20-4 2 4"/>
</svg>`

function button(act:string,label:string,symbol:string,contents='',extra=''){
  const shortcuts:Record<string,string>={close:'Escape',photo:'P',shake:'Space',sky:'T'}
  const key=shortcuts[act]
  const shortcut=key?' aria-keyshortcuts="'+key+'"':''
  const title=label+(key?' · '+(key==='Space'?'空格':key):'')
  return '<button type="button" data-globe="'+act+'" aria-label="'+label+'" title="'+title+'"'+shortcut+' class="'+extra+'">'+symbol+contents+'</button>'
}
function markup(state:Turntable){
  const seals=ports.map((p,i)=>{
    const open=i<state.count
    const label=pad(i+1)+' '+(open?p.name:'待盖戳')
    return `<button type="button" data-globe="${i}" class="bottle-medal" aria-label="${label}" title="${label}"
       style="--mark:${p.ink}"${open?'':' disabled'}>${icon(open?p.id:'lock',open?24:15,open?1.49:1.33)}</button>`
  }).join('')
  return `
    <div class="bottle-pan" aria-hidden="true"></div>
    <div class="bottle-window" aria-hidden="true"></div>
    <header class="bottle-brand">
      ${button('close','返回',icon('back',21),'','bottle-round')}
      <div><b>瓶中群岛</b><small>T I D E P O S T</small></div>
    </header>
    ${button('photo','拍摄纪念照',icon('camera',20),'<span>拍照</span><kbd>P</kbd>','bottle-photo')}
    <div class="bottle-label">
      <div class="bottle-station" aria-live="polite" aria-atomic="true">
        <div class="bottle-edition"><span></span><i></i><em></em></div>
        <h1></h1><p></p>
      </div>
      <div class="bottle-actions">
        ${button('shake','轻摇玻璃球',snow,'<span>轻摇</span>','bottle-shake')}
        ${button('sky','切换天色',icon('moon',20),'<span>夜景</span>','bottle-night')}
        ${button('reset','回到正面',icon('reset',19),'','bottle-reset')}
      </div>
    </div>
    <div class="bottle-select" role="group" aria-label="海岛纪念章，Q 和 E 切换" aria-keyshortcuts="Q E">
      <div class="bottle-counter"><span>已收藏</span><b>${pad(state.count)} <i>/</i> 07</b></div>
      <div class="bottle-rail">${seals}</div>
    </div>
    <div class="bottle-hint"><span>拖动旋转</span><i></i><span class="bottle-pointer">滚轮缩放</span><span class="bottle-touch">双指缩放</span></div>
    <span class="bottle-live" role="status" aria-live="polite"></span>`
}
type Touch={x:number;y:number;t:number}
const gap=(a:Touch,b:Touch)=>Math.hypot(a.x-b.x,a.y-b.y)

export class GlassControls {
  readonly element=document.createElement('section')
  private pan:HTMLElement
  private aperture:HTMLElement
  private label:HTMLElement
  private status:HTMLElement
  private sky:HTMLButtonElement
  private medals:HTMLButtonElement[]
  private abort=new AbortController()
  private slots=new Map<number,Touch>()
  private span=0
  private moved=false
  private origin?:Touch
  private lastTap?:Touch
  private previous=-1
  private wasNight=false
  private disposed=false
  private box?:FrameBox
  private width=-1
  private height=-1
  private until=0
  private selectedAt=0
  private timer=0
  private triggered=0
  constructor(host:HTMLElement,private dial:Turntable){
    const root=this.element
    root.className='bottle-showcase'
    root.setAttribute('aria-label','瓶中群岛，拖动旋转，双击轻摇')
    root.innerHTML=markup(dial)
    this.pan=root.querySelector('.bottle-pan')!
    this.aperture=root.querySelector('.bottle-window')!
    this.label=root.querySelector('.bottle-station')!
    this.status=root.querySelector('.bottle-live')!
    this.sky=root.querySelector('.bottle-night')!
    this.medals=Array.from(root.querySelectorAll('.bottle-medal'))
    const signal=this.abort.signal
    root.addEventListener('click',event=>{
      if(!dial.active||this.disposed)return
      const target=(event.target as Element)?.closest<HTMLButtonElement>('button[data-globe]')
      if(!target||target.disabled)return
      event.stopPropagation()
      const action=target.dataset.globe!
      if(action==='close'||action==='photo'){dial.invoke(action);return}
      if(action==='reset')dial.align()
      else if(/^[0-6]$/.test(action))dial.choose(Number(action))
      else dial.command(action as GlobeCommand)
      this.refresh()
    },{signal})
    this.pan.addEventListener('pointerdown',this.down,{signal})
    this.pan.addEventListener('pointermove',this.move,{signal})
    this.pan.addEventListener('pointerup',this.up,{signal})
    this.pan.addEventListener('pointercancel',this.cancel,{signal})
    this.pan.addEventListener('lostpointercapture',this.cancel,{signal})
    this.pan.addEventListener('wheel',event=>{
      if(!dial.active)return
      const unit=event.deltaMode===1?21:event.deltaMode===2?270:1
      if(event.cancelable)event.preventDefault()
      event.stopPropagation()
      dial.magnify(Math.exp(-event.deltaY*unit*.0013))
    },{passive:false,signal})
    host.append(root)
    this.refresh()
  }
  private touch(e:PointerEvent):Touch{return {x:e.clientX,y:e.clientY,t:e.timeStamp}}
  private down=(e:PointerEvent)=>{
    if(e.button!==0||!this.dial.active||this.slots.size>=2)return
    e.stopPropagation()
    const here=this.touch(e)
    this.slots.set(e.pointerId,here)
    this.pan.setPointerCapture(e.pointerId)
    this.pan.classList.add('is-grabbed')
    if(this.slots.size===1){
      this.span=Math.min(this.aperture.clientWidth,this.aperture.clientHeight)
      this.origin=here
      this.moved=false
      this.dial.grab()
    }else this.moved=true
  }
  private move=(e:PointerEvent)=>{
    const prev=this.slots.get(e.pointerId)
    if(!prev||!this.dial.active)return
    e.stopPropagation()
    const next=this.touch(e)
    if(this.origin&&gap(this.origin,next)>4)this.moved=true
    if(this.slots.size===2){
      for(const [key,other] of this.slots){
        if(key===e.pointerId)continue
        this.dial.magnify(Math.max(16,gap(next,other))/Math.max(16,gap(prev,other)))
        this.dial.drag((next.x-prev.x)*.5,(next.y-prev.y)*.5,this.span,(next.t-prev.t)*.001)
      }
    }else this.dial.drag(next.x-prev.x,next.y-prev.y,this.span,(next.t-prev.t)*.001)
    this.slots.set(e.pointerId,next)
  }
  private up=(e:PointerEvent)=>{
    const prev=this.slots.get(e.pointerId)
    if(!prev)return
    e.stopPropagation()
    const next=this.touch(e)
    this.slots.delete(e.pointerId)
    if(this.slots.size)return
    this.pan.classList.remove('is-grabbed')
    this.dial.release(!this.moved||next.t-prev.t>104)
    if(!this.moved&&this.origin&&next.t-this.origin.t<360){
      if(this.lastTap&&next.t-this.lastTap.t<362&&gap(this.lastTap,next)<44){
        this.dial.command('shake')
        this.lastTap=undefined
      }else this.lastTap=next
    }
    this.origin=undefined
    this.refresh()
  }
  private cancel=(e:PointerEvent)=>{
    if(this.slots.has(e.pointerId))this.clearGesture()
  }
  private clearGesture(){
    const ids=Array.from(this.slots.keys())
    this.slots.clear()
    for(const id of ids)if(this.pan.hasPointerCapture(id))this.pan.releasePointerCapture(id)
    this.dial.release(true)
    this.origin=undefined
    this.lastTap=undefined
    this.pan.classList.remove('is-grabbed')
  }
  setActive(active:boolean){
    if(!active)this.clearGesture()
    this.element.inert=!active
  }
  /** The CSS aperture is the single source of truth for the product framing. */
  bounds():FrameBox{
    const el=this.element
    const w=el.clientWidth,h=el.clientHeight
    if(this.box&&w===this.width&&h===this.height)return this.box
    if(w===0||h===0)return {x:.06,y:.07,w:.88,h:.86}
    this.width=w;this.height=h
    const outer=el.getBoundingClientRect(),rect=this.aperture.getBoundingClientRect()
    this.box={x:(rect.left-outer.left)/outer.width,y:(rect.top-outer.top)/outer.height,w:rect.width/outer.width,h:rect.height/outer.height}
    return this.box
  }
  refresh(dt=0){
    if(this.disposed)return
    const root=this.element,d=this.dial
    this.timer+=dt
    root.classList.toggle('is-still',d.still)
    root.classList.toggle('is-contrast',d.settings.contrast)
    if(d.selected!==this.previous){
      const p=ports[d.selected]
      this.label.querySelector('span')!.textContent='Nº '+pad(d.selected+1)
      this.label.querySelector('em')!.textContent=p.en
      this.label.querySelector('h1')!.textContent=p.name
      this.label.querySelector('p')!.textContent=portLabels[d.selected][1]
      this.medals.forEach((button,i)=>button.setAttribute('aria-pressed',String(d.selected===i)))
      root.style.setProperty('--island-tint',p.ink)
      this.selectedAt=this.timer
      this.previous=d.selected
      this.status.textContent=''
    }
    if(this.wasNight!==d.night||!this.sky.hasAttribute('aria-pressed')){
      this.wasNight=d.night
      root.classList.toggle('is-night',d.night)
      this.sky.setAttribute('aria-pressed',String(d.night))
      const caption=d.night?'晴日':'夜景'
      this.sky.setAttribute('aria-label','切换到'+caption)
      this.sky.title='切换到'+caption+' · T'
      this.sky.innerHTML=icon(d.night?'sun':'moon',20)+'<span>'+caption+'</span>'
    }
    if(d.burst!==this.triggered){
      this.triggered=d.burst
      this.until=this.timer+2.46
      this.status.textContent=portLabels[d.selected][0]+'飞起来了'+(d.night&&d.count===ports.length?'，七座航灯在夜空连起了邮路':'')
    }
    if(this.timer>this.until&&this.status.textContent)this.status.textContent=''
    root.classList.toggle('is-shaken',this.until>this.timer)
    root.classList.toggle('is-turning',this.timer-this.selectedAt<.27)
  }
  dispose(){
    if(this.disposed)return
    this.disposed=true
    this.abort.abort()
    this.clearGesture()
    this.element.remove()
  }
}
