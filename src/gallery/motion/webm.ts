/** Finalize the single video track emitted by this session's own
 * MediaRecorder. Chromium writes streaming (unknown-length) WebM segments.
 * Preserve every encoded block, give the file a finite duration and provide
 * keyframe cues for seeking after download. No external media is accepted. */
export const byteLimit=18*1024*1024
const SEGMENT=0x18538067,INFO=0x1549a966,TRACKS=0x1654ae6b,CLUSTER=0x1f43b675
const CUES=0x1c53bb6b,SEEK=0x114d9b74,DURATION=0x4489
const upper=[INFO,TRACKS,CLUSTER,CUES,SEEK,0x1254c367,0x1043a770,0x1941a469]
type Unit={id:number;from:number;begin:number;end:number;open:boolean}
type Block=Uint8Array<ArrayBuffer>
function invalid():never{throw Error('WebM unavailable')}
function width(b:number){
  if(!b)invalid()
  return 1+Math.clz32(b)-24
}
function entry(data:Block,from:number,limit:number):Unit{
  const idLen=width(data[from])
  const index=from+idLen
  const sizeLen=width(data[index]),begin=index+sizeLen
  if(idLen>4||sizeLen>8||begin>limit)invalid()
  let id=0
  for(let p=from;p<index;p++)id=id*256+data[p]
  const mask=(0xff>>sizeLen)
  let length=data[index]&mask,open=length===mask
  for(let p=index+1;p<begin;p++){
    length=length*256+data[p]
    open=open&&data[p]===255
  }
  if(open&&id!==SEGMENT&&id!==CLUSTER||!open&&length>limit-begin)invalid()
  return {id,from,begin,end:open?limit:begin+length,open}
}
function items(data:Block,parent:Unit){
  const children:Unit[]=[]
  for(let i=parent.begin;i<parent.end;){
    const e=entry(data,i,parent.end)
    if(e.open||children.length>96)invalid()
    children.push(e);i=e.end
  }
  return children
}
function value(data:Block,e?:Unit){
  if(!e||e.end-e.begin>6||e.end<=e.begin)invalid()
  let n=0
  for(let i=e.begin;i<e.end;i++)n=n*256+data[i]
  return n
}
function uint(n:number,bytes:number){
  const b=new Uint8Array(bytes)
  for(let i=bytes-1;i>=0;i--){b[i]=n&255;n=Math.floor(n/256)}
  return b
}
function join(...pieces:Block[]):Block{
  const out=new Uint8Array(pieces.reduce((s,p)=>s+p.length,0))
  let i=0
  for(const p of pieces){out.set(p,i);i+=p.length}
  return out
}
function header(id:number,size:number){
  if(size>=0xfffffff||size<0)invalid()
  return join(uint(id,Math.ceil((32-Math.clz32(id))/8)),uint(0x10000000+size,4))
}
function box(id:number,...data:Block[]){
  return join(header(id,data.reduce((n,b)=>n+b.length,0)),...data)
}
function pointer(id:number,target:number){
  return box(0x4dbb,box(0x53ab,uint(id,4)),box(0x53ac,uint(target,4)))
}
function index(info:number,tracks:number,cues:number){
  return box(SEEK,pointer(INFO,info),pointer(TRACKS,tracks),pointer(CUES,cues))
}
function cue(position:number,time:number,track:number){
  return box(0xbb,box(0xb3,uint(time,4)),box(0xb7,box(0xf7,uint(track,1)),box(0xf1,uint(position,4))))
}

export async function finishWebM(raw:Blob,seconds:number,w:number,h:number){
  if(![6,8,10].includes(seconds)||!raw.size||raw.size>byteLimit)invalid()
  const data=new Uint8Array(await raw.arrayBuffer())
  const doc=entry(data,0,data.length)
  const segment=entry(data,doc.end,data.length)
  if(doc.id!==0x1a45dfa3||segment.id!==SEGMENT||segment.end!==data.length||doc.end>4096)invalid()
  const clusters:{from:number;end:number;key:number}[]=[]
  let info:Unit|undefined,tracks:Unit|undefined
  let steps=0,frames=0,track=0,first=-1,last=-1
  const view=new DataView(data.buffer)
  for(let pos=segment.begin;pos<segment.end;){
    if(++steps>6000)invalid()
    const block=entry(data,pos,segment.end)
    pos=block.end
    if(block.id===INFO){if(info)invalid();info=block}
    if(block.id===TRACKS){if(tracks)invalid();tracks=block}
    if(block.id!==CLUSTER)continue
    let stamp=-1,key=-1
    for(pos=block.begin;pos<block.end;){
      if(++steps>6000)invalid()
      const item=entry(data,pos,block.end)
      if(block.open&&upper.includes(item.id))break
      if(item.open)invalid()
      pos=item.end
      if(item.id===0xe7)stamp=value(data,item)
      if(item.id!==0xa3)continue
      const p=item.begin
      if(stamp<0||item.end-p<5||!(data[p]&128)||data[p+3]&6)invalid()
      const id=data[p]&127
      if(!id||track&&track!==id)invalid()
      track=id
      const t=stamp+view.getInt16(p+1)
      if(t<last||t<0)invalid()
      if(first<0)first=t
      if(data[p+3]&128&&key<0)key=t
      last=t;frames++
    }
    if(pos>block.begin)clusters.push({from:block.begin,end:pos,key})
  }
  if(!tracks||!info||frames<seconds*2||clusters.length>900||clusters[0]?.key!==first)invalid()
  const single=items(data,tracks).filter(e=>e.id===0xae)
  if(single.length!==1)invalid()
  const fields=items(data,single[0])
  const get=(id:number)=>fields.find(e=>e.id===id)
  if(value(data,get(0x83))!==1||value(data,get(0xd7))!==track)invalid()
  const codec=get(0x86),video=get(0xe0)
  if(!codec||!video||codec.end-codec.begin>10)invalid()
  const name=new TextDecoder().decode(data.subarray(codec.begin,codec.end))
  if(!['V_VP8','V_VP9'].includes(name))invalid()
  const pixels=items(data,video)
  if(value(data,pixels.find(e=>e.id===0xb0))!==w||value(data,pixels.find(e=>e.id===0xba))!==h)invalid()
  const metadata=items(data,info)
  const scale=metadata.find(e=>e.id===0x2ad7b1)
  const ns=scale?value(data,scale):1000000
  if(ns<1000||ns>10000000||first*ns>850000000)invalid()
  const actual=(last-first)*ns/1e9
  if(actual<seconds-.82||actual>seconds+.62)invalid()
  const duration=Math.max(seconds,last*ns/1e9+.008)
  const d=new Uint8Array(8)
  new DataView(d.buffer).setFloat64(0,duration*1e9/ns)
  const details=box(INFO,...metadata.filter(e=>e.id!==DURATION&&e.id!==0xbf)
    .map(e=>data.subarray(e.from,e.end)),box(DURATION,d))
  const infoAt=index(0,0,0).length
  const tracksAt=infoAt+details.length
  let at=tracksAt+tracks.end-tracks.from
  const body:BlobPart[]=[],points:Block[]=[]
  for(const c of clusters){
    if(c.key>=0)points.push(cue(at,c.key,track))
    const head=header(CLUSTER,c.end-c.from)
    body.push(head,raw.slice(c.from,c.end))
    at+=head.length+c.end-c.from
  }
  const table=box(CUES,...points)
  const file=new Blob([data.subarray(0,doc.end),header(SEGMENT,at+table.length),index(infoAt,tracksAt,at),
    details,data.subarray(tracks.from,tracks.end),...body,table],{type:'video/webm'})
  if(file.size>byteLimit)invalid()
  return {file,frames,duration,w,h,codec:name}
}
export type Movie=Awaited<ReturnType<typeof finishWebM>>
