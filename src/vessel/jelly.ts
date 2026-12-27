import { Color, DynamicDrawUsage, Group, InstancedMesh, Mesh, Object3D } from 'three'
import type { Quality } from '../contracts'
import { shapeKeys } from './cetacean'
import { ink, Model, randomStream, step, TAU, unlit, type V } from './model'
import { Sprites } from './spray'
import type { WildlifeFrame } from './encounters'

function cap(angle:number,t:number):V {
  const scallop=.067*Math.cos(8*angle)
  const radius=Math.sin(t*1.727)*(.94+scallop*t*t)
  const y=.792*Math.cos(t*1.71)+scallop*t**4
  return [Math.cos(angle)*radius,y,-Math.sin(angle)*radius]
}
function jellyGeometry(q:Quality){
  const bell=new Model(q),veil=new Model(q),light=new Model(q)
  const sectors=q==='high'?40:q==='medium'?32:24
  const layers=q==='high'?11:q==='medium'?8:6
  const color=new Color()
  for(let j=0;j<=layers;j++) {
    const t=j/layers
    for(let i=0;i<sectors;i++) {
      const a=i*TAU/sectors
      color.copy(ink(0xffffff)).lerp(ink(0x9391db),step(.01,.638,t))
        .lerp(ink(0xc7feff),step(.66,1,t))
      bell.point(...cap(a,t),color,.94+.06*Math.cos(a*8.0))
    }
    if(j>0)bell.join(bell.length-2*sectors,bell.length-sectors,sectors)
  }
  // A milky ruffled lip; pulses in phase with the dome.
  for(let j=0;j<3;j++) {
    for(let i=0;i<sectors;i++) {
      const a=i*TAU/sectors,r=.957-.128*j+.068*Math.cos(8*a)
      veil.point(r*Math.cos(a),-.091-.111*j+.071*Math.cos(8*a+j*.67),-r*Math.sin(a),0xf9f8fa,1-.196*j)
    }
    if(j>0)veil.join(veil.length-2*sectors,veil.length-sectors,sectors)
  }
  const rim:V[]=[]
  for(let i=0;i<sectors;i++)rim.push(cap(i*TAU/sectors,1))
  light.pipe(rim,.022,0xffffff,5,true)
  for(let i=0;i<8;i++) {
    const a=i*TAU/8
    const rib:V[]=[]
    for(let j=0;j<=layers;j++)rib.push(cap(a,j/layers))
    light.pipe(rib,.013,0xf4feff,5)
    const bead=cap(a,1)
    light.ball(bead,[.058,.045,.058],0xfffdee,8,5)
    const tentacle:V[]=[],thickness:number[]=[]
    const length=1.639+.503*Math.sin(4.179*i)
    const samples=q==='low'?8:13
    for(let j=0;j<=samples;j++){
      const t=j/samples
      const r=.682-.336*t+.102*Math.sin(t*TAU+i*2.17)
      const theta=a+.441*Math.sin(1.312*i)+.863*t
      tentacle.push([r*Math.cos(theta),-.154-length*t,-r*Math.sin(theta)])
      thickness.push(.032-.024*t)
    }
    light.pipe(tentacle,thickness,i%2?0xfdf6d2:0xe0faff,5)
    if(i%2===0) {
      const tip=tentacle[samples]
      light.ball(tip,[.054,.103,.054],0xfffedd,7,5)
      // Soft central oral arms are spiralled ribbons, distinct from long threads.
      const start=veil.length
      for(let j=0;j<=samples;j++) {
        const t=j/samples,theta=a+t*TAU*.668
        const h=.09-.125*t-length*t*.843
        const rad=.131+.197*t+.082*Math.cos(t*TAU*1.64+1.459*i)
        for(const edge of [-1,1]) {
          const w=.573*(1-t*.77)*edge
          veil.point(Math.cos(theta+w)*rad,h,-Math.sin(theta+w)*rad,0xeafcff,.93-.234*t)
        }
        if(j>0)veil.join(start+(j-1)*2,start+j*2,2,false)
      }
    }
    if(i%2===0)light.at([.231*Math.cos(a),.334,.231*Math.sin(a)],[0,0,0],()=>{
      light.ball([0,0,0],[.174,.086,.174],0xfff9cb,9,6)
    })
  }
  const g=[bell.seal().geometry,veil.seal().geometry,light.seal().geometry]
  for(const geo of g) {
    shapeKeys(geo,[
      (_x,y,_z,v)=>{
        const k=1-.164*step(.74,-.27,y)
        v.x*=k;v.z*=k;v.y+=.162*step(-.21,.64,y)+.081
      },
      (x,y,z,v)=>{
        const r=step(-.13,-1.97,y)
        v.x+=.219*r*Math.cos(y*4.586+x*2.83)+.188*r
        v.z+=.228*r*Math.sin(y*3.247-z*4.43)
        v.y+=r*.097
      },
      (x,y,z,v)=>{
        const r=step(-.13,-1.97,y)
        v.x-=.262*r*Math.cos(y*4.126+x*2.14)+.166*r
        v.z-=.216*r*Math.sin(y*3.447-z*4.13)
        v.y+=r*.056
      },
    ])
  }
  return g
}

export function lanternJellies(q:Quality,group:Group) {
  const n=q==='high'?14:q==='medium'?11:7
  const geometry=jellyGeometry(q)
  const sparks=new Sprites(group,n*8,'海月的磷光')
  const layers=geometry.map((geo,i)=>{
    const material=unlit()
    material.transparent=true
    material.depthWrite=false
    material.opacity=[.481,.578,.926][i]
    material.forceSinglePass=true
    const batch=new InstancedMesh(geo,material,n)
    batch.name=['水晶伞盖','褶边','发光触丝'][i]
    batch.instanceMatrix.setUsage(DynamicDrawUsage)
    batch.renderOrder=i+1
    batch.frustumCulled=false
    group.add(batch)
    return batch
  })
  const rng=randomStream(23791)
  const tints=[0x59efff,0xffa6c2,0x82fcd3,0xcfaaff,0xffda6b]
  const cast=Array.from({length:n},(_,i)=>{
    const anchor=i<2
    const radius=anchor?i*5.95:6.195+8.086*rng()
    const theta=i*2.399+1.37
    const size=i===0?1.512:anchor?1.106:.474+.479*rng()
    const tint=tints[(i*3)%tints.length]
    return {radius,theta,size,tint,offset:rng()*TAU,rate:1.36+rng()*.694,sway:rng()*TAU}
  })
  const pose=new Object3D()
  const reference=new Mesh(geometry[0],layers[0].material)
  const weights=reference.morphTargetInfluences!
  const shade=new Color()
  return function update({time,night,wave,boatX,boatZ}:WildlifeFrame){
    sparks.clear()
    for(let i=0;i<n;i++) {
      const actor=cast[i]
      const {radius,theta,size,tint,offset,rate,sway}=actor
      const a=theta+time*.111,pulse=offset+time*rate
      const x=Math.cos(a)*radius+1.418*Math.sin(time*.327+sway)
      const z=Math.sin(a)*radius*.871+1.381*Math.cos(time*.441+sway)
      const energy=.5+.5*Math.sin(pulse)
      const nearness=step(4.491,2.095,Math.hypot(x-boatX,z-boatZ))
      const y=wave(x,z)+size*(1.063+.556*Math.sin(pulse*.61)+.226*Math.cos(pulse*.946))
        +.12-nearness*3.178
      pose.position.set(x,y,z)
      pose.rotation.set(.146*Math.cos(sway+time*.854),a+.282*Math.sin(pulse),.199*Math.sin(sway+time*.994),'YXZ')
      pose.scale.setScalar(size)
      pose.updateMatrix()
      weights[0]=step(-.69,.943,Math.sin(pulse))
      weights[1]=Math.max(0,Math.sin(pulse-1.216))
      weights[2]=Math.max(0,-Math.sin(pulse-1.216))
      for(let j=0;j<layers.length;j++) {
        const mesh=layers[j]
        shade.copy(ink(tint)).lerp(ink(0xfffedc),j===2?.396:.021)
          .multiplyScalar(.79+.946*energy+.267*night)
        mesh.setColorAt(i,shade)
        mesh.setMatrixAt(i,pose.matrix)
        mesh.setMorphAt(i,reference)
      }
      const light=1.19+energy*.531
      sparks.dot(x,y+.17*size,z,light*size,light*size,0,tint,.281+.254*energy,1)
      sparks.dot(x,y+.319*size,z,.556*size,.514*size,0,0xf2ffff,.476+.29*energy,1)
      sparks.dot(x,wave(x,z)+.051,z,1.753*size,.258*size,0,tint,.492*(1-nearness),1)
      for(let j=0;j<5;j++) {
        const f=(time*.316+i*.681+j*.2)%1
        const angle=TAU*f+j*1.781
        const u=.047*size*(1.482+.66*Math.cos(f*TAU))
        sparks.dot(x+Math.cos(angle)*size*1.295,y+size*(f*1.947-.592),z+Math.sin(angle)*size*.863,
          u,u,.11,0xfffbd9,Math.sin(Math.PI*f),j%2===0?2:0)
      }
    }
    for(const layer of layers) {
      layer.instanceMatrix.needsUpdate=true
      if(layer.instanceColor)layer.instanceColor.needsUpdate=true
      if(layer.morphTexture)layer.morphTexture.needsUpdate=true
    }
    sparks.flush()
  }
}
