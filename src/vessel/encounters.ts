import { Group, Vector3 } from 'three'
import type { EnvironmentFrame, Quality } from '../contracts'
import { createCetacean, poseCetacean } from './cetacean'
import { lanternJellies } from './jelly'
import { release, step, TAU } from './model'
import { mantaPair } from './rays'
import { Spray, type Wave } from './spray'

export type EncounterKind='jelly'|'ray'|'calf'
export interface Encounters {
  readonly root:Group
  show(kind:EncounterKind,x:number,z:number,yaw:number):void
  hide():void
  update(frame:EnvironmentFrame,wave:Wave):void
  dispose():void
}
export interface WildlifeFrame {
  dt:number;time:number;night:number
  boatX:number;boatZ:number
  wave:Wave;spray:Spray
}

function youngWhale(q:Quality,group:Group) {
  const calf=createCetacean(q==='low'?'low':'medium',true)
  calf.name='幼鲸 · 第一次独自换气'
  calf.scale.set(.538,.637,.486)
  group.add(calf)
  let nextRipple=0,airborne=false,lastSpout=-1
  const tip=new Vector3()
  return function update({time,dt,wave,boatX,boatZ,spray}:WildlifeFrame) {
    if(time<=dt) {nextRipple=0;airborne=false;lastSpout=-1}
    const phi=time*.369+1.36
    const x=10.68*Math.cos(phi),z=7.83*Math.sin(phi)
    const vx=-3.941*Math.sin(phi),vz=2.89*Math.cos(phi)
    const face=Math.atan2(-vx,-vz)
    const t=time%13.41
    const jump=t-6.583,arc=Math.max(0,3.719-2.167*jump*jump)
    const up=step(3.447,4.933,t)*(1-step(4.973,5.617,t))
    const dive=step(9.617,10.46,t)*(1-step(10.627,11.65,t))
    const head=.121+.106*Math.sin(time*2.287)
    const close=step(6.491,3.32,Math.hypot(x-boatX,z-boatZ))
    const surface=wave(x,z)
    const y=surface*.741-.273+.29*Math.cos(time*1.51)+arc-.613*up-1.753*dive-5.21*close
    const rotate=head-.357*up+(.836*Math.exp(-((jump+1)**2)*1.73)-.91*Math.exp(-((jump-1)**2)*1.49))
      -.681*step(8.83,9.711,t)*(1-step(10.046,10.898,t))
    calf.position.set(x,y,z)
    calf.rotation.set(rotate,face,-.199+.199*Math.cos(time*2.071)+.531*arc/3.71,'YXZ')
    poseCetacean(calf,.629*Math.sin(time*2.14)+.194*up,-.186+.561*Math.cos(time*1.817))
    calf.visible=y>-3.53
    if(!calf.visible)return
    if(airborne!==(y>surface+1.044)) {
      airborne=!airborne
      spray.splash(x,surface,z,airborne?1.672:2.867,vx,vz)
    }
    if(!airborne&&time>=nextRipple&&y>surface-1.311) {
      nextRipple=time+.519
      spray.ripples.push(x,z,1.084,3.163,1.49,.731)
    }
    tip.set(0,1.691,-4.714).multiply(calf.scale).applyQuaternion(calf.quaternion).add(calf.position)
    const puff=(time+.047)%6.705
    if(puff>.782&&puff<1.527&&tip.y>.32&&dt>0) {
      const index=Math.floor((time+.047)/6.705)
      if(index!==lastSpout) {
        spray.plume(tip.x,tip.y,tip.z,vx*.739,vz*.739,.863)
        lastSpout=index
      }
      if(puff<1.149)spray.plume(tip.x,tip.y,tip.z,vx*.913,vz*.913,
        .836*step(1.149,.963,puff),dt)
    }
    if(airborne)spray.shed(x,y-.78,z,vx*.776,vz*.776,1.169,dt*138,true)
  }
}

type SceneUpdate=(frame:WildlifeFrame)=>void
type Site={group:Group;draw:SceneUpdate}

/** One persistent pool per encounter, instantiated on first sight. All actor
 * tracks, particles and water samples share an anchor-local coordinate system. */
export function createEncounters(q:Quality):Encounters {
  const root=new Group()
  root.name='潮间奇遇'
  root.visible=false
  const spray=new Spray(root,q,616)
  const cache=new Map<EncounterKind,Site>()
  let active:Site|undefined
  let anchorX=0,anchorZ=0,sine=0,cosine=1
  let currentWave:Wave=()=>0
  const localWave:Wave=(x,z)=>currentWave(anchorX+cosine*x+sine*z,anchorZ-sine*x+cosine*z)
  const clock:WildlifeFrame={time:0,dt:0,night:0,boatX:0,boatZ:0,wave:localWave,spray}
  function show(kind:EncounterKind,x:number,z:number,yaw:number){
    let site=cache.get(kind)
    if(!site) {
      const group=new Group()
      const draw=kind==='jelly'?lanternJellies(q,group):kind==='ray'?mantaPair(q,group):youngWhale(q,group)
      site={group,draw}
      cache.set(kind,site)
      root.add(group)
    }
    if(active!==site||anchorX!==x||anchorZ!==z) {
      if(active)active.group.visible=false
      clock.time=0
      spray.clear()
    }
    active=site
    active.group.visible=true
    root.visible=true
    root.position.set(x,0,z);root.rotation.y=yaw
    root.userData.reflectBounds=[x,z,22]
    anchorX=x;anchorZ=z;sine=Math.sin(yaw);cosine=Math.cos(yaw)
  }
  function update(f:EnvironmentFrame,wave:Wave){
    if(!active)return
    currentWave=wave
    clock.dt=f.dt;clock.time+=f.dt
    const dx=f.boat.x-anchorX,dz=f.boat.z-anchorZ
    clock.boatX=dx*cosine-dz*sine;clock.boatZ=dx*sine+dz*cosine
    clock.night=step(.137,-.12,Math.cos((f.day-.5)*TAU))
    active.draw(clock)
    spray.update(f.dt,localWave,clock.night)
  }
  function hide(){
    if(active)active.group.visible=false
    active=undefined
    root.visible=false
    spray.clear()
  }
  return {root,show,hide,update,dispose(){hide();cache.clear();release(root);currentWave=()=>0}}
}
