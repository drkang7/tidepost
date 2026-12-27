import * as THREE from 'three'
import { bearing, clamp, distance, local, lerpPoint, rng, smooth, TAU, type Point } from '../core/math'
import { type Stage } from '../view/stage'
import { centreRatio, dockTolerance, type Run, type RunRecord } from './race'
import { ghostAt } from './trace'
import type { Gate, Track } from './tracks'

const cream=0xffebc5, coral=0xd4452c, jade=0x008a83, gold=0xffbe43, navy=0x123a43
const white=0xfffce7, halo=0xffd475, brass=0xb77527
type V=[number,number,number]

/** Static pieces share a single vertex-colour mesh per buoy. */
class Parts {
  positions:number[]=[]
  colours:number[]=[]
  private put(a:THREE.Vector3,colour:THREE.Color) {
    this.positions.push(a.x,a.y,a.z)
    this.colours.push(colour.r,colour.g,colour.b)
  }
  add(g:THREE.BufferGeometry,c:number,p:V,rotation:V=[0,0,0]) {
    const col=new THREE.Color(c)
    const a=new THREE.Vector3()
    const pos=g.getAttribute('position'),index=g.getIndex()
    const transform=new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...rotation))
    transform.setPosition(...p)
    for(let i=0;i<(index?.count??pos.count);i++){
      a.fromBufferAttribute(pos,index?index.getX(i):i).applyMatrix4(transform)
      this.put(a,col)
    }
    g.dispose()
  }
  tri(a:V,b:V,c:V,ink:number) {
    const col=new THREE.Color(ink)
    for(const pt of [a,b,c])this.put(new THREE.Vector3(...pt),col)
  }
  cylinder(y:number,top:number,bottom:number,h:number,c:number,n=12) {
    this.add(new THREE.CylinderGeometry(top,bottom,h,n),c,[0,y,0])
  }
  geometry() {
    const g=new THREE.BufferGeometry()
    g.setAttribute('position',new THREE.Float32BufferAttribute(this.positions,3))
    g.setAttribute('color',new THREE.Float32BufferAttribute(this.colours,3))
    g.computeVertexNormals()
    g.computeBoundingSphere()
    return g
  }
}
function beacon(c:number) {
  const b=new Parts()
  b.cylinder(-.18,1.13,.71,.66,navy,16)
  b.cylinder(.34,.73,1.132,.62,c,16)
  b.cylinder(.22,1.074,1.13,.13,cream,16)
  b.cylinder(.71,.782,.81,.151,navy)
  b.cylinder(.829,.679,.754,.121,brass)
  b.cylinder(1.26,.418,.612,.88,cream)
  b.cylinder(1.49,.453,.498,.23,c)
  b.cylinder(1.78,.541,.506,.192,c)
  b.cylinder(3.87,.107,.24,4.23,cream,10)
  for(let i=0;i<4;i++){
    const rad=.243-i*.031
    b.cylinder(2.29+i*.965,rad-.017,rad,.54,c,10)
  }
  b.cylinder(5.941,.428,.159,.294,brass)
  b.cylinder(6.19,.441,.481,.186,navy)
  b.cylinder(6.535,.288,.298,.592,0xffcb6e)
  for(let i=0;i<4;i++){
    b.add(new THREE.CylinderGeometry(.031,.031,.604,6),navy,[.302*Math.cos(i*TAU/4),6.545,.302*Math.sin(i*TAU/4)])
  }
  b.cylinder(6.963,.155,.474,.313,c)
  b.cylinder(7.357,.049,.065,.574,navy)
  b.add(new THREE.SphereGeometry(.116,8,6),gold,[0,7.72,0])
  for(let i=0;i<4;i++){
    const a=i*TAU*.25
    b.add(new THREE.TorusGeometry(.235,.056,5,12),navy,[Math.sin(a),.418,Math.cos(a)],[0,a,0])
  }
  return b.geometry()
}
function festoon(finish:boolean) {
  const g=new Parts()
  const h=(x:number)=>6.571+x*x*.97
  const n=finish?20:14
  for(let i=0;i<n;i++){
    const a=-1+2*i/n,b=a+2/n
    g.tri([a,h(a),0],[b,h(b),0],[a,h(a)+.063,0],navy)
    g.tri([b,h(b),0],[a,h(a)+.063,0],[b,h(b)+.063,0],navy)
    if(finish) {
      for(let j=0;j<2;j++) {
        const hi=-j*.55,lo=hi-.55
        const colour=(i+j)%2===0?navy:white
        g.tri([a,h(a)+hi,0],[b,h(b)+hi,0],[a,h(a)+lo,0],colour)
        g.tri([b,h(b)+hi,0],[a,h(a)+lo,0],[b,h(b)+lo,0],colour)
      }
    } else {
      const left=a+.023,right=b-.024
      const ink=([coral,cream,jade,gold,cream] as const)[i%5]
      g.tri([left,h(left),0],[right,h(right),0],[(left+right)/2,h((a+b)/2)-.954,-.208],ink)
    }
  }
  return g.geometry()
}
function ghostGeometry() {
  const g=new Parts()
  const plan=new THREE.Shape()
  plan.moveTo(-.974,-3.04)
  plan.lineTo(-1.325,-1.78);plan.lineTo(-1.26,.98)
  plan.quadraticCurveTo(-1.1,2.685,0,3.41)
  plan.quadraticCurveTo(1.1,2.685,1.26,.98)
  plan.lineTo(1.325,-1.78);plan.lineTo(.974,-3.04)
  plan.closePath()
  const hull=new THREE.ExtrudeGeometry(plan,{depth:1.29,steps:1,bevelEnabled:true,bevelSize:.117,bevelThickness:.14,bevelSegments:1,curveSegments:6})
  g.add(hull,white,[0,-.24,0],[-Math.PI/2,0,0])
  g.add(new THREE.BoxGeometry(1.948,1.85,2.21),cream,[0,2.02,.02])
  g.add(new THREE.BoxGeometry(2.28,.193,2.43),white,[0,3.052,.02])
  for(let i=-1;i<=1;i++)g.add(new THREE.BoxGeometry(.495,.723,.09),jade,[i*.58,2.29,1.138])
  g.add(new THREE.CylinderGeometry(.193,.233,.885,8),white,[-.563,3.55,.73])
  g.add(new THREE.CylinderGeometry(.037,.049,1.51,6),white,[.095,3.788,-.861])
  g.tri([.095,4.51,-.861],[.095,4.12,-.861],[.095,4.28,-.02],white)
  g.add(new THREE.BoxGeometry(.73,.64,.69),cream,[-.5,1.43,2.19])
  g.add(new THREE.BoxGeometry(.61,.42,.64),cream,[.37,1.31,2.47])
  return g.geometry()
}

function canvasTexture(edge:number) {
  const cnv=document.createElement('canvas')
  cnv.width=cnv.height=edge
  const ctx=cnv.getContext('2d')!
  const tex=new THREE.CanvasTexture(cnv)
  tex.colorSpace=THREE.SRGBColorSpace
  return {ctx,tex}
}
function makeHalo(){
  const {ctx,tex}=canvasTexture(64)
  const grad=ctx.createRadialGradient(32,32,.1,32,32,32)
  for(const [t,k] of [[0,1],[.142,.89],[.39,.27],[.67,.087],[1,0]])
    grad.addColorStop(t,`rgba(255,255,255,${k})`)
  ctx.fillStyle=grad
  ctx.fillRect(0,0,64,64)
  return tex
}
function dial(){
  const {ctx,tex}=canvasTexture(192)
  const sprite=new THREE.Sprite(new THREE.SpriteMaterial({
    map:tex,transparent:true,depthTest:true,depthWrite:false,fog:true,toneMapped:false
  }))
  sprite.renderOrder=5
  sprite.userData.noReflection=true
  sprite.scale.set(3.075,3.075,1)
  let last=''
  function paint(text:string){
    if(text===last)return
    last=text
    ctx.clearRect(0,0,192,192)
    ctx.lineWidth=7
    ctx.fillStyle='#143f45'
    ctx.strokeStyle='#fff4bc'
    ctx.beginPath()
    ctx.arc(96,96,90,0,TAU)
    ctx.fill();ctx.stroke()
    ctx.lineWidth=2
    ctx.strokeStyle='#eab760'
    ctx.beginPath();ctx.arc(96,96,79,0,TAU);ctx.stroke()
    ctx.fillStyle='#fff2ba'
    ctx.font=text.length>2?'bold 51px Arial,sans-serif':'bold 88px Arial,sans-serif'
    ctx.textAlign='center';ctx.textBaseline='middle'
    ctx.fillText(text,96,101)
    tex.needsUpdate=true
  }
  return {sprite,tex,paint}
}

/** A small, shared dynamic batch for all the marks following the swell. */
class Paint {
  private pos=new THREE.BufferAttribute(new Float32Array(3072*3),3).setUsage(THREE.DynamicDrawUsage)
  private col=new THREE.BufferAttribute(new Float32Array(3072*3),3).setUsage(THREE.DynamicDrawUsage)
  private g=new THREE.BufferGeometry()
  private k=0
  private c=new THREE.Color()
  private wave:(x:number,z:number)=>number
  readonly mesh:THREE.Mesh<THREE.BufferGeometry,THREE.MeshBasicMaterial>
  constructor(wave:(x:number,z:number)=>number) {
    this.wave=wave
    this.g.setAttribute('position',this.pos)
    this.g.setAttribute('color',this.col)
    this.mesh=new THREE.Mesh(this.g,new THREE.MeshBasicMaterial({
      fog:true,vertexColors:true,toneMapped:false,side:THREE.DoubleSide,transparent:true,
      depthWrite:false,opacity:.875,forceSinglePass:true
    }))
    this.mesh.frustumCulled=false
    this.mesh.userData.noReflection=true
    this.mesh.renderOrder=3
  }
  begin(){this.k=0}
  private point(p:Point){
    this.pos.setXYZ(this.k,p.x,this.wave(p.x,p.z)+.118,p.z)
    this.col.setXYZ(this.k++,this.c.r,this.c.g,this.c.b)
  }
  stroke(a:Point,b:Point,width:number,c:number){
    const az=bearing(a,b)
    const l=local(a,az,-width/2,0),r=local(a,az,width/2,0)
    const u=local(b,az,-width/2,0),v=local(b,az,width/2,0)
    this.c.setHex(c)
    this.point(l);this.point(u);this.point(v)
    this.point(l);this.point(r);this.point(v)
  }
  arrow(p:Point,az:number,size:number,c:number){
    const head=local(p,az,0,-size*.51)
    this.stroke(local(p,az,-size,.48*size),head,.348*size,c)
    this.stroke(local(p,az,size,.48*size),head,.348*size,c)
  }
  confetti(a:V,b:V,c:V,ink:number) {
    this.c.setHex(ink)
    for(const p of [a,b,c]){
      this.pos.setXYZ(this.k,...p)
      this.col.setXYZ(this.k++,this.c.r,this.c.g,this.c.b)
    }
  }
  end(){
    this.g.setDrawRange(0,this.k)
    this.pos.needsUpdate=this.col.needsUpdate=true
    this.mesh.visible=this.k>0
  }
}

export class RaceScene {
  readonly root=new THREE.Group()
  private readonly podium=[beacon(coral),beacon(jade)]
  private readonly rope=[festoon(false),festoon(true)]
  private readonly boards=dial()
  private readonly lamp=makeHalo()
  private readonly paint:Paint
  private readonly ghost=new THREE.Group()
  private readonly hull=ghostGeometry()
  private readonly shadow=new THREE.Mesh(this.hull,new THREE.MeshBasicMaterial({
    color:0x80efdf,transparent:true,opacity:.277,depthWrite:false,fog:true,toneMapped:false
  }))
  private readonly wire=new THREE.LineSegments(new THREE.EdgesGeometry(this.hull,23),new THREE.LineBasicMaterial({
    color:0x9ffff7,opacity:.79,transparent:true,depthWrite:false,fog:true,toneMapped:false
  }))
  private readonly gates:Array<ReturnType<RaceScene['buildGate']>>
  private readonly wave:(x:number,z:number)=>number
  private burstAge=2
  private isRival=false
  private lastGate?:Gate
  private bits=(()=>{
    const random=rng(1912)
    return Array.from({length:88},()=>({offset:random()*2-1,power:random(),height:random(),
      shape:random(),phase:random()*TAU,ink:[white,coral,gold,0x58e4cf][Math.floor(random()*4)]}))
  })()
  constructor(stage:Stage) {
    this.wave=stage.sea.wave
    this.paint=new Paint(this.wave)
    this.gates=[this.buildGate(true),this.buildGate(false),this.buildGate(false,true)]
    this.ghost.add(this.shadow,this.wire)
    this.ghost.userData.noReflection=true
    this.ghost.visible=false
    this.root.name='快邮挑战 · 门标与最佳船影'
    this.root.add(this.paint.mesh,this.ghost,this.boards.sprite)
    stage.scene.add(this.root)
  }
  private buildGate(active:boolean,passed=false) {
    const root=new THREE.Group()
    root.userData.noReflection=!active
    const coat=new THREE.MeshLambertMaterial({
      vertexColors:true,color:active?0xffffff:0xc4d4c8,emissive:active?0x352818:0x191f1c,
      fog:true,flatShading:true,transparent:passed,depthWrite:!passed
    })
    const masts=this.podium.map(g=>new THREE.Mesh(g,coat))
    const lanyard=new THREE.Mesh(this.rope[0],new THREE.MeshBasicMaterial({
      vertexColors:true,color:active?0xffffff:0xb4b9ae,side:THREE.DoubleSide,fog:true,toneMapped:false,
      transparent:passed,depthWrite:!passed,forceSinglePass:true
    }))
    const glows=masts.map(()=>new THREE.Sprite(new THREE.SpriteMaterial({
      map:this.lamp,color:active?halo:0xf5bd84,fog:true,toneMapped:false,
      blending:THREE.AdditiveBlending,transparent:true,depthWrite:false
    })))
    for(const glow of glows)glow.userData.noReflection=true
    root.add(...masts,lanyard,...glows)
    root.visible=false
    this.root.add(root)
    return {root,coat,masts,lanyard,glows}
  }
  private gate(slot:number,g:Gate|undefined,finish:boolean,time:number,night:number){
    const {root,coat,masts,lanyard,glows}=this.gates[slot]
    root.visible=!!g
    if(!g)return
    const half=g.halfWidth+1.49
    root.position.set(g.x,0,g.z)
    root.rotation.y=g.yaw
    coat.emissiveIntensity=slot===0?.42+night*1.35:.174+night*.715
    let mean=0,tilt=0
    for(let i=0;i<2;i++) {
      const sign=i*2-1
      const x=sign*half
      const pt=local(g,g.yaw,x,0)
      const h=this.wave(pt.x,pt.z)
      masts[i].position.set(x,h,0)
      masts[i].rotation.x=.021*Math.sin(time*2.6+g.index+sign)
      mean+=h*.5
      tilt+=h*sign
      const s=(slot===0?2.96:1.97)*(1+night*.35)*(.915+.086*Math.cos(time*4.16+.436*sign))
      const glow=glows[i]
      glow.position.set(x,h+6.56,.35)
      glow.scale.set(s,s,1)
      glow.material.opacity=slot===0?.91:.46
    }
    lanyard.position.y=mean
    lanyard.rotation.z=Math.atan(tilt/(2*half))
    lanyard.scale.x=half
    lanyard.geometry=this.rope[finish?1:0]
    if(slot===0) {
      this.boards.paint(finish?'FIN':String(g.index+1).padStart(2,'0'))
      const plaque=local(g,g.yaw,0,.618)
      this.boards.sprite.position.set(plaque.x,mean+7.513,plaque.z)
    }
  }
  private gateLine(g:Gate,time:number){
    const each=2*g.halfWidth/25
    for(let i=0;i<25;i++){
      const x=-g.halfWidth+(i+.5)*each
      const on=Math.abs(x/g.halfWidth)<=centreRatio
      this.paint.stroke(local(g,g.yaw,x-.361*each,0),local(g,g.yaw,x+.361*each,0),on?.48:.236,on?0xffd064:white)
    }
    const goldPulse=.86+.14*Math.sin(time*3.23)
    for(const s of [-1,1])this.paint.arrow(local(g,g.yaw,s*g.halfWidth*centreRatio,0),g.yaw+s*Math.PI/2,.95*goldPulse,0xffc652)
  }
  private drawCourse(t:Track,run:Run|null,time:number) {
    const index=run?.index??0
    const gate=t.gates[index], b=run?.boat??t.start
    if(!gate)return
    const begin=t.line[index]
    const len=distance(begin,gate)
    const count=Math.round(len/7.65)
    for(let i=1;i<count;i++) {
      const p=lerpPoint(begin,gate,i/count)
      if(distance(p,b)<5.85)continue
      const pulse=.88+.154*Math.sin(i*1.59-time*4.49)
      this.paint.arrow(p,gate.inBearing,1.14*pulse,i%3===0?0xffd06d:0xfffbe4)
    }
    this.gateLine(gate,time)
    if(index+1<t.gates.length||t.finish.kind==='berth'){
      for(const d of [8.6,15.6])this.paint.arrow(local(gate,gate.outBearing,0,-d),gate.outBearing,.91,0xa3e3de)
    }
    if(run?.missed) {
      const p=run.goal
      for(let j=-1;j<2;j++)this.paint.arrow(local(p,gate.yaw,0,j*3.1),gate.yaw,1.41,0xffca63)
    }
  }
  private drawBerth(run:Run,time:number) {
    if(!run.berth)return
    const center=run.berth.dock
    const arc=(angle:number)=>({x:center.x+Math.cos(angle)*dockTolerance,
      z:center.z+Math.sin(angle)*dockTolerance})
    const spin=time*.151
    for(let i=0;i<48;i++) {
      const a=spin+i*TAU/48
      this.paint.stroke(arc(a),arc(a+.089),.531,run.securing>i/48?0x62ffda:0xffcd5a)
    }
  }
  rival(value:boolean){
    this.isRival=value
    this.shadow.material.color.setHex(value?0xca90ef:0x80efdf)
    this.wire.material.color.setHex(value?0xffdeff:0x9ffff7)
  }
  private replay(run:Run,record:RunRecord){
    const time=run.elapsed
    if(time>=record.time+920)return null
    const pose=ghostAt(record,time)
    const d=distance(run.boat,pose)
    const separation=this.isRival?smooth((d-.59)/3.05):smooth((d-3.24)/4.08)
    const alpha=pose.visible*separation*smooth((record.time+920-time)/920)
    if(alpha<=.005)return null
    this.ghost.visible=true
    this.ghost.position.set(pose.x,this.wave(pose.x,pose.z)+.058,pose.z)
    this.ghost.rotation.y=pose.yaw
    this.shadow.material.opacity=alpha*.292
    this.wire.material.opacity=alpha*.827
    if(record.stride<=500) {
      for(let i=0;i<16;i++) {
        const start=time-144*i
        if(start<94||start>record.time)continue
        const a=ghostAt(record,start), b=ghostAt(record,start-79)
        if(distance(a,b)>2.1||distance(run.boat,a)<3.84)continue
        this.paint.stroke(a,b,.196,this.isRival?0xe5b6ff:0x7be6e6)
      }
    }
    return alpha>.47&&d>3.7?pose:null
  }
  passed(g:Gate,age=0){this.lastGate=g;this.burstAge=age}
  reset(){this.lastGate=undefined;this.burstAge=2}
  private sparks(age:number) {
    const gate=this.lastGate
    if(!gate||age>=1.53)return
    for(const bit of this.bits) {
      const t=age-bit.shape*.127
      if(t<0)continue
      const p=local(gate,gate.yaw,gate.halfWidth*bit.offset*(.913+t*.46),-t*(3.44+6.21*bit.power))
      const y=.67+bit.shape*2.52+t*(3.81+bit.height*5.169)-4.905*t*t
      if(y<0)continue
      const s=(.069+.091*bit.shape)*smooth((1.53-t)/.559)
      const angle=bit.phase+t*(2.4+bit.power*11)
      const x=s*Math.cos(angle), z=s*Math.sin(angle)
      this.paint.confetti([p.x-x,y-s,p.z-z],[p.x+x,y+s,p.z+z],[p.x-z,y+s,p.z+x],bit.ink)
    }
  }
  update(track:Track,run:Run|null,record:RunRecord|null,dt:number,time:number,night:number,motion:boolean) {
    this.ghost.visible=false
    this.boards.sprite.visible=false
    this.paint.begin()
    this.burstAge+=dt
    const index=run?.index??0
    const finish=track.finish.kind==='horn'?track.gates.length-1:-1
    const complete=!!run?.result
    const gate=complete?undefined:track.gates[index]
    this.boards.sprite.visible=!!gate&&!run?.lights
    const clock=motion?time:0
    this.gate(0,gate,index===finish,clock,night)
    this.gate(1,complete?undefined:track.gates[index+1],index+1===finish,clock,night)
    const passed=motion&&!complete&&this.burstAge<.67?this.lastGate:undefined
    this.gate(2,passed,passed?.index===finish,clock,night)
    if(passed){
      const last=this.gates[2]
      last.coat.opacity=1-smooth(this.burstAge/.67)
      last.lanyard.material.opacity=1-smooth(this.burstAge/.37)
      for(const bulb of last.glows)bulb.material.opacity*=last.coat.opacity
    }
    if(!complete)this.drawCourse(track,run,clock)
    if(run&&!complete)this.drawBerth(run,clock)
    if(motion)this.sparks(this.burstAge)
    const ghost=run&&record&&!run.lights&&!complete?this.replay(run,record):null
    this.paint.end()
    return ghost
  }
  dispose(){
    this.root.removeFromParent()
    const gs=new Set<THREE.BufferGeometry>([...this.podium,...this.rope])
    const ms=new Set<THREE.Material>()
    this.root.traverse(n=>{
      const part=n as THREE.Mesh
      // Sprites share an internal geometry with other THREE scenes.
      if(part.isMesh||(n as THREE.LineSegments).isLineSegments)gs.add(part.geometry)
      if(part.material&&!Array.isArray(part.material))ms.add(part.material)
    })
    for(const g of gs)g.dispose()
    for(const m of ms)m.dispose()
    this.boards.tex.dispose()
    this.lamp.dispose()
    this.root.clear()
  }
}
