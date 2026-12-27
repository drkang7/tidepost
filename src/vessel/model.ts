import {
  BufferAttribute, BufferGeometry, Color, DoubleSide, Euler, Group, InstancedMesh, Material, Matrix4, Mesh,
  MeshBasicMaterial, MeshPhongMaterial, Object3D, Vector3,
} from 'three'
import type { Quality } from '../contracts'

export type V = [number, number, number]
export type Paint = number | keyof Livery
export type Livery = {
  paint:number; shadow:number; edge:number; milk:number; line:number; trim:number
  sail:number; ink:number; stamp:number; sash:number; badge:number
}
export const liveries: readonly Livery[] = [
  { paint:0xf04f2d,shadow:0xab2923,edge:0xff8a3c,milk:0xffedc5,line:0x102d3c,trim:0x277581,
    sail:0xf33c24,ink:0x254658,stamp:0xfff2c5,sash:0xe7351a,badge:0xffb54a },
  { paint:0x1fa498,shadow:0x09676a,edge:0x8eecd1,milk:0xfdf1ce,line:0x143346,trim:0x254572,
    sail:0xf7822c,ink:0x207773,stamp:0xffefc9,sash:0xfc8033,badge:0xffc256 },
  { paint:0x9b6acf,shadow:0x613f9e,edge:0xebaff1,milk:0xffecdd,line:0x322d58,trim:0xb93e73,
    sail:0xcf3271,ink:0x483c74,stamp:0xfff2e0,sash:0xc43970,badge:0xffbb6e },
  { paint:0x183e7a,shadow:0x112544,edge:0xffba42,milk:0xfde4a9,line:0x111b32,trim:0xb66931,
    sail:0x263973,ink:0x1f3457,stamp:0xfad678,sash:0xf5ac26,badge:0xfed270 },
]
export const TAU = Math.PI * 2
export const clamp = (x:number, a=0,b=1):number => Math.min(b,Math.max(a,x))
export const mix = (a:number,b:number,t:number):number => a+(b-a)*t
export const smooth = (t:number):number => (t=clamp(t))*t*(3-2*t)
export const step = (a:number,b:number,t:number):number => smooth((t-a)/(b-a))
export const O: V = [0,0,0]
const vec = ([x,y,z]:V) => new Vector3(x,y,z)
const cache = new Map<number,Color>()
export function ink(p:Paint,livery=liveries[0]):Color {
  const key = typeof p === 'number' ? p : livery[p]
  let color = cache.get(key)
  if (!color) { color = new Color(key); cache.set(key,color) }
  return color
}
export function randomStream(seed:number) {
  return () => {
    seed = (Math.imul(1664525,seed) + 1013904223) >>> 0
    return seed / 4294967296
  }
}

/** A single indexed colour batch for an object made from many tiny, differently painted parts.
 * Articulated parts are batched in their own local frame. No cloned materials per fitting. */
export class Model {
  readonly xyz: number[] = []
  readonly indices: number[] = []
  private readonly rgb: number[] = []
  private readonly surface: number[] = []
  private readonly custom: Array<[number, keyof Livery, number]> = []
  private readonly world = new Matrix4()
  private readonly vertex = new Vector3()
  readonly scale: number
  readonly low: boolean
  readonly high: boolean
  constructor(readonly q: Quality,private readonly finish?:(paint:Paint|Color)=>number) {
    this.high = q==='high'
    this.low = q==='low'
    this.scale = this.high ? 1 : this.low ? .57 : .78
  }
  count(n:number,minimum=4) { return Math.max(minimum,Math.round(n*this.scale)) }
  get length() { return this.xyz.length/3 }
  get detail() { return !this.low }
  at(position:V,rotation:V,fn:()=>void) {
    const prev = this.world.clone()
    this.world.multiply(new Matrix4().makeRotationFromEuler(new Euler(...rotation)).setPosition(...position))
    fn()
    this.world.copy(prev)
  }
  point(x:number,y:number,z:number,p:Paint|Color,tone=1) {
    const k = this.length
    const v = this.vertex.set(x,y,z).applyMatrix4(this.world)
    this.xyz.push(v.x,v.y,v.z)
    const c = p instanceof Color ? p : ink(p)
    this.rgb.push(c.r*tone,c.g*tone,c.b*tone)
    if(this.finish)this.surface.push(this.finish(p))
    if (typeof p === 'string') this.custom.push([k*3,p,tone])
    return k
  }
  face(a:number,b:number,c:number) {
    this.indices.push(a,b,c)
  }
  quad(a:number,b:number,c:number,d:number) {
    this.indices.push(a,b,d,b,c,d)
  }
  plate(a:V,b:V,c:V,d:V,p:Paint,t=1) {
    const i=this.length
    this.point(...a,p,t);this.point(...b,p,t);this.point(...c,p,t);this.point(...d,p,t)
    this.quad(i,i+1,i+2,i+3)
  }
  tri(a:V,b:V,c:V,p:Paint,t=1) {
    const i=this.length
    this.point(...a,p,t);this.point(...b,p,t);this.point(...c,p,t)
    this.face(i,i+1,i+2)
  }
  /** Stitch two equally sampled circumferences; also used for open ribbons. */
  join(a:number,b:number,n:number,closed=true) {
    for(let i=0;i<(closed?n:n-1);i++) {
      const j=(i+1)%n
      this.quad(a+i,a+j,b+j,b+i)
    }
  }
  cover(a:number,n:number,invert=false) {
    for(let i=1;i<n-1;i++) {
      if(invert) this.face(a,a+i+1,a+i)
      else this.face(a,a+i,a+i+1)
    }
  }
  /** An extruded rectangle with round plan corners and bevelled top and bottom. */
  box([x,y,z]:V,[w,h,d]:V,p:Paint,r=0,bevel=Math.min(r*.45,h*.23),tone=1) {
    const a=w*.5,b=h*.5,c=d*.5
    if (r<=0) {
      const u=x-a,v=x+a,t=y+b,g=y-b,f=z-c,j=z+c
      this.plate([u,g,j],[v,g,j],[v,t,j],[u,t,j],p,tone)
      this.plate([v,g,f],[u,g,f],[u,t,f],[v,t,f],p,tone)
      this.plate([u,g,f],[u,g,j],[u,t,j],[u,t,f],p,tone)
      this.plate([v,g,j],[v,g,f],[v,t,f],[v,t,j],p,tone)
      this.plate([u,t,j],[v,t,j],[v,t,f],[u,t,f],p,tone)
      this.plate([u,g,f],[v,g,f],[v,g,j],[u,g,j],p,tone*.88)
      return
    }
    r=Math.min(r,a*.997,c*.997)
    const e=Math.min(bevel,r*.96,b*.96)
    const corners=this.count(r>.16?5:r>.075?3:2,1)
    const n=4*(corners+1)
    const start=this.length
    const layers=e>1e-4?[-b,-b+e,b-e,b]:[-b,b]
    for(let l=0;l<layers.length;l++) {
      const end = l===0||l===layers.length-1
      const rad=r-(end?e:0)
      const yy=y+layers[l]
      for(let i=0;i<4;i++) {
        const cx=x+(i===0||i===3?1:-1)*(a-r),cz=z+(i<2?-1:1)*(c-r)
        for(let j=0;j<=corners;j++) {
          const t=TAU*.25*(i+j/corners)
          this.point(cx+rad*Math.cos(t),yy,cz-rad*Math.sin(t),p,tone*(l===0?.83:1))
        }
      }
      if(l>0) this.join(start+(l-1)*n,start+l*n,n)
    }
    this.cover(start,n,true)
    this.cover(this.length-n,n)
  }
  ball([x,y,z]:V,[a,b,c]:V,p:Paint,n=12,m=8,tone=1) {
    n=this.count(n,6); m=this.count(m,4)
    const start=this.length
    this.point(x,y-b,z,p,tone*.82)
    for(let j=1;j<m;j++) {
      const theta=Math.PI*(j/m-.5),r=Math.cos(theta),v=Math.sin(theta)
      for(let i=0;i<n;i++) {
        const t=i*TAU/n
        this.point(x+a*Math.cos(t)*r,y+b*v,z-c*Math.sin(t)*r,p,tone*(.94+.11*v))
      }
      if(j>1)this.join(this.length-2*n,this.length-n,n)
    }
    const top=this.point(x,y+b,z,p,tone*1.05)
    for(let i=0;i<n;i++) {
      const j=(i+1)%n
      this.face(start,start+1+j,start+1+i)
      this.face(top,top-n+i,top-n+j)
    }
  }
  rod(a:V,b:V,r:number,p:Paint,n=8,r2=r,caps=true,tone=1) {
    this.pipe([a,b],[r,r2],p,n,false,caps,tone)
  }
  pipe(path:V[],radius:number|number[],p:Paint,n=7,loop=false,caps=true,tone=1) {
    const len=path.length
    if(len<2)return
    n=this.count(n,4)
    const start=this.length
    const pts=path.map(vec)
    const normal=new Vector3(),cross=new Vector3(),dir=new Vector3()
    for(let j=0;j<len;j++){
      const a=pts[(j>0||loop)?(j-1+len)%len:j]
      const b=pts[(j<len-1||loop)?(j+1)%len:j]
      dir.subVectors(b,a).normalize()
      if(j===0) {
        if(Math.abs(dir.y)<.88)normal.set(0,1,0)
        else normal.set(1,0,0)
      }
      cross.crossVectors(dir,normal).normalize()
      normal.crossVectors(cross,dir).normalize()
      const c=pts[j],r=typeof radius==='number'?radius:radius[j]
      for(let i=0;i<n;i++) {
        const t=i*TAU/n,v=Math.cos(t)*r,w=Math.sin(t)*r
        this.point(c.x+normal.x*v+cross.x*w,c.y+normal.y*v+cross.y*w,c.z+normal.z*v+cross.z*w,p,tone)
      }
      if(j>0)this.join(this.length-2*n,this.length-n,n)
    }
    if(loop)this.join(this.length-n,start,n)
    else if(caps){this.cover(start,n,true);this.cover(this.length-n,n)}
  }
  /** A torus in the XY plane. The caller rotates it to the desired surface. */
  ring([x,y,z]:V,r:number,tube:number,p:Paint,n=20,m=7,arc=TAU,start=0) {
    const full=arc>=TAU-.0001
    const k=this.count(n,full?10:2),path:V[]=[]
    for(let i=0;i<(full?k:k+1);i++) {
      const u=start+i/k*arc
      path.push([x+r*Math.cos(u),y+r*Math.sin(u),z])
    }
    this.pipe(path,tube,p,m,full,false)
  }
  disc([x,y,z]:V,r:number,depth:number,p:Paint,n=18) {
    this.rod([x,y,z-depth*.5],[x,y,z+depth*.5],r,p,n)
  }
  /** Seal this batch. A repaint closure captures only offsets, never the construction buffers. */
  seal() {
    const g=new BufferGeometry()
    const c=new BufferAttribute(new Float32Array(this.rgb),3)
    g.setAttribute('position',new BufferAttribute(new Float32Array(this.xyz),3))
    g.setAttribute('color',c)
    if(this.finish)g.setAttribute('finish',new BufferAttribute(new Uint8Array(this.surface),1))
    g.setIndex(this.indices)
    g.computeVertexNormals()
    g.computeBoundingSphere()
    const custom=this.custom
    const tint = (scheme:Livery)=>{
      for(const [i,key,tone] of custom) {
        const k=ink(scheme[key])
        c.array[i]=k.r*tone
        c.array[i+1]=k.g*tone
        c.array[i+2]=k.b*tone
      }
      c.needsUpdate=true
    }
    return {geometry:g,tint}
  }
}

export const enamel=() => new MeshPhongMaterial({
  vertexColors:true, shininess:24, specular:0x353539, side:DoubleSide,
})
export const unlit=() => new MeshBasicMaterial({ vertexColors:true, side:DoubleSide, toneMapped:false })
export function attach<T extends Material>(parent:Object3D,m:Model,mat:T,name:string,shadows=true) {
  const { geometry,tint }=m.seal()
  const mesh=new Mesh(geometry,mat)
  mesh.name=name
  mesh.castShadow=mesh.receiveShadow=shadows
  parent.add(mesh)
  return {mesh,tint}
}
export function release(root:Group) {
  const geometries = new Set<BufferGeometry>(),materials = new Set<Material>()
  root.traverse(o=>{
    if(o instanceof InstancedMesh)o.dispose()
    const item=o as Mesh
    if(item.geometry)geometries.add(item.geometry)
    if(item.material) {
      const mats=Array.isArray(item.material)?item.material:[item.material]
      mats.forEach(m=>materials.add(m))
    }
  })
  for(const g of geometries)g.dispose()
  for(const m of materials)m.dispose()
  root.clear()
  root.removeFromParent()
}
