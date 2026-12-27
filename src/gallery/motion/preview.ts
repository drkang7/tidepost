import { dateText, downloadBlob, el } from '../../ui/dom'
import type { Movie } from './webm'
import { watch } from './view'

export class Playback {
  private player=document.createElement('video')
  private url:string
  private alarm?:number
  private stopped=false
  private confirming=false
  private requested=false
  private previouslyPlaying=false
  constructor(private movie:Movie,private label:string,private date:number,private caption:string){
    this.url=URL.createObjectURL(movie.file)
  }
  check(ready:()=>void,failure:()=>void){
    const v=this.player
    const fault=()=>{if(!this.stopped)failure()}
    this.alarm=window.setTimeout(fault,6800)
    v.preload='auto';v.muted=true;v.defaultMuted=true;v.playsInline=true;v.controls=true
    v.onerror=fault
    v.onloadeddata=()=>{
      if(this.stopped)return
      clearTimeout(this.alarm)
      v.onloadeddata=null
      const m=this.movie
      if(v.videoWidth!==m.w||v.videoHeight!==m.h||!Number.isFinite(v.duration)||Math.abs(v.duration-m.duration)>.18){fault();return}
      ready()
    }
    v.src=this.url
    v.load()
  }
  mount(autoplay:boolean){
    const v=this.player
    v.loop=autoplay
    v.setAttribute('aria-label',this.label+'，无声动态明信片')
    el('screen').innerHTML=watch(this.movie,this.caption||this.label)
    document.querySelector('#screen .mc-player')!.append(v)
    if(autoplay)this.play()
    this.focus('save')
  }
  private play(){
    void this.player.play().catch(()=>{
      if(!this.stopped&&el('mc-message'))el('mc-message').textContent='点播放键回看，离开前请先下载。'
    })
  }
  private focus(id:string){
    if(document.documentElement.classList.contains('keys'))document.querySelector<HTMLButtonElement>('[data-act="cam-motion-'+id+'"]')?.focus({preventScroll:true})
  }
  command(id:string){
    const v=this.player
    if(this.confirming){
      if(id==='drop')return true
      if(id==='keep'||id==='back'){
        this.confirming=false
        el('mc-confirm').hidden=true
        this.setBackground(false)
        if(this.previouslyPlaying)this.play()
        this.focus('back')
      }
      return false
    }
    if(id==='back'){
      if(this.requested)return true
      this.confirming=true
      this.previouslyPlaying=!v.paused
      v.pause()
      this.setBackground(true)
      el('mc-confirm').hidden=false
      document.querySelector<HTMLButtonElement>('[data-act="cam-motion-keep"]')?.focus({preventScroll:true})
    }else if(id==='repeat'){v.currentTime=0;this.play()}
    else if(id==='play'){if(v.paused)this.play();else v.pause()}
    else if(id==='save'){
      try{
        const title=this.label.replace(/[\\/:*?"<>|]/g,'_')
        downloadBlob(this.movie.file,'潮汐邮局_动态明信片_'+title+'_'+dateText(this.date)+'.webm')
        this.requested=true
        el('mc-message').textContent='已请求下载。请确认文件已保存，再回到相机。'
      }catch{el('mc-message').textContent='未能发起下载。保留预览，稍后再试。'}
    }
    return false
  }
  private setBackground(inert:boolean){
    for(const c of document.querySelectorAll<HTMLElement>('.mc-watch > :not(#mc-confirm)'))c.inert=inert
  }
  hidden(){this.player.pause()}
  dispose(){
    if(this.stopped)return
    this.stopped=true
    clearTimeout(this.alarm)
    const v=this.player
    v.onloadeddata=v.onerror=null;v.pause();v.removeAttribute('src');v.load();v.remove()
    URL.revokeObjectURL(this.url)
  }
}
