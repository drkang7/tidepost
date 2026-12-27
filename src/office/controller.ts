import { Box3, Matrix4, PerspectiveCamera, Plane, Ray, Raycaster, Vector2, Vector3, type Intersection } from 'three'
import { ports } from '../content/world'
import { icon } from '../ui/icons'
import { clamp, mix, step } from '../vessel/model'
import type { Room } from './room'
import { settle, type ItemId, type OfficeOptions } from './types'

const order:ItemId[]=['clock','lamp','photos','letters','collection','future','pet','radio']
const glyph:Record<ItemId,string>={
  letters:'open',photos:'camera',collection:'shell',future:'pencil',
  clock:'clock',lamp:'sun',radio:'audio',pet:'cat',
}
const names:Record<ItemId,string>={
  letters:'翻阅邮册',photos:'打开相册',collection:'看看拾珍匣',future:'给未来写信',
  clock:'拨动时钟',lamp:'拉动灯绳',radio:'打开收音机',pet:'摸摸邮票',
}
const actionText=(id:ItemId,room:Room)=>{
  if(id==='lamp')return room.isLit?'关掉台灯':'打开台灯'
  if(id==='clock')return room.isNight?'拨回黄昏':'拨到夜晚'
  return names[id]
}
const rack=new Box3(new Vector3(.676,.631,-.914),new Vector3(2.104,1.464,-.699))
const rackPlane=new Plane(new Vector3(0,0,1),.787)
type Drag={
  id:number;x:number;y:number;time:number;start:number;speed:number;lastX:number
  moved:boolean;hit:ItemId|null;slot:number;tool:'lamp'|'clock'|null
  angle:number;value:number
}
type Pin={button:HTMLButtonElement;x:number;y:number;visible:boolean}

export class CabinetControls {
  readonly camera=new PerspectiveCamera(45,16/9,.024,96)
  readonly element=document.createElement('section')
  private readonly area:HTMLElement
  private readonly nextAction:HTMLButtonElement
  private readonly notice:HTMLElement
  private readonly counter:HTMLElement
  private readonly quickRead:HTMLElement
  private readonly pins=new Map<ItemId,Pin>()
  private readonly events=new AbortController()
  private readonly ray=new Raycaster()
  private readonly local=new Ray()
  private readonly inverse=new Matrix4()
  private readonly hit=new Vector3()
  private readonly projected=new Vector3()
  private readonly pointer=new Vector2()
  private readonly overlaps:ItemId[]=[]
  private readonly contacts:Intersection[]=[]
  private selected:ItemId='letters'
  private selectedSlot=-1
  private pickedSlot=-1
  private pointed:ItemId|null=null
  private dragging:Drag|null=null
  private span=0
  private goal=0
  private pan=0
  private aimX=0
  private aimY=0
  private width=0
  private height=0
  private active=true
  private screenText=''
  private focusMode=false
  private noticeUntil=0
  private intro=0
  private updating=false
  constructor(private room:Room,private host:HTMLElement,private options:OfficeOptions) {
    const root=this.element
    root.className='office-space'
    root.setAttribute('aria-label','外婆的邮局，方向键选择物件，回车打开')
    root.tabIndex=-1
    root.innerHTML=`
      <div class="office-pan" aria-hidden="true"></div>
      <header class="office-brand">
        <button type="button" data-office="leave" aria-label="返回" class="office-exit">${icon('back',21)}</button>
        <div><strong>外婆的邮局</strong><small>灯 塔 港<span> · </span><b></b></small></div>
      </header>
      <div class="office-targets" aria-label="邮局物件"></div>
      <div class="office-note" aria-live="polite" aria-atomic="true"></div>
      <div class="office-dock">
        <button type="button" class="office-shift" data-office="prev" aria-label="上一件">${icon('prev',18)}</button>
        <button type="button" class="office-current" data-office="current" aria-live="polite" aria-atomic="true"></button>
        <button type="button" class="office-shift" data-office="next" aria-label="下一件">${icon('next',18)}</button>
      </div>
      <span class="office-hint"><span>轻触物件</span><i></i><span class="office-desktop">方向键巡视 · 回车打开<span class="office-quick"></span></span>
        <span class="office-compact">左右滑动巡视</span><span class="office-touch">点箭头切换</span></span>
      ${options.onWrite?`<button class="office-outgoing" type="button" data-office="write"
        aria-label="寄一封可玩的信" aria-keyshortcuts="W">
        ${icon('letter',19)}<span>寄一封可玩的信</span><b>寄信</b><kbd>W</kbd>
      </button>`:''}`
    this.area=root.querySelector('.office-pan')!
    this.nextAction=root.querySelector('.office-current')!
    this.notice=root.querySelector('.office-note')!
    this.counter=root.querySelector('.office-brand b')!
    this.quickRead=root.querySelector('.office-quick')!
    const target=root.querySelector('.office-targets')!
    for(const id of order){
      const b=document.createElement('button')
      b.type='button'
      b.className='office-point is-away'
      b.dataset.office=id
      b.setAttribute('aria-label',names[id])
      b.innerHTML=`<i></i><span>${icon(glyph[id],13,1.9)}</span>`
      target.appendChild(b)
      this.pins.set(id,{button:b,x:-9999,y:-9999,visible:false})
    }
    host.appendChild(root)
    const ways={signal:this.events.signal}
    root.addEventListener('keydown',this.key,ways)
    root.addEventListener('click',this.click,ways)
    root.addEventListener('pointerover',this.point,ways)
    root.addEventListener('pointerleave',this.away,ways)
    root.addEventListener('focusin',this.focus,ways)
    this.area.addEventListener('pointerdown',this.down,ways)
    this.area.addEventListener('pointermove',this.move,ways)
    this.area.addEventListener('pointerup',this.up,ways)
    this.area.addEventListener('pointercancel',this.cancel,ways)
    this.area.addEventListener('lostpointercapture',this.cancel,ways)
    this.area.addEventListener('wheel',this.wheel,{...ways,passive:false})
    this.refresh()
    this.frame(0)
    this.updating=true
    root.focus({preventScroll:true})
    this.updating=false
  }
  changeRoom(room:Room){
    this.room=room
    this.refresh()
    this.frame(0)
  }
  refresh(){
    const {stock,still}=this.room.state
    if(this.selectedSlot>=stock.letters)this.selectedSlot=this.room.state.mailSlot=-1
    this.counter.textContent=stock.letters+' / 7 枚邮戳'
    this.quickRead.textContent=stock.letters?' · 1'+(stock.letters>1?'–'+stock.letters:'')+' 读信':''
    this.element.setAttribute('aria-label','外婆的邮局，方向键选择物件，回车打开'+
      (stock.letters?'，按数字键 1'+(stock.letters>1?' 到 '+stock.letters:'')+' 读已投递的信':'')+
      (this.options.onWrite?'，按 W 寄一封可玩的信':''))
    this.element.classList.toggle('office-still',still)
    this.element.classList.toggle('office-contrast',this.options.settings.contrast)
    for(const [id,pin] of this.pins)pin.button.setAttribute('aria-label',actionText(id,this.room))
    this.updateText()
  }
  setActive(active:boolean) {
    const was=this.active
    this.active=active
    this.element.inert=!active
    this.element.classList.toggle('office-covered',!active)
    if(!active){
      this.cancel()
      this.room.state.hovered=null
      this.room.state.mailSlot=-1
      this.pointed=null
    }else if(!was&&this.element.isConnected) {
      this.room.state.hovered=this.focusMode?this.selected:null
      this.room.state.mailSlot=this.focusMode?this.selectedSlot:-1
      this.updateText()
      this.element.focus({preventScroll:true})
    }
  }
  private named(e:Event) {
    return (e.target as HTMLElement|null)?.closest<HTMLElement>('[data-office]')?.dataset.office
  }
  private setHover(id:ItemId|null,slot=-1) {
    this.pointed=id
    if(id&&!this.dragging){this.selected=id;this.selectedSlot=slot}
    this.room.state.hovered=id??(this.focusMode?this.selected:null)
    this.room.state.mailSlot=id?slot:this.focusMode?this.selectedSlot:-1
    this.area.classList.toggle('office-hand',!!id)
    this.updateText()
  }
  private updateText(){
    const selected=this.pointed??this.selected
    const slot=this.selectedSlot
    const title=selected==='letters'&&slot>=0&&slot<this.room.state.stock.letters?
      ports[slot].name+' · 读信':actionText(selected,this.room)
    const state=selected+title
    if(this.screenText===state)return
    this.screenText=state
    this.nextAction.innerHTML=icon(glyph[selected],18)+'<span>'+title+'</span>'
    this.nextAction.setAttribute('aria-label',title)
    for(const [id,pin] of this.pins)pin.button.classList.toggle('office-chosen',id===selected)
  }
  private focusItem(id:ItemId,follow=true,slot=-1){
    this.selected=id
    this.selectedSlot=this.room.state.mailSlot=slot
    this.focusMode=true
    this.pointed=null
    this.room.state.hovered=id
    if(follow) {
      const point=this.room.items.get(id)!.root.position
      this.goal=clamp(slot>=0?.9045+(slot%4)*.329:point.x*.937,-this.span,this.span)
    }
    this.updateText()
  }
  private turn(stepSize:number) {
    const i=order.indexOf(this.pointed??this.selected)
    this.focusItem(order[(i+stepSize+order.length)%order.length])
  }
  private activate(id:ItemId,slot=-1) {
    if(!this.active)return
    if(id!=='letters'||slot<0||slot>=this.room.state.stock.letters)slot=-1
    this.focusItem(id,true,slot)
    this.room.trigger(id)
    if(id==='lamp'||id==='clock'){
      this.notice.textContent=id==='clock'?(this.room.isNight?'入夜了':'夕阳正好'):
        this.room.isLit?'台灯亮了':'台灯熄了'
      this.noticeUntil=this.room.state.time+1.5
      this.refresh()
      this.options.onTool?.(id)
      return
    }
    // Preserve the original user gesture for the host's sound and file UI.
    this.options.onAction(id,slot>=0?slot:undefined)
  }
  private key=(event:KeyboardEvent)=>{
    if(!this.active||event.metaKey||event.ctrlKey||event.altKey||event.isComposing)return
    if(event.key==='ArrowRight'||event.key==='ArrowDown')this.turn(1)
    else if(event.key==='ArrowLeft'||event.key==='ArrowUp')this.turn(-1)
    else if(event.key==='Home')this.focusItem(order[0])
    else if(event.key==='End')this.focusItem(order[order.length-1])
    else if(event.key.toLowerCase()==='w'&&this.options.onWrite){
      if(!event.repeat)this.options.onWrite()
    }else if(/^[1-7]$/.test(event.key)&&Number(event.key)<=this.room.state.stock.letters){
      if(!event.repeat)this.activate('letters',Number(event.key)-1)
    }
    else if(event.key==='Enter'||event.key===' '){
      if(!event.repeat){
        if(this.named(event)&&event.target instanceof HTMLButtonElement)event.target.click()
        else this.activate(this.pointed??this.selected,this.selectedSlot)
      }
    }else return
    event.preventDefault()
    event.stopPropagation()
    // Keep arrow navigation on the root so Enter follows the latest choice.
    if(event.key.startsWith('Arrow')||event.key==='Home'||event.key==='End')this.element.focus({preventScroll:true})
  }
  private click=(event:MouseEvent)=>{
    if(!this.active)return
    const id=this.named(event)
    if(!id)return
    event.stopPropagation()
    if(id==='leave')this.options.onAction('leave')
    else if(id==='write')this.options.onWrite?.()
    else if(id==='prev')this.turn(-1)
    else if(id==='next')this.turn(1)
    else if(id==='current')this.activate(this.selected,this.selectedSlot)
    else if(this.pins.has(id as ItemId))this.activate(id as ItemId)
  }
  private focus=(event:FocusEvent)=>{
    if(!this.active||this.updating)return
    const id=this.named(event) as ItemId
    if(this.pins.has(id)&&event.target instanceof Element&&event.target.matches(':focus-visible'))this.focusItem(id)
  }
  private point=(event:PointerEvent)=>{
    if(!this.active||event.pointerType==='touch'||this.dragging)return
    const id=this.named(event) as ItemId
    if(this.pins.has(id))this.setHover(id)
    else if(event.target!==this.area)this.setHover(null)
  }
  private away=()=>{
    if(this.dragging)return
    this.aimX=this.aimY=0
    this.setHover(null)
  }
  private pick(x:number,y:number):ItemId|null{
    this.pickedSlot=-1
    const box=this.host.getBoundingClientRect()
    if(!box.width||!box.height)return null
    this.pointer.set(2*(x-box.left)/box.width-1,1-2*(y-box.top)/box.height)
    this.ray.setFromCamera(this.pointer,this.camera)
    let id:ItemId|null=null,best=Infinity
    this.overlaps.length=0
    for(const [name,item] of this.room.items){
      this.inverse.copy(item.root.matrixWorld).invert()
      this.local.copy(this.ray.ray).applyMatrix4(this.inverse)
      if(!this.local.intersectBox(item.bounds,this.hit))continue
      this.overlaps.push(name)
      const d=this.hit.applyMatrix4(item.root.matrixWorld).distanceToSquared(this.ray.ray.origin)
      if(d<best){best=d;id=name}
    }
    // The cat curls in front of the radio. Only examine triangles when two
    // generous touch targets overlap, so the gap above its ears still works.
    if(this.overlaps.length>1){
      best=Infinity
      for(const name of this.overlaps){
        this.contacts.length=0
        this.ray.intersectObject(this.room.items.get(name)!.root,true,this.contacts)
        for(const contact of this.contacts){
          if(!contact.object.visible)continue
          if(contact.distance<best){best=contact.distance;id=name}
          break
        }
      }
      this.contacts.length=0
    }
    if(!id&&this.ray.ray.intersectsBox(rack)){
      id='letters'
      if(this.ray.ray.intersectPlane(rackPlane,this.hit)){
        const col=Math.floor((this.hit.x-.9045)/.329+.5),row=Math.floor((1.129-this.hit.y)/.286+.5)
        const letter=row*4+col
        if(col>=0&&col<4&&row>=0&&row<2&&letter<this.room.state.stock.letters)this.pickedSlot=letter
      }
    }
    return id
  }
  private dialAngle(x:number,y:number){
    const box=this.host.getBoundingClientRect()
    const clock=this.room.items.get('clock')!
    const p=this.projected.setFromMatrixPosition(clock.root.matrixWorld).project(this.camera)
    return Math.atan2(x-box.left-(1+p.x)*box.width*.5,box.top+(1-p.y)*box.height*.5-y)
  }
  private down=(e:PointerEvent)=>{
    if(!this.active||!e.isPrimary||e.button!==0)return
    const hit=this.pick(e.clientX,e.clientY)
    this.dragging={id:e.pointerId,x:e.clientX,y:e.clientY,start:this.pan,moved:false,time:e.timeStamp,
      lastX:e.clientX,speed:0,hit,slot:this.pickedSlot,tool:null,value:0,
      angle:hit==='clock'?this.dialAngle(e.clientX,e.clientY):0}
    this.area.setPointerCapture(e.pointerId)
    this.area.classList.add('is-grabbed')
    if(hit)this.setHover(hit,this.pickedSlot)
    this.element.focus({preventScroll:true})
    e.preventDefault()
  }
  private move=(e:PointerEvent)=>{
    if(!this.active||!e.isPrimary)return
    const d=this.dragging
    if(d){
      if(d.id!==e.pointerId)return
      const delta=e.clientX-d.x
      const vertical=e.clientY-d.y
      if(!d.moved){
        if(Math.hypot(delta,vertical)<7)return
        d.moved=true
        // On narrow screens a horizontal swipe must still pan the desk,
        // including when the gesture happens to start over a tool.
        if(d.hit==='lamp'&&vertical>Math.abs(delta)*.948)d.tool='lamp'
        if(d.hit==='clock'&&(this.span<.041||Math.abs(vertical)>Math.abs(delta)*.733))d.tool='clock'
      }
      if(d.tool==='lamp'){
        d.value=clamp(vertical/Math.max(44,this.height*.115))
        this.room.tug(d.value)
        return
      }
      if(d.tool==='clock'){
        const angle=this.dialAngle(e.clientX,e.clientY),change=angle-d.angle
        d.angle=angle
        d.value=clamp(d.value+Math.atan2(Math.sin(change),Math.cos(change)),-2*Math.PI,2*Math.PI)
        this.room.wind(d.value)
        return
      }
      this.focusMode=false;this.setHover(null)
      const ratio=this.dragRatio()
      const elapsed=Math.max(1,e.timeStamp-d.time)
      d.speed=mix(d.speed,(e.clientX-d.lastX)/elapsed*ratio,.68)
      d.lastX=e.clientX;d.time=e.timeStamp
      this.pan=this.goal=clamp(d.start-delta*ratio,-this.span,this.span)
      this.aimX=clamp(-delta/this.width,-1,1)
      this.aimY=clamp((d.y-e.clientY)/this.height,-1,1)
      return
    }
    if(e.pointerType==='touch')return
    const hit=this.pick(e.clientX,e.clientY)
    this.aimX=this.pointer.x;this.aimY=this.pointer.y
    this.focusMode=false
    this.setHover(hit,this.pickedSlot)
  }
  private dragRatio(){return (2.754*Math.tan(this.camera.fov*Math.PI/360)*2)/Math.max(1,this.height)}
  private focusNearest(){
    if(this.span<=.1)return
    let closest=this.selected,range=Infinity
    for(const [id,item] of this.room.items){
      const d=Math.abs(item.root.position.x-this.goal)
      if(d<range){range=d;closest=id}
    }
    this.focusItem(closest,false)
  }
  private up=(e:PointerEvent)=>{
    const d=this.dragging
    if(!this.active||!d||d.id!==e.pointerId)return
    this.cancel()
    if(d.tool) {
      const trigger=d.tool==='lamp'?d.value>.486:Math.abs(d.value)>.736
      if(trigger)this.activate(d.tool)
      else this.setHover(null)
      return
    }
    if(d.moved) {
      this.goal=clamp(this.pan-d.speed*104,-this.span,this.span)
      this.focusNearest()
      this.aimX=this.aimY=0
    }else if(d.hit)this.activate(d.hit,d.slot)
    else this.setHover(null)
  }
  private cancel=()=>{
    const drag=this.dragging
    this.dragging=null
    this.room.releaseTools()
    if(drag&&this.area.hasPointerCapture(drag.id))this.area.releasePointerCapture(drag.id)
    this.area.classList.remove('is-grabbed')
  }
  private wheel=(e:WheelEvent)=>{
    if(!this.active||!this.span||e.ctrlKey)return
    const amount=Math.abs(e.deltaX)>Math.abs(e.deltaY)?e.deltaX:e.deltaY
    this.goal=clamp(this.goal+clamp(amount,-196,196)*this.dragRatio()*.563,-this.span,this.span)
    this.focusMode=false;this.setHover(null)
    this.focusNearest()
    e.preventDefault()
  }
  frame(dt:number) {
    const w=Math.max(1,this.host.clientWidth),h=Math.max(1,this.host.clientHeight)
    const f=this.room.state,a=w/h
    const narrow=1-step(.69,1.765,a)
    if(w!==this.width||h!==this.height){
      const entering=this.width===0
      this.width=w;this.height=h
      this.camera.aspect=a
      this.camera.fov=45.8+14.79*narrow
      this.camera.updateProjectionMatrix()
      this.span=clamp(1.98-1.197*a,0,1.795)
      this.element.classList.toggle('office-pannable',this.span>.021)
      this.goal=clamp(entering?-.334*narrow:this.room.items.get(this.selected)!.root.position.x,-this.span,this.span)
      this.pan=this.goal
    }
    if(this.active){
      this.intro+=dt
      this.pan+=(this.goal-this.pan)*(f.still?1:settle(dt,7.977))
      f.lookX+=(this.aimX-f.lookX)*settle(dt,4.368)
      f.lookY+=(this.aimY-f.lookY)*settle(dt,4.368)
    }
    const x=f.still?0:f.lookX,y=f.still?0:f.lookY
    const entry=f.still?0:1-step(0,1.17,this.intro)
    const drift=f.still?0:Math.sin(f.time*.439)
    this.camera.position.set(.054+this.pan+.056*x+.012*drift,1.024+.167*narrow-.037*y+.043*entry,
      2.479+.061*narrow+.136*entry)
    this.camera.lookAt(.011+this.pan+.014*x,.438+.031*narrow+.01*y,-.017)
    this.camera.updateMatrixWorld()
    for(const [id,pin] of this.pins) {
      const item=this.room.items.get(id)!
      this.projected.copy(item.anchor).applyMatrix4(item.root.matrixWorld).project(this.camera)
      const x=(this.projected.x+1)*w*.5,y=(1-this.projected.y)*h*.5
      const shown=x>17&&x<w-17&&y>14&&y<h-14
      if(shown!==pin.visible){
        pin.visible=shown
        pin.button.classList.toggle('is-away',!shown)
      }
      if(Math.abs(x-pin.x)+Math.abs(y-pin.y)>.18){
        pin.button.style.left=x.toFixed(2)+'px'
        pin.button.style.top=y.toFixed(2)+'px'
        pin.x=x;pin.y=y
      }
    }
    this.notice.classList.toggle('is-active',this.noticeUntil>f.time)
  }
  dispose(){
    this.active=false
    this.cancel()
    this.events.abort()
    this.pins.clear()
    this.element.remove()
  }
}
