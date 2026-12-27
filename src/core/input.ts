import { clamp } from './math'
import type { Settings } from './archive'
import type { Helm } from './navigation'
import type { Stage } from '../view/stage'

const moving = ['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','ShiftLeft','ShiftRight','KeyX']
const fields='textarea,input,select,[contenteditable=true]'
const quickActions=[
  'play','begin','solve','depart','stamp','read','free','cam-snap','cam-save','resume',
  'mail-sail','mail-open','mail-launch','mail-page','mail-stay','mail-close'
]
/** A press before the first directional movement should use the primary
 * action. Tool buttons often precede it in the screen-reader order. */
function padDefault(nodes:(HTMLElement|SVGElement)[]){
  const primary=nodes.find(n=>n.dataset.act?.startsWith('part-'))
  if(primary)return primary
  for(const id of quickActions){
    const match=nodes.find(n=>n.dataset.act===id)
    if(match)return match
  }
  return nodes[0]
}
export const editing=(target:EventTarget|null)=>target instanceof Element && !!target.closest(fields)
export function touchMode(s:Settings){
  return s.touch==='show'||s.touch==='auto'&&(matchMedia('(pointer:coarse)').matches||navigator.maxTouchPoints>0&&innerWidth<880)
}
function dead(x:number,inner=.16){
  const t=Math.abs(x)
  return t<=inner?0:Math.sign(x)*(t-inner)/(1-inner)
}
export interface CommandHost {
  canDrive():boolean
  specialPad?(pad:Gamepad,pressed:(i:number)=>boolean,dt:number):boolean
  settings:Settings
  action(id:string):void
  key(e:KeyboardEvent):boolean
  wake():void
  hidden():void
  orbit(dx:number,dy:number):void
  zoom(dy:number):void
  clickSea(x:number,y:number):void
  stage:Stage
}
export class Controls {
  held=new Set<string>()
  private padButtons:boolean[]=[]
  private padBlocked=false
  private padNeedsNeutral=false
  private padId=''
  private stickId=-1
  private stickX=0
  private stickY=0
  private boostId=-1
  private brakeId=-1
  private pointers=new Map<number,{x:number;y:number;distance:number}>()
  private lastPinch=0
  private stick:HTMLElement|null=null
  private host:CommandHost
  private blockClick=false
  gamepad=false
  constructor(host:CommandHost){
    this.host=host
    const canvas=host.stage.canvas
    const unlock=()=>host.wake()
    window.addEventListener('gamepadconnected',()=>{this.padBlocked=false})
    window.addEventListener('gamepaddisconnected',e=>{
      const gamepad=e.gamepad
      if(gamepad&&this.padId===gamepad.index+'-'+gamepad.id){
        this.padNeedsNeutral=true;this.padButtons=[];this.padId='';this.gamepad=false
      }
    })
    document.addEventListener('keydown',e=>{
      if(e.metaKey||e.altKey||e.ctrlKey||e.isComposing)return
      if(editing(e.target)&&e.key!=='Escape')return
      unlock()
      if(e.key==='Tab'){document.documentElement.classList.add('keys');return}
      if(e.target instanceof HTMLButtonElement&&['Enter','Space'].includes(e.code)&&document.documentElement.classList.contains('keys')){
        if(e.repeat)e.preventDefault()
        return
      }
      if(host.canDrive()&&moving.includes(e.code)){
        e.preventDefault();this.held.add(e.code);return
      }
      if(!e.repeat&&host.key(e))e.preventDefault()
      else if(['Space','Enter'].includes(e.code))e.preventDefault()
    })
    window.addEventListener('keyup',e=>this.held.delete(e.code))
    document.addEventListener('pointerdown',e=>{
      document.documentElement.classList.remove('keys');unlock()
      const target=e.target as HTMLElement
      if(!host.canDrive())return
      const stick=target.closest<HTMLElement>('[data-stick]')
      const press=target.closest<HTMLElement>('[data-press]')
      if(stick&&this.stickId===-1){
        e.preventDefault()
        this.stickId=e.pointerId;this.stick=stick
        stick.addEventListener('touchmove',this.preventStickFling,{passive:false})
        stick.setPointerCapture(e.pointerId)
        this.moveStick(e)
      }else if(press){
        e.preventDefault();press.setPointerCapture(e.pointerId)
        if(press.dataset.press==='boost')this.boostId=e.pointerId
        if(press.dataset.press==='brake')this.brakeId=e.pointerId
        press.classList.add('held')
      }
    })
    document.addEventListener('click',e=>{
      if(this.blockClick){e.preventDefault();this.blockClick=false;return}
      const source=(e.target as HTMLElement).closest<HTMLElement>('[data-act]')
      if(source&&!source.hasAttribute('disabled')){
        const action=source.dataset.act!
        if(action)host.action(action)
      }
    })
    document.addEventListener('pointermove',e=>{
      if(e.pointerId===this.stickId)this.moveStick(e)
    },{passive:true})
    const release=(e:PointerEvent)=>{
      if(e.pointerId===this.stickId)this.stopStick()
      if(e.pointerId===this.brakeId)this.brakeId=-1
      if(e.pointerId===this.boostId)this.boostId=-1
      ;(e.target as HTMLElement)?.closest?.('[data-press]')?.classList.remove('held')
      const last=this.pointers.get(e.pointerId)
      if(last&&last.distance<=6&&this.pointers.size===1&&e.type==='pointerup')host.clickSea(e.clientX,e.clientY)
      this.pointers.delete(e.pointerId)
      if(this.pointers.size<2)this.lastPinch=0
    }
    for(const name of ['pointerup','pointercancel','lostpointercapture'] as const)document.addEventListener(name,release)
    canvas.addEventListener('touchmove',e=>{
      if(this.pointers.size&&e.cancelable)e.preventDefault()
    },{passive:false})
    canvas.addEventListener('contextmenu',e=>e.preventDefault())
    canvas.addEventListener('wheel',e=>{e.preventDefault();host.zoom(clamp(e.deltaY,-170,170))},{passive:false})
    canvas.addEventListener('pointerdown',e=>{
      if(e.button>2)return
      canvas.setPointerCapture(e.pointerId)
      this.pointers.set(e.pointerId,{x:e.clientX,y:e.clientY,distance:0})
      if(this.pointers.size>1)for(const p of this.pointers.values())p.distance=50
    })
    canvas.addEventListener('pointermove',e=>{
      const last=this.pointers.get(e.pointerId)
      if(!last)return
      const dx=e.clientX-last.x,dy=e.clientY-last.y
      last.x=e.clientX;last.y=e.clientY;last.distance+=Math.hypot(dx,dy)
      if(this.pointers.size===1&&last.distance>2)host.orbit(dx,dy)
      if(this.pointers.size===2){
        const [p,q]=this.pointers.values()
        const dist=Math.hypot(p.x-q.x,p.y-q.y)
        if(this.lastPinch!==0)host.zoom(4.7*(this.lastPinch-dist))
        this.lastPinch=dist
      }
    })
    window.addEventListener('blur',()=>{this.padNeedsNeutral=true;this.clear()})
    document.addEventListener('visibilitychange',()=>{
      this.clear()
      if(document.hidden)host.hidden()
    })
    window.addEventListener('pagehide',()=>host.hidden())
  }
  private preventStickFling=(e:TouchEvent)=>{if(e.cancelable)e.preventDefault()}
  private moveStick(e:PointerEvent){
    if(!this.stick)return
    const rect=this.stick.getBoundingClientRect()
    const dx=e.clientX-rect.left-rect.width/2,dy=e.clientY-rect.top-rect.height/2
    const max=rect.width*.355
    const scale=Math.max(max,Math.hypot(dx,dy))
    this.stickX=dx/scale;this.stickY=dy/scale
    this.stick.style.setProperty('--x',this.stickX*max+'px')
    this.stick.style.setProperty('--y',this.stickY*max+'px')
  }
  private stopStick(){
    this.stick?.removeEventListener('touchmove',this.preventStickFling)
    this.stick?.style.setProperty('--x','0px');this.stick?.style.setProperty('--y','0px')
    this.stickId=-1;this.stick=null;this.stickX=this.stickY=0
  }
  clear(){
    this.held.clear();this.stopStick();this.boostId=this.brakeId=-1
    this.pointers.clear();this.lastPinch=0
    document.querySelectorAll('.held').forEach(x=>x.classList.remove('held'))
  }
  poll(dt:number):Helm{
    const key=(a:string,b?:string)=>(this.held.has(a)||(b&&this.held.has(b)))?1:0
    let throttle=key('KeyW','ArrowUp')-key('KeyS','ArrowDown')-dead(this.stickY,.12)
    let steer=key('KeyA','ArrowLeft')-key('KeyD','ArrowRight')-dead(this.stickX,.13)
    let brake=!!key('KeyX')||this.brakeId!==-1
    let boost=!!key('ShiftLeft','ShiftRight')||this.boostId!==-1
    if(this.boostId!==-1&&throttle>=0)throttle=1
    const focused=document.hasFocus()&&!document.hidden
    let pad:Gamepad|null=null
    if(focused&&!this.padBlocked){
      try{
        pad=typeof navigator.getGamepads==='function'?Array.from(navigator.getGamepads()).find(x=>x?.connected&&x.mapping==='standard')??null:null
      }catch{
        // Sandboxed embeds and privacy modes can forbid the Gamepad API.
        // Continue steering with the keyboard or touch without polling a denied device.
        this.padBlocked=true
      }
    }
    this.gamepad=!!pad
    if(!pad){
      if(this.padId||!focused||this.padBlocked)this.padNeedsNeutral=true
      this.padId='';this.padButtons=[]
    }else{
      const identity=pad.index+'-'+pad.id
      if(this.padId&&identity!==this.padId)this.padNeedsNeutral=true
      this.padId=identity
      if(this.padNeedsNeutral){
        this.padButtons=pad.buttons.map(b=>b.pressed)
        this.padNeedsNeutral=pad.buttons.some(b=>b.pressed||b.value>.08)||pad.axes.slice(0,4).some(v=>Math.abs(v)>.23)
        return {throttle:clamp(throttle,-1,1),steer:clamp(steer,-1,1),boost,brake}
      }
      const down=(i:number)=>!!pad.buttons[i]?.pressed
      const once=(i:number)=>down(i)&&!this.padButtons[i]
      if(this.host.specialPad?.(pad,once,dt)){
        this.padButtons=pad.buttons.map(b=>b.pressed)
        return {throttle:0,steer:0,boost:false,brake:false}
      }
      if(this.host.canDrive()){
        throttle-=dead(pad.axes[1]||0)
        throttle+=dead(pad.buttons[7]?.value||0,.06)-dead(pad.buttons[6]?.value||0,.06)
        steer-=dead(pad.axes[0]||0)
        boost||=down(5);brake||=down(1)
        if(once(0))this.host.action('interact')
        else if(once(2))this.host.action('horn')
        else if(once(3))this.host.action('auto')
        else if(once(4))this.host.action('camera')
        else if(once(8))this.host.action('map')
        else if(once(9))this.host.action('menu')
        const dx=dead(pad.axes[2]||0),dy=dead(pad.axes[3]||0)
        if(dx||dy)this.host.orbit(-dx*dt*580,-dy*dt*415)
      }else if(once(1)||once(9)){
        this.padNeedsNeutral=true
        this.host.action('escape')
      }else if(!editing(document.activeElement)&&(once(0)||once(12)||once(13)||once(14)||once(15))){
        const nodes=Array.from(document.querySelectorAll<HTMLElement|SVGElement>('#confirm:not([hidden]) button,#modal:not([hidden]) button,#modal:not([hidden]) #atlas .map-symbol[role=button],#screen button'))
          .filter(n=>n.getClientRects().length>0&&!n.hasAttribute('disabled')&&!n.closest('[inert]')&&getComputedStyle(n).visibility!=='hidden')
        let i=nodes.indexOf(document.activeElement as HTMLElement)
        if(once(0)){
          const b=i<0?padDefault(nodes):nodes[i]
          if(b instanceof HTMLElement)b.click()
          else b?.dispatchEvent(new MouseEvent('click',{bubbles:true}))
        }else if(nodes.length&&(once(12)||once(13)||once(14)||once(15))){
          document.documentElement.classList.add('keys')
          i=i<0?0:(i+(once(12)||once(14)?-1:1)+nodes.length)%nodes.length
          nodes[i]?.focus()
        }
      }
      this.padButtons=pad.buttons.map(b=>b.pressed)
    }
    return {steer:clamp(steer,-1,1),throttle:clamp(throttle,-1,1),brake,boost}
  }
}
