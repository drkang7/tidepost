import * as THREE from 'three'
import type { Stage, RenderState } from '../view/stage'
import {type Voyage} from '../core/voyage'
import {type Point,clamp,distance,bearing,wrap,RAD,clockText,shift,local} from '../core/math'
import {from,glance,type Pose} from '../view/lens'
import {getSkyGuide,type Phenomenon} from '../sea'
import {nearestPort} from '../core/navigation'
import {type Harbor,ports} from '../content/world'
import {wonders,isShoal,shores} from '../content/shoals'
import {type Settings} from '../core/archive'
import {el,tool,button,tag,esc,downloadBlob,dateText,modalHeader} from '../ui/dom'
import {icon,wings} from '../ui/icons'
import {festivalMoment} from '../festival'
import {Album,filename,idAt,type Frame} from './album'
import {canvas,develop,filters,crops,sizes,type Look,type Paper,type Crop} from './press'
import { MotionSession } from './motion'
import { entry as movieButton } from './motion/view'

type Mode='stern'|'bow'|'cat'|'aerial'|'vista'|'wonder'|'lights'
type Shot=NonNullable<RenderState['shot']>
const presets:{name:string;day?:number;magic?:number;wind?:number}[]=[
  {name:'此刻'},{name:'清晨',day:.285},{name:'正午',day:.52},{name:'夕照',day:.719},{name:'蓝调',day:.775,magic:.18},
  {name:'星夜',day:.951,magic:.54},{name:'极光',day:.085,magic:1},{name:'风雨',day:.61,wind:.84}
]
const frames:[Paper,string][]=[['ivory','象牙白'],['airmail','航空信'],['cinema','宽银幕'],['plain','原片']]
const presetsByName:[Look,string][]=[['natural','原色'],['rose','暖阳'],['indigo','青蓝'],['silver','银盐']]
const formats:[Crop,string][]=[['screen','屏幕'],['wide','16∶9'],['square','1∶1'],['tall','3∶4']]
const names:[Mode,string][]=[['stern','跟船'],['bow','船头'],['cat','邮票'],['aerial','俯瞰'],['vista','地标']]
const line=(label:string,html:string)=>`<div class="photo-row"><b>${label}</b><div>${html}</div></div>`
function option(op:string,txt:string,yes:boolean){
  return `<button class="cam-option ${yes?'chosen':''}" data-act="cam-${op}" aria-pressed="${yes}">${txt}</button>`
}
function options<T extends string>(prefix:string,x:[T,string][],value:T){
  return x.map(([k,title])=>option(prefix+'-'+k,title,k===value)).join('')
}

export class PhotoMode {
  yaw=0
  pitch=0
  range=14
  height=0
  fov=50
  focus:Point={x:0,z:0}
  aimHeight=2
  free=false
  style:Paper='ivory'
  look:Look='natural'
  crop:Crop='screen'
  mode:Mode='stern'
  grid=false
  frozen=false
  hideBoat=false
  open=false
  busy=false
  caption=''
  timePreset=0
  size:0|1|2=1
  port:Harbor
  label:string
  preview?:Frame
  private previewURL=''
  readonly spot:number
  festival?:{mode:'festival';elapsed:number;strength?:number}
  festivalLocked=false
  private az0=0
  private tilt0=0
  constructor(public stage:Stage,public v:Voyage,public settings:Settings,public album:Album,public notice:(msg:string,kind?:string)=>void){
    this.port=nearestPort(v.boat)
    this.spot=v.wonder>=0&&distance(v.boat,wonders[v.wonder])<45?v.wonder:-1
    this.label=this.spot>=0?wonders[this.spot].name:distance(this.port,v.boat)<126?this.port.name:'潮汐群岛'
    this.setMode(this.spot>=0?'wonder':'stern')
  }
  get day(){return presets[this.timePreset].day??(this.spot>=0?wonders[this.spot].time:this.v.day)}
  private movie?:MotionSession
  get inMotion(){return this.movie?.active??false}
  afterDraw(dt:number){this.movie?.afterDraw(dt)}
  hidden(){this.movie?.hidden()}
  motionBack(){return this.movie?.back()??false}
  motionKey(event:KeyboardEvent){
    if(this.inMotion)return this.movie!.key(event)
    if(event.code==='KeyV'&&!this.preview&&!this.busy){this.adjust('cam-motion');return true}
    return false
  }
  setMode(name:Mode){
    this.mode=name
    if(name!=='lights'&&this.festivalLocked){this.festivalLocked=false;this.frozen=false}
    const b=this.v.boat,v=this.v,p=this.port
    this.focus={x:b.x,z:b.z}
    this.aimHeight=2.1
    this.free=false;this.hideBoat=false
    const starting=()=>{this.yaw=b.yaw-.6;this.pitch=-.234;this.range=14.28;this.fov=47}
    if(name==='stern')starting()
    else if(name==='bow'){starting();this.yaw=b.yaw+Math.PI+.44;this.range=12.55;this.pitch=-.124;this.aimHeight=1.68}
    else if(name==='cat'){
      this.focus=local(b,b.yaw,.68,2.46)
      this.aimHeight=2.35;this.yaw=b.yaw-.17;this.pitch=-.19;this.range=3.63;this.fov=38
    }else if(name==='aerial'){
      this.yaw=b.yaw-.64;this.pitch=-1.11;this.range=72;this.fov=51;this.aimHeight=0
    }else if(name==='vista'){
      this.focus=p;this.aimHeight=9.1;this.yaw=p.yaw+.24;this.pitch=-.125;this.range=83;this.fov=46;this.hideBoat=true
    }else if(name==='lights'){
      const narrow=this.stage.aspect
      this.focus=local(p,p.yaw,0,-14);this.aimHeight=29;this.yaw=p.yaw;this.pitch=.158
      this.fov=49;this.range=Math.max(114,40/(.82*narrow*Math.tan(49*RAD*.5))-26)
      this.pitch=Math.asin(17.3/this.range)
      if(this.festival){
        this.festival={mode:'festival',elapsed:festivalMoment(p)}
        this.festivalLocked=true
        this.frozen=true
      }
    }else if(this.spot>=0){
      const w=wonders[this.spot]
      this.focus=w
      this.timePreset=0
      if(isShoal(w.id)){
        this.aimHeight=w.id==='jelly'?.8:1.25
        this.yaw=.074;this.pitch=-.13;this.range=w.id==='jelly'?22:29;this.fov=47
        this.hideBoat=true
      }else {
        this.focus=b
        const aim=getSkyGuide(w.time,w.id)
        this.yaw=aim.yaw;this.pitch=aim.pitch;this.fov=w.id==='firesea'?61:68
        this.range=0;this.aimHeight=w.id==='firesea'?7.45:4
        this.free=true;this.hideBoat=true
      }
    }else starting()
    this.az0=this.yaw;this.tilt0=this.pitch
    this.stage.lens.snap()
  }
  orbit(dx:number,dy:number){
    if(this.busy||this.preview||this.inMotion)return
    this.yaw+=dx*.0041*this.settings.sensitivity
    this.pitch=clamp(this.pitch+dy*.0035*this.settings.sensitivity,this.free?-1.36:-1.47,this.free?1.51:.42)
  }
  zoom(dy:number){
    if(this.busy||this.preview||this.inMotion)return
    this.fov=clamp(this.fov*Math.exp(dy*.0011),15,85)
    const span=el('cam-fov')
    if(span)span.textContent=Math.round(this.fov)+'°'
  }
  get pose():Pose{
    const target=this.focus
    const y=this.aimHeight+(this.mode==='cat'?this.stage.environment.boat.y:0)
    const fov=this.fov
    if(this.free)return glance(from(target,y),this.yaw,this.pitch,fov)
    const dist=this.range*Math.cos(this.pitch)
    const pos=shift(target,this.yaw,-dist)
    let height=clamp(y-Math.sin(this.pitch)*this.range,1.1,125)
    for(const a of shores)if(distance(pos,a)<a.radius+1.6)height=Math.max(height,Math.max(0,a.radius+2-distance(pos,a))*(a.radius>=20?1.4:1.1)+5)
    return {eye:from(pos,height),aim:from(target,y),fov}
  }
  shot():Shot{
    const target=presets[this.timePreset],original=this.timePreset===0
    const night=this.day>.79||this.day<.226
    const effect=this.mode==='wonder'&&this.spot>=0&&!isShoal(wonders[this.spot].id)?wonders[this.spot].id as Phenomenon:undefined
    return {pose:this.pose,day:this.day,hideBoat:this.hideBoat,effect,storm:target.wind??(original?this.v.wind:0),
      magic:target.magic??(night?this.v.magic*.84+.15:0),effectStrength:1,lamps:this.v.data.leg===7?7:undefined}
  }
  private check(subject:number){
    if(subject<0||this.mode==='lights'||this.mode==='vista'||this.mode==='cat')return false
    const id=wonders[subject].id
    if(isShoal(id))return this.stage.project(wonders[subject],.65).visible
    const guide=getSkyGuide(this.day,id)
    const forward=new THREE.Vector3(0,0,-1).applyEuler(new THREE.Euler(guide.pitch,guide.yaw,0,'YXZ'))
    const ang=this.stage.camera.getWorldDirection(new THREE.Vector3()).angleTo(forward)
    return ang<Math.max(.31,this.fov*RAD*.64) && (!(id==='meteors'||id==='firesea')||this.day>.8||this.day<.22)
  }
  frameBox(){
    const aspect=crops[this.crop]||this.stage.aspect
    const size=this.stage.size
    const h=Math.min(size.h,size.w/aspect)
    return {w:Math.round(h*aspect),h:Math.round(h)}
  }
  fit(){
    const box=el('crop-box')
    const f=this.frameBox()
    if(box){box.style.width=f.w+'px';box.style.height=f.h+'px'}
    this.stage.canvas.style.filter=this.preview||this.movie?.showing?'none':filters[this.look]
  }
  markup(){
    const entry=[...names]
    if(this.festival)entry.unshift(['lights','灯会'])
    if(this.spot>=0)entry.unshift(['wonder',this.label])
    const x=this
    const self=this.preview
    if(self)return `<section class="print-preview active-pointer">
       <div class="print-preview-head">${wings}<strong>已冲印</strong><span>${self.width} × ${self.height} px</span></div>
       <img src="${this.previewURL}" alt="${esc(self.label)}明信片">
       <div class="print-action">${button('cam-more','继续拍摄','camera','paper-btn')+button('cam-save','保存 PNG','save','red-btn')+button('cam-exit','返回海面','ship','paper-btn')}</div>
    </section>`
    return `<section class="photography">
      <div id="crop-box" class="crop-box ${x.grid?'thirds':''}"><i></i><i></i><i></i><i></i></div>
      <div class="photo-meta">${tool('cam-exit','返回航行','close','light','Esc')}
       <div>${tag('TIDEPOST  /  CAMERA')}<b>${x.label}　${clockText(x.day)}</b></div></div>
      <div class="photo-tools">${movieButton()+tool('cam-grid','构图线','grid','light'+(x.grid?' accent':''),'G')+tool('cam-pause',x.frozen?'恢复动态':'定格',x.frozen?'play':'pause','light'+(x.frozen?' accent':''),'空格')+tool('cam-tools','照片设置','settings','light'+(x.open?' accent':''))}</div>
      ${x.open?`<div class="photokit active-pointer">
         <header>照片设置 ${tool('cam-tools','收起','close','light')}</header>
         ${line('时刻',presets.map((p,i)=>option('time-'+i,p.name,x.timePreset===i)).join(''))}
         ${line('滤镜',options('look',presetsByName,x.look))}
         ${line('画幅',options('crop',formats,x.crop))}
         ${line('相纸',options('style',frames,x.style))}
         ${line('长边',sizes.map((n,i)=>option('size-'+i,n+' px',x.size===i)).join(''))}
         ${line('邮船',option('boat','显示',!x.hideBoat)+option('hide','隐藏',x.hideBoat))}
         <label>题字 <input autocomplete="off" maxlength="18" id="inscription" placeholder="${x.style==='plain'?'原片不题字':x.label}" value="${esc(x.caption)}" ${x.style==='plain'?'disabled':''}></label>
         ${button('cam-tools','收起设置','check','paper-btn')}
        </div>`:''}
      <div class="photo-heading"><div class="camera-modes">${options('angle',entry,x.mode)}</div></div>
      <div class="expose-tools">${tool('cam-zoomout','拉远','minus','light')}
       <button class="shutter" data-act="cam-snap" aria-label="拍摄"><i></i></button>
       ${tool('cam-zoomin','拉近','plus','light')}
       <div id="cam-fov">${Math.round(x.fov)}°</div></div>
      <small class="camera-tip">拖动环顾 · 滚轮或双指缩放</small>
      <button class="open-album" data-act="cam-album">${icon('frame',22)} 相册</button>
     </section>`
  }
  refresh(){
    if(this.inMotion)return
    this.stage.canvas.style.filter='none'
    el('screen').innerHTML=this.markup()
    const text=el<HTMLInputElement>('inscription')
    text?.addEventListener('input',()=>this.caption=text.value)
    this.fit()
  }
  adjust(action:string){
    if(this.inMotion||action==='cam-motion'){
      this.movie??=new MotionSession(this)
      this.movie.action(action)
      return
    }
    const [,cmd,param]=action.split('-')
    switch(cmd){
      case 'time':this.timePreset=+param;break
      case 'style':this.style=param as Paper;break
      case 'look':this.look=param as Look;break
      case 'crop':this.crop=param as Crop;break
      case 'size':this.size=Number(param) as 0|1|2;break
      case 'boat':this.hideBoat=false;break
      case 'hide':this.hideBoat=true;break
      case 'pause':this.frozen=!this.frozen;this.festivalLocked=false;break
      case 'grid':this.grid=!this.grid;break
      case 'tools':this.open=!this.open;break
      case 'angle':this.setMode(param as Mode);break
      case 'zoomout':this.zoom(152);break
      case 'zoomin':this.zoom(-152);break
      case 'save':if(this.preview)downloadBlob(this.preview.image,filename(this.preview));return
      case 'more':this.preview=undefined;this.clearPreview();break
      default:return
    }
    this.refresh()
  }
  private async capture() {
    const size=sizes[this.size],stage=this.stage
    const crop=this.frameBox(),viewport=stage.size
    const ratio=size/Math.max(crop.w,crop.h)
    const w=Math.round(crop.w*ratio),h=Math.round(crop.h*ratio)
    const raw=canvas(w,h),g=raw.getContext('2d',{alpha:false})!
    const params=this.shot()
    const factor=crop.h/viewport.h
    const adjusted=2*Math.atan(Math.tan(params.pose!.fov*RAD/2)*factor)/RAD
    params.pose={...params.pose!,fov:adjusted}
    let qualifies=false
    try{
      stage.resolution(w,h)
      stage.lens.snap()
      stage.draw(0,{game:this.v,settings:this.settings,shot:params,freeze:true,festival:this.festival})
      qualifies=this.check(this.spot)
      g.drawImage(stage.canvas,0,0,w,h)
    }finally{
      stage.resolution()
      stage.lens.snap()
    }
    const now=Date.now()
    const print=await develop(raw,this.style,this.look,this.label,this.caption,this.port,this.day,now)
    raw.width=1
    const photo:Frame={...print,label:this.label,note:this.caption,date:now,clock:clockText(this.day),id:idAt(now),place:qualifies?this.spot:-1}
    return photo
  }
  async snap(){
    if(this.busy||this.preview||this.inMotion)return
    this.busy=true
    this.open=false
    try{
      const p=await this.capture()
      this.preview=p;this.previewURL=URL.createObjectURL(p.image)
      this.refresh()
      const saved=await this.album.add(p)
      if(!saved)this.notice('本次相册只在会话内有效，请下载 PNG。','info')
      this.v.takePicture(p.place)
    }catch(e){console.warn('Snapshot unavailable',e);this.notice('照片未能冲印，试试较小尺寸。','info')}
    finally{this.busy=false}
  }
  private clearPreview(){if(this.previewURL)URL.revokeObjectURL(this.previewURL);this.previewURL=''}
  dispose(){
    this.movie?.dispose()
    this.stage.canvas.style.filter='none'
    this.clearPreview();this.stage.lens.snap()
  }
}

export function albumPage(album:Album,items:Frame[],focus=-1){
  album.clearURLs()
  const f=items[focus]
  if(f)return `<section class="print-preview print-full active-pointer"><div class="print-preview-head">
     <strong>${esc(f.label)}</strong><span>${dateText(f.date)} · ${esc(f.clock)} · ${f.width} × ${f.height}</span>
    </div><img src="${album.url(f.image)}" alt="${esc(f.label)}">
    <div class="print-action">${button('album-back','回相册','back','paper-btn')+button('album-save','保存 PNG','save','red-btn')+button('album-delete','移除','close','paper-btn')}</div></section>`
  return `<section class="sheet album">
   ${modalHeader('PERSONAL PRINTS  /  '+items.length,'海上相册','close','frame')}
   <div class="album-binder">
      <div><strong>旅行邮册</strong><span>${items.length?'把原图装订成能翻页的相册':'从本机邮册恢复明信片'}</span></div>
      ${button('album-folio',items.length?'装订与导入':'导入邮册',items.length?'book':'upload','solid-btn')}
    </div>
    <div class="sheet-scroll">${!items.length?`<div class="empty-prints">${icon('camera',52,1.3)}<h3>相机里还有一整卷胶片</h3><p>在海上按 P 或点相机，拍一张属于你的明信片。</p></div>`:`<div class="print-grid">${items.map((f,i)=>`<button data-act="album-${i}"><img src="${album.url(f.thumb)}" alt="${esc(f.label)}"><strong>${esc(f.label)}</strong><span>${dateText(f.date)} · ${esc(f.clock)}</span></button>`).join('')}</div><p class="footnote">进度备份不含相片。换设备前请装订邮册，或单独保存原图。</p>`}</div></section>`
}
