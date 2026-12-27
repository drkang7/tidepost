import * as THREE from 'three'
import {kindlePose} from '../islands/kindle/camera'
import {type BoatState} from '../core/navigation'
import {clamp,distance,delta,approach,local,mix,RAD,smooth,turnTo,bearing,shift, type Point} from '../core/math'
import {ports,home,type Harbor} from '../content/world'
import {shores} from '../content/shoals'
import {type Settings} from '../core/archive'
import type { Voyage } from '../core/voyage'

export type Eye={x:number,y:number,z:number}
export type Pose={eye:Eye; aim:Eye; fov:number; roll?:number}
export type Vista={pose:Pose; boat:BoatState;day:number;storm:number;magic:number}
export const from=(a:Point,y:number):Eye=>({x:a.x,y,z:a.z})
export function glance(eye:Eye,yaw:number,pitch:number,fov:number,roll=0):Pose {
  return {eye,aim:from(shift(eye,yaw,40*Math.cos(pitch)),eye.y+40*Math.sin(pitch)),fov,roll}
}
export function aimAt(p:Point,y:number,az:number,range:number,h:number,fov:number):Pose {
  return {eye:from(shift(p,az,-range),h),aim:from(p,y),fov}
}
export const blendEye=(a:Eye,b:Eye,t:number):Eye=>({x:mix(a.x,b.x,t),y:mix(a.y,b.y,t),z:mix(a.z,b.z,t)})
export const blendPose=(a:Pose,b:Pose,t:number):Pose=>({eye:blendEye(a.eye,b.eye,t),aim:blendEye(a.aim,b.aim,t),fov:mix(a.fov,b.fov,t),roll:mix(a.roll??0,b.roll??0,t)})
export const holdBoat=(p:Point,yaw:number,speed=0):BoatState=>({x:p.x,z:p.z,yaw,speed,rudder:0,heel:0})

/** A purpose-composed moving postcard. In portrait the title sits in the sky. */
export function cover(t:number,aspect:number,motion=true):Vista{
  const q=motion?t:0
  const narrow=1-smooth((aspect-.74)/.51)
  const fov=mix(46.5,60,narrow)
  const hf=Math.tan(fov*.5*RAD)*aspect
  const yaw=-.129+.055*narrow+Math.sin(q*.072)*.023
  const depth=mix(103,Math.max(96,32/hf),narrow)
  const offset=mix(.47,.096,narrow)*hf
  const y=5.55+Math.sin(q*.46)*.05+narrow*.67
  const pitch=mix(-.073,-.027,narrow)+.003*Math.sin(.28*q)
  const p=local(home,yaw,-depth*offset,depth)
  const dist=mix(16.82,Math.max(18.46,5.8/hf),narrow)
  const b=local(p,yaw,dist*hf*mix(.185,-.038,narrow),-dist)
  const angle=yaw-.76-.075*Math.sin(q*.15)
  return {pose:glance(from(p,y),yaw,pitch,fov),boat:holdBoat(b,angle,motion?4.6:0),day:.715+Math.sin(q*.035)*.004,magic:0,storm:0}
}

export function whaleMark(p:Harbor=ports[3]){
  const center=local(p,p.yaw,3,p.radius+64)
  return {center,yaw:p.yaw-Math.PI/2}
}
export function whaleShot(t:number,aspect:number):Pose{
  const p=ports[3],{center}=whaleMark(p)
  const s=clamp(t/6.7),track=(s-.5)*19.46
  const retreat=clamp(1.178/aspect,1,2.776)
  const rise=smooth((t-.243)/1.88)*smooth((6.4-t)/2.51)
  const sweep=smooth((t-2.23)/2.34)*smooth((7.5-t)/2.39)
  const eye=local(center,p.yaw,(16.73+9.81*sweep)*retreat+track*.587,retreat*(30.37-4.41*rise+2.37*s-3.2*sweep))
  const at=local(center,p.yaw,track,.713)
  return {eye:from(eye,2.07+.407*Math.sin(Math.PI*s)),aim:from(at,1.283+4.897*rise),fov:41.75+3.951*s}
}

export type Portrait={resident?:Eye;keepsake?:Eye;lamp:Eye}
export function landing(p:Harbor,v:Voyage,aspect:number,anchors:Portrait,motion=true):Pose {
  const i=ports.indexOf(p)
  const time=v.phaseTime
  const portrait=aspect<1
  const yaw=p.yaw
  const anchor=anchors.resident??anchors.keepsake
  const face=anchor?local(p,yaw,anchor.x,anchor.z):p.dock
  const isFinal=v.phase==='ending'
  if(v.phase==='whale')return whaleShot(time,aspect)
  if(v.phase==='kindle')return kindlePose(p,time,aspect,anchors.lamp,!motion)
  if(v.phase==='receipt'&&anchor){
    const eye=local(face,yaw,1.21,portrait?3.72:3.25)
    return {eye:from(eye,anchor.y+.24), aim:from(local(face,yaw,0,0),anchor.y-(portrait?.84:.46)),fov:portrait?52:42}
  }
  const angle=yaw+(isFinal?-.51:portrait?-.23:-.66)+Math.sin(time*.11)*.045
  const base=isFinal?p:local(p,yaw,0,p.radius+3)
  const d=isFinal?(portrait?82:64):(portrait?41:31)
  const side=portrait?0:isFinal?0:-.22*d
  const aimY=isFinal?9.3:i===6?6.1:5.25
  return {eye:from(local(base,angle,0,d),isFinal?22:8.6),
    aim:from(local(base,angle,side,-5),aimY+(portrait?1:0)),fov:isFinal?50:portrait?60:49}
}

export class Lens {
  yaw=0
  pitch=-.198
  free=0
  mode=0
  drift=0
  userZoom=1
  private oldEye=new THREE.Vector3()
  private prev=new THREE.Quaternion()
  private havePose=false
  private height=6
  private chaseYaw=0
  private softness=0
  private holdFov=52
  private wasAspect=0
  snap(){this.havePose=false;this.softness=0}
  blend(rate:number){this.softness=rate}
  center(boat:BoatState){
    this.yaw=this.chaseYaw=boat.yaw; this.pitch=-.198; this.free=0
  }
  orbit(dx:number,dy:number,s:Settings){
    if(this.mode===3)return
    this.free=3.7
    this.yaw+=dx*.0042*s.sensitivity
    this.pitch=clamp(this.pitch+dy*.0033*s.sensitivity,-1.03,.16)
  }
  wheel(dy:number){
    if(this.mode===3)return
    this.userZoom=clamp(this.userZoom*Math.exp(dy*.001),.64,2.45)
  }
  cycle(b:BoatState){return this.switchView((this.mode+1)%4,b)}
  switchView(mode:number,b:BoatState){
    const before=this.mode
    this.mode=clamp(Math.round(mode),0,3)
    this.center(b)
    if(this.mode===3||before===3)this.snap()
    else this.blend(5.2)
    return ['跟船','瞭望','高空','驾驶室'][this.mode]
  }
  chase(v:Voyage,aspect:number,s:Settings,dt:number,seaY:number):Pose {
    const b=v.boat
    if(!this.havePose){this.center(b);this.height=6.47}
    this.free=Math.max(0,this.free-dt)
    const drive=Math.abs(b.speed)/18
    const aft=this.mode===0, fore=this.mode===1
    const vertical=clamp((1.4-aspect)*1.35)
    if(this.mode===3){
      this.center(b)
      const pos=local(b,b.yaw,0,-2.43)
      return glance(from(pos,2.16+seaY*.57),b.yaw,-.079,66+vertical*12,-b.heel*Number(s.motion)*.26)
    }
    if(this.free===0){
      this.chaseYaw=turnTo(this.chaseYaw,b.yaw,s.camera==='loose'?3.8:7.3,dt)
      this.yaw=turnTo(this.yaw,this.chaseYaw,fore?11:s.camera==='loose'?3.7:6.4,dt)
      this.pitch=approach(this.pitch,fore?-.055:aft?-.19:-.574,3.7,dt)
    }else this.chaseYaw=b.yaw
    const motion=s.motion?1:0
    const az=this.yaw
    const north=this.mode===2
    const zoom=this.userZoom
    const fov=(fore?68:north?49:51)+vertical*14+drive*motion*3.4
    if(fore){
      const pos=local(b,b.yaw,0,-2.97)
      return glance(from(pos,2.32+seaY*.76),az,this.pitch,fov,-b.heel*motion*.33)
    }
    const range=(north?31:14.5)*zoom*(1+vertical*.2)
    const tilt=this.pitch+(this.free>0?.0:0)
    const lateral=range*Math.cos(tilt)
    const centered=shift(b,az,-lateral)
    let y0=(north?4.8:3.94)+range*Math.sin(-tilt)+seaY*.37
    y0=Math.max(1.22,y0)
    let safe=lateral
    for(const o of shores){
      if(distance(b,o)>o.radius+lateral+6)continue
      const loc=local({x:0,z:0},-az,o.x-b.x,o.z-b.z)
      const w=o.radius+2.2
      if(Math.abs(loc.x)<w&&loc.z>0){
        const entry=loc.z-Math.sqrt(w*w-loc.x*loc.x)
        if(entry<safe) safe=Math.max(3,entry-.52)
      }
    }
    const k=clamp(safe/lateral)
    y0+=Math.max(0,1-k)*2
    this.height=approach(this.height,y0,north||k<1?8.5:6,dt)
    const eye=from(k<1?shift(b,az,-safe):centered,this.height)
    let q=glance(eye,az,tilt,fov,-b.rudder*drive*motion*.018)
    if(k<1) q=blendPose(q,{eye,aim:from(b,2.36),fov:Math.min(76,fov+9)},smooth((1-k)*1.6))
    return q
  }

  apply(camera:THREE.PerspectiveCamera,p:Pose,dt:number,aspect:number){
    const blend=this.havePose&&this.softness>0&&Math.abs(this.wasAspect-aspect)<.2
    const t=blend?1-Math.exp(-dt*this.softness):1
    camera.position.set(p.eye.x,p.eye.y,p.eye.z)
    camera.up.set(0,1,0)
    camera.lookAt(p.aim.x,p.aim.y,p.aim.z)
    if(p.roll)camera.rotateZ(p.roll)
    if(t<1){
      camera.position.lerp(this.oldEye,1-t)
      camera.quaternion.slerp(this.prev,1-t)
      this.softness+=dt*8
      if(this.softness>15)this.softness=0
    }
    this.oldEye.copy(camera.position);this.prev.copy(camera.quaternion)
    this.holdFov=mix(this.holdFov,p.fov,t)
    if(Math.abs(this.holdFov-camera.fov)>.003||camera.aspect!==aspect){
      camera.aspect=aspect;camera.fov=this.holdFov;camera.updateProjectionMatrix()
    }
    camera.updateMatrixWorld(true)
    this.havePose=true;this.wasAspect=aspect
  }
}
