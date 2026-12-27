import {clamp,meters} from '../core/math'
import {touchMode} from '../core/input'
import {type Helm} from '../core/navigation'
import {type Voyage} from '../core/voyage'
import {type ExcursionHost} from '../side'
import {createPaper,duration,type Paper,type PaperFrame,type PaperPose} from '../office/paper'
import {colors} from '../office/paper/types'
import {canvas} from '../gallery/press'
import {ports} from '../content/world'
import {downloadBlob,el} from '../ui/dom'
import {panel,toolbar,confirmDrop,type Mode} from './view'
import {letterPNG,paintInk} from './print'
import {blank,canonical,parseLetter,toPage,pack,limits,climates,islandView,unsealed,postboat,type Letter} from './letter'
import './mail.css'

type Score={poses:PaperPose[];next:Mode}
const animations:Partial<Record<Mode,Score>>={
  packing:{poses:['fold','seal','send'],next:'outbox'},
  landing:{poses:['arrive'],next:'wax'},
  opening:{poses:['open'],next:'read'},
  launch:{poses:['sail'],next:'afloat'}
}
const captions:Record<PaperPose,string>={write:'展开信纸',fold:'折好信纸',seal:'落下邮戳',send:'放飞纸飞机',arrive:'海上来信',open:'展开信纸',sail:'折成纸船'}
const soundCues:Partial<Record<Mode,Array<[number,'paper'|'postmark'|'glint'|'splash']>>>={
  packing:[[.28,'paper'],[.98,'paper'],[2.34,'postmark'],[3.037,'postmark'],[4.74,'paper']],
  landing:[[.29,'paper'],[1.17,'glint']],
  opening:[[.21,'postmark'],[.793,'paper'],[1.37,'paper']],
  launch:[[.367,'paper'],[1.612,'paper'],[2.892,'splash']]
}

export class Mailroom {
  private alive=true
  private paper?:Paper
  private v?:Voyage
  private mode:Mode
  private sample=false
  private d:Letter
  private draft=blank()
  private age=0
  private elapsed=0
  private ink=canvas(960,1344)
  private redraw=true
  private sent=false
  private generation=0
  private decision=false
  private busy=false
  private touch=false
  private muted=false
  private oldLens:{mode:number;zoom:number}
  private events=new AbortController()
  private page=document.createElement('div')
  private bar=document.createElement('div')
  private shield=document.createElement('div')
  constructor(private h:ExcursionHost,initial:Letter|null,private leave:()=>void){
    this.mode=initial?'welcome':'draft'
    this.d=initial?{...initial}:this.draft
    const {screen,settings,stage}=h
    this.oldLens={mode:stage.lens.mode,zoom:stage.lens.userZoom}
    stage.lens.mode=0;stage.lens.userZoom=1
    this.page.className='mail-work'
    this.bar.className='mail-access'
    this.shield.className='mail-question'
    screen.append(this.page,this.bar,this.shield)
    const scope={signal:this.events.signal}
    this.page.addEventListener('input',e=>{
      const n=e.target
      if(this.mode!=='draft'||(!(n instanceof HTMLInputElement)&&!(n instanceof HTMLTextAreaElement)))return
      if(n.name==='to'||n.name==='from')this.d[n.name]=n.value
      else if(n.id==='post-words'){
        this.d.words=n.value;el('post-length').textContent=n.value.length+' / '+limits.body
      }else return
      this.h.clearNotices()
      this.sent=false;this.redraw=true
    },scope)
    this.page.addEventListener('change',e=>{
      const n=e.target
      if(n instanceof HTMLInputElement&&n.id==='letter-file'&&n.files?.[0]){
        void this.load(n.files[0]);n.value=''
      }
    },scope)
    this.touch=touchMode(settings)
    this.drawUI()
  }
  private async load(file:File){
    const token=this.generation
    try{
      if(this.busy||this.mode!=='draft')return
      if(unsealed(this.d))throw Error('draft')
      if(file.size>limits.bytes)throw Error('file')
      const data=parseLetter(await file.text())
      if(!this.alive||token!==this.generation||this.mode!=='draft'||this.decision)return
      if(unsealed(this.d))throw Error('draft')
      if(!data)throw Error('file')
      this.d=data;this.redraw=true;this.sent=true;this.sample=false;this.go('welcome')
    }catch(e){
      if(this.alive&&token===this.generation)this.h.warn(e instanceof Error&&e.message==='draft'?'桌上还有一封草稿，请先封好带走。':'文件无法识别。请选择「只导出这封信」生成的 JSON。','info',4)
    }
  }
  private updateTools(){
    this.muted=this.h.settings.muted
    this.bar.innerHTML=toolbar(this.muted,this.mode,this.sample)
  }
  private drawUI(){
    const d=this.d
    this.page.dataset.scene=this.mode
    this.page.style.setProperty('--hue',colors[d.hue].ink)
    this.page.innerHTML=panel(this.mode,d,this.sample,this.touch)
    this.page.style.setProperty('--locale',ports[d.port].ink)
    this.updateTools()
  }
  private go(mode:Mode){
    this.generation++
    this.h.clearNotices()
    this.h.controls.clear()
    this.age=0;this.mode=mode
    if(mode==='welcome'||mode==='crossing'){
      this.paper?.dispose();this.paper=undefined;this.redraw=true
      this.h.stage.cut()
    }
    if(mode!=='crossing')this.v=undefined
    if(mode==='draft'||mode==='read'||mode==='landing')this.redraw=true
    this.drawUI()
    if(animations[mode]&&!this.h.settings.motion)this.go(animations[mode]!.next)
  }
  private choose(kind:'port'|'sky'|'hue',id:number) {
    if(this.mode!=='draft')return
    const bound=kind==='port'?7:4
    if(!Number.isInteger(id)||id<0||id>=bound)return
    this.d[kind]=id;this.sent=false
    for(const b of this.page.querySelectorAll<HTMLElement>('[data-act^="mail-'+kind+'-"]')){
      b.setAttribute('aria-pressed',String(b.dataset.act==='mail-'+kind+'-'+id))
    }
    this.page.style.setProperty('--hue',colors[this.d.hue].ink)
    this.page.style.setProperty('--locale',ports[this.d.port].ink)
    el('mail-port-name').textContent=ports[this.d.port].name
    if(kind==='hue')this.redraw=true
  }
  private seal(){
    const message=canonical(this.d)
    if(!message){
      const count=this.d.words.split('\n').length-1
      this.h.warn(!this.d.words.trim()?'信纸还是空的，给对方留句话吧。':count>limits.breaks?'一封信最多换行 '+limits.breaks+' 次。':'请检查文字，删去不可见的控制符。','pencil',3)
      el('post-words').focus()
      return
    }
    this.draft={...this.d}
    this.d=message;this.redraw=true;this.sent=false
    this.go('packing')
  }
  private download(full:boolean) {
    try{
      const data=full?toPage(this.d):new Blob([pack(this.d)],{type:'application/json'})
      downloadBlob(data,'潮汐邮局_'+ports[this.d.port].name+'来信'+(full?'.html':'.letter.json'))
      this.sent=true
      this.h.warn('已请求保存'+(full?'可玩的信':'信件文件')+'，请留意下载位置。','save',3.01)
    }catch{this.h.warn('这次没能生成文件。请保留页面，试试只导出信件。','info',3.51)}
  }
  private async print(){
    if(this.busy)return
    this.busy=true
    this.h.mixer.fx('shutter')
    try{
      const img=await letterPNG(this.h.stage,this.h.settings,this.d)
      if(this.alive)downloadBlob(img,'潮汐邮局_'+ports[this.d.port].name+'信纸.png')
    }catch{if(this.alive)this.h.warn('暂时无法生成长图。请稍后再试。')}
    finally{this.busy=false}
  }
  private sail(){
    this.v=postboat(this.d)
    this.v.emit=e=>{
      if(e.type==='bump')this.h.mixer.fx('splash')
      if(e.type==='horn'){this.h.stage.signal('horn');this.h.mixer.fx('horn')}
      if(e.type==='pet'){this.h.stage.signal('pet');this.h.mixer.fx('pet')}
      if(e.type==='edge')this.h.warn('邮船驶到了海图边缘，按领航可返回收信航线。','compass')
    }
    this.h.stage.lens.center(this.v.boat)
    this.h.mixer.fx('horn')
    this.go('crossing')
  }
  private drawSea(dt:number,raw:number,helm:Helm){
    const {stage,settings,mixer}=this.h
    const v=this.v!
    v.update(Math.min(raw,.096),helm)
    const spot=ports[this.d.port]
    const weather=climates[this.d.sky]
    stage.draw(dt,{game:v,settings,shot:{all:true,lamps:7,magic:weather.magic,livery:this.d.hue}})
    mixer.update(v,dt,'mail')
    if(v.near===spot&&this.age>.45){
      mixer.fx('dock')
      this.go('landing')
      return
    }
    const point=stage.project(spot.dock,5.7)
    const pin=el('mail-beacon')
    const right=point.behind?point.x<.5:point.x>.5
    pin.style.left=((point.behind?(right?.92:.08):clamp(point.x,.08,.92))*100)+'%'
    pin.style.top=((point.behind?.45:clamp(point.y,.21,.62))*100)+'%'
    el('mail-range').textContent=meters(v.goalDistance)
    el('mail-status').textContent=v.course?'自动领航 · 收信航线':'正在掌舵 · 收信航线'
  }
  private still():PaperFrame{
    const m=this.mode
    const pose:PaperPose=m==='outbox'?'send':m==='read'?'open':m==='wax'?'arrive':m==='afloat'?'sail':'write'
    return {pose,t:m==='draft'&&this.h.settings.motion?clamp(this.age/duration.write):1}
  }
  private pose(track:Score):PaperFrame {
    let time=this.age
    const span=track.poses.reduce((a,b)=>a+duration[b],0)
    if(time>=span){this.go(track.next);return this.still()}
    for(const pose of track.poses){
      if(time<duration[pose]){
        el('fold-title').textContent=captions[pose]
        el('fold-progress').style.transform='scaleX('+clamp(this.age/span)+')'
        return {pose,t:time/duration[pose]}
      }
      time-=duration[pose]
    }
    return this.still()
  }
  get driving(){return this.mode==='crossing'&&!!this.v&&!this.decision}
  draw(dt:number,raw:number,helm:Helm){
    const {settings,stage,mixer}=this.h
    if(!this.alive||this.decision)return
    const prev=this.age
    this.elapsed+=dt;this.age+=Math.min(raw,.12)
    if(this.touch!==touchMode(settings)){
      this.touch=touchMode(settings)
      if(this.driving)this.drawUI()
    }
    if(this.muted!==settings.muted)this.updateTools()
    if(this.driving){this.drawSea(dt,raw,helm);return}
    mixer.update(null,dt,'office')
    if(this.mode==='welcome'){
      const t=settings.motion?this.age:0
      stage.draw(settings.motion?dt:0,{game:null,settings,shot:islandView(this.d,stage.aspect,t)})
      return
    }
    const score=animations[this.mode]
    for(const [at,sound] of soundCues[this.mode]??[]){
      if(prev>=at||this.age<at)continue
      if(sound==='paper'&&this.mode==='packing'&&at<1)mixer.foley('fold',.33,0,at<.5?1.27:1.15)
      else if(this.mode==='opening'&&at<.3)mixer.foley('crack',.36)
      else if(sound==='paper'&&this.mode==='launch')mixer.foley('turn',.44,0,1.23)
      else mixer.fx(sound)
    }
    const frame=score?this.pose(score):this.still()
    if(!this.paper){this.paper=createPaper(stage.renderer);this.redraw=true}
    if(this.redraw){this.paper.setInk(paintInk(this.ink,this.d));this.redraw=false}
    this.paper.draw({...frame,stamp:this.d.port,hue:this.d.hue,time:this.elapsed,still:!settings.motion})
  }
  private confirm(on:boolean) {
    this.decision=on
    this.page.inert=this.bar.inert=on
    this.shield.innerHTML=on?confirmDrop():''
    if(on)this.shield.querySelector('button')?.focus({preventScroll:true})
  }
  private back(close=false){
    if(this.decision){this.confirm(false);return}
    if(this.sample){this.sample=false;this.go('outbox');return}
    if(!close){
      if(this.mode==='packing'){this.d=this.draft;this.go('draft');return}
      if(this.mode==='launch'||this.mode==='afloat'){this.go('read');return}
      if(['landing','opening','crossing','wax'].includes(this.mode)){this.go('welcome');return}
    }
    if(!this.sent&&unsealed(this.draft)){this.confirm(true);return}
    this.leave()
  }
  key(e:KeyboardEvent){
    if(e.code==='Escape'){
      if(e.target instanceof HTMLTextAreaElement||e.target instanceof HTMLInputElement){e.target.blur();return true}
      return this.action('escape')
    }
    if(this.decision)return false
    if(e.code==='Enter'||e.code==='NumpadEnter'){
      if(this.mode==='draft'&&e.target instanceof HTMLButtonElement)return false
      const primary:Partial<Record<Mode,string>>={welcome:'sail',wax:'open',outbox:'page',read:'launch',afloat:'close',draft:'seal'}
      return this.action('mail-'+(primary[this.mode]??'finish'))
    }
    if(!this.driving)return false
    const map:Record<string,string>={KeyE:'land',KeyR:'nav',Space:'horn',KeyC:'camera',KeyT:'pet'}
    return map[e.code]?this.action('mail-'+map[e.code]):false
  }
  action(id:string):boolean{
    if(!this.alive||this.busy)return true
    const k=id.replace(/^mail-/,'')
    if(this.decision){
      if(k==='stay'||k==='escape'||k==='back')this.confirm(false)
      else if(k==='discard')this.leave()
      return true
    }
    if(k==='back'||k==='escape'||k==='menu'){this.back();return true}
    if(k==='close'){this.back(true);return true}
    if(this.driving&&this.v){
      const v=this.v
      if(k==='horn')v.horn()
      if(k==='pet')v.pet()
      if(k==='camera')this.h.stage.lens.cycle(v.boat)
      if(k==='nav'||k==='auto'||k==='interact'){
        if(!v.course)v.togglePilot()
        this.h.stage.lens.center(v.boat)
        this.h.warn('正驶往'+ports[this.d.port].name,'compass',1.31)
      }
      if(k==='land')this.go('landing')
      return true
    }
    this.h.mixer.fx('click')
    if(k==='finish'){
      const a=animations[this.mode]
      if(a)this.go(a.next)
      return true
    }
    if(this.mode==='draft'){
      const m=/^(port|sky|hue)-(\d)$/.exec(k)
      if(m)this.choose(m[1] as 'port'|'sky'|'hue',Number(m[2]))
      if(k==='seal')this.seal()
      if(k==='import'){
        if(unsealed(this.d))this.h.warn('请先封好桌上的草稿，再来读信。','info')
        else el<HTMLInputElement>('letter-file').click()
      }
      return true
    }
    if(this.mode==='outbox'){
      if(k==='print'){void this.print();return true}
      if(k==='edit'){this.d=this.draft;this.go('draft')}
      if(k==='page'||k==='data')this.download(k==='page')
      if(k==='test'){this.sample=true;this.go('welcome')}
      return true
    }
    if(this.mode==='welcome'){
      if(k==='sail')this.sail()
      if(k==='land')this.go('landing')
      return true
    }
    if(this.mode==='wax'&&k==='open')this.go('opening')
    else if(this.mode==='read'&&k==='print')void this.print()
    else if(this.mode==='read'&&k==='launch')this.go('launch')
    else if(this.mode==='afloat'&&k==='read')this.go('read')
    else if(k==='outbox'&&this.sample){this.sample=false;this.go('outbox')}
    else if((this.mode==='afloat'||this.mode==='read')&&k==='reply'&&!this.sample){
      this.d=this.draft={...blank(),to:this.d.from,from:this.d.to,port:this.d.port,hue:this.d.hue,sky:this.d.sky}
      this.sent=false
      this.go('draft')
    }
    return true
  }
  dispose(){
    if(!this.alive)return
    this.alive=false;this.generation++
    this.events.abort()
    this.paper?.dispose();this.paper=undefined;this.v=undefined
    this.ink.width=0;this.ink.height=0
    this.h.stage.lens.mode=this.oldLens.mode
    this.h.stage.lens.userZoom=this.oldLens.zoom
    this.h.stage.cut()
    this.page.remove();this.bar.remove();this.shield.remove()
  }
}
