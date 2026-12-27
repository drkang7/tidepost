import { Matrix4, Vector3, type Camera, type Group } from 'three'
import { catOrigin } from './cabin'
import { clamp, mix, step } from './model'
import type { Signal } from './signals'

interface Place {readonly x:number;readonly z:number}
/** These are observed inputs. The kitten neither owns the camera nor updates
 * the save, and can be used without the game shell in a title scene. */
export interface CompanionView {
  readonly camera:Camera
  readonly port?:Place&{readonly radius?:number;readonly dock?:Place}
  readonly pets:number
  readonly home:boolean
  /** Seconds since the start of the whale shot, when one is active. */
  readonly whale?:number
  readonly still?:boolean
}
type Activity='idle'|'rest'|'wake'|'shore'|'flinch'|'cower'|'watch'|'greet'
export interface CompanionPose {
  activity:Activity
  sleep:number
  stretch:number
  welcome:number
  companionYaw:number
  companionPitch:number
  brace:number
  shore:number
  bearing:number
  flinch:number
  hide:number
  peek:number
  blink:number
  wink:number
  trust:number
  nudge:number
  knead:number
  busy:number
}
const resting=():CompanionPose=>({
  activity:'idle',sleep:0,stretch:0,welcome:0,companionYaw:0,companionPitch:.247,brace:0,
  shore:0,bearing:0,flinch:0,hide:0,peek:0,
  blink:0,wink:0,trust:0,nudge:0,knead:0,busy:0,
})
const pulse=(time:number,a:number,b:number,c:number,d:number)=>step(a,b,time)*(1-step(c,d,time))
function ease(x:number,y:number,k:number,dt:number){
  const result=mix(x,y,1-Math.exp(-dt*k))
  return Math.abs(result-y)<.00013?y:result
}

/** A small, local memory of what 邮票 last saw. Timers live in simulation
 * seconds, with distinct enter/exit distances to avoid turning at every wave. */
export class Companion {
  private view:CompanionView|null=null
  private pose=resting()
  private inverse=new Matrix4()
  private at=new Vector3()
  private point=new Vector3()
  private harbourX=Infinity
  private harbourZ=Infinity
  private range=Infinity
  private atDock=false
  private welcomed=false
  private attentionAge=120
  private side=1
  private away=0
  private present=0
  private quiet=0
  private asleep=false
  private restingAlone=false
  private napSeconds=0
  private wakeAge=120
  private callAge=120
  private petAge=120
  private petCount=0
  private previous=-1
  constructor(private readonly deck:Group){}
  observe(view:CompanionView|null) {
    if(!view||view.still){
      if(this.view)this.reset()
      this.view=null
      return
    }
    this.view=view
  }
  signal(kind:Signal){
    this.callAge=0
    if(kind==='pet')this.petAge=0
  }
  private reset(){
    this.pose=resting()
    this.harbourX=this.harbourZ=this.range=Infinity
    this.atDock=this.welcomed=this.asleep=this.restingAlone=false
    this.away=this.present=this.quiet=this.napSeconds=0
    this.petCount=0;this.previous=-1
    this.attentionAge=this.wakeAge=this.callAge=this.petAge=120
  }
  private visible(camera:Camera) {
    const p=this.at.set(catOrigin[0],catOrigin[1]+.517,catOrigin[2]).applyMatrix4(this.deck.matrixWorld)
    const d=p.distanceToSquared(this.point.setFromMatrixPosition(camera.matrixWorld))
    p.project(camera)
    // A long lens may still be a close-up, so only treat a distant camera as
    // absent when objects are very small on screen.
    const size=camera.projectionMatrix.elements[5]/Math.sqrt(Math.max(.001,d))
    const edge=this.present>.1?1.081:.984
    return size>.028&&p.z>=-1&&p.z<=1&&Math.abs(p.x)<edge&&Math.abs(p.y)<edge
  }
  private noticePort(port:CompanionView['port'],speed:number,dt:number) {
    const pose=this.pose
    if(!port){
      this.harbourX=this.harbourZ=this.range=Infinity
      this.atDock=this.welcomed=false
      this.attentionAge=120
      return 0
    }
    const boat=this.deck.position,goal=port.dock??port
    const distance=Math.max(0,Math.hypot(goal.x-boat.x,goal.z-boat.z)-(port.dock?0:port.radius??0))
    if(port.x!==this.harbourX||port.z!==this.harbourZ){
      this.harbourX=port.x;this.harbourZ=port.z;this.range=Infinity
      this.atDock=this.welcomed=false;this.attentionAge=120
    }
    if(distance>63){
      this.welcomed=this.atDock=false
      this.attentionAge=120
    }
    const closer=this.range-distance>.0006
    this.range=distance
    if(distance>48)return 0
    this.point.set(port.x,boat.y,port.z).applyMatrix4(this.inverse)
    const dx=this.point.x-catOrigin[0],dz=this.point.z-catOrigin[2]
    if(!this.welcomed&&distance<39&&((closer&&speed>.43)||distance<8)) {
      this.welcomed=true;this.attentionAge=0
      this.side=dx<0?-1:1
    }
    if(!this.atDock&&distance<6.8) {
      if(this.welcomed&&this.attentionAge>4.37)this.attentionAge=.197
      this.atDock=true
    }
    if(!this.welcomed)return 0
    let angle=Math.atan2(dx,dz)
    // A destination directly forward lies behind the seated cat. Choose
    // one shoulder and stay there through tiny rudder corrections.
    if(dz<0&&Math.abs(dx)<Math.abs(dz)*.67)angle=this.side*Math.abs(angle)
    const aim=clamp(angle,-2.827,2.827)
    pose.bearing=ease(pose.bearing,aim,6.73,dt)
    const follow=pulse(this.attentionAge,.04,.538,2.649,4.726)
    const moving=closer&&!this.atDock?.486*step(.23,2.93,speed):0
    return Math.max(follow,moving)*(1-step(39,48,distance))
  }
  update(time:number,delta:number,speed:number,turn:number,night:number,wind:number):CompanionPose|null {
    const view=this.view
    if(!view)return null
    if(delta<=0||!Number.isFinite(delta))return this.pose
    if(this.previous>=0&&time+.1<this.previous)this.reset()
    this.previous=time
    const dt=clamp(delta,0,.125)
    this.wakeAge+=dt;this.attentionAge+=dt;this.callAge+=dt;this.petAge+=dt
    const p=this.pose
    const taps=Number.isFinite(view.pets)?Math.max(0,Math.floor(view.pets)):0
    this.petCount=taps
    p.trust=clamp(.864*(1-Math.exp(-this.petCount*.168))+(view.home?.136:0))
    this.deck.updateWorldMatrix(true,false)
    this.inverse.copy(this.deck.matrixWorld).invert()
    const seen=this.visible(view.camera)
    if(seen){
      // Look up at the returning player. Angles stay inside the comfortable
      // range of a kitten's neck, even when a camera orbits past the bow.
      this.point.setFromMatrixPosition(view.camera.matrixWorld).applyMatrix4(this.inverse)
      const x=this.point.x-catOrigin[0],z=this.point.z-catOrigin[2]
      const pitch=Math.atan2(this.point.y-catOrigin[1]-.588,Math.hypot(x,z))
      const yaw=Math.atan2(x,z)
      p.companionYaw=ease(p.companionYaw,clamp(yaw,-.991,.991),5.83,dt)
      p.companionPitch=ease(p.companionPitch,clamp(pitch,-.071,.622),5.83,dt)
    }
    this.away=seen?0:this.away+dt;this.present=seen?this.present+dt:0
    const rush=Math.abs(speed)
    const event=Number.isFinite(view.whale)?view.whale!:120
    const whale=event>=0&&event<7.321
    const call=1-step(1.13,2.568,this.callAge)
    const dock=this.noticePort(view.port,rush,dt)
    p.brace=ease(p.brace,step(.511,.981,wind)*(1-call)*(whale?0:1),3.873,dt)
    p.shore=ease(p.shore,whale?0:dock*(1-call),call>.1?11.87:6.11,dt)
    const stirred=whale||this.callAge<2.519||dock>.199||wind>.743||Math.abs(turn)>.583
    const calm=!stirred&&rush<.719
    this.quiet=calm?this.quiet+dt:0
    if(this.asleep) {
      this.napSeconds+=dt
      const noticed=this.restingAlone&&this.present>.831+.397*p.trust
      const alarm=stirred||rush>8.86||(!this.restingAlone&&rush>1.637)
      if(alarm||noticed||(seen&&this.napSeconds>15.13+night*8.31)){
        this.asleep=false;this.quiet=0
        if(this.callAge>1.471&&!whale)this.wakeAge=0
      }
    }else if(this.wakeAge>5.14&&!stirred&&
      ((this.away>7.947&&rush<6.718)||this.quiet>28.14-9.37*night-2.634*p.trust)){
      this.asleep=true;this.napSeconds=0;this.restingAlone=!seen
    }
    p.sleep=ease(p.sleep,this.asleep?1:0,this.asleep?1.17:stirred?13.712:3.281,dt)
    p.stretch=pulse(this.wakeAge,.17,.571,.812,1.558)*(1-call)
    p.welcome=pulse(this.wakeAge,.473,1.167,1.911,3.219)*(1-call)
    // The first movement of air precedes the breach. A moment of curiosity
    // at the apex gives way to the second splash and a watchful recovery.
    const whaleWeight=(1-call)*(1-.216*p.trust)
    p.flinch=(pulse(event,1.041,1.177,1.208,1.394)+.53*pulse(event,4.487,4.639,4.692,4.874))*whaleWeight
    p.hide=(pulse(event,1.214,1.591,2.233,3.222)+.893*pulse(event,4.591,4.892,5.167,5.953))*whaleWeight
    p.peek=Math.max(pulse(event,.213,.761,.972,1.407),pulse(event,2.256,3.026,4.064,4.601),
      .814*pulse(event,5.138,5.984,6.323,7.274))*(1-call)
    const familiar=this.petCount%4
    p.nudge=pulse(this.petAge,.213,.621,1.11,1.863)*p.trust*(familiar===2?1:.276)
    p.knead=pulse(this.petAge,.226,.633,1.387,1.953)*p.trust*(familiar===0||familiar===3?1:.109)
    const trustBlink=familiar===1?0:pulse(this.petAge,1.773,2.098,2.227,2.671)*step(.281,.737,p.trust)
    p.blink=Math.max(step(.27,.91,p.sleep),trustBlink,pulse(this.wakeAge,.337,.582,.721,.999),
      pulse(event,1.145,1.292,1.484,1.652),pulse(event,4.594,4.716,4.891,5.249))
    p.wink=pulse(this.wakeAge,.048,.211,.302,.479)*(1-call)
      -.913*pulse(event,1.843,2.106,2.287,2.659)*whaleWeight
      +pulse(this.petAge,1.936,2.087,2.216,2.473)*p.trust*(familiar===1?.78:0)
    p.busy=Math.max(p.sleep,p.shore,p.welcome,p.stretch,p.flinch,p.hide,p.peek,call,p.brace)
    p.activity=call>.1?'greet':p.flinch>.13?'flinch':p.hide>.31?'cower':p.peek>.21?'watch':
      p.sleep>.37?'rest':p.stretch>.04||p.welcome>.07?'wake':p.shore>.2?'shore':'idle'
    return p
  }
}
