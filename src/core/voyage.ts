import { addOnce, type Save } from './archive'
import { approach, bearing, clamp, distance, local, mix, shift, smooth, wrap, type Point } from './math'
import { advanceBoat, calm, createBoatState, makeCourse, nearestPort, portCourse, safePoint, steerAuto, within, type BoatState, type Course, type Helm } from './navigation'
import {daylight, departure, distances, EDGE, home, liveries, ports, previous, relics, type Harbor} from '../content/world'
import {isShoal, reefs, wonders, type Miracle, type Wonder} from '../content/shoals'

export type Phase='sail'|'berth'|'puzzle'|'kindle'|'stamp'|'letter'|'whale'|'receipt'|'ending'
export type Mark='port'|'reef'|'relic'|'wonder'|'pin'
export type Destination={kind:Mark; index:number; name:string; point:Point}
export type SailEvent=
  |{type:'bump'|'arrive'|'whale'|'bell'|'pet'|'horn'|'leaving'|'checkpoint'|'autoOff'|'edge'|'end'|'stamp'}
  |{type:'phase'; phase:Phase}
  |{type:'reef'|'find'|'wonder'|'livery'|'discover'|'photo'; index:number}
  |{type:'nav'; to:Destination; automatic:boolean}
  |{type:'alert'; text:string}
export function destination(kind:Mark,index=0,point?:Point):Destination {
  switch(kind) {
    case 'port':{const p=ports[index];return {kind,index,name:p.name,point:p.dock}}
    case 'reef':{const p=reefs[index];return {kind,index,name:p.name,point:local(p,Math.atan2(-p.x,-p.z),0,p.radius+13)}}
    case 'wonder':{const p=wonders[index];return {kind,index,name:p.name,point:isShoal(p.id)?local(p,0,0,22):{x:p.x,z:p.z}}}
    case 'relic':{const p=relics[index];return {kind,index,name:p.name,point:{x:p.x,z:p.z}}}
    default:return {kind:'pin',index:0,name:'自定航标',point:safePoint(point??{x:0,z:0},5.5)}
  }
}
export function resumePhase(s:Save):Phase {
  return s.stage==='lit'?'stamp':s.stage==='stamped'?'letter':s.stage==='opened'?'receipt':s.stage==='end'?'ending':'sail'
}

export class Voyage {
  boat:BoatState
  phase:Phase
  phaseTime=0
  clock=0
  wind=0
  magic=0
  desiredDay=0
  actualDay=0
  passage=0
  docked:Harbor|null=null
  guide:Destination|null=null
  course:Course|null=null
  private autoStuck=0
  private idleHorn=0
  private lastBump=-10
  private lastPet=-10
  private edgeWarned=false
  private lastPinTime=-10
  private lastShallows=-10
  private lastSave=0
  private transition=0
  private magnet:Point|null=null
  nearbyReef=-1
  wonder=-1
  wonderStrength=0
  replay=false
  tides:'story'|'cycle'|'fixed'='story'
  freeWeather=0
  effect:Miracle|'none'='none'
  emit:(event:SailEvent)=>void=()=>{}

  constructor(public data:Save){
    this.boat=createBoatState(data.boat,data.boat.yaw)
    this.phase=resumePhase(data)
    this.desiredDay=this.actualDay=data.day
    if(this.phase!=='sail') this.docked=this.target??home
    if(data.leg===7)this.tides='cycle'
    else {
      const p=clamp((data.day-daylight[data.leg])/(daylight[data.leg+1]-daylight[data.leg]))
      // Inverse cubic smoothstep. Reopening a save must not advance the sun.
      this.passage=.5-Math.sin(Math.asin(1-2*p)/3)
    }
    this.guide=this.storyTarget()
  }
  get day(){return wrap(this.actualDay)}
  get target(){return this.data.leg<7?ports[this.data.leg]:null}
  get near(){const p=nearestPort(this.boat);return within(this.boat,p)?p:null}
  get goalDistance(){return this.guide?distance(this.boat,this.guide.point):Infinity}
  get guidedPoint(){return this.course?.stops[this.course.index]??this.guide?.point}
  get isOpen(){return this.data.leg>=7}
  get wonderSpot():Wonder|undefined{return wonders[this.wonder]}
  get phenomenon():Miracle|'none'{
    const id=this.wonderSpot?.id
    return this.tides==='fixed'&&this.effect!=='none'?this.effect:id&&!isShoal(id)?id:this.effect
  }
  get phenomenonStrength(){
    if(this.tides==='fixed'&&this.effect!=='none')return 1
    return this.wonderSpot?this.wonderStrength:1
  }
  get naturalMagic(){return smooth((this.day-.706)*13)*smooth((1-this.day)*26)+smooth((.28-this.day)*10)}
  storyTarget(){return this.target?destination('port',this.data.leg):null}
  sync(){
    const {x,z,yaw}=this.boat
    this.data.boat={x,z,yaw}
    return this.data
  }
  private event(e:SailEvent){this.emit(e)}
  private setPhase(phase:Phase) {
    this.phase=phase;this.phaseTime=0
    this.sync()
    this.event({type:'phase',phase})
  }
  private mark(){this.sync();this.lastSave=this.clock;this.event({type:'checkpoint'})}
  setCourse(to:Destination|null,automatic:boolean,silent=false) {
    if(this.phase!=='sail')return
    this.guide=to
    this.course=to&&automatic?(to.kind==='port'?portCourse(this.boat,ports[to.index]):makeCourse(this.boat,to.point)):null
    this.autoStuck=0
    this.magnet=null
    if(!silent&&to)this.event({type:'nav',to,automatic})
  }
  togglePilot() {
    if(this.phase!=='sail')return
    if(this.course){this.cancelPilot();return}
    const to=this.guide??this.storyTarget()
    if(to)this.setCourse(to,true)
    else this.event({type:'alert',text:'先在海图上标出想去的地方'})
  }
  cancelPilot(silent=false) {
    if(this.course&&!silent)this.event({type:'autoOff'})
    this.course=null;this.magnet=null
  }
  recall(){
    this.cancelPilot(true)
    const p=this.target?previous(this.data.leg):nearestPort(this.boat)
    const pos=local(p,p.yaw,0,p.radius+31)
    this.boat=createBoatState(pos,this.target?bearing(pos,this.target.approach):p.yaw+Math.PI)
    this.guide=this.storyTarget();this.lastShallows=this.clock
    this.mark()
    this.event({type:'alert',text:'拖船已将鹭鸶号送回'+p.name})
  }
  horn(){
    if(this.clock<this.idleHorn||this.phase!=='sail')return
    this.idleHorn=this.clock+1.12
    this.event({type:'horn'})
    this.data.horns++
    const i=this.nearbyReef
    if(i>=0&&addOnce(this.data.reefs,i)){
      this.mark()
      this.event({type:'reef',index:i})
    }
  }
  pet(){
    if(this.clock-this.lastPet<1.1)return
    this.lastPet=this.clock
    this.data.pets++
    this.event({type:'pet'})
  }
  takePicture(spot=-1){
    this.data.frames++
    if(spot>=0 && spot===this.wonder && addOnce(this.data.photos,spot))this.event({type:'photo',index:spot})
    this.mark()
  }
  paint(index:number){
    if(index<0||index>=liveries.length||!Number.isInteger(index))return false
    if(this.data.relics.length<liveries[index].count)return false
    this.data.livery=index
    this.mark()
    return true
  }
  dock(p:Harbor){
    if(this.phase!=='sail'||!within(this.boat,p))return false
    this.cancelPilot(true)
    this.docked=p
    this.boat=createBoatState(p.dock,p.yaw)
    this.replay=false
    addOnce(this.data.visited,ports.indexOf(p))
    if(this.target===p){
      this.passage=1
      this.desiredDay=this.data.day=daylight[this.data.leg+1]
    }
    this.setPhase('berth')
    this.event({type:'arrive'})
    return true
  }
  startPuzzle(){
    if(this.phase!=='berth'||!this.docked)return false
    this.replay=this.docked!==this.target
    if(this.replay&&ports.indexOf(this.docked)>=this.data.leg)return false
    this.setPhase('puzzle')
    return true
  }
  quitPuzzle(){
    if(this.phase!=='puzzle')return
    this.replay=false
    this.setPhase('berth')
  }
  solved(assisted:boolean){
    if(this.phase!=='puzzle'||!this.docked)return
    const i=ports.indexOf(this.docked)
    if(assisted)addOnce(this.data.assisted,i)
    else addOnce(this.data.solved,i)
    if(!this.replay)this.data.stage='lit'
    this.setPhase('kindle')
    this.event({type:'bell'})
  }
  finishKindle(){
    if(this.phase!=='kindle')return
    if(this.replay){
      this.replay=false
      this.setPhase('berth')
    }else this.setPhase('stamp')
  }
  stamp(){
    if(this.phase!=='stamp')return
    this.data.stage='stamped'
    this.setPhase('letter')
    this.event({type:'stamp'})
  }
  read(){
    if(this.phase!=='letter')return
    if(this.docked?.id==='whale'){
      this.setPhase('whale')
      this.event({type:'whale'})
    }else this.receipt()
  }
  receipt(){
    if(this.phase!=='letter'&&this.phase!=='whale')return
    this.data.stage='opened'
    this.setPhase('receipt')
  }
  depart(){
    if(this.phase!=='berth'&&this.phase!=='receipt'&&this.phase!=='ending')return
    const finishedLetter=this.phase==='receipt'
    if(finishedLetter){
      this.data.leg++
      this.passage=0
      if(this.data.leg>=7){
        this.data.stage='end'
        this.tides='cycle'
        this.setPhase('ending')
        this.event({type:'end'})
        return
      }
    }
    if(!this.docked)return
    this.data.stage='sailing'
    const p=this.docked
    const pos=local(p,p.yaw,0,p.radius+31)
    const goal=this.target?.approach
    const yaw=goal?bearing(pos,goal):p.yaw+Math.PI
    this.boat=createBoatState(pos,yaw)
    this.guide=this.storyTarget()
    if(!finishedLetter && this.target===p)this.boat.yaw=p.yaw+Math.PI
    this.magnet=null
    this.transition=2.4
    this.docked=null
    this.setPhase('sail')
    this.event({type:'leaving'})
  }
  private pickup(){
    const b=this.boat
    for(const r of relics) if(!this.data.relics.includes(r.index)&&distance(b,r)<8.25){
      this.data.relics.push(r.index)
      if(this.guide?.kind==='relic'&&this.guide.index===r.index)this.reachedPin()
      this.event({type:'find',index:r.index})
      const paint=liveries.findIndex(l=>l.count===this.data.relics.length)
      if(paint>=0)this.event({type:'livery',index:paint})
      this.mark()
    }
    this.nearbyReef=reefs.findIndex(p=>distance(b,p)<p.radius+36)
    let candidate=wonders.findIndex(p=>distance(b,p)<65)
    if(this.wonder>=0 && candidate!==this.wonder && this.wonderStrength>.01) {
      this.wonderStrength=approach(this.wonderStrength,0,2.4,1/60)
      return
    }
    this.wonder=candidate
    if(candidate<0){this.wonderStrength=0;return}
    const d=distance(b,wonders[candidate])
    if(d<44&&addOnce(this.data.wonders,candidate)){
      this.event({type:'wonder',index:candidate})
      this.mark()
    }
  }
  private reachedPin(){
    this.boat.speed*=.15
    const to=this.guide
    this.cancelPilot(true)
    if(to && to.kind!=='port'){
      if(this.clock-this.lastPinTime>1 && to.kind==='pin')this.event({type:'alert',text:'已抵达自定航标'})
      this.lastPinTime=this.clock
      this.guide=this.storyTarget()
    }
  }
  private timeOfDay(dt:number){
    if(this.tides==='story'&&this.target){
      const i=this.data.leg
      const reached=1-distance(this.boat,this.target.dock)/distances[i]
      this.passage=Math.max(this.passage,clamp(reached))
      this.data.day=this.desiredDay=mix(daylight[i],daylight[i+1],smooth(this.passage))
    }else if(this.tides==='cycle') {
      this.desiredDay=wrap(this.desiredDay+dt/840)
      this.data.day=this.desiredDay
    }
    const spot=this.wonderSpot
    if(spot){
      const strength=smooth((63-distance(this.boat,spot))/29)
      this.wonderStrength=approach(this.wonderStrength,strength,1.5,dt)
    }
    let to=this.desiredDay
    if(spot&&this.tides!=='fixed'){
      const offset=wrap(spot.time-to+.5)-.5
      to+=offset*this.wonderStrength
    }
    const diff=wrap(to-this.actualDay+.5)-.5
    this.actualDay=wrap(this.actualDay+diff*(1-Math.exp(-1.15*dt)))
    const storyStorm=this.data.leg===4?Math.sin(this.passage*Math.PI)**2*.74:this.data.leg===1?Math.sin(this.passage*Math.PI)**2*.29:0
    const wind=this.tides==='story'?storyStorm:this.freeWeather
    this.wind=approach(this.wind,wind*(this.tides==='fixed'?1:1-this.wonderStrength*.9),.8,dt)
    this.magic=clamp(this.naturalMagic*(.63+.35*Number(this.data.leg>=3))*(1-.7*this.wind))
  }
  private steer(dt:number,input:Helm) {
    const b=this.boat
    const manual=input.throttle!==0||input.steer!==0||input.brake
    if(manual&&(this.course||this.magnet))this.cancelPilot()
    this.transition=Math.max(0,this.transition-dt)
    if(this.magnet&&!manual){
      b.speed=approach(b.speed,0,10,dt)
      if(Math.abs(b.speed)<.03)b.speed=0
    }
    const helm=this.course?steerAuto(b,this.course):input
    const prevSpeed=b.speed
    const result=advanceBoat(b,helm,dt,this.wind)
    this.data.distance+=result.meters
    if(result.touch&&Math.abs(prevSpeed)>2 && this.clock-this.lastBump>3){
      this.lastBump=this.clock;this.event({type:'bump'})
    }
    if(this.course){
      this.autoStuck=result.touch?this.autoStuck+dt:Math.max(0,this.autoStuck-dt*.1)
      if(this.autoStuck>.62) this.setCourse(this.guide,true,true)
      if(this.guide?.kind==='port'){
        const p=ports[this.guide.index]
        if(within(b,p)&&this.goalDistance<10.4){
          this.cancelPilot(true)
          this.magnet=p.dock
          this.event({type:'arrive'})
        }
      }else if(this.goalDistance<4.7)this.reachedPin()
    }
    if(this.guide?.kind==='pin' && this.goalDistance<4.7)this.reachedPin()
    const far=Math.hypot(b.x,b.z)>EDGE-23
    if(far&&!this.edgeWarned){this.edgeWarned=true;this.event({type:'edge'})}
    else if(!far)this.edgeWarned=false
    const p=nearestPort(b)
    if(distance(b,p.dock)<55){
      const idx=ports.indexOf(p)
      if(addOnce(this.data.visited,idx))this.event({type:'discover',index:idx})
    }
    this.pickup()
    if(this.clock-this.lastSave>5)this.mark()
  }
  update(dt:number,input:Helm=calm()){
    if(!Number.isFinite(dt)||dt<=0)return
    dt=Math.min(dt,.12)
    this.clock+=dt;this.phaseTime+=dt;this.data.seconds+=dt
    if(this.phase==='sail') {
      const n=Math.max(1,Math.ceil(dt*60))
      for(let i=0;i<n;i++)this.steer(dt/n,input)
    }
    if(this.phase==='kindle'&&this.phaseTime>=3.45)this.finishKindle()
    else if(this.phase==='whale'&&this.phaseTime>=8.5)this.receipt()
    this.timeOfDay(dt)
  }
}
