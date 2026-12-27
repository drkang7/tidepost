import { CatmullRomCurve3, Color, Vector3 } from 'three'
import { Model, O, TAU, type Paint, type V } from '../vessel/model'

export const p={
  teak:0xa6592d,maple:0xc8773c,cedar:0xb46c3e,ash:0xcb9058,elm:0x914723,mahogany:0x703323,
  grain:0x5d2f22,burl:0x844423,beam:0x613221,pillar:0x82462b,pine:0xb3774a,strut:0x9a5c36,
  plank:0xb86c3a,board:0xad5c30,end:0x824229,
  navy:0x15343d,ink:0x112129,velvet:0x274950,sea:0x1b6f70,jade:0x17655a,mint:0x57a591,
  oxide:0x38645b,deep:0x124343,night:0x071f29,claret:0x7f2624,vermilion:0xc13724,copper:0xb76b33,
  brass:0xd79643,light:0xf0c66f,fine:0xffdf96,bronze:0x916130,dull:0x6f4728,tin:0x8faba8,
  linen:0xe5b477,canvas:0xe4ca8a,cloth:0xd5a566,thread:0xf8d798,apron:0x325d64,strap:0x753c29,
  cream:0xffefc5,ivory:0xfff9dd,parchment:0xf1d395,paper:0xffeabc,biscuit:0xe4c291,
  faded:0xd0996b,ceramic:0xf7e7c6,blue:0x2d6e8b,glass:0x539e9e,
  wall:0xe4b87a,plaster:0xe9cd94,seaWall:0x45796f,moss:0x2e5952,
  cord:0x44312a,leather:0x502c23,olive:0x697d39,sage:0x7d9954,stem:0x406241,leaf:0x398165,
  bloom:0xf6957c,pink:0xd64e5a,pollen:0xffc653,
  lamp:0xffd498,bulb:0xffefba,pilot:0xff893d,phosphor:0x92ebd3,keeper:0xffc861,optic:0x14354a,
  shade:0x116352,
}
const types=new Map<number,number>()
for(const [i,colors] of [
  [p.teak,p.maple,p.cedar,p.ash,p.elm,p.mahogany,p.grain,p.burl],
  [p.beam,p.pillar,p.pine,p.strut],
  [p.plank,p.board,p.end],
  [p.brass,p.light,p.fine,p.bronze,p.dull,p.tin,p.copper],
  [p.canvas,p.cloth,p.linen,p.apron,p.thread,p.velvet,p.strap],
  [p.parchment,p.ivory,p.paper,p.cream,p.faded,p.biscuit],
  [p.jade,p.mint,p.deep,p.sea,p.claret,p.vermilion,p.ceramic,p.blue,p.glass],
  [p.wall,p.plaster,p.seaWall,p.moss],
  [p.lamp,p.bulb],
  [p.pilot,p.phosphor],
  [p.keeper],
  [p.optic],
  [p.shade],
].entries())for(const c of colors)types.set(c,i+1)
export function classify(paint:Paint|Color){
  return typeof paint==='number'?types.get(paint)??0:typeof paint==='string'?7:0
}
/** All coordinates are metres. +Z faces the room, the desktop is y = 0. */
export class Joinery extends Model {
  constructor(q:Model['q']){super(q,classify)}
  panel(pos:V,w:number,h:number,d:number,c:Paint,r=0,e=Math.min(d*.277,r*.39),tone=1) {
    this.at(pos,[Math.PI*.5,0,0],()=>this.box(O,[w,d,h],c,r,e,tone))
  }
  post([x,y,z]:V,h:number,r:number,c:Paint,n=14,r2=r) {
    this.rod([x,y-h*.5,z],[x,y+h*.5,z],r,c,n,r2)
  }
  horizontal([x,y,z]:V,w:number,r:number,c:Paint,n=13,r2=r) {
    this.rod([x-.5*w,y,z],[x+.5*w,y,z],r,c,n,r2)
  }
  hoop(pos:V,r:number,thickness:number,c:Paint,n=22,m=7,arc=TAU,from=0) {
    this.at(pos,[Math.PI*.5,0,0],()=>this.ring(O,r,thickness,c,n,m,arc,from))
  }
  /** Spun brass, crockery and turned wooden knobs. Height/radius pairs are
   * ordered from the foot, over the lip and, for open bowls, into the cavity. */
  lathe(pos:V,profile:Array<[number,number]>,paint:Paint,n=24,closed=true) {
    const sectors=this.count(n,9)
    this.at(pos,O,()=>{
      const start=this.length
      for(let j=0;j<profile.length;j++) {
        const [h,r]=profile[j]
        for(let i=0;i<sectors;i++){
          const a=TAU*i/sectors
          this.point(Math.cos(a)*r,h,-Math.sin(a)*r,paint,.813+.167*Math.min(1,j*.571))
        }
        if(j>0)this.join(this.length-2*sectors,this.length-sectors,sectors)
      }
      if(closed){this.cover(start,sectors,true);this.cover(this.length-sectors,sectors)}
    })
  }
  curve(path:V[],r:number|number[],paint:Paint,sub=21,sides=7) {
    const c=new CatmullRomCurve3(path.map(v=>new Vector3(...v)))
    const points=c.getPoints(this.count(sub,5)).map(v=>v.toArray())
    const radii=typeof r==='number'?r:points.map((_,i)=>{
      const f=i/(points.length-1)*(r.length-1),k=Math.min(Math.floor(f),r.length-2)
      return r[k]+(r[k+1]-r[k])*(f-k)
    })
    this.pipe(points,radii,paint,sides)
  }
  tack(pos:V,r=.011,c:Paint=p.brass) {
    this.ball(pos,[r,r,r*.58],c,9,6)
    if(this.high) {
      const [x,y,z]=pos
      this.rod([x-r*.64,y+r*.23,z+r*.52],[x+r*.64,y-r*.23,z+r*.52],r*.091,p.dull,4)
    }
  }
  inset(pos:V,w:number,h:number,b:number,d:number,c:Paint,bevel=.006) {
    const [x,y,z]=pos
    for(const s of [-1,1]){
      this.box([x+s*(w-b)*.5,y,z],[b,h,d],c,bevel)
      this.box([x,y+s*(h-b)*.5,z],[w-2*b,b,d],c,bevel)
    }
  }
  stitched(pos:V,w:number,d:number,yaw:number,c:Paint) {
    this.at(pos,[0,yaw,0],()=>{
      for(const s of [-1,1]){
        const n=this.count(24,13)
        for(let i=0;i<n;i++) {
          const x=(i/n-.5)*w,z=(i/n-.5)*d
          this.rod([x,0,s*d*.5],[x+.49*w/n,0,s*d*.5],.0012,c,4)
          this.rod([s*w*.5,0,z],[s*w*.5,0,z+.51*d/n],.0012,c,4)
        }
      }
    })
  }
  /** The two valves grow out of one hinge. Small corrugations are part of
   * the silhouette even when the shell is only a few pixels across. */
  scallop(pos:V,yaw:number,size:number,c:Paint=p.faded,tilt=0) {
    this.at(pos,[tilt,yaw,0],()=>{
      const ribs=this.count(11,7),n=ribs*2,first=this.length
      for(let j=0;j<6;j++){
        const t=j/5
        for(let i=0;i<=n;i++){
          const a=(i/n-.5)*1.998
          const r=(.128+.864*t)*size*(i%2?.963:1)
          const dome=(.106+.317*Math.sin(Math.PI*(.104+.849*t)))*(1-.817*a*a)
          const y=size*(dome+(i%2?0:.054))*Math.min(1,.367+t*1.686)
          this.point(Math.sin(a)*r,y,Math.cos(a)*r-size*.638,i%2?c:p.cream,.706+.291*t)
        }
        if(j)this.join(first+(n+1)*(j-1),first+(n+1)*j,n+1,false)
      }
      const rim=this.length
      for(let i=0;i<=n;i++){
        const a=(i/n-.5)*1.998,r=.983*size*(i%2?.963:1)
        this.point(Math.sin(a)*r,.008*size,Math.cos(a)*r-size*.638,c,.634)
      }
      this.join(rim-(n+1),rim,n+1,false)
      this.ball([0,.046*size,-.512*size],[.244*size,.061*size,.127*size],c,9,5)
    })
  }
}
