import * as THREE from 'three'
import {createBridge,type Bridge} from '../vessel/bridge/index'
import {touchMode} from '../core/input'
import {createFestival,type Festival,type FestivalMode} from '../festival'
import {createSeascape,getSkyGuide,type Phenomenon,type TidepostSea} from '../sea'
import {createIsland, createIslet, type HarborIsland,type Islet} from '../islands'
import {createVessel,createFauna,createEncounters,type Encounters,type MarineLife,type PostVessel} from '../vessel'
import type {EnvironmentFrame,Quality} from '../contracts'
import {ports,home,relics,type Harbor} from '../content/world'
import {reefs,shores,wonders,isShoal} from '../content/shoals'
import {illuminated,type Settings} from '../core/archive'
import {approach,clamp,distance,local,RAD,mix,smooth,wrap,type Point} from '../core/math'
import {type BoatState} from '../core/navigation'
import {type Voyage} from '../core/voyage'
import {Lens,cover,landing,whaleMark,from, type Eye,type Pose, type Vista} from './lens'
import {Signals} from './signals'
import {retainForRestore} from './recovery'
import {adapterLabel,adapterName,FramePacer,manualBudget,preferredStep,type FrameBudget} from './budget'

export type RenderState={
  game:Voyage|null
  settings:Settings
  shot?: Partial<Vista> & {effect?:Phenomenon;effectStrength?:number;lamps?:number;livery?:number;hideBoat?:boolean;all?:boolean;showItems?:boolean}
  freeze?:boolean
  festival?:{mode:FestivalMode;elapsed:number;strength?:number}
}
const up=new THREE.Vector3(0,1,0)
const scaleVector=new THREE.Vector3()
const queryPoint=new THREE.Vector3()
const eyeDirection=new THREE.Vector3()

export class Stage {
  readonly scene=new THREE.Scene()
  readonly camera=new THREE.PerspectiveCamera(50,1,.14,1600)
  readonly renderer:THREE.WebGLRenderer
  readonly sky=new THREE.HemisphereLight(0xddf1ff,0xdfded4,1.6)
  readonly sun=new THREE.DirectionalLight(0xfff6db,2.5)
  readonly mist=new THREE.FogExp2(0xffe1c3,.0036)
  readonly sea:TidepostSea
  readonly islands:Array<HarborIsland|undefined>=new Array(7)
  readonly skerries:Islet[]=[]
  readonly vessel:PostVessel
  readonly fauna:MarineLife
  readonly encounters:Encounters
  private shoalId=-1
  readonly lens=new Lens()
  readonly signals:Signals
  private festival?:Festival
  private cabin?:Bridge
  readonly lit:number[]=ports.map(p=>p===home?1:0)
  private boatTimer=-10
  private solvedBoard?:readonly number[]
  private lastPhase=''
  private lastLeg=-1
  private lastShadowQuality=''
  private running=false
  private loading=false
  private prefs:Settings
  private vport:{w:number;h:number;dpr:number}={w:0,h:0,dpr:0}
  private maxPixels=Infinity
  private fixedSize=false
  private frame:EnvironmentFrame
  private disabled=false
  private detachRecovery:()=>void
  quality:Quality
  time=5
  age=0
  lightCount=0
  actualRatio=1
  playCamera=true
  visualDt=1/60
  playerPose?:Pose
  get canvas(){return this.renderer.domElement}
  get aspect(){return this.vport.w/this.vport.h||1}
  get size(){return {...this.vport}}
  get sceneDay(){return this.frame.day}
  get environment(){return this.frame}
  get ready(){return this.islands.filter(Boolean).length===ports.length}
  readonly pacer:FramePacer
  readonly adapter:string
  constructor(canvas:HTMLCanvasElement,s:Settings,adaptive=false){
    const compact=adaptive&&(matchMedia('(pointer:coarse)').matches||Math.min(innerWidth,innerHeight)<510)
    this.prefs=s
    this.quality=s.quality
    this.scene.fog=this.mist
    this.renderer=new THREE.WebGLRenderer({
      canvas,alpha:false,antialias:!compact||!s.autoQuality,powerPreference:'high-performance',stencil:false,
      depth:true,failIfMajorPerformanceCaveat:false
    })
    const name=adaptive?adapterName(this.renderer.getContext()):''
    this.adapter=adapterLabel(name)
    this.pacer=new FramePacer(preferredStep(name,compact))
    const start=adaptive&&s.autoQuality?this.pacer.budget:manualBudget(s.quality)
    this.quality=start.quality
    this.detachRecovery=retainForRestore(this.renderer)
    this.renderer.outputColorSpace=THREE.SRGBColorSpace
    this.renderer.toneMapping=THREE.NoToneMapping
    this.renderer.info.autoReset=false
    this.renderer.setClearColor(0xa4d6de)
    this.sea=createSeascape(this.quality,shores)
    this.scene.add(this.sky,this.sun,this.sun.target,this.sea.root)
    this.vessel=createVessel(this.quality)
    this.fauna=createFauna(this.quality)
    this.fauna.setShores(shores)
    this.encounters=createEncounters(this.quality)
    this.scene.add(this.encounters.root)
    this.signals=new Signals(this.quality)
    this.scene.add(this.signals.root,this.vessel.root,this.fauna.root)
    this.loadIsland(6)
    this.frame={time:this.time,dt:0,boat:this.vessel.root.position,yaw:0,day:.715,storm:0,magic:0,speed:0,camera:this.camera}
    this.applyQuality(start.quality,start.pixels)
  }
  private loadIsland(i:number){
    if(this.islands[i])return this.islands[i]!
    const p=ports[i]
    const island=createIsland(p.id,p.radius,this.quality)
    island.root.position.set(p.x,0,p.z)
    island.root.rotation.y=p.yaw
    island.root.userData.reflectBounds=[p.x,p.z,p.radius]
    island.root.visible=false
    this.islands[i]=island
    this.scene.add(island.root)
    const b=this.signals.beacons[i].pole
    b.position.copy(island.lamp).applyAxisAngle(up,p.yaw).add(island.root.position)
    return island
  }
  async populate(tick?:(v:number)=>void) {
    if(this.loading)return
    this.loading=true
    for(let i=0;i<ports.length;i++){
      if(this.disabled)return
      if(!this.islands[i]){
        await new Promise<void>(r=>requestAnimationFrame(()=>r()))
        if(this.disabled)return
        this.loadIsland(i)
      }
      tick?.((i+1)/ports.length)
    }
    for(let i=0;i<reefs.length;i++)this.addReef(i)
    this.loading=false
  }
  private addReef(i:number){
    if(this.skerries[i])return this.skerries[i]
    const p=reefs[i],island=createIslet(p.seed,p.radius,this.quality)
    island.root.position.set(p.x,0,p.z)
    island.root.rotation.y=Math.atan2(-p.x,-p.z)
    island.root.userData.reflectBounds=[p.x,p.z,p.radius]
    island.root.visible=false
    this.scene.add(island.root)
    this.skerries[i]=island
    return island
  }
  setBudget(next:FrameBudget){
    if(next.quality!==this.quality)this.applyQuality(next.quality,next.pixels)
    else if(this.maxPixels!==next.pixels){this.maxPixels=next.pixels;this.fit()}
  }
  get nativePixels(){
    const dpr=Math.min(devicePixelRatio||1,this.quality==='high'?2:1.375)
    return this.vport.w*this.vport.h*dpr*dpr
  }
  applyQuality(q:Quality,pixels=manualBudget(q).pixels){
    if(q!==this.quality){this.cabin?.dispose();this.cabin=undefined}
    this.quality=q
    // Keep gradient overlays in the same compositor pass on constrained GPUs.
    this.canvas.parentElement?.classList.toggle('economy',q!=='high')
    const strong=q==='high'
    this.sea.setQuality(q)
    this.festival?.setQuality(q)
    this.maxPixels=pixels
    const shadows=q!=='low'
    const side=strong?2048:768
    this.sun.castShadow=shadows
    this.renderer.shadowMap.enabled=shadows
    this.renderer.shadowMap.type=THREE.PCFSoftShadowMap
    this.sun.shadow.bias=-.00017
    this.sun.shadow.normalBias=.024
    this.sun.shadow.radius=1.6
    const c=this.sun.shadow.camera
    c.near=.3;c.far=260
    this.sun.shadow.mapSize.set(side,side)
    if(this.sun.shadow.map){
      this.sun.shadow.map.dispose()
      this.sun.shadow.map=null
    }
    if(this.lastShadowQuality&&this.lastShadowQuality!==q){
      this.scene.traverse(node=>{
        const m=(node as THREE.Mesh).material
        if(Array.isArray(m))m.forEach(x=>x.needsUpdate=true)
        else if(m)m.needsUpdate=true
      })
    }
    this.lastShadowQuality=q
    this.fit()
  }
  fit(){
    if(this.fixedSize||this.disabled)return
    const w=Math.max(2,this.canvas.clientWidth||innerWidth),h=Math.max(2,this.canvas.clientHeight||innerHeight)
    const dpr=clamp(Math.min(devicePixelRatio||1,this.quality==='high'?2:1.375,Math.sqrt(this.maxPixels/(w*h))),.08,2)
    this.resize(w,h,dpr)
  }
  private resize(w:number,h:number,dpr:number){
    if(this.vport.w===w&&this.vport.h===h&&this.vport.dpr===dpr)return
    this.actualRatio=dpr
    this.renderer.setPixelRatio(dpr)
    this.renderer.setSize(w,h,false)
    this.vport={w,h,dpr}
  }
  resolution(w=0,h=0){
    if(w&&h){this.fixedSize=true;this.resize(w,h,1)}
    else {this.fixedSize=false;this.fit()}
  }
  private lighting(f:EnvironmentFrame,coverScreen:boolean,game:Voyage|null){
    const light=this.sea.light
    this.sky.color.copy(light.skyLight)
    this.sky.groundColor.copy(light.groundLight)
    this.sky.intensity=light.ambientIntensity
    this.sun.color.copy(light.sunlight)
    this.sun.intensity=light.sunIntensity
    this.mist.density=light.fogDensity
    this.mist.color.copy(light.fogColor)
    // As the boat approaches, keep fine texels on the hull, allowing the
    // camera to take in both a whole village and the postboat at anchor.
    const focus=this.sun.target.position
    focus.set(f.boat.x,1.7,f.boat.z)
    let span=32
    if(coverScreen){
      focus.lerp(scaleVector.set(home.x,7,home.z),.55)
      span=77
    }else if(game?.docked&&game.phase!=='whale'){
      focus.lerp(scaleVector.set(game.docked.x,9,game.docked.z),.69)
      span=51
    }else {
      let dist=100
      let nearest:Harbor|undefined
      for(const p of ports){
        const d=distance(f.boat,p)
        if(d<dist){dist=d;nearest=p}
      }
      if(nearest){
        const weight=smooth((100-dist)/32)
        focus.lerp(scaleVector.set(nearest.x,7,nearest.z),weight*.47)
        span=32+weight*31
      }
    }
    const c=this.sun.shadow.camera
    const texel=span*2/this.sun.shadow.mapSize.x
    focus.x=Math.round(focus.x/texel)*texel;focus.z=Math.round(focus.z/texel)*texel
    if(Math.abs(c.right-span)>.5){
      c.left=c.bottom=-span
      c.right=c.top=span
      c.updateProjectionMatrix()
    }
    this.sun.position.copy(focus).addScaledVector(light.sunDirection,126)
    this.sun.target.updateMatrixWorld()
  }
  private float(b:BoatState,motion:number,dt:number){
    const boat=this.vessel.root,w=this.sea.wave
    const f0=local(b,b.yaw,0,-2.95),a0=local(b,b.yaw,0,2.84)
    const r0=local(b,b.yaw,1.42,0),l0=local(b,b.yaw,-1.42,0)
    const bow=w(f0.x,f0.z),aft=w(a0.x,a0.z),right=w(r0.x,r0.z),left=w(l0.x,l0.z)
    const t=this.time
    const v=clamp(Math.abs(b.speed)/15)
    const y=(bow+aft+right+left)*.25
    const pitch=Math.atan((bow-aft)/5.78)*.86+(.014*Math.cos(t*1.65)+v*.042)*motion
    const roll=Math.atan((right-left)/2.84)*.73+(b.heel+.026*Math.sin(t*1.13))*motion
    boat.position.y=y+.035+v*.044+Math.sin(t*1.77)*.036*motion
    boat.rotation.set(pitch,b.yaw,roll,'YXZ')
    this.vessel.update(t,dt,b.speed,b.rudder,this.sea.light.night,this.frame.storm)
  }
  private actorPose(b:BoatState){
    const a=local(b,b.yaw,.05,5.93)
    const p=local(b,b.yaw,.68,2.43)
    const y=this.vessel.root.position.y
    return {eye:from(a,2.98+y),aim:from(p,2.34+y),fov:this.aspect<1?55:41}
  }
  signal(name:'pet'|'horn'|'stamp',reply?:Point,origin:Point=this.frame.boat){
    this.vessel.signal(name)
    this.cabin?.signal(name)
    if(name==='horn')this.sea.soundHorn(origin,reply)
    if(name==='pet')this.boatTimer=this.time
  }
  breach(center=whaleMark()){this.fauna.breach(center.center.x,center.center.z,center.yaw)}
  kindle(p:Harbor,solution?:readonly number[]){
    this.solvedBoard=solution?.slice()
    this.signals.sparks.fire(this.time+.42,this.signals.beacons[ports.indexOf(p)].pole.position,p.light,1.28)
  }
  find(i:number){
    const r=relics[i]
    this.signals.sparks.fire(this.time,new THREE.Vector3(r.x,.5,r.z),'#ffd270',.66)
  }
  cut(){this.sea.clearEchoes();this.lens.snap();this.lastPhase='';this.boatTimer=-10}
  project(p:Point,y=1.1){
    const v=queryPoint.set(p.x,y,p.z)
    this.camera.getWorldDirection(eyeDirection)
    const behind=eyeDirection.dot(scaleVector.subVectors(v,this.camera.position))<0
    v.project(this.camera)
    return {x:v.x*.5+.5,y:-v.y*.5+.5,behind,visible:!behind&&Math.abs(v.x)<1&&Math.abs(v.y)<1&&Math.abs(v.z)<=1}
  }
  draw(delta:number,state:RenderState) {
    if(this.disabled)return
    const {settings:s,game:v,shot}=state
    const dt=state.freeze?0:clamp(delta,0,.05)
    this.time+=dt;this.age+=dt
    this.visualDt=dt
    this.prefs=s
    const film=shot?.all||false
    const entry=!v&&!film
    const poster=cover(this.age,this.aspect,s.motion)
    const b=shot?.boat??v?.boat??poster.boat
    const f=this.frame
    f.dt=dt;f.time=this.time
    f.day=wrap(shot?.day??v?.day??poster.day)
    f.storm=shot?.storm??v?.wind??poster.storm
    f.magic=shot?.magic??v?.magic??poster.magic
    f.speed=b.speed
    f.yaw=b.yaw
    f.boat.x=b.x;f.boat.z=b.z
    const effect=shot?.effect??v?.phenomenon??'none'
    this.sea.setPhenomenon(effect,shot?.effectStrength??v?.phenomenonStrength??1)
    const petClose=this.time-this.boatTimer<2.25&&Math.abs(b.speed)<.9
    const bridge=this.lens.mode===3&&v?.phase==='sail'&&!shot?.pose&&!(this.lastPhase==='sail'&&petClose)
    const showBoat=!shot?.hideBoat&&!bridge
    this.sea.setHullVisible(showBoat)
    this.sea.update(f)
    this.vessel.root.visible=showBoat
    this.vessel.setLivery(shot?.livery??v?.data.livery??0)
    this.vessel.observe(v&&!shot?{
      camera:this.camera,port:v.docked??v.target??undefined,pets:v.data.pets,home:v.isOpen,
      whale:v.phase==='whale'?v.phaseTime:undefined,still:!s.motion
    }:null)
    this.float(b,Number(s.motion),dt)
    const phase=v?.phase??'cover'
    const change=this.lastPhase!==phase
    let camera=shot?.pose??poster.pose
    if(v&&!shot?.pose){
      if(change){
        if(this.lens.mode===3||phase==='kindle'||phase==='whale'||phase==='receipt'||this.lastPhase==='kindle'||this.lastPhase==='whale'||this.lastPhase==='cover')this.lens.snap()
        else if(phase==='sail'||phase==='berth')this.lens.blend(5.8)
        if(phase==='sail')this.lens.center(b)
        this.boatTimer=-10
      }
      if(v.docked&&v.phase!=='sail'){
        camera=landing(v.docked,v,this.aspect,this.loadIsland(ports.indexOf(v.docked)),s.motion)
      }else {
        const animal=this.time-this.boatTimer
        if(animal<2.25&&Math.abs(b.speed)<.9){
          if(animal<.1)this.lens.snap()
          camera=this.actorPose(b)
        }else{
          if(animal<2.32&&animal>=2.25)this.lens.snap()
          camera=this.lens.chase(v,this.aspect,s,dt,f.boat.y)
        }
      }
    }
    this.playerPose=camera
    this.lastPhase=phase
    this.lens.apply(this.camera,camera,dt,this.aspect)
    this.lighting(f,entry,v)
    const count=shot?.lamps??(v?illuminated(v.data):7)
    this.lightCount=count
    const viewRange=this.quality==='low'?330:this.quality==='medium'?462:565
    for(let i=0;i<ports.length;i++){
      const p=ports[i]
      const lit0=entry&&i!==6?0:i<count?1:0
      const lit=phase==='kindle'&&p===v?.docked?
        smooth((v.phaseTime-.18)/.72):lit0
      this.lit[i]=lit
      const show=entry?i===6:distance(this.camera.position,p)<viewRange
      if(!show){if(this.islands[i])this.islands[i]!.root.visible=false;continue}
      const isle=this.loadIsland(i)
      isle.root.visible=true
      if('setDistance' in isle&&typeof isle.setDistance==='function')isle.setDistance(distance(this.camera.position,p),this.quality,this.camera.fov)
      const firing=!shot&&phase==='kindle'&&p===v?.docked
      isle.onKindle?.(firing?v!.phaseTime:-1,!s.motion,firing?this.solvedBoard:undefined)
      isle.update(f.time,dt,this.sea.light.night,lit,f.storm)
    }
    for(let i=0;i<reefs.length;i++){
      const p=reefs[i],dist=distance(this.camera.position,p)
      if(entry||dist>viewRange*.78){if(this.skerries[i])this.skerries[i].root.visible=false;continue}
      const reef=this.addReef(i)
      reef.root.visible=true
      reef.setDistance(dist,this.quality,this.camera.fov)
      reef.update(f.time,dt,this.sea.light.night,(film||v?.data.reefs.includes(i))?1:0,f.storm)
    }
    const spot=v?.wonderSpot
    if(spot&&isShoal(spot.id)){
      if(this.shoalId!==v!.wonder){
        this.encounters.show(spot.id,spot.x,spot.z,-1.34)
        this.shoalId=v!.wonder
      }
    }else if(this.shoalId!==-1){this.encounters.hide();this.shoalId=-1}
    this.encounters.update(f,this.sea.wave)
    this.fauna.update(f,this.sea.wave)
    this.signals.update(f,v,this.sea.wave,this.sea.light.night,this.lit,s.guidance,!shot||!!shot.showItems)
    if(state.festival&&state.festival.mode!=='off'){
      if(!this.festival){this.festival=createFestival(this.quality);this.scene.add(this.festival.root)}
      this.festival.update(f,this.sea.wave,state.festival.mode,state.festival.elapsed,state.festival.strength)
    }else if(this.festival?.root.visible)this.festival.update(f,this.sea.wave,'off',0)
    this.renderer.info.reset()
    this.renderer.render(this.scene,this.camera)
    if(bridge&&v){
      this.cabin??=createBridge(this.renderer,this.quality)
      this.cabin.draw(f,b,{motion:s.motion,livery:v.data.livery,night:this.sea.light.night,touch:touchMode(s)})
    }else if(this.cabin&&this.lens.mode!==3){
      this.cabin.dispose();this.cabin=undefined
    }
  }
  dispose(){
    this.cabin?.dispose();this.cabin=undefined
    this.disabled=true
    for(const island of this.islands)island?.dispose()
    for(const reef of this.skerries)reef?.dispose()
    this.fauna.dispose();this.encounters.dispose();this.vessel.dispose();this.sea.dispose()
    this.signals.dispose();this.festival?.dispose()
    this.sun.shadow.dispose()
    this.detachRecovery()
    this.renderer.dispose()
  }
}
