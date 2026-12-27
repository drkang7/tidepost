import { idAt, type Frame } from '../album'
import { boundedComparison, checkedText, readZip, storeZip, textEntry, type Entry } from './container'
import { active, describe, equal, FolioError, manifestBytes, parseManifest, reject,
  type FolioOptions, type Manifest, type Shelf } from './format'
import { scanPng } from './png'
import { readerBytes } from './reader'

export type Volume={manifest:Manifest;images:readonly Blob[]}
export type Receipt={title:string;frames:Frame[];duplicates:ReadonlySet<number>}
export type Saved={all:Frame[];order:Frame[];count:number;durable:boolean}
type Thumb=(image:Blob,width:number,height:number)=>Promise<Blob>

async function inspect(manifest:Manifest,images:readonly Blob[],options:FolioOptions,expected?:readonly Entry[]){
  const {signal,progress}=options
  const entries:Entry[]=[]
  const identical=boundedComparison()
  for(const [i,page] of manifest.pages.entries()){
    active(signal)
    progress?.('核对原图 '+(i+1)+' / '+images.length)
    const body=images[i]
    if(body.size!==page.bytes)reject('integrity')
    const checksum=await scanPng(body,page,signal)
    if(expected&&expected[i].checksum!==checksum)reject('integrity')
    for(const prev of entries){
      if(prev.checksum===checksum&&await identical(body,prev.body,signal))reject('repeated')
    }
    entries.push({body,checksum})
    // Yield between prints even if the source is a small memory-backed Blob.
    if(i+1<images.length)await new Promise<void>(resolve=>setTimeout(resolve,0))
  }
  active(signal)
  return entries
}

export async function packBook(title:string,frames:readonly Frame[],options:FolioOptions={}){
  active(options.signal)
  const manifest=describe(title,frames)
  const images=frames.map(f=>f.image)
  const entries=await inspect(manifest,images,options)
  return storeZip([textEntry(manifestBytes(manifest)),textEntry(readerBytes(manifest,entries)),...entries])
}

export async function readBook(file:Blob,options:FolioOptions={}):Promise<Volume>{
  const {signal,progress}=options
  progress?.('正在检查邮册目录')
  const [list,html,...entries]=await readZip(file,signal)
  const manifest=parseManifest(await checkedText(list,signal))
  if(entries.length!==manifest.pages.length)reject('archive')
  // Never parse received HTML as a document. The reader itself must be an
  // exact byte match to the fixed template for this manifest version.
  if(!equal(await checkedText(html,signal),readerBytes(manifest,entries)))reject('integrity')
  const images=entries.map(e=>e.body)
  await inspect(manifest,images,options,entries)
  return {manifest,images}
}

async function thumbnail(image:Blob,width:number,height:number){
  if(typeof createImageBitmap!=='function')reject('unsupported')
  const factor=Math.min(1,480/Math.max(width,height))
  const w=Math.max(1,Math.round(width*factor)),h=Math.max(1,Math.round(height*factor))
  const paper=document.createElement('canvas')
  paper.width=w;paper.height=h
  let source:ImageBitmap|undefined
  try{
    source=await createImageBitmap(image,{resizeWidth:w,resizeHeight:h,resizeQuality:'high'})
    const g=paper.getContext('2d',{alpha:false})
    if(!g)reject('unsupported')
    g.fillStyle='#fff9e9';g.fillRect(0,0,w,h)
    g.drawImage(source,0,0,w,h)
    source.close();source=undefined
    return await new Promise<Blob>((resolve,fail)=>{
      paper.toBlob(b=>b?resolve(b):fail(new FolioError('picture')),'image/jpeg',.85)
    })
  }catch(e){
    if(e instanceof FolioError)throw e
    reject('picture')
  }finally{source?.close();paper.width=paper.height=1}
}

function lookup(frames:readonly Frame[]){
  const buckets=new Map<number,Frame[]>()
  for(const f of frames){
    let group=buckets.get(f.image.size)
    if(!group){group=[];buckets.set(f.image.size,group)}
    group.push(f)
  }
  const identical=boundedComparison()
  return async(image:Blob,signal?:AbortSignal)=>{
    for(const item of buckets.get(image.size)??[]){
      if(await identical(image,item.image,signal))return item
    }
    return null
  }
}

/** Verification and preview have no write access. Only after every file has
 * passed and its thumbnail has been regenerated can the caller offer Save. */
export async function previewBook(file:Blob,photos:readonly Frame[],options:FolioOptions={},make:Thumb=thumbnail):Promise<Receipt>{
  const {manifest,images}=await readBook(file,options)
  const existing=lookup(photos),duplicates=new Set<number>(),frames:Frame[]=[]
  for(const [i,page] of manifest.pages.entries()){
    active(options.signal)
    options.progress?.('准备预览 '+(i+1)+' / '+images.length)
    const image=images[i]
    if(await existing(image,options.signal))duplicates.add(i)
    const {label,note,clock,date,width,height,place}=page
    const thumb=await make(image,width,height)
    frames.push({label,note,clock,date,width,height,place,thumb,image,id:''})
  }
  active(options.signal)
  return {title:manifest.title,frames,duplicates}
}

export async function saveBook(receipt:Receipt,album:Shelf,options:FolioOptions={}):Promise<Saved>{
  active(options.signal)
  const all=await album.list()
  const existing=lookup(all)
  const ids=new Set(all.map(f=>f.id))
  const insert:Frame[]=[],order:Frame[]=[]
  // Re-check after the preview. Other open windows can add photos while the
  // player decides. Never borrow a source ID from the incoming archive.
  for(const [i,frame] of receipt.frames.entries()){
    active(options.signal)
    const match=await existing(frame.image,options.signal)
    if(match){order.push(match);continue}
    if(receipt.duplicates.has(i))reject('saving')
    let id=idAt(Date.now())
    if(ids.has(id))id+='-'+i
    if(ids.has(id))reject('saving')
    const copy={...frame,id}
    ids.add(id);insert.push(copy);order.push(copy)
  }
  active(options.signal)
  let durable=true
  if(insert.length){
    try{
      if(album.addBatch)durable=await album.addBatch(insert)
      else for(const frame of insert)if(!await album.add(frame))durable=false
    }catch{reject('saving')}
  }
  return {all:[...all,...insert].sort((a,b)=>b.date-a.date),order,count:insert.length,durable}
}
