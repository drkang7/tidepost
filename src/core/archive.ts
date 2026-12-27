import {validateRegattaArchive,type RecordBook} from '../regatta/archive'
import {clamp, type Point, distance, wrap} from './math'
import {type Quality} from '../contracts'
import {daylight,EDGE,ports,start,startYaw, liveries,relics} from '../content/world'
import {reefs,wonders} from '../content/shoals'
import {safePoint} from './navigation'

export type Stage='sailing'|'lit'|'stamped'|'opened'|'end'
export type Save = {
  version:1
  started:number
  updated:number
  leg:number
  stage:Stage
  visited:number[]
  relics:number[]
  reefs:number[]
  wonders:number[]
  photos:number[]
  livery:number
  boat:Point & {yaw:number}
  day:number
  distance:number
  seconds:number
  horns:number
  pets:number
  frames:number
  assisted:number[]
  solved:number[]
  times:number[]
  journal:string
}
export interface Settings {
  quality:Quality
  autoQuality:boolean
  volume:number
  music:number
  effects:number
  muted:boolean
  motion:boolean
  contrast:boolean
  guidance:boolean
  touch:'auto'|'show'|'hide'
  camera:'follow'|'loose'
  sensitivity:number
  zoom:number
}
export type Capsule={written:number;opens:number;message:string}
export const appName='tidepost'
export const settingsKey=appName+'.prefs.1'
export const saveKey=appName+'.route.1'
export const capsuleKey=appName+'.capsule.1'
export const defaultSettings:Settings={
  quality:'high',autoQuality:true,volume:.68,music:.76,effects:.73,muted:false,
  motion:true,contrast:false,guidance:true,touch:'auto',camera:'follow',sensitivity:1,zoom:1
}
export const newSave=(now=Date.now()):Save=>({
  version:1,started:now,updated:now,leg:0,stage:'sailing',visited:[6],
  relics:[],reefs:[],wonders:[],photos:[],livery:0,
  boat:{...start,yaw:startYaw},day:daylight[0],distance:0,seconds:0,
  horns:0,pets:0,frames:0,assisted:[],solved:[],times:[],journal:''
})

const number=(x:unknown,d:number,min=-Infinity,max=Infinity)=>typeof x==='number'&&Number.isFinite(x)?clamp(x,min,max):d
const valid=(x:unknown,limit:number)=>Array.isArray(x)?[...new Set<number>(x.filter(n=>Number.isInteger(n)&&n>=0&&n<limit))]:[]
const isObject=(v:unknown):v is Record<string,unknown>=>v!==null&&typeof v==='object'&&!Array.isArray(v)
const selector=<T extends string>(actual:unknown,options:readonly T[],fallback:T):T=>options.includes(actual as T)?actual as T:fallback
export function decodeSettings(x:unknown,base:Settings=defaultSettings):Settings {
  if(!isObject(x))return {...base}
  const s={...base}
  for(const k of ['muted','motion','contrast','guidance','autoQuality'] as const) if(typeof x[k]==='boolean')s[k]=x[k]
  for(const k of ['volume','music','effects'] as const)s[k]=number(x[k],base[k],0,1)
  s.quality=selector(x.quality,['low','medium','high'] as const,base.quality)
  s.touch=selector(x.touch,['auto','show','hide'] as const,base.touch)
  s.camera=selector(x.camera,['follow','loose'] as const,base.camera)
  s.sensitivity=number(x.sensitivity,base.sensitivity,.35,2)
  s.zoom=number(x.zoom,base.zoom,.64,2.45)
  return s
}
export function decodeSave(x:unknown):Save|null {
  if(!isObject(x)||x.version!==1||!Number.isInteger(x.leg)||typeof x.leg!=='number'||x.leg<0||x.leg>7||!isObject(x.boat))return null
  const s=newSave()
  s.leg=x.leg
  s.stage=selector(x.stage,['sailing','lit','stamped','opened','end'] as const,'sailing')
  if(s.leg<7&&s.stage==='end'||s.leg===7&&s.stage!=='end')s.stage='sailing'
  const now=Date.now()
  s.started=Math.round(number(x.started,now,0,8640000000000000))
  s.updated=Math.round(number(x.updated,now,s.started,8640000000000000))
  s.visited=valid(x.visited,7)
  s.relics=valid(x.relics,relics.length)
  s.reefs=valid(x.reefs,reefs.length)
  s.wonders=valid(x.wonders,wonders.length)
  s.photos=valid(x.photos,wonders.length)
  s.assisted=valid(x.assisted,7)
  s.solved=valid(x.solved,7)
  const paint=Math.trunc(number(x.livery,0,0,liveries.length-1))
  s.livery=liveries[paint].count<=s.relics.length?paint:0
  const xy=safePoint({x:number(x.boat.x,start.x,-EDGE,EDGE),z:number(x.boat.z,start.z,-EDGE,EDGE)},.025)
  s.boat={...xy,yaw:wrap(number(x.boat.yaw,startYaw),Math.PI*2)}
  if(s.stage!=='sailing'){
    const h=ports[Math.min(s.leg,6)]
    if(distance(s.boat,h.dock)>1)s.boat={...h.dock,yaw:h.yaw}
  }
  s.day=number(x.day,daylight[s.leg],0,2)
  s.distance=number(x.distance,0,0,1e11)
  s.seconds=number(x.seconds,0,0,1e10)
  for (const k of ['horns','pets','frames'] as const) s[k]=Math.floor(number(x[k],0,0,1e9))
  if(Array.isArray(x.times))s.times=x.times.slice(0,70).map(v=>number(v,0,0,1e6))
  s.journal=typeof x.journal==='string'?Array.from(x.journal).slice(0,200).join(''):''
  return s
}
export function decodeCapsule(x:unknown):Capsule|null{
  if(!isObject(x)||otherVersion(x)||typeof x.message!=='string'||!x.message.trim())return null
  const written=number(x.written,Date.now(),0,8640000000000000)
  return {written,opens:number(x.opens,written,written,8640000000000000),message:Array.from(x.message).slice(0,360).join('')}
}
function completeCapsule(x:unknown):x is Capsule{
  if(!isObject(x)||otherVersion(x)||typeof x.message!=='string'||!x.message.trim())return false
  return Number.isSafeInteger(x.written)&&Number.isSafeInteger(x.opens)&&
    typeof x.written==='number'&&typeof x.opens==='number'&&x.written>=0&&x.opens>=x.written&&
    x.opens<=8640000000000000&&Array.from(x.message).length<=360
}
export type Shelf=Pick<Storage,'getItem'|'setItem'|'removeItem'>
function localShelf():Shelf|undefined {
  try{return window.localStorage}catch{return undefined}
}
export type ArchiveIssue='conflict'|'version'|'storage'
type Slot='route'|'capsule'|'settings'
const spareKey=saveKey+'.bak'
const legacyKey=saveKey+'.previous'
const maxLocal=100_000

function unpack(raw:string|null):unknown {
  if(!raw||raw.length>maxLocal)return null
  try{return JSON.parse(raw)}catch{return null}
}
function otherVersion(value:unknown){
  return isObject(value)&&value.version!==undefined&&value.version!==1
}
function protectedValue(raw:string|null) {
  if(!raw)return false
  if(raw.length>maxLocal)return true
  const x=unpack(raw)
  return otherVersion(x)||isObject(x)&&otherVersion(x.previousRoute)
}

export class Archive {
  // A raw snapshot also protects a tab which only read the title screen
  // and has never called store(). Never promote an unsaved branch to a
  // disk snapshot, or a later pagehide can overwrite another window.
  private seen=new Map<string,string|null>()
  private memory=new Map<string,string|null>()
  private issues=new Map<Slot,ArchiveIssue>()
  private prefs?:Settings
  constructor(private local:Shelf|undefined=localShelf()){}
  get routeIssue():ArchiveIssue|null {
    return this.issues.get('route')??(this.local?null:'storage')
  }
  get capsuleIssue():ArchiveIssue|null {
    return this.issues.get('capsule')??(this.local?null:'storage')
  }
  get issue():ArchiveIssue|null {
    const game=this.issues.get('route'),letter=this.issues.get('capsule')
    if(game||letter){
      const keys=[...this.issues.keys()].filter(k=>k!=='settings')
      return this.issues.get(keys[keys.length-1])!
    }
    return this.issues.get('settings')??(this.local?null:'storage')
  }
  get canPersist(){return !!this.local&&this.issues.size===0}
  private report(slot:Slot,issue:ArchiveIssue|null){
    this.issues.delete(slot)
    if(issue)this.issues.set(slot,issue)
  }
  private disk(key:string):string|null|undefined {
    try{return this.local?.getItem(key)}catch{return undefined}
  }
  private observe(key:string,slot:Slot):string|null {
    if(this.memory.has(key))return this.memory.get(key)!
    if(!this.seen.has(key)){
      const raw=this.disk(key)
      if(raw===undefined)this.report(slot,'storage')
      else if(protectedValue(raw))this.report(slot,'version')
      this.seen.set(key,raw??null)
    }
    return this.seen.get(key)!
  }
  private guard(key:string):ArchiveIssue|null {
    const before=this.seen.get(key)??null
    const now=this.disk(key)
    if(protectedValue(before)||now!==undefined&&protectedValue(now))return 'version'
    if(now===undefined)return 'storage'
    return now===before?null:'conflict'
  }
  /** One guarded, verified write. Reads and rendering do not update the
   * snapshot used to detect a competing writer. */
  private commit(slot:Slot,key:string,raw:string|null):ArchiveIssue|null {
    let reason=this.guard(key)
    if(!reason&&this.local){
      try{
        if(raw===null)this.local.removeItem(key)
        else this.local.setItem(key,raw)
        const actual=this.disk(key)
        if(actual!==raw)reason=actual===undefined||actual===this.seen.get(key)?'storage':'conflict'
      }catch{reason='storage'}
    }
    if(!reason){
      this.seen.set(key,raw)
      this.memory.delete(key)
    }
    this.report(slot,reason)
    return reason
  }
  loadSettings(base:Settings=defaultSettings){
    const raw=this.observe(settingsKey,'settings')
    const value=decodeSettings(unpack(raw),base)
    if(!this.memory.has(settingsKey))this.prefs={...value}
    return value
  }
  setSettings(s:Settings){
    this.observe(settingsKey,'settings')
    const latest=this.disk(settingsKey)
    const old=this.seen.get(settingsKey)??null
    if(protectedValue(old)||latest!==undefined&&protectedValue(latest)){
      this.report('settings','version')
      return false
    }
    // A wheel zoom in another tab must not reset this tab's accessibility
    // choices. Apply only the fields this caller actually changed.
    const merged=decodeSettings(unpack(latest??null),s)
    for(const k of Object.keys(defaultSettings) as (keyof Settings)[]){
      if(!this.prefs||s[k]!==this.prefs[k])Object.assign(merged,{[k]:s[k]})
    }
    if(latest!==undefined)this.seen.set(settingsKey,latest)
    const reason=this.commit('settings',settingsKey,JSON.stringify(merged))
    if(reason)this.memory.set(settingsKey,JSON.stringify(s))
    else this.prefs={...s}
    return !reason
  }
  private active(){
    const raw=this.observe(saveKey,'route')
    if(protectedValue(raw))return null
    const parsed=unpack(raw)
    if(decodeSave(parsed))return parsed
    const copy=this.observe(spareKey,'route')
    return protectedValue(copy)?null:unpack(copy)
  }
  current(){return decodeSave(this.active())}
  previous(){
    const active=this.active()
    if(isObject(active)&&'previousRoute' in active)return decodeSave(active.previousRoute)
    return decodeSave(unpack(this.observe(legacyKey,'route')))
  }
  private rotate(old:string|null,next:Save) {
    if(!old||protectedValue(old))return
    const last=decodeSave(unpack(old))
    if(!last)return
    const raw=this.disk(spareKey)
    if(raw===undefined||protectedValue(raw))return
    const backup=decodeSave(unpack(raw))
    const changed=last.leg!==next.leg||last.stage!==next.stage||last.started!==next.started
    if(backup&&!changed&&next.updated>=backup.updated&&next.updated-backup.updated<9000)return
    // A fallback is best effort. Never jeopardise the primary or mark it
    // as lost just because there is insufficient space for a second copy.
    try{
      if(this.disk(saveKey)!==this.seen.get(saveKey)||this.disk(spareKey)!==raw)return
      this.local?.setItem(spareKey,old)
      if(this.disk(spareKey)===old)this.seen.set(spareKey,old)
    }catch{/* Recovery still has the last successful fallback. */}
  }
  private writeRoute(s:Save,operation:'store'|'replace'|'checkpoint'){
    if(!decodeSave(s)){
      this.report('route',otherVersion(s)?'version':'storage')
      return false
    }
    const current=this.current()
    const preceding=this.previous()
    const prior=operation==='store'?preceding:current??preceding
    const old=this.seen.get(saveKey)??null
    const replacing=operation!=='store'
    // Preserve the public v1 top-level shape. Storing the preceding route
    // in the same value gives replace/swap a single atomic setItem, with
    // no window in which the old primary and previous routes are equal.
    const updated=Date.now()
    const next={...s,updated}
    const raw=JSON.stringify({...next,previousRoute:prior})
    let reason:ArchiveIssue|null=null
    if(otherVersion(s)||protectedValue(old)||protectedValue(raw))reason='version'
    else if(!decodeSave(unpack(old))&&this.seen.has(spareKey)){
      const copy=this.seen.get(spareKey)??null
      if(copy!==null||this.local)reason=this.guard(spareKey)
    }
    const original=unpack(old)
    if(!reason&&this.seen.has(legacyKey)&&!(isObject(original)&&'previousRoute' in original)){
      reason=this.guard(legacyKey)
    }
    if(reason)this.report('route',reason)
    else reason=this.commit('route',saveKey,raw)
    if(!reason){
      s.updated=updated
      this.rotate(old,next)
      return true
    }
    const empty=old===null&&this.seen.get(spareKey)==null&&this.seen.get(legacyKey)==null
    const temporary=operation==='replace'&&empty&&reason==='storage'
    if(!replacing||temporary){
      s.updated=updated
      this.memory.set(saveKey,raw)
    }
    return temporary
  }
  store(s:Save){return this.writeRoute(s,'store')}
  replaceRoute(next:Save){return this.writeRoute(next,'replace')}
  checkpoint(){
    const last=this.current()
    return !!last&&this.writeRoute(last,'checkpoint')
  }
  capsule(){
    const raw=this.observe(capsuleKey,'capsule')
    return protectedValue(raw)?null:decodeCapsule(unpack(raw))
  }
  putCapsule(c:Capsule){
    const existing=this.capsule()
    if(!completeCapsule(c)){
      this.report('capsule',otherVersion(c)?'version':'storage')
      return false
    }
    const raw=JSON.stringify(c)
    const reason=this.commit('capsule',capsuleKey,raw)
    // If no older letter exists, a blocked store can still be exported.
    if(reason==='storage'&&!existing&&!this.seen.get(capsuleKey))this.memory.set(capsuleKey,raw)
    return !reason
  }
  removeCapsule(){
    this.capsule()
    if(this.memory.has(capsuleKey)&&this.seen.get(capsuleKey)===null){
      const reason=this.guard(capsuleKey)
      if(reason&&reason!=='storage'){
        this.report('capsule',reason)
        return false
      }
      this.memory.delete(capsuleKey)
      this.report('capsule',null)
      return true
    }
    return !this.commit('capsule',capsuleKey,null)
  }
}
export function addOnce(values:number[],n:number) {
  if(values.includes(n))return false
  values.push(n)
  return true
}
export function completed(s:Save){return Math.min(7,s.leg+Number(s.stage==='stamped'||s.stage==='opened'))}
export function illuminated(s:Save){return Math.min(7,s.leg+Number(s.stage!=='sailing'))}
export function tier(s:Save){
  if(s.leg===7&&s.reefs.length===reefs.length&&s.photos.length===wonders.length&&s.relics.length===relics.length)return '群岛守灯人'
  return s.leg>=7?'远洋邮差':s.leg>=5?'领航员':s.leg>=3?'掌舵人':s.leg>=1?'海上邮差':'见习邮差'
}
export const maxBackup=900000
export const encodeBackup=(s:Save|null,capsule:Capsule|null,races?:RecordBook)=>JSON.stringify({format:'TIDEPOST',version:1,route:s,capsule,races},null,2)
export function parseBackup(text:string){
  if(text.length>maxBackup)return null
  try{const x=JSON.parse(text)
    if(!isObject(x)||x.format!=='TIDEPOST'||x.version!==1)return null
    const save=decodeSave(x.route)
    if(!save&&x.route!==null)return null
    // External replacements must not silently manufacture missing
    // coordinates, re-open a delivery or unseal a future postcard today.
    if(save&&isObject(x.route)){
      const b=x.route.boat
      if(!isObject(b)||![b.x,b.z,b.yaw].every(Number.isFinite))return null
      if(x.route.stage!==undefined&&x.route.stage!==save.stage)return null
    }
    if(x.races!==undefined&&!validateRegattaArchive(x.races))return null
    if(x.capsule!==null&&x.capsule!==undefined&&!completeCapsule(x.capsule))return null
    if(!save&&!x.races&&!x.capsule)return null
    return {save,capsule:decodeCapsule(x.capsule),races:x.races as RecordBook|undefined}
  }catch{return null}
}
