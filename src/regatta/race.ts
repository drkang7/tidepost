import { bearing, clamp, distance, lerpPoint, relative, shift, type Point } from '../core/math'
import { advanceBoat, createBoatState, within, type BoatState, type Helm } from '../core/navigation'
import { Recorder, TICK, type Trace } from './trace'
import { calibrated, HelmTape, HORN, RECOVER } from './tape'
import { tracks, type Gate, type CourseId, type Track } from './tracks'

export type RunRecord = Trace & {
  id:CourseId
  splits:number[]
  centres:number
  streak:number
  bumps:number
  returns:number
}
export type TurnEvent =
  | { kind:'gate'; index:number; gain:number; centre:boolean; chain:number }
  | { kind:'tick'|'go'|'miss'|'bump'|'signal'|'finish'|'recover'|'brake' }

// Retain a few exact observations per stage of a run. They are re-derived
// when a TPR is verified and do not enlarge the public v1 score archive.
export type Incident=Point&{ms:number;overrun?:number}
export type LegNotes={
  misses:number;bumps:number;returns:number
  firstMiss?:Incident;firstBump?:Incident;firstReturn?:Incident
  crossing?:Point&{offset:number;speed:number}
}

export const reserve=5
export const centreRatio=.4
export const dockTolerance=9.7
export const dockSpeed=2.36
export const dockHold=.54
export const boostGain=(centre:boolean)=>centre?3.25:1.55

/** Detect a directed segment crossing even when no sample lands on the line. */
export function crossGate(g:Gate,from:Point,to:Point) {
  const a=relative(g,g.yaw,from),b=relative(g,g.yaw,to)
  if(a.z<=0||b.z>0)return null
  const fraction=a.z/(a.z-b.z)
  const offset=a.x+fraction*(b.x-a.x),lateral=Math.abs(offset)
  return {
    fraction, lateral, offset, passes:lateral<=g.halfWidth+1e-7,
    centre:lateral<=g.halfWidth*centreRatio
  }
}

/** A complete time trial using only the postal boat's production physics. */
export class Run {
  readonly boat:BoatState
  readonly events:TurnEvent[]=[]
  readonly splits:number[]=[]
  readonly notes:LegNotes[]
  result:RunRecord|null=null
  lights=360
  fuel=reserve
  boosting=false
  chain=0
  streak=0
  centres=0
  bumps=0
  returns=0
  missed=false
  signalled=false
  securing=0
  brakeNow=false
  private accumulator=0
  private ticks=0
  private lastBump=-1000
  private recorder:Recorder
  private readonly controls:HelmTape|null
  readonly course:Track
  constructor(course:Track,recordControls=true) {
    this.course=course
    this.notes=Array.from({length:course.gates.length+1},()=>({misses:0,bumps:0,returns:0}))
    this.boat=createBoatState(course.start,course.yaw)
    this.recorder=new Recorder(this.boat)
    this.controls=recordControls?new HelmTape():null
  }
  get simulationTicks(){return this.ticks}
  ticket(){return this.result&&this.controls?this.controls.bytes(tracks.indexOf(this.course)):null}
  get elapsed() { return this.result?.time??Math.round(this.ticks*TICK*1000) }
  get countdown(){ return Math.ceil(this.lights/120) }
  get index(){ return this.splits.length }
  get gate():Gate|undefined { return this.course.gates[this.index] }
  get berth() { return this.course.finish.kind==='berth' && !this.gate ? this.course.finish.harbor : null }
  get lastHorn() { return this.course.finish.kind==='horn' && this.index>=this.course.gates.length-1 }
  get waitingSignal() { return this.lastHorn && !this.gate && !this.result }
  get goal():Point {
    const gate=this.gate
    if(gate) return this.missed ? shift(gate,gate.yaw,-18) : gate
    return this.berth?.dock ?? this.course.gates[this.course.gates.length-1]
  }
  get targetDistance(){ return distance(this.boat,this.goal) }
  get recoverable(){
    if(this.berth && this.targetDistance<19)return false
    return !this.lights && !this.result && !this.waitingSignal &&
      (this.missed||this.targetDistance>134||this.ticks-this.lastBump<510)
  }
  /** The only mutating input outside advance is an explicit interaction. */
  horn(){
    if(this.lights || this.result || !this.lastHorn || this.signalled)return false
    this.signalled=true
    this.controls?.action(HORN)
    this.events.push({kind:'signal'})
    if(!this.gate)this.finish(this.elapsed)
    return true
  }
  recover(){
    if(!this.recoverable)return false
    const prev=this.course.gates[this.index-1]
    const position=prev??this.course.start
    const next=this.gate??this.berth?.dock
    if(!next)return false
    this.controls?.action(RECOVER)
    const log=this.notes[this.index]
    log.returns++
    log.firstReturn??={x:this.boat.x,z:this.boat.z,ms:this.elapsed}
    this.boat.x=position.x
    this.boat.z=position.z
    this.boat.yaw=bearing(position,next)
    this.boat.rudder=this.boat.heel=this.boat.speed=0
    this.missed=false
    this.boosting=false
    this.chain=0
    this.returns++
    this.securing=0
    this.lastBump=-1000
    this.brakeNow=false
    this.events.push({kind:'recover'})
    return true
  }
  advance(dt:number,helm:Helm) {
    if (this.result||!Number.isFinite(dt)||dt<=0)return
    // No frame-rate-dependent truncation. An unfocused app is paused upstream.
    this.accumulator+=dt/TICK
    const count=Math.floor(this.accumulator+1e-8)
    this.accumulator-=count
    if(count<=0)return
    const input=calibrated(helm)
    const first=this.ticks
    for(let i=0;i<count&&!this.result;i++){
      if(this.lights>0) {
        this.lights--
        if(!this.lights)this.events.push({kind:'go'})
        else if(this.lights%120===0)this.events.push({kind:'tick'})
      } else this.tick(input)
    }
    this.controls?.push(input,this.ticks-first)
  }
  private tick(h:Helm) {
    const b=this.boat
    const log=this.notes[this.index]
    this.ticks++
    const previous={x:b.x,z:b.z}
    const stopped=this.waitingSignal
    this.boosting=h.boost&&h.throttle>0&&!h.brake&&this.fuel>1e-7&&!stopped
    if(this.boosting)this.fuel=Math.max(0,this.fuel-TICK)
    const helm:Helm={
      steer:stopped?0:clamp(h.steer,-1,1),
      throttle:stopped?0:clamp(h.throttle,-1,1),
      brake:stopped||h.brake, boost:this.boosting
    }
    const event=advanceBoat(b,helm,TICK,this.course.storm)
    if(event.touch && this.ticks-this.lastBump>150) {
      this.bumps++
      log.bumps++
      log.firstBump??={x:b.x,z:b.z,ms:this.elapsed}
      this.chain=0
      this.lastBump=this.ticks
      this.events.push({kind:'bump'})
    }
    const gate=this.gate
    if(gate){
      const cross=crossGate(gate,previous,b)
      if(cross?.passes) {
        const split=Math.round((this.ticks-1+cross.fraction)*TICK*1000)
        const at=lerpPoint(previous,b,cross.fraction)
        log.crossing={...at,offset:cross.offset,speed:Math.abs(b.speed)}
        this.splits.push(split)
        this.missed=false
        const gain=Math.min(reserve-this.fuel,boostGain(cross.centre))
        this.fuel+=gain
        if(cross.centre) {
          this.centres++
          this.streak=Math.max(this.streak,++this.chain)
        } else this.chain=0
        this.events.push({kind:'gate',index:gate.index,gain,centre:cross.centre,chain:this.chain})
        if(!this.gate&&this.lastHorn&&this.signalled) {
          b.x=at.x
          b.z=at.z
          this.finish(split)
          return
        }
      } else {
        const side=relative(gate,gate.yaw,b)
        if(!this.missed && (cross||side.z<-.77)) {
          this.missed=true
          log.misses++
          log.firstMiss??=cross?{
            ...lerpPoint(previous,b,cross.fraction),
            ms:Math.round((this.ticks-1+cross.fraction)*TICK*1000),
            overrun:Math.sign(cross.offset)*(cross.lateral-gate.halfWidth)
          }:{x:b.x,z:b.z,ms:this.elapsed}
          this.chain=0
          this.events.push({kind:'miss'})
        } else if(this.missed && side.z>4.26)this.missed=false
      }
    } else {
      const dock=this.berth
      if(dock){
        const gap=distance(b,dock.dock)
        const braking=gap<Math.max(12.5,8.7+Math.max(0,b.speed)**2/46)
        if(braking&&!this.brakeNow)this.events.push({kind:'brake'})
        this.brakeNow=braking
        const settled=helm.brake||Math.abs(helm.throttle)<.12
        const moored=settled && gap<=dockTolerance && Math.abs(b.speed)<=dockSpeed && within(b,dock)
        this.securing=moored?Math.min(1,this.securing+TICK/dockHold):0
        if(this.securing>=1){
          this.finish(this.elapsed)
          return
        }
      }
    }
    this.recorder.sample(this.ticks,b)
  }
  private finish(ms:number){
    if(this.result)return
    this.boosting=false
    this.result={
      id:this.course.id,...this.recorder.finish(ms,this.boat),
      splits:this.splits.slice(),centres:this.centres,streak:this.streak,bumps:this.bumps,returns:this.returns
    }
    this.boat.speed=this.boat.rudder=this.boat.heel=0
    this.events.push({kind:'finish'})
  }
}
