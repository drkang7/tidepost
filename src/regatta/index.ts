import './regatta.css'
import './exchange.css'
import './review.css'
import type { Stage } from '../view/stage'
import type { Settings } from '../core/archive'
import { calm, type Helm, type BoatState } from '../core/navigation'
import type { Mixer } from '../audio/mix'
import { tracks } from './tracks'
import { type RecordBook, readRegattaArchive, refreshBest, saveRaceBook } from './archive'
import { Run, type RunRecord } from './race'
import { Exchange } from './exchange'
import type { VerifiedRace } from './challenge'
import { rememberPersonal } from './personal'
import { primaryPad, samePad, identify, rescanPads, type PadId } from './gamepad'
import { RegattaView } from './view'
import { RaceScene } from './scene'
import { CameraRig } from './camera'

export {readRegattaArchive,validateRegattaArchive,applyRegattaArchive,regattaKey} from './archive'
export {tracks,medal,stopwatch} from './tracks'
export {verifyTicket,exportTicket,MAX_TICKET} from './challenge'
export type {RecordBook} from './archive'

export interface RegattaHost {
  stage:Stage
  screen:HTMLElement
  settings:Settings
  livery?:number
  clearInput():void
  fx(name:Parameters<Mixer['fx']>[0]):void
  exit():void
}

type Mode='select'|'playing'|'paused'|'result'|'exchange'
export class Regatta {
  private host:RegattaHost
  private ui:RegattaView
  private world:RaceScene
  private camera=new CameraRig()
  private book:RecordBook=readRegattaArchive()
  private round:Run|null=null
  private selected=0
  private phase:Mode='select'
  private age=0
  private leaving=false
  private disposed=false
  private skipFirst=true
  private lastToot=-10
  private stillAge=0
  private stillView=''
  private desk?:Exchange
  private match:VerifiedRace|null=null
  private rivalVisible=true
  private watched:PadId|null=null
  private interrupted=false
  private readonly disconnect=(e:GamepadEvent)=>{
    if(this.canDrive()&&samePad(this.watched,e.gamepad))this.pause(true)
  }
  private receipt?:{previous:RunRecord|null;saved:boolean}
  private readonly onBlur=()=>this.hidden()
  constructor(host:RegattaHost) {
    this.host=host
    this.ui=new RegattaView(host.screen,host.settings)
    this.world=new RaceScene(host.stage)
    rescanPads()
    this.choose(0)
    window.addEventListener('blur',this.onBlur)
    window.addEventListener('gamepaddisconnected',this.disconnect)
    window.addEventListener('gamepadconnected',rescanPads)
  }
  get boat():BoatState|null { return this.canDrive()?this.round!.boat:null }
  get mode(){ return this.phase }
  get courseIndex(){return this.selected}
  private get best(){return this.book.records[this.selected]}
  private get reference(){return this.match?.record??this.best}
  private get showGhost(){return this.match?this.rivalVisible:this.book.ghost}
  canDrive(){return !this.leaving&&!this.disposed&&this.phase==='playing'}
  private modeTo(next:Mode){
    this.host.clearInput()
    this.phase=next
    this.stillAge=0
    this.watched=next==='playing'?identify(primaryPad()):null
    this.ui.root.dataset.rgMode=next
    this.skipFirst=true
  }
  private choose(index:number){
    if(!Number.isInteger(index)||!tracks[index])return
    this.match=null;this.receipt=undefined
    this.world.rival(false)
    this.modeTo('select')
    this.selected=index
    this.round=null
    this.age=0
    this.world.reset()
    this.host.stage.cut()
    this.camera.reset()
    this.ui.select(index,this.book)
  }
  private depart(){
    this.modeTo('playing')
    this.receipt=undefined
    this.age=0
    this.lastToot=-10
    this.round=new Run(tracks[this.selected])
    this.host.stage.cut()
    this.camera.reset()
    this.world.reset()
    this.world.rival(!!this.match)
    this.ui.play(this.round,this.reference,this.showGhost,!!this.match)
    this.ui.ghostToggle(this.showGhost)
    this.host.fx('tick')
  }
  private pause(lost=false){
    if(!this.canDrive())return
    this.interrupted=lost
    this.modeTo('paused')
    this.ui.pause(this.round!,this.book,!!this.match,this.showGhost,lost)
  }
  private resume(){
    if(this.phase!=='paused'||!this.round)return
    this.modeTo('playing')
    this.ui.play(this.round,this.reference,this.showGhost,!!this.match)
    this.ui.ghostToggle(this.showGhost)
  }
  private finish(){
    const r=this.round
    if(!r?.result||this.phase!=='playing')return
    this.modeTo('result')
    this.host.stage.cut()
    this.age=0
    this.book=refreshBest(this.book)
    const previous=this.best
    let saved=true
    if(!previous||r.result.time<previous.time){
      this.book.records[this.selected]=r.result
      saved=saveRaceBook(this.book)
    }
    void rememberPersonal(r)
    this.receipt={previous,saved}
    this.host.fx('postmark')
    this.ui.finish(this.selected,r,previous,saved,this.match?.record)
  }
  private exchange(){
    if(this.phase!=='select'&&this.phase!=='result')return
    const returnToResult=this.phase==='result'
    this.modeTo('exchange')
    this.host.fx('paper')
    this.desk=new Exchange({
      root:this.ui.root,index:this.selected,book:this.book,previous:this.match,
      latest:returnToResult&&this.round?.result?{label:'本次',record:this.round.result,notes:this.round.notes}:undefined,
      benchmark:this.receipt?.previous,
      start:opponent=>{
        if(this.phase!=='exchange'||this.disposed)return
        this.desk?.dispose();this.desk=undefined
        this.selected=opponent.index
        this.match=opponent;this.rivalVisible=true
        this.depart()
      },
      back:()=>{
        if(this.phase!=='exchange'||this.disposed)return
        this.desk?.dispose();this.desk=undefined
        if(returnToResult&&this.receipt&&this.round?.result){
          this.modeTo('result')
          const {previous,saved}=this.receipt
          this.ui.finish(this.selected,this.round,previous,saved,this.match?.record)
        }else this.choose(this.selected)
      },
      sound:ok=>this.host.fx(ok?'paper':'fail')
    })
  }
  private toggle(){
    if(this.match)this.rivalVisible=!this.rivalVisible
    else{
      this.book.ghost=!this.book.ghost
      saveRaceBook(this.book)
      this.book=refreshBest(this.book)
    }
    if(this.phase==='select')this.ui.select(this.selected,this.book)
    else if(this.phase==='paused')this.ui.pause(this.round!,this.book,!!this.match,this.showGhost,this.interrupted)
    else if(this.phase==='playing'){
      this.ui.ghostToggle(this.showGhost)
      const label=this.match?'对手船影':'最佳船影'
      this.ui.note(!this.showGhost?'已隐藏'+label:this.reference?'已显示'+label:'首次送达后可与自己的船影同航')
    }
  }
  private exit(){
    if(this.disposed||this.leaving)return
    this.leaving=true
    this.host.clearInput()
    this.host.exit()
  }
  hidden(){
    this.desk?.sleep()
    if(this.canDrive())this.pause()
  }
  private horn(){
    const r=this.round
    if(!this.canDrive()||!r)return
    const signalled=r.horn()
    if(signalled||this.age-this.lastToot>.54) {
      this.host.stage.signal('horn')
      this.host.fx('horn')
      this.lastToot=this.age
    }
    if(!signalled&&r.lights===0&&!r.lastHorn) {
      this.ui.note(r.course.finish.kind==='horn'?'最后一道门亮起时再鸣笛':'本班需在终点刹停交件')
    }
    this.events()
  }
  private events(){
    const r=this.round
    if(!r)return
    for(const e of r.events) {
      switch(e.kind) {
        case 'gate':{
          this.world.passed(r.course.gates[e.index])
          this.host.fx(e.centre?'gate':'glint')
          const d=e.gain>.05?' · 冲刺 +'+e.gain.toFixed(2)+' 秒':' · 冲刺已满'
          const what=e.centre?e.chain>1?'连续正中 × '+e.chain:'正中穿门':'顺利穿门'
          if(!r.waitingSignal)this.ui.note(what+d,1.05)
          break
        }
        case 'go':this.host.fx('glint');break
        case 'tick':this.host.fx('tick');break
        case 'miss':this.host.fx('fail');this.ui.note('漏过浮标门 · 调头重过或回位',1.8);break
        case 'bump':this.host.fx('splash');this.ui.note('碰岸了，倒车转向或回位',1.6);break
        case 'recover':
          this.host.fx('paper')
          this.host.clearInput()
          this.host.stage.cut()
          this.camera.reset()
          this.world.reset()
          this.ui.note('已回位 · 计时继续')
          break
        case 'signal':if(!r.result)this.ui.note('鸣笛已收到，穿过方格旗！');break
        case 'brake':this.host.fx('tick');break
        case 'finish':this.finish();break
      }
    }
    r.events.length=0
  }
  action(id:string):boolean {
    if(this.disposed||this.leaving)return false
    const key=id.startsWith('regatta:')?id.slice(8):id
    if(this.phase==='exchange')return this.desk?.action(key)??true
    if(key==='menu'||key==='escape') {
      if(this.phase==='playing')this.pause()
      else if(this.phase==='paused')this.resume()
      else if(this.phase==='result')this.choose(this.selected)
      else this.exit()
      return true
    }
    if(key==='interact'||key==='horn') {
      if(this.phase==='playing'&&this.round){
        if(key==='interact'&&this.round.recoverable){
          this.round.recover();this.events()
        }else this.horn()
      }
      return true
    }
    if(key==='auto'&&this.phase==='playing'){
      this.toggle()
      return true
    }
    if(!id.startsWith('regatta:'))return false
    switch(key){
      case 'invite':this.exchange();break
      case 'exit':if(this.phase==='select'||this.phase==='paused')this.exit();break
      case 'start':if(this.phase==='select')this.depart();break
      case 'again':if(this.phase==='paused'||this.phase==='result')this.depart();break
      case 'next':if(this.phase==='result'){this.match=null;this.selected=(this.selected+1)%tracks.length;this.depart()}break
      case 'pause':this.pause();break
      case 'resume':this.resume();break
      case 'select':if(this.phase!=='playing')this.choose(this.selected);break
      case 'recover':if(this.canDrive()&&this.round?.recover()){this.events()}break
      case 'ghost':if(this.phase!=='result')this.toggle();break
      default:
        if(this.phase==='select'&&/^pick:[0-3]$/.test(key)){
          this.host.fx('paper')
          this.choose(Number(key.slice(5)))
        }
    }
    return true
  }
  key(event:KeyboardEvent):boolean {
    if(this.leaving||this.disposed||event.altKey||event.metaKey||event.ctrlKey)return false
    const k=event.code
    if(event.repeat)return ['Escape','Enter','Space','KeyE','KeyG'].includes(k)
    if(k==='Escape')return this.action('escape')
    if(this.phase==='exchange'){
      if(this.desk?.key(event))return true
      if(k!=='Enter'&&k!=='NumpadEnter'&&k!=='Space')return false
      const button=document.activeElement
      if(button instanceof HTMLButtonElement&&this.ui.root.contains(button))button.click()
      else this.action('enter')
      return true
    }
    if(k==='KeyI'&&(this.phase==='select'||this.phase==='result'))return this.action('regatta:invite')
    if(k==='KeyG'&&this.phase!=='result')return this.action('regatta:ghost')
    if(this.phase==='playing'){
      if(k==='Space'||k==='KeyH')return this.action('horn')
      if(k==='KeyE'||k==='Enter')return this.action('interact')
      if(k==='KeyP')return this.action('regatta:pause')
    } else {
      if(this.phase==='select'){
        const n=['ArrowRight','ArrowDown','KeyD','KeyS'].includes(k)?1:
          ['ArrowLeft','ArrowUp','KeyA','KeyW'].includes(k)?-1:0
        if(n)return this.action('regatta:pick:'+((this.selected+n+tracks.length)%tracks.length))
      }
      if(k==='Space'||k==='Enter')return this.action('regatta:'+(this.phase==='select'?'start':this.phase==='paused'?'resume':'again'))
    }
    return false
  }
  draw(dt:number,helm:Helm=calm()){
    if(this.disposed||this.leaving)return
    if(this.skipFirst){dt=0;this.skipFirst=false}
    if(!Number.isFinite(dt)||dt<0)dt=0
    if(this.canDrive()){
      const pad=primaryPad()
      if(this.watched&&!samePad(this.watched,pad))this.pause(true)
      else if(!this.watched)this.watched=identify(pad)
    }
    if(this.canDrive()&&dt>.48&&this.round?.lights)dt=0
    if(this.canDrive()&&(dt>.48||document.hidden))this.pause()
    const paused=this.phase==='paused'||this.phase==='exchange'
    this.desk?.update(dt)
    // Retain the composited frame under a stationary sheet. Controls still
    // poll at the full refresh rate, including while a file is being checked.
    if(paused){
      const stage=this.host.stage,{w,h,dpr}=stage.size
      const view=w+'x'+h+'/'+dpr+'/'+stage.quality
      this.stillAge-=dt
      if(this.stillAge>0&&this.stillView===view)return
      this.stillView=view
      this.stillAge=.38
    }
    const visual=paused?0:Math.min(dt,.05)
    this.age+=visual
    const {stage,settings}=this.host
    const t=tracks[this.selected],r=this.round
    if(this.canDrive()&&r){
      r.advance(dt,helm)
      this.events()
    }
    const shot=this.camera.vista(t,r,this.age,stage.aspect,settings,visual,stage.size.h)
    const previous=this.phase==='playing'&&this.showGhost?this.reference:null
    const ghost=this.world.update(t,r,previous,paused?0:Math.min(dt,.48),this.age,stage.sea.light.night,settings.motion)
    stage.draw(visual,{
      game:null,settings,freeze:paused,
      shot:{...shot,all:true,showItems:false,livery:this.host.livery??0}
    })
    if(this.canDrive()&&r)this.ui.update(Math.min(dt,.48),r,this.reference,stage,ghost)
  }
  dispose() {
    if(this.disposed)return
    this.disposed=true
    window.removeEventListener('blur',this.onBlur)
    window.removeEventListener('gamepaddisconnected',this.disconnect)
    window.removeEventListener('gamepadconnected',rescanPads)
    this.watched=null
    this.desk?.dispose();this.desk=undefined;this.match=null
    this.host.clearInput()
    this.ui.dispose()
    this.world.dispose()
    this.host.stage.cut()
    this.round=null
  }
}
