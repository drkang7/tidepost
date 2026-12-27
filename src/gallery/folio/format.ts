import type { Frame } from '../album'

export const MiB=1024*1024
export const limits={
  pages:24, images:96*MiB, photo:50*MiB, manifest:64*1024, reader:192*1024,
  archive:96*MiB+272*1024, width:3384, height:3640, chunks:16384, title:32,
  // Limit worst-case work even for many equal-sized files with long common prefixes.
  comparison:384*MiB
} as const

export type Page=Pick<Frame,'label'|'note'|'clock'|'date'|'width'|'height'|'place'>&{file:string;bytes:number}
export type Manifest={format:'tidepost.travel-folio';version:1;title:string;pages:Page[]}
export type FolioOptions={signal?:AbortSignal;progress?:(message:string)=>void}
export interface Shelf {
  list():Promise<Frame[]>
  add(f:Frame):Promise<boolean>
  addBatch?(frames:Frame[]):Promise<boolean>
}

export const messages={
  archive:'请选用《潮汐邮局》原样导出的 ZIP 邮册。请勿重新压缩。',
  oversize:'这一卷太大了。每卷最多 24 张，原图合计不超过 96 MiB。',
  empty:'先选一张明信片。',
  title:'请给邮册取个名字，最多 32 个字符。',
  metadata:'邮册的清单或题字格式异常。',
  picture:'原图损坏，或不是本游戏支持的 PNG 明信片。',
  dimensions:'原图尺寸与邮册清单不符，或超出游戏相机范围。',
  repeated:'这一卷里有完全相同的原图。每张明信片只能装订一次。',
  integrity:'邮册的内容不完整或有损坏。请重新导出一份。',
  unsupported:'此浏览器缺少图片校验功能，请用新版 Chrome 或 Edge 打开。',
  busy:'相册中有过多疑似重复的原图。请拆成较小的邮册再试。',
  saving:'相册暂时不能保存这批照片。请保留原始 ZIP。',
  cancelled:'操作已取消。',
  timeout:'读取时间过长，请检查文件是否在本机，然后重试。'
} as const
export type Fault=keyof typeof messages
export class FolioError extends Error {
  constructor(readonly fault:Fault){super(messages[fault]);this.name='FolioError'}
}
export function reject(fault:Fault):never{throw new FolioError(fault)}
export function active(signal?:AbortSignal){
  if(signal?.aborted)reject('cancelled')
}
export const encode=(s:string)=>new TextEncoder().encode(s)
export function equal(a:Uint8Array,b:Uint8Array){
  if(a.length!==b.length)return false
  for(let i=0;i<a.length;i++)if(a[i]!==b[i])return false
  return true
}

export async function bytes(blob:Blob,from=0,to=blob.size,signal?:AbortSignal){
  active(signal)
  if(from<0||to<from||to>blob.size||to-from>MiB)reject('archive')
  let alarm:ReturnType<typeof setTimeout>|undefined
  let cancel:(()=>void)|undefined
  try{
    const part=blob.slice(from,to)
    const raw=await Promise.race([
      part.arrayBuffer(),
      new Promise<never>((_,stop)=>{
        alarm=setTimeout(()=>stop(new FolioError('timeout')),10000)
        cancel=()=>stop(new FolioError('cancelled'))
        signal?.addEventListener('abort',cancel,{once:true})
      })
    ])
    active(signal)
    if(raw.byteLength!==to-from)reject('integrity')
    return new Uint8Array(raw)
  }finally{
    clearTimeout(alarm)
    if(cancel)signal?.removeEventListener('abort',cancel)
  }
}

export const number=(i:number)=>String(i).padStart(2,'0')
export const pathAt=(i:number)=>'prints/'+number(i+1)+'.png'
export const fixedPath=(index:number)=>index===0?'manifest.json':index===1?'index.html':pathAt(index-2)
const uint=(value:unknown,min:number,max:number):value is number=>
  Number.isSafeInteger(value)&&(value as number)>=min&&(value as number)<=max
const text=(x:unknown,n:number):x is string=>typeof x==='string'&&x.length<=n&&
  !/[\u0000-\u001f\u007f\ud800-\udfff]/u.test(x)
export function validTitle(title:string){
  return text(title,limits.title)&&!!title.trim()&&title===title.trim()
}
function page(value:unknown,i:number):Page{
  if(!value||typeof value!=='object'||Array.isArray(value))reject('metadata')
  const {file,label,note,clock,date,width,height,place,bytes}=value as Page
  if(file!==pathAt(i))reject('archive')
  if(!text(label,80)||!label.trim()||!text(note,64)||!text(clock,5)||
    !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(clock)||!uint(date,0,4102444800000)||!uint(place,-1,6))reject('metadata')
  if(!uint(bytes,57,limits.photo))reject('oversize')
  if(!uint(width,1,limits.width)||!uint(height,1,limits.height))reject('dimensions')
  return {file,label,note,clock,date,width,height,place,bytes}
}
function contract(title:string,pages:unknown[]):Manifest{
  if(!validTitle(title))reject('title')
  if(!Array.isArray(pages)||!pages.length)reject('empty')
  if(pages.length>limits.pages)reject('oversize')
  const clean=pages.map(page)
  if(clean.reduce((sum,p)=>sum+p.bytes,0)>limits.images)reject('oversize')
  return {format:'tidepost.travel-folio',version:1,title,pages:clean}
}

export function describe(title:string,frames:readonly Frame[]){
  if(frames.length>limits.pages)reject('oversize')
  return contract(title.trim(),frames.map((f,i)=>{
    if(!(f.image instanceof Blob)||f.image.type!=='image/png')reject('picture')
    return {file:pathAt(i),label:f.label,note:f.note,clock:f.clock,date:f.date,
      width:f.width,height:f.height,place:f.place,bytes:f.image.size}
  }))
}
export const manifestBytes=(book:Manifest)=>encode(JSON.stringify(book))
export function parseManifest(data:Uint8Array):Manifest{
  if(!data.length||data.length>limits.manifest)reject('oversize')
  let value:unknown
  try{value=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(data))}
  catch{reject('metadata')}
  if(!value||typeof value!=='object'||Array.isArray(value))reject('metadata')
  const {format,version,title,pages}=value as Manifest
  if(format!=='tidepost.travel-folio'||version!==1)reject('archive')
  const book=contract(title,pages)
  // Canonical bytes reject additional properties, duplicate keys, hidden BOM
  // and alternate representations. Only our seven public photo fields survive.
  if(!equal(data,manifestBytes(book)))reject('metadata')
  return book
}

export function splitVolumes(frames:readonly Frame[]){
  const volumes:Frame[][]=[]
  let size=0
  for(const f of frames){
    if(!volumes.length||volumes.at(-1)!.length>=limits.pages||size+f.image.size>limits.images){
      volumes.push([]);size=0
    }
    volumes.at(-1)!.push(f)
    size+=f.image.size
  }
  return volumes
}
