import * as THREE from 'three'
import {Excursion,type Activity} from './side'
import {incoming,type Letter} from './mail/letter'
import type {OfficeAction} from './office'
import {readRegattaArchive,applyRegattaArchive,regattaArchiveIssue} from './regatta/archive'
import {maxBackup} from './core/archive'
import {radio,radioTick,almanac,freeSkies,freeTimes,playlist} from './ui/extra'
import {Album,type Frame,filename} from './gallery/album'
import {PhotoMode,albumPage} from './gallery/camera'
import {TravelFolio} from './gallery/folio'
import {certificate,canvas} from './gallery/press'
import {type Settings,type Save,type Capsule,Archive,completed,defaultSettings,newSave,parseBackup,encodeBackup} from './core/archive'
import {type Point,clamp,local,distance,meters,mix,smooth} from './core/math'
import {Controls,touchMode,editing,type CommandHost} from './core/input'
import {type Mark, Voyage,destination,type SailEvent} from './core/voyage'
import {type Phase} from './core/voyage'
import {echoTiming} from './sea/echo'
import {calm,hornTarget,type BoatState} from './core/navigation'
import {home,ports,liveries,relics} from './content/world'
import {reefs,wonders} from './content/shoals'
import {type Quality} from './contracts'
import {Stage,type RenderState} from './view/stage'
import {type Pose, type Vista,aimAt,from,holdBoat,blendPose,cover,landing} from './view/lens'
import {Mixer} from './audio/mix'
import {Mechanism} from './puzzles/logic'
import {panel,drawPanel} from './puzzles/panel'
import {tactile} from './puzzles/gesture'
import {tag,el,button,numeral,clear,downloadBlob,delay,showLoading,esc,crash,dateText} from './ui/dom'
import {icon} from './ui/icons'
import {prologue,title} from './ui/cover'
import {HUD,hud} from './ui/hud'
import {Chart} from './ui/chart'
import {journal,tabs,type JournalTab} from './ui/journal'
import {pause,preferences,manual,confirmDialog,credits,files,future,licenses,saveNotice} from './ui/panels'
import {arrival,cinematic,stampDesk,letterView,receipt,epilogue} from './ui/letters'

export type Layer='station'|'pause'|'prefs'|'manual'|'credits'|'license'|'files'|'journal'|'capsule'|'reread'|'chart'|'album'|'radio'|'almanac'
type Loaded=NonNullable<ReturnType<typeof parseBackup>>
const autoTier=():Quality=>matchMedia('(pointer:coarse)').matches||Math.min(innerWidth,innerHeight)<510?'medium':'high'
const localDefaults=():Settings=>({...defaultSettings,quality:autoTier(),motion:!matchMedia('(prefers-reduced-motion: reduce)').matches})
export class App implements CommandHost {
  readonly letter=incoming()
  archive=new Archive()
  settings=this.archive.loadSettings(localDefaults())
  stage:Stage
  controls:Controls
  mixer=new Mixer(this.settings)
  screen=el('screen')
  modal=el('modal')
  confirm=el('confirm')
  toast=el('toast')
  game:Voyage|null=null
  intro=false
  introTime=0
  layers:Layer[]=[]
  manualTab='keys'
  journalTab:JournalTab='letters'
  journalScroll=0
  letterIndex=0
  chart?:Chart
  album=new Album()
  photos:Frame[]=[]
  folio?:TravelFolio
  picture=-1
  photo?:PhotoMode
  side?:Excursion
  private returnDisplay?:{office:boolean;layers:Layer[];scroll:number}
  lights=false
  lightsTime=0
  private get parade(){
    return this.lights?{mode:'festival' as const,elapsed:this.lightsTime}:undefined
  }
  showAlbumSeq=0
  puzzle?:Mechanism
  view?:HUD
  noticeTime=0
  noticeAfter:Array<[string,string,number]>=[]
  busy=false
  private time=0
  private then=0
  private saveProblem=''
  private generation=0
  private previousTitleFocus:HTMLElement|null=null
  private savedForImport?:Loaded
  private justShown=.45
  private inputDebounce=0
  private active=true
  private updateId=0
  private lastSettings=0
  private showHud=true
  private missing=false
  private resumeSound=false
  private nowRender=0
  private powerSaver=false
  get layer(){return this.layers.at(-1)}
  get confirming(){return !this.confirm.hidden}
  get blocked(){return !!this.layer||this.confirming}
  get prefs(){return this.settings}
  constructor(){
    this.stage=new Stage(el<HTMLCanvasElement>('sea'),this.settings,true)
    this.controls=new Controls(this)
    this.applyPrefs()
    this.setupEvents()
  }
  private setupEvents(){
    window.addEventListener('resize',()=>{this.stage.fit();this.justShown=1;this.reflow();this.photo?.fit()})
    window.addEventListener('pageshow',()=>{this.then=performance.now();this.justShown=1})
    document.addEventListener('visibilitychange',()=>{
      if(!document.hidden){this.then=performance.now();this.justShown=1}
    })
    this.stage.canvas.addEventListener('webglcontextlost',e=>{
      e.preventDefault()
      this.persist()
      this.missing=true
      this.controls.clear()
      this.resumeSound=this.mixer.context?.state==='running'
      this.photo?.hidden()
      this.mixer.sleep()
      this.warn(this.game&&this.archive.routeIssue?'正在恢复画面。请在恢复后导出临时航程。':'图形设备正在恢复，请稍候。','info',8)
    })
    this.stage.canvas.addEventListener('webglcontextrestored',()=>{
      this.missing=false
      this.stage.pacer.pause(1)
      this.controls.clear()
      if(this.resumeSound&&!document.hidden)this.mixer.wake()
      this.resumeSound=false
      this.stage.cut()
      this.stage.fit()
      this.then=performance.now()
      this.clearNotices()
      this.warn('画面已恢复','check')
    })
    document.addEventListener('input',e=>{
      const n=e.target
      if(!(n instanceof HTMLInputElement))return
      const k=n.dataset.range as 'volume'|'effects'|'music'|'sensitivity'
      if(!k||!['volume','effects','music','sensitivity'].includes(k))return
      this.settings[k]=Number(n.value)
      const out=el('range-'+k)
      if(out)out.textContent=Math.round(this.settings[k]*100)+'%'
      this.mixer.set(this.settings)
      this.archive.setSettings(this.settings)
    })
    document.addEventListener('change',e=>{
      const el=e.target
      if(el instanceof HTMLInputElement&&el.id==='import-file'&&el.files?.[0])void this.loadImport(el.files[0])
    })
    document.addEventListener('keydown',e=>{
      if(e.key!=='Tab')return
      const hold=this.confirming?this.confirm:this.layer?this.modal:this.screen
      const nodes=Array.from(hold.querySelectorAll<HTMLElement>('button:not([disabled]),input:not([disabled]),textarea,[tabindex="0"]')).filter(n=>n.getClientRects().length&&!n.closest('[inert]'))
      if(nodes.length===0)return
      const i=nodes.indexOf(document.activeElement as HTMLElement)
      if(i===-1||i===0&&e.shiftKey||i===nodes.length-1&&!e.shiftKey){
        e.preventDefault();nodes[e.shiftKey?nodes.length-1:0].focus({preventScroll:true})
      }
    })
    this.modal.addEventListener('click',e=>{
      if(e.target===this.modal&&!this.confirming)this.back()
    })
  }
  async start(){
    showLoading(.62,'点亮灯塔')
    this.renderScene(.02)
    if(this.letter)this.excursion('mail',this.letter)
    else this.render()
    const fonts=['400 74px TideBrush','700 24px TideSerif','500 24px TideRoman']
    await Promise.allSettled(fonts.map(f=>document.fonts.load(f,'潮汐邮局寄往十二年后TIDEPOST')))
    await Promise.race([document.fonts.ready,delay(1600)])
    showLoading(.95,'清点信件')
    this.then=performance.now()
    this.updateId=requestAnimationFrame(this.tick)
    requestAnimationFrame(()=>{
      showLoading(1,'准备启航')
      el('loading').classList.add('leave')
      document.body.dataset.ready='true'
      setTimeout(()=>el('loading')?.remove(),859)
    })
    await this.stage.populate()
    document.body.dataset.world='ready'
  }
  private tick=(now:number)=>{
    if(!this.active)return
    try{
      const elapsed=clamp((now-this.then)/1000,0,.5)
      this.then=now
      if(!document.hidden&&!this.missing){
        this.step(Math.min(elapsed,.05),elapsed)
        this.adjust(elapsed)
      }
    }catch(error){
      this.persist();this.active=false;crash(error);return
    }
    this.updateId=requestAnimationFrame(this.tick)
  }
  step(dt:number,raw=dt){
    this.time+=dt
    this.justShown-=dt
    this.inputDebounce-=dt
    const input=this.controls.poll(dt)
    if(this.layer==='radio')radioTick(this.mixer,this.settings.muted)
    if(this.side){
      this.notifyTick(dt)
      this.side.draw(dt,raw,input)
      return
    }
    if(this.lights&&!this.blocked&&!this.photo?.frozen&&!this.photo?.preview&&!this.photo?.busy)this.lightsTime+=dt
    if(this.photo){
      const x=this.photo
      this.notifyTick(dt)
      if(!this.blocked&&!x.preview&&!x.busy){
        if(this.lights&&!x.festivalLocked)x.festival=this.parade
        this.stage.draw(dt,{game:x.v,settings:this.settings,shot:x.shot(),freeze:x.frozen,festival:x.festival})
        x.afterDraw(dt)
      }
      this.mixer.update(this.game,dt)
      return
    }
    const v=this.game
    if(!this.blocked){
      if(v){
        if(!this.busy)v.update(dt,input)
      }else if(this.intro)this.introTime+=dt
    }
    this.notifyTick(dt)
    if(!this.blocked||this.nowRender<=this.time){
      this.renderScene(this.blocked?0:dt)
      if(this.view&&v?.phase==='sail'&&this.showHud)this.view.update(this.stage,v,this.settings)
      this.nowRender=this.time+(this.blocked?.44:0)
    }
    this.mixer.update(v,dt)
  }
  private adjust(elapsed:number){
    if(!this.settings.autoQuality||!this.stage.ready)return
    const pace=this.stage.pacer
    if(this.blocked||this.busy||this.justShown>0||this.photo||document.hidden||
      this.side?.type==='display'||(this.side?.type==='mail'&&!this.side.mail?.driving)){
      pace.pause(.22)
      return
    }
    const step=pace.sample(elapsed,this.stage.nativePixels)
    if(step)this.stage.setBudget(step)
  }
  private introShot():NonNullable<RenderState['shot']>{
    const p=home
    const t=this.settings.motion?smooth(this.introTime/10):1
    const front=local(p,p.yaw,1,p.radius+7.4)
    const to=local(p,p.yaw,0,p.radius+3.53)
    const first=aimAt(p,6.3,-.22,58,9.75,49)
    const close={eye:from(local(front,0,1.87,.23),3.36),aim:from(to,2.47),fov:44}
    const pose=t<.47?first:close
    return {boat:holdBoat(local(p,p.yaw,-1.56,p.radius+10.78),0),pose,day:.635,storm:0,magic:0,hideBoat:t>=.47,lamps:0}
  }
  renderScene(dt:number){
    this.stage.draw(dt,{game:this.game,settings:this.settings,shot:this.intro?this.introShot():undefined,freeze:this.blocked,festival:this.parade})
  }
  canDrive(){if(this.side)return !this.blocked&&this.side.canDrive()
    return !this.photo&&!this.blocked&&!this.busy&&this.game?.phase==='sail'}
  specialPad(pad:Gamepad,pressed:(i:number)=>boolean,dt:number){
    return !this.blocked&&!!this.side?.display?.pad(pad,pressed,dt)
  }
  hidden(){
    this.photo?.hidden()
    this.controls.clear()
    this.persist()
    this.mixer.sleep()
    if(this.side){this.side.hide();return}
    if(!this.photo&&!this.blocked&&!this.busy&&this.game?.phase==='sail')this.open('pause')
  }
  wake(){this.mixer.wake()}
  orbit(dx:number,dy:number){if(this.side&&!this.side.mail?.driving)return
    if(this.photo&&!this.blocked){this.photo.orbit(dx,dy);return}if(this.canDrive())this.stage.lens.orbit(dx,dy,this.settings)}
  zoom(dy:number){
    if(this.side){
      if(this.side.mail?.driving)this.stage.lens.wheel(dy)
      return
    }
    if(this.photo&&!this.blocked){this.photo.zoom(dy);return}
    if(!this.canDrive())return
    this.stage.lens.wheel(dy)
    this.settings.zoom=this.stage.lens.userZoom
    this.archive.setSettings(this.settings)
  }
  clickSea(x:number,y:number){
    if(this.side||!this.canDrive())return
    const b=this.game!.boat,p=local(b,b.yaw,.67,2.39)
    const q=this.stage.project(p,this.stage.environment.boat.y+2.34)
    const box=this.stage.canvas.getBoundingClientRect()
    if(!q.behind&&Math.hypot(x-box.left-q.x*box.width,y-box.top-q.y*box.height)<Math.max(28,box.height*.066))this.game?.pet()
  }
  private notifyTick(dt:number){
    this.noticeTime-=dt
    if(this.noticeTime<.24&&this.noticeTime>0)this.toast.firstElementChild?.classList.add('off')
    if(this.noticeTime>0)return
    if(this.toast.firstChild)this.toast.replaceChildren()
    if(this.noticeAfter.length){
      const msg=this.noticeAfter.shift()!
      this.warn(...msg)
    }
  }
  warn(text:string,id='info',time=2.6,queue=false){
    if(queue&&this.noticeTime>0){this.noticeAfter.push([text,id,time]);return}
    this.toast.innerHTML=`<div class="notice">${icon(id,20)}<span>${esc(text)}</span></div>`
    this.noticeTime=time
  }
  clearNotices(){this.noticeAfter.length=0;this.noticeTime=0;this.toast.replaceChildren()}
  private saveResult(ok:boolean){
    const reason=ok?'':saveNotice(this.archive)
    if(reason&&reason!==this.saveProblem)this.warn(reason,'info',7)
    this.saveProblem=reason
    return ok
  }
  persist(){
    return !this.game||this.saveResult(this.archive.store(this.game.sync()))
  }
  private switchRoute(save:Save){
    // The archive swaps both slots in one write. Keep the live voyage on failure.
    if(this.game)this.persist()
    if(!this.archive.replaceRoute(save)){
      if(this.intro)this.setGame(null)
      else if(this.layer==='files')this.drawLayer(true)
      this.warn(saveNotice(this.archive,true),'info',7)
      return false
    }
    this.saveProblem=''
    this.setGame(save)
    return true
  }
  private reflow(){
    if(!this.side&&!this.photo&&this.game?.phase==='sail'&&!!this.screen.querySelector('.hud.touch')!==touchMode(this.settings))this.render()
  }
  private applyPrefs(){
    document.documentElement.classList.toggle('no-motion',!this.settings.motion)
    this.stage.lens.userZoom=this.settings.zoom
    this.mixer.set(this.settings)
  }
  private settingsChanged(repaint=true){
    this.archive.setSettings(this.settings)
    this.applyPrefs()
    if(!this.side&&!this.photo&&(!this.game||this.game.phase==='sail'))this.render()
    if(repaint&&this.layer==='prefs')this.drawLayer(true)
  }
  private changeQuality(q:Quality|'auto'){
    const auto=q==='auto'
    this.settings.autoQuality=auto
    this.settings.quality=q==='auto'?autoTier():q
    if(auto)this.stage.setBudget(this.stage.pacer.reset())
    else this.stage.applyQuality(this.settings.quality)
    this.settingsChanged()
  }
  private setGame(save:Save|null){
    this.side?.dispose();this.side=undefined;this.lights=false;this.lightsTime=0
    this.photo?.dispose();this.photo=undefined
    this.generation++
    this.busy=false
    this.intro=false
    this.puzzle=undefined
    this.game=save?new Voyage(save):null
    if(this.game)this.game.emit=e=>this.event(e)
    this.closeAll();this.clearNotices();this.controls.clear()
    this.stage.cut()
    this.stage.lens.mode=0
    this.showHud=true
    this.stage.lens.center(this.game?.boat??holdBoat({x:0,z:0},0))
    this.render()
    this.renderScene(.001)
    this.persist()
  }
  private newGame(){
    this.setGame(null)
    this.intro=true;this.introTime=0
    this.stage.cut();this.render()
  }
  private begin(){
    if(!this.intro)return
    if(!this.switchRoute(newSave()))return
    if(this.settings.guidance&&!this.archive.routeIssue)this.warn(touchMode(this.settings)?'推摇杆启航，或轻点下方的自动领航。':'按 W 启航，或按 R 让邮船自动领航。','helm',5.25)
    this.mixer.fx('dock')
  }
  private event(e:SailEvent){
    const v=this.game!
    switch(e.type){
      case 'phase':
        this.busy=false;this.controls.clear();this.clearNotices();this.showHud=true
        this.persist();this.render()
        if(e.phase==='letter'||e.phase==='receipt')this.mixer.fx('paper')
        if(e.phase==='kindle'&&v.docked)this.stage.kindle(v.docked,this.puzzle?.board)
        break
      case 'checkpoint':this.persist();break
      case 'nav':this.warn((e.automatic?'自动领航 · ':'航标已设在 ')+e.to.name,'compass',2.3);break
      case 'autoOff':this.warn('已接管舵轮','helm',1.41);break
      case 'bump':this.mixer.fx('boom');this.warn('浅滩 · 可原地转舵，或倒车退出','anchor',2.54);break
      case 'edge':this.warn('前方是外海，请调转船头。','wind',2.9);break
      case 'find':
        this.mixer.fx('glint');this.stage.find(e.index)
        this.warn(`拾到${relics[e.index].name}　${v.data.relics.length} / ${relics.length}`,relics[e.index].kind,2.77);break
      case 'livery':this.warn('新涂装 · '+liveries[e.index].name+'，可在邮差手记里换上。','palette',3.67,true);break
      case 'wonder':this.warn('奇遇 · '+wonders[e.index].name,wonders[e.index].icon,3);this.mixer.fx('glint');break
      case 'reef':this.warn('收到回音 · '+reefs[e.index].reward,reefs[e.index].icon,3.3);break
      case 'photo':this.warn('手记新增 · '+wonders[e.index].name,'camera',2.75,true);break
      case 'discover':if(ports[e.index]===v.target)this.mixer.fx('glint');break
      case 'horn':{
        const reply=this.settings.guidance?hornTarget(v.boat,v.data.relics):undefined
        this.stage.signal('horn',reply,v.boat);this.mixer.fx('horn')
        if(reply){
          const d=distance(v.boat,reply),timing=echoTiming(d)
          const right=this.stage.camera.matrixWorld.elements
          const pan=((reply.x-v.boat.x)*right[0]+(reply.z-v.boat.z)*right[2])/d
          this.mixer.echo(pan,timing.delay,timing.arrival)
        }
        break
      }
      case 'stamp':this.stage.signal('stamp');break
      case 'pet':
        this.stage.signal('pet');this.mixer.fx('pet')
        if(Math.abs(v.boat.speed)>.9)this.warn('邮票朝你眨了眨眼。停船时可以凑近看看。','cat')
        this.persist();break
      case 'end':this.excursion('ceremony');break
      case 'whale':this.stage.breach();this.mixer.fx('whale');break
      case 'bell':this.mixer.fx('gate');break
      case 'arrive':if(v.phase==='sail'){this.mixer.bell(1,.7);this.clearNotices()}else this.mixer.fx('dock');break
      case 'leaving':this.mixer.fx('splash');break
      case 'alert':this.warn(e.text);break
    }
  }
  render(){
    const v=this.game,screen=this.screen
    this.view=undefined
    this.screen.hidden=v?.phase==='sail'&&!this.showHud
    this.screen.dataset.mode=this.intro?'intro':v?.phase??'title'
    if(!v){screen.innerHTML=this.intro?prologue():title(this.archive.current(),this.settings,!!this.letter);return}
    switch(v.phase){
      case 'sail':screen.innerHTML=hud(v,this.settings);this.view=new HUD();this.view.update(this.stage,v,this.settings);break
      case 'berth':screen.innerHTML=arrival(v);break
      case 'puzzle':
        if(!this.puzzle||this.puzzle.id!==v.docked?.id)this.puzzle=new Mechanism(v.docked!.id)
        screen.innerHTML=panel(this.puzzle)
        drawPanel(this.puzzle)
        tactile(el('instrument'),this.puzzle,id=>this.action(id))
        break
      case 'kindle':case 'whale':screen.innerHTML=cinematic(v);break
      case 'stamp':screen.innerHTML=stampDesk(v);break
      case 'letter':screen.innerHTML=letterView(v.data.leg);break
      case 'receipt':screen.innerHTML=receipt(v);break
      case 'ending':screen.innerHTML=epilogue(v.data);break
    }
  }
  private open(layer:Layer,replace=false){
    if(this.confirming||this.busy)return
    if(!this.layer)this.previousTitleFocus=document.activeElement as HTMLElement
    if(replace)this.layers.pop()
    if(this.layer!==layer)this.layers.push(layer)
    this.controls.clear()
    this.side?.focus(false)
    this.screen.inert=true
    this.mixer.soften(layer!=='radio')
    this.clearNotices()
    this.drawLayer()
  }
  private drawLayer(keepScroll=false){
    const layer=this.layer
    if(!layer){this.closeAll();return}
    if(layer==='album'&&this.folio){
      this.modal.replaceChildren(this.folio.root)
      this.modal.hidden=false;this.modal.dataset.layer=layer
      return
    }
    const v=this.game,s=this.settings
    const scroll=this.modal.querySelector('.sheet-scroll')?.scrollTop??0
    let html=''
    switch(layer){
      case 'station':html=window.tidepostStation?.menu()??'';break
      case 'radio':html=radio(this.mixer);break
      case 'almanac':html=v?almanac(v,this.lights):'';break
      case 'prefs':html=preferences(s,this.stage.quality,this.stage.adapter,this.stage.canvas.width,this.stage.canvas.height,s.autoQuality?this.stage.pacer.fps:0);break
      case 'pause':html=v?pause(v,this.archive):'';break
      case 'manual':html=manual(this.manualTab);break
      case 'credits':html=credits();break
      case 'license':html=licenses();break
      case 'files':html=files(this.archive,v);break
      case 'capsule':html=future(this.archive.capsule());break
      case 'reread':html=letterView(this.letterIndex,true);break
      case 'chart':html=this.chart!.render();break
      case 'album':html=albumPage(this.album,this.photos,this.picture);break
      case 'journal':html=journal(v?.data??this.archive.current()??newSave(),this.journalTab,!this.side&&v?.phase==='sail');break
    }
    this.modal.innerHTML=html;this.modal.hidden=false;this.modal.dataset.layer=layer
    const sc=this.modal.querySelector<HTMLElement>('.sheet-scroll')
    if(sc&&keepScroll)sc.scrollTop=scroll
    if(layer==='chart')this.chart!.bind(()=>this.drawLayer())
    if(layer==='journal')this.modal.querySelector<HTMLElement>('.journal-pages')!.scrollTop=this.journalScroll
    if(keepScroll)(this.modal.firstElementChild as HTMLElement)?.style.setProperty('animation','none')
  }
  private back(){
    if(this.confirming){this.dismiss();return}
    if(this.layer==='album'&&this.folio){this.folio.back();return}
    if(this.layer==='album'&&this.picture>=0){this.picture=-1;this.drawLayer();return}
    if(this.layer==='album'){
      this.showAlbumSeq++
      this.album.clearURLs()
    }
    if(this.layer==='capsule'&&el<HTMLTextAreaElement>('future-text')?.value.trim()){
      this.ask('收起明信片？','还没有投进邮筒，收起后这段文字会丢失。','discard','收起','接着写')
      return
    }
    this.pop()
  }
  private pop(){this.layers.pop();this.drawLayer()}
  closeAll(){
    this.layers.length=0;this.chart=undefined
    this.folio?.dispose();this.folio=undefined
    this.album.clearURLs();this.showAlbumSeq++
    clear(this.modal);this.modal.className=''
    this.modal.removeAttribute('data-layer')
    this.screen.inert=false;this.mixer.soften(false)
    this.side?.focus(true)
    this.controls?.clear()
    this.justShown=1
    if(this.previousTitleFocus?.isConnected&&document.documentElement.classList.contains('keys'))this.previousTitleFocus.focus({preventScroll:true})
    this.previousTitleFocus=null
  }
  private ask(title:string,details:string,action:string,yes='确定',cancel='取消'){
    this.confirm.innerHTML=confirmDialog(title,details,action,yes,cancel)
    this.confirm.hidden=false
    this.controls.clear()
    this.modal.inert=this.screen.inert=true
    this.confirm.querySelector('button')?.focus({preventScroll:true})
  }
  private dismiss(){
    clear(this.confirm)
    this.modal.inert=false;this.screen.inert=!!this.layer
  }
  private async loadImport(file:File){
    if(file.size>maxBackup){this.warn('文件太大，请选择潮汐邮局导出的 JSON。');return}
    try{
      const result=parseBackup(await file.text())
      if(!result){this.warn('这份文件没有可识别的航程。');return}
      if(this.layer!=='files')return
      this.savedForImport=result
      this.ask('载入这份航程？',`${result.save?'档案中有 '+completed(result.save)+' 枚邮戳。当前航程将保留为上一段记录。':'此备份不含邮路，当前航程不受影响。'}${result.capsule?'档案中的明信片将替换原来的明信片。':''}${result.races?'快邮记录也将替换为备份中的记录。':''}`,'doImport','载入航程')
    }catch{this.warn('文件无法读取。')}
    finally{const n=el<HTMLInputElement>('import-file');if(n)n.value=''}
  }
  private backup(){
    const save=this.game?.sync()??this.archive.current()
    const capsule=this.archive.capsule(),races=readRegattaArchive()
    const skipRaces=!!regattaArchiveIssue()&&!races.records.some(Boolean)
    if(skipRaces&&!save&&!capsule){
      this.warn('当前窗口没有可导出的航程或快邮记录。','info',5)
      return
    }
    const s=encodeBackup(save,capsule,skipRaces?undefined:races)
    downloadBlob(new Blob([s],{type:'application/json'}),'潮汐邮局_'+dateText(Date.now())+'_备份.json')
    this.warn(skipRaces?'已请求下载备份。未能读取快邮成绩，已略过这部分。':'已请求下载航程备份','save',skipRaces?6:3)
  }
  private capsule(){
    const text=el<HTMLTextAreaElement>('future-text')
    const date=el<HTMLInputElement>('future-date')
    if(!text?.value.trim()){text?.focus();this.warn('先写几句话吧。','pencil');return}
    const now=Date.now(),opens=Date.parse(date?.value+'T00:00:00')
    if(!date||!date.validity.valid||!Number.isFinite(opens)||opens<=now){
      this.warn('请选择明天或以后的开信日期。','clock');return
    }
    const letter={written:now,opens,message:text.value.trim()}
    const ok=this.archive.putCapsule(letter)
    if(!ok){
      const kept=this.archive.capsule()
      if(!kept||kept.written!==now||kept.message!==letter.message||kept.opens!==opens){
        this.warn(this.archive.capsuleIssue==='conflict'?'其他窗口改动了邮筒。请复制文字，刷新后再投。':'这封信还没投出。请先复制文字，稍后重试。','info',7)
        return
      }
    }
    this.mixer.fx('postmark')
    this.drawLayer()
    this.warn(ok?'邮票看着你把明信片投进了邮筒。':'这封信只在当前窗口，请用下方按钮备份到文件。',ok?'letter':'info',ok?4:7)
  }
  private openChart(target?:ReturnType<typeof destination>){
    if(this.game?.phase!=='sail'){this.warn('离开码头后可以标记航线。');return}
    this.chart=new Chart(this.game)
    if(target&&target.kind!=='pin')this.chart.choose(target.kind,target.index)
    this.open('chart')
  }
  private chartCommand(id:string){
    if(!this.chart||this.layer!=='chart')return false
    const c=this.chart
    const [kind,name,index]=id.split('-')
    if(kind==='select'&&name!=='pin')c.choose(name as Exclude<Mark,'pin'>,+index)
    else if(kind==='layer'){
      const layer=name as Exclude<Mark,'pin'>
      const v=c.v
      if(layer==='port')c.choose(layer,v.data.leg%7)
      else {
        const items=layer==='reef'?reefs:layer==='relic'?relics:wonders
        const seen=layer==='reef'?v.data.reefs:layer==='relic'?v.data.relics:v.data.photos
        let best=0,range=Infinity
        items.forEach((r,i)=>{const d=distance(r,v.boat)+(seen.includes(i)?2000:0);if(d<range){best=i;range=d}})
        c.choose(layer,best)
      }
      c.setZoom(1)
    }else if(id==='chart-plus')c.setZoom(c.zoom*1.48)
    else if(id==='chart-minus')c.setZoom(c.zoom/1.48)
    else if(id==='chart-center')c.setZoom(1)
    else if(id==='returnRoute'){if(c.v.target)c.choose('port',c.v.data.leg);c.setZoom(1)}
    else if(id==='pinHere'||id==='sailHere'||id==='clearPin'){
      this.closeAll();c.v.setCourse(id==='clearPin'?null:c.selected,id==='sailHere')
      return true
    }else return false
    this.drawLayer(true)
    return true
  }
  excursion(mode:Activity,letter:Letter|null=null){
    const returnToOffice=this.side?.type==='office'
    this.persist()
    this.closeAll();this.clearNotices()
    this.side?.dispose()
    this.view=undefined;this.showHud=true;this.controls.clear()
    try{
      this.side=new Excursion(this,mode,letter,returnToOffice)
      this.justShown=2;this.then=performance.now()
    }catch(e){
      console.warn('Side room unavailable',e)
      this.side=undefined;this.render()
      this.warn('新场景暂未能加载，航程已保留。')
    }
  }
  closeDisplay(){
    const prev=this.returnDisplay
    this.returnDisplay=undefined
    if(prev?.office)this.excursion('office')
    else this.homeward()
    if(prev){
      this.journalScroll=prev.scroll
      this.layers=prev.layers.slice(0,-1)
      this.open('journal')
      if(document.documentElement.classList.contains('keys'))this.modal.querySelector<HTMLButtonElement>('[data-act="display"]')?.focus({preventScroll:true})
    }
  }
  homeward(){
    this.side?.dispose();this.side=undefined
    this.justShown=2;this.clearNotices()
    this.stage.cut();this.render()
    this.renderScene(0)
  }
  runOfficeAction(id:OfficeAction,letterIndex?:number){
    if(this.blocked)return
    if(id==='pet')this.mixer.pet(true)
    else if(id==='collection')this.mixer.foley('latch',.56)
    else this.mixer.fx(id==='letters'?'paper':'click')
    if(id==='letters'&&letterIndex!==undefined&&ports[letterIndex]){
      this.letterIndex=letterIndex;this.open('reread');return
    }
    if(id==='leave')this.homeward()
    else if(id==='letters'||id==='collection'){
      this.journalTab=id==='letters'?'letters':'relics';this.journalScroll=0
      this.open('journal')
    }else if(id==='photos')void this.gallery()
    else if(id==='radio')this.open('radio')
    else if(id==='future')this.open('capsule')
    else if(id==='pet'){
      const s=this.game?.data??this.archive.current()
      if(s){s.pets++;if(this.game)this.persist();else this.saveResult(this.archive.store(s))}
    }
  }
  private climate(group:string,k:string){
    const v=this.game
    if(!v||!v.isOpen||this.layer!=='almanac')return
    const fix=(time:number)=>{
      v.tides='fixed';v.desiredDay=time;v.actualDay=time;v.data.day=time
    }
    if(group==='sky'){
      this.lights=false;v.effect='none'
      if(k==='defaults'||k==='cycle'){
        v.tides='cycle'
        if(k==='defaults'){v.freeWeather=0;v.wind=0}
      }else if(freeTimes[+k])fix(freeTimes[+k][1])
    }else if(group==='wind'){
      v.freeWeather=[0,.43,.95][+k]??0
      v.wind=v.freeWeather
    }else if(group==='wonder'){
      this.lights=k==='parade'
      v.effect='none'
      if(this.lights){this.lightsTime=0;fix(.891);v.wind=v.freeWeather=0}
      else if(freeSkies[+k]){
        const [,name,day]=freeSkies[+k]
        fix(day);v.effect=name;v.wind=v.freeWeather=0
      }
    }
    this.persist();this.drawLayer(true)
  }
  private launchCamera(){
    if(!this.game||this.game.phase!=='sail')return
    this.closeAll();this.controls.clear();this.persist();this.clearNotices()
    this.view=undefined
    this.screen.hidden=false
    this.screen.dataset.mode='photo'
    this.photo=new PhotoMode(this.stage,this.game,this.settings,this.album,(s,k)=>this.warn(s,k))
    this.photo.festival=this.parade
    if(this.lights&&this.photo.spot<0)this.photo.setMode('lights')
    this.photo.refresh()
  }
  private exitCamera(){
    if(!this.photo||this.photo.busy)return
    this.photo.dispose();this.photo=undefined
    this.controls.clear()
    this.showHud=true
    this.stage.cut();this.render()
    this.persist()
  }
  private shutter(){
    if(!this.photo||this.photo.preview||this.photo.busy)return
    this.mixer.fx('shutter')
    const flash=el('flash')
    flash.classList.remove('snap')
    void flash.offsetHeight
    flash.classList.add('snap')
    void this.photo.snap()
  }
  private async gallery(){
    const request=++this.showAlbumSeq
    const photos=await this.album.list()
    if(request!==this.showAlbumSeq)return
    this.photos=photos;this.picture=-1
    if(this.layer!=='album')this.open('album')
    else this.drawLayer()
  }
  private async albumAction(arg:string){
    if(this.layer!=='album')return
    if(arg==='folio'&&!this.folio&&this.picture<0){
      this.album.clearURLs()
      this.folio=new TravelFolio({album:this.album,photos:this.photos,back:()=>{
        this.folio?.dispose();this.folio=undefined
        void this.gallery()
      }})
      this.drawLayer()
      return
    }
    if(arg==='back'){this.picture=-1;this.drawLayer();return}
    if(/^\d+$/.test(arg)){this.picture=+arg;this.drawLayer();return}
    const f=this.photos[this.picture]
    if(!f)return
    if(arg==='save'){downloadBlob(f.image,filename(f));return}
    if(arg==='delete'){this.ask('从相册移除？','照片将从本机相册删除，已下载的文件不受影响。','photoRemove','移除','保留');return}
    if(arg==='remove'){
      if(await this.album.remove(f.id)){this.photos=this.photos.filter(x=>x.id!==f.id);this.picture=-1;this.drawLayer()}
      else this.warn('浏览器暂时不能移除这张照片。')
    }
  }
  private async printCertificate(){
    const save=this.game?.sync()??this.archive.current()
    if(!save||save.leg<7||this.busy)return
    this.busy=true
    try{
      const image=canvas(2200,1238)
      const poster=cover(31,16/9,false)
      const offset=local(home,0,-21,76)
      const aim=local(home,0,-3,0)
      const pose={eye:from(offset,4.32),aim:from(aim,6.2),fov:49}
      const at=local(offset,-.259,6,-17)
      this.stage.resolution(image.width,image.height);this.stage.cut()
      this.stage.draw(0,{game:null,settings:this.settings,shot:{...poster,pose,boat:holdBoat(at,-1.023),livery:save.livery,day:.715}})
      image.getContext('2d')!.drawImage(this.stage.canvas,0,0)
      this.stage.resolution();this.stage.cut();this.renderScene(0)
      const blob=await certificate(save,image)
      downloadBlob(blob,'潮汐邮局_七岛完航纪念.png')
      this.warn('已请求下载七岛纪念卡。','trophy')
    }catch(e){this.warn('纪念卡暂时无法导出。');console.warn(e)}
    finally{this.stage.resolution();this.stage.cut();this.busy=false}
  }
  private panelCommand(id:string){
    const v=this.game,s=this.settings
    const [group,k,n]=id.split('-')
    const yes=this.confirming
    if(yes)this.dismiss()
    if(group==='station'&&window.tidepostStation){
      if(!this.layer&&id==='station')this.open('station')
      else if(this.layer==='station'&&/^\d+$/.test(k)){
        const message=window.tidepostStation.letters[+k]
        if(message)this.excursion('mail',message)
      }
      return true
    }
    switch(id){
      case 'decline':this.savedForImport=undefined;return true
      case 'close':case 'closeLetter':this.back();return true
      case 'discard':this.pop();return true
      case 'prefs':this.open('prefs');return true
      case 'office':this.excursion('office');return true
      case 'display':{
        const current=v?.data??this.archive.current()
        if(!current||!completed(current)||this.layer!=='journal')return true
        this.returnDisplay={office:this.side?.type==='office',layers:[...this.layers],scroll:this.modal.querySelector('.journal-pages')?.scrollTop??0}
        this.excursion('display')
        return true
      }
      case 'write':this.excursion('mail');return true
      case 'inbox':this.excursion('mail',this.letter);return true
      case 'regatta':this.excursion('regatta');return true
      case 'watchFestival':this.excursion('ceremony');return true
      case 'radio':this.open('radio');return true
      case 'almanac':if(v?.isOpen&&v.phase==='sail')this.open('almanac');return true
      case 'resumeFree':this.closeAll();return true
      case 'credits':this.open('credits');return true
      case 'license':this.open('license');return true
      case 'manual':
        this.manualTab=touchMode(s)?'touch':'keys'
        this.open('manual');return true
      case 'journal':
        this.journalTab='letters';this.journalScroll=0
        this.open('journal');return true
      case 'map':this.openChart();return true
      case 'route':if(v)this.openChart(v.storyTarget()??undefined);return true
      case 'collection':this.open('files');return true
      case 'photo':this.launchCamera();return true
      case 'photos':void this.gallery();return true
      case 'certificate':void this.printCertificate();return true
      case 'photoRemove':if(yes)void this.albumAction('remove');return true
      case 'backup':this.backup();return true
      case 'restore':this.ask('找回上一段航程？','当前航程和上一段航程会交换位置，明信片保留。','doRestore','交换航程');return true
      case 'doRestore':{
        const b=this.archive.previous()
        if(yes&&b)this.switchRoute(b)
        return true
      }
      case 'import':el<HTMLInputElement>('import-file').click();return true
      case 'doImport':{
        const b=this.savedForImport
        if(yes&&b){
          this.savedForImport=undefined
          if(b.save&&!this.switchRoute(b.save))return true
          const failed:string[]=[]
          if(b.save&&this.archive.routeIssue)failed.push('航程')
          if(b.capsule&&!this.archive.putCapsule(b.capsule))failed.push('明信片')
          if(b.races&&!applyRegattaArchive(b.races))failed.push('快邮记录')
          if(!b.save)this.drawLayer(true)
          if(failed.length)this.warn(failed.join('、')+'未能写入本机。请保留原备份文件。','info',7)
          else this.warn('备份已载入。','check')
        }
        return true
      }
      case 'capsule':this.open('capsule');return true
      case 'sendCapsule':this.capsule();return true
      case 'deleteCapsule':this.ask('取回这封信？','将清空本机邮筒里的明信片。若想保留文字，请先导出备份。','doDelete','清空','保留');return true
      case 'doDelete':
        if(yes){
          if(this.archive.removeCapsule())this.drawLayer()
          else this.warn(this.archive.capsuleIssue==='conflict'?'其他窗口改动了邮筒。请刷新后再查看。':'无法清空邮筒，原信已保留。','info',6)
        }
        return true
      case 'defaults':Object.assign(s,localDefaults());this.changeQuality('auto');return true
      case 'recall':this.ask('呼叫拖船？','邮船将回到上一站附近。已经收到的信件和纪念物都会保留。','doRecall','拖回港口');return true
      case 'doRecall':if(yes&&v){this.closeAll();v.recall();this.stage.cut()}return true
      case 'restart':this.ask('重新开始航程？','出航时会把当前航程留在档案里，替换上一次的旧记录。邮筒里的私人明信片会保留。','doRestart','新航程');return true
      case 'doRestart':if(yes)this.newGame();return true
      case 'title':{
        const ok=this.persist()
        this.setGame(null)
        if(!ok)this.warn(saveNotice(this.archive),'info',7)
        return true
      }
    }
    if(group==='sky'||group==='wind'||group==='wonder'){this.climate(group,k);return true}
    if(group==='fm'){
      const track=playlist.find(x=>x[0]===k)?.[0]
      if(track||k==='auto'||k==='off'){
        if(this.settings.muted&&k!=='off'){this.settings.muted=false;this.settingsChanged(false);this.wake()}
        this.mixer.tune(track??(k==='off'?'off':'auto'));this.drawLayer(true)
      }
      return true
    }
    if(group==='album'){void this.albumAction(k);return true}
    if(this.chartCommand(id))return true
    if(group==='set'&&['motion','contrast','guidance','muted'].includes(k)){
      const key=k as 'motion'|'contrast'|'guidance'|'muted'
      this.settings[key]=!this.settings[key]
      this.settingsChanged();this.mixer.wake()
      return true
    }
    if(group==='quality'){this.changeQuality(k as Quality|'auto');return true}
    if(group==='touch'){s.touch=k as Settings['touch'];this.settingsChanged();return true}
    if(group==='camera'){s.camera=k as Settings['camera'];this.settingsChanged();return true}
    if(group==='manual'){this.manualTab=k;this.drawLayer();return true}
    if(group==='log'){
      if(tabs.includes(k as JournalTab))this.journalTab=k as JournalTab
      this.journalScroll=0
      this.drawLayer(true);return true
    }
    if(group==='letter'&&this.layer==='journal'){
      const save=this.game?.data??this.archive.current()
      if(save&&+k>=0&&+k<completed(save)){
        this.journalScroll=this.modal.querySelector('.journal-pages')?.scrollTop??0
        this.letterIndex=+k
        this.open('reread')
      }
      return true
    }
    if(group==='paint'){
      const save=this.archive.current()
      if(v)v.paint(+k)
      else if(save&&liveries[+k]?.count<=save.relics.length){save.livery=+k;this.saveResult(this.archive.store(save))}
      this.drawLayer(true)
      if(!this.saveProblem)this.warn('已换上'+liveries[+k].name+'涂装','palette',1.7)
      return true
    }
    if(group==='track'){this.openChart(destination(k as Mark,+n));return true}
    return false
  }
  private solvePart(id:string){
    const v=this.game,m=this.puzzle
    if(!v||!m||v.phase!=='puzzle'||this.busy)return false
    if(id==='quitPuzzle'){this.puzzle=undefined;v.quitPuzzle();return true}
    if(id==='reset'){m.reset();drawPanel(m);return true}
    if(id==='undo'){m.undo();drawPanel(m);return true}
    if(id==='hint'){const h=m.hint();drawPanel(m,h.message,h.move);return true}
    if(id==='assist'){void this.assist(m,v);return true}
    if(id.startsWith('part-')){
      const idx=Number(id.slice(5))
      const outcome=m.move(idx)
      if(m.id==='bell')this.mixer.bell(idx)
      else this.mixer.fx(outcome.ok?m.id==='stars'?'glint':'tick':'fail')
      drawPanel(m,outcome.message||'',-1,idx)
      if(outcome.solved){
        this.busy=true
        const gen=this.generation
        setTimeout(()=>{if(this.generation===gen){v.solved(m.assisted);this.puzzle=undefined}},this.settings.motion?720:200)
      }
      return true
    }
    return false
  }
  private async assist(m:Mechanism,v:Voyage){
    this.busy=true
    this.mixer.fx('pet')
    const gen=this.generation
    let i=0
    while(!m.done&&i++<90&&gen===this.generation&&this.puzzle===m){
      const idx=m.hint().move
      const outcome=m.assistOne()
      if(outcome.note!==undefined)this.mixer.bell(outcome.note)
      else this.mixer.fx('tick')
      drawPanel(m,'邮票伸出爪子，试了试……',-1,idx)
      await delay(this.settings.motion?m.id==='bell'?389:171:35)
    }
    if(!m.done||gen!==this.generation){this.busy=false;return}
    await delay(540)
    if(gen!==this.generation)return
    v.solved(true);this.puzzle=undefined
  }
  private stamp(){
    if(!this.game||this.game.phase!=='stamp'||this.busy)return
    this.busy=true
    const gen=this.generation
    this.screen.querySelector('.desk')?.classList.add('stamped')
    this.mixer.fx('postmark')
    setTimeout(()=>{if(this.generation===gen)this.game?.stamp()},this.settings.motion?980:280)
  }
  private escape(){
    if(this.blocked)this.back()
    else if(this.photo){
      if(this.photo.motionBack())return
      if(this.photo.preview)this.photo.adjust('cam-more')
      else if(this.photo.open)this.photo.adjust('cam-tools')
      else this.exitCamera()
    }
    else if(this.intro)this.setGame(null)
    else if(this.game?.phase==='puzzle')this.solvePart('quitPuzzle')
    else if(this.game?.phase==='kindle'||this.game?.phase==='whale')this.action('skip')
    else if(this.game){this.persist();this.open('pause')}
  }
  key(e:KeyboardEvent){
    const code=e.code
    if(e.defaultPrevented)return false
    if(this.side&&!this.blocked&&!['KeyN','KeyF'].includes(code))return this.side.key(e)
    if(code==='Escape'){this.action('escape');return true}
    if(this.busy)return false
    if(this.confirming)return false
    if(code==='KeyN'){this.action('mute');return true}
    if(code==='KeyF'){this.action('full');return true}
    if(this.layer){
      if(code==='KeyM'&&this.layer==='chart'||code==='KeyJ'&&this.layer==='journal'||code==='KeyH'&&this.layer==='manual'){this.back();return true}
      return false
    }
    if(this.photo){
      if(this.photo.motionKey(e))return true
      if(code==='Enter'){this.action(this.photo.preview?'cam-save':'cam-snap');return true}
      if(code==='KeyP'){this.exitCamera();return true}
      if(!this.photo.preview){
        if(code==='Space'){this.action('cam-pause');return true}
        if(code==='KeyG'){this.action('cam-grid');return true}
        if(code==='Equal'||code==='Minus'){this.photo.zoom(code==='Equal'?-112:112);return true}
      }
      return false
    }
    if(code==='Enter'||code==='NumpadEnter'){
      if(this.inputDebounce>0)return true
      const phase=this.game?.phase
      const command=this.intro?'begin':!phase?'play':({sail:'interact',berth:this.game?.target===this.game?.docked?'solve':'leave',kindle:'skip',whale:'skip',stamp:'stamp',letter:'read',receipt:'depart',ending:'free',puzzle:''})[phase]
      if(command){this.inputDebounce=.23;this.action(command);return true}
    }
    if(code==='KeyH'){this.action('manual');return true}
    if(this.game?.phase==='puzzle'){
      const n=/^(?:Digit|Numpad)([1-9])$/.exec(code)?.[1]
      if(n){this.action('part-'+(+n-1));return true}
      if(code==='KeyZ'||code==='Backspace'){this.action('undo');return true}
      if(code==='KeyI'){this.action('hint');return true}
    }
    if(this.game?.phase!=='sail')return false
    const angle=/^(?:Digit|Numpad)([1-4])$/.exec(code)?.[1]
    if(angle){this.warn(this.stage.lens.switchView(Number(angle)-1,this.game.boat)+'视角','focus',1.26);return true}
    const map:Record<string,string>={KeyM:'map',KeyJ:'journal',KeyR:'auto',KeyE:'interact',KeyC:'camera',KeyP:'photo',Space:'horn',KeyT:'pet',KeyV:'hud',KeyB:'center',KeyO:'menu'}
    if(code in map){this.action(map[code]);return true}
    return false
  }
  action(id:string){
    if(this.busy)return
    const v=this.game
    if(this.side&&!this.blocked&&id!=='mute'&&id!=='full'){
      if(this.side.action(id))return
      if(this.side.type!=='office'||id!=='prefs')return
    }
    if(id==='escape'){this.escape();return}
    if(id==='mute'){this.settings.muted=!this.settings.muted;this.settingsChanged();this.wake();this.warn(this.settings.muted?'已静音':'声音已开启',this.settings.muted?'muted':'audio',1.33);return}
    if(id==='full'){
      if(window.tidepostStation?.fullscreen())return
      if(document.fullscreenElement)void document.exitFullscreen()
      else if(document.documentElement.requestFullscreen)void document.documentElement.requestFullscreen().catch(()=>this.warn('当前窗口暂不支持全屏。'))
      else this.warn('当前窗口暂不支持全屏。')
      return
    }
    if(!id.startsWith('part-')&&!['read','stamp','horn','pet'].includes(id))this.mixer.fx('click')
    if(this.photo&&!this.blocked){
      if(this.photo.inMotion){this.photo.adjust(id);return}
      if(id==='cam-exit')this.exitCamera()
      else if(id==='cam-snap')this.shutter()
      else if(id==='cam-album')void this.gallery()
      else this.photo.adjust(id)
      return
    }
    if(this.panelCommand(id))return
    if(this.blocked)return
    if(id==='play'){
      const save=this.archive.current()
      if(save)this.setGame(save)
      else this.newGame()
      return
    }
    if(id==='begin'){this.begin();return}
    if(!v)return
    if(id==='menu'){this.persist();this.open('pause');return}
    if(this.solvePart(id))return
    switch(id){
      case 'auto':v.togglePilot();break
      case 'interact':if(v.near&&!v.course)v.dock(v.near);else v.togglePilot();break
      case 'solve':this.puzzle=undefined;v.startPuzzle();break
      case 'reread':this.letterIndex=ports.indexOf(v.docked!);this.open('reread');break
      case 'leave':case 'depart':case 'free':v.depart();break
      case 'skip':if(v.phase==='kindle')v.finishKindle();else if(v.phase==='whale')v.receipt();break
      case 'stamp':this.stamp();break
      case 'read':v.read();break
      case 'horn':v.horn();break
      case 'pet':v.pet();break
      case 'camera':this.warn(this.stage.lens.cycle(v.boat)+'视角','focus',1.26);break
      case 'center':this.stage.lens.center(v.boat);break
      case 'hud':this.showHud=!this.showHud;this.screen.hidden=!this.showHud;if(!this.showHud)this.warn('按 V 恢复航行界面','frame',1.48);break
    }
  }
}
