import type {IslandId} from '../contracts'
import {TAU,rnd,mix,sin,cos,abs} from './timeline'

export type Pair=readonly [number,number]
export interface Pin {
  x:number
  y:number
  z:number
  delay:number
  seed:number
  tint:number
  size:number
  line:boolean
  joint?:'sails'|'bell'|'petal'|'tail'|'star'|'sun'
}

const yellow=0xffc555,white=0xffedbc,coral=0xff7251,blue=0x79caff,green=0x73ead6,pink=0xff8cb7
const accents=[0xffc565,0x77efd5,0xff83aa,0x7dd6ff,0xc7a1ff,0xff9964,0xffdf7c]

/** A tiny vector plotter. Every point becomes one burning star, never an overlay.
 * The coordinate frame is the upright plane 40 m behind the island. */
class Plot {
  readonly dots:Pin[]=[]
  private random=rnd(7721674)
  private joint:Pin['joint']
  moving(kind:Pin['joint'],fn:()=>void){
    const prev=this.joint
    this.joint=kind
    fn()
    this.joint=prev
  }
  pin(x:number,y:number,tint:number,size:number,delay:number){
    this.dots.push({x,y,tint,size,delay:delay+.013*abs(x)+.212*this.random(),seed:TAU*this.random(),
      z:(this.random()-.5)*.621,line:false,joint:this.joint})
  }
  path(points:Pair[],tint:number,width=1,delay=0,step=.553){
    for(let j=1;j<points.length;j++){
      const [x,y]=points[j-1],[u,v]=points[j]
      const n=Math.max(1,Math.ceil(Math.hypot(u-x,v-y)/step))
      for(let i=j===1?0:1;i<=n;i++){
        const k=i/n
        this.pin(mix(x,u,k),mix(y,v,k),tint,width*(.914+.192*this.random()),delay)
        this.dots.at(-1)!.line=i!==0
      }
    }
  }
  ellipse(x:number,y:number,rx:number,ry:number,angle:number,tint:number,width=1,delay=0,start=0,end=TAU){
    const n=Math.max(12,Math.ceil(Math.abs(end-start)*Math.max(rx,ry)/1.177))
    const a=cos(angle),b=sin(angle)
    const path:Pair[]=[]
    for(let j=0;j<=n;j++){
      const t=mix(start,end,j/n),u=rx*cos(t),v=ry*sin(t)
      path.push([x+a*u-b*v,y+b*u+a*v])
    }
    this.path(path,tint,width,delay)
  }
  curve(p:Pair,q:Pair,r:Pair,s:Pair,tint:number,width=1,delay=0){
    const path:Pair[]=[]
    for(let j=0;j<=13;j++){
      const t=j/13,v=1-t
      path.push([v*v*v*p[0]+3*v*v*t*q[0]+3*v*t*t*r[0]+t*t*t*s[0],
                 v*v*v*p[1]+3*v*v*t*q[1]+3*v*t*t*r[1]+t*t*t*s[1]])
    }
    this.path(path,tint,width,delay)
  }
  twinkle(x:number,y:number,r:number,c:number,delay=0){
    const path:Pair[]=[]
    for(let j=0;j<=8;j++){
      const t=j*TAU/8,scale=j%2?r*.307:r
      path.push([x+cos(t)*scale,y+sin(t)*scale])
    }
    this.path(path,c,.988,delay)
  }
}

function windmill(p:Plot){
  p.path([[-8.832,-15.232],[-5.029,.896],[0,5.742],[5.029,.896],[8.832,-15.232],[-8.832,-15.232]],0xffab3c,1.094)
  p.path([[-2.091,-15.232],[-2.091,-11.62],[0,-10.094],[2.091,-11.62],[2.091,-15.232]],white,.858,.221)
  p.ellipse(0,2.16,1.641,1.641,0,yellow,1.361)
  p.moving('sails',()=>{
    for(let i=0;i<4;i++){
      const t=i*Math.PI/2+.654,u=cos(t),v=sin(t)
      const point=(x:number,y:number):Pair=>[x*u-y*v,2.16+x*v+y*u]
      p.path([point(1.94,0),point(17.914,0),point(17.391,3.135),point(5.99,1.726),point(5.973,.04)],white,1.079,.231)
      p.path([point(14.041,0),point(13.97,2.492)],coral,.896,.467)
    }
  })
  for(const side of [-1,1]){
    p.curve([side*10.619,-15.174],[side*19.217,-13.66],[side*22.56,-3.179],[side*22.813,4.743],yellow,.952,.394)
    for(let j=0;j<4;j++){
      const x=15.31+2.733*j-.314*j*j,y=-13.213+3.363*j
      p.path([[side*x,y],[side*(x+3.436),y+.807],[side*(x+4.781),y+2.821],[side*(x+2.063),y+2.249],[side*x,y]],yellow,.877,.383+j*.072)
    }
  }
}

function chime(p:Plot){
  p.ellipse(0,13.617,2.581,2.603,0,yellow,1.064,.221)
  for(const s of [-1,1]){
    p.curve([0,11.417],[s*11.219,11.146],[s*8.42,-1.532],[s*12.01,-4.028],green,1.203)
    p.path([[s*12.01,-4.028],[s*14.619,-7.692],[s*13.981,-9.528],[0,-9.528]],white,1.103,.172)
    p.path([[s*11.952,-4.031],[0,-4.031]],yellow,.866,.308)
    p.path([[s*14.167,-7.488],[0,-7.488]],yellow,.837,.328)
    for(let j=0;j<3;j++){
      const x=s*(13.916+j*3.871),r=3.542+j*2.031
      p.curve([x,r],[x+s*3.764,r*.662],[x+s*3.764,-r*.662],[x,-r],j%2?blue:green,.974,.416+.143*j)
    }
  }
  p.moving('bell',()=>{
    p.path([[0,-9.644],[0,-13.03]],yellow,1.001,.638)
    p.ellipse(0,-14.186,1.553,1.554,0,coral,1.327,.827)
  })
  p.twinkle(0,3.074,3.601,white,.417)
}

function bloom(p:Plot){
  const centre=3.312
  p.moving('petal',()=>{
    for(let j=0;j<5;j++){
      const theta=j*TAU/5+Math.PI*.5
      const u=cos(theta),v=sin(theta)
      const point=(x:number,y:number):Pair=>[u*x-v*y,centre+v*x+u*y]
      p.curve(point(2.467,-1.016),point(8.653,-8.706),point(17.563,-3.98),point(14.401,0),pink,1.18,.199+j*.069)
      p.curve(point(14.401,0),point(17.636,3.987),point(8.657,8.704),point(2.467,1.016),0xffb9c8,1.079,.23+j*.068)
      p.path([point(3.421,0),point(7.629,0)],0xffaf88,.771,.321)
    }
  })
  p.ellipse(0,centre,2.73,2.703,0,yellow,1.241)
  p.pin(0,centre,white,1.967,.083)
  for(const s of [-1,1]){
    p.curve([0,-15.261],[s*1.794,-11.937],[s*17.742,-14.719],[s*21.85,-5.123],green,1.018,.484)
    p.curve([s*21.85,-5.123],[s*14.891,-4.73],[s*11.923,-11.718],[s*4.691,-13.981],0xb9e192,.917,.652)
    p.twinkle(s*22.081,7.717,2.081,pink,.891)
  }
  p.path([[0,-15.559],[0,-2.124]],green,.896,.344)
}

function flukes(p:Plot){
  p.moving('tail',()=>{
    for(const s of [-1,1]){
      p.curve([0,3.762],[s*6.419,13.171],[s*15.319,8.173],[s*24.672,15.012],0x8ad9ff,1.183)
      p.curve([s*24.672,15.012],[s*22.138,1.938],[s*12.717,7.996],[s*6.436,-7.437],blue,1.153,.118)
      p.curve([s*5.794,.713],[s*9.063,5.736],[s*13.861,5.322],[s*18.39,9.882],0x91ffe2,.822,.399)
      p.pin(s*8.616,-1.172,white,1.596,.919)
    }
  })
  for(let j=0;j<3;j++){
    const width=24.22-j*4.926,y=-8.389-j*3.45
    const arc:Pair[]=[]
    for(let i=0;i<=39;i++){
      const t=i/39
      arc.push([mix(-width,width,t),y+.813*sin(t*TAU*3.45+.823*j)])
    }
    p.path(arc,j%2?green:0xb4deff,1.026-.081*j,.413+.131*j)
  }
  p.twinkle(-23.221,-2.613,2.215,white,.947)
  p.twinkle(23.582,-.416,2.834,white,.967)
}

function poleStar(p:Plot){
  const path:Pair[]=[]
  p.moving('star',()=>{
    for(let i=0;i<=16;i++){
      const t=i*TAU/16,s=i%2?3.655:i%4?7.643:13.889
      path.push([s*cos(t),s*sin(t)])
    }
    p.path(path,0xffdfa1,1.113)
    p.ellipse(0,0,2.191,2.191,0,white,1.239,.113)
  })
  p.ellipse(0,0,23.531,6.944,.387,0xbaabff,.922,.364)
  p.ellipse(0,0,23.561,6.926,-.387,blue,.947,.581)
  p.ellipse(0,0,16.087,16.091,0,0xd4bcff,.886,.331)
  p.pin(-20.377,8.92,coral,2.814,.789)
  p.pin(14.071,8.073,0x84e9ff,2.486,.643)
}

function sunrise(p:Plot){
  const h=-8.369
  p.moving('sun',()=>{
    p.ellipse(0,h,11.467,11.467,0,0xff9843,1.253,0,0,Math.PI)
    p.ellipse(0,h,8.746,8.746,0,yellow,.976,.131,0,Math.PI)
    for(let i=0;i<11;i++){
      const t=(i+.5)*Math.PI/11,u=cos(t),v=sin(t)
      const r=19.812+2.276*(i%2)
      p.path([[u*14.306-v*.888,h+v*14.306+u*.888],[u*r,h+v*r],[u*14.306+v*.888,h+v*14.306-u*.888]],i%2?coral:yellow,1.011,.146+.055*i)
    }
  })
  for(let j=0;j<4;j++){
    const w=24.53-4.316*j
    const y=h-j*2.461
    p.path([[-w,y],[w,y]],j===0?white:j%2?coral:yellow,1.022,.321+.123*j)
  }
}

export function skyGlyph(id:Exclude<IslandId,'home'>){
  const p=new Plot()
  const draw={mill:windmill,bell:chime,garden:bloom,whale:flukes,stars:poleStar,dawn:sunrise}
  draw[id](p)
  for(let i=0;i<7;i++){
    const t=i/6
    p.pin((t-.5)*44.71,17.54+5.832*sin(Math.PI*t),accents[i],2.068,.813+i*.069)
  }
  return p.dots
}
