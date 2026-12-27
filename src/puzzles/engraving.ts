import {ports} from '../content/world'
import {reefs} from '../content/shoals'
import {archiveSlots,irrigation} from './logic'
import {rng} from '../core/math'

/** The material definitions are shared across a whole set of dials. */
export const metals=`<svg class="engraving-library" width="0" height="0" aria-hidden="true"><defs>
  <radialGradient id="ivoryBrass" cx=".28" cy=".1" r=".95">
    <stop stop-color="#ffefb2"/><stop offset=".38" stop-color="#e4b46c"/>
    <stop offset=".71" stop-color="#a26438"/><stop offset="1" stop-color="#64361c"/>
  </radialGradient>
  <linearGradient id="lanternBrass" x1="0" y1="0" x2=".9" y2="1">
    <stop stop-color="#925732"/><stop offset=".17" stop-color="#ffedbb"/><stop offset=".36" stop-color="#c2925c"/>
    <stop offset=".65" stop-color="#835231"/><stop offset=".89" stop-color="#efc880"/><stop offset="1" stop-color="#ba8748"/>
  </linearGradient>
  <linearGradient id="celadon" x2=".36" y2="1">
    <stop stop-color="#237377"/><stop offset=".28" stop-color="#1b5258"/>
    <stop offset=".67" stop-color="#123741"/><stop offset="1" stop-color="#0b252e"/>
  </linearGradient>
  <radialGradient id="tunedPlate" cx=".45" cy=".3" r=".77">
    <stop stop-color="#388682"/><stop offset=".73" stop-color="#175356"/><stop offset="1" stop-color="#0c242c"/>
  </radialGradient>
  <radialGradient id="abyss"><stop stop-color="#15525b"/><stop offset=".8" stop-color="#0a2e37"/><stop offset="1" stop-color="#09242d"/></radialGradient>
  <linearGradient id="mailRed" x2=".28" y2="1">
    <stop stop-color="#ffc488"/><stop offset=".21" stop-color="#ff7452"/><stop offset="1" stop-color="#a53328"/>
  </linearGradient>
  <radialGradient id="rivet" cx=".3" cy=".21" r=".69">
    <stop stop-color="#ffe8a0"/><stop offset=".43" stop-color="#e8b160"/><stop offset="1" stop-color="#723e22"/>
  </radialGradient>
  <radialGradient id="rivetLit" cx=".45" cy=".31" r=".68">
    <stop stop-color="#fffde6"/><stop offset=".5" stop-color="#7cf8e0"/><stop offset="1" stop-color="#157069"/>
  </radialGradient>
</defs></svg>`
export function screw(x:number,y:number,r:number,angle=19){
  return `<g transform="translate(${x} ${y}) rotate(${angle})" stroke-linecap="round">
    <circle r="${r+1}" fill="#0b252b" stroke="none"/><circle r="${r}" fill="url(#rivet)" stroke="#ffdaa0" stroke-width=".47"/>
    <path d="M${-r*.58} 0h${r*1.16}" stroke="#613920" stroke-width="${Math.max(.52,r*.291)}"/>
  </g>`
}

// This miniature chart has the same handedness, positions and landmarks as
// the sailing map. Normalise only the margins occupied by nameplates.
export const engraved=(o:{x:number;z:number})=>[.0864*(o.x+400)+16.38,.106*(o.z+371)+15.22] as const
export const positions=archiveSlots.map(k=>engraved(ports[k]))
const at=(p:readonly number[])=>[p[0]*5.2,p[1]*2.96]
export function chartArt(board:number[]){
  const random=rng(67213)
  const cogs=Array.from({length:32},(_,i)=>`<path d="M0 -${i%4?29:26}V-32" transform="rotate(${i*11.25})"/>`).join('')
  const rose=`<g transform="translate(262 147)" stroke="#d7c591" stroke-width="1.1" opacity=".38">
    <circle r="32"/><circle r="24"/><circle r="38" stroke-dasharray="1 4"/>
    ${cogs}
    ${Array.from({length:8},(_,k)=>`<g transform="rotate(${k*45})"><path d="M0 -${k%2?17:26} 4 0H-4Z"/><path d="M0 -${k%2?17:26} 4 0H0Z" fill="#ffdb92"/></g>`).join('')}
    <circle r="3" fill="#d7c48a"/>
  </g>`
  const islands=reefs.map(o=>{
    const [x,y]=at(engraved(o))
    return `<g transform="translate(${x} ${y})" opacity=".62"><path d="M-7 3 -3-2 2-4 8 3Z" fill="#71a491" stroke="none"/><ellipse cx="0" cy="2" rx="11" ry="4" stroke="#91c8ae" stroke-width=".7"/></g>`
  }).join('')
  const swell=Array.from({length:37},()=>{
    const x=22+random()*471,y=18+random()*259
    return `<path d="M${x.toFixed(1)} ${y.toFixed(1)}q3.5-2 7 0t7 0t7 0" opacity="${(.17+random()*.22).toFixed(2)}"/>`
  }).join('')
  const route=board.map((n,i)=>{
    if(!i)return ''
    const [x,y]=at(positions[board[i-1]]),[u,v]=at(positions[n])
    const dx=u-x,dy=v-y
    const midX=(x+u)/2+dy*.16,midY=(y+v)/2-dx*.16
    const c='M'+x+' '+y+'Q'+midX+' '+midY+' '+u+' '+v
    return `<path d="${c}" stroke="#194444" stroke-width="6"/>
      <path class="route-thread" d="${c}" stroke-width="2.6" stroke-dasharray="4 5" stroke="#ffdf96"/>
      <path d="M-4-4L5 0 -4 4 -2 0Z" transform="translate(${(x+u+2*midX)/4} ${(y+v+2*midY)/4}) rotate(${Math.atan2(dy,dx)*180/Math.PI})" stroke="#40322b" fill="#ffe2a0"/>`
  }).join('')
  return `<g class="paper-sea">
    <g stroke="#e7d6a5" opacity=".218"><ellipse cx="260" cy="155" rx="177" ry="102"/><ellipse cx="260" cy="155" rx="188" ry="111"/>
    <path d="M50 246L465 42M56 47 463 243M260 6V289M6 145H514" stroke-width=".7" stroke-dasharray="14 4 2 4"/></g>
    ${rose} <g stroke="#6ebcb5" stroke-width="1.51">${swell}</g> ${islands}
    <text x="52" y="68" fill="#fee8b3" stroke="none" font-family="TideRoman" font-size="14" text-anchor="middle">N</text>
    <path d="M52 78l7 27-7-6-7 6Z" fill="#d36949" stroke="#ffdfa4"/>
    <path d="M52 78v21l7 6Z" fill="#ffdfa4" stroke="none"/>
    ${route}
  </g>`
}

/** Water flows from the inlet through the actual connected graph. A wet
 * branch that is rotated away from the tree drains instead of glowing. */
export function waterSources(board:number[]){
  const {wet,roots}=irrigation(board)
  const inlet=new Map<number,number>()
  const q:number[]=[]
  if(wet.has(4)){inlet.set(4,3);q.push(4)}
  for(let cursor=0;cursor<q.length;cursor++){
    const i=q[cursor]
    for(let j=0;j<4;j++){
      const n=i+[-4,1,4,-1][j]
      const entry=(j+2)%4
      if(!wet.has(n)||inlet.has(n)||Math.abs(n%4-i%4)>1)continue
      if((board[i]&(1<<j))&&(board[n]&(1<<entry))){inlet.set(n,entry);q.push(n)}
    }
  }
  return {inlet,roots}
}
export function copperPipes(mask:number,idx:number,input:number|undefined) {
  const wet=input!==undefined
  const edge=['30 -1','61 30','30 61','-1 30']
  const d=edge.map((p,j)=>mask&(1<<j)?(input===j?'M'+p+'L30 30':'M30 30L'+p):'').join('')
  const screwA=screw(6,6,1.68,idx*34+19),screwB=screw(54,54,1.68,idx*32-44)
  return `<rect width="60" height="60" rx="2.4" fill="${wet?'url(#tunedPlate)':'url(#celadon)'}" stroke="#a7d0bd55"/>
  <path d="M3 13V3h10m34 54h10V47" stroke="#bad2c74d" stroke-width=".8"/>
  ${screwA}${screwB}
  <path d="${d}" transform="translate(0 2.2)" stroke="#0a262bdd" stroke-width="18.4"/>
  <path d="${d}" stroke="#663e27" stroke-width="17.4"/>
  <path d="${d}" stroke="url(#lanternBrass)" stroke-width="15.7"/>
  <path d="${d}" stroke="#e6ab6a" stroke-width="12.5"/>
  <path d="${d}" stroke="#452e24" stroke-width="9.6"/>
  <path d="${d}" stroke="${wet?'#42bfb9':'#353f38'}" stroke-width="8.3"/>
  ${wet?`<path d="${d}" stroke="#9ceade" stroke-width="3.8" opacity=".535"/>
  <path class="flow" d="${d}" stroke="#c6fff3" stroke-width="1.76" stroke-dasharray="2 8"/>`:''}
  <circle cx="30" cy="30" r="8.64" stroke="#74452d" fill="url(#rivet)"/>
  <circle cx="30" cy="30" r="5.28" stroke="#ffda85" fill="${wet?'url(#rivetLit)':'#816045'}"/>
  <path d="M27.6 28.48Q29 26 31.5 27" stroke="#fff1c6" opacity=".78"/>`
}
