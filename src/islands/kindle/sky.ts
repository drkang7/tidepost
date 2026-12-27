import type {IslandArt,V} from '../atelier'
import {ports,home} from '../../content/world'
import {chartStars,edgeIndex,startStar,starEdges,starContinuation} from '../../puzzles/logic'
import {smooth} from '../../core/math'
import {Draw,arc,arrive,bell,blend,cos,cream,gold,ice,offset,phase,PI,sin,tau,wheel} from './draw'

const fallback=starContinuation([])!
export function solvePath(input?:readonly number[]){
  if(!input||input.length!==starEdges.length+1||input[0]!==startStar)return fallback
  const edges=new Set(input.slice(1).map((n,i)=>edgeIndex(input[i],n)))
  return !edges.has(-1)&&edges.size===starEdges.length?input:fallback
}
const goldStar=0xffc054,lavender=0xccadff
function star(d:Draw,p:V,r:number,tone:number,v:number,twist=0){
  if(v<.001)return
  const face=offset(p,0,0,.297*r)
  for(let i=0;i<8;i++){
    const a=i*PI*.25+twist
    const u=wheel(p,r*(i%2?.344:1),a)
    const b=wheel(p,r*(i%2?1:.344),a+PI*.25)
    d.facet(u,face,b,i%2?0xfff2bd:tone,v)
  }
  d.light(offset(face,0,0,.061),r*2.546,tone,v)
  d.halo(face,r*2.026,tone,.613*v)
}

/** An actual route can revisit stars. Keep the order of the player's hand,
 * including reversed edges, so the shooting star never jumps backwards. */
export function stars(d:Draw,a:IslandArt,t:number){
  const route=solvePath(a.solution)
  const align=phase(t,2.06,.412)
  const s=.289+.711*phase(t,.258,2.361)
  const centre:V=[a.lamp.x-s*5.237,a.lamp.y+5.393+4.591*phase(t,.871,1.729),4.091]
  const points=chartStars.map(([x,y],i)=>{
    const p=offset(centre,(x-260)*.061*s,(233-y)*.051*s+.843*s,-.0012*(x-260)*s)
    if(i===6){p[0]+=.832*(1-align);p[1]-=.512*(1-align)}
    return p
  })
  const ready=phase(t,.228,.614)
  const length=route.length-1
  const progress=arrive(t,.473,1.788)*length
  const seen=Array(7).fill(-1) as number[]
  seen[startStar]=0
  const glint=0xd6f4ff
  const crown:V=[a.lamp.x,a.lamp.y+4.929,a.lamp.z+.302]
  d.trail(f=>arc(crown,offset(crown,1.356,2.14,1.771),points[startStar],f),(t-.057)/.481,.743,gold,.221,.967)
  for(let j=0;j<length;j++){
    const u=route[j],w=route[j+1],p=points[u],q=points[w]
    const filled=arrive(progress,j,1)
    if(filled===1)seen[w]=j+1
    if(filled===0){
      for(let k=0;k<5;k++)d.dot(blend(p,q,(k+.5)/5),.089*s,ice,.367*ready)
      continue
    }
    const head=blend(p,q,filled)
    const tone=(j+1)===length?goldStar:j===0?cream:lavender
    d.curve(tone,.182+.168*s,.973,3,f=>blend(p,head,f),0)
    d.curve(glint,.073+.025*s,.823,3,f=>blend(p,head,f),0)
    if(filled<1){
      d.light(head,1.64,cream,1.493)
      for(let k=0;k<5;k++)d.dot(blend(p,head,1-k*.061),.164-k*.016,cream,.911-k*.092)
    }
  }
  const peak=bell(t,2.451,.198)
  for(let j=0;j<points.length;j++){
    const v=seen[j]
    const lead=j===startStar,tail=j===6
    const glow=lead?phase(t,.216,.281):v<0?.274*ready:1
    const turn=lead?-t*1.474:tail?.282*(1-align):.086*cos(j+t*1.912)
    const size=(.316+.468*s)*(lead?1.271:tail?1.177:1)
    const flash=v<0?0:bell(progress,v+.283,.614)
    const p=points[j]
    star(d,p,size*(.788+.442*flash+.301*peak),lead?goldStar:tail?ice:lavender,glow,turn)
    if(lead||tail&&align>.002)d.ring(p,size*1.353,.118,lead?cream:ice,.876*glow,true)
  }
  if(t>2.141){
    const from=points[6]
    const descend=(t-2.313)/.614
    d.trail(f=>arc(from,offset(crown,1.628,1.868,.222),crown,f),descend,.42,gold,.291,1.174)
    d.ring(from,.31+4.781*align,.182,ice,peak,true)
    d.light(crown,2.131,cream,bell(t,2.938,.192))
  }
}

const lights=ports.map(p=>parseInt(p.light.slice(1),16))
const enamel=[0xee8129,0x10ae9f,0xf25981,0x419aca,0x865bdd,0xf85c3b,0xffc37a]
function letter(d:Draw,p:V,size:number,yaw:number,t:number,hue:number,alpha:number){
  if(size<.004||alpha<=.001)return
  size*=Math.sqrt(alpha)
  alpha=1
  const y=.317*sin(t*3.218)
  const point=(a:number,b:number,c:number):V=>{
    const x=size*(a*cos(y)-b*sin(y)),h=size*(a*sin(y)+b*cos(y))
    return offset(p,x*cos(yaw)+c*size*sin(yaw),h,c*size*cos(yaw)-x*sin(yaw))
  }
  const l=point(-1,.573,0),r=point(1,.573,0),bl=point(-1,-.573,0),br=point(1,-.573,0)
  const seal=point(0,-.144,.067)
  d.facet(l,seal,bl,0xfcba72,alpha)
  d.facet(r,br,seal,0xffdfab,alpha)
  d.facet(bl,seal,br,0xffedbb,alpha)
  d.facet(l,r,seal,0xfff8d7,alpha)
  d.curve(0xa55025,.068*size,.97,3,u=>blend(offset(l,0,0,.032),offset(seal,0,0,.044),u),.079)
  d.curve(0xa55025,.068*size,.97,3,u=>blend(offset(r,0,0,.032),offset(seal,0,0,.044),u),.079)
  d.dot(offset(seal,0,0,.059),size*.256,0xd84433,alpha)
  for(const side of [-1,1]){
    const beat=sin(t*11.73+.155)*.715+.312
    const root=point(side,.224,-.047),end=point(side,-.507,-.047)
    const lift=point(side*(1+cos(beat)*.842),sin(beat)*.841+.41,-.084)
    const lower=point(side*(1+cos(beat)*.841),sin(beat)*.841+.039,-.193)
    const tip=point(side*(1.89+.963*cos(beat-.613)),sin(beat-.613)*.868+sin(beat)*.813+.865,-.336)
    d.facet(root,lift,lower,0xffefb8,alpha,end)
    d.facet(lift,tip,lower,0xfffbed,alpha)
    d.light(tip,.524*size,hue,.849*alpha)
  }
}

/** Each tiny beacon is placed by the horizontal chart of the real harbors.
 * A single winged letter carries the six lights home, in delivery order. */
export function post(d:Draw,a:IslandArt,t:number){
  const lamp:V=[a.lamp.x,a.lamp.y,a.lamp.z]
  const spread=.536+.464*phase(t,.122,2.311)
  const lamps=ports.map((p,i):V=>{
    if(i===6)return offset(lamp,0,.442,2.349)
    const x=(p.x-home.x)*.0348*spread,z=(p.z-home.z)*.0257*spread
    const y=-1.762+(home.z-p.z)*.014*spread+1.062*cos(i*2.192+t*.966)
    return offset(lamp,x,y,z+3.329)
  })
  const v=phase(t,.087,.312)
  const courier=arrive(t,.177,2.429)*6
  const flare=bell(t,2.714,.331)
  for(let j=0;j<7;j++){
    const p=lamps[j],ink=lights[j],q=lamps[(j+1)%7]
    const life=v*phase(courier,j-.299,.402)
    const pulse=bell(courier,j,.291)
    const power=Math.min(1.3,life+.693*pulse*v)
    const r=(.488+.592*power)*Math.sqrt(Math.min(1,power*1.631))
    d.light(p,1.761+2.991*pulse,ink,power)
    d.halo(p,3.117,ink,power*.714)
    if(j<6&&r>.019){
      const drop=offset(p,0,-1.366,0)
      d.curve(ink,.203,power*.874,7,f=>blend(drop,p,f),.782)
      for(let k=0;k<8;k++){
        const b=k*PI*.25+t*.617,c=b+PI*.25
        const l=offset(p,.591*r*sin(b),0,.591*r*cos(b))
        const right=offset(p,.591*r*sin(c),0,.591*r*cos(c))
        d.facet(l,right,offset(p,0,r*.923,0),k%2?ink:enamel[j])
        d.facet(l,right,offset(p,0,-r,0),k%2?enamel[j]:0xba692e)
      }
      d.ring(p,r*.657,.084,cream,power)
    }
    const up=offset(p,(p[0]-lamp[0])*.467,10.086+3.18*sin(j*2.31),-.714)
    d.curve(enamel[j],.683,.826*life,17,f=>blend(p,up,f),.87)
    d.curve(ink,1.492,.319*life,17,f=>blend(p,up,f),.92)
    if(j===6)continue
    const clef=offset(blend(p,q,.5),j===5?1.613:0,1.556+1.285*sin(.453+j),2.433)
    const u=arrive(courier,j,1)
    const flight=(f:number)=>arc(p,clef,q,f)
    if(u>0){
      d.curve(enamel[j],.577,.923*v,24,f=>flight(f*u),.128)
      for(let n=0;n<6;n++)d.dot(flight(u*(n+.5)/6),.158,cream,.93*v)
    }
    if(j===Math.min(5,Math.floor(courier))){
      const packet=flight(u)
      const yaw=.543*cos(t*3.831)+.148
      const postage=1-smooth((t-2.44)/.246)
      letter(d,offset(packet,0,.397,1.535),1.074*postage,yaw,t,ink,v*postage)
      d.halo(packet,2.115,ice,.697*v*postage)
    }
  }
  const last=lamps[6]
  const ring=phase(t,2.547,.681)
  d.ring(last,1.552+11.612*ring,.492,cream,flare,true)
  d.halo(last,11.284,gold,.761*flare)
  for(let j=0;j<7;j++){
    const f=(t-2.511)/.771
    d.trail(u=>wheel(last,1.545+u*15.419,j*tau/7+.338*sin(u*PI),1.358*u),f,.526,lights[j],.318,flare)
  }
}
