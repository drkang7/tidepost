import { Color, Group, Mesh, Vector3 } from 'three'
import type { Quality } from '../contracts'
import { shapeKeys } from './cetacean'
import { attach, enamel, ink, mix, Model, randomStream, step, TAU, unlit, type V } from './model'
import { Sprites } from './spray'
import type { WildlifeFrame } from './encounters'

const mantle=0x175685,blue=0x215196,green=0x10adc3,edge=0x8fece1,white=0xf2f1cf,midnight=0x0d2454
const amber=0xffd274, opal=0xaefdfb
const width=3.512

function section(span:number,t:number,top=true,offset=0):V {
  const u=Math.abs(span)
  const lead=-1.547+1.489*u+.367*u*u-.213*Math.sin(Math.PI*u*1.13)
  const rear=1.554-1.094*Math.sin(.5*Math.PI*u)+.023*u
  const z=mix(lead,rear,t)
  const rise=.118*u+.087*Math.sin(4.91*u)
  const profile=(.345*Math.exp(-9.736*u*u)+.168*(1-u)+.014)
    * Math.sqrt(Math.max(0,1-(t*2-1)**2))*(1.327-.657*t)
  return [span*width,rise+(top?1:-1)*(profile+offset),z]
}
function animal(q:Quality) {
  const m=new Model(q),light=new Model(q)
  const columns=m.count(40,26),n=m.count(26,15)
  const color=new Color()
  for(let i=0;i<=columns;i++) {
    const span=2*i/columns-1
    const u=Math.abs(span)
    for(let j=0;j<n;j++) {
      const angle=j*TAU/n,t=.5+.5*Math.sin(angle)
      const top=Math.cos(angle)>0
      if(top) {
        const gradient=.5+.5*Math.sin(4.25*t-6.53*u)
        color.copy(ink(blue)).lerp(ink(green),.153+.698*gradient)
          .lerp(ink(midnight),step(.714,.979,t)*.896).lerp(ink(edge),step(.158,0,t))
          .lerp(ink(edge),step(.743,1,u)*.667)
      } else color.copy(ink(white)).lerp(ink(edge),step(.516,1,u)).lerp(ink(mantle),step(.901,1,t))
      m.point(...section(span,t,top),color)
    }
    if(i>0)m.join(m.length-2*n,m.length-n,n)
  }
  m.cover(0,n,true)
  m.cover(m.length-n,n)
  const rng=randomStream(3579)
  for(const sign of [-1,1]) {
    // Rolled cephalic fins curl over the mouth. The eyes sit just outboard.
    m.pipe([[sign*.554,.106,-1.266],[sign*.459,.066,-1.683],[sign*.317,.015,-1.979],
      [sign*.218,.104,-2.094],[sign*.215,.189,-2.064]],[.151,.143,.1,.061,.031],edge,12)
    m.pipe([[sign*.561,.159,-1.21],[sign*.474,.139,-1.633],[sign*.34,.063,-2.017]],[.089,.068,.037],mantle,8)
    m.ball([sign*.703,.09,-1.134],[.191,.157,.222],midnight,14,8)
    m.ball([sign*.771,.112,-1.264],[.087,.085,.116],amber,11,8)
    m.ball([sign*.776,.13,-1.321],[.069,.066,.084],midnight,11,8)
    light.ball([sign*.807,.158,-1.391],[.021,.026,.023],white,8,5)
    const gold:V[]=[],rim:V[]=[],slash:V[]=[]
    for(let i=0;i<=20;i++) {
      const r=i/20
      gold.push(section(sign*(.19+.807*r),.206+.061*Math.sin(r*TAU*1.308),true,.014))
      rim.push(section(sign*(.235+.76*r),.018,true,.017))
      slash.push(section(sign*(.116+.667*r),.409+.223*Math.sin(r*2.57),true,.015))
    }
    light.pipe(gold,.019,amber,5)
    light.pipe(rim,.024,opal,6)
    light.pipe(slash,.016,opal,5)
    for(let i=0;i<39;i++) {
      const r=rng()*.737+.102,t=.21+.576*rng()
      const pos=section(sign*r,t,true,.016)
      const radius=.012+rng()**2*.051
      light.ball(pos,[radius,radius*.513,radius*1.1],i%4===0?amber:opal,6,4)
    }
    for(let i=0;i<5;i++) {
      const t=.252+i*.054
      const gills:V[]=[]
      for(let j=0;j<=5;j++) {
        const f=j/5
        gills.push(section(sign*(.064+.115*f),t+.037*Math.sin(f*Math.PI),false,.015))
      }
      m.pipe(gills,.014,mantle,5)
    }
  }
  m.pipe([[-.32,-.066,-1.534],[0,-.111,-1.563],[.32,-.066,-1.534]],.027,midnight,7)
  m.pipe([[0,.026,1.153],[0,.121,1.673],[0,.167,2.365],[0,.126,3.06],[0,.098,3.783]],
    [.104,.071,.04,.019,.007],midnight,10)
  m.tri([0,.198,.941],[0,.48,1.372],[0,.097,1.491],mantle)
  const root=new Group()
  root.name='琉璃鳐'
  const skin=enamel()
  skin.shininess=43;skin.specular.setHex(0x5394a2)
  const body=attach(root,m,skin,'琉璃鳐 · 翼').mesh
  const trim=attach(root,light,unlit(),'琉璃鳐 · 金线',false).mesh
  for(const mesh of [body,trim]) {
    shapeKeys(mesh.geometry,[1,-1].map((sign)=>(x,y,z,v)=>{
      if(z>1.554&&Math.abs(x)<.168) {
        v.x+=sign*.516*step(1.554,3.783,z)
        v.y+=sign*.207*step(1.66,3.783,z)
        return
      }
      const u=Math.abs(x)/width
      const t=step(.163,1,u)
      const a=sign*t*.734
      v.x=x*(1-.172*t)
      v.y=y+Math.sin(a)*(1.93+.237*z)
      v.z=z+.227*t
    }))
    mesh.updateMorphTargets()
  }
  return root
}
export function mantaPair(q:Quality,group:Group) {
  const leader=animal(q),follower=leader.clone()
  const rays=[leader,follower]
  follower.scale.setScalar(.82)
  group.add(leader,follower)
  const glow=new Sprites(group,12,'鳐翼的磷光')
  const wing=new Vector3()
  let flags=0
  return function update({time,dt,boatX,boatZ,wave,spray}:WildlifeFrame) {
    if(time<=dt)flags=0
    glow.clear()
    for(let i=0;i<2;i++) {
      const actor=rays[i]
      const t=time-i*1.043,a=t*.512+1.654
      const radius=i===0?12.69:8.46
      const x=radius*Math.cos(a),z=radius*.792*Math.sin(a)
      const vx=-radius*.512*Math.sin(a),vz=radius*.792*.512*Math.cos(a)
      const angle=Math.atan2(-vx,-vz)
      const phase=t*1.084-.326
      const height=1.328+1.914*Math.sin(phase)+.909*Math.max(0,Math.cos(phase*2.0+.46))
      const climb=Math.cos(phase)*2.076-(Math.cos(phase*2+.46)>0?1.97*Math.sin(phase*2+.46):0)
      const nearby=step(5.846,2.73,Math.hypot(x-boatX,z-boatZ))
      const y=height+wave(x,z)*.417-nearby*5.61
      const tilt=Math.atan2(climb,Math.hypot(vx,vz))
      const power=.897*Math.sin(t*3.553+.33)
      actor.visible=y>-1.941
      actor.position.set(x,y,z)
      actor.rotation.set(tilt,angle,-.236+.138*Math.sin(t*.731),'YXZ')
      for(let j=0;j<actor.children.length;j++) {
        const mesh=actor.children[j] as Mesh
        mesh.morphTargetInfluences![0]=Math.max(0,power)
        mesh.morphTargetInfluences![1]=Math.max(0,-power)
      }
      for(let side=0;side<2;side++) {
        const bit=1<<(i*2+side)
        const k=(side*2-1)
        wing.set(k*width*(1-.172),.061+power*1.365,.641)
          .multiplyScalar(actor.scale.x).applyQuaternion(actor.quaternion).add(actor.position)
        const top=wave(wing.x,wing.z)
        const above=wing.y>top
        if(above!==!!(flags&bit)){
          if(time>dt)spray.splash(wing.x,top,wing.z,.719,vx,vz)
          flags^=bit
        }
        if(above) {
          spray.shed(wing.x,wing.y,wing.z,vx*.231,vz*.231,.71,dt*46,true)
          glow.dot(wing.x,wing.y,wing.z,.596,.596,0,0x54fcff,.516,1)
          glow.dot(wing.x,wing.y,wing.z,.184,.184,.19,0xfff5bd,.91,2)
        }
      }
    }
    glow.flush()
  }
}
