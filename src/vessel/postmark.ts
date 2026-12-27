import { BufferAttribute, DynamicDrawUsage, Group, MeshPhongMaterial, Sphere, Vector3 } from 'three'
import type { Quality } from '../contracts'
import { attach, clamp, mix, Model, O, step, TAU, type Livery } from './model'
import { catOrigin } from './cabin'
import { kittenFace } from './kitten'
import type { Gesture } from './signals'
import type { CompanionPose } from './companion'

const fur=0xfff0cd,soot=0x362839,ginger=0xf28b2d
type Tinter=(s:Livery)=>void

function forepaw(m:Model,s:number) {
  const pink=0xf39382
  m.at([0,-.173,.074],[.062,0,-.08*s],()=>{
    m.ball([0,.063,-.017],[.075,.145,.076],fur,13,9)
    m.ball([0,-.044,.033],[.096,.069,.104],0xfff3d7,14,10)
    // A soft heart-shaped central pad and four small pink toe beans,
    // visible when 邮票 returns the player's greeting.
    m.ball([0,-.108,.022],[.044,.014,.033],pink,12,7)
    for(const sign of [-1,1])m.ball([sign*.024,-.108,.007],[.029,.012,.021],pink,9,6)
    for(let j=0;j<4;j++) {
      const u=j-1.5,x=u*.04
      const y=-.039+.003*u*u,z=.099-.009*u*u
      m.ball([x,y,z],[.033,.049,.043],fur,10,8)
      m.ball([x,y-.048,z-.006],[.017,.011,.023],j===1?0xf78674:0xfa9d8a,10,6)
    }
  })
}

function seated(parent:Group,q:Quality,mat:MeshPhongMaterial,tints:Tinter[]){
  const body=new Model(q)
  body.ball([0,.221,-.048],[.247,.289,.222],fur,21,13)
  body.ball([-.112,.219,-.139],[.149,.213,.157],ginger,14,9)
  body.ball([.067,.279,-.187],[.147,.156,.123],soot,15,9)
  for(const s of [-1,1]){
    body.ball([.174*s,.098,-.088],[.132,.138,.152],s<0?soot:ginger,14,9)
    body.ball([.196*s,.051,-.015],[.079,.055,.126],fur,13,8)
  }
  body.ball([0,.372,-.003],[.248,.087,.235],'sash',19,10)
  body.at([0,.386,.001],[Math.PI/2,0,0],()=>body.ring(O,.222,.019,'badge',21,7))
  body.ball([-.199,.36,.099],[.082,.07,.066],'sash',11,8)
  // A tiny brass bell with two vents, a clapper slit and a gold collar.
  body.ball([-.007,.293,.219],[.062,.065,.053],0xffc239,15,10)
  body.pipe([[-.048,.286,.257],[-.01,.28,.273],[.032,.286,.259]],.0056,0x9c4f24,6)
  body.rod([-.004,.332,.242],[-.001,.386,.231],.013,0xffd884,8)
  for(const s of [-1,1])body.ball([-.007+s*.036,.295,.263],[.01,.011,.007],0x7d391a,8,5)
  const sitting=attach(parent,body,mat,'邮票 · 颈间金铃')
  tints.push(sitting.tint)
  const foreleg=new Model(q)
  forepaw(foreleg,-1)
  const paw=attach(parent,foreleg,mat,'邮票 · 肉垫').mesh
  paw.position.set(-.132,.269,.101)
  const right=new Model(q)
  forepaw(right,1)
  const other=attach(parent,right,mat,'邮票 · 搭在袋上的前爪').mesh
  return {paw,other,body:sitting.mesh}
}

export function postmark(deck:Group,q:Quality,mat:MeshPhongMaterial,tints:Tinter[]) {
  const parent=new Group()
  parent.name='三花猫 · 邮票'
  parent.position.set(...catOrigin)
  deck.add(parent)
  const {paw,other,body}=seated(parent,q,mat,tints)
  const face=kittenFace(parent,q,mat)
  const motion=new Model(q)
  const tailSteps=motion.count(26,14),radial=motion.count(12,7)
  for(let i=0;i<=tailSteps;i++) {
    const f=i/tailSteps
    const color=f<.192?ginger:f<.4?soot:f<.533?fur:f<.72?ginger:f<.882?soot:fur
    for(let j=0;j<radial;j++)motion.point(0,0,0,color)
    if(i>0)motion.join(motion.length-2*radial,motion.length-radial,radial)
  }
  motion.cover(motion.length-radial,radial)
  const scarfStart=motion.length
  const scarfSteps=11
  for(let i=0;i<=scarfSteps;i++){
    motion.point(0,0,0,'sash',1.053)
    motion.point(0,0,0,'sash',.75)
    if(i>0)motion.join(motion.length-4,motion.length-2,2,false)
  }
  const moving=attach(parent,motion,mat,'邮票 · 招风的围巾与尾巴')
  tints.push(moving.tint)
  const geometry=moving.mesh.geometry
  geometry.boundingSphere=new Sphere(new Vector3(0,.36,0),1.13)
  const pos=geometry.getAttribute('position') as BufferAttribute
  pos.setUsage(DynamicDrawUsage)
  const pts=Array.from({length:tailSteps+1},()=>new Vector3())
  const axis=new Vector3(),normal=new Vector3(),binormal=new Vector3()
  const stride=Array.from({length:radial},(_,i)=>[Math.cos(TAU*i/radial),Math.sin(TAU*i/radial)])
  function update(time:number,speed:number,turn:number,wind:number,g:Gesture,mood:CompanionPose|null) {
    const rush=clamp(Math.abs(speed)/15)
    const slow=Math.sin(time*1.703)
    const sleep=mood?.sleep??0,wake=mood?.welcome??0,stretch=mood?.stretch??0
    const hide=mood?.hide??0,peek=mood?.peek??0,startle=mood?.flinch??0
    const brace=mood?.brace??0
    const crouch=Math.max(sleep,hide,.367*brace)
    const shore=mood?.shore??0,bearing=mood?.bearing??0
    const trust=mood?.trust??0,nudge=mood?.nudge??0,knead=mood?.knead??0
    const flex=knead*Math.sin(time*9.437)
    const glance=.548*Math.sin(time*.502)+.341*Math.sin(time*1.063-.79)+.287*turn
    const interest=Math.max(g.look,g.friend)
    let gaze=mix(mix(glance,-.817,interest),-.114,g.pet)
    gaze=mix(gaze,.361*bearing+.043*Math.sin(time*2.413),shore)
    const greet=Math.max(wake,g.pet*trust*.79)
    gaze=mix(gaze,(mood?.companionYaw??0)+.043*Math.sin(time*1.129),greet)
    gaze=mix(gaze,.49*Math.sin(time*.821),peek)
    gaze=mix(gaze,-.267,sleep)
    gaze=mix(gaze,.116,hide)
    const nod=.057*Math.cos(time*1.568)+.024*Math.sin(time*2.887)
    parent.position.set(catOrigin[0]-.091*hide,catOrigin[1]+.225*g.jump+.006*g.nuzzle+.131*startle,
      catOrigin[2]-.164*hide-.057*startle)
    parent.scale.set(1+.025*g.pet,1+.079*g.jump-.056*g.pet+.045*g.nuzzle,1)
    parent.rotation.y=-.331*g.look-.773*g.friend+.639*bearing*shore-.151*hide+.123*nudge
    body.position.set(.026*sleep,0,-.079*crouch-.049*stretch)
    body.scale.set(1+.086*crouch,1-crouch*(.32+.018*slow)+.056*stretch,1+.126*crouch+.068*stretch)
    const shake=hide*.009*Math.sin(21.761*time)
    const tilt=-.247+nod-.082*rush-.216*g.horn-.133*g.look-.191*g.pet+.146*g.nuzzle+.074*g.friend
    const returning=mix(tilt,-(mood?.companionPitch??.247),greet*.863)
    face.head.rotation.set(returning+.309*sleep+.367*hide-.211*peek-.187*startle-.066*shore+.157*nudge+.079*brace,
      gaze,-.068*Math.sin(time*1.211)-.13*turn+.223*g.pet+.124*g.nuzzle-.17*interest
        -.222*sleep+.173*wake+.054*peek-.15*nudge+.061*flex,'YXZ')
    face.head.position.set(.012*Math.sin(time*1.108)-.036*sleep+.026*nudge+shake,
      .617+.011*slow+.009*Math.sin(time*8.3)*rush-.023*g.nuzzle-.271*crouch+.056*peek+.061*startle
        -.09*stretch+.041*shore+.009*trust*g.pet,
      .016+.143*crouch+.117*stretch+.075*nudge+.044*peek)
    const blink=Math.max(mood?.blink??0,brace*(.182+.063*slow),g.pet*step(.468,.82,g.pet),
      step(.142,0,Math.abs((time+.571)%3.826-1.89)),
      step(.102,0,Math.abs((time+.291)%7.652-1.986)))
    const flick=Math.abs((time+1.32)%5.147-1.35)
    const twitch=.311*step(.242,0,flick)*Math.cos(flick*22.42)
    face.express(blink,twitch*(1-.78*sleep),g.horn+.486*g.friend+1.917*hide+.238*shore+.163*sleep+.794*brace,
      time,mood?.wink)
    const lift=1.836*g.pet+.197*g.nuzzle+.617*g.look+.232*g.friend-.943*knead+.324*flex
    paw.rotation.set(-lift-.481*crouch-.683*stretch,-.156*g.pet-.317*g.nuzzle,-.244*g.pet+.063-.096*g.nuzzle,'YXZ')
    paw.position.set(-.132-.089*g.pet-.039*g.look-.029*stretch,
      .269-.069*crouch-.053*stretch+.051*Math.max(0,flex),.101+.046*g.pet+.037*crouch+.051*stretch)
    other.position.set(.132+.032*stretch,.269-.066*crouch-.053*stretch+.076*Math.max(0,-flex),
      .101+.046*crouch+.048*stretch+.056*knead)
    other.rotation.set(-.487*crouch-.684*stretch-.619*knead+.293*flex,0,-.057,'YXZ')

    // Parallel transport keeps the stripe boundaries smooth as the tip curls.
    for(let i=0;i<=tailSteps;i++) {
      const f=i/tailSteps,a=f*(3.933+.343*slow)
      const wag=Math.sin(time*2.185-2.6*f)*(.087+.046*wind)+g.nuzzle*.139
      pts[i].set(.168+.396*Math.sin(a*.689)+wag*f,
        .081+.301*(1-Math.cos(a))+.043*f*slow+.163*f*g.horn,
        -.159+.109*f+.113*f*Math.cos(time*1.66-1.89*f))
      if(crouch>.0001) {
        const u=.551+f*(3.16+.067*slow)
        const p=pts[i]
        p.x=mix(p.x,.022+.349*Math.sin(u),crouch)
        p.y=mix(p.y,.075+.021*Math.sin(Math.PI*f)+.009*f*slow+.014*hide*Math.sin(14*time),crouch)
        p.z=mix(p.z,.041-.389*Math.cos(u),crouch)
      }
    }
    normal.set(0,1,0)
    for(let i=0;i<=tailSteps;i++){
      const center=pts[i],t=i/tailSteps
      const radius=(.061+.009*Math.sin(t*Math.PI))*Math.sqrt(1-.998*clamp((t-.918)/.082)**2)
      axis.subVectors(pts[Math.min(i+1,tailSteps)],pts[Math.max(0,i-1)]).normalize()
      binormal.crossVectors(axis,normal).normalize()
      normal.crossVectors(binormal,axis).normalize()
      for(let j=0;j<radial;j++){
        const u=stride[j][0]*radius,v=stride[j][1]*radius
        pos.setXYZ(i*radial+j,center.x+u*normal.x+v*binormal.x,center.y+u*normal.y+v*binormal.y,center.z+u*normal.z+v*binormal.z)
      }
    }
    for(let i=0;i<=scarfSteps;i++){
      const t=i/scarfSteps
      const x=-.196-.342*t+.042*Math.sin(time*3.2-4*t)*t+.19*t*crouch
      const y=mix(.347-.219*t+.229*t*rush+.068*t*Math.sin(time*(4+2*wind)-6*t),.228-.139*t,crouch)
      const z=mix(.109+(.117+.301*rush)*t,.028+.149*t,crouch)
      pos.setXYZ(scarfStart+i*2,x,y+.049,z)
      pos.setXYZ(scarfStart+i*2+1,x+.034,y-.043,z+.021)
    }
    pos.needsUpdate=true
    geometry.computeVertexNormals()
  }
  return update
}
