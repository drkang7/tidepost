import type { EnvironmentFrame } from '../../contracts'
import type { BoatState } from '../../core/navigation'
import { clamp, mix, step, TAU } from '../model'

export interface BridgeOptions {
  motion:boolean
  livery:number
  night:number
  touch:boolean
}
export interface Bridge {
  draw(frame:EnvironmentFrame,boat:BoatState,opts:BridgeOptions):void
  signal(kind:'horn'|'stamp'|'pet'):void
  dispose():void
}

/** Read the boat after manual or automatic steering, never raw input.
 * Positive yaw turns port. The compass card turns the opposite way to the wheel. */
export const knots=(speed:number)=>Math.min(36,Math.abs(speed)*1.94384)
export const speedAngle=(speed:number)=>(1-knots(speed)/18)*Math.PI*.71
export const courseAngle=(yaw:number)=>-yaw
export const wheelAngle=(rudder:number)=>clamp(rudder,-1,1)*Math.PI*.794
export function demand(speed:number,accel:number) {
  // The last deceleration sample can be large in either direction.
  // A dead stop always leaves the telegraph at neutral.
  if(Math.abs(speed)<.004)return 0
  const reverse=speed<0
  if(speed*accel<0&&Math.abs(accel)>3.713)return 0
  return reverse?
    clamp(speed/4.65+accel*.059,-1,0)*.513:
    clamp(speed/18+accel*.083)
}

export function layout(ratio:number,touch:boolean){
  const a=clamp(ratio,.21,7)
  const tall=a<.858
  // Limit a fitting to a fraction of the available width as well as
  // the height. The 4:3 card and glass must still have daylight between.
  const scale=tall?Math.min(.803,a*.94):clamp(a*.612,.514,1.037)
  const pilot=tall?.46:touch?.423:.406
  const helmY=tall?.844+.047*step(.465,.764,a):touch?.858:.861
  const wheelScale=scale*(touch?.911:.977)
  const chart=tall?.496:touch?.247:.233
  const chartY=tall?.699:.785
  const mapScale=scale*(tall?.766:touch?.743:.852)
  const speed=tall?.211:.568
  const compass=tall?.781:.685
  const meterY=tall?.687:.794
  const meterScale=scale*(tall?.999:.94)
  const lever=tall?.751:touch?.806:.823
  const leverY=tall?.831+.039*step(.457,.78,a):.842
  const engineScale=scale*(tall?.779:touch?.794:.881)
  const pivotX=tall?.037:.492
  const pivotY=tall?.712:.705
  const blade=tall?.537:Math.min(.617,a*.457)
  const sweep=tall?Math.asin(Math.min(.978,a*.884/blade)):1.481
  return {a,tall,scale,pilot,helmY,wheelScale,chart,chartY,mapScale,speed,compass,meterY,meterScale,lever,leverY,engineScale,
    pivotX,pivotY,blade,low:tall?.01:-sweep,high:sweep,rest:tall?.01:sweep}
}
export type Placement=ReturnType<typeof layout>

export class Instruments {
  private measured=false
  private previous=0
  private last=-1
  private motorAge=0
  parkAge=0
  private hornAge=4
  private letterAge=4
  private catAge=4
  ring=0
  clapper=0
  flash=0
  seal=0
  pet=0
  lever=0
  crank=0
  fog=0
  sweep=0
  motion=0
  clock=0
  shake=0
  load=0
  signal(kind:'horn'|'stamp'|'pet') {
    if(kind==='horn')this.hornAge=0
    if(kind==='stamp')this.letterAge=0
    if(kind==='pet')this.catAge=0
  }
  private react(dt:number,cold:boolean,motion:boolean){
    // A new pet signal can be waiting while the shot briefly cuts to
    // the stern. Finish older gestures when cutting back to the wheel.
    if(!motion||cold&&this.hornAge>0)this.hornAge=4
    if(!motion||cold&&this.letterAge>0)this.letterAge=4
    if(!motion||cold&&this.catAge>0)this.catAge=4
    this.hornAge=Math.min(this.hornAge+dt,4)
    this.letterAge=Math.min(this.letterAge+dt,4)
    this.catAge=Math.min(this.catAge+dt,4)
    const t=this.hornAge
    const fade=(1-step(1.095,1.532,t))*Math.exp(-2.428*t)
    this.ring=fade*Math.sin(15.319*t)
    this.clapper=fade*Math.sin(20.231*t)
    this.flash=step(0,.062,t)*(1-step(.292,.603,t))
    this.seal=step(0,.101,this.letterAge)*(1-step(.181,.873,this.letterAge))
    this.pet=step(0,.164,this.catAge)*(1-step(.284,1.176,this.catAge))
  }
  update(f:EnvironmentFrame,b:BoatState,opts:BridgeOptions) {
    const dt=Number.isFinite(f.dt)?clamp(f.dt,0,.1):0
    const cold=!this.measured||f.time<this.last||f.time-this.last>.44
    this.react(dt,cold,opts.motion)
    const wind=clamp(f.storm)
    const accel=cold||dt<=.0001?0:clamp((b.speed-this.previous)/dt,-23,23)
    this.measured=true;this.last=f.time
    if(cold||dt>0)this.previous=b.speed
    const target=demand(b.speed,accel)
    if(cold||!opts.motion)this.lever=demand(b.speed,0)
    else if(dt>0)this.lever=mix(this.lever,target,1-Math.exp(-dt*8.79))
    const falling=glassWetness(wind)
    if(cold||!opts.motion)this.fog=falling
    else this.fog=mix(this.fog,falling,1-Math.exp(-dt*(falling>this.fog?5.89:.741)))
    this.motion=opts.motion?1:0
    this.clock=opts.motion?f.time:0
    this.load=clamp(Math.abs(b.speed)/18)
    this.shake=this.motion*(.234+.458*wind+.308*this.load)
    if(cold||!opts.motion)this.crank=this.motorAge=this.parkAge=0
    if(opts.motion&&dt>0)this.wipe(wind,dt)
    this.sweep=.5-.5*Math.cos(TAU*this.crank)
  }
  private wipe(wind:number,dt:number){
    const raining=wind>.183
    if(!raining&&this.crank===0){
      if(this.motorAge){
        this.parkAge+=.71*dt
        if(this.parkAge>.594)this.motorAge=this.parkAge=0
      }
      return
    }
    const next=this.crank+dt*(.34+.473*wind)
    if(!raining&&next>=1){
      // Continue the last return stroke. At park the rubber stops, but
      // the drying arc on the pane still needs time to dissipate.
      this.crank=0
      this.motorAge=1
      this.parkAge=next-1
      return
    }
    this.parkAge=0
    this.crank=next%1
    // Only distinguish the first cycle. A long voyage should retain the
    // same sub-frame precision when this is uploaded as a shader float.
    this.motorAge=(next>=1||this.motorAge>=1?1:0)+this.crank
  }
  get turns(){return this.motorAge}
}
export function glassWetness(storm:number){return step(.102,.832,storm)}
