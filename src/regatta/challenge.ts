import { calm, type Helm } from '../core/navigation'
import { Run, type LegNotes, type RunRecord } from './race'
import { AXIS, BOOST, BRAKE, HEADER, HORN, MAX_TICKS, MAX_TICKET, PACKET, RECOVER, RUN_MASK, TICKET_VERSION, tapeSum } from './tape'
import { TICK } from './trace'
import { tracks } from './tracks'

export { MAX_TICKET } from './tape'
export type VerifiedRace={index:number;record:RunRecord;notes:readonly LegNotes[]}
export type TicketFault='size'|'format'|'version'|'checksum'|'input'|'route'|'timeout'|'cancelled'|'mismatch'
export class TicketError extends Error{
  constructor(readonly fault:TicketFault){super('Tidepost '+fault)}
}

function fail(fault:TicketFault):never{throw new TicketError(fault)}
const typed=Object.getPrototypeOf(Uint8Array.prototype)
const tagOf=Object.getOwnPropertyDescriptor(typed,Symbol.toStringTag)!.get!
const bytesOf=Object.getOwnPropertyDescriptor(typed,'byteLength')!.get!
function immutableCopy(bytes:Uint8Array):Uint8Array<ArrayBuffer>{
  // Use intrinsic typed-array accessors, never an instance getter or a
  // declared length from a file. Buffer subviews are valid unsigned bytes.
  if(!ArrayBuffer.isView(bytes)||tagOf.call(bytes)!=='Uint8Array')fail('format')
  const length:number=bytesOf.call(bytes)
  if(length>MAX_TICKET)fail('size')
  if(length<HEADER+PACKET||(length-HEADER)%PACKET)fail('format')
  const copy=new Uint8Array(length)
  copy.set(bytes)
  return copy
}
function header(bytes:Uint8Array,view:DataView){
  if(bytes[0]!==84||bytes[1]!==80||bytes[2]!==82||bytes[3]!==26)fail('format')
  if(bytes[4]!==TICKET_VERSION||bytes[6]!==120||bytes[7]!==0)fail('version')
  const index=bytes[5]
  if(index>=tracks.length)fail('route')
  const total=view.getUint32(8,true)
  if(!total||total>MAX_TICKS)fail('size')
  if(view.getUint32(12,true)!==tapeSum(bytes))fail('checksum')
  return {index,total}
}

const breathe=()=>new Promise<void>(resolve=>setTimeout(resolve,0))
function active(signal?:AbortSignal){
  if(signal?.aborted)fail('cancelled')
}

/** The only route from external bytes to a playable opponent. Each packet
 * must be physically possible, every interaction must be accepted, and the
 * very last command must be precisely the one that completes the voyage. */
async function simulate(bytes:Uint8Array,signal?:AbortSignal):Promise<VerifiedRace> {
  active(signal)
  const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength)
  const {index,total}=header(bytes,view)
  const run=new Run(tracks[index],false)
  run.advance(3,calm())
  const helm:Helm=calm()
  let work=0,steps=0,previous=0,priorX=0,priorY=0
  let since=performance.now()
  const deadline=since+7000
  for(let i=HEADER;i<bytes.length;i+=PACKET){
    if(run.result)fail('route')
    const code=view.getUint16(i,true)
    const x=view.getInt16(i+2,true),y=view.getInt16(i+4,true)
    const count=code&RUN_MASK,options=code&~RUN_MASK
    if(!count) {
      if(x||y)fail('input')
      if(code===HORN){if(!run.horn())fail('input')}
      else if(code===RECOVER){if(!run.recover())fail('input')}
      else fail('input')
      work++
    }else{
      if(x< -AXIS||y< -AXIS||count>total-steps)fail('input')
      const held=previous&RUN_MASK
      if(held&&held<RUN_MASK&&(previous&~RUN_MASK)===options&&priorX===x&&priorY===y)fail('input')
      helm.steer=x/AXIS;helm.throttle=y/AXIS
      helm.boost=!!(code&BOOST);helm.brake=!!(code&BRAKE)
      let left=count
      while(left){
        const n=Math.min(left,768)
        run.advance(n*TICK,helm)
        steps+=n
        if(run.simulationTicks!==steps)fail('route')
        run.events.length=0
        left-=n
        work+=n
        if(work>=1536){
          active(signal)
          const now=performance.now()
          if(now>deadline)fail('timeout')
          if(work>=6144||now-since>=6){
            await breathe()
            active(signal)
            work=0
            since=performance.now()
            if(since>deadline)fail('timeout')
          }
        }
      }
    }
    previous=code;priorX=x;priorY=y
  }
  active(signal)
  if(!run.result||steps!==total||run.index!==run.course.gates.length)fail('route')
  return {index,record:run.result,notes:run.notes}
}

export async function verifyTicket(bytes:Uint8Array,signal?:AbortSignal):Promise<VerifiedRace>{
  active(signal)
  return simulate(immutableCopy(bytes),signal)
}

function same(a:readonly number[],b:readonly number[]){
  return a.length===b.length&&a.every((value,i)=>value===b[i])
}
export function matchesRace(a:RunRecord,b:RunRecord){
  return a.id===b.id&&a.time===b.time&&a.stride===b.stride&&
    a.centres===b.centres&&a.streak===b.streak&&a.bumps===b.bumps&&a.returns===b.returns&&
    same(a.splits,b.splits)&&same(a.trace,b.trace)
}

export async function exportTicket(index:number,record:RunRecord,bytes:Uint8Array,signal?:AbortSignal){
  active(signal)
  if(!Number.isInteger(index)||index<0||index>=tracks.length)fail('route')
  const copy=immutableCopy(bytes)
  const actual=await simulate(copy,signal)
  active(signal)
  if(index!==actual.index||!matchesRace(actual.record,record))fail('mismatch')
  return new Blob([copy],{type:'application/octet-stream'})
}
