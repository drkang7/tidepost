import type {V} from '../atelier'
import {Draw,arrive,aqua,bell,cream,gold,offset,phase,sin,tau,wheel} from './draw'
import {alignment,plateAngle} from './rhythm'

const centre:V=[0,15.138,-3.071]
const radii=[8.952,6.579,4.106]
const tones=[0xffd977,0x8cf4e8,0xff995b]
const rim=0xb16d30,bright=0xffd472,patina=0x286f75,inner=0x633f28
/** The gate has a second, articulated face. Three nested retaining races are
 * free to move until their locks line up with the stone needle. */
function gear(d:Draw,t:number,index:number){
  const z=1.179+.432*index
  const angle=plateAngle(t,index)
  const release=phase(t,2.625,.719)
  const lock=phase(t,alignment[index]-.095,.231)
  const pop=bell(t,alignment[index]+.069,.139)
  const r=radii[index]+(11.894-radii[index])*release
  const tint=tones[index]
  const n=[32,24,16][index]
  const h=tau/n
  const thickness=1-release*.761
  const size=.289*thickness
  const offsetZ=z+.218*pop-.586*release
  const p=offset(centre,0,0,offsetZ)
  const v=1-release
  if(v<=.006)return
  for(let j=0;j<n;j++){
    const part=angle+j*h
    const a=part-h*.489,b=part+h*.489,from=part-h*.27,to=part+h*.27
    const low=r-size,high=r+size,out=high+.317*thickness
    const panel=(a:number,b:number,ri:number,ro:number,pigment:number,depth=0)=>{
      d.facet(wheel(p,ri,a,depth),wheel(p,ro,a,depth),wheel(p,ro,b,depth),pigment,v,wheel(p,ri,b,depth))
    }
    // The gaps in the common tooth rows are genuine openings.
    if(j!==0){
      panel(a,b,low,high,j%2?patina:0x337c7b)
      panel(a,b,low,low+.071,bright,.012)
      panel(a,b,high-.081,high,rim,.018)
      panel(from,to,high-.031,out,j%2?0xe69a42:bright,.009)
      d.facet(wheel(p,low,a,-.273),wheel(p,low,a),wheel(p,low,b),inner,v,wheel(p,low,b,-.273))
      d.facet(wheel(p,out,from),wheel(p,out,from,-.22),wheel(p,out,to,-.22),rim,v,wheel(p,out,to))
      if(j%2===0)panel(part-.013,part+.013,low+.031,out,bright,.033)
      if(j%4===0)d.dot(wheel(p,r,part,.104),.227,tint,.948*v)
    }else{
      const peg=wheel(p,r,part,.193)
      const tip=wheel(p,low-.53,part,.341),l=wheel(p,high+.26,a,.09),m=wheel(p,high+.26,b,.09)
      d.facet(l,tip,peg,0xfe9451,v)
      d.facet(peg,tip,m,0xffcd68,v)
      d.facet(l,peg,m,0xffefa1,v)
      d.halo(peg,1.864,tint,.32+.411*lock)
      d.light(peg,1.23+2.697*pop,tint,v*(.916+.386*pop))
      const f=(t*.634+index*1.239)%1
      d.dot(wheel(p,r,part-.151*f,.115),.178,tint,v*(1-f))
    }
  }
  d.curve(tint,.163+.203*pop,(.432+.569*lock)*v,76,u=>wheel(p,r-size-.072,angle+.13+u*(tau-.26),.067),.121)
  if(lock){
    const from=index? radii[index-1]:11.954
    d.curve(cream,.307,v*lock,9,f=>offset(centre,0,from+(r-from)*f,offsetZ+.476),.184)
    for(let j=0;j<8;j++){
      const t0=tau*j/8
      d.light(wheel(p,r,t0,.149),.491+1.757*pop,tint,(.453+.529*pop)*v)
    }
  }
}

export function gate(d:Draw,t:number){
  for(let i=0;i<3;i++)gear(d,t,i)
  const turn=arrive(t,2.471,.825)
  if(turn<=0)return
  d.trail(f=>offset(centre,0,11.554*(1-f),2.583),turn*2.543,.575,gold,.484,1.21)
  const dawn=phase(t,2.711,.551)
  d.halo(offset(centre,0,0,2.597),13.55*dawn,0xffac53,.681*(1-dawn*.511))
  d.ring(offset(centre,0,0,2.608),3.351+14.916*dawn,.557,cream,1-dawn,true)
  for(let k=0;k<12;k++){
    const theta=tau*k/12
    const start=wheel(centre,4.661,theta,2.483)
    const end=wheel(centre,14.516,theta,2.91)
    d.trail(f=>[start[0]+(end[0]-start[0])*f,start[1]+(end[1]-start[1])*f,2.864+centre[2]+sin(f*3.142)],dawn*1.163,
      .531,k%3?gold:aqua,.24,.896,18)
  }
}
