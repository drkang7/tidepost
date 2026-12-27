import { Group, MeshPhongMaterial } from 'three'
import type { Quality } from '../contracts'
import { catOrigin, funnel } from './cabin'
import { watchkeeper } from './watch'
import { envelope } from './hull'
import { attach, clamp, mix, Model, O, step, TAU, unlit } from './model'
import { Sprites } from './spray'

export type Signal = 'horn'|'stamp'|'pet'
export interface Gesture { horn:number; jump:number; look:number; pet:number; nuzzle:number; friend:number }

function flyingLetter(parent:Group,q:Quality) {
  const parcel=new Group()
  parcel.name='回执 · 一封带翅膀的信'
  parent.add(parcel)
  const m=new Model(q)
  m.box(O,[.931,.576,.051],0xd49449,.024)
  for(const s of [-1,1])m.at([0,0,.039*s],[0,s===1?0:Math.PI,0],()=>{
    envelope(m,0,0,0,.875,0xffffe0,0xf13726)
    m.disc([0,-.044,.039],.087,.028,0xcc3321,18)
    m.disc([0,-.044,.056],.064,.013,0xf45024,15)
    m.ring([0,-.044,.063],.048,.009,0xffce76,14,5)
    for(let j=0;j<9;j++)m.box([-.366+j*.092,-.224,.021],[.051,.026,.006],j%2?0xec502a:0x24698a)
  })
  const paper=unlit()
  attach(parcel,m,paper,'盖着火漆的回信',false)
  const wings=[-1,1].map(s=>{
    const wing=new Model(q)
    for(let j=0;j<3;j++) {
      const r=.191-.037*j
      wing.at([s*r,.095-.097*j,0],[0,0,s*(.422-.184*j)],()=>{
        wing.ball(O,[r+.045,.061,.037],j===2?0xffdda7:0xfff9d3,10,6)
      })
    }
    const a=attach(parcel,wing,paper,'纸翼',false).mesh
    a.position.set(s*.429,.011,0)
    return a
  })
  parcel.visible=false
  return function update(age:number,sparks:Sprites) {
    parcel.visible=age<2.26
    if(!parcel.visible)return
    const arrival=step(.084,1.391,age),settle=step(1.384,2.239,age)
    const x=mix(-1.671,-.616,arrival)+.431*Math.sin(age*4.03)*(1-settle)
    const y=2.221+(.867+.764*Math.sin(arrival*Math.PI))*(1-settle)
    const z=mix(4.71,2.24,arrival)
    parcel.position.set(x,y,z)
    parcel.rotation.set(-.381-1.19*settle,.338*Math.sin(age*4.38),.177*Math.sin(age*7.2),'YXZ')
    parcel.scale.setScalar(.001+step(0,.257,age)*(1-step(1.793,2.258,age)))
    for(let i=0;i<wings.length;i++)wings[i].rotation.z=(i*2-1)*(.113+.627*Math.sin(age*17.04))
    const shine=step(.17,.52,age)*(1-step(1.541,2.242,age))
    sparks.dot(x,y,z-.16,.897,.897,0,0xffcb59,.535*shine,1)
    for(let i=0;i<12;i++) {
      const t=(i/12+age*.932)%1
      const phi=i*2.37+age*3.135
      const r=.564+.434*t,sz=.126*Math.sin(Math.PI*t)
      sparks.dot(x+Math.cos(phi)*r,y+Math.sin(phi)*r*.744,z+.087,sz,sz,phi*.064,
        i%2?0xffb13e:0xfffcc8,shine,2)
    }
  }
}

/** The event timers advance only with simulation dt, so pause and photo mode
 * stop the actor, the flying letter and its sparks on the same frame. */
export function createSignals(parent:Group,q:Quality,paint:MeshPhongMaterial) {
  const watch=watchkeeper(parent,q,paint)
  const sprites=new Sprites(parent,98,'轮机白汽与回信')
  const letter=flyingLetter(parent,q)
  const timers:Record<Signal,number>={horn:7,stamp:7,pet:7}
  const reaction:Gesture={horn:0,jump:0,look:0,pet:0,nuzzle:0,friend:0}
  const count=q==='low'?12:q==='medium'?17:22
  let clock=0
  function signal(kind:Signal){ timers[kind]=0 }
  function update(time:number,dt:number,speed:number,turn:number,night:number,wind:number,busy=0){
    for(const key of ['horn','stamp','pet'] as const)timers[key]=Math.min(7,timers[key]+dt)
    const {horn,stamp,pet}=timers
    reaction.horn=step(.015,.137,horn)*(1-step(.295,.991,horn))
    reaction.jump=Math.max(0,1-((horn-.29)/.241)**2)
    reaction.look=step(.028,.391,stamp)*(1-step(1.608,2.631,stamp))
    reaction.pet=step(.003,.291,pet)*(1-step(1.383,2.19,pet))
    reaction.nuzzle=Math.sin(pet*8.35)*reaction.pet
    const beat=time%17.743
    reaction.friend=step(12.137,13.102,beat)*(1-step(14.694,15.976,beat))
      *(1-step(.71,4.31,Math.abs(speed)))*(1-Math.max(reaction.horn,reaction.look,reaction.pet,busy))
    watch(time,turn,night,reaction)
    sprites.clear()
    letter(stamp,sprites)
    // Irregular, feathered puffs leave the chimney between two pressure beats.
    const rush=clamp(Math.abs(speed)/18)
    clock+=dt*(.654+.271*wind+.132*rush)
    sprites.dot(funnel[0],funnel[1]+.073,funnel[2],.148,.193,0,night>.612?0xaed4ee:0xfff5dc,.197,1)
    for(let i=0;i<count;i++) {
      const t=(clock+i/count)%1
      const pulse=Math.sin(11.242*t+time*1.44)
      const side=Math.sin(time*1.206-t*3.68)
      const x=funnel[0]-(.495+.204*side)*t+.677*turn*t*t+.103*t*pulse
      const y=funnel[1]+.05+(1.68-.776*rush)*t+.191*t*side+.02*Math.cos(i*2.728)
      const z=funnel[2]+(.669+.356*wind+3.047*rush)*t+.28*t*t
      const radius=.133+.381*t+.071*pulse
      const alpha=(.238+.078*rush-.073*night)*step(-.087,.189,t)*(1-step(.348,1,t))
      sprites.dot(x,y,z,radius*1.26,radius*(1.22+.093*side),pulse*.793,
        night>.612?0xaed4ee:0xfff5dc,alpha,1)
    }
    if(horn<1.812) {
      for(let i=0;i<19;i++) {
        const t=(horn-i*.014)/1.477
        if(t<=0||t>=1)continue
        const scale=.177+.556*t,width=Math.sin(i*1.47)*.479*t
        sprites.dot(funnel[0]+width-.84*t,funnel[1]+2.42*t,funnel[2]+2.76*t*rush,scale,scale,0,0xfff8ec,
          step(.04,.18,t)*(1-step(.195,.98,t))*.27,1)
      }
      for(let i=0;i<3;i++) {
        const t=(horn-i*.19)/1.27
        if(t<=0||t>=1)continue
        const scale=.231+1.01*t
        sprites.dot(.624,3.092+.67*t,-.857-2.382*t,scale,scale,0,0xffeda4,
          step(0,.237,t)*(1-step(.286,.96,t))*.588,5)
      }
      for(let i=0;i<6;i++){
        const t=clamp((horn-.089-i*.076)/.859),theta=.365+i*TAU/6
        const size=.143*Math.sin(t*Math.PI)
        sprites.dot(catOrigin[0]+Math.cos(theta)*(.237+.31*t),catOrigin[1]+1.02+t*.53+Math.sin(theta)*.236,
          catOrigin[2],size,size,theta*.14,0xffe580,size*6.32,2)
      }
    }
    if(pet<2.64) {
      for(let i=0;i<4;i++){
        const t=(pet-.042-i*.29)/1.53
        if(t<=0||t>=1)continue
        const x=catOrigin[0]+(i%2?-.31:.148)+.146*Math.sin(6.321*t+i)
        const y=catOrigin[1]+1.036+1.031*t
        const z=catOrigin[2]+.118+.149*i
        const size=(i>0?.13:.221)*(.669+.466*step(.01,.268,t))
        const alpha=step(.004,.215,t)*(1-step(.57,1,t))
        sprites.dot(x,y,z,size*1.46,size*1.46,0,0xffbd7b,.564*alpha,1)
        sprites.dot(x,y,z,size,size,.172*Math.sin(3.416*t+i),i%2?0xff392c:0xff704c,alpha,4)
        if(i===0)for(let j=0;j<5;j++) {
          const a=j*TAU/5+.461+t*.43,d=size*(1.28+.653*t)
          const r=.033+.018*Math.sin(12.471*t+3.68*j)
          sprites.dot(x+d*Math.cos(a),y+d*Math.sin(a),z-.006,r,r,a*.112,0xfff8c5,alpha*.903,2)
        }
      }
    }
    sprites.flush()
    return reaction
  }
  return { update,signal }
}
