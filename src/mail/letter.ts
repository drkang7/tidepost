import {ports,liveries} from '../content/world'
import {bearing,clamp,local,lerpPoint,smooth} from '../core/math'
import {newSave} from '../core/archive'
import {Voyage,destination} from '../core/voyage'
import {clearLine,safePoint} from '../core/navigation'
import {holdBoat,from} from '../view/lens'
import type {RenderState} from '../view/stage'

export type Letter={to:string;from:string;words:string;port:number;sky:number;hue:number}
export const climates=[
  {name:'晴空',icon:'sun',day:.604,magic:0,color:'#469db6'},
  {name:'晚霞',icon:'dawn',day:.72,magic:.11,color:'#cf6242'},
  {name:'月夜',icon:'moon',day:.797,magic:.39,color:'#4964a1'},
  {name:'极光',icon:'stars',day:.937,magic:.96,color:'#633d87'}
] as const
export const limits={label:18,body:420,breaks:18,bytes:12000}
export const blank=():Letter=>({to:'',from:'',words:'',port:6,sky:1,hue:0})
export const address=(s:string,fallback:string)=>s.trim()||fallback
export const unsealed=(d:Letter)=>!!(d.to||d.from||d.words)
const control=/[\u0000-\u0008\u000B-\u001F\u007F-\u009F\u202A-\u202E\u2066-\u2069]/u
const malformed=/[\uD800-\uDFFF]/u
const safe=(v:unknown,l:number)=>typeof v==='string'&&v.length<=l&&!control.test(v)&&!malformed.test(v)
const validIndex=(v:unknown,n:number)=>typeof v==='number'&&Number.isInteger(v)&&v>=0&&v<n
export function canonical(value:unknown):Letter|null{
  if(!value||typeof value!=='object'||Array.isArray(value))return null
  const {to,from,words,port,sky,hue}=value as Letter
  if(!safe(to,limits.label)||!safe(from,limits.label)||!safe(words,limits.body))return null
  if(/[\n\r\t]/.test(to+from)||!words.trim()||words.split('\n').length-1>limits.breaks)return null
  if(!validIndex(port,ports.length)||!validIndex(sky,climates.length)||!validIndex(hue,liveries.length))return null
  return {to:address(to,'小船长'),from:address(from,'海的另一边'),words:words.trim(),port,sky,hue}
}
export function parseLetter(raw:string):Letter|null{
  if(raw.length>limits.bytes)return null
  try{
    const data=JSON.parse(raw.replace(/^\uFEFF/,''))
    if(!data||data.format!=='TIDEPOST.LETTER'||data.version!==1)return null
    return canonical(data.letter)
  }catch{return null}
}
export const pack=(value:Letter)=>{
  const letter=canonical(value)
  if(!letter)throw Error('Invalid letter')
  return JSON.stringify({format:'TIDEPOST.LETTER',version:1,letter})
}
// This is data, never script. Escape even comment starts to keep the HTML
// tokenizer in its raw-text state across arbitrary, valid user punctuation.
export const inline=(s:string)=>s.replace(/[<>&\u2028\u2029]/g,v=>'\\u'+v.charCodeAt(0).toString(16).padStart(4,'0'))
export function incoming(doc:Document=document){
  const payload=doc.getElementById('mail-data')?.textContent
  return payload?parseLetter(payload):null
}
export function shellAvailable(doc:Document=document){
  return !!doc.getElementById('mail-shell')&&!!doc.getElementById('engine')&&!!doc.getElementById('appearance')
}
/** Only compiled, immutable document sections are copied. No live DOM
 * fragments, active fields, local storage or previous message enter a reply. */
export function toPage(letter:Letter,doc:Document=document) {
  const source=(id:string)=>{
    const node=doc.getElementById(id)
    if(!node?.textContent)throw Error('Missing built page section')
    return node.textContent
  }
  const raw=source('mail-shell')
  const parts=JSON.parse(raw)
  if(!Array.isArray(parts)||parts.length!==6||parts.some(x=>typeof x!=='string'))throw Error('Corrupt shell')
  return new Blob([parts[0],source('appearance'),parts[1],source('license'),parts[2],raw,parts[3],
    inline(pack(letter)),parts[4],source('engine'),parts[5]],{type:'text/html;charset=utf-8'})
}

export function postboat(g:Letter){
  const p=ports[g.port]
  const a=safePoint(local(p,p.yaw,-25,p.radius+181),7)
  const start=clearLine(a,p.approach,2)?a:safePoint(local(p,p.yaw,0,p.radius+139),6)
  const v=new Voyage({...newSave(0),boat:{...start,yaw:bearing(start,p.approach)},
    leg:g.port,livery:g.hue,day:climates[g.sky].day})
  v.tides='fixed'
  v.effect=g.sky===3?'meteors':'none'
  v.setCourse(destination('port',g.port),true,true)
  return v
}
/** Intro fly-by and the photographic top of the printed letter. */
export function islandView(g:Letter,aspect:number,t:number,print=false):NonNullable<RenderState['shot']>{
  const p=ports[g.port],tone=climates[g.sky]
  const n=1-smooth((aspect-.58)/.81)
  const az=p.yaw-.626+.13*Math.sin(.167*t)
  const x=print?0:clamp((aspect-1.04)/.73)
  const y=print?13.5:9.37-.31*n
  const z=(print?98:90)+13*Math.sin(.23*t)+35*n
  const position=local(p,az,0,z)
  const aim=local(p,az,27*x,0)
  const dock=local(p,p.yaw,-8,p.radius+14)
  const boat=holdBoat(lerpPoint(dock,p.dock,.28+.16*Math.sin(t*.19)),p.yaw-1.11)
  return {pose:{eye:from(position,y),aim:from(aim,(g.port===6?12.47:10.92)-(print?0:5.81*n)),fov:print?38.31:43.41+8*n},
    boat,day:tone.day,magic:tone.magic,storm:0,lamps:7,all:true,livery:g.hue,effect:g.sky===3?'meteors':'none'}
}
