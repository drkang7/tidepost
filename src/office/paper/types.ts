import { clamp, step } from '../../vessel/model'

export type PaperPose='write'|'fold'|'seal'|'send'|'arrive'|'open'|'sail'
export interface PaperFrame {
  pose:PaperPose
  /** Absolute position within this shot. A frame never contains letter text. */
  t:number
  /** Island index (0–6), defaulting to Lighthouse Port. */
  stamp?:number
  /** Envelope and stationery colour, matching the four boat liveries. */
  hue?:number
  /** Disable ambient motion. The host controls the pace of each fold. */
  still?:boolean
  /** Optional elapsed seconds for air currents and dust. */
  time?:number
}
export interface Paper {
  draw(frame:PaperFrame):void
  /** Transparent marks over a 960×1344 sheet. No text or persistence API. */
  setInk(ink:HTMLCanvasElement|null):void
  dispose():void
}
export const duration:Record<PaperPose,number>={
  write:1.1,fold:1.6,seal:1.8,send:2.4,arrive:1.5,open:1.9,sail:3.5,
}
const starts:Record<PaperPose,number>={write:0,fold:1.1,seal:2.7,send:4.5,arrive:0,open:1.5,sail:3.4}
export const colors=[
  {ink:'#963b2d',bright:'#dd5238',deep:0x882c26,wax:0xc6392a,accent:0xff6e41},
  {ink:'#17645f',bright:'#268f83',deep:0x14584f,wax:0x16786f,accent:0x47d9be},
  {ink:'#694478',bright:'#9364b3',deep:0x57336f,wax:0x824392,accent:0xdd96ff},
  {ink:'#234473',bright:'#345fb0',deep:0x18346e,wax:0x213e89,accent:0x789bf1},
] as const
const finite=(x:number|undefined,fallback:number)=>x!==undefined&&Number.isFinite(x)?x:fallback
export function beat(frame:PaperFrame) {
  const pose=frame.pose
  const t=clamp(finite(frame.t,0))
  const hue=Math.round(clamp(finite(frame.hue,0),0,3))
  const stamp=Math.round(clamp(finite(frame.stamp,6),0,6))
  const still=!!frame.still
  const time=still?0:finite(frame.time,starts[pose]+t*duration[pose])
  const write=pose==='write',fold=pose==='fold',seal=pose==='seal',send=pose==='send'
  const arrive=pose==='arrive',open=pose==='open',sail=pose==='sail'
  // Fold and open share their physical path in opposite directions. Each
  // crease is a hinge. No in-between state depends on a previous frame.
  const tuck=write||sail?0:fold?t:open?1-step(.212,1,t):1
  const close=write||fold||sail?0:seal?step(0,.314,t):open?1-step(.073,.318,t):1
  const wax=write||fold||sail?0:seal?step(.251,.469,t):open?1-step(.018,.196,t):1
  const postage=write||fold?0:seal?step(.443,.744,t):1
  const ink=write||fold?0:seal?step(.78,.814,t):1
  const ui=write?step(0,.89,t):fold?1-step(0,.423,t):open?step(.631,1,t):sail?1-step(0,.292,t):0
  const unfurl=write?step(0,.98,t):1
  const leave=arrive?1-step(0,.759,t):0
  const blade=send?step(.046,.507,t):arrive?1-step(.493,.937,t):0
  const outbox=send?step(.772,1,t):0
  const swell=fold||open?Math.sin(tuck*Math.PI):0
  const sealed=close*(1-leave)
  return {pose,t,hue,stamp,still,time,write,fold,seal,send,arrive,open,sail,
    tuck,close,wax,postage,ink,ui,unfurl,leave,blade,swell,sealed,outbox,tint:colors[hue]}
}
export type Beat=ReturnType<typeof beat>
