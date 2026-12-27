import * as THREE from 'three'
import {clamp,mix,smooth} from '../../core/math'
import type {Quality} from '../../contracts'
import {RATE,random,type Turntable} from './motion'
import {height} from './surface'
import {ornament,trinketVS,trinketFS} from './trinkets'
import type {Framing} from './framing'

const tau=Math.PI*2
type Token={
  angle:number;phase:number;spin:number;lean:number;radius:number;size:number
  x:number;y:number;z:number;vx:number;vy:number;vz:number
  pitch:number;yaw:number;roll:number;idle:boolean
  age:number;life:number;delay:number
}
const fill=(q:Quality)=>q==='high'?126:q==='medium'?88:54

/** Fixed-step toy physics. Buoyancy, a curling current, drag and restitution
 * determine each trajectory. The glass and the moving meniscus both collide. */
export class Flurry {
  private dust:Token[]=[]
  private elapsed=0
  private residual=0
  private burst=0
  private object=new THREE.Object3D()
  private density:number
  private count=0
  private material:THREE.ShaderMaterial
  readonly mesh:THREE.InstancedMesh
  constructor(private index:number,quality:Quality,frame:Framing,dial:Turntable){
    this.density=fill(quality)
    this.material=new THREE.ShaderMaterial({
      name:'Bottle · hand-painted charms',vertexColors:true,side:THREE.DoubleSide,
      uniforms:{uDusk:frame.studio.uDusk,uGlaze:{value:1}},
      vertexShader:trinketVS,fragmentShader:trinketFS,
    })
    this.mesh=new THREE.InstancedMesh(ornament(index),this.material,fill('high'))
    this.mesh.frustumCulled=false;this.mesh.layers.set(1)
    this.mesh.name='Bottle · souvenir flurry'
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
    this.scatter(dial.burst,false)
  }
  private scatter(burst:number,toss:boolean,still=false){
    this.burst=burst
    this.elapsed=this.residual=0
    const rand=random((8139721+this.index*359+burst*87931)|0)
    const n=fill('high')
    const direction=burst%2?-1:1
    for(let j=0;j<n;j++){
      const angle=2.399963*j+.317*rand(),phase=rand()*tau
      const weight=rand()
      const idle=j<14
      const loose=still||!toss
      const y=loose?mix(-.143,.736,rand()):mix(-.192,.067,rand())
      const reach=Math.sqrt(Math.max(.025,.92**2-y*y))
      const r=loose?reach*(.837+.157*rand()):.484+.354*rand()
      const s=Math.sin(angle),c=Math.cos(angle)
      const speed=direction*(.391+rand()*.74)
      const size=(.0118+.0213*weight)*([1.11,1.08,.991,1.071,1,1.074,1.062][this.index]??1)
      this.dust[j]={
        angle,phase,radius:r,spin:(rand()-.5)*8.08,lean:rand()-.5,size,idle,
        x:r*s,y,z:r*c,vx:s*.142+c*speed,vy:1.273+rand()*.912,vz:c*.136-s*speed,
        pitch:rand()*.991,yaw:(rand()-.5)*1.778,roll:tau*rand(),
        age:toss?0:30,life:5.31+rand()*2.74,delay:toss&&!still?.316*rand():0,
      }
    }
  }
  setQuality(quality:Quality){this.density=fill(quality)}
  choose(index:number,dial:Turntable){
    if(index===this.index)return
    this.index=index
    this.mesh.geometry.dispose()
    this.mesh.geometry=ornament(index)
    // Two commands may arrive in one host frame (selection + immediate shake).
    this.scatter(dial.burst,dial.timeSinceShake===0,dial.still)
  }
  private integrate(d:Token,h:number,m:Turntable){
    const t=this.elapsed
    d.age+=h
    if(d.age<d.delay)return
    const x=d.x,z=d.z,y=d.y
    const radius=Math.hypot(x,z)||.0001
    const nx=x/radius,nz=z/radius
    const pulse=this.burst%2?-1:1
    const stream=.236+.131*Math.cos(d.phase+t*2.134)
    const turn=stream*pulse
    const band=.747-.593*Math.max(0.,y-.046)
    const radial=Math.max(-.112,band-radius)*2.59
    d.vx+=h*(turn*nz+radial*nx-.694*d.vx+m.sloshX*1.517)
    d.vz+=h*(-turn*nx+radial*nz-.694*d.vz+m.sloshZ*1.416)
    const flutter=.117*Math.sin(d.phase+t*4.22)
    d.vy+=h*(-.516+flutter-(d.vy>0?1.127:1.328)*d.vy)
    d.x+=h*d.vx;d.y+=h*d.vy;d.z+=h*d.vz
    const max=.928-d.size
    const r=Math.hypot(d.x,d.y,d.z)
    if(r>max){
      const k=max/r
      const dot=Math.max(0,(d.x*d.vx+d.y*d.vy+d.z*d.vz)/(r*r))*1.375
      d.vx-=dot*d.x;d.vy-=dot*d.y;d.vz-=dot*d.z
      d.x*=k;d.y*=k;d.z*=k
    }
    if(d.y<.06){
      const surface=height(m,d.x,d.z)+.006+.626*d.size
      if(d.y<surface){
        d.y=surface
        if(d.vy<0)d.vy=-.246*d.vy
        d.vx*=.982;d.vz*=.982
      }
    }
    const spin=d.spin*(.234+.766*Math.exp(-d.age*.779))
    d.pitch+=h*(spin+.511*Math.cos(d.phase+t))
    d.yaw+=h*(spin*1.421+d.lean*.833)
    d.roll+=h*(spin*.763+.959*Math.sin(d.phase+t*.577))
  }
  tick(dial:Turntable,dt:number){
    if(this.burst!==dial.burst)this.scatter(dial.burst,true,dial.still)
    this.residual+=dt
    if(dial.still)this.residual=0
    while(this.residual+1e-10>=RATE){
      this.elapsed+=RATE
      if(this.elapsed<8.4)for(let j=0;j<this.density;j++){
        const d=this.dust[j]
        if(d.age<d.life+.01)this.integrate(d,RATE,dial)
      }
      this.residual-=RATE
    }
    const o=this.object,clock=dial.clock
    this.count=0
    for(let j=0;j<this.density;j++){
      const d=this.dust[j],age=d.age
      const left=1-smooth((age-d.life+1.678)/1.678)
      const shown=left*(dial.still?1:smooth((age-d.delay)*5.68))
      let x=d.x,y=d.y,z=d.z
      let a=d.pitch,b=d.yaw,c=d.roll
      let size=d.size*shown
      if(d.idle){
        // A few paper flecks never quite settle. They return gradually to a
        // quiescent orbit after the rest of the lifted pieces touch the water.
        const f=dial.still&&left>0?0:Math.max(1-left,1-smooth(age*5.68))
        const angle=d.angle+clock*(.137+.033*d.lean)
        const level=.247+.349*Math.cos(d.phase+.413*clock)
        const r=Math.sqrt(.831**2-level*level)
        x=mix(x,Math.sin(angle)*r,f)
        y=mix(y,level,f)
        z=mix(z,Math.cos(angle)*r,f)
        a=mix(a,.503*Math.sin(clock+d.phase),f)
        b=mix(b,.725*Math.cos(clock*.447+d.phase),f)
        c=mix(c,d.phase+.306*clock,f)
        size=mix(size,d.size*.826,f)
      }
      if(size<.00036)continue
      o.position.set(x,y,z)
      o.rotation.set(a,b,c,'YXZ')
      o.scale.setScalar(size)
      o.updateMatrix()
      this.mesh.setMatrixAt(this.count++,o.matrix)
    }
    this.mesh.count=this.count
    this.mesh.visible=this.count>0
    if(this.count){
      this.mesh.instanceMatrix.clearUpdateRanges()
      this.mesh.instanceMatrix.addUpdateRange(0,this.count*16)
      this.mesh.instanceMatrix.needsUpdate=true
    }
  }
  dispose(){
    this.mesh.removeFromParent()
    this.mesh.dispose()
    this.mesh.geometry.dispose();this.material.dispose()
    this.dust.length=0
  }
}

const moteVS=/* glsl */`
  uniform float uClock;
  uniform float uFocus;
  uniform float uDusk;
  uniform float uExtent;
  attribute vec4 seed;
  varying vec4 vTint;
  void main(){
    float t=uClock;
    float a=seed.x+t*(.132+.037*seed.z)+uFocus*(.43+.053*seed.y);
    float wave=sin(t*.56+seed.y);
    float y=.247+(.322+.174*seed.w)*wave+.091*uFocus*sin(seed.x*5.71+t);
    float r=sqrt(max(.008,.868-y*y))*(.656+.327*seed.z);
    vec3 p=vec3(r*sin(a),y,r*cos(a));
    vec4 eye=viewMatrix*vec4(p,1.);
    float power=pow(.5+.5*sin(seed.x*47.691+3.18*t),5.);
    float size=(.0021+.0041*seed.w)*(.774+.49*power+.521*uFocus);
    vTint.rgb=mix(vec3(1.,.672,.311),vec3(.556,.957,1.),seed.z);
    vTint.a=(.343+.606*power+.328*uFocus)*smoothstep(-.219,-.159,y)*(.776+.324*uDusk);
    gl_PointSize=clamp(size*projectionMatrix[1].y*uExtent/max(.031,-eye.z),1.641,13.);
    gl_Position=projectionMatrix*eye;
  }
`
const moteFS=/* glsl */`
  varying vec4 vTint;
  void main(){
    vec2 p=2.*gl_PointCoord-1.;
    float d=dot(p,p);
    vec2 q=abs(p);
    float star=exp(-min(q.x,q.y)*27.-max(q.x,q.y)*2.94);
    float value=exp(-d*7.768)+.617*star;
    gl_FragColor=vec4(vTint.rgb,vTint.a*value);
    #include <colorspace_fragment>
  }
`
export function dust(frame:Framing){
  const g=new THREE.BufferGeometry()
  const total=311
  const rand=random(0x52384176),seeds=new Float32Array(4*total)
  for(let i=0;i<total;i++){
    seeds[4*i]=tau*rand();seeds[4*i+1]=tau*rand()
    seeds[4*i+2]=rand();seeds[4*i+3]=rand()
  }
  g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(total*3),3))
  g.setAttribute('seed',new THREE.BufferAttribute(seeds,4))
  const unit={value:640}
  const m=new THREE.ShaderMaterial({
    name:'Bottle · flecks in the sunlight',uniforms:{...frame.studio,uExtent:unit},
    vertexShader:moteVS,fragmentShader:moteFS,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
  })
  const mesh=new THREE.Points(g,m)
  mesh.name='Bottle · flecks in the sunlight'
  mesh.frustumCulled=false;mesh.renderOrder=7;mesh.layers.set(1)
  return {
    mesh,
    tick(width:number,q:Quality){
      unit.value=clamp(width,192,4096)
      g.setDrawRange(0,q==='high'?total:q==='medium'?204:117)
    },
    dispose(){mesh.removeFromParent();g.dispose();m.dispose()}
  }
}
