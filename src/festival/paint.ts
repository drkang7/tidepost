import * as THREE from 'three'
import type {V,Xyz} from './timeline'

const colors=new Map<number,THREE.Color>()
export function color(c:number){
  let shade=colors.get(c)
  if(!shade)colors.set(c,shade=new THREE.Color(c))
  return shade
}

/** Small folded-paper models with per-face colour variation and one articulation
 * code per vertex. The points below are literal 3D vertices, not image sprites. */
export class Facets {
  private positions:number[]=[]
  private ink:number[]=[]
  private marks:number[]=[]
  tri(a:Xyz,b:Xyz,c:Xyz,tint:number,tag=0,s=1){
    const shade=color(tint)
    this.positions.push(...a,...b,...c)
    for(let i=0;i<3;i++){
      this.ink.push(shade.r*s,shade.g*s,shade.b*s)
      this.marks.push(tag)
    }
  }
  quad(a:Xyz,b:Xyz,c:Xyz,d:Xyz,tint:number,tag=0,s=1){
    this.tri(a,b,c,tint,tag,s)
    this.tri(a,c,d,tint,tag,s)
  }
  geometry(){
    const g=new THREE.BufferGeometry()
    g.setAttribute('position',new THREE.Float32BufferAttribute(this.positions,3))
    g.setAttribute('aTint',new THREE.Float32BufferAttribute(this.ink,3))
    g.setAttribute('aMark',new THREE.Float32BufferAttribute(this.marks,1))
    g.computeBoundingSphere()
    return g
  }
}

const quadVS=/* glsl */`
  uniform float viewportHeight;
  attribute vec3 aFrom;
  attribute vec3 aTo;
  attribute vec4 aInk;
  attribute vec4 aOptics;
  varying vec2 vLocal;
  varying vec4 vInk;
  varying vec2 vMode;
  void main(){
    float radius=aOptics.x;
    float kind=aOptics.y;
    float small=aOptics.z;
    float endAlpha=aOptics.w;
    vec4 a=modelViewMatrix*vec4(aFrom,1.);
    vec4 p=a;
    vec2 local=position.xy;
    float scale=2./(max(240.,viewportHeight)*projectionMatrix[1].y);
    float opacity=aInk.a;
    if(kind>1.5&&kind<2.5){
      vec4 b=modelViewMatrix*vec4(aTo,1.);
      vec2 d=b.xy*max(.12,-a.z)-a.xy*max(.12,-b.z);
      float k=.5+.5*local.y;
      p=mix(a,b,k);
      // The horizontal edge must precede the path direction counterclockwise.
      // Otherwise every forward-facing trail is culled by the opaque world.
      vec2 across=vec2(d.y,-d.x)*inversesqrt(max(dot(d,d),1.e-14));
      float r=max(radius,-p.z*scale*small);
      p.xy+=across*(r*local.x);
      opacity*=mix(1.,endAlpha,k);
      if(max(a.z,b.z)>-.3)opacity=0.;
    }else{
      float r=max(radius,-a.z*scale*small);
      p.xy+=local*r;
      if(kind>.5&&kind<1.5)p.z+=min(.137,r*.064);
      if(kind>2.5){
        float t=aOptics.w;
        local=mat2(cos(t),sin(t),-sin(t),cos(t))*local;
      }
    }
    opacity*=smoothstep(.33,1.8,-p.z);
    if(cameraPosition.y<0.)opacity*=.72;
    vInk=vec4(aInk.rgb,opacity);
    vLocal=local;
    vMode=vec2(kind,endAlpha);
    gl_Position=projectionMatrix*p;
  }
`
const quadFS=/* glsl */`
  varying vec2 vLocal;
  varying vec4 vInk;
  varying vec2 vMode;
  void main(){
    vec2 uv=vLocal;
    float q=dot(uv,uv);
    float kind=vMode.x;
    float light;
    vec3 c=vInk.rgb;
    if(kind<.5){
      float hot=exp(-23.*q);
      light=hot*.879+exp(-5.9*q)*.443;
      c=mix(c,vec3(1.),hot*.112);
    }else if(kind<1.5){
      light=(.236*exp(-4.8*q)+.384*exp(-27.*q))*(1.-smoothstep(.65,1.,q));
    }else if(kind<2.5){
      light=exp(-5.96*uv.x*uv.x);
    }else{
      vec2 p=abs(uv);
      float spokes=exp(-43.*min(p.x,p.y)-3.76*max(p.x,p.y));
      light=.418*exp(-5.62*q)+.84*exp(-41.*q)+.831*spokes;
      c=mix(c,vec3(1.),.69*exp(-12.*q));
    }
    gl_FragColor=vec4(c,clamp(light*vInk.a,0.,1.));
    #include <colorspace_fragment>
  }
`

/** One interleaved upload and one transparent draw for all incandescent points,
 * twinkles and tapered trails. A minimum pixel footprint keeps distant glints stable. */
export class SparkBatch {
  private geometry=new THREE.InstancedBufferGeometry()
  private height={value:720}
  private material=new THREE.ShaderMaterial({
    name:'Seven ports · sparks',
    uniforms:{viewportHeight:this.height},
    vertexShader:quadVS,fragmentShader:quadFS,
    depthWrite:false,transparent:true,blending:THREE.AdditiveBlending,
  })
  private buffer:THREE.InstancedInterleavedBuffer
  private data:Float32Array
  private viewport=new THREE.Vector4()
  private cursor=0
  readonly mesh:THREE.Mesh
  constructor(private capacity=12288){
    const g=this.geometry
    g.setAttribute('position',new THREE.Float32BufferAttribute([-1,-1,0,1,-1,0,1,1,0,-1,1,0],3))
    g.setIndex([0,1,2,0,2,3])
    this.data=new Float32Array(capacity*14)
    const b=this.buffer=new THREE.InstancedInterleavedBuffer(this.data,14)
    b.setUsage(THREE.DynamicDrawUsage)
    g.setAttribute('aFrom',new THREE.InterleavedBufferAttribute(b,3,0))
    g.setAttribute('aTo',new THREE.InterleavedBufferAttribute(b,3,3))
    g.setAttribute('aInk',new THREE.InterleavedBufferAttribute(b,4,6))
    g.setAttribute('aOptics',new THREE.InterleavedBufferAttribute(b,4,10))
    g.instanceCount=0
    this.mesh=new THREE.Mesh(g,this.material)
    this.mesh.name='Festival · gold dust and rocket trails'
    this.mesh.frustumCulled=false
    this.mesh.renderOrder=15
    this.mesh.onBeforeRender=renderer=>{
      renderer.getCurrentViewport(this.viewport)
      this.height.value=this.viewport.w
    }
  }
  get count(){return this.cursor}
  reset(){this.cursor=0}
  dot(v:V,r:number,c:number,alpha:number,kind=0,pixels=1.8,rotation=0){
    this.stamp(v.x,v.y,v.z,v.x,v.y,v.z,r,c,alpha,kind,pixels,rotation)
  }
  shine(x:number,y:number,z:number,r:number,c:number,alpha:number,kind=0,pixels=1.8,rotation=0){
    this.stamp(x,y,z,x,y,z,r,c,alpha,kind,pixels,rotation)
  }
  line(a:V,b:V,r:number,c:number,alpha:number,tail=.324,pixels=1.231){
    this.stamp(a.x,a.y,a.z,b.x,b.y,b.z,r,c,alpha,2,pixels,tail)
  }
  stroke(x:number,y:number,z:number,x1:number,y1:number,z1:number,r:number,c:number,alpha:number,tail=.318,pixels=1.29){
    this.stamp(x,y,z,x1,y1,z1,r,c,alpha,2,pixels,tail)
  }
  private stamp(x:number,y:number,z:number,x1:number,y1:number,z1:number,r:number,c:number,alpha:number,kind:number,pixels:number,end:number){
    if(this.cursor>=this.capacity||alpha<.002||r<=0)return
    const tint=color(c)
    const i=this.cursor++*14,d=this.data
    d[i]=x;d[i+1]=y;d[i+2]=z
    d[i+3]=x1;d[i+4]=y1;d[i+5]=z1
    d[i+6]=tint.r;d[i+7]=tint.g;d[i+8]=tint.b;d[i+9]=alpha
    d[i+10]=r;d[i+11]=kind;d[i+12]=pixels;d[i+13]=end
  }
  finish(){
    this.geometry.instanceCount=this.cursor
    this.mesh.visible=this.cursor!==0
    if(this.cursor){
      this.buffer.clearUpdateRanges()
      this.buffer.addUpdateRange(0,this.cursor*14)
      this.buffer.needsUpdate=true
    }
  }
  dispose(){
    this.geometry.dispose()
    this.material.dispose()
  }
}
