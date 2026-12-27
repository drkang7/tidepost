import * as THREE from 'three'
import type { Island, IslandId, Quality } from '../contracts'
import {type Glow,type Shade,heat,bakeHeat,shadeCloud,glowCloud} from './lights'
import { Ground, pigments, releasePigments, type PaintState } from './coating'
import {Kindle} from './kindle'
import {stillTime} from './kindle/moments'

/** All dimensions in metres. All colours sRGB. The brush bakes primitives into a handful
 * of vertex-coloured meshes. They all share one generated pigment tile. */
export type V = [number, number, number]
export type C = number
export type Ax = 'x' | 'y' | 'z'
export const PI = Math.PI, TAU = 2 * PI
export const { cos, sin, max, min, abs } = Math
export function add(a: V, b: V): V { return [a[0] + b[0], a[1] + b[1], a[2] + b[2]] }
export function sub(a: V, b: V): V { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]] }
export function mul(a: V, s: number): V { return [a[0] * s, a[1] * s, a[2] * s] }
export function mix(a: V, b: V, f: number): V { return add(a, mul(sub(b, a), f)) }
export function cross(a: V, b: V): V {
  return [a[1]*b[2] - a[2]*b[1], a[2]*b[0] - a[0]*b[2], a[0]*b[1] - a[1]*b[0]]
}
export function unit(a: V): V { return mul(a, 1 / (Math.hypot(...a) || 1)) }
export function up(p: V, y: number): V { return [p[0], p[1]+y, p[2]] }
export function polar(t: number, r: number, y: number=0): V { return [sin(t)*r, y, cos(t)*r] }
export function sh(c: C, s: number): C {
  return (min(255,(c>>16)*s)|0)<<16 | (min(255, ((c>>8)&255)*s)|0)<<8 | (min(255,(c&255)*s)|0)
}

export class Dice {
  constructor(public seed: number) {}
  next(): number {
    let t = this.seed |= 0
    t ^= t << 13; t ^= t >>> 17; t ^= t << 5
    this.seed = t
    return (t >>> 0) / 4294967296
  }
  range(a: number, b: number) { return a + (b - a) * this.next() }
  pick<T>(items: readonly T[]): T { return items[Math.floor(this.next()*items.length)] }
  yes(prob = 0.5) { return this.next() < prob }
}

export const pigment = {
  slate: 0x264451, iron: 0x334954, ink: 0x263b43, copper: 0x457f7a, teal: 0x2c777b,
  red: 0xca4939, coral: 0xe96445, roof: 0xba4b35, orange: 0xe89045, ochre: 0xe5ac49,
  gold: 0xd8a451, brass: 0xb88142, lightGold: 0xffda76,
  dark: 0x573737, timber: 0x794d3a, board: 0xa46b48, pine: 0xc99865, oak: 0xbb8157,
  ivory: 0xf9e5bb, plaster: 0xf2d9ad, pearl: 0xfff1d6, frost: 0xdae8d5,
  rope: 0xd9b37b, stone: 0x969280, coolStone: 0x77888c, green: 0x58864e,
}

type Finish = 'littoral' | 'body' | 'fine' | 'window' | 'lantern' | 'beacon' | 'glass' | 'rune'
type Tick = (time:number, dt:number, night:number, lit:number, wind:number)=>void

const linear = Array.from({length:256},(_,v)=>{
  const x = v/255
  return x < 0.04045 ? x/12.92 : ((x+0.055)/1.055)**2.4
})
class Strokes {
  readonly pos:number[] = []
  readonly norm:number[] = []
  readonly rgb:number[] = []
  readonly inks:number[]=[]
  readonly levels:number[]=[]

  triangle(a:V,b:V,c:V,color:C, sa:number,sb:number,sc:number,ground:Ground,level:number) {
    const u = b[0]-a[0], v = b[1]-a[1], w = b[2]-a[2]
    const i = c[0]-a[0], j = c[1]-a[1], k = c[2]-a[2]
    const x = v*k-w*j, y = w*i-u*k, z = u*j-v*i
    const h = Math.sqrt(x*x+y*y+z*z)
    if (h < 1e-9) return
    const q = 32767 / h
    const nx = Math.round(x*q), ny = Math.round(y*q), nz = Math.round(z*q)
    const r = linear[color>>16], g = linear[(color>>8)&255], bl = linear[color&255]
    this.pos.push(a[0],a[1],a[2],b[0],b[1],b[2],c[0],c[1],c[2])
    this.norm.push(nx,ny,nz, nx,ny,nz, nx,ny,nz)
    this.rgb.push(r*sa,g*sa,bl*sa, r*sb,g*sb,bl*sb, r*sc,g*sc,bl*sc)
    let material=ground
    if(ground===Ground.Matte){
      if(color===pigment.board||color===pigment.timber||color===pigment.oak||color===pigment.pine)material=Ground.Wood
      else if(color===pigment.gold||color===pigment.brass||color===pigment.copper)material=Ground.Brass
      else if(color===pigment.plaster||color===pigment.pearl)material=Ground.Plaster
      else if(color===pigment.stone||color===pigment.coolStone)material=Ground.Rock
    }
    this.inks.push(material)
    this.levels.push(level)
  }
  geometry(detail:boolean){
    const geo = new THREE.BufferGeometry()
    const pos=new Float32Array(this.pos.length)
    const norm=new Int16Array(this.norm.length)
    const rgb=new Uint16Array(this.rgb.length)
    const coating=new Uint8Array(this.levels.length*6)
    const count=[0,0,0,0]
    for(const level of this.levels)count[detail?level:0]++
    const before=[0,count[0],count[0]+count[1],count[0]+count[1]+count[2]]
    for(let i=0;i<this.levels.length;i++){
      const group=detail?this.levels[i]:0
      const dest=before[group]++,kind=this.inks[i]
      for(let j=0;j<9;j++){
        const l=i*9+j,k=dest*9+j
        pos[k]=this.pos[l];norm[k]=this.norm[l];rgb[k]=Math.min(65535,Math.round(65535*this.rgb[l]))
      }
      const flutter=kind===Ground.Foliage?134:kind===Ground.Blossom?184:kind===Ground.Grass?247:0
      for(let j=0;j<3;j++){
        coating[dest*6+j*2]=kind
        coating[dest*6+j*2+1]=kind===Ground.Bunting&&j===2?1:flutter
      }
    }
    geo.setAttribute('position',new THREE.BufferAttribute(pos,3))
    geo.setAttribute('normal',new THREE.BufferAttribute(norm,3,true))
    geo.setAttribute('color',new THREE.BufferAttribute(rgb,3,true))
    geo.setAttribute('aInk',new THREE.BufferAttribute(coating,2))
    if(detail){
      geo.userData.ends=before.map(v=>v*3)
      geo.setDrawRange(0,pos.length/3)
    }
    geo.computeBoundingSphere()
    return geo
  }
}

/** Local transforms are resolved as soon as a primitive is painted, so all opaque
 * coastline triangles end up directly in the island's coordinate system. */
export class Brush {
  readonly lights:Glow[]=[]
  readonly shades:Shade[]=[]
  glow(p:V,r:number,power=1,tint:C=0xffae43,wake=false){
    this.lights.push({p:this.place(p),r,tint,wake,power})
  }
  shade(p:V,w:number,d:number,opacity=.56){
    const centre=this.place(up(p,.032))
    const axisX=sub(this.place(add(p,[w,.032,0])),centre)
    const axisZ=sub(this.place(add(p,[0,.032,d])),centre)
    this.shades.push({centre,axisX,axisZ,opacity})
  }
  private strokes = new Map<Finish,Strokes>()
  private current = this.get('body')
  private matrix?:THREE.Matrix4
  private wash=Ground.Matte
  private level=0
  private coarseLimit=3
  surface(type:Ground,fn:()=>void){
    const old=this.wash
    this.wash=type
    fn()
    this.wash=old
  }
  detail(level:number,fn:()=>void){
    const old=this.level
    this.level=max(level,old)
    fn()
    this.level=old
  }
  /** Load-bearing structures stay visible even below a pixel in thickness. */
  silhouette(fn:()=>void,through=0){
    const old=this.coarseLimit
    this.coarseLimit=min(old,through)
    fn()
    this.coarseLimit=old
  }
  private lod(size:number,length=0){
    const old=this.level
    const rank=size<.148?3:size<.361?2:size<.743?1:0
    const span=length>4.28&&size>=.162?0:length>2.817&&size>.157?1:3
    this.level=max(old,min(this.coarseLimit,span,rank))
    return old
  }
  private get(f:Finish){
    let buffer = this.strokes.get(f)
    if (!buffer) this.strokes.set(f, buffer = new Strokes())
    return buffer
  }
  paint(f:Finish,fn:()=>void){
    const old=this.current
    this.current=this.get(f)
    fn()
    this.current=old
  }
  at(p:V, yaw: number|V, fn:()=>void){
    const old=this.matrix
    const rotation = typeof yaw==='number' ? new THREE.Euler(0,yaw,0) : new THREE.Euler(...yaw,'YXZ')
    this.matrix = new THREE.Matrix4().makeRotationFromEuler(rotation).setPosition(...p)
    if(old) this.matrix.premultiply(old)
    fn()
    this.matrix = old
  }
  place(p:V):V{
    if(!this.matrix) return p
    const [x,y,z] = p, m=this.matrix.elements
    return [m[0]*x+m[4]*y+m[8]*z+m[12],m[1]*x+m[5]*y+m[9]*z+m[13],m[2]*x+m[6]*y+m[10]*z+m[14]]
  }
  tri(a:V,b:V,c:V,color:C,sa=1,sb=1,sc=1){
    this.current.triangle(this.place(a),this.place(b),this.place(c),color,sa,sb,sc,this.wash,this.level)
  }
  quad(a:V,b:V,c:V,d:V,color:C,lo=1,hi=1){
    const aa=this.place(a),bb=this.place(b),cc=this.place(c),dd=this.place(d)
    this.current.triangle(aa,bb,cc,color,lo,lo,hi,this.wash,this.level)
    this.current.triangle(aa,cc,dd,color,lo,hi,hi,this.wash,this.level)
  }
  /** Connect equal-sized oriented contours. */
  stitch(a:V[],b:V[],color:C|C[],lo=1,hi=1,closed=true){
    const n = a.length
    for(let i=0;i<n-(closed?0:1);i++){
      const j=(i+1)%n
      this.quad(a[i],a[j],b[j],b[i],Array.isArray(color)?color[i%color.length]:color,lo,hi)
    }
  }
  lid(ring:V[],p:V,color:C,rim=1,mid=1){
    for(let i=0;i<ring.length;i++){
      this.tri(ring[i],ring[(i+1)%ring.length],p,color,rim,rim,mid)
    }
  }
  block([x,y,z]:V,[dx,dy,dz]:V,c:C,lo=.86,hi=1){
    const old=this.lod(max(min(dx,dy),min(dx,dz),min(dy,dz)),max(dx,dy,dz))
    const w=dx/2,h=dy/2,l=dz/2
    const a:V=[x-w,y-h,z+l], b:V=[x+w,y-h,z+l], d:V=[x+w,y-h,z-l], e:V=[x-w,y-h,z-l]
    const f:V=[x-w,y+h,z+l], g:V=[x+w,y+h,z+l], j:V=[x+w,y+h,z-l], k:V=[x-w,y+h,z-l]
    this.quad(a,b,g,f,c,lo,hi); this.quad(b,d,j,g,c,lo,hi)
    this.quad(d,e,k,j,c,lo,hi); this.quad(e,a,f,k,c,lo,hi)
    this.quad(f,g,j,k,c,hi,hi); this.quad(e,d,b,a,c,lo,lo)
    this.level=old
  }
  beam(a:V,b:V,w:number,d:number,c:C){
    const old=this.lod(max(w,d),max(abs(a[0]-b[0]),abs(a[1]-b[1]),abs(a[2]-b[2])))
    const v = unit(sub(b,a))
    const x = mul(unit(cross(v,abs(v[1])<.99?[0,1,0]:[0,0,1])),w*.5)
    const y = mul(unit(cross(v,x)),d*.5)
    const p=[add(x,y),sub(y,x),mul(add(x,y),-1),sub(x,y)]
    const start=p.map(v=>add(a,v)), end=p.map(v=>add(b,v))
    this.stitch(start,end,c,.91,1)
    this.quad(start[3],start[2],start[1],start[0],c)
    this.quad(end[0],end[1],end[2],end[3],c)
    this.level=old
  }
  cyl([x,y,z]:V,r:number,h:number,c:C,n=8,top=r,cap=true,lo=.8,hi=1){
    const old=this.lod(max(r,top)*2,h)
    const d:V[]=[], e:V[]=[]
    for(let i=0;i<n;i++){
      const t=TAU*i/n
      const u=sin(t), v=cos(t)
      d.push([x+r*u,y,z+r*v]); e.push([x+top*u,y+h,z+top*v])
    }
    if(top>0) this.stitch(d,e,c,lo,hi)
    else this.lid(d,[x,y+h,z],c,lo,hi)
    if(cap){
      if(top>0) this.lid(e,[x,y+h,z],c,hi,hi)
      this.lid(d.reverse(),[x,y,z],c,lo,lo)
    }
    this.level=old
  }
  tube(a:V,b:V,r:number,c:C,n=5,endR=r,cap=false){
    const old=this.lod(max(r,endR)*2,max(abs(a[0]-b[0]),abs(a[1]-b[1]),abs(a[2]-b[2])))
    const v=unit(sub(b,a))
    const x=unit(cross(v,abs(v[1])<.99?[0,1,0]:[0,0,1]))
    const y=cross(v,x)
    const d:V[]=[],e:V[]=[]
    for(let i=0;i<n;i++){
      const t=TAU*i/n
      const k=add(mul(x,cos(t)),mul(y,sin(t)))
      d.push(add(a,mul(k,r))); e.push(add(b,mul(k,endR)))
    }
    this.stitch(d,e,c,.95,1)
    if(cap){this.lid(d.reverse(),a,c); this.lid(e,b,c)}
    this.level=old
  }
  rope(points:V[],r:number,c:C,n=4){
    for(let i=1;i<points.length;i++) this.tube(points[i-1],points[i],r,c,n)
  }
  arc(p:V,r:number,tube:number,c:C,axis:Ax='z',segments=16,start=0,end=TAU,sides=5){
    const path:V[]=[]
    for(let i=0;i<=segments;i++){
      const a=start+(end-start)*i/segments
      const u=r*cos(a),v=r*sin(a)
      path.push(add(p,axis==='z'?[u,v,0]:axis==='x'?[0,u,v]:[u,0,v]))
    }
    this.rope(path,tube,c,sides)
  }
  oval([x,y,z]:V,[rx,ry,rz]:V,c:C,n=7,k=4){
    const old=this.lod(max(rx,ry,rz)*2)
    let prev:V[]=[]
    for(let j=1;j<k;j++){
      const t=PI*(j/k-.5)
      const a:V[]=[]
      for(let i=0;i<n;i++){
        const b=TAU*(i+(j%2)*.35)/n
        a.push([x+rx*sin(b)*cos(t),y+ry*sin(t),z+rz*cos(b)*cos(t)])
      }
      if(prev.length) this.stitch(prev,a,c,.55+.52*(j-1)/k,.55+.52*j/k)
      else this.lid(a.slice().reverse(),[x,y-ry,z],c,.7,.48)
      prev=a
    }
    this.lid(prev,[x,y+ry,z],c,.96,1.09)
    this.level=old
  }
  /** Smooth ellipsoid normals for porcelain, eyes and small character forms.
   * The scenery retains its deliberately faceted normals. */
  round(p:V,size:V,c:C,n=12,k=7){
    const {pos,norm}=this.current, start=pos.length
    this.oval(p,size,c,n,k)
    const pivot=this.place(p)
    const axes=([0,1,2] as const).map(i=>{
      const v:V=[0,0,0]
      v[i]=1
      return sub(this.place(add(p,v)),pivot)
    })
    for(let i=start;i<pos.length;i+=3){
      const x=pos[i]-pivot[0],y=pos[i+1]-pivot[1],z=pos[i+2]-pivot[2]
      let nx=0,ny=0,nz=0
      for(let j=0;j<3;j++){
        const dir=axes[j]
        const v=(dir[0]*x+dir[1]*y+dir[2]*z)/(size[j]*size[j])
        nx+=v*dir[0];ny+=v*dir[1];nz+=v*dir[2]
      }
      const f=32767/(Math.hypot(nx,ny,nz)||1)
      norm[i]=Math.round(nx*f);norm[i+1]=Math.round(ny*f);norm[i+2]=Math.round(nz*f)
    }
  }
  /** Meridian profile in [height, radius] pairs. Can carry a different colour at every step. */
  lathe(p:V,profile:readonly (readonly [number,number])[],color:C|C[],n=14,cap=true){
    let prev:V[]=[]
    for(let i=0;i<profile.length;i++){
      const [h,r]=profile[i]
      const ring=Array.from({length:n},(_,j)=>add(p,polar(TAU*j/n,r,h)))
      const c=Array.isArray(color)?color[max(i-1,0)%color.length]:color
      if(prev.length) this.stitch(prev,ring,c,.87,1)
      if(cap&&(i===0||i===profile.length-1)){
        this.lid(i?ring:ring.slice().reverse(),up(p,h),c)
      }
      prev=ring
    }
  }
  emit(parent:THREE.Object3D, palette:Palette){
    for(const [f,b] of this.strokes){
      if(!b.pos.length)continue
      const solid=f==='littoral'||f==='body'||f==='fine'
      const geometry=b.geometry(f==='body'||f==='littoral')
      if(solid) bakeHeat(geometry,this.lights)
      const mesh=new THREE.Mesh(geometry,palette[f])
      mesh.name=f
      mesh.castShadow=solid&&f!=='fine'
      mesh.receiveShadow=solid||f==='window'
      if(f==='fine')mesh.userData.noReflection=true
      const ends=geometry.userData.ends as number[]|undefined
      if(ends&&ends[3]>24000){
        // Fine joinery and parcel seals are smaller than a shadow-map or water
        // reflection texel. Draw just the same object's larger structures there.
        let beforeDepth=0, beforeReflection=0
        mesh.onBeforeShadow=()=>{
          beforeDepth=geometry.drawRange.count
          geometry.drawRange.count=min(beforeDepth,ends[2])
        }
        mesh.onAfterShadow=()=>{geometry.drawRange.count=beforeDepth}
        mesh.onBeforeRender=(_renderer,_scene,camera)=>{
          beforeReflection=geometry.drawRange.count
          if(camera.matrixWorld.elements[13]<-.02)geometry.drawRange.count=min(beforeReflection,ends[1])
        }
        mesh.onAfterRender=()=>{geometry.drawRange.count=beforeReflection}
      }
      mesh.matrixAutoUpdate=false
      parent.add(mesh)
    }
    this.strokes.clear()
  }
}

function finishes(warmth:{value:number},paint:PaintState){
  const opts = {side:THREE.DoubleSide,vertexColors:true}
  const lit = new THREE.MeshLambertMaterial(opts)
  heat(lit,warmth,paint)
  const glass = new THREE.MeshPhongMaterial({...opts, transparent:true, opacity:.51,
    depthWrite:false, shininess:60, specular:0xffecbc})
  glass.forceSinglePass=true
  return {
    littoral:lit, body:lit, fine:lit, glass,
    window:new THREE.MeshLambertMaterial({...opts,color:0x789598,emissive:0xffb35c}),
    lantern:new THREE.MeshBasicMaterial({...opts,color:0xffd482}),
    beacon:new THREE.MeshBasicMaterial({...opts,color:0xf1d085}),
    rune:new THREE.MeshBasicMaterial({...opts,color:0x7ec8ce}),
  }
}
type Palette=ReturnType<typeof finishes>
const sleepTint = new THREE.Color(0x608792)
const glowColours:Record<IslandId,C>={
  home:0xffe9a0,mill:0xffd485,bell:0x9ffff3,garden:0xffbfd9,
  whale:0x97e1ff,stars:0xd8ccff,dawn:0xffc494,
}
const runeCold = new THREE.Color(0x507d81)
const runeHot = new THREE.Color(0xb7fffa)
const dayTint = new THREE.Color(0xffc972)
const duskTint = new THREE.Color(0xffe7a0)

export class IslandArt implements Island {
  readonly root = new THREE.Group()
  readonly lamp = new THREE.Vector3()
  readonly dock: THREE.Vector3
  resident?: THREE.Vector3
  keepsake?: THREE.Vector3
  readonly g = new Brush()
  readonly dice: Dice
  readonly q: number
  private readonly warmth={value:0}
  private readonly paint:PaintState={atlas:pigments(),phase:new THREE.Vector4(0,0,1,0)}
  private readonly palette = finishes(this.warmth,this.paint)
  private readonly ticks: Tick[] = []
  private readonly cleanups: (()=>void)[] = []
  private readonly levels:{node:THREE.Object3D,range:number}[]=[]
  private readonly ranges:THREE.BufferGeometry[]=[]
  private currentLevel=3
  private economy=false
  private released=false
  private readonly hotTint:THREE.Color
  distance=0
  kindleAge=-1
  kindleStill=false
  solution?:readonly number[]
  private kindle?:Kindle

  onKindle(elapsed:number,still:boolean,solution?:readonly number[]){
    const active=Number.isFinite(elapsed)&&elapsed>=0&&elapsed<=3.451
    this.kindleStill=active&&still
    this.kindleAge=active?still?stillTime[this.id]:elapsed:-1
    this.solution=active?solution:undefined
  }

  constructor(public readonly id:IslandId,public readonly r:number,quality:Quality){
    this.q=quality==='high'?2:quality==='medium'?1:0
    this.hotTint=new THREE.Color(glowColours[id])
    this.dice=new Dice(0x315425^id.split('').reduce((h,c)=>h*17+c.charCodeAt(0),0))
    this.dock=new THREE.Vector3(0,0,r+9.75)
    this.root.name='island-'+id
  }
  animate(fn:Tick){this.ticks.push(fn)}
  onDispose(fn:()=>void){this.cleanups.push(fn)}
  within(node:THREE.Object3D,range:number){this.levels.push({node,range})}
  setDistance(distance:number,quality:Quality,fov=45){
    const low=quality==='low'
    this.economy=low
    // A long lens may fill the viewport with a distant island. Retain detail in
    // proportion to projected size, with a cap on cost for the lightest preset.
    const optical=fov<43?max(low?.486:.366,Math.tan(fov*PI/360)/Math.tan(43*PI/360)):1
    const near=distance*optical
    this.distance=near*(quality==='high'?1:quality==='medium'?1.381:1.723)
    this.paint.phase.z=(low?.581:1)*max(0,min(1,(219-this.distance)/76))
    const bias=this.currentLevel
    const close=low?near<this.r+12:this.distance<141+(bias===3?4:-4)
    const level=close?3:this.distance<218+(bias>=2?5:-5)?2:this.distance<326+(bias>=1?7:-7)?1:0
    if(level!==this.currentLevel){
      this.currentLevel=level
      for(const geo of this.ranges)geo.setDrawRange(0,geo.userData.ends[level])
    }
    for(const {node,range} of this.levels){
      const reach=low&&node.name==='fine'?72:range
      node.visible=this.distance<reach+(node.visible?5:-5)
    }
  }
  motion(name:string,p:V,fn:(b:Brush)=>void){
    const node=new THREE.Group()
    node.name=name; node.position.set(...p)
    if(name==='barley in the wind'||name==='mail pennant'||name==='weather fish')node.userData.noReflection=true
    const b=new Brush()
    fn(b)
    b.emit(node,this.palette)
    this.root.add(node)
    return node
  }
  finish(){
    this.g.emit(this.root,this.palette)
    shadeCloud(this,this.g.shades)
    glowCloud(this,this.g.lights)
    const ranges:Record<string,number>={fine:145,contact:138,windowlight:264,'mail pennant':185,'weather fish':172,'chimney smoke':163,'whalesong':175,'barley in the wind':144,'sea thrift petal':319,'detached keystone':309,'lockbox lid':187,'a twelve-year letter':178,'orbit of Venus':296,'orbit of the moon':335}
    for(const node of this.root.children){
      if(ranges[node.name])this.within(node,ranges[node.name])
    }
    this.root.traverse(node=>{
      if(node instanceof THREE.Mesh&&node.geometry.userData.ends&&!node.userData.keepPortrait)this.ranges.push(node.geometry)
    })
    this.update(0,0,0,0,.2)
    return this
  }
  update(time:number, dt:number, night:number, lit:number, wind:number){
    const m=this.palette
    const on = night*night*(3-2*night)
    this.warmth.value=(.018+on*1.031)*3
    this.paint.phase.x=time
    this.paint.phase.y=wind
    this.paint.phase.w=this.economy?night+2:night
    m.window.emissiveIntensity=.022+on*.96
    m.window.color.setRGB(.22*(1-on),.4*(1-on),.46*(1-on))
    m.lantern.color.lerpColors(dayTint,duskTint,on)
    m.beacon.color.lerpColors(sleepTint,this.hotTint,lit)
    m.rune.color.lerpColors(runeCold,runeHot,lit)
    m.glass.emissive.setRGB(.12*night,.24*night,.18*night)
    for(const tick of this.ticks) tick(time,dt,night,lit,wind)
    if(this.kindleAge>=0){
      this.kindle??=new Kindle(this)
      this.kindle.render(this,night)
    }else if(this.kindle){
      this.kindle.dispose();this.kindle=undefined
    }
  }
  dispose(){
    if(this.released)return
    this.released=true
    this.kindle?.dispose();this.kindle=undefined
    this.root.removeFromParent()
    this.root.traverse(node=>{if(node instanceof THREE.Mesh)node.geometry.dispose()})
    for(const m of new Set(Object.values(this.palette))) m.dispose()
    releasePigments()
    for(const task of this.cleanups) task()
    this.ticks.length=0; this.cleanups.length=0; this.levels.length=0;this.ranges.length=0
    this.root.clear()
  }
}
