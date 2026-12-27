export type Point = {x:number, z:number}
export const TAU = Math.PI * 2
export const RAD = Math.PI / 180
export const clamp = (v:number, min=0, max=1) => Math.max(min, Math.min(max,v))
export const wrap = (v:number, period=1) => ((v % period) + period) % period
export const smooth = (x:number) => { const t = clamp(x); return t*t*(3-2*t) }
export const mix = (a:number,b:number,t:number) => a+(b-a)*t
export const approach = (a:number,b:number,rate:number,dt:number) => mix(a,b,1-Math.exp(-rate*dt))
export const delta = (to:number, from:number) => wrap(to-from+Math.PI,TAU)-Math.PI
export const turnTo = (a:number,b:number,rate:number,dt:number) => a+delta(b,a)*(1-Math.exp(-rate*dt))
export const distance = (a:Point,b:Point) => Math.hypot(a.x-b.x,a.z-b.z)
export const bearing = (from:Point,to:Point) => Math.atan2(from.x-to.x,from.z-to.z)
export const shift = (p:Point,yaw:number,length:number):Point => ({x:p.x-Math.sin(yaw)*length,z:p.z-Math.cos(yaw)*length})
export const local = (p:Point,yaw:number,right:number,back:number):Point => ({
  x:p.x+right*Math.cos(yaw)+back*Math.sin(yaw), z:p.z-right*Math.sin(yaw)+back*Math.cos(yaw)
})
export const relative = (origin:Point,yaw:number,p:Point) => ({
  x:(p.x-origin.x)*Math.cos(yaw)-(p.z-origin.z)*Math.sin(yaw),
  z:(p.x-origin.x)*Math.sin(yaw)+(p.z-origin.z)*Math.cos(yaw)
})
export const lerpPoint = (a:Point,b:Point,t:number):Point => ({x:mix(a.x,b.x,t),z:mix(a.z,b.z,t)})
export function pointSegmentDistance(p:Point,a:Point,b:Point) {
  const x=b.x-a.x,z=b.z-a.z
  return distance(p,lerpPoint(a,b,clamp(((p.x-a.x)*x+(p.z-a.z)*z)/(x*x+z*z||1))))
}
export const degrees = (yaw:number) => Math.round(wrap(-yaw/RAD,360))%360
export const heading = (yaw:number) => String(degrees(yaw)).padStart(3,'0')+'°'
export const clockText = (day:number) => {
  const m = Math.floor(wrap(day)*1440)
  return String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0')
}
export const meters = (n:number) => n>=1000?(n/1000).toFixed(2)+' km':Math.round(n)+' m'
export function rng(seed:number) {
  return () => {
    let t=seed+=0x6d2b79f5
    t=Math.imul(t^t>>>15,t|1)
    t^=t+Math.imul(t^t>>>7,t|61)
    return ((t^t>>>14)>>>0)/4294967296
  }
}
