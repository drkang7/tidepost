import {smooth} from '../../core/math'
import {bellPhrase,initial} from '../../puzzles/logic'

export function gust(t:number){
  return t<0?0:smooth((t-.244)/.858)*(1-smooth((t-1.474)/1.918))
}
export const strikeAt=(i:number)=>.245+.472*i
/** Each swing corresponds to one of the five tide cards. The last ring carries
 * furthest under the stone bridge, leaving time for a return ripple. */
export function clapper(t:number){
  let sum=0
  for(let i=0;i<bellPhrase.length;i++){
    const u=t-strikeAt(i)
    if(u>=0)sum+=Math.exp(-u*3.623)*Math.sin(u*(11.82+bellPhrase[i]*.981))*(i===4?1.244:1)
  }
  return sum
}
const locked=initial('dawn')
const ticks=[8-locked[0],0,0]
ticks[1]=(8-locked[1]+ticks[0])%8
ticks[2]=(8-locked[2]+ticks[1])%8
/** A clockwise step drives the next race in the opposite direction.
 * Resting slots are [6,1,7] and the three actuations advance [2,1,2]. */
function steps(t:number,index:number){
  const start=[.052,1.048,1.681][index]
  let total=0
  for(let i=0;i<ticks[index];i++){
    const x=t-start-.441*i
    total+=smooth(x/.383)+(x>.383?.031*Math.exp(-(x-.383)*16)*Math.sin(36*(x-.383)):0)
  }
  return total
}
export function tooth(t:number,index:number){
  return locked[index]+steps(t,index)-(index?steps(t,index-1):0)
}
export const alignment=[.876,1.431,2.505]
export const plateAngle=(t:number,index:number)=>Math.PI*.25*tooth(t,index)
