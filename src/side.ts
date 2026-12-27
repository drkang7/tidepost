import {type Stage} from './view/stage'
import {Mailroom} from './mail'
import {Display} from './gallery/display'
import {completed} from './core/archive'
import type {Letter} from './mail/letter'
import {type Settings,type Save,Archive} from './core/archive'
import {type Mixer} from './audio/mix'
import {type Controls} from './core/input'
import {type Helm} from './core/navigation'
import {home} from './content/world'
import {type Voyage} from './core/voyage'
import {clamp,smooth} from './core/math'
import {icon} from './ui/icons'
import {el,tool} from './ui/dom'
import {holdBoat} from './view/lens'
import {festivalPose} from './view/ceremony'
import {FESTIVAL_BURSTS,FESTIVAL_DURATION} from './festival'
import {Regatta} from './regatta'
import {createOffice,type Office,type OfficeAction} from './office'
import {celebration} from './ui/extra'

export type Activity='regatta'|'office'|'ceremony'|'mail'|'display'
export interface ExcursionHost{
  settings:Settings
  game:Voyage|null
  stage:Stage
  controls:Controls
  screen:HTMLElement
  mixer:Mixer
  archive:Archive
  blocked:boolean
  action(id:string):void
  homeward():void
  closeDisplay():void
  clearNotices():void
  runOfficeAction(id:OfficeAction,index?:number):void
  warn(text:string,id?:string,time?:number):void
  excursion(mode:Activity):void
}
export class Excursion{
  private office?:Office
  mail?:Mailroom
  display?:Display
  race?:Regatta
  private time=0
  private stopped=false
  private destroyed=false
  private steady=0
  private lastVisible=0
  constructor(private h:ExcursionHost,public type:Activity,letter:Letter|null=null,returnToOffice=false){
    const {screen,stage,mixer,controls,settings}=h
    screen.hidden=false
    screen.replaceChildren()
    screen.dataset.mode=type
    stage.cut()
    if(type==='display'){
      const save=this.save()
      if(!save||!completed(save))throw Error('No miniature collected')
      this.display=new Display(h,completed(save))
    }else if(type==='mail'){
      this.mail=new Mailroom(h,letter,()=>returnToOffice?h.excursion('office'):h.homeward())
    }else if(type==='regatta'){
      this.race=new Regatta({
        stage,settings,screen,livery:this.save()?.livery??0,
        clearInput:()=>controls.clear(),fx:name=>mixer.fx(name),exit:()=>h.homeward()
      })
    }else if(type==='office'){
      this.office=createOffice(stage.renderer,screen,{settings:{...settings,quality:stage.quality},save:this.save(),
        onAction:(id,i)=>h.runOfficeAction(id,i),
        onTool:id=>mixer.fx(id==='lamp'?'click':'tick'),onWrite:()=>h.excursion('mail')
      })
      const dock=document.createElement('div')
      dock.className='office-access'
      dock.innerHTML=tool('full','全屏','full','light','F')+tool('prefs','设置','settings','light')
      screen.appendChild(dock)
    }else{
      screen.innerHTML=celebration()
      mixer.tune(mixer.fm)
      mixer.update(null,0,'festival')
    }
  }
  private save(){return this.h.game?.data??this.h.archive.current()}
  get active(){return !this.destroyed}
  canDrive(){return this.race?.canDrive()??this.mail?.driving??false}
  hide(){
    this.race?.hidden()
    if(this.type==='ceremony'&&!this.stopped)this.toggle()
  }
  focus(show:boolean){
    if(!this.office)return
    if(show)this.office.setState(this.save(),{...this.h.settings,quality:this.h.stage.quality})
    this.office.setActive(show)
  }
  private toggle(){
    this.stopped=!this.stopped
    const btn=this.h.screen.querySelector<HTMLButtonElement>('[data-act="showPause"]')
    if(this.stopped)this.h.mixer.sleep()
    else this.h.mixer.wake()
    if(btn){
      btn.innerHTML=icon(this.stopped?'play':'pause',20)
      btn.setAttribute('aria-label',this.stopped?'继续':'暂停')
      btn.dataset.tip=(this.stopped?'继续':'暂停')+' · 空格'
    }
  }
  draw(dt:number,raw:number,input:Helm){
    const h=this.h
    if(this.destroyed)return
    if(this.display){this.display.draw(dt);return}
    if(this.mail){this.mail.draw(dt,raw,input);return}
    this.steady+=raw
    if(this.race){
      this.race.draw(raw,input)
      h.mixer.update(null,dt,'regatta',this.race.boat)
      return
    }
    if(this.office){
      if(!h.blocked||this.steady-this.lastVisible>.4){
        this.office.draw(h.blocked?0:dt)
        this.lastVisible=this.steady
      }
      h.mixer.update(null,dt,'office')
      return
    }
    if(this.stopped||h.blocked)return
    const prev=this.time
    this.time+=Math.min(raw,.25)
    const t=this.time
    if(t>=FESTIVAL_DURATION){h.homeward();return}
    const port=home
    const pose=festivalPose(t,h.stage.aspect)
    const boat=holdBoat(port.dock,port.yaw)
    h.stage.draw(dt,{game:null,settings:h.settings,shot:{
      all:true,pose,boat,day:.881+t*.00032,storm:0,magic:.35,lamps:7,
      livery:h.game?.data.livery??0
    },festival:{mode:'ceremony',elapsed:t}})
    h.mixer.update(null,dt,'festival')
    for(const flash of FESTIVAL_BURSTS)if(prev<flash.second&&t>=flash.second)h.mixer.fireworks(flash.radius)
    if(prev<.57&&t>=.57)h.mixer.fx('paper')
    if(prev<12.2&&t>=12.2)h.mixer.fx('glint')
    el('festival-time').style.width=t/FESTIVAL_DURATION*100+'%'
  }
  action(id:string){
    if(this.display){if(id==='escape')this.h.closeDisplay();return true}
    if(this.mail)return this.mail.action(id)
    if(this.race)return this.race.action(id)
    if(this.office){
      if(id==='escape'){this.h.homeward();return true}
      return false
    }
    if(id==='showExit'||id==='escape'){this.h.homeward();return true}
    if(id==='showPause'){this.toggle();return true}
    return false
  }
  key(e:KeyboardEvent){
    if(this.display)return this.display.key(e)
    if(this.mail)return this.mail.key(e)
    if(this.race)return this.race.key(e)
    if(e.code==='Escape')return this.action('escape')
    if(this.office)return false
    if(e.code==='Space')return this.action('showPause')
    if(e.code==='Enter')return this.action('showExit')
    return false
  }
  dispose(){
    if(this.destroyed)return
    this.destroyed=true
    this.office?.dispose();this.race?.dispose();this.mail?.dispose();this.display?.dispose()
    if(this.stopped)this.h.mixer.wake()
    this.h.controls.clear()
    this.h.stage.cut()
  }
}
