import * as THREE from 'three'
import type { C, V, IslandArt } from './atelier'
import {TAU, PI, cos, sin} from './atelier'

/** An instanced cloud of petals, leaves or sparks. Positions derive from absolute
 * scene time, so a distant island may be culled without interrupting its breeze. */
export function drift(a:IslandArt,origins:V[],count:number,tones:C[],s:number,flow:'fall'|'rise'|'wind'='fall',r=5){
  const {dice:d}=a
  const pos=[-.55,0,0,0,.093,.827,.54,.219,.147, -.55,0,0,.54,.219,.147,.075,-.147,-1.08]
  const geo=new THREE.BufferGeometry()
  geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3))
  geo.computeVertexNormals()
  const glow=flow==='rise'
  const material=glow?new THREE.MeshBasicMaterial({side:THREE.DoubleSide}):new THREE.MeshLambertMaterial({side:THREE.DoubleSide})
  const n=Math.round((.4+a.q*.3)*count)
  const seeds=Array.from({length:n},(_,i)=>({o:d.pick(origins),t:i/n,p:d.range(0,TAU),f:d.range(.8,1.34),
    w:d.range(.21,1),tint:d.pick(tones),size:d.range(.61,1.29)*s}))
  const cloud=new THREE.InstancedMesh(geo,material,n)
  cloud.name=flow==='fall'?'petals':'radiant dust'
  const obj=new THREE.Object3D()
  seeds.forEach(({tint},i)=>cloud.setColorAt(i,new THREE.Color(tint)))
  const centre=new THREE.Vector3()
  for(const p of origins)centre.add(new THREE.Vector3(...p))
  centre.multiplyScalar(1/origins.length)
  cloud.boundingSphere=new THREE.Sphere(centre,Math.max(...origins.map(p=>centre.distanceTo(new THREE.Vector3(...p))))+r*3+12)
  cloud.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
  a.root.add(cloud)
  a.onDispose(()=>{cloud.dispose();material.dispose()})
  a.animate((time,_dt,night,lit,wind)=>{
    const activity=glow?lit:.41+.59*lit
    cloud.visible=activity>.01&&a.distance<142
    if(!cloud.visible)return
    if(!glow&&material instanceof THREE.MeshLambertMaterial)material.emissive.setRGB(.22*night,.039*night,.083*night)
    for(let j=0;j<n;j++){
      const {o,t,p,f,w,size}=seeds[j]
      const f0=(t+time*f*(flow==='fall'?.097:.15))%1
      const wave=f0*TAU+p, k=r*w
      const ease=Math.min(1,f0*8,(1-f0)*7)
      const x=o[0]+k*cos(p)+.84*sin(wave*1.3)-f0*(flow==='wind'?r*2.5:3.87)*(1+.68*wind)
      const y=o[1]+(glow?1:flow==='wind'?.29:-1)*f0*(flow==='fall'?9.238:6.212)+.68*cos(wave*1.558)
      const z=o[2]+k*sin(p)+1.63*sin(wave*.667)
      obj.position.set(x,y,z)
      obj.rotation.set(time*f*2+p+.6,wave*1.906,p+wave*1.209+PI)
      obj.scale.setScalar(ease*size*activity)
      obj.updateMatrix()
      cloud.setMatrixAt(j,obj.matrix)
    }
    cloud.instanceMatrix.needsUpdate=true
  })
}
