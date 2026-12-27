import { Group, Mesh, MeshPhongMaterial, Vector3 } from 'three'
import { createCetacean, poseCetacean, whaleStars } from '../vessel/cetacean'
import { randomStream, step, TAU } from '../vessel/model'
import { Sprites } from '../vessel/spray'
import type { Room } from './room'
import type { RoomFrame } from './types'

const apex=3.205,finish=7.418,scale=.112,water=-.263
/** An unannounced visit after the fourth delivery. A shuttered desk stays
 * quiet after one pass. Lighting the lamp again resets the invitation. */
export function moonlight(f:RoomFrame,request:boolean) {
  const familiar=f.stock.letters>=4
  if(!familiar||(!request&&(f.visit<.73||f.visit>=finish||f.still)))f.visit=-1
  else if(f.still)f.visit=apex-.13
  else if(request||f.visit>=0)f.visit=Math.min(finish,Math.max(0,f.visit)+f.dt)
  f.glimmer=step(.217,1.679,f.visit)*(1-step(5.327,finish,f.visit))
}

export function nightVisitor(room:Room) {
  const guest=new Group()
  guest.name='窗外 · 久别的星图鲸'
  room.root.add(guest)
  const whale=createCetacean(room.q==='low'?'low':'medium',true)
  whale.scale.setScalar(scale)
  for(const mesh of whale.children as Mesh[]){
    mesh.castShadow=mesh.receiveShadow=false
    if(mesh.material instanceof MeshPhongMaterial){
      mesh.material.emissive.setHex(0x0a2540)
      mesh.material.emissiveIntensity=.657
    }
  }
  guest.add(whale)
  const stars=whaleStars(),point=new Vector3(),random=randomStream(6251)
  const count=room.q==='low'?39:73
  const light=new Sprites(guest,count+44,'月光下的星群与浪花')
  const events=[{age:1.42,x:-1.449},{age:4.416,x:.292}]
  const spray=Array.from({length:count},(_,i)=>({
    event:i%2,delay:random()*.481,x:random()-.5,z:random()-.5,
    lift:.439+random()*1.237,side:(random()-.5)*1.743,size:.006+.021*random()**2,
  }))
  return (f:RoomFrame)=>{
    const age=f.visit
    guest.visible=f.glimmer>.001
    if(!guest.visible)return
    const t=age-apex
    const y=water+scale*(8.21-3.24*t*t)
    const x=-.593+.716*t,z=-5.836-.142*t
    whale.visible=y>water-1.234
    whale.position.set(x,y,z)
    const pitch=Math.atan2(-6.48*t,8.1)
    whale.rotation.set(pitch,-1.391,-.617+1.582*step(-.218,1.786,t),'YXZ')
    const tail=-.337+.579*Math.sin((t+1.778)*2.651)+.416*Math.exp(-((t-1.676)**2)*12.48)
    const fins=.466*Math.cos(t*1.716+.116)-.211
    poseCetacean(whale,tail,fins,.773*Math.sin(2.534*t-1.177))
    light.clear()
    if(whale.visible){
      for(let i=0;i<stars.length;i++){
        point.copy(stars[i]).multiplyScalar(scale).applyQuaternion(whale.quaternion).add(whale.position)
        const a=.612+.331*Math.cos(i*2.371+age*4.693)
        light.dot(point.x,point.y,point.z,.136,.136,0,0xffc273,.341*a,1)
        light.dot(point.x,point.y,point.z,.044,.054,.093*age,0xffefba,a,2)
      }
      const flash=step(1.037,1.538,age)*(1-step(4.487,5.272,age))
      light.dot(x,y,z-.342,1.773,.731,0,0x64dafc,flash*.312,1)
      light.dot(x,water+.027,z+.089,1.489,.207,0,0x71e5fa,flash*.483,1)
      for(let i=0;i<15;i++) {
        const k=i/15,wake=age-.036*i
        const py=water+.117*(8.21-3.24*(wake-apex)**2)
        const px=x-.133*i-.289
        const r=.017+.018*Math.sin(k*TAU)
        light.dot(px,py+.074*Math.sin(i*2.316+age),z-.122,r,r,.116,0xffedaa,
          flash*(1-k)*(.567+.412*Math.cos(age*3.149+i)),2)
      }
    }
    for(const event of events){
      const d=age-event.age
      if(d<0||d>2.097)continue
      const r=.112+.569*d
      light.dot(event.x,water+.012,-5.721,r,.043+r*.063,0,0xd1fff8,
        .609*step(0,.137,d)*(1-step(.251,2.097,d)),5)
    }
    for(const p of spray){
      const event=events[p.event],t=age-event.age-p.delay
      if(t<0||t>1.12)continue
      const h=p.lift*t-1.804*t*t
      if(h<=0)continue
      const x=event.x+.467*p.x+p.side*t,z=-5.631+.332*p.z
      light.dot(x,water+h,z,p.size,p.size*1.61,p.side,0xc6fdff,.861*step(0,.027,h),0)
    }
    light.flush()
  }
}
