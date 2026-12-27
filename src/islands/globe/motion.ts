import type {WebGLRenderer} from 'three'
import {ports} from '../../content/world'
import {clamp,mix,smooth} from '../../core/math'
import type {Settings} from '../../core/archive'

export type GlobeAction='close'|'photo'|'turn'|'shake'|'sky'
export type GlobeCommand='prev'|'next'|'left'|'right'|'up'|'down'|'shake'|'sky'
export interface GlobeOptions {
  count:number
  selected:number
  settings:Settings
  onAction:(act:GlobeAction)=>void
}
export interface Globe {
  readonly selected:number
  readonly night:boolean
  draw(dt:number,photo?:boolean):void
  command(action:GlobeCommand):void
  setActive(active:boolean):void
  dispose():void
}
export type GlobeFactory=(renderer:WebGLRenderer,host:HTMLElement,options:GlobeOptions)=>Globe

export const RADIUS=1
export const WATERLINE=-.229
export const SEA_RADIUS=.943
export const TABLE=-1.168
export const DISTANCE=5.68
export const RATE=1/90
export const defaultTilt=.184
export const minimumTilt=.079
export const maximumTilt=.531
export const defaultYaw=[-.217,.155,-.209,-.168,.212,.058,.197]
export const portLabels=[
  ['金麦','两枚贝壳，换一包远行的干粮。'],
  ['铃铛','把回家的闹钟，拨给大海。'],
  ['花瓣','一颗旧纽扣，换来满岛的粉花。'],
  ['鲸尾','那一小块木头，后来成了船。'],
  ['星光','北极星只偏了半寸。'],
  ['贝壳','这只邮袋，等了十二年。'],
  ['信笺','窗还亮着，汤也还热着。'],
] as const
export const ease=(step:number,k:number)=>1-Math.exp(-Math.max(0,step)*k)
export const wrapAngle=(x:number)=>Math.atan2(Math.sin(x),Math.cos(x))
export const finite=(x:number,fallback:number)=>Number.isFinite(x)?x:fallback
export const random=(seed:number)=>()=>{
  seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5
  return (seed>>>0)/4294967296
}

/** The host is the only clock. All controls use logical units, independent of
 * the framebuffer's density. The spring controls the glass and sloshing waves
 * separately so a shake can settle into a slower wake. */
export class Turntable {
  readonly count:number
  readonly settings:Settings
  selected:number
  night=false
  yaw=0
  pitch=defaultTilt
  zoom=1
  clock=13.56
  phase=0
  kick=0
  shakeTilt=0
  shakeLift=0
  sloshX=0
  sloshZ=0
  burst=0
  timeSinceShake=30
  private constellations=false
  active=true
  dragging=false
  private yawGoal=0
  private pitchGoal=defaultTilt
  private zoomGoal=1
  private yawSpeed=0
  private sky=0
  private kickSpeed=0
  private tiltSpeed=0
  private liftSpeed=0
  private sloshSpeedX=0
  private sloshSpeedZ=0
  private residual=0

  constructor(private options:GlobeOptions){
    this.count=clamp(Math.floor(finite(options.count,1)),1,ports.length)
    this.selected=clamp(Math.floor(finite(options.selected,0)),0,this.count-1)
    this.settings=options.settings
    this.yaw=this.yawGoal=defaultYaw[this.selected]
  }

  get still(){return !this.settings.motion}
  private signal(action:GlobeAction){this.options.onAction(action)}
  reset(){
    const destination=defaultYaw[this.selected]
    this.yawGoal=this.yaw+wrapAngle(destination-this.yaw)
    this.zoomGoal=1
    this.pitchGoal=defaultTilt
    this.yawSpeed=0
    if(this.still)this.snap()
  }
  private snap(){
    this.yaw=this.yawGoal
    this.pitch=this.pitchGoal
    this.zoom=this.zoomGoal
    this.yawSpeed=0
    this.phase=this.sky
    this.shakeTilt=this.shakeLift=this.sloshX=this.sloshZ=0
    this.tiltSpeed=this.liftSpeed=this.sloshSpeedX=this.sloshSpeedZ=0
    this.kick=this.kickSpeed=0
    this.residual=0
  }
  align(){
    if(!this.active)return
    this.reset();this.signal('turn')
  }
  choose(index:number){
    if(!this.active||index<0||index>=this.count||!Number.isInteger(index))return
    if(index===this.selected){this.align();return}
    const direction=index>this.selected?-1:1
    this.selected=index
    this.yawGoal=defaultYaw[index]
    this.pitchGoal=defaultTilt;this.zoomGoal=1
    this.dragging=false;this.timeSinceShake=30;this.constellations=false
    this.snap()
    if(!this.still){this.yaw+=direction*.272;this.zoom=.947}
    this.signal('turn')
  }
  command(action:GlobeCommand){
    if(!this.active)return
    switch(action){
      case 'prev':
      case 'next':
        if(this.count>1)this.choose((this.selected+this.count+(action==='prev'?-1:1))%this.count)
        return
      case 'left':
      case 'right':
        this.yawSpeed=0
        this.yawGoal+=(action==='left'?-1:1)*.294
        this.signal('turn')
        break
      case 'up':
      case 'down':
        this.pitchGoal=clamp(this.pitchGoal+(action==='up'?1:-1)*.079,minimumTilt,maximumTilt)
        this.signal('turn')
        break
      case 'sky':
        this.night=!this.night
        this.constellations=false
        this.sky=Number(this.night)
        this.signal('sky')
        break
      case 'shake':{
        this.burst++
        this.constellations=this.night&&this.count===ports.length
        this.timeSinceShake=0
        if(!this.still){
          const side=this.burst%2?1:-1
          this.tiltSpeed=side*2.031
          this.liftSpeed=1.053
          this.kickSpeed=.332
          this.kick=.947
          this.sloshSpeedX=side*.839
          this.sloshSpeedZ=.366
        }
        this.signal('shake')
        break
      }
    }
    if(this.still)this.snap()
  }
  invoke(action:'close'|'photo'){
    if(this.active)this.signal(action)
  }
  grab(){
    if(!this.active)return
    this.dragging=true
    this.yawGoal=this.yaw
    this.pitchGoal=this.pitch
    this.yawSpeed=0
  }
  drag(dx:number,dy:number,span:number,seconds:number){
    if(!this.active||!this.dragging)return
    const gain=clamp(finite(this.settings.sensitivity,1),.2,2.8)/Math.max(120,span)
    const turn=clamp(dx*gain*3.76,-1.4,1.4)
    this.yawGoal+=turn
    this.pitchGoal=clamp(this.pitchGoal+dy*gain*.962,minimumTilt,maximumTilt)
    if(!this.still){
      const speed=clamp(turn/clamp(seconds,.008,.091),-4.2,4.2)
      this.yawSpeed=mix(this.yawSpeed,speed,.466)
      this.sloshSpeedX=clamp(this.sloshSpeedX+turn*.15,-.422,.422)
    }
    this.yaw=this.yawGoal
    this.pitch=this.pitchGoal
  }
  release(quiet=false){
    const wasDragging=this.dragging
    this.dragging=false
    if(quiet||this.still)this.yawSpeed=0
    if(wasDragging&&!quiet&&this.active)this.signal('turn')
  }
  magnify(factor:number){
    if(!this.active||!Number.isFinite(factor))return
    this.zoomGoal=clamp(this.zoomGoal*clamp(factor,.25,4),.821,1.524)
    if(this.still||this.dragging)this.zoom=this.zoomGoal
  }
  setActive(active:boolean){
    this.active=active
    if(!active)this.release(true)
  }
  private spring(h:number){
    this.tiltSpeed-=(300*this.shakeTilt+9.1*this.tiltSpeed)*h
    this.shakeTilt=clamp(this.shakeTilt+h*this.tiltSpeed,-.154,.154)
    this.liftSpeed-=(375*this.shakeLift+13.1*this.liftSpeed)*h
    this.shakeLift=clamp(this.shakeLift+h*this.liftSpeed,-.056,.067)
    this.sloshSpeedX-=(111*this.sloshX+3.43*this.sloshSpeedX)*h
    this.sloshSpeedZ-=(84*this.sloshZ+3.24*this.sloshSpeedZ)*h
    this.sloshX=clamp(this.sloshX+h*this.sloshSpeedX,-.113,.113)
    this.sloshZ=clamp(this.sloshZ+h*this.sloshSpeedZ,-.081,.081)
    this.kickSpeed-=(7.37*this.kick+4.9*this.kickSpeed)*h
    this.kick=clamp(this.kick+h*this.kickSpeed)
  }
  tick(elapsed:number){
    const dt=this.active?clamp(finite(elapsed,0),0,.083):0
    if(this.still){this.snap();return 0}
    if(dt===0)return 0
    this.timeSinceShake+=dt
    this.clock+=dt
    if(!this.dragging){
      const decay=Math.exp(-4.1*dt)
      this.yawGoal+=this.yawSpeed*(1-decay)/4.1
      this.yawSpeed*=decay
      this.yaw=mix(this.yaw,this.yawGoal,ease(dt,12.3))
      this.pitch=mix(this.pitch,this.pitchGoal,ease(dt,12.6))
      this.zoom=mix(this.zoom,this.zoomGoal,ease(dt,13.7))
    }
    this.phase=mix(this.phase,this.sky,ease(dt,4.1))
    if(Math.abs(this.phase-this.sky)<.001)this.phase=this.sky
    this.residual+=dt
    while(this.residual>=RATE){this.spring(RATE);this.residual-=RATE}
    if(Math.abs(this.yaw)>100){
      const offset=this.yaw-wrapAngle(this.yaw)
      this.yaw-=offset;this.yawGoal-=offset
    }
    return dt
  }
  get nightMix(){return smooth(this.phase)}
  /** A full collection traces one circuit from the next port back to this one. */
  get postalSky(){
    if(!this.constellations||this.timeSinceShake>10)return 0
    return this.still?4.16:Math.max(0,this.timeSinceShake-.618)
  }
}
