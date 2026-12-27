import {bellPhrase} from '../../puzzles/logic'
import {type V} from '../atelier'
import {Draw,arc,arrive,cream,aqua,cos,ice,offset,phase,PI,radial,sin,tau,wheel} from './draw'
import {strikeAt} from './rhythm'

const cloche:V=[7.411,10.661,-2.376]
const tones=[cream,aqua,ice]

/** The three etched plates use the same star, wave and crescent as the puzzle. */
function figure(d:Draw,p:V,i:number,s:number,v:number){
  const color=tones[i]
  const stroke=.179*s
  if(i===0){
    const tips=Array.from({length:11},(_,j)=>wheel(p,(j%2?.447:1)*s,j*tau/10))
    d.curve(color,stroke,v,10/d.detail,f=>tips[Math.round(f*10)],0)
    d.light(p,1.243*s,color,.86*v)
  }else if(i===1){
    for(const side of [-1,1])d.curve(color,stroke,v,24,f=>offset(p,s*(f*2.16-1.08),s*(.276*side+.245*sin(tau*f)),0),.33)
  }else{
    const bearing=.934,distance=.549,radius=.914
    const cross=(1-radius*radius+distance*distance)/(2*distance)
    const a=Math.acos(cross),b=Math.acos((cross-distance)/radius)
    const hole=offset(p,s*distance*sin(bearing),s*distance*cos(bearing),.007)
    d.curve(color,stroke,v,28,f=>wheel(p,s,bearing+a+(tau-2*a)*f),.128)
    d.curve(color,stroke*.872,v,24,f=>wheel(hole,radius*s,bearing+b+(tau-2*b)*f),.128)
  }
}
export function chime(d:Draw,t:number){
  for(let i=0;i<bellPhrase.length;i++){
    const age=t-strikeAt(i)
    if(age<0||age>1.327)continue
    const index=bellPhrase[i],ink=tones[index]
    const expansion=1-Math.exp(-3.382*age)
    const life=phase(age,0,.097)*(1-phase(age,.562,.739))
    const r=2.754+expansion*(4.716+i*.527)
    const p=offset(cloche,-.43*sin(age*8.47),.397-.867*expansion,0)
    d.ring(p,r,.307,ink,life)
    d.ring(offset(p,0,.229,0),r-.235,.122,cream,.917*life)
    d.halo(offset(p,0,.348,2.914),5.32,ink,life*(1-expansion)*1.523)
    const mark=offset(cloche,1.549*(index-1),1.276+1.061*expansion,3.163+1.662*expansion)
    figure(d,mark,index,.674+.367*expansion,life)
    for(let j=0;j<18;j++){
      const a=j*tau/18+.263*t,r2=r+.103*sin(3*a)
      const q=radial(p,r2,a,.34*sin(5*a))
      if(j%3===0)d.light(q,.881,ink,.91*life)
      else d.dot(q,.111,ink,.924*life)
    }
  }
  // Follow the fifth note down the vaulted masonry and out through the arch.
  const fifth=t-strikeAt(4)
  if(fifth<0)return
  const sink:V=[-7.746,.483,2.253]
  const head=fifth/.692
  for(let j=0;j<4;j++){
    d.trail(f=>arc(offset(cloche,0,1.857,3.7),[-4,15.341+.715*j,7.24],offset(sink,.537*j,0,1.13*j),f),head-.061*j,
      .477,j?ice:cream,j?.188:.291,.97)
  }
  for(let j=0;j<3;j++){
    const age=fifth-.609-.135*j,r=1.096+age*10.48
    if(age<=0)continue
    const h=arrive(age,0,.676)
    const v=1-phase(h,.377,.623)
    d.ring(offset(sink,0,.091*j,.329*j),r,.35,ice,.94*v)
    d.curve(aqua,.291,v,35,u=>offset(sink,Math.cos(u*PI)*r,sin(u*PI)*r,.719+j*.141))
    for(let i=0;i<8;i++)d.light(radial(sink,r,i*2.44,.25),.741,cream,.84*v)
    d.halo(offset(sink,0,r*.403,.789),r*.887,aqua,.607*v)
  }
}
