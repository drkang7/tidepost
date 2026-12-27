import {type V, type C, Brush, IslandArt, Dice, TAU, abs, sin, cos, min, max, add, sub, mix, up, polar, sh, pigment as P} from './atelier'
import { Ground } from './coating'
import { crown,terraceEdge,rockFlakes } from './botany'

/** A terrace is modelled with a tide-stained foot, a break in the cliff, a crumbly
 * ledge and a vegetated crown. A level centre lets buildings sit on the earth. */
export interface Cliff {
  foot?:number
  grass?:C
  stone?:C
  rim?:C
  rough?:number
  sea?:boolean
  segments?:number
  /** Hold an aisle open for a straight flight of steps at the seaward edge. */
  landing?:number
}
const grassColours=[0x759449,0x88a34c,0x729649,0x6b924d]
const rockColours=[0x878273,0x858278,0x918578,0x7c7971,0x8d8171]
const leafColours=[0x528050,0x729743,0x668844,0x8ea94d,0x5a8a45]
const blossomColours=[0xf89996,0xffc6b2,0xf3a6ae,0xde717d,0xf8ada7]
const pineColours=[0x407257,0x2d6857,0x327862,0x38755d,0x497e56]

/** Keep loose rocks inside the collision disc, even on a strongly indented coast. */
function contain(p:V,r:number):V{
  const d=Math.hypot(p[0],p[2])
  if(d<=r)return p
  return [p[0]*r/d,p[1],p[2]*r/d]
}
export function shelf(a:IslandArt,[x,y,z]:V,rx:number,rz:number,opts:Cliff={}){
  const {g,r}=a
  const d=new Dice(30293 ^ Math.trunc((x*7310+z*89+rx*49+y*1203)*51))
  const n=opts.segments??max(8,Math.floor((rx+rz)*.77))
  const rough=opts.rough??.14
  const bottom=opts.foot??-2.4
  const high=y-bottom
  const caps = opts.grass??d.pick(grassColours)
  const walls=opts.stone??d.pick(rockColours), band=opts.rim??0xb09c71
  const edge=min(.75,high*.12)
  const cols=(c:C,amount=.13)=>Array.from({length:n},()=>sh(c,d.range(1-amount,1+amount)))
  const angles=Array.from({length:n},(_,i)=>(i+d.range(-.24,.24))*TAU/n)
  const outline=angles.map(t=>{
    const natural=1+(sin(3*t+.8)*.38+cos(7*t)*.36+d.range(-.53,.53))*rough
    const harbour=rx>.65*r&&x===0&&z===0&&cos(t)>.86
    return harbour?min(natural,.939+.34*abs(sin(t))):natural
  })
  function layer(s:number,level:number,dx:number,dy:number):V[]{
    return angles.map((t,i)=>{
      const f=(outline[i]+d.range(-dx,dx))*s
      return contain([x+sin(t)*f*rx, level+d.range(-dy,dy), min(opts.landing??Infinity,z+cos(t)*f*rz)],r-.12)
    })
  }
  const tidal=opts.sea??bottom<0
  const foot=layer(1.08,bottom,.035,.16)
  const reef=layer(1.038,tidal?.53:bottom+high*.23,.05,min(.35,high*.07))
  const ledge=layer(.988,y-edge*1.65,.048,edge*.39)
  const cap=layer(.95,y-edge,.023,edge*.22)
  const turf=layer(.898,y-.07,.03,.095)
  const flat=layer(.705,y,.02,0)
  g.paint(tidal?'littoral':'body',()=>{
    g.surface(Ground.Rock,()=>{
      g.stitch(foot,reef,cols(sh(walls,tidal?.82:.94)),.34,.93)
      g.stitch(reef,ledge,cols(walls),.72,1.05)
      g.stitch(ledge,cap,cols(band),.96,1)
    })
    g.surface(Ground.Turf,()=>{
      g.stitch(cap,turf,cols(sh(caps,.87)),.91,1.05)
      g.stitch(turf,flat,cols(caps,.06),1.03,1)
      g.lid(flat,[x,y,z],caps)
    })
  })
  terraceEdge(a,turf,flat,caps)
}

/** Chisel blocks rather than scattering regular spheres. */
export function crag(a:IslandArt,p:V,dim:V,c:C,green?:C,tidal=false,n=6){
  const {g,dice:d}=a
  const [w,h,l]=dim
  const offset=d.range(-.23,.23), slant=d.range(-.23,.23)
  const lean=d.range(-.18,.18)
  const face=Array.from({length:n},(_,i)=>TAU*(i+d.range(-.18,.18))/n+offset)
  const width=face.map(()=>d.range(.8,1.18))
  function ring(size:number,level:number,jitter:number):V[]{
    return face.map((t,i)=>{
      const x=sin(t)*size*width[i], z=cos(t)*size*width[i]
      return contain(add(p,[w*(x+slant*level),h*(level+lean*x+d.range(-jitter,jitter)),l*z]),a.r-.08)
    })
  }
  const lower=ring(1.04,-.96,.12), ledge=ring(1,.47,.16)
  const top=ring(.63,.88,.09)
  g.detail(max(w,h,l)<.962?2:max(w,h,l)<1.627?1:0,()=>{
    g.paint(tidal?'littoral':'body',()=>{
      g.surface(Ground.Rock,()=>{
        g.stitch(lower,ledge,c,.38,.97)
        g.stitch(ledge,top,sh(c,1.06),.89,1.07)
      })
      g.surface(green?Ground.Turf:Ground.Rock,()=>g.lid(top,add(p,[w*slant,h,l*lean]),green??sh(c,1.09),.93,1.08))
    })
  })
  if(w>1.329&&h>1.081)rockFlakes(a,ledge,top,c)
}

export function coast(a:IslandArt,caps:C,stone:C=0x928879,base=2.65){
  const {r,dice:d}=a
  shelf(a,[0,base,0],r*.797,r*.79,{grass:caps,stone,rough:.12,segments:33})
  const n=28
  for(let i=0;i<n;i++){
    const t=TAU*(i+.5)/n+d.range(-.042,.042)
    if(abs(sin(t))<.212&&cos(t)>.5)continue
    const v=d.range(.744,.85)
    const h=d.range(1.4,3.35)
    const p=polar(t,r*v,d.range(-.66,.13))
    const moss=d.yes(.56)?sh(caps,d.range(.86,1.05)):undefined
    crag(a,p,[d.range(1.65,3.35),h,d.range(1.8,3.15)],sh(stone,d.range(.84,1.05)),moss,true,7)
    if(a.q||i%2){
      for(let j=0;j<=a.q;j++){
        const q=polar(t+d.range(-.108,.108),r*d.range(.847,.965),-.3)
        const l=d.range(.52,1.74)
        crag(a,q,[l*.93,l*d.range(.73,1.37),l*.91],sh(stone,d.range(.74,1.04)),undefined,true,5)
      }
    }
  }
}

export function stairs(g:Brush,p:V,q:V,width:number,c:C=P.stone,railing?:C,rise=.24){
  const [x,h,z]=sub(q,p)
  const run=Math.hypot(x,z), count=max(1,Math.ceil(abs(h)/rise))
  const step=run/count
  g.at(p,Math.atan2(x,z),()=>{
    for(let i=0;i<count;i++){
      const f=(i+1)/count
      const y1=h*f-.035
      const y0=min(0,h*f)-.29
      g.silhouette(()=>g.block([0,(y0+y1)/2,(i+.5)*step],[width,y1-y0,step+.022],sh(c,i%2===0?1:.96)))
      g.block([0,y1+.027,(i+.5)*step],[width+.06,.065,step+.06],sh(c,1.13))
    }
    if(railing!==undefined)for(const t of [-1,1]){
      const sx=t*(width*.5-.085)
      const posts=max(1,Math.ceil(run/1.9))
      for(let j=0;j<=posts;j++){
        const f=j/posts
        g.silhouette(()=>g.block([sx,h*f+.445,run*f],[.14,1.21,.14],railing),1)
      }
      g.silhouette(()=>g.beam([sx,1,0],[sx,h+1,run],.135,.148,railing),1)
      g.beam([sx,.43,0],[sx,h+.43,run],.086,.08,railing)
    }
  })
}

export function path(g:Brush,points:V[],width:number,c:C){
  const edge=points.map(([x,y,z],i)=>{
    const [dx,,dz]=sub(points[min(i+1,points.length-1)],points[max(0,i-1)])
    const s=width*.5/(Math.hypot(dx,dz)||1)
    return [[x-dz*s,y+.069,z+dx*s],[x+dz*s,y+.069,z-dx*s]] as [V,V]
  })
  g.surface(Ground.Path,()=>{
    for(let i=1;i<edge.length;i++)g.quad(...edge[i-1],edge[i][1],edge[i][0],c)
  })
}

export function fence(g:Brush,points:V[],c:C=P.timber,h=.94){
  for(let i=1;i<points.length;i++){
    const p=points[i-1],q=points[i]
    const count=max(1,Math.ceil(Math.hypot(...sub(q,p))/1.78))
    for(let j=i===1?0:1;j<=count;j++){
      const k=mix(p,q,j/count)
      g.block(up(k,h*.41),[.155,h*1.4,.155],c)
      g.block(up(k,h*1.11),[.181,.092,.181],sh(c,1.24))
    }
    g.beam(up(p,h),up(q,h),.11,.14,c)
    g.beam(up(p,h*.5),up(q,h*.5),.092,.108,c)
  }
}

export type Tree = 'pine'|'fir'|'poplar'|'oak'|'blossom'
/** Profile of a salt-bent pine, a cypress or a cloud of cherry blossom. */
export function tree(a:IslandArt,p:V,h:number,type:Tree='pine',tint?:C){
  const {g,dice:d,q}=a
  const bark=type==='blossom'?0x6c4441:0x634939
  const color=tint??d.pick(type==='blossom'?blossomColours:type==='pine'||type==='fir'?pineColours:leafColours)
  const lean=d.range(-.135,.071)
  const stem=add(p,[lean*h,h*.83,0])
  const root=up(p,-h*.19)
  g.shade(p,h*.501,h*.392,.543)
  g.silhouette(()=>g.surface(Ground.Wood,()=>g.tube(root,stem,h*.047,bark,5,h*.016)))
  g.surface(type==='blossom'?Ground.Blossom:Ground.Foliage,()=>{
  if(type==='poplar'){
    crown(a,add(p,[lean*h*.7,h*.627,0]),[.137*h,.466*h,.139*h],color,'poplar')
    return
  }
  if(type==='fir'){
    for(let i=0;i<3;i++){
      const [x,y,z]=mix(p,stem,.23+.239*i)
      g.cyl([x,y,z],h*(.274-.052*i),h*(.449-.032*i),sh(color,.84+.123*i),7,0,true,.61,1.15)
      g.detail(2,()=>{
        const s=h*(.263-.052*i)
        for(let j=0;j<8;j++){
          const t=TAU*(j+.31*i)/8
          const end=add([x,y,z],polar(t,s*1.081,-.047*h))
          const p0=add([x,y,z],polar(t-.453,.714*s,h*.073))
          const p1=add([x,y,z],polar(t+.453,.714*s,h*.073))
          g.tri(p0,end,p1,sh(color,1.036+.078*i),.794,.569,1.216)
          g.tri(p0,up(end,h*.041),[x,y+.331*h,z],sh(color,.883+.098*i),.894,1.06,1.19)
        }
      })
    }
    return
  }
  const pine=type==='pine'
  const count=pine?4:3+q
  for(let j=0;j<count;j++){
    const t=j*2.4+lean
    const f=(j+.5)/count
    const reach=j===count-1?0:h*d.range(.13,.25)*(pine?1-.65*f:1)
    const height=j===count-1?.99:(pine?.36+.6*f:.54+.29*f)
    const b=add(p,[sin(t)*reach+h*lean*height,height*h,cos(t)*reach])
    const stemAt=mix(p,stem,height*.76)
    g.silhouette(()=>g.surface(Ground.Wood,()=>g.tube(stemAt,b,h*.025,bark,4,h*.012)))
    const size=d.range(.195,.29)*h*(pine?1.13-.45*f:1)
    const col=sh(color,d.range(.86,1.12))
    crown(a,b,[size,size*(pine?.52:.81),size*.91],col,type)
    if(type==='blossom'&&q){
      g.oval(add(b,[size*.64,size*.18,size*.36]),[size*.73,size*.57,size*.57],d.pick(blossomColours),6,3)
    }
  }
  })
}

export function shrub(a:IslandArt,p:V,s:number,c:C=a.dice.pick(leafColours)){
  a.g.shade(p,s*1.552,s*1.443,.499)
  crown(a,up(p,.25*s),[s,s*.71,s*.83],c,'bush')
}

export function meadow(a:IslandArt,p:V,w:number,l:number,count:number,palette:C[]=[0xffe4bc,0xf3bb49,0xffbda5]){
  const {g,dice:d}=a
  const n=Math.floor(count*(.38+.31*a.q))
  g.paint('fine',()=>g.surface(Ground.Grass,()=>{
    for(let i=0;i<n;i++){
      const t=d.range(0,TAU), k=Math.sqrt(d.next())
      const x=p[0]+w*sin(t)*k, z=p[2]+l*cos(t)*k, y=p[1]
      const r=d.range(.14,.39)
      for(let j=0;j<3;j++){
        const b=t+j*TAU/3
        g.tri([x-.075,y-.14,z-.06],[x+.085,y-.08,z+.06],[x+r*sin(b),y+r*d.range(.69,1.31),z+r*cos(b)],d.pick(leafColours),.52,.52,1.42)
      }
      if(i%2===0){
        const c=d.pick(palette), f=d.range(.06,.138)
        const top:V=[x,y+r,z]
        g.tri([x-f,y+r-.072,z],[x+f,y+r-.072,z],up(top,f),c)
        g.tri([x,y+r-.06,z-f],[x,y+r-.06,z+f],up(top,f),c)
      }
    }
  }))
}
