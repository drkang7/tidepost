import { active, bytes, equal, FolioError, limits, reject, type Page } from './format'

const table=Uint32Array.from({length:256},(_,i)=>{
  let c=i
  for(let k=0;k<8;k++)c=(c>>>1)^((c&1)?0xedb88320:0)
  return c>>>0
})
export function crc(data:Uint8Array,last=0){
  let c=last^0xffffffff
  for(let i=0;i<data.length;i++)c=table[(c^data[i])&255]^(c>>>8)
  return (c^0xffffffff)>>>0
}

/** Limit both the declared raster and the *actual* decompressed scanlines.
 * Never hand a decoder an animated PNG, embedded profile or text chunk.
 * Write at most 4 KiB per operation so a high-ratio stream cannot queue a
 * giant inflated chunk. Retain only row counters, never the full raster. */
function scanlines(row:number,height:number){
  if(typeof DecompressionStream!=='function')reject('unsupported')
  const z=new DecompressionStream('deflate')
  const input=z.writable.getWriter(),out=z.readable.getReader()
  let seen=0,next=0,invalid=false
  const limit=row*height
  const consume=(async()=>{
    try{
      while(true){
        const {value,done}=await out.read()
        if(done)break
        const end=seen+value.byteLength
        if(end>limit)reject('picture')
        for(;next<end;next+=row)if(value[next-seen]>4)reject('picture')
        seen=end
      }
    }catch{
      invalid=true
      await out.cancel().catch(()=>{})
    }
  })()
  return {
    async add(data:Uint8Array<ArrayBuffer>){
      for(let i=0;i<data.length;i+=4096){
        if(invalid)reject('picture')
        await input.write(data.subarray(i,i+4096))
      }
    },
    async finish(){
      await input.close()
      await consume
      if(invalid||seen!==limit)reject('picture')
    },
    stop(){
      void out.cancel().catch(()=>{})
      void input.abort().catch(()=>{})
    }
  }
}

const magic=new Uint8Array([137,80,78,71,13,10,26,10])
const big=(b:Uint8Array,i=0)=>new DataView(b.buffer,b.byteOffset,b.byteLength).getUint32(i)
const ancillary=new Map([['sRGB',1],['gAMA',4],['cHRM',32],['pHYs',9]])
const windowBytes=256*1024

/** Strict canvas RGB / RGBA subset. Width and height are checked before
 * reading compressed bytes or allocating any browser image surface. */
export async function scanPng(blob:Blob,page:Page,signal?:AbortSignal){
  active(signal)
  if(blob.size!==page.bytes||blob.size>limits.photo||blob.size<57)reject('picture')
  let offset=0,start=0,buffer=new Uint8Array(),checksum=0
  const take=async(n:number)=>{
    if(n<0||offset+n>blob.size)reject('picture')
    if(offset+n>start+buffer.length){
      start=offset
      buffer=await bytes(blob,start,Math.min(blob.size,start+windowBytes),signal)
    }
    const part=buffer.subarray(offset-start,offset-start+n)
    offset+=n
    checksum=crc(part,checksum)
    return part
  }
  let stream:ReturnType<typeof scanlines>|undefined
  let blocks=0,hasData=false
  const tags=new Set<string>()
  try{
    if(!equal(await take(8),magic))reject('picture')
    while(offset<blob.size){
      active(signal)
      if(++blocks>limits.chunks)reject('picture')
      const head=await take(8)
      const length=big(head),type=String.fromCharCode(...head.subarray(4))
      if(length>blob.size-offset-4)reject('picture')
      let check=crc(head.subarray(4))
      if(blocks===1){
        if(type!=='IHDR'||length!==13)reject('picture')
        const body=await take(length)
        check=crc(body,check)
        const w=big(body),h=big(body,4)
        if(!w||!h||w>limits.width||h>limits.height||w!==page.width||h!==page.height)reject('dimensions')
        if(body[8]!==8||(body[9]!==2&&body[9]!==6)||body[10]||body[11]||body[12])reject('picture')
        stream=scanlines(1+w*(body[9]===6?4:3),h)
      }else if(type==='IDAT'){
        if(!stream||!length)reject('picture')
        hasData=true
        for(let left=length;left;){
          const n=Math.min(left,windowBytes)
          const part=await take(n)
          check=crc(part,check)
          await stream.add(part)
          left-=n
        }
      }else if(type==='IEND'){
        if(!stream||length||!hasData||offset+4!==blob.size)reject('picture')
        if(big(await take(4))!==check)reject('integrity')
        await stream.finish()
        active(signal)
        return checksum
      }else{
        if(hasData||tags.has(type)||ancillary.get(type)!==length)reject('picture')
        tags.add(type)
        const body=await take(length)
        check=crc(body,check)
        if(type==='sRGB'&&body[0]>3||type==='pHYs'&&body[8]>1)reject('picture')
      }
      if(big(await take(4))!==check)reject('integrity')
    }
    reject('picture')
  }catch(error){
    stream?.stop()
    if(error instanceof FolioError)throw error
    reject('picture')
  }
}
