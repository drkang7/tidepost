import {
  BufferAttribute, BufferGeometry, DoubleSide, DynamicDrawUsage, Group,
  Mesh, MeshBasicMaterial, ShaderMaterial,
} from 'three'
import type { Quality } from '../contracts'
import { clamp, ink, mix, randomStream, step, TAU } from './model'
import { SprayCrowns } from './foam'

export type Wave = (x:number,z:number)=>number
export interface Shore { x:number; z:number; radius:number }
export function clearance(land:readonly Shore[],x:number,z:number) {
  let min=1e5
  for(const a of land)min=Math.min(min,Math.hypot(x-a.x,z-a.z)-a.radius)
  return min
}
export function seaRoom(land:readonly Shore[],x:number,z:number,dx:number,dz:number,r:number):boolean {
  const rr=dx*dx+dz*dz
  for(const a of land) {
    const t=rr>0?clamp(((a.x-x)*dx+(a.z-z)*dz)/rr):0
    if((a.x-x-t*dx)**2+(a.z-z-t*dz)**2<(a.radius+r)**2)return false
  }
  return true
}
function attrib(n:number,k:number) {
  return new BufferAttribute(new Float32Array(n*k),k).setUsage(DynamicDrawUsage)
}
function commit(buffer:BufferAttribute,count:number) {
  buffer.clearUpdateRanges()
  buffer.addUpdateRange(0,count*buffer.itemSize)
  buffer.needsUpdate=true
}

/** Camera-facing droplets, foam and star points in a single draw call. */
export class Sprites {
  private readonly position:BufferAttribute
  private readonly ellipse:BufferAttribute
  private readonly color:BufferAttribute
  private readonly geo=new BufferGeometry()
  private readonly batch:Mesh
  private n=0
  constructor(parent:Group,readonly capacity:number,name='水雾与飞沫') {
    this.position=attrib(capacity*4,3)
    this.ellipse=attrib(capacity*4,4)
    this.color=attrib(capacity*4,4)
    const corner:number[]=[],indices:number[]=[]
    for(let i=0;i<capacity;i++){
      const a=i*4
      corner.push(-1,-1,1,-1,1,1,-1,1)
      indices.push(a,a+1,a+2,a,a+2,a+3)
    }
    this.geo.setAttribute('position',this.position)
    this.geo.setAttribute('ellipse',this.ellipse)
    this.geo.setAttribute('tint',this.color)
    this.geo.setAttribute('corner',new BufferAttribute(new Float32Array(corner),2))
    this.geo.setIndex(indices)
    const shader=new ShaderMaterial({
      transparent:true, depthWrite:false,toneMapped:false,
      vertexShader:`
        attribute vec2 corner;
        attribute vec4 ellipse;
        attribute vec4 tint;
        varying vec2 vUv;
        varying vec4 vTint;
        varying float vShape;
        void main(){
          vec4 view = modelViewMatrix*vec4(position,1.);
          float s = sin(ellipse.z), c = cos(ellipse.z);
          view.xy += mat2(c,s,-s,c)*(corner*ellipse.xy);
          vUv = corner;
          vTint = tint;
          vShape = ellipse.w;
          gl_Position = projectionMatrix*view;
        }
      `,
      fragmentShader:`
        varying vec2 vUv;
        varying vec4 vTint;
        varying float vShape;
        void main(){
          float r=length(vUv);
          float alpha;
          if(vShape<.5) {
            alpha=1.-smoothstep(.56,1.,r);
          } else if(vShape<1.5) {
            alpha=pow(max(0.,1.-r*r),3.);
          } else if(vShape<2.5) {
            float d=sqrt(abs(vUv.x))+sqrt(abs(vUv.y));
            alpha=1.-smoothstep(.75,1.11,d)+.25*pow(max(0.,1.-r),2.);
          } else if(vShape<3.5) {
            alpha=(1.-smoothstep(.75,.92,r))*(.26+.74*smoothstep(.37,.82,r));
          } else if(vShape<4.5) {
            vec2 p=vec2(vUv.x*1.24,vUv.y*1.32+.21);
            // Taking the real cube root first leaves a smooth outline at
            // the lateral extrema, where the cubic's gradient vanishes.
            float sd=.5*(dot(p,p)-.976-pow(abs(p.x),.6666667)*p.y);
            float aa=clamp(length(fwidth(vUv))*.639,.002,.133);
            alpha=1.-smoothstep(-aa,aa,sd);
            vec3 lit=mix(vTint.rgb*(.899+.141*vUv.y),vec3(1.,.784,.381),
              .619*smoothstep(-.042-aa,-.011+aa,sd));
            float glint=length((vUv-vec2(-.418,.323))*vec2(1.,1.39));
            gl_FragColor=vec4(mix(lit,vec3(1.,.94,.76),1.-smoothstep(.057,.12,glint)),alpha*vTint.a);
            #include <colorspace_fragment>
            return;
          } else {
            alpha=smoothstep(.746,.872,r)*(1.-smoothstep(.901,.985,r));
          }
          gl_FragColor=vec4(vTint.rgb,vTint.a*alpha);
          #include <colorspace_fragment>
        }
      `,
    })
    this.batch=new Mesh(this.geo,shader)
    this.batch.name=name
    this.batch.renderOrder=3
    this.batch.frustumCulled=false
    this.batch.visible=false
    parent.add(this.batch)
  }
  clear(){ this.n=0 }
  dot(x:number,y:number,z:number,w:number,h:number,rotation:number,color:number,alpha:number,kind=0,light=1){
    if(alpha<.005||this.n>=this.capacity)return
    const c=ink(color)
    for(let i=0;i<4;i++) {
      const k=this.n*4+i
      this.position.setXYZ(k,x,y,z)
      this.ellipse.setXYZW(k,w,h,rotation,kind)
      this.color.setXYZW(k,c.r*light,c.g*light,c.b*light,alpha)
    }
    this.n++
  }
  flush() {
    this.batch.visible=this.n>0
    if(this.n===0)return
    this.geo.setDrawRange(0,this.n*6)
    commit(this.position,this.n*4)
    commit(this.color,this.n*4)
    commit(this.ellipse,this.n*4)
  }
}

interface Ripple {
  x:number;z:number;age:number;duration:number;from:number;to:number;amplitude:number;seed:number
}
class Ripples {
  private active:Ripple[]=[]
  private readonly position:BufferAttribute
  private readonly color:BufferAttribute
  private readonly geo=new BufferGeometry()
  private readonly batch:Mesh
  private readonly slots:number
  private readonly sides:number
  private readonly cos:number[]=[]
  private readonly sin:number[]=[]
  private phase=0
  constructor(group:Group,q:Quality) {
    this.slots=q==='low'?8:15
    this.sides=q==='low'?39:q==='medium'?57:84
    const n=this.sides*this.slots*3
    this.position=attrib(n,3);this.color=attrib(n,4)
    const indices:number[]=[]
    for(let i=0;i<this.sides;i++){
      this.cos.push(Math.cos(TAU*i/this.sides))
      this.sin.push(Math.sin(TAU*i/this.sides))
    }
    for(let j=0;j<this.slots;j++)for(let i=0;i<this.sides;i++){
      const a=(j*this.sides+i)*3,b=(j*this.sides+(i+1)%this.sides)*3
      indices.push(a,b,a+1,b,b+1,a+1,a+1,b+1,a+2,b+1,b+2,a+2)
    }
    this.geo.setIndex(indices)
    this.geo.setAttribute('position',this.position)
    this.geo.setAttribute('color',this.color)
    this.batch=new Mesh(this.geo,new MeshBasicMaterial({
      vertexColors:true,transparent:true,depthWrite:false,side:DoubleSide,forceSinglePass:true,
    }))
    this.batch.name='环形余波'
    this.batch.frustumCulled=false
    this.batch.visible=false
    this.batch.renderOrder=2
    group.add(this.batch)
  }
  clear(){ this.active.length=0;this.batch.visible=false }
  push(x:number,z:number,from:number,to:number,duration:number,amplitude:number) {
    if(this.active.length===this.slots)this.active.shift()
    this.phase+=2.41
    this.active.push({x,z,from,to,duration,amplitude,age:0,seed:this.phase})
  }
  update(dt:number,wave:Wave,night:number) {
    for(let i=this.active.length-1;i>=0;i--) {
      const ring=this.active[i]
      ring.age+=dt
      if(ring.age>=ring.duration)this.active.splice(i,1)
    }
    this.batch.visible=this.active.length>0
    if(!this.active.length)return
    const k=1-night*.47
    for(let j=0;j<this.active.length;j++) {
      const {x,z,age,duration,from,to,amplitude,seed}=this.active[j]
      const f=age/duration,base=mix(from,to,1-(1-f)**1.81)
      const strength=(1-step(.17,1,f))*amplitude
      const thickness=Math.min(base*.253,.073+to*.053)*(1-.73*f)
      for(let i=0;i<this.sides;i++) {
        const t=TAU*i/this.sides
        const wobble=.061*Math.sin(t*5+seed)+.037*Math.cos(t*8+seed*.71)+.019*Math.cos(t*19-seed)
        const mask=clamp(.73+.34*Math.sin(7*t+seed-2.7*f)+.23*Math.cos(15*t+seed+5*f)+.244*Math.sin(23*t-seed))
        const radius=base*(1+wobble*.453)
        const vx=this.cos[i],vz=this.sin[i]
        const idx=(j*this.sides+i)*3
        for(let a=0;a<3;a++){
          const d=radius+(a-1)*thickness*(.51+mask*.64)
          const x0=x+d*vx,z0=z+d*vz,y=wave(x0,z0)+.062
          this.position.setXYZ(idx+a,x0,y,z0)
          this.color.setXYZW(idx+a,.553*k,.962*k,1.0*k,a===1?strength*mask:0)
        }
      }
    }
    const count=this.active.length*this.sides
    this.geo.setDrawRange(0,count*12)
    commit(this.position,count*3)
    commit(this.color,count*3)
  }
}
interface Drop {
  x:number;y:number;z:number;vx:number;vy:number;vz:number
  age:number;ttl:number;size:number;kind:number;rot:number;c:number
}
const blank=():Drop=>({x:0,y:0,z:0,vx:0,vy:0,vz:0,age:0,ttl:0,size:0,kind:0,rot:0,c:0})

/** The splash uses an active prefix of a preallocated pool. No per-frame
 * particle allocation, scene graph churn or offscreen render target. */
export class Spray {
  readonly ripples:Ripples
  readonly particles:Sprites
  private readonly crowns:SprayCrowns
  private readonly scale:number
  private readonly pool:Drop[]
  private used=0
  private readonly rng=randomStream(13371)
  constructor(group:Group,q:Quality,budget=780) {
    this.scale=q==='low'?.34:q==='medium'?.63:1
    const n=Math.ceil(budget*this.scale)
    this.pool=Array.from({length:n},blank)
    this.particles=new Sprites(group,n+Math.ceil(279*this.scale))
    this.ripples=new Ripples(group,q)
    this.crowns=new SprayCrowns(group,q)
  }
  clear() {
    this.used=0
    this.ripples.clear()
    this.crowns.clear()
    this.particles.clear()
    this.particles.flush()
  }
  private add(x:number,y:number,z:number,vx:number,vy:number,vz:number,ttl:number,size:number,kind:number,c:number) {
    if(this.used>=this.pool.length)return
    const a=this.pool[this.used++]
    a.x=x;a.y=y;a.z=z
    a.vx=vx;a.vy=vy;a.vz=vz
    a.ttl=ttl;a.size=size;a.kind=kind;a.c=c
    a.age=0;a.rot=this.rng()-.5
  }
  splash(x:number,y:number,z:number,force:number,vx=0,vz=0) {
    const r=this.rng,n=Math.ceil((22+40*force)*this.scale)
    this.ripples.push(x,z,.343*force,3.16*force,1.231+.568*force,.981)
    this.ripples.push(x,z,.151*force,2.23*force,.84+.487*force,.77)
    this.crowns.push(x,z,force,vx,vz)
    for(let i=0;i<n;i++) {
      const u=r()*TAU,d=force*(.08+.61*r()),tx=Math.cos(u),tz=Math.sin(u)
      const power=(1.31+r()*2.928)*Math.sqrt(force)
      const height=(1.27+3.757*r())*Math.sqrt(force)
      const size=(.019+r()**2*.046)*Math.sqrt(force)
      const c=i%3?0xf4ffef:0x91e3f3
      this.add(x+tx*d,y,z+tz*d,tx*power+.14*vx,height,tz*power+.14*vz,
        .27+height*.191,size,0,c)
      if(i%3===0)this.add(x+tx*d,y+.131,z+tz*d,tx*power*.71+.079*vx,height*.47,tz*power*.71+.079*vz,
        .503+r()*.639,.536*Math.sqrt(force)*(.68+r()*.9),1,0xe2ffff)
    }
  }
  plume(x:number,y:number,z:number,vx:number,vz:number,strength:number,dt=1/60) {
    const r=this.rng,count=Math.floor(176*strength*this.scale*dt+r())
    const speed=Math.max(.1,Math.hypot(vx,vz))
    const rightX=-vz/speed,rightZ=vx/speed
    for(let i=0;i<count;i++) {
      const u=TAU*r(),scatter=r()*.676,side=r()>.5?1:-1
      const spread=(.586+1.06*r())*side
      const vapor=r()>.429
      this.add(x+.071*side*rightX,y,z+.071*side*rightZ,
        vx+rightX*spread+Math.cos(u)*scatter,
        (5.619+4.731*r())*(.667+.448*strength),
        vz+rightZ*spread+Math.sin(u)*scatter,
        .776+r()*.672,vapor?.064+.14*r():.021+.032*r(),vapor?4:0,0xddffff)
    }
  }
  shed(x:number,y:number,z:number,vx:number,vz:number,force:number,count:number,rare=false) {
    const r=this.rng,n=Math.floor(count*this.scale+r())
    for(let i=0;i<n;i++){
      const spark=rare&&r()>.762
      this.add(x+(r()-.5)*force,y+(r()-.5)*force,z+(r()-.5)*force,
        vx+r()-.5,(r()-.5)*force,vz+r()-.5,
        .68+.74*r(),(spark?.069+r()*.086:.019+r()*.039)*force,spark?2:0,spark?(i%2===0?0xffe6ac:0x85ffff):0xadf5fc)
    }
  }
  update(dt:number,wave:Wave,night:number) {
    this.particles.clear()
    for(let i=this.used-1;i>=0;i--) {
      const a=this.pool[i]
      a.age+=dt
      const f=a.age/a.ttl
      const mist=a.kind===1,star=a.kind===2,vapor=a.kind===4
      a.vy-=dt*(mist?3.81:star?.78:vapor?7.14:9.81)
      a.x+=a.vx*dt;a.y+=a.vy*dt;a.z+=a.vz*dt
      if(f>=1||a.y<-.51) {
        this.pool[i]=this.pool[--this.used]
        this.pool[this.used]=a
        continue
      }
      const size=a.size*(mist?.645+f*1.24:star?1.716-f*.921:vapor?.839+f*4.075:1-.39*f)
      const alpha=mist?(1-f)*.391:star?Math.sin(Math.PI*f):vapor?.393*(1-f):.912*(1-step(.57,1,f))
      const height=size*(mist||star?1:vapor?1.616:1.01+.278*Math.abs(a.vy))
      this.particles.dot(a.x,a.y,a.z,size,height,a.rot*(star?f*2:.641),a.c,alpha,vapor?1:a.kind,star?1.21:1-night*.403)
    }
    this.crowns.update(dt,wave,night,this.particles)
    this.particles.flush()
    this.ripples.update(dt,wave,night)
  }
}
