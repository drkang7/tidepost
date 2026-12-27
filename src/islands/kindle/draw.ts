import * as THREE from 'three'
import type {V} from '../atelier'
import {clamp,mix,smooth} from '../../core/math'

export type Place=V
export type Trail=(u:number)=>V
export const {sin,cos,PI}=Math
export const tau=2*PI
export const gold=0xffba45,cream=0xffe39c,aqua=0x53fff4,ice=0xa3e5ff,coral=0xff6e56
export const phase=(time:number,start:number,span:number)=>smooth((time-start)/span)
export const arrive=(time:number,start:number,span:number)=>clamp((time-start)/span)
export const bell=(time:number,at:number,width:number)=>Math.exp(-(((time-at)/width)**2))
export const blend=(p:V,q:V,u:number):V=>[mix(p[0],q[0],u),mix(p[1],q[1],u),mix(p[2],q[2],u)]
export const offset=(p:V,x:number,y:number,z:number):V=>[p[0]+x,p[1]+y,p[2]+z]
export const radial=(p:V,r:number,angle:number,y=0):V=>offset(p,sin(angle)*r,y,cos(angle)*r)
export const wheel=(p:V,r:number,angle:number,z=0):V=>offset(p,sin(angle)*r,cos(angle)*r,z)
export const around=(p:V,yaw:number,x:number,y:number,z:number):V=>offset(p,x*cos(yaw)+z*sin(yaw),y,z*cos(yaw)-x*sin(yaw))
export function arc(p:V,m:V,q:V,t:number):V{
  const a=(1-t)**2,b=2*t*(1-t),c=t*t
  return [a*p[0]+b*m[0]+c*q[0],a*p[1]+b*m[1]+c*q[1],a*p[2]+b*m[2]+c*q[2]]
}

const vertexShader=/* glsl */`
  attribute vec3 direction;
  attribute vec4 layout0;
  attribute vec4 paint;
  varying vec4 vPaint;
  varying vec3 vStyle;
  varying vec3 vEye;
  void main(){
    vec4 p=modelViewMatrix*vec4(position,1.);
    if(layout0.w>.5)p.xy+=layout0.xy*layout0.z;
    else if(layout0.w>-.5){
      vec2 d=(modelViewMatrix*vec4(direction,0.)).xy;
      p.xy+=vec2(-d.y,d.x)*(layout0.x*layout0.z/max(.00001,length(d)));
    }
    vEye=p.xyz;
    vPaint=paint;
    vStyle=vec3(layout0.xy,layout0.w);
    gl_Position=projectionMatrix*p;
  }
`
const fragmentShader=/* glsl */`
  varying vec4 vPaint;
  varying vec3 vStyle;
  varying vec3 vEye;
  uniform float dusk;
  uniform float alpha;
  void main(){
    vec3 c=vPaint.rgb;
    float a=vPaint.a*alpha;
    if(vStyle.z<-.5){
      vec3 n=normalize(cross(dFdx(vEye),dFdy(vEye)));
      float key=clamp(dot(n,normalize(vec3(-.637,.792,.573))),0.,1.);
      float rim=1.-min(1.,abs(dot(n,normalize(vEye))));
      float highlight=pow(max(0.,dot(n,normalize(vec3(-.361,.389,.849)))),23.);
      c*=.591+.643*key+.271*rim;
      c+=vec3(1.,.784,.401)*(.43*highlight+.048*rim);
      c=mix(c,c*vec3(.81,.817,.969)+vec3(.081,.047,.016)*key,dusk);
    }else if(vStyle.z<.5){
      float x=abs(vStyle.x);
      float core=1.-smoothstep(.081,.282,x);
      float feather=exp(-6.31*x*x);
      c=mix(c,vec3(1.,.992,.837),.673*core);
      a*=.634*core+.532*feather;
    }else{
      vec2 d=abs(vStyle.xy);
      float k=dot(d,d);
      float pin=exp(-39.*k);
      float star=exp(-min(d.x,d.y)*31.-max(d.x,d.y)*2.68);
      float glow=exp(-5.87*k);
      if(vStyle.z>2.5){
        a*=1.-smoothstep(.21,.607,k);
        c+=vec3(.321,.303,.19)*pin;
      }else if(vStyle.z>1.5)a*=glow;
      else {
        c=mix(c,vec3(1.,.994,.837),pin*.98);
        a*=.393*glow+.932*pin+.877*star;
      }
    }
    gl_FragColor=vec4(c,clamp(a,0.,1.));
    #include <colorspace_fragment>
  }
`

/** All world-space linework, halo discs and particles share one draw call.
 * Mechanical parts use the same stream format and write their own depth. */
class Batch {
  readonly mesh:THREE.Mesh<THREE.BufferGeometry,THREE.ShaderMaterial>
  private data:THREE.InterleavedBuffer
  private index:THREE.BufferAttribute
  private ink=new Map<number,THREE.Color>()
  private vertices=0
  private indices=0
  constructor(parent:THREE.Group,solid:boolean,capacity:number){
    const geom=new THREE.BufferGeometry()
    this.data=new THREE.InterleavedBuffer(new Float32Array(14*capacity),14)
    this.data.setUsage(THREE.DynamicDrawUsage)
    const attr=(name:string,length:number,index:number)=>geom.setAttribute(name,new THREE.InterleavedBufferAttribute(this.data,length,index))
    attr('position',3,0);attr('direction',3,3);attr('layout0',4,6);attr('paint',4,10)
    this.index=new THREE.BufferAttribute(new Uint16Array(capacity*3),1).setUsage(THREE.DynamicDrawUsage)
    geom.setIndex(this.index)
    const name=solid?'Kindle · hinged brass and origami':'Kindle · reflected light'
    const mat=new THREE.ShaderMaterial({
      name,side:THREE.DoubleSide,transparent:true,depthWrite:solid,vertexShader,fragmentShader,
      uniforms:{dusk:{value:0},alpha:{value:1}},
    })
    mat.forceSinglePass=true
    this.mesh=new THREE.Mesh(geom,mat)
    this.mesh.name=name
    this.mesh.renderOrder=solid?9:10
    this.mesh.frustumCulled=false
    this.mesh.visible=false
    parent.add(this.mesh)
  }
  reset(){this.vertices=0;this.indices=0}
  point(p:V,dir:V,x:number,y:number,w:number,style:number,color:number,a:number){
    let c=this.ink.get(color)
    if(!c){c=new THREE.Color(color);this.ink.set(color,c)}
    const id=this.vertices++,k=id*14,b=this.data.array
    b[k]=p[0];b[k+1]=p[1];b[k+2]=p[2]
    b[k+3]=dir[0];b[k+4]=dir[1];b[k+5]=dir[2]
    b[k+6]=x;b[k+7]=y;b[k+8]=w;b[k+9]=style
    b[k+10]=c.r;b[k+11]=c.g;b[k+12]=c.b;b[k+13]=a
    return id
  }
  tri(i:number,j:number,k:number){
    const idx=this.index.array,n=this.indices
    idx[n]=i;idx[n+1]=j;idx[n+2]=k
    this.indices+=3
  }
  quad(start:number){
    this.tri(start,start+1,start+2)
    this.tri(start+2,start+1,start+3)
  }
  finish(dusk:number,alpha:number){
    const mesh=this.mesh
    mesh.visible=!!this.indices&&alpha>.001
    if(!mesh.visible)return
    if(this.vertices>this.data.count||this.indices>this.index.count)throw new Error('Kindle geometry capacity exceeded')
    this.data.clearUpdateRanges()
    this.data.addUpdateRange(0,this.vertices*14)
    this.data.needsUpdate=true
    this.index.clearUpdateRanges()
    this.index.addUpdateRange(0,this.indices)
    this.index.needsUpdate=true
    mesh.geometry.setDrawRange(0,this.indices)
    mesh.material.uniforms.dusk.value=dusk
    mesh.material.uniforms.alpha.value=alpha
  }
  dispose(){
    this.mesh.removeFromParent()
    this.mesh.geometry.dispose();this.mesh.material.dispose()
  }
}

const zero:V=[0,0,0]
export class Draw {
  readonly root=new THREE.Group()
  private lights=new Batch(this.root,false,5832)
  private solids?:Batch
  private tangent:V=[0,0,0]
  private points:V[]=[]
  readonly detail:number
  constructor(parent:THREE.Group,q:number){
    this.root.name='Kindle · unlocked mechanism'
    this.root.userData.noReflection=true
    this.detail=q===2?1:q===1?.794:.611
    parent.add(this.root)
  }
  begin(){
    this.lights.reset();this.solids?.reset()
  }
  end(dusk:number,alpha:number){
    this.lights.finish(dusk,alpha);this.solids?.finish(dusk,alpha)
  }
  dispose(){
    this.root.removeFromParent()
    this.lights.dispose();this.solids?.dispose()
  }
  facet(a:V,b:V,c:V,color:number,opacity=1,d?:V){
    if(opacity<=.001)return
    const s=this.solids??=new Batch(this.root,true,10368)
    const put=(p:V)=>s.point(p,zero,0,0,0,-1,color,opacity)
    const k=put(a);put(b)
    if(d){put(d);put(c);s.quad(k)}
    else{put(c);s.tri(k,k+1,k+2)}
  }
  light(p:V,r:number,tone:number,strength=1,kind=1){
    if(strength<=.004||r<.001)return
    const g=this.lights
    const k=g.point(p,zero,-1,-1,r,kind,tone,strength)
    g.point(p,zero,1,-1,r,kind,tone,strength)
    g.point(p,zero,-1,1,r,kind,tone,strength)
    g.point(p,zero,1,1,r,kind,tone,strength)
    g.quad(k)
  }
  dot(p:V,r:number,tone:number,alpha=1){this.light(p,r,tone,alpha,3)}
  halo(p:V,r:number,tone:number,alpha=1){this.light(p,r,tone,alpha,2)}
  curve(tone:number,half:number,strength:number,count:number,line:Trail,taper=.83){
    if(strength<=.004||half<=.0001)return
    const n=Math.max(1,Math.ceil(count*this.detail)),p=this.points,d=this.tangent
    for(let i=0;i<=n;i++)p[i]=line(i/n)
    for(let i=0;i<=n;i++){
      const a=p[Math.max(0,i-1)],b=p[Math.min(n,i+1)]
      d[0]=b[0]-a[0];d[1]=b[1]-a[1];d[2]=b[2]-a[2]
      const f=i/n,fall=taper>0?mix(1,Math.min(1,f*7.77,(1-f)*7.77),taper):1
      const width=half*(.431+.569*fall)
      const k=this.lights.point(p[i],d,-1,f,width,0,tone,strength*fall)
      this.lights.point(p[i],d,1,f,width,0,tone,strength*fall)
      if(i)this.lights.quad(k-2)
    }
  }
  ring(p:V,r:number,half:number,tone:number,strength:number,vertical=false){
    if(r<=.001)return
    this.curve(tone,half,strength,52,f=>vertical?wheel(p,r,tau*f):radial(p,r,tau*f),0)
  }
  trail(path:Trail,at:number,len:number,tone:number,width:number,strength:number,samples=45){
    if(at<0||at>1+len)return
    const start=Math.max(0,at-len),stop=Math.min(1,at)
    if(stop-start<.001)return
    this.curve(tone,width,strength,samples,f=>path(mix(start,stop,f)))
    this.light(path(stop),width*5.651,tone,strength*(1-smooth((at-1)/len)))
  }
}
