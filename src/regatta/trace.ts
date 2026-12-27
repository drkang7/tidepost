import { clamp, delta, mix, type Point } from '../core/math'
import type { BoatState } from '../core/navigation'

export const TICK=1/120
export const MAX_SEGMENTS=2048
const quantizePosition=16
const quantizeAngle=8192
export type Trace = { stride:number, trace:number[], time:number }
export type RecordedPose = Point & {yaw:number,visible:number}

export class Recorder {
  private interval=15
  private values:number[]=[]
  constructor(start:BoatState) { this.append(start) }
  private append(p:BoatState) {
    this.values.push(Math.round(p.x*quantizePosition),Math.round(p.z*quantizePosition),Math.round(p.yaw*quantizeAngle))
  }
  private coarsen() {
    // Preserve sample zero and every second pose on unusually long practice
    // runs. The stored route stays bounded regardless of detours and pauses.
    const a=this.values
    let k=0
    for(let j=0;j<a.length;j+=6) {
      a[k++]=a[j]
      a[k++]=a[j+1]
      a[k++]=a[j+2]
    }
    a.length=k
    this.interval*=2
  }
  sample(ticks:number,b:BoatState) {
    if(ticks%this.interval!==0)return
    if(this.values.length/3>=MAX_SEGMENTS+1)this.coarsen()
    if(ticks%this.interval===0)this.append(b)
  }
  finish(time:number,b:BoatState):Trace {
    if(this.values.length/3>=MAX_SEGMENTS+1 && time>MAX_SEGMENTS*this.interval*TICK*1000)this.coarsen()
    const stride=Math.round(this.interval*TICK*1000)
    const expected=Math.ceil(time/stride)+1
    if(this.values.length/3>=expected)this.values.length=(expected-1)*3
    this.append(b)
    return {time,stride,trace:this.values.slice()}
  }
}

/** Return a point on the best run. A recovery jump never crosses dry land. */
export function ghostAt(record:Trace,time:number):RecordedPose {
  const {trace,stride}=record
  const n=trace.length/3
  const elapsed=clamp(time,0,record.time)
  const i=clamp(Math.floor(elapsed/stride),0,n-2)
  const a=i*3,b=a+3
  const duration=Math.min(stride,record.time-i*stride)
  const ratio=clamp((elapsed-i*stride)/Math.max(1,duration))
  const jump=Math.hypot(trace[b]-trace[a],trace[b+1]-trace[a+1])/quantizePosition>duration*.021+.34
  const t=jump?(ratio>.5?1:0):ratio
  const alpha=jump?Math.abs(2*ratio-1):1
  const begin=trace[a+2]/quantizeAngle
  const yaw=begin+delta(trace[b+2]/quantizeAngle,begin)*t
  return {
    x:mix(trace[a],trace[b],t)/quantizePosition,
    z:mix(trace[a+1],trace[b+1],t)/quantizePosition,
    yaw,visible:alpha
  }
}
