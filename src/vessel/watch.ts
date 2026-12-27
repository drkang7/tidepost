import { Group, MeshPhongMaterial } from 'three'
import type { Quality } from '../contracts'
import { attach, Model, O, step } from './model'
import { envelope } from './hull'
import type { Gesture } from './signals'

const coat=0x1b5e75,fold=0x16374d,cuff=0x2789a0
const skin=0xe6a46f,cheek=0xe98866,hair=0x492837,cap=0xffbd31,gold=0xf49c27

function head(m:Model) {
  m.at(O,[0,Math.PI,0],()=>{
    m.ball([0,0,-.026],[.192,.177,.179],hair,19,12)
    m.ball([0,-.022,.046],[.17,.157,.158],skin,19,12)
    for(const s of [-1,1]){
      m.ball([s*.168,-.035,.018],[.04,.049,.035],skin,10,7)
      m.ball([s*.102,-.058,.159],[.034,.016,.011],cheek,10,6)
      m.ball([s*.069,-.014,.188],[.017,.029,.01],0x291d29,10,7)
      m.ball([s*.069-.005,-.004,.199],[.005,.005,.003],0xfffce7,6,4,1.45)
      m.ball([s*.148,.038,.092],[.032,.087,.058],hair,10,6)
      m.pipe([[s*.043,.029,.189],[s*.067,.038,.181],[s*.095,.034,.173]],.006,hair,6)
      m.pipe([[0,-.087,.195],[s*.024,-.081,.194],[s*.042,-.069,.188]],.006,hair,6)
    }
    m.ball([0,-.046,.201],[.014,.012,.01],cheek,8,5)
    m.at([-.049,.067,.151],[0,0,-.239],()=>m.ball(O,[.095,.033,.043],hair,13,7))
    m.at([.076,.063,.142],[0,0,.21],()=>m.ball(O,[.063,.034,.036],hair,11,7))
    for(let i=0;i<5;i++) {
      const u=(i-2)*.438
      m.ball([Math.sin(u)*.153,-.074,-.028-Math.cos(u)*.122],[.054,.073,.049],hair,10,7)
    }
    // A little enamel postal badge pinned to the brim of the sou'wester.
    m.ball([0,.112,.014],[.277,.046,.269],gold,22,9)
    m.ball([0,.148,0],[.198,.127,.191],cap,20,10)
    m.rod([0,.122,0],[0,.171,0],.203,fold,22,.198)
    m.disc([0,.161,.197],.056,.021,0xc37732,13)
    m.disc([0,.161,.211],.047,.011,0xd33d22,13)
    envelope(m,0,.161,.222,.056)
    m.ball([0,.27,0],[.034,.017,.034],gold,9,6)
  })
}

function uniform(m:Model) {
  m.ball([0,.152,0],[.259,.254,.155],coat,18,12)
  m.ball([0,.311,0],[.208,.083,.169],gold,15,9)
  m.ball([0,.334,0],[.213,.059,.167],cap,13,8)
  m.at([0,.192,.155],[0,0,0],()=>{
    m.box([0,0,0],[.21,.108,.018],fold,.009)
    envelope(m,0,0,.014,.137)
  })
  for(const side of [-1,1]) {
    m.rod([.108*side,.261,.139],[.152*side,.083,.106],.014,fold,6)
    m.ball([.142*side,.135,.122],[.017,.017,.014],gold,8,5)
  }
  m.ball([.076,.301,-.148],[.064,.046,.045],cap,10,7)
  m.pipe([[.063,.289,-.141],[.11,.201,-.139],[.079,.149,-.147]],[.032,.029,.026],gold,7)
}
function sleeve(m:Model) {
  m.pipe([[0,0,0],[.094,-.103,-.127],[.039,-.016,-.312]],[.107,.083,.059],coat,11)
  m.rod([.044,-.031,-.274],[.035,.004,-.328],.066,cuff,10)
  m.rod([.04,-.011,-.309],[.035,.001,-.325],.067,0xffd87d,10)
  m.ball([.027,.022,-.367],[.06,.046,.06],skin,12,8)
  m.ball([-.023,.053,-.361],[.023,.038,.041],skin,9,6)
  for(let i=0;i<4;i++) {
    const u=(i-1.5)*.027
    m.ball([.024+u,.034,-.423+Math.abs(u)*.51],[.016,.027,.038],skin,8,6)
  }
}

/** The helm keeps a hand on the wheel. On quiet stretches the watchkeeper
 * turns to see the kitten looking back, and gives a small answering wave. */
export function watchkeeper(parent:Group,q:Quality,material:MeshPhongMaterial) {
  const rig=new Group()
  rig.name='邮差 · 舵旁'
  parent.add(rig)
  const body=new Model(q),face=new Model(q),arm=new Model(q)
  uniform(body);head(face);sleeve(arm)
  const dress=material.clone()
  dress.specular.setHex(0x27242e)
  dress.emissive.setHex(0x392515)
  attach(rig,body,dress,'邮差 · 海蓝外套')
  const hat=attach(rig,face,dress,'邮差 · 雨帽').mesh
  const hand=attach(rig,arm,dress,'邮差 · 招手').mesh
  hand.position.set(.174,.239,-.006)
  const grip=new Model(q)
  grip.pipe([[0,0,0],[-.091,-.056,-.136],[-.039,.015,-.383]],[.105,.079,.06],coat,11)
  grip.rod([-.044,.012,-.342],[-.031,.027,-.393],.065,cuff,9)
  grip.ball([-.027,.049,-.451],[.057,.057,.076],skin,11,7)
  const wheelHand=attach(rig,grip,dress,'邮差 · 扶舵').mesh
  wheelHand.position.set(-.174,.244,.004)
  return (time:number,turn:number,night:number,g:Gesture)=>{
    const greet=Math.max(g.friend,.97*g.look,g.pet)
    const wave=Math.sin(time*9.716)*greet
    const bend=Math.sin(time*4.28)*greet
    const glance=step(.022,.954,greet)
    rig.rotation.set(.027*Math.sin(time*2.072)-.158*g.horn+.023*g.look,
      -.167*turn-1.433*greet,-.106*turn+.092*g.horn,'YXZ')
    rig.position.set(-.227+.026*greet,1.724+.009*Math.sin(time*1.237)+.017*g.horn,.352+.073*greet)
    hat.position.set(.032*greet,.462+.008*bend,-.022)
    hat.rotation.set(.054*Math.sin(time*1.217)+.138*g.horn-.049*greet+.088*bend,
      -.138*Math.sin(time*.771)*(1-greet)-1.178*glance,.098*turn-.133*greet+.059*wave,'YXZ')
    hand.rotation.set(.768*greet+.681*g.horn+.169*wave,-2.264*greet+.276*g.horn,-.17*greet-.231*wave,'YXZ')
    wheelHand.rotation.y=1.772*greet+.167*turn
    dress.emissiveIntensity=.701+1.73*night
  }
}
