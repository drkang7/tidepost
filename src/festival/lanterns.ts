import * as THREE from 'three'
import {home,ports,type Harbor} from '../content/world'
import {shores} from '../content/shoals'
import {swellsGLSL} from '../sea/waves'
import {type Clock,type V,type Xyz,site,stations,rnd,TAU,abs,cap,fade,max,sin,cos,sqrt,planarDistance,inFrame,attention} from './timeline'
import {color,Facets,SparkBatch} from './paint'

const tones=[0xffac4b,0xff982d,0xffcb52,0xff6744,0xffc35f,0xff844c,0xffb447]
const WAX=0xffcc68
function lotus(full:boolean){
  const b=new Facets()
  const n=full?6:4
  const p=(i:number,r:number,y:number):Xyz=>[sin(i*TAU/n)*r,y,cos(i*TAU/n)*r]
  for(let i=0;i<n;i++){
    const j=i+1
    b.quad(p(i,.362,-.099),p(j,.362,-.099),p(j,.511,.061),p(i,.511,.061),0x6c3826)
    b.tri(p(i,.511,.061),p(j,.511,.061),[0,.041,0],0xb95f2f)
    b.quad(p(i,.256,.076),p(j,.256,.076),p(j,.273,.544),p(i,.273,.544),i%2?0xffda78:0xffe79b,1)
    b.tri(p(i,.273,.543),p(j,.273,.543),[0,.524,0],0xf68831,1)
    if(!full)continue
    const tip=p(i+.5,.625,.226)
    b.tri(p(i,.291,.071),tip,p(j,.289,.074),0xee793e)
    b.tri(p(i,.509,.067),tip,p(i,.29,.066),0xffaf4d)
    b.tri(p(j,.509,.067),tip,p(j,.29,.066),0xc74e31)
    b.quad(p(i,.284,.496),p(j,.284,.496),p(j,.287,.546),p(i,.287,.546),0xd97b29)
    b.quad(p(i-.035,.267,.074),p(i+.035,.267,.074),p(i+.035,.287,.523),p(i-.035,.287,.523),0xc46734)
  }
  if(full){
    for(let i=0;i<4;i++)b.tri(p(i*1.5,.068,.513),p((i+1)*1.5,.068,.513),[.026,.733,.025],0xffedac,2)
  }
  return b.geometry()
}

class Floats {
  private model:THREE.BufferGeometry
  private material=new THREE.ShaderMaterial({
    name:'Festival · beeswax and oiled paper',
    side:THREE.DoubleSide,
    vertexShader:/* glsl */`
      attribute vec4 aLight;
      attribute vec3 aTint;
      attribute float aMark;
      varying vec3 v;
      void main(){
        vec3 p=position;
        if(aMark>1.5) p.x+=max(0.,p.y-.55)*(aLight.w-1.)*.914;
        vec4 eye=modelViewMatrix*instanceMatrix*vec4(p,1.);
        vec3 wood=aTint*(vec3(.537,.486,.419)+aLight.xyz*.363);
        vec3 paper=mix(aTint,aLight.rgb,.619)*1.083*aLight.w;
        paper+=vec3(.177,.087,.019)*(1.-abs(p.y-.313));
        v=aMark<.5?wood:paper;
        if(aMark>1.5)v=vec3(1.,.917,.556)*aLight.w;
        gl_Position=projectionMatrix*eye;
      }`,
    fragmentShader:/* glsl */`
      varying vec3 v;
      void main(){
        gl_FragColor=vec4(v,1.);
        #include <colorspace_fragment>
      }`,
  })
  private lamps:THREE.InstancedBufferAttribute
  readonly mesh:THREE.InstancedMesh
  constructor(full:boolean,capacity:number){
    this.model=lotus(full)
    this.lamps=new THREE.InstancedBufferAttribute(new Float32Array(capacity*4),4)
    this.lamps.setUsage(THREE.DynamicDrawUsage)
    this.model.setAttribute('aLight',this.lamps)
    this.mesh=new THREE.InstancedMesh(this.model,this.material,capacity)
    this.mesh.name=full?'Festival · paper lotuses':'Festival · lanterns in the distance'
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
    this.mesh.frustumCulled=false
    this.mesh.count=0
  }
  reset(){this.mesh.count=0}
  put(m:THREE.Matrix4,c:THREE.Color,power:number){
    const i=this.mesh.count
    if(i>=this.lamps.count)return
    this.mesh.setMatrixAt(i,m)
    this.lamps.setXYZW(i,c.r,c.g,c.b,power)
    this.mesh.count++
  }
  close(){
    const n=this.mesh.count
    this.mesh.visible=n>0
    if(n){
      this.lamps.clearUpdateRanges()
      this.lamps.addUpdateRange(0,n*4)
      this.lamps.needsUpdate=true
      this.mesh.instanceMatrix.clearUpdateRanges()
      this.mesh.instanceMatrix.addUpdateRange(0,n*16)
      this.mesh.instanceMatrix.needsUpdate=true
    }
  }
  dispose(){
    this.mesh.dispose()
    this.model.dispose()
    this.material.dispose()
  }
}

/** A thin area of light follows the sea's exact swells. The planar reflection pass
 * separately reflects each actual lantern, so this only supplies diffuse bounce. */
class Watercolor {
  private geometry=new THREE.InstancedBufferGeometry()
  private centers:THREE.InstancedBufferAttribute
  private tones:THREE.InstancedBufferAttribute
  private uniforms={uTime:{value:0},uStorm:{value:0}}
  private material=new THREE.ShaderMaterial({
    name:'Festival · lamplight on waves',
    uniforms:this.uniforms,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
    side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1,
    vertexShader:/* glsl */`
      uniform float uTime;
      uniform float uStorm;
      attribute vec4 aCenter;
      attribute vec4 aColor;
      varying vec4 vTint;
      varying vec2 vUV;
      ${swellsGLSL}
      void main(){
        vec2 uv=position.xy;
        vec2 d=cameraPosition.xz-aCenter.xy;
        float l=length(d);
        vec2 v=d/max(.01,l);
        vec2 tangent=vec2(-v.y,v.x);
        float lean=1.-smoothstep(.05,1.38,cameraPosition.y/max(.1,l));
        vec2 xy=aCenter.xy+(tangent*uv.x+v*uv.y*(1.+1.62*lean))*aCenter.z;
        vec3 wave=surface(xy);
        vec3 p=vec3(xy.x,wave.x+.047+aCenter.w,xy.y);
        vTint=aColor;
        vTint.a*=.744+.241*sin(dot(xy,vec2(3.794,7.119))+uTime*2.137+wave.x*10.);
        vUV=uv;
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      }`,
    fragmentShader:/* glsl */`
      varying vec4 vTint;
      varying vec2 vUV;
      void main(){
        float d=dot(vUV,vUV);
        float a=(.429*exp(-5.62*d)+.515*exp(-19.31*d))*(1.-smoothstep(.61,.984,d));
        gl_FragColor=vec4(vTint.rgb,vTint.a*a);
        #include <colorspace_fragment>
      }`,
  })
  readonly mesh:THREE.Mesh
  constructor(capacity:number){
    this.material.forceSinglePass=true
    const g=this.geometry
    const plane=new THREE.PlaneGeometry(2,2,3,4)
    g.setAttribute('position',plane.getAttribute('position').clone())
    g.setIndex(plane.index!.clone())
    plane.dispose()
    this.centers=new THREE.InstancedBufferAttribute(new Float32Array(capacity*4),4)
    this.tones=new THREE.InstancedBufferAttribute(new Float32Array(capacity*4),4)
    this.centers.setUsage(THREE.DynamicDrawUsage)
    this.tones.setUsage(THREE.DynamicDrawUsage)
    g.setAttribute('aCenter',this.centers)
    g.setAttribute('aColor',this.tones)
    g.instanceCount=0
    this.mesh=new THREE.Mesh(g,this.material)
    this.mesh.name='Festival · water glints'
    this.mesh.renderOrder=12
    this.mesh.userData.noReflection=true
    this.mesh.frustumCulled=false
  }
  reset(c:Clock){
    this.geometry.instanceCount=0
    this.uniforms.uTime.value=c.scene.time
    this.uniforms.uStorm.value=c.scene.storm
  }
  put(x:number,z:number,r:number,c:THREE.Color,power:number){
    const i=this.geometry.instanceCount
    if(i>=this.centers.count)return
    this.centers.setXYZW(i,x,z,r,0)
    this.tones.setXYZW(i,c.r,c.g,c.b,power)
    this.geometry.instanceCount++
  }
  close(){
    const n=this.geometry.instanceCount
    this.mesh.visible=n>0
    if(n){
      this.centers.clearUpdateRanges()
      this.tones.clearUpdateRanges()
      this.centers.addUpdateRange(0,n*4)
      this.tones.addUpdateRange(0,n*4)
      this.centers.needsUpdate=true
      this.tones.needsUpdate=true
    }
  }
  dispose(){this.material.dispose();this.geometry.dispose()}
}

interface Candle {
  x:number
  z:number
  size:number
  second:number
  tone:number
  drift:number
  phase:number
  visibility:number
  fairway?:boolean
}
interface Field {port:Harbor,items:Candle[],firstFairway:number}

function field(port:Harbor,order:number):Field{
  const random=rnd(984351+order*41587)
  const hero=port===home
  const maxLamps=hero?372:136
  const items:Candle[]=[]
  for(let attempt=0;attempt<maxLamps*5&&items.length<maxLamps;attempt++){
    const i=items.length,channel=i%7,side=i%2?1:-1
    const choice=random(),f=random()
    let x=0,z=0
    if(choice<.311){
      const yaw=TAU*random()
      const radius=port.radius+5.49+random()*14.19
      x=radius*sin(yaw)
      z=radius*cos(yaw)
    }else if(choice<.789){
      const phase=channel*.48+f*5.267
      const bend=5.11*sin(phase)+2.253*cos(phase*2.3)
      x=side*(8.31+channel*3.917+f*channel*5.85+bend+(random()-.5)*6.336)
      z=port.radius+4.514+f*(hero?76.371:53.172)+4.637*cos(channel)
    }else{
      x=(random()-.5)*(hero?136:112)
      z=port.radius+6.171+random()*(hero?88.082:69.3)
    }
    if(abs(x)<6&&z<port.radius+17.64&&z>0)continue
    const v=site(port,x,0,z)
    if(shores.some(p=>Math.hypot(p.x-v.x,p.z-v.z)<p.radius+4.019))continue
    if(items.some(p=>(p.x-v.x)**2+(p.z-v.z)**2<2.968))continue
    const dist=Math.hypot(x,z-port.radius)
    const size=.552+.634*random()**1.471+.16*random()
    items.push({
      x:v.x,z:v.z,size,second:8.459+channel*.826+.037*dist+.673*random(),
      tone:tones[Math.floor(random()*tones.length)],
      drift:.087+.084*random(),phase:TAU*random(),visibility:random(),
    })
  }
  // Sparsely paired lights pick up the old mail route in open water. They sit to
  // either side of the sailing lane, leaving a clear path for the postboat.
  const firstFairway=items.length
  const next=ports[(order+1)%ports.length].approach,a=port.approach
  const dx=next.x-a.x,dz=next.z-a.z,length=Math.hypot(dx,dz)||1
  const pairs=Math.max(5,Math.floor(length/18.416))
  for(let i=0;i<pairs;i++){
    const f=(i+.477)/pairs
    const r=6.593+random()*2.387
    for(const side of [-1,1]){
      const x=a.x+dx*f-dz*side*r/length,z=a.z+dz*f+dx*side*r/length
      if(shores.some(p=>Math.hypot(p.x-x,p.z-z)<p.radius+10.92))continue
      if(items.some(p=>(p.x-x)**2+(p.z-z)**2<4.738))continue
      items.push({x,z,size:.748+.413*random(),second:0,tone:side>0?0xffc354:0xff7948,
        drift:.112+.037*random(),phase:TAU*random(),visibility:i%3?.324:random(),fairway:true})
    }
  }
  return {port,items,firstFairway}
}

const scratchA=new THREE.Vector3(),scratchB=new THREE.Vector3()
const sun=0xffc766
interface Bulb {p:V,color:number,t:number,seed:number}

function installStringLights(port:Harbor,index:number){
  const fixtures:Bulb[]=[],wire:number[]=[]
  const cord=(start:Xyz,end:Xyz,sag:number,n:number,i:number)=>{
    site(port,...start,scratchA);site(port,...end,scratchB)
    let prev=scratchA
    for(let j=1;j<=n;j++){
      const f=j/n
      const current=scratchA.clone().lerp(scratchB,f)
      current.y-=4*f*(1-f)*sag
      wire.push(prev.x,prev.y,prev.z,current.x,current.y,current.z)
      prev=current
      if(j===n)continue
      const p=current.clone()
      p.y-=.091
      wire.push(current.x,current.y,current.z,p.x,p.y,p.z)
      fixtures.push({p,color:j%4===2?0xff673f:j%7===0?0x8ff9da:sun,t:5.184+i*.967+f*1.281,seed:index+i+j*.87})
    }
  }
  const r=port.radius
  cord([-3.65,5.731,r+1.884],[3.528,4.316,r+2.016],.531,13,2)
  if(port.id==='home'){
    cord([-8.616,5.62,11.501],[1.768,5.931,13.745],.958,17,0)
    cord([-2.193,8.462,8.704],[7.74,7.569,9.812],1.041,15,1)
    cord([1.768,5.931,13.745],[-3.65,5.731,r+1.884],1.026,23,1)
    cord([4.641,11.36,-.672],[1.768,5.931,13.745],1.129,19,1)
  }else if(port.id==='bell'){
    cord([-15.893,10.991,3.119],[1.986,11.146,3.054],.297,21,1)
  }else if(port.id==='stars'){
    cord([-4.353,9.74,9.662],[6.402,9.815,8.234],.75,15,1)
  }else if(port.id==='whale'){
    cord([-13.641,6.381,10.64],[-2.003,6.119,9.901],.562,17,0)
    cord([-2.003,6.119,9.901],[5.169,6.035,9.996],.668,12,1)
  }else if(port.id==='mill'){
    cord([-1.716,5.214,7.127],[5.193,5.55,6.769],.616,12,1)
  }else if(port.id==='garden'){
    cord([-2.431,6.268,8.95],[2.431,6.268,8.95],.434,9,1)
  }
  const g=new THREE.BufferGeometry()
  g.setAttribute('position',new THREE.Float32BufferAttribute(wire,3))
  const m=new THREE.LineBasicMaterial({color:0x593f2d,transparent:true,opacity:.62,depthWrite:false})
  const mesh=new THREE.LineSegments(g,m)
  mesh.name='Festival · string of lanterns'
  mesh.userData.noReflection=true
  return {
    mesh,
    update(c:Clock,sparks:SparkBatch,range:number){
      const level=c.strength*(c.story?fade(5.05,6.72,c.t):1)*(1-fade(99,176,range))
      mesh.visible=level>.01
      if(!mesh.visible)return
      m.opacity=level*.583
      for(const bulb of fixtures){
        const amount=level*(c.story?fade(bulb.t,bulb.t+.344,c.t):1)*(.918+.082*sin(c.t*3.12+bulb.seed))
        sparks.dot(bulb.p,.173,bulb.color,amount*1.661,0,2.54)
        sparks.dot(bulb.p,.643,bulb.color,amount*.712,1,4.928)
      }
    },
    dispose(){g.dispose();m.dispose()}
  }
}

export class Lanterns {
  readonly root=new THREE.Group()
  private fields=ports.map((p,i)=>field(p,i))
  private near=new Floats(true,474)
  private far=new Floats(false,844)
  private pool=new Watercolor(768)
  private strings=ports.map(installStringLights)
  private item=new THREE.Object3D()
  private light=new THREE.Vector3()

  constructor(){
    this.root.name='Festival · seven wakes of light'
    this.root.add(this.near.mesh,this.far.mesh,this.pool.mesh,...this.strings.map(s=>s.mesh))
  }
  update(c:Clock,sparks:SparkBatch){
    const {t,scene,wave,story,q}=c
    const camera=scene.camera.position,boat=scene.boat
    const retreat=cap((.776-scene.camera.aspect)/.334)
    const far=(q===2?193:q===1?164:129)+retreat*89
    const near=q===2?56:q===1?34:19
    const fraction=q===2?1:q===1?.736:.468
    this.near.reset();this.far.reset();this.pool.reset(c)
    for(let i=0;i<this.fields.length;i++){
      const {port,items,firstFairway}=this.fields[i]
      const range=planarDistance(camera,port)
      this.strings[i].update(c,sparks,range-retreat*attention(scene.camera,stations[i])*106)
      // The route extends all the way to the next port. Do not cull those
      // lights together with the source harbour as the boat crosses the bay.
      const distant=range>far+145
      const twinkle=story?fade(7.63+i*.44,8.77+i*.443,t):1
      if(twinkle>.001&&range<323){
        const glow=twinkle*c.strength*(1-fade(156,323,range))
        this.light.copy(stations[i])
        const dx=camera.x-this.light.x,dz=camera.z-this.light.z
        const len=Math.hypot(dx,dz)||1
        this.light.x+=dx*2.127/len;this.light.z+=dz*2.127/len
        sparks.dot(this.light,8.624,0xffcc7c,.746*glow,1,3.624)
        sparks.dot(this.light,3.267,0xffeeb3,glow,3,3.93,t*.185)
      }
      if(story&&port!==home)continue
      for(let j=distant?firstFairway:0;j<items.length;j++){
        const lamp=items[j]
        if(lamp.visibility>fraction||story&&lamp.fairway)continue
        if((lamp.x-camera.x)**2+(lamp.z-camera.z)**2>(far+8)**2)continue
        const rise=story?fade(lamp.second,lamp.second+.861,t):1
        if(rise<.002)continue
        const phase=t*lamp.drift+lamp.phase
        // Nearby lanterns share the same current. A small independent bob keeps
        // their wakes from marching in lockstep or intersecting one another.
        const flow=.114*t+lamp.x*.041+lamp.z*.033
        let x=lamp.x+1.379*sin(flow)+.574*cos(.196*t+lamp.z*.051)+.085*sin(phase)
        let z=lamp.z+1.171*cos(.811*flow)+.514*sin(.22*t+lamp.x*.043)+.074*cos(phase)
        const fromBoat=Math.hypot(boat.x-x,boat.z-z)
        if(fromBoat<6.11){
          const push=(6.11-fromBoat)*.8/max(.041,fromBoat)
          x+=(x-boat.x)*push;z+=(z-boat.z)*push
        }
        const d=sqrt((camera.x-x)**2+(camera.z-z)**2+camera.y**2)
        if(d>far||!inFrame(scene.camera,x,.332,z,5.872))continue
        const strength=rise*c.strength*(1-fade(far*.688,far,d))*fade(.844,3.617,d)*fade(.153,.962,fromBoat)
        if(strength<.004)continue
        const y=wave(x,z)
        const s=lamp.size*strength*(1+.00274*d)
        const light=color(lamp.tone)
        const power=.951+.083*sin(t*5.63+lamp.phase)+.034*sin(11.46*t+3.17*lamp.phase)
        const obj=this.item
        obj.position.set(x,y+.026,z)
        obj.scale.setScalar(s)
        const close=d<near
        if(close){
          const kx=(wave(x+.165,z)-y)/.165,kz=(wave(x,z+.165)-y)/.165
          obj.rotation.set(-Math.atan(kz),lamp.phase+.28*sin(phase*1.517),Math.atan(kx),'ZXY')
        }else obj.rotation.set(.04*sin(phase),lamp.phase,0)
        obj.updateMatrix()
        ;(close?this.near:this.far).put(obj.matrix,light,power)
        const waterReach=q===0?34:116
        if(d<waterReach)this.pool.put(x,z,s*1.629,light,strength*power*.881*(1-fade(waterReach*.82,waterReach,d)))
        const focus=y+.441*s
        sparks.shine(x,focus,z,s*1.911,lamp.tone,strength*power*.827,1,6.91)
        sparks.shine(x,focus+.154*s,z,s*.394,WAX,strength*power*.976,0,2.926)
        if(j%12===0&&q>0)sparks.shine(x,focus+.234*s,z,s*1.021,0xffdf85,strength*power*.715,3,3.588,lamp.phase)
      }
    }
    this.near.close();this.far.close();this.pool.close()
  }
  dispose(){
    this.near.dispose();this.far.dispose();this.pool.dispose()
    for(const k of this.strings)k.dispose()
    this.root.clear()
  }
}
