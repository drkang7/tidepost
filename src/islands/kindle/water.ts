import type {V} from '../atelier'
import {mix,smooth} from '../../core/math'
import {initial,noteTarget,waveHeight} from '../../puzzles/logic'
import {Draw,aqua,arc,around,arrive,bell,blend,cos,cream,gold,ice,offset,phase,PI,radial,sin,tau} from './draw'

const green:V=[.135,5.183,-4.146]
const course:V[]=[
  [0,13.538,1.584],[.112,12.507,3.873],[.287,11.082,5.672],[.488,9.496,6.883],
  [.63,7.674,7.309],[.781,6.523,7.663],[1,5.056,7.594],
]
/** Curves follow the actual copper meridians of the greenhouse. Water divides
 * from one crown into the three front rosettes and then reaches the beds. */
function waterway(k:number,u:number):V{
  const yaw=(k-1)*.736
  let j=1
  while(j<course.length-1&&u>course[j][0])j++
  const a=course[j-1],b=course[j]
  const v=(u-a[0])/(b[0]-a[0])
  const r=mix(a[2],b[2],v)+(k===1?.921*smooth((u-.536)/.384):0)
  return radial(green,r,yaw*smooth(u*3.126),mix(a[1],b[1],v))
}

function rosette(d:Draw,k:number,p:V,t:number){
  const age=t-(1.018+k*.164)
  const open=phase(age,0,.692)
  const v=phase(age,-.118,.23)*(1-phase(t,3.038,.387))
  if(v<=.002)return
  const size=1.229+.099*sin(k*2.37)
  const yaw=(k-1)*.791
  const point=(x:number,y:number,z:number)=>around(p,yaw,x*size,y*size,z*size)
  const tones=[0xff7192,0xffb2a8,0xf47886]
  for(let layer=0;layer<2;layer++){
    const count=layer?6:8
    const width=layer?.346:.391
    const length=(layer?.904:1.327)*(.261+.739*open)
    const folded=(layer?.582:.464)+.631*(1-open)
    for(let j=0;j<count;j++){
      const angle=j*tau/count+layer*.392+.187*k
      const petal=(u:number,z:number):V=>{
        const r=.116+length*u*(1+.071*sin(angle*11.03))
        const w=z*width*sin(u*PI)**.661*(.348+.652*open)
        const depth=.131+folded*u+.194*sin(u*PI)+.145*layer-.141*z*z*sin(u*PI)
        return point(r*sin(angle)+w*cos(angle),r*cos(angle)-w*sin(angle),depth)
      }
      for(let u=0;u<4;u++){
        const f=u/4,g=(u+1)/4
        for(const side of [-1,1]){
          const tone=u===3?0xffd5c4:layer?(side===1?0xffc3bb:0xff909a):side===1?tones[k]:0xe94e75
          d.facet(petal(f,0),petal(f,side),petal(g,side),tone,v,petal(g,0))
        }
      }
      const pollen=point(.19*sin(angle),.19*cos(angle),.671)
      d.dot(pollen,.082,cream,v)
    }
  }
  d.light(point(0,0,.716),.96+.81*bell(age,.239,.156),gold,v)
  d.halo(point(0,0,.711),2.693,0xff8793,.38*v)
  for(let i=0;i<17;i++){
    const f=(i*.618+age*.957)%1
    if(f<0)continue
    const rise=1.545*f
    const q=point((1.362+f)*sin(i*2.399),rise+1.448*cos(i*2.399),.51+.7*f)
    d.light(q,.179+.317*f,i%2?cream:0xffa0ad,v*sin(PI*f))
  }
}

export function garden(d:Draw,t:number){
  for(let k=0;k<3;k++){
    const flow=(t-.096-k*.163)/.969
    if(flow<0)continue
    const reach=Math.min(1,flow)
    const bright=phase(flow,0,.123)*(1-phase(t,2.471,.741))
    const end=waterway(k,1)
    d.curve(aqua,.325,bright,30,u=>waterway(k,u*reach),.373)
    d.curve(ice,.132,bright,30,u=>offset(waterway(k,u*reach),.139,.054,.034),.288)
    d.light(waterway(k,reach),1.698,aqua,bright)
    for(let j=0;j<12;j++){
      const u=(flow-j*.0833)%1
      if(u<0)continue
      const p=waterway(k,u)
      d.dot(p,.11+.077*cos(j),cream,bright)
    }
    rosette(d,k,end,t)
    const front=(t-1.268-k*.207)/1.003
    if(front<0)continue
    const side=k===0?-1:1
    const bed:V=[side*(k===1?2.949:5.51),3.528,7.413+k*2.332]
    const mid:V=[bed[0]*1.471,10.072,5.314+k*2.643]
    const rain=(u:number)=>arc(end,mid,bed,u)
    d.trail(rain,front,.425,aqua,.271,.942,25)
    for(let j=0;j<13;j++){
      const u=front-j*.031
      if(u<0||u>1)continue
      d.dot(offset(rain(u),.161*sin(9*j),.113*cos(j),.062*j),.171,ice,.932)
    }
    const splash=arrive(front,.971,.482)
    if(!splash)continue
    d.ring(bed,2.281*splash,.247,aqua,1-splash)
    d.halo(bed,2.838,0xff8ba4,.619*(1-splash))
    for(let j=0;j<17;j++){
      const p=radial(bed,.277+1.784*splash,j*2.378,(1.571+.862*sin(j*3.716))*sin(splash*PI))
      d.light(p,.478,j%2?ice:cream,1-splash)
    }
  }
}

const frame:V=[.423,13.97,-2.118]
const crane=(x:number,y:number,z:number)=>around(frame,.168,x,y,z)
const untuned=initial('whale')

/** A tuned trace travels down the ribs, just ahead of a descending echo.
 * Its envelope, amplitude, frequency and phase match the physical dial. */
export function whale(d:Draw,t:number){
  const tuned=phase(t,.194,.987)
  const run=phase(t,.933,1.483)
  const values=noteTarget.map((n,i)=>mix(untuned[i],n,tuned))
  const intensity=phase(t,.016,.297)*(1-phase(t,2.311,.674))
  const tail=(f:number):V=>crane(-6.178+19.717*f,.618+1.003*sin(f*PI*1.426)+4.289*f**4,1.614-1.023*f-.591*sin(f*tau))
  const trace=(u:number,notes:readonly number[])=>{
    const x=-11.866+25.71*u
    const y=.066+waveHeight(notes,u)*.064+.844*u
    const target=crane(x,y,4.161)
    const f=Math.max(0,(x+6.178)/19.717)
    return blend(target,tail(f),phase(t,1.38+u*.682,.681))
  }
  for(let i=0;i<24;i++){
    d.curve(cream,.274,intensity,8,f=>trace((i+.752*f)/24,noteTarget),.218)
  }
  d.curve(aqua,.325,intensity,144,f=>trace(f,values),.141)
  d.trail(f=>trace(f,values),(t-.226)/1.043,.171,ice,.394,.971,27)
  for(let j=0;j<16;j++){
    const p=tail(j/16)
    const power=bell(run,j/16,.123)*intensity
    d.light(p,1.711,ice,power)
    d.halo(p,3.128,aqua,power*.719)
    if(j%2===0&&j<9){
      const u=run-j/16
      if(u<0||u>.62)continue
      const width=2.383+.423*sin(j*.648)
      d.curve(aqua,.243,power,25,v=>offset(p,1.554*v,-3.531*(1-cos(PI*v))*.571,width*sin(PI*v)))
    }
  }
  const eye=crane(-7.556,.517,2.643)
  const gaze=phase(t,.014,.134)
  d.light(eye,1.513+1.618*bell(t,1.204,.332),ice,gaze)
  d.halo(eye,3.81,aqua,.42*gaze)
  for(let i=0;i<3;i++){
    const v=arrive(t,1.363+i*.276,1.336)
    if(v<=0||v>=1)continue
    const p=offset(eye,-7*v,-.56*v,2.808*v)
    const r=1.186+v*7.271
    const power=sin(PI*v)**.61
    d.curve(i===1?cream:ice,.337,.812*power,56,f=>offset(p,.506*r*cos(f*tau),r*sin(f*tau),.891*r*cos(f*tau)),0)
    for(let j=0;j<9;j++){
      const a=tau*j/9
      d.light(offset(p,.506*r*cos(a),r*sin(a),.891*r*cos(a)),.416+.477*v,ice,power)
    }
  }
  const signal=arrive(t,1.996,.883)
  d.trail(f=>arc(tail(1),crane(15.24,10.762,1.424),crane(10.311,11.034,0),f),signal,.366,ice,.443,1.081)
}
