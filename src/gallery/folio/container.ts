import { active, bytes, encode, equal, fixedPath, limits, reject } from './format'
import { crc } from './png'

export type Entry={body:Blob;checksum:number}
export function textEntry(input:Uint8Array<ArrayBuffer>):Entry{
  return {body:new Blob([input]),checksum:crc(input)}
}

/** A standard single-disk ZIP 2.0 using STORE. PNG files are compressed
 * already. Concatenate Blob slices and small headers instead of allocating
 * a second in-memory copy of the entire collection. */
function header(index:number,length:number,checksum:number,offset?:number){
  const central=offset!==undefined
  const path=encode(fixedPath(index))
  const out=new Uint8Array((central?46:30)+path.length)
  const v=new DataView(out.buffer)
  let i=0
  const u16=(n:number)=>{v.setUint16(i,n,true);i+=2}
  const u32=(n:number)=>{v.setUint32(i,n,true);i+=4}
  u32(central?0x02014b50:0x04034b50)
  if(central)u16(20)
  u16(20);u16(0x0800);u16(0)
  // Use the ZIP epoch for the directory. No device username or file dates.
  u16(0);u16(33)
  u32(checksum);u32(length);u32(length)
  u16(path.length);u16(0)
  if(central){
    u16(0);u16(0);u16(0);u32(0);u32(offset)
  }
  out.set(path,i)
  return out
}
function footer(count:number,offset:number,size:number){
  const out=new Uint8Array(22)
  const v=new DataView(out.buffer)
  v.setUint32(0,0x06054b50,true)
  v.setUint16(8,count,true);v.setUint16(10,count,true)
  v.setUint32(12,size,true);v.setUint32(16,offset,true)
  return out
}

/** A little data for the file:// reader's optional direct download tool.
 * Anchors to neighbouring files can navigate instead of downloading, so
 * the reader can also slice a ZIP explicitly chosen by the reader. */
export function downloadPlan(manifest:Uint8Array,images:readonly Entry[]){
  const list=Array.from(header(0,manifest.length,crc(manifest)))
  const html=Array.from(header(1,0,0))
  const pages=images.map((image,i)=>Array.from(header(i+2,image.body.size,image.checksum)))
  const directory=22+[list,html,...pages].reduce((n,h)=>n+h.length+16,0)
  return {list,html,pages,directory,maximum:limits.archive,htmlLimit:limits.reader}
}
export function storeZip(entries:readonly Entry[]){
  if(entries.length<3||entries.length>limits.pages+2)reject('oversize')
  const data:BlobPart[]=[],directory:BlobPart[]=[]
  let offset=0,size=0
  for(const [index,{body,checksum}] of entries.entries()){
    const local=header(index,body.size,checksum)
    const central=header(index,body.size,checksum,offset)
    data.push(local,body)
    directory.push(central)
    offset+=local.length+body.size;size+=central.length
  }
  if(offset+size+22>limits.archive)reject('oversize')
  return new Blob([...data,...directory,footer(entries.length,offset,size)],{type:'application/zip'})
}

/** This is intentionally not a general ZIP extractor. Both header sets,
 * metadata, names and offsets must equal the expected canonical sequence.
 * No filename from the input is ever used to open a path or create a URL.
 * Entry bodies are not used before the whole directory passes inspection. */
export async function readZip(file:Blob,signal?:AbortSignal){
  active(signal)
  if(file.size>limits.archive)reject('oversize')
  if(file.size<22)reject('archive')
  const end=await bytes(file,file.size-22,file.size,signal)
  const count=new DataView(end.buffer).getUint16(10,true)
  if(count<3||count>limits.pages+2)reject('archive')
  let size=0
  for(let i=0;i<count;i++)size+=46+fixedPath(i).length
  const start=file.size-22-size
  if(start<0||!equal(end,footer(count,start,size)))reject('archive')
  const directory=await bytes(file,start,start+size,signal)
  const view=new DataView(directory.buffer)
  const records:Entry[]=[]
  let index=0,offset=0,total=0
  for(let i=0;i<count;i++){
    const checksum=view.getUint32(index+16,true)
    const length=view.getUint32(index+24,true)
    const limit=i===0?limits.manifest:i===1?limits.reader:limits.photo
    if(!length||length>limit)reject('oversize')
    if(i>=2&&(total+=length)>limits.images)reject('oversize')
    const central=header(i,length,checksum,offset)
    if(!equal(directory.subarray(index,index+central.length),central))reject('archive')
    index+=central.length
    const local=header(i,length,checksum)
    if(offset+local.length+length>start)reject('archive')
    if(!equal(await bytes(file,offset,offset+local.length,signal),local))reject('archive')
    offset+=local.length
    const body=file.slice(offset,offset+length,i<2?'application/octet-stream':'image/png')
    records.push({body,checksum})
    offset+=length
  }
  if(offset!==start||index!==size)reject('archive')
  return records
}
export async function checkedText(entry:Entry,signal?:AbortSignal){
  const input=await bytes(entry.body,0,entry.body.size,signal)
  if(crc(input)!==entry.checksum)reject('integrity')
  return input
}

export function boundedComparison(){
  let left:number=limits.comparison,checks=2048
  return async(a:Blob,b:Blob,signal?:AbortSignal)=>{
    active(signal)
    if(a===b)return true
    if(a.size!==b.size)return false
    if(--checks<0)reject('busy')
    for(let i=0;i<a.size;){
      const end=Math.min(a.size,i+(i?256*1024:4096))
      if((left-=end-i)<0)reject('busy')
      const x=await bytes(a,i,end,signal),y=await bytes(b,i,end,signal)
      if(!equal(x,y))return false
      i=end
    }
    return true
  }
}
