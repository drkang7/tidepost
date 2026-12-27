import * as THREE from 'three'
import {approach,clamp,distance, mix, rng, smooth, TAU, type Point} from '../core/math'
import {ports,relics,type Harbor,type Relic} from '../content/world'
import {reefs,wonders} from '../content/shoals'
import {illuminated} from '../core/archive'
import type {EnvironmentFrame,Quality} from '../contracts'
import type {Voyage} from '../core/voyage'

export function texture(draw:(ctx:CanvasRenderingContext2D,side:number)=>void,side=128){
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=side
  draw(canvas.getContext('2d')!,side)
  const t=new THREE.CanvasTexture(canvas)
  t.colorSpace=THREE.SRGBColorSpace
  return t
}

const aura=()=>texture((g,s)=>{
  const gradient=g.createRadialGradient(s/2,s/2,0,s/2,s/2,s/2)
  for(const [at,opacity] of [[0,1],[.055,.99],[.107,.51],[.227,.24],[.47,.09],[.75,.024],[1,0]]){
    gradient.addColorStop(at,'rgba(255,255,255,'+opacity+')')
  }
  g.fillStyle=gradient;g.fillRect(0,0,s,s)
})
const glint=()=>texture((g,s)=>{
  g.translate(s*.5,s*.5)
  g.fillStyle='#fffceb'
  g.beginPath();g.moveTo(0,-s/2)
  for(let i=0;i<4;i++){
    g.quadraticCurveTo(0,0,i%2===0?s*.37:s*.5,0)
    g.rotate(Math.PI*.5)
  }
  g.closePath();g.fill()
})
const ring=()=>texture((g,s)=>{
  g.lineCap='round'
  g.strokeStyle='white'
  g.translate(s/2,s/2)
  g.lineWidth=2
  for(let i=0;i<12;i++){
    g.beginPath()
    g.arc(0,0,s*.435,0,Math.PI/7.6)
    g.stroke()
    g.rotate(Math.PI/6)
  }
  g.lineWidth=1
  g.beginPath();g.arc(0,0,s*.384,0,TAU);g.stroke()
},256)

function sprite(map:THREE.Texture,color:string,size:number,group:THREE.Object3D,add=true){
  const m=new THREE.SpriteMaterial({map,color,depthWrite:false,blending:add?THREE.AdditiveBlending:THREE.NormalBlending,transparent:true,fog:false})
  const p=new THREE.Sprite(m);p.renderOrder=11;p.scale.setScalar(size);group.add(p)
  return p
}

const beamVS=/* glsl */`
varying vec2 v; varying float sideFacing;
void main(){
  vec4 p=modelViewMatrix*vec4(position,1.);
  v=uv;
  sideFacing=abs(dot(normalize(normalMatrix*normal),normalize(-p.xyz)));
  gl_Position=projectionMatrix*p;
}`
const beamFS=/* glsl */`
uniform vec3 tint; uniform float force;
varying vec2 v; varying float sideFacing;
void main(){
  float grad=pow(max(0.,1.-v.y),2.35);
  float a=smoothstep(.03,.9,sideFacing)*grad*(.74+.26*sin(v.x*6.283185));
  gl_FragColor=vec4(tint,force*a);
  #include <colorspace_fragment>
}`
function beacon(p:Harbor,root:THREE.Group,atlas:THREE.Texture,spark:THREE.Texture){
  const geometry=new THREE.CylinderGeometry(11,.48,168,28,1,true)
  geometry.translate(0,84,0).rotateX(Math.PI/2)
  const uniforms={tint:{value:new THREE.Color(p.light)},force:{value:.08}}
  const material=new THREE.ShaderMaterial({uniforms,vertexShader:beamVS,fragmentShader:beamFS,
    transparent:true,depthWrite:false,side:THREE.DoubleSide,blending:THREE.AdditiveBlending})
  material.forceSinglePass=true
  const pole=new THREE.Group()
  const beam=new THREE.Mesh(geometry,material)
  pole.add(beam)
  const glow=sprite(atlas,p.light,15,pole),tip=sprite(spark,'#fff8da',3.8,pole)
  root.add(pole)
  const tmp=new THREE.Vector3()
  let charge=0
  return {
    pole,update(f:EnvironmentFrame,lit:number,night:number,celebrate:number,focus:boolean) {
      const dx=pole.position.x-f.camera.position.x,dz=pole.position.z-f.camera.position.z
      const range=Math.hypot(dx,dz)
      pole.visible=(lit>.01||focus)&&range<510
      if(!pole.visible)return
      tmp.subVectors(f.camera.position,pole.position).normalize().multiplyScalar(p.id==='home'?2.1:1.3)
      const yaw=f.time*.43+p.x*.3
      const turn=p.id==='home'?yaw:yaw*.52
      const tilt=p.id==='home'?-.02:-.11
      beam.rotation.set(tilt,turn,0,'YXZ')
      const front=Math.pow(Math.max(0,-(dx*Math.sin(turn)+dz*Math.cos(turn))/(range||1)),16)
      const haze=(1-smooth((range-295)/210))
      // The lantern chamber surrounds the camera on the first homecoming
      // close-up. Preserve the brass spokes through the near-field glare.
      if(p.id==='home'&&celebrate>0)celebrate*=.46+.54*smooth((range-24)/44)
      charge=lit*(.73+night*.31)+celebrate*1.25
      const pulse=focus?.39+.31*Math.sin(f.time*2.55):0
      const radiance=(charge+pulse)*haze
      uniforms.force.value=haze*lit*(night*.19+f.storm*.13+celebrate*.09+.016)*(p.id==='home'?1:.69)
      beam.visible=uniforms.force.value>.018
      const apparent=Math.max(1,range/136)
      glow.material.opacity=radiance*(.69+.58*front)
      tip.material.opacity=radiance*(.43+.47*front)+.4*pulse
      glow.position.copy(tmp);tip.position.copy(tmp)
      glow.scale.setScalar((10+5*lit+6.5*celebrate+night*4)*apparent)
      tip.scale.setScalar((2.3+3.85*front+5*celebrate+pulse*3.5)*apparent)
      tip.material.rotation=.15*Math.sin(f.time*1.4)
    },
    dispose(){geometry.dispose();material.dispose();glow.material.dispose();tip.material.dispose()}
  }
}
export type Light=ReturnType<typeof beacon>

/** A burst of letter corners and moths released when a postmark is recovered. */
export function particles(quality:Quality,spark:THREE.Texture){
  const count=quality==='high'?224:quality==='medium'?128:64
  const root=new THREE.Group(),random=rng(327726)
  const geom=new THREE.BufferGeometry()
  const points=new Float32Array(count*3)
  const paint=new Float32Array(count*3)
  const pos=new THREE.BufferAttribute(points,3)
  const color=new THREE.BufferAttribute(paint,3)
  geom.setAttribute('position',pos);geom.setAttribute('color',color)
  const motion=Array.from({length:count},()=>[random()*TAU,random()**.6,.35+random()*.64,random()*3.5])
  const look=new THREE.PointsMaterial({vertexColors:true,map:spark,transparent:true,
     size:.56,sizeAttenuation:true,blending:THREE.AdditiveBlending,depthWrite:false})
  const system=new THREE.Points(geom,look)
  system.frustumCulled=false;system.renderOrder=15;root.add(system)
  let at=-10
  let size=1
  function fire(t:number,p:THREE.Vector3,ink='#ffb464',power=1){
    at=t;size=power;root.position.copy(p)
    const tint=new THREE.Color(ink)
    const warm=new THREE.Color('#fff7cd')
    for(let n=0;n<count;n++){
      const use=n%3===2?tint:warm
      color.setXYZ(n,use.r,use.g,use.b)
    }
    color.needsUpdate=true
  }
  function update(t:number){
    const life=t-at
    system.visible=life>=0&&life<3.65
    if(!system.visible)return
    look.opacity=(1-smooth((life-.3)/3.25))
    look.size=(.64+life*.31)*size
    for(let n=0;n<count;n++){
      const [theta,s,y,d]=motion[n]
      const v=Math.max(0,life-d*.105)
      const a=theta+v*s*.32,r=(.6+9*(1-Math.exp(-v*1.85))*s+.9*v)*size
      pos.setXYZ(n,Math.cos(a)*r,(11*y*v-3.7*v*v+Math.sin(theta*6))*size,Math.sin(a)*r)
    }
    pos.needsUpdate=true
  }
  return {root,fire,update,dispose(){geom.dispose();look.dispose()}}
}

function treasure(r:Relic,atlas:THREE.Texture,spark:THREE.Texture,ringMap:THREE.Texture) {
  const g=new THREE.Group()
  g.position.set(r.x,0,r.z)
  const tag=r.kind==='bottle'?'#67d8c3':r.kind==='buoy'?'#ed5a32':'#ffbf93'
  const paint=new THREE.MeshLambertMaterial({color:tag,emissive:tag,emissiveIntensity:.27})
  const accent=new THREE.MeshLambertMaterial({color:'#ffecbc',emissive:'#fff2ba',emissiveIntensity:.36})
  const body=new THREE.Mesh(new THREE.LatheGeometry((r.kind==='bottle'?
    [[0,-.34],[.235,-.27],[.235,.22],[.087,.34],[.085,.5],[.116,.5],[.116,.59],[0,.59]]:
    r.kind==='buoy'?[[0,-.44],[.41,-.1],[.41,.17],[.31,.35],[.14,.46],[.14,.64],[0,.64]]:
    [[0,-.22],[.44,-.05],[.48,.12],[.3,.28],[0,.37]]).map(([x,y])=>new THREE.Vector2(x,y)),12),paint)
  const band=new THREE.Mesh(new THREE.CylinderGeometry(r.kind==='shell'?.423:.262,r.kind==='shell'?.453:.27,.185,12),accent)
  if(r.kind==='buoy')band.scale.set(1.59,1,1.59)
  band.position.y=.075
  body.add(band)
  body.position.y=.28
  if(r.kind==='bottle')body.rotation.z=.74
  if(r.kind==='shell')body.scale.z=.65
  g.add(body)
  const glow=sprite(atlas,'#ffc065',6.7,g)
  const gleam=sprite(spark,'#ffe7a8',1.4,g)
  const spot=new THREE.Mesh(new THREE.PlaneGeometry(4.8,4.8),new THREE.MeshBasicMaterial({color:'#fff0bb',map:ringMap,transparent:true,depthWrite:false}))
  spot.rotation.x=-Math.PI/2
  g.add(spot)
  return {g,update(f:EnvironmentFrame,wave:(x:number,z:number)=>number,obtained:boolean){
    const dist=distance(f.boat,r)
    g.visible=!obtained && dist<146
    if(!g.visible)return
    g.position.y=wave(r.x,r.z)
    body.visible=dist<72
    const t=f.time+r.index*2.32
    body.rotation.y=t*.64
    body.rotation.x=.18*Math.sin(t*2)
    spot.position.y=.075
    spot.material.opacity=.5*(1-smooth((dist-33)/33))
    spot.rotation.z=-t*.5
    const size=clamp((dist+13)/40,.9,4)
    glow.position.y=.94;gleam.position.y=1.61+.24*Math.sin(t*2.27)
    glow.scale.setScalar(6*size)
    glow.material.opacity=.72+.23*Math.sin(t*3.1)
    gleam.scale.setScalar((1.05+Math.sin(t*3)*.34)*size)
    gleam.material.rotation=t*.62
    gleam.material.opacity=1-smooth((dist-90)/56)
  },dispose(){
    for(const p of [body,band,spot]){p.material.dispose();p.geometry.dispose()}
    glow.material.dispose();gleam.material.dispose()
  }}
}
export class Signals {
  root=new THREE.Group()
  glow=aura()
  spark=glint()
  ring=ring()
  beacons=ports.map(p=>beacon(p,this.root,this.glow,this.spark))
  objects=relics.map(p=>treasure(p,this.glow,this.spark,this.ring))
  sparks:ReturnType<typeof particles>
  pier:THREE.Mesh<THREE.PlaneGeometry,THREE.MeshBasicMaterial>
  constructor(q:Quality){
    this.root.name='航标与信物'
    this.root.userData.noReflection=true
    this.sparks=particles(q,this.spark)
    this.pier=new THREE.Mesh(new THREE.PlaneGeometry(15,15),new THREE.MeshBasicMaterial({
      map:this.ring,color:'#ffed9a',transparent:true,depthWrite:false
    }))
    this.pier.rotation.x=-Math.PI/2
    this.root.add(this.sparks.root,this.pier,...this.objects.map(x=>x.g))
  }
  update(f:EnvironmentFrame,v:Voyage|null,wave:(x:number,z:number)=>number,night:number,lit:number[],hint:boolean,play=true){
    this.sparks.update(f.time)
    this.objects.forEach((o,i)=>o.update(f,wave,!v||!play||v.data.relics.includes(i)))
    this.beacons.forEach((b,i)=>{
      const focus=!!v?.target&&hint&&ports[i]===v.target&&v.phase==='sail'&&play
      const burst=v?.phase==='kindle'&&v.docked===ports[i]?Math.exp(-((v.phaseTime-.87)**2)*4.75):0
      b.update(f,lit[i],night,burst,focus)
    })
    const port=v?.guide?.kind==='port'?ports[v.guide.index]:undefined
    this.pier.visible=!!v&&play&&v.phase==='sail'&&hint&&!!port&&distance(f.boat,port.dock)<95
    if(this.pier.visible&&port){
      const {x,z}=port.dock
      this.pier.position.set(x,wave(x,z)+.16,z)
      this.pier.rotation.z=f.time*.26
      this.pier.material.opacity=.62+.15*Math.sin(f.time*2.3)
    }
  }
  dispose(){
    this.beacons.forEach(x=>x.dispose());this.objects.forEach(x=>x.dispose())
    this.pier.geometry.dispose();this.pier.material.dispose();this.sparks.dispose()
    this.glow.dispose();this.spark.dispose();this.ring.dispose()
  }
}
