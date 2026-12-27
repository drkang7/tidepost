import * as THREE from 'three'
import type {Turntable} from './motion'
import {height} from './surface'
import type {Framing} from './framing'
import {trinketFS,trinketVS,launch} from './trinkets'

class Wake {
  private model=new THREE.BufferGeometry()
  private wakes=new Float32Array(2*17*2*3)
  private mesh:THREE.Mesh
  private material=new THREE.ShaderMaterial({
    name:'Bottle · threads of spindrift',transparent:true,depthWrite:false,side:THREE.DoubleSide,
    vertexShader:`
      varying vec2 vUv;
      void main(){vUv=uv;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}
    `,
    fragmentShader:`
      uniform float uNight;
      varying vec2 vUv;
      void main(){
        float line=1.-smoothstep(.091,.492,abs(vUv.x-.5));
        float a=line*(1.-smoothstep(.02,.968,vUv.y));
        gl_FragColor=vec4(mix(vec3(.728,.946,.848),vec3(.216,.871,1.),uNight),.827*a);
        #include <colorspace_fragment>
      }
    `,
    uniforms:{uNight:{value:0}},
  })
  constructor(group:THREE.Group){
    const index:number[]=[],uv:number[]=[]
    for(let side=0;side<2;side++)for(let i=0;i<17;i++){
      const p=(side*17+i)*2
      if(i<16)index.push(p,p+2,p+3,p,p+3,p+1)
      uv.push(0,i/16,1,i/16)
    }
    this.material.forceSinglePass=true
    const position=new THREE.BufferAttribute(this.wakes,3)
    position.setUsage(THREE.DynamicDrawUsage)
    this.model.setAttribute('position',position)
    this.model.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2))
    this.model.setIndex(index)
    this.mesh=new THREE.Mesh(this.model,this.material)
    this.mesh.name='Bottle · miniature wake'
    this.mesh.layers.set(1);this.mesh.frustumCulled=false
    group.add(this.mesh)
  }
  update(d:Turntable,angle:number){
    let i=0
    for(const side of [-1,1])for(let j=0;j<17;j++){
      const f=j/16
      const theta=angle-.046-f*.352
      for(const s of [-1,1]){
        const width=.0053+.008*f+.002*Math.sin(f*32.+d.clock*2.482)
        const r=.871+side*(.027+.028*f)+s*width
        const x=r*Math.sin(theta),z=r*Math.cos(theta)
        this.wakes[i++]=x
        this.wakes[i++]=height(d,x,z)+.003
        this.wakes[i++]=z
      }
    }
    this.model.getAttribute('position').needsUpdate=true
    this.material.uniforms.uNight.value=d.nightMix
  }
  dispose(){this.material.dispose();this.model.dispose()}
}

export class PacketBoat {
  readonly root=new THREE.Group()
  private craft:THREE.Mesh<THREE.BufferGeometry,THREE.ShaderMaterial>
  private wake:Wake
  private elapsed=0
  constructor(frame:Framing){
    this.root.name='Bottle · postboat'
    this.craft=new THREE.Mesh(launch(),new THREE.ShaderMaterial({
      name:'Bottle · painted boat',vertexShader:trinketVS,fragmentShader:trinketFS,
      vertexColors:true,side:THREE.DoubleSide,uniforms:{uDusk:frame.studio.uDusk,uGlaze:{value:.31}},
    }))
    this.craft.name='Bottle · cabin'
    this.craft.scale.setScalar(.0723)
    this.root.add(this.craft)
    this.wake=new Wake(this.root)
  }
  reset(){this.elapsed=0}
  tick(d:Turntable,dt:number){
    this.elapsed+=dt
    const theta=-.643+d.yaw+this.elapsed*.153
    const x=.871*Math.sin(theta),z=.871*Math.cos(theta)
    const ax=Math.cos(theta)*.063,az=-Math.sin(theta)*.063
    const bow=height(d,x+ax,z+az),stern=height(d,x-ax,z-az)
    const right=height(d,x+az,z-ax),left=height(d,x-az,z+ax)
    this.craft.position.set(x,(bow+stern+left+right)*.25+.0026,z)
    const pitch=Math.atan2(stern-bow,.136)
    const roll=Math.atan2(right-left,.148)
    this.craft.rotation.set(pitch,theta+Math.PI*.5,roll,'YXZ')
    this.wake.update(d,theta)
  }
  dispose(){
    this.root.removeFromParent()
    this.craft.geometry.dispose();this.craft.material.dispose()
    this.wake.dispose()
    this.root.clear()
  }
}

const beamVS=/* glsl */`
  varying vec2 vUV;
  void main(){
    vUV=uv;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
  }
`
const beamFS=/* glsl */`
  varying vec2 vUV;
  uniform float uDusk;
  uniform vec3 uBeacon;
  void main(){
    float weight=pow(max(0.,1.-vUV.y),1.84);
    vec3 warm=mix(vec3(1.,.849,.548),uBeacon,.513);
    gl_FragColor=vec4(warm,weight*(.031+.215*uDusk));
    #include <colorspace_fragment>
  }
`
const shineVS=/* glsl */`
  varying vec2 vUV;
  void main(){
    vUV=uv*2.-1.;
    vec4 p=modelViewMatrix*vec4(0.,0.,0.,1.);
    p.xy+=position.xy;
    gl_Position=projectionMatrix*p;
  }
`
const shineFS=/* glsl */`
  varying vec2 vUV;
  uniform float uDusk;
  uniform vec3 uBeacon;
  void main(){
    vec2 q=abs(vUV);
    float d=dot(q,q);
    float pin=exp(-133.*d);
    float crossLight=exp(-min(q.x,q.y)*92.-max(q.x,q.y)*6.8);
    float light=.238*exp(-6.1*d)+.616*exp(-48.*d)+.66*crossLight+pin;
    gl_FragColor=vec4(mix(uBeacon,vec3(1.,.959,.831),pin),light*(.76+.393*uDusk));
    #include <colorspace_fragment>
  }
`

export class Lamp {
  readonly root=new THREE.Group()
  private source=new THREE.Vector3()
  private beam:THREE.Mesh<THREE.BufferGeometry,THREE.ShaderMaterial>
  private flare:THREE.Mesh<THREE.BufferGeometry,THREE.ShaderMaterial>
  private tint={value:new THREE.Color(0xffd671)}
  private distance=.054
  constructor(frame:Framing){
    const uniforms={uDusk:frame.studio.uDusk,uBeacon:this.tint}
    const sunbeam=new THREE.CylinderGeometry(.156,.011,1,16,1,true)
    sunbeam.translate(0,.5,0)
    sunbeam.rotateX(Math.PI*.5)
    const shared={uniforms,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending}
    this.beam=new THREE.Mesh(sunbeam,new THREE.ShaderMaterial({...shared,name:'Bottle · rotating light',vertexShader:beamVS,fragmentShader:beamFS,side:THREE.BackSide}))
    this.flare=new THREE.Mesh(new THREE.PlaneGeometry(.433,.433),
      new THREE.ShaderMaterial({...shared,name:'Bottle · star of light',vertexShader:shineVS,fragmentShader:shineFS}))
    this.beam.renderOrder=5;this.flare.renderOrder=6
    this.root.name='Bottle · lamp'
    this.root.add(this.beam,this.flare)
  }
  anchor(position:THREE.Vector3,tone:string,id:number){
    this.source.copy(position)
    this.tint.value.set(tone)
    this.distance=id===5?.069:id===6?.059:.044
  }
  tick(d:Turntable,eye:THREE.Vector3,rotation:THREE.Euler){
    const angle=d.clock*.59+d.yaw
    const p=this.beam.position.copy(this.source).applyEuler(rotation)
    this.beam.rotation.set(.041,angle,0,'YXZ')
    const dot=p.x*Math.sin(angle)+p.z*Math.cos(angle)
    const maxDistance=Math.sqrt(Math.max(.041,.811+dot*dot-p.lengthSq()))-dot
    this.beam.scale.set(Math.min(1,maxDistance),Math.min(1,maxDistance),maxDistance)
    this.flare.position.copy(p).lerp(eye,this.distance/Math.max(1,eye.distanceTo(p)))
  }
  dispose(){
    this.root.removeFromParent()
    for(const m of [this.beam,this.flare]){m.geometry.dispose();m.material.dispose()}
    this.root.clear()
  }
}
