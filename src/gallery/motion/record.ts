import type { Quality } from '../../contracts'
import { byteLimit, finishWebM, type Movie } from './webm'

export const lengths=[6,8,10] as const
export type Duration=typeof lengths[number]
const formats=['video/webm;codecs=vp8','video/webm;codecs=vp9']
export function supported(){
  try{
    if(typeof MediaRecorder==='undefined'||typeof HTMLCanvasElement.prototype.captureStream!=='function')return []
    const video=document.createElement('video')
    return formats.filter(f=>MediaRecorder.isTypeSupported(f)&&video.canPlayType(f)!=='')
  }catch{return []}
}
export type Size={w:number;h:number}
export function recordingBox(source:Size,view:Size,frame:Size,quality:Quality){
  const w=Math.min(source.w,source.w*frame.w/view.w),h=Math.min(source.h,source.h*frame.h/view.h)
  if(![w,h].every(n=>Number.isFinite(n)&&n>=64)||w/h<.24||h/w<.24)throw Error('Invalid viewport')
  const fps=quality==='low'?18:24
  const cap=quality==='low'?960:quality==='high'?1440:1280
  const area=quality==='low'?785000:1420000
  const scale=Math.min(1,cap/Math.max(w,h),Math.sqrt(area/(w*h)))
  const even=(n:number)=>Math.max(2,Math.round(n*scale*.5)*2)
  return {crop:{x:(source.w-w)/2,y:(source.h-h)/2,w,h},w:even(w),h:even(h),fps}
}
type Owner={
  finishing():void
  ready(movie:Movie):void
  failed():void
}
type CanvasTrack=MediaStreamTrack&{requestFrame?:()=>void}
/** All inputs are pixels from an off-screen postcard canvas. No audio
 * tracks, desktop capture, permission prompts, files or external requests. */
export class CanvasFilm {
  private stream?:MediaStream
  private rec?:MediaRecorder
  private track?:CanvasTrack
  private chunks:Blob[]=[]
  private bytes=0
  private boundsTimer?:number
  private endTimer?:number
  private stopped=false
  private cancelled=false
  private started=0
  private next=0
  private attempts=0
  constructor(private canvas:HTMLCanvasElement,private fps:number,private seconds:Duration,private owner:Owner){}
  start(){
    const types=supported()
    if(!types.length||!lengths.includes(this.seconds))throw Error('Unsupported recording format')
    try{
      let source=this.canvas.captureStream(0)
      this.stream=source
      if(typeof (source.getVideoTracks()[0] as CanvasTrack|undefined)?.requestFrame!=='function'){
        source.getTracks().forEach(t=>t.stop())
        source=this.canvas.captureStream(this.fps)
        this.stream=source
      }
      const track=source.getVideoTracks()[0] as CanvasTrack|undefined
      if(source.getTracks().length!==1||!track||track.readyState!=='live')throw Error('Missing canvas track')
      this.track=track
      const videoBitsPerSecond=this.fps<20?3600000:6200000
      for(const mimeType of types)try{
        this.rec=new MediaRecorder(source,{mimeType,videoBitsPerSecond})
        break
      }catch{/* Try another explicitly supported WebM codec. */}
      const r=this.rec
      if(!r)throw Error('No encoder')
      track.onended=()=>this.fail()
      r.onerror=()=>this.fail()
      r.onstop=()=>void this.complete()
      r.ondataavailable=event=>{
        if(this.cancelled||!event.data.size)return
        this.bytes+=event.data.size
        if(this.bytes>byteLimit||this.chunks.length>=1024){this.fail();return}
        this.chunks.push(event.data)
      }
      this.started=performance.now()
      r.start(450)
      this.endTimer=window.setTimeout(()=>this.stop(),this.seconds*1000)
      this.boundsTimer=window.setTimeout(()=>this.fail(),this.seconds*1000+7500)
      track.requestFrame?.()
    }catch(e){this.cancel();throw e}
  }
  /** Copy a frame synchronously before WebGL discards its drawing buffer. */
  frame(draw:()=>void){
    const elapsed=performance.now()-this.started
    if(this.cancelled||this.stopped)return elapsed
    if(elapsed>=this.seconds*1000){this.stop();return elapsed}
    if(elapsed<this.next)return elapsed
    try{
      draw()
      this.track?.requestFrame?.()
      this.attempts++
      this.next=1000/this.fps*(Math.floor(elapsed*this.fps/1000)+1)
    }catch{this.fail()}
    return elapsed
  }
  private stop(){
    if(this.cancelled||this.stopped)return
    this.stopped=true
    if(!this.rec||this.rec.state!=='recording'||this.attempts<this.seconds*2){this.fail();return}
    try{this.rec.stop();this.owner.finishing()}catch{this.fail()}
  }
  private async complete(){
    if(this.cancelled)return
    if(!this.stopped){this.fail();return}
    const raw=new Blob(this.chunks,{type:'video/webm'})
    const {width,height}=this.canvas
    this.release()
    try{
      const file=await finishWebM(raw,this.seconds,width,height)
      if(this.cancelled)return
      clearTimeout(this.boundsTimer)
      this.owner.ready(file)
    }catch{this.fail()}
  }
  private release(){
    clearTimeout(this.endTimer)
    if(this.rec){
      this.rec.onstop=this.rec.onerror=this.rec.ondataavailable=null
      if(this.rec.state!=='inactive')try{this.rec.stop()}catch{}
    }
    if(this.track)this.track.onended=null
    this.stream?.getTracks().forEach(t=>t.stop())
    this.rec=undefined;this.stream=undefined;this.track=undefined;this.chunks=[]
    this.canvas.width=this.canvas.height=1
  }
  private fail(){
    if(this.cancelled)return
    this.cancel()
    this.owner.failed()
  }
  cancel(){
    if(this.cancelled)return
    this.cancelled=true
    clearTimeout(this.boundsTimer)
    this.release()
  }
}
