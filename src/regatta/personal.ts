import { matchesRace, verifyTicket, type VerifiedRace } from './challenge'
import { MAX_TICKET } from './tape'
import { tracks } from './tracks'
import type { Run, RunRecord } from './race'

/** A separate, local-only library for the player's own control tapes. A
 * challenge received from a file never passes through this module. */
export type PersonalRace=VerifiedRace&{bytes:Uint8Array<ArrayBuffer>;durable:boolean}
export const personalKey=(index:number)=>'tidepost.regatta.ticket.1.'+tracks[index].id
const saved=new Map<number,Promise<PersonalRace|null>>()
function cloneRecord(r:RunRecord):RunRecord{
  return {...r,splits:r.splits.slice(),trace:r.trace.slice()}
}
function copy(r:PersonalRace|null):PersonalRace|null{
  return r&&{...r,record:cloneRecord(r.record),bytes:r.bytes.slice(),notes:r.notes.map(n=>({
    ...n,crossing:n.crossing&&{...n.crossing},firstMiss:n.firstMiss&&{...n.firstMiss},
    firstBump:n.firstBump&&{...n.firstBump},firstReturn:n.firstReturn&&{...n.firstReturn}
  }))}
}

export function encodeLocal(bytes:Uint8Array){
  let text=''
  for(let i=0;i<bytes.length;i+=8192)text+=String.fromCharCode(...bytes.subarray(i,i+8192))
  return btoa(text)
}
export function decodeLocal(text:string){
  if(!text||text.length>4*Math.ceil(MAX_TICKET/3)||text.length%4)return null
  try{
    const raw=atob(text)
    if(raw.length>MAX_TICKET||btoa(raw)!==text)return null
    const bytes=new Uint8Array(raw.length)
    for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i)
    return bytes
  }catch{return null}
}
const stagedKey=(index:number)=>personalKey(index)+'.pending'
const textAt=(key:string)=>{
  try{return localStorage.getItem(key)}catch{return null}
}
async function inspect(index:number,text:string|null):Promise<PersonalRace|null>{
  try{
    const bytes=text&&decodeLocal(text)
    if(!bytes)return null
    const actual=await verifyTicket(bytes)
    return actual.index===index?{...actual,bytes,durable:true}:null
  }catch{return null}
}

type Candidate={text:string;result:RunRecord}

// A short write-ahead slot survives an immediate tab reload while the
// verifier is yielding. Both slots are replayed on a cold start. No claimed
// time is used to choose which packet should survive.
async function resolve(index:number,prior:PersonalRace|null,incoming?:Candidate):Promise<PersonalRace|null>{
  const key=personalKey(index),stage=stagedKey(index)
  const known=new Map<string,PersonalRace|null>()
  const check=async(text:string|null)=>{
    if(!text)return null
    if(!known.has(text))known.set(text,await inspect(index,text))
    const entry=known.get(text)??null
    if(entry&&incoming?.text===text&&!matchesRace(entry.record,incoming.result))return null
    return entry
  }
  let best=prior
  if(prior)known.set(encodeLocal(prior.bytes),prior)
  for(let attempt=0;attempt<2;attempt++){
    const disk=textAt(key),pending=textAt(stage)
    for(const text of [disk,pending,incoming?.text??null]){
      const r=await check(text)
      if(r&&(!best||r.record.time<best.record.time))best=r
    }
    if(textAt(key)!==disk||textAt(stage)!==pending)continue
    if(!best)return null
    const text=encodeLocal(best.bytes)
    let durable=disk===text
    if(!pending&&!incoming)return {...best,durable}
    try{
      if(!durable){
        localStorage.setItem(key,text)
        durable=textAt(key)===text
      }
      if(durable&&pending&&textAt(stage)===pending)localStorage.removeItem(stage)
    }catch{/* A full or denied shelf still allows exporting this session. */}
    return {...best,durable}
  }
  return best&&{...best,durable:false}
}
function enqueue(index:number,incoming?:Candidate){
  const previous=saved.get(index)??Promise.resolve(null)
  const next=previous.then(prior=>resolve(index,prior,incoming)).catch(()=>null)
  saved.set(index,next)
  return next.then(copy)
}
export async function readPersonal(index:number):Promise<PersonalRace|null>{
  if(!Number.isInteger(index)||!tracks[index])return null
  return enqueue(index)
}

/** Keep the fastest verifiable self-run for each course. An older backup
 * can contain a better time but no controls. Never reconstruct missing keys,
 * lower that old best or give someone else's ghost a place in this library. */
export function rememberPersonal(run:Run):Promise<PersonalRace|null>{
  const index=tracks.indexOf(run.course),bytes=run.ticket()
  if(index<0||!bytes||!run.result)return Promise.resolve(null)
  const text=encodeLocal(bytes),key=stagedKey(index)
  // If a preceding save is still settling, leave its recovery file intact.
  try{if(!textAt(key))localStorage.setItem(key,text)}catch{/* Memory fallback. */}
  return enqueue(index,{text,result:cloneRecord(run.result)})
}
