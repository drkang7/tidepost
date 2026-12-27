import type {IslandArt,V} from '../atelier'
import {rotorTargets} from '../../puzzles/logic'
import {mix} from '../../core/math'
import {Draw,around,arc,cos,cream,gold,offset,phase,PI,sin,tau,wheel} from './draw'
import {gust} from './rhythm'

function spindle(d:Draw,p:V,yaw:number,s:number,angle:number,v:number,time:number){
  if(v<.005)return
  const front=(a:number,r:number,z:number)=>around(p,yaw,r*s*sin(a),r*s*cos(a),z*s)
  d.halo(front(0,0,1.053),2.35*s,gold,.72*v)
  for(let i=0;i<4;i++){
    const x=-angle-PI*.5*i
    d.curve(cream,s*.174,v*.847,16,u=>front(x-.174*u,2.342+u*7.269,.298+.136*u),.262)
    const start=front(x-.063,9.327,.249)
    d.light(start,s*1.494,cream,v*1.14)
    const cap=1.026+.354*sin(i*2.18+time*2.156)
    for(let j=0;j<2;j++){
      d.curve(j?cream:gold,s*(j?.196:.118),v*(j?.94:.719),25,f=>{
        const r=9.58+.379*j+f*(.411+.71*j)
        return front(x-.099+f*cap,r,.263+.461*f-.13*j)
      })
    }
  }
  d.curve(gold,.144*s,.961*v,36,u=>front(tau*u+.461*time,1.132,.68),0)
  for(let i=0;i<6;i++){
    const u=(i/6+time*.591)%1
    d.dot(front(u*tau,1.446,.617),s*.105,cream,v)
  }
}

/** Three settings from the puzzle release three currents. Their moving fronts
 * continue across the roofs and flatten the barley in the same direction. */
export function wind(d:Draw,a:IslandArt,t:number){
  const roots=a.root.children.filter(child=>child.name==='sails of the mill')
  for(let j=0;j<roots.length;j++){
    const n=roots[j],p=n.position
    const u=t-.144*j
    const power=phase(u,.084,.422)*(1-phase(u,1.84,1.129))
    spindle(d,[p.x,p.y,p.z],n.rotation.y,j?.665:1,n.rotation.z,power,t)
  }
  for(let j=0;j<rotorTargets.length;j++){
    const a=rotorTargets[j]*PI*.25
    const end=wheel([-2.63,17.742,.634],8.582,a,1.538)
    const start:V=[18.052,11.866+1.949*j,6.432+j]
    const mid:V=[6.143,5.226+5.924*j,7.243+.733*j]
    const head=(t-.018-.193*j)/.953
    d.trail(u=>arc(start,mid,end,u),head,.479,j===0?0xff8355:cream,.293,.921)
  }
  const shear=gust(t-.229)
  if(shear<.001)return
  for(let j=0;j<6;j++){
    const head=(t-.692-j*.156)/1.352
    const z=6.37+j*1.191
    const flow=(u:number):V=>[12.96-26.718*u,4.22+.851*cos(j*4.099+u*6.188)+.741*sin(u*9.1),z+1.437*sin(u*6.5)]
    d.trail(flow,head,.522,0xffecaf,.154,.871*shear)
    d.trail(u=>offset(flow(u),.38,.307,.138),head-.059,.267,gold,.092,.723*shear)
  }
  // Sheets of dry husks, thrown clear of the wheat in the returning wind.
  const n=Math.round(121*d.detail)
  for(let j=0;j<n;j++){
    const u=(j*.61803+t*.411)%1
    const g=sin(PI*u)**.67
    const x=13.5-27*u,y=4.319+g*(1.328+1.036*sin(j*9.291+t*3.816)),z=8.443+3.748*sin(j*2.44)+1.621*cos(u*5.779)
    const p:V=[x,y,z]
    const size=(.128+.061*cos(j*1.631))*shear*g
    const lean=.775*sin(j*.861+t*4.448)
    const l:V=offset(p,-size,lean*size,-.053)
    const r:V=offset(p,size,-lean*size,.042)
    const m:V=offset(p,0,size*.597,0)
    const tone=j%3?0xffc456:0xfff0a9
    d.facet(l,m,r,tone,mix(.28,1,g),offset(p,.014,-size*.544,.019))
    if(j%5===0)d.light(p,size*4.751,cream,.779*g)
  }
}
