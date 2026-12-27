import * as THREE from 'three'
import type {EnvironmentFrame,IslandId,Quality} from '../contracts'
import {home,ports,type Harbor} from '../content/world'

export const FESTIVAL_DURATION=40
export const FESTIVAL_LOOP=49.812
type PortName=Pick<Harbor,'id'>|IslandId
function offset(port:PortName){
  const name=typeof port==='string'?port:port.id
  // One bloom travels the old route from the lighthouse to the windmill,
  // then on through the other ports. Adjacent ports never peak together.
  const stop=(ports.findIndex(p=>p.id===name)+1)%ports.length
  return 17.06-stop*(FESTIVAL_LOOP/ports.length)
}
/** Port-local seconds within the repeating display; the ceremony always uses raw elapsed time. */
export function festivalLocalTime(port:PortName,elapsed:number){
  const phase=(elapsed+offset(port))%FESTIVAL_LOOP
  return phase<0?phase+FESTIVAL_LOOP:phase
}
/** Earliest free-mode elapsed time for a given cue at this port. */
export function festivalMoment(port:PortName,cue=30.96){
  const value=(cue-offset(port))%FESTIVAL_LOOP
  return value<0?value+FESTIVAL_LOOP:value
}
export type FestivalMode='off'|'ceremony'|'festival'
export interface Festival {
  readonly root:THREE.Group
  setQuality(quality:Quality):void
  update(f:EnvironmentFrame,wave:(x:number,z:number)=>number,mode:FestivalMode,elapsed:number,strength?:number):void
  dispose():void
}
export type Xyz=readonly [number,number,number]
export type V=THREE.Vector3
export type Wave=(x:number,z:number)=>number
export interface Clock {
  scene:EnvironmentFrame
  wave:Wave
  story:boolean
  t:number
  strength:number
  q:number
}
export const {sin,cos,abs,min,max,exp,sqrt,pow}=Math
export const TAU=Math.PI*2
export const cap=(x:number)=>min(1,max(0,x))
export function fade(start:number,end:number,t:number){const f=cap((t-start)/(end-start));return f*f*(3-2*f)}
export function gate(t:number,a:number,b:number,c:number,d:number){return fade(a,b,t)*(1-fade(c,d,t))}
export const fract=(v:number)=>v-Math.floor(v)
export const mix=(a:number,b:number,t:number)=>a+(b-a)*t
export const rnd=(seed:number)=>()=>{
  seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5
  return (seed>>>0)/4294967296
}
export function site(port:Harbor,x:number,y:number,z:number,out:V=new THREE.Vector3()):V{
  const s=sin(port.yaw),c=cos(port.yaw)
  return out.set(port.x+x*c+z*s,y,port.z-x*s+z*c)
}
export const inHarbor=(x:number,y:number,z:number,out?:V)=>site(home,x,y,z,out)
export function planarDistance(v:V,p:{x:number,z:number}){
  return Math.hypot(p.x-v.x,p.z-v.z)
}
/** Clip against a widened horizontal frustum, shared with the sea's overscanned
 * mirror pass. Vertical clipping is deliberately left to WebGL so a rocket
 * above the camera can still be reflected below it. */
export function inFrame(camera:THREE.PerspectiveCamera,x:number,y:number,z:number,r:number){
  const dx=x-camera.position.x,dz=z-camera.position.z
  const m=camera.matrixWorld.elements
  const depth=-dx*m[8]+camera.position.y*m[9]-dz*m[10]+abs(y*m[9])
  if(depth< -r)return false
  const side=max(0,abs(dx*m[0]-camera.position.y*m[1]+dz*m[2])-abs(y*m[1]))
  const slope=1.182/camera.projectionMatrix.elements[0]
  return side<max(0,depth)*slope+r*sqrt(1+slope*slope)
}
export function attention(camera:THREE.PerspectiveCamera,p:V){
  const dx=p.x-camera.position.x,dy=p.y-camera.position.y,dz=p.z-camera.position.z
  const m=camera.matrixWorld.elements
  const ahead=-dx*m[8]-dy*m[9]-dz*m[10]
  const outside=abs(dx*m[0]+dy*m[1]+dz*m[2])-max(0,ahead)/camera.projectionMatrix.elements[0]
  return (1-fade(-13,42,outside))*fade(-15,22,ahead)
}
export const anchor:Record<Harbor['id'],Xyz>={
  home:[6,31.503,-4.506],
  mill:[-3.913,22.21,-4.898],
  bell:[7.411,26.465,-2.376],
  garden:[.135,21.237,-4.146],
  whale:[10.589,25.004,-3.842],
  stars:[9.112,16.873,3.017],
  dawn:[0,15.138,-3.071],
}
export const stations=ports.map(p=>site(p,...anchor[p.id]))
export const mailOrigin=inHarbor(-3.259,4.321,11.517)
export const emblemOrigin=inHarbor(0,62,-40)

// Nonuniform cubic Hermite keys. Tangents are expressed in metres per second,
// maintaining continuous speed through the bank, water skim and tower crossing.
const route:readonly (readonly [number,number,number,number])[]=[
  [-1,-3.259,4.321,11.517],[.25,-3.259,4.356,11.582],[1.184,-3.218,4.917,11.917],
  [2.461,-2.692,5.944,12.672],[3.716,-.637,7.416,14.672],[5.234,5.504,9.861,14.995],
  [6.951,10.616,14.416,12.832],[8.584,13.153,16.394,19.641],[10.267,9.132,14.611,32.452],
  [12.349,-1.757,8.052,43.833],[14.126,-15.84,4.337,54.78],[16.249,-22.73,2.969,69.871],
  [18.624,-13.39,5.729,82.512],[21.088,3.257,14.559,70.846],[23.587,18.867,21.286,52.272],
  [26.031,24.32,30.951,23.168],[28.175,16.852,39.136,4.451],[30.647,-2.674,47.911,-15.664],
  [32.861,-12.661,42.742,-6.691],[35.124,-18.646,26.417,8.769],[37.262,-9.488,11.146,23.122],
  [39.019,-1.817,5.938,30.027],[40,-.691,4.369,32.099],[41,-.652,4.291,32.318],
]
const times=route.map(k=>k[0])
const tangents=route.map((_,i)=>{
  const lo=route[max(0,i-1)],hi=route[min(route.length-1,i+1)]
  const reciprocal=1/(hi[0]-lo[0])
  return [(hi[1]-lo[1])*reciprocal,(hi[2]-lo[2])*reciprocal,(hi[3]-lo[3])*reciprocal]
})
export function leadPoint(t:number,out:V=new THREE.Vector3()){
  let i=0
  while(i<times.length-2&&t>times[i+1])i++
  const a=route[i],b=route[i+1]
  const span=b[0]-a[0],s=cap((t-a[0])/span),s2=s*s,s3=s2*s
  const h0=2*s3-3*s2+1,h1=-2*s3+3*s2
  const h2=(s3-2*s2+s)*span,h3=(s3-s2)*span
  const u=tangents[i],v=tangents[i+1]
  const x=h0*a[1]+h1*b[1]+h2*u[0]+h3*v[0]
  const y=h0*a[2]+h1*b[2]+h2*u[1]+h3*v[1]
  const z=h0*a[3]+h1*b[3]+h2*u[2]+h3*v[2]
  return inHarbor(x,y,z,out)
}

export type Pyrotechnic='peony'|'willow'|'ring'|'chrysanthemum'|'fan'
export interface Salute {
  second:number
  flight:number
  x:number
  y:number
  z:number
  radius:number
  color:number
  style:Pyrotechnic
}
const cue=(second:number,flight:number,x:number,y:number,z:number,radius:number,color:number,style:Pyrotechnic):Salute=>
  ({second,flight,x,y,z,radius,color,style})
/** These times denote the sky blooms. Lift-off precedes each by its flight time. */
export const FESTIVAL_BURSTS:readonly Salute[]=[
  cue(17.78,1.91,-27,27,-25,11,0xffbd70,'fan'),
  cue(18.56,1.82,32,33,-31,12,0xff9255,'peony'),
  cue(20.04,2.08,-43,42,-43,17,0xff9683,'chrysanthemum'),
  cue(20.82,2.15,48,44,-46,16,0x7adaff,'willow'),
  cue(21.61,1.94,-19,52,-55,12,0xffda79,'ring'),
  cue(22.14,2.08,14,56,-56,16,0xffebbe,'peony'),
  cue(23.1,1.93,-56,28,-26,9,0x86ffe9,'fan'),
  cue(23.27,1.72,56,29,-28,9,0xff7158,'fan'),
  cue(24.82,2.18,-62,48,-42,18,0xc7a7ff,'willow'),
  cue(25.31,2.23,64,46,-48,17,0xff8c98,'chrysanthemum'),
  cue(27.18,1.83,-51,28,-28,11,0xffb457,'ring'),
  cue(27.28,1.77,51,31,-26,12,0x85f6e3,'ring'),
  cue(29.78,2.16,-65,52,-51,17,0xf88c69,'peony'),
  cue(30.17,2.09,67,49,-48,19,0x96c9ff,'peony'),
  cue(32.08,1.96,-53,35,-41,15,0xffc675,'chrysanthemum'),
  cue(32.22,1.98,52,38,-43,16,0xffc675,'chrysanthemum'),
  cue(33.72,2.28,0,68.17,-60,24,0xffd887,'willow'),
]
