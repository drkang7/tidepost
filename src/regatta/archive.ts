import { EDGE } from '../content/world'
import { tracks, type Track } from './tracks'
import { MAX_SEGMENTS } from './trace'
import type { RunRecord } from './race'

export const regattaKey='tidepost.regatta.1'
export type RecordBook={ version:1; ghost:boolean; records:(RunRecord|null)[] }
export const emptyBook=():RecordBook=>({version:1,ghost:true,records:tracks.map(()=>null)})
let volatile:RecordBook|undefined

// Import only plain numeric race data. No string supplied by a backup reaches
// markup or takes part in choosing storage keys or asset paths.
function fields(x:unknown,keys:string[]):boolean{
  if(x===null || typeof x!=='object' || Array.isArray(x))return false
  const proto=Object.getPrototypeOf(x)
  if(proto!==Object.prototype&&proto!==null)return false
  const own=Reflect.ownKeys(x)
  return own.length===keys.length&&keys.every(k=>{
    const f=Object.getOwnPropertyDescriptor(x,k)
    return !!f && f.enumerable===true && 'value' in f
  })
}
function integer(x:unknown,min:number,max:number):x is number{
  return typeof x==='number' && Number.isSafeInteger(x) && x>=min && x<=max
}
function list(a:unknown,n:number):a is unknown[]{
  if(!Array.isArray(a)||a.length!==n||Object.getPrototypeOf(a)!==Array.prototype)return false
  for(let i=0;i<n;i++){
    const p=Object.getOwnPropertyDescriptor(a,i)
    if(!p||!('value' in p))return false
  }
  return Reflect.ownKeys(a).length===n+1
}
function recordFor(track:Track,raw:unknown):raw is RunRecord {
  if(!fields(raw,['id','time','stride','trace','splits','centres','streak','bumps','returns']))return false
  const r=raw as RunRecord
  const gates=track.gates.length
  if(r.id!==track.id || !integer(r.time,Math.floor(track.length*23),86_400_000) ||
    !integer(r.stride,125,64000) || !Number.isInteger(Math.log2(r.stride/125)) ||
    !integer(r.centres,0,gates) || !integer(r.streak,0,r.centres) ||
    !integer(r.bumps,0,100000) || !integer(r.returns,0,100000))return false
  if(!list(r.splits,gates))return false
  let last=0
  for(const split of r.splits) {
    if(!integer(split,last+1,r.time))return false
    last=split
  }
  const frames=Math.ceil(r.time/r.stride)+1
  if(frames<2||frames>MAX_SEGMENTS+1||!list(r.trace,frames*3))return false
  const limit=Math.ceil(16*(EDGE+1))
  let skips=0
  for(let i=0;i<r.trace.length;i+=3) {
    const x=r.trace[i],z=r.trace[i+1],yaw=r.trace[i+2]
    if(!integer(x,-limit,limit)||!integer(z,-limit,limit)||x*x+z*z>limit*limit||
      !integer(yaw,-25736,25736))return false
    if(i===0) {
      if(Math.hypot(x/16-track.start.x,z/16-track.start.z)>.12)return false
    } else {
      const sec=Math.min(r.stride,r.time-(i/3-1)*r.stride)/1000
      const len=Math.hypot(x-r.trace[i-3],z-r.trace[i-2])/16
      if(len>18.2*sec+.23)skips++
    }
  }
  return skips<=r.returns
}

export function validateRegattaArchive(value:unknown):value is RecordBook {
  try {
    if(!fields(value,['version','ghost','records']))return false
    const book=value as RecordBook
    if(book.version!==1||typeof book.ghost!=='boolean'||!list(book.records,tracks.length))return false
    return book.records.every((r,i)=>r===null||recordFor(tracks[i],r))
  } catch{return false}
}
function clone(book:RecordBook):RecordBook {
  return {version:1,ghost:book.ghost,records:book.records.map(r=>r&&{
    id:r.id,time:r.time,stride:r.stride,trace:r.trace.slice(),splits:r.splits.slice(),
    centres:r.centres,streak:r.streak,bumps:r.bumps,returns:r.returns
  })}
}
export type RegattaIssue='version'|'corrupt'|'storage'
type DiskBook={raw:string|null,book:RecordBook,issue:RegattaIssue|null}

function diskBook():DiskBook {
  let raw:string|null
  const book=emptyBook()
  try{raw=localStorage.getItem(regattaKey)}
  catch{return {raw:null,book,issue:'storage'}}
  if(raw===null)return {raw,book,issue:null}
  if(raw.length>512000)return {raw,book,issue:'version'}
  let value:unknown
  try{value=JSON.parse(raw)}catch{return {raw,book,issue:'corrupt'}}
  if(validateRegattaArchive(value))return {raw,book:value,issue:null}
  if(value&&typeof value==='object'&&'version' in value){
    if(value.version!==1)return {raw,book,issue:'version'}
    // A damaged run should not lock every other track out of a backup.
    // Ordinary updates remain in memory until an explicit replacement.
    if('ghost' in value&&typeof value.ghost==='boolean')book.ghost=value.ghost
    if('records' in value&&Array.isArray(value.records)){
      for(const [i,track] of tracks.entries()){
        const candidate=value.records[i]
        if(recordFor(track,candidate))book.records[i]=candidate
      }
    }
  }
  return {raw,book,issue:'corrupt'}
}
export function regattaArchiveIssue():RegattaIssue|null{
  return diskBook().issue??(volatile?'storage':null)
}

// Remember the preference separately from the mutable record table. A
// personal best from another tab must not undo a more recent ghost toggle.
const ghostAtRead=new WeakMap<RecordBook,boolean>()
function remember(book:RecordBook,ghost=book.ghost){
  ghostAtRead.set(book,ghost)
  return book
}
function personalBests(base:RecordBook,other:RecordBook,readable:boolean){
  const ghost=readable&&ghostAtRead.get(base)===base.ghost?other.ghost:base.ghost
  return remember(clone({version:1,ghost,records:base.records.map((r,i)=>{
    const newer=other.records[i]
    return newer&&(!r||newer.time<r.time)?newer:r
  })}),other.ghost)
}
function visible(disk:DiskBook){
  return volatile?personalBests(volatile,disk.book,!disk.issue):remember(disk.book)
}
export function readRegattaArchive():RecordBook {
  return visible(diskBook())
}
export function refreshBest(book:RecordBook){
  const disk=diskBook()
  return personalBests(book,visible(disk),!disk.issue||!!volatile)
}
function writeBook(value:RecordBook,source:DiskBook):boolean{
  try{
    const safe=JSON.stringify(clone(value))
    if(localStorage.getItem(regattaKey)!==source.raw)return false
    localStorage.setItem(regattaKey,safe)
    if(localStorage.getItem(regattaKey)!==safe)return false
    volatile=undefined
    return true
  }catch{return false}
}
export function applyRegattaArchive(value:unknown):boolean {
  if(!validateRegattaArchive(value))return false
  const disk=diskBook()
  if(disk.issue==='version'||disk.issue==='storage')return false
  return writeBook(value,disk)
}
export function saveRaceBook(book:RecordBook):boolean {
  if(!validateRegattaArchive(book))return false
  const disk=diskBook()
  const merged=personalBests(book,visible(disk),!disk.issue||!!volatile)
  if(!disk.issue&&writeBook(merged,disk)){
    remember(book)
    return true
  }
  volatile=merged
  return false
}
