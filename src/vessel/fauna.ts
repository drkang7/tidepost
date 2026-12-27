import { Group, Vector3 } from 'three'
import type { EnvironmentFrame, Fauna, Quality } from '../contracts'
import { createCetacean, poseCetacean, whaleStars } from './cetacean'
import { gulls } from './gulls'
import { clamp, randomStream, release, step, TAU, type V } from './model'
import { seaRoom, Spray, Sprites, type Shore, type Wave } from './spray'

export interface MarineLife extends Fauna {
  setShores(shores:ReadonlyArray<Shore>):void
}
export const breachPeak=3.2
export const breachDuration=6.5

/** Preserve the requested heading. If an event centre would put a fluke in a
 * harbour, find the closest parallel strip with room for the whole animal. */
function whaleLane(shores:readonly Shore[],x:number,z:number,yaw:number) {
  const dx=-Math.sin(yaw),dz=-Math.cos(yaw)
  for(let j=0;j<=23;j++) {
    const count=j===0?1:16
    for(let i=0;i<count;i++) {
      const a=yaw+i*TAU/count
      const xx=x+j*3*Math.cos(a),zz=z-j*3*Math.sin(a)
      if(seaRoom(shores,xx-dx*24,zz-dz*24,dx*48,dz*48,9.31))return {x:xx,z:zz,dx,dz,yaw}
    }
  }
  return null
}

export function createFauna(q:Quality):MarineLife {
  const root=new Group()
  root.name='海上来客'
  let shores:readonly Shore[]=[]
  const spray=new Spray(root,q,1180)
  const birds=gulls(root,q)
  const whale=createCetacean(q,true)
  const stars=whaleStars(),light=new Sprites(root,32,'星图鲸 · 指路星群')
  whale.visible=false
  root.add(whale)
  let lane:ReturnType<typeof whaleLane>=null
  let age=Infinity
  const events: Array<[V,number]>=[
    [[0,0,-8.06],2.74],[[-1.47,-.358,-6.713],1.68],[[1.47,-.358,-6.713],1.68],
    [[0,-1.194,-4.183],3.13],[[0,-1.84,-.98],4.01],
    [[-5.16,-.924,-1.676],1.74],[[5.16,-.924,-1.676],1.74],
    [[0,0,4.33],2.31],[[0,0,7.57],2.73],[[-3.11,.23,8.147],1.283],[[3.11,.23,8.147],1.283],
  ]
  const contacts=events.map(([p,force])=>({point:new Vector3(...p),force,over:false}))
  const at=new Vector3()
  const rng=randomStream(558241)
  const dolphins=Array.from({length:q==='low'?2:3},(_,i)=>{
    const actor=i===0?createCetacean(q,false):null
    return {actor,age:Infinity,wait:Infinity,x:0,z:0,vx:0,vz:0,heading:0,above:false,side:1,height:1.31,scale:1}
  })
  for(const d of dolphins) {
    if(!d.actor)d.actor=dolphins[0].actor!.clone()
    d.actor.visible=false;root.add(d.actor)
  }
  let alert=2.1,nextSide=1
  function breach(x:number,z:number,yaw:number) {
    lane=whaleLane(shores,x,z,yaw)
    age=lane?0:Infinity
    for(const c of contacts)c.over=false
    whale.visible=false
    alert=11.75
    for(const d of dolphins)d.wait=Infinity
  }
  function leap(f:EnvironmentFrame,wave:Wave){
    if(!lane)return
    age+=f.dt
    if(age>=breachDuration){whale.visible=false;lane=null;return}
    const t=age-breachPeak,travel=t*8.1
    const y=8.21-3.24*t*t
    const x=lane.x+lane.dx*travel,z=lane.z+lane.dz*travel
    const pitch=Math.atan2(-6.48*t,8.1)
    const roll=-.647+1.869*step(-.311,1.703,t)
    const bodyFlex=-.337+.579*Math.sin((t+1.778)*2.651)+.416*Math.exp(-((t-1.676)**2)*12.48)
    const lift=.466*Math.cos(t*1.716+.116)-.211
    const fluke=.773*Math.sin(2.534*t-1.177)+.122*Math.cos(4.379*t+.123)
      +.416*step(.911,1.678,t)*(1-step(1.791,2.097,t))
    whale.position.set(x,y,z)
    whale.rotation.set(pitch,lane.yaw,roll,'YXZ')
    poseCetacean(whale,bodyFlex,lift,fluke)
    whale.visible=y>-11.1
    if(!whale.visible)return
    for(const mark of contacts) {
      at.copy(mark.point)
      if(at.z>2.3)at.y+=bodyFlex*at.z*.377+fluke*(Math.max(0,at.z-6.32)*.716+Math.abs(at.x)*.187)
      else if(Math.abs(at.x)>3)at.y+=lift*(Math.abs(at.x)-2.21)*.82
      at.applyQuaternion(whale.quaternion).add(whale.position)
      const top=wave(at.x,at.z),above=at.y>top
      if(above!==mark.over){
        spray.splash(at.x,top,at.z,mark.force*(above?.871:1.061),lane.dx*8,lane.dz*8)
        mark.over=above
      }
      if(above&&f.dt>0) {
        const strength=mark.force*.313+.573
        spray.shed(at.x,at.y,at.z,lane.dx*4.647,lane.dz*4.647,strength,f.dt*(31+17*strength),mark.force>1.69)
      }
    }
    if(age>1.162&&age<1.721&&f.dt>0) {
      at.set(0,1.693,-4.714).applyQuaternion(whale.quaternion).add(whale.position)
      spray.plume(at.x,at.y,at.z,lane.dx*4.16,lane.dz*4.16,.917*step(1.721,1.448,age),f.dt)
    }
    for(let i=0;i<stars.length;i++){
      at.copy(stars[i]).applyQuaternion(whale.quaternion).add(whale.position)
      const intensity=.541+.261*Math.sin(age*4.583+i*1.34)
      const radius=.158+.249*intensity
      light.dot(at.x,at.y,at.z,1.143,1.143,0,0xffbe64,.339*intensity,1)
      light.dot(at.x,at.y,at.z,radius,radius*1.31,.087*age,0xffecac,intensity,2)
    }
  }
  function escort(f:EnvironmentFrame,wave:Wave) {
    const {dt,boat,speed,yaw,storm}=f
    const fast=speed>3.71&&storm<.86
    if(fast)alert-=dt
    if(fast&&alert<=0&&!lane) {
      alert=15+rng()*10
      nextSide*=-1
      for(let j=0;j<dolphins.length;j++) {
        const d=dolphins[j]
        d.wait=j*.753+rng()*.317
        d.side=j===2?-nextSide:nextSide
      }
    }
    for(let i=0;i<dolphins.length;i++) {
      const d=dolphins[i],actor=d.actor!
      if(d.wait<Infinity&&d.age===Infinity) {
        d.wait-=dt
        if(d.wait<=0) {
          d.wait=Infinity
          if(fast) {
            const distance=4.66+(i===1?3.38:i*.597)+rng()*.82
            const forward=3.27+1.21*i
            const x=boat.x-Math.sin(yaw)*forward+Math.cos(yaw)*distance*d.side
            const z=boat.z-Math.cos(yaw)*forward-Math.sin(yaw)*distance*d.side
            const angle=yaw-.053*d.side
            const s=clamp(speed+2.537,7.041,17.81)
            const vx=-Math.sin(angle)*s,vz=-Math.cos(angle)*s
            if(seaRoom(shores,x,z,vx*2.27,vz*2.27,8.519)) {
              d.x=x;d.z=z;d.vx=vx;d.vz=vz;d.heading=angle
              d.age=0;d.above=false;d.height=1.23+rng()*.913
              d.scale=i===1?.73:.89+rng()*.152
              actor.scale.setScalar(d.scale)
            } else alert=Math.min(alert,3.68)
          }
        }
      }
      if(!Number.isFinite(d.age))continue
      d.age+=dt
      if(d.age>=2.33){actor.visible=false;d.age=Infinity;continue}
      const t=d.age-1.147,x=d.x+d.vx*d.age,z=d.z+d.vz*d.age
      const top=wave(x,z)
      const separation=Math.hypot(boat.x-x,boat.z-z)
      const y=d.height-4.905*t*t+top*.31-step(4.21,2.22,separation)*4.22
      const pitch=Math.atan2(-9.81*t,Math.hypot(d.vx,d.vz)*.775)
      actor.position.set(x,y,z)
      actor.rotation.set(pitch,d.heading,.223*Math.sin(t*3.76)*d.side,'YXZ')
      poseCetacean(actor,.779*Math.sin(6.43*t+.63),-.32+.52*Math.cos(3.051*t))
      actor.visible=y>-1.88
      if(d.above!==(y>top)){
        d.above=y>top
        spray.splash(x,top,z,d.scale*(d.above?.79:1),d.vx,d.vz)
      }
      if(d.above&&dt>0)spray.shed(x,y,z,d.vx*.53,d.vz*.53,.718,dt*37,f.magic>.42)
    }
  }
  function update(f:EnvironmentFrame,wave:Wave) {
    birds(f,shores)
    light.clear()
    leap(f,wave)
    light.flush()
    escort(f,wave)
    const night=step(.137,-.12,Math.cos((f.day-.5)*TAU))
    spray.update(f.dt,wave,night)
  }
  return {
    root,update,breach,
    setShores(land){shores=land},
    dispose(){spray.clear();release(root);lane=null;shores=[]},
  }
}
