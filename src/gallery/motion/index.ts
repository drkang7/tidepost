import './motion.css'
import type { PhotoMode } from '../camera'
import { motionPaper } from '../press'
import { el } from '../../ui/dom'
import { CanvasFilm, lengths, recordingBox, supported, type Duration } from './record'
import { Playback } from './preview'
import { live, progress, setup } from './view'

type Phase='idle'|'select'|'count'|'record'|'finish'|'watch'
type Layout=ReturnType<typeof recordingBox>
export class MotionSession {
  private phase:Phase='idle'
  private duration:Duration=6
  private canStart=false
  private film?:CanvasFilm
  private movie?:Playback
  private painter?:ReturnType<typeof motionPaper>
  private remaining=0
  private deadline=0
  private area?:Layout
  private source?:{w:number;h:number}
  private prior?:{frozen:boolean;open:boolean;festival?:PhotoMode['festival']}
  private stalled?:number
  private warning=''
  private readonly blur=()=>this.hidden()
  constructor(private camera:PhotoMode){}
  get active(){return this.phase!=='idle'}
  get showing(){return this.phase==='watch'||this.phase==='finish'}
  private get geometry(){
    const c=this.camera,screen=c.stage.canvas
    const source={w:screen.width,h:screen.height}
    const box=recordingBox(source,c.stage.size,c.frameBox(),c.stage.quality)
    return {source,box}
  }
  private select(){
    this.phase='select'
    const c=this.camera
    let w=0,h=0
    let can=supported().length>0
    if(can)try{
      const {box}=this.geometry
      const scale=Math.max(box.w,box.h)/1600
      const plain=c.style==='plain',wide=c.style==='cinema'
      const left=plain||wide?0:Math.round(46*scale)
      const footer=plain?0:Math.round((wide?72:174)*scale)
      const top=wide?footer:left
      w=box.w+left*2;h=box.h+top+footer+(top+footer)%2
    }catch{can=false}
    this.canStart=can
    el('screen').innerHTML=setup(this.duration,can,this.warning,w,h,!!this.prior?.frozen)
    this.focus(can?'start':'back')
  }
  private focus(id:string){
    if(document.documentElement.classList.contains('keys'))document.querySelector<HTMLButtonElement>('[data-act="cam-motion-'+id+'"]')?.focus({preventScroll:true})
  }
  private stamp(phase:'timer'|'record'|'finish'){
    el('screen').innerHTML=live(this.camera.label,phase,this.duration)
    this.camera.fit()
    this.focus('back')
  }
  private begin(){
    if(!this.canStart)return
    if(!supported().length){this.select();return}
    this.camera.open=false
    this.phase='count'
    this.deadline=performance.now()+2000
    this.remaining=2
    this.stamp('timer')
    this.stalled=window.setTimeout(()=>this.fail('取景没有更新，请回到相机后重试。'),6500)
  }
  private start(){
    clearTimeout(this.stalled)
    try{
      const {box,source}=this.geometry
      this.area=box;this.source=source
      const c=this.camera
      const date=Date.now()
      const painter=motionPaper(box.w,box.h,c.style,c.look,c.label,c.caption,c.port,c.day,date)
      this.painter=painter
      painter.draw(c.stage.canvas,box.crop)
      c.frozen=false
      this.phase='record'
      this.stamp('record')
      const film=new CanvasFilm(painter.sheet,box.fps,this.duration,{
        finishing:()=>{
          if(this.film!==film||!this.active)return
          this.phase='finish';c.busy=true
          this.stamp('finish')
        },
        ready:movie=>{
          if(this.film!==film||this.phase!=='finish')return
          this.painter=undefined
          const watch=new Playback(movie,c.label,date,c.style==='plain'?'':c.caption.trim())
          this.movie=watch
          watch.check(()=>{
            if(this.movie!==watch||this.phase!=='finish')return
            this.phase='watch'
            watch.mount(c.settings.motion)
          },()=>this.fail('这台设备无法回放录制的短片。普通拍照仍可用。'))
        },
        failed:()=>this.fail()
      })
      this.film=film
      film.start()
    }catch{this.fail()}
  }
  afterDraw(dt:number){
    if(this.phase==='count'){
      const ms=this.deadline-performance.now()
      if(ms<=0){this.start();return}
      const count=Math.ceil(ms/1000)
      if(this.remaining!==count){
        this.remaining=count
        const field=el('mc-count')
        if(field)field.textContent=String(count)
      }
    }else if(this.phase==='record'&&this.film&&this.painter&&this.area){
      const c=this.camera,screen=c.stage.canvas
      if(screen.width!==this.source?.w||screen.height!==this.source.h){
        this.fail('取景尺寸已改变，本次录制已取消。请重新构图。')
        return
      }
      if(c.festivalLocked&&c.festival)c.festival.elapsed+=dt
      const t=this.film.frame(()=>this.painter!.draw(screen,this.area!.crop))
      progress(t)
    }
  }
  key(e:KeyboardEvent){
    if(!this.active)return false
    if(this.phase==='watch'&&(e.code==='Enter'||e.code==='Space')&&
      e.target instanceof HTMLButtonElement&&e.target.closest('#mc-confirm')){
      e.target.click();return true
    }
    if(e.code==='KeyP')return this.back()
    if(e.code==='Enter'||e.code==='NumpadEnter'){
      if(this.phase==='select')this.action('cam-motion-start')
      else if(this.phase==='watch')this.action('cam-motion-save')
      return true
    }
    if(e.code==='KeyV'&&this.phase==='select'){this.action('cam-motion-start');return true}
    if(e.code==='Space'&&this.phase==='watch'){this.action('cam-motion-play');return true}
    if(this.phase==='select'&&['Digit6','Digit8','Digit0'].includes(e.code)){
      this.action('cam-motion-'+(e.code==='Digit0'?10:e.code==='Digit6'?6:8))
      return true
    }
    return ['KeyV','Space','KeyG','Equal','Minus'].includes(e.code)
  }
  action(id:string){
    if(!this.active){
      if(id!=='cam-motion'||this.camera.busy||this.camera.preview)return
      const c=this.camera
      this.prior={open:c.open,frozen:c.frozen,festival:c.festivalLocked&&c.festival?{...c.festival}:undefined}
      window.addEventListener('blur',this.blur)
      this.select()
      return
    }
    if(id==='cam-motion-back'||id==='cam-exit'){this.back();return}
    if(!id.startsWith('cam-motion-'))return
    const option=id.slice(11)
    if(this.phase==='select'){
      if(option==='start')this.begin()
      for(const n of lengths)if(option===String(n)){
        this.duration=n;this.warning='';this.select();this.focus(option)
      }
    }else if(this.phase==='watch'&&this.movie?.command(option))this.close()
  }
  back(){
    if(!this.active)return false
    if(this.phase==='watch'&&!this.movie?.command('back'))return true
    this.close()
    return true
  }
  hidden(){
    if(this.phase==='count'||this.phase==='record'||this.phase==='finish'){
      this.close()
      this.camera.notice('离开画面，已取消本次录制。','info')
    }else if(this.phase==='watch')this.movie?.hidden()
  }
  private release(){
    clearTimeout(this.stalled)
    this.film?.cancel();this.film=undefined
    this.movie?.dispose();this.movie=undefined
    this.painter=undefined;this.area=undefined;this.source=undefined
    const c=this.camera
    c.busy=false
    if(this.prior){
      c.frozen=this.prior.frozen;c.open=this.prior.open
      if(this.prior.festival)c.festival={...this.prior.festival}
    }
  }
  private fail(message='这次没有录到可播放的短片。请尝试缩小窗口或降低画质，仍可正常拍照。'){
    if(!this.active)return
    this.release()
    this.warning=message
    this.select()
  }
  private close(){
    this.dispose()
    this.camera.refresh()
    if(!this.camera.open)document.querySelector<HTMLButtonElement>('[data-act="cam-motion"]')?.focus({preventScroll:true})
  }
  dispose(){
    if(!this.active)return
    this.phase='idle'
    window.removeEventListener('blur',this.blur)
    this.release()
    this.warning='';this.prior=undefined
  }
}
