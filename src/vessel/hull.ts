import { CatmullRomCurve3, Vector3 } from 'three'
import { Model, TAU, clamp, mix, step, type Paint, type V } from './model'

export const brass = 0xe89c45
export const honey = 0xffcc73
export const rope = 0xecc285
export const teak = 0xb76937
export const tyre = 0x18303b
export const dark = 0x172534
export const salt = 0xfff5de
export const orange = 0xff5329

/** The side view is a flared clipper bow and a low, nearly square working stern. */
const offsets: [number,number][] = [
  [-3.66,0],[-3.42,.32],[-3.0,.68],[-2.50,.98],[-2,1.21],[-1.60,1.35],
  [-.95,1.46],[0,1.52],[1.1,1.495],[2.2,1.395],[2.85,1.31],[3.19,1.24],
  [3.34,1.13],[3.415,.94],[3.44,.65],[3.445,0],
]
function beam(z:number) {
  for(let i=1;i<offsets.length;i++) {
    const prev=offsets[i-1],next=offsets[i]
    if(z<=next[0])return mix(prev[1],next[1],clamp((z-prev[0])/(next[0]-prev[0])))
  }
  return 0
}
function flare(z:number){
  return .49*Math.pow(clamp((-z-.5)/3.16),2)+.09*Math.pow(clamp((z-1.03)/2.4),2)
}
function deck(z:number){return .89+Math.max(0,flare(z)-.12)*.54}
export function envelope(m:Model,x:number,y:number,z:number,size:number,p:Paint='stamp',seal:Paint='sash') {
  const w=size*.5,h=size*.297,k=size*.042,g=size*.014
  m.box([x,y,z],[w*2,h*2,g*2],p)
  m.pipe([[x-w,y+h,z+g],[x,y-h*.19,z+g],[x+w,y+h,z+g]],g*1.6,'ink',6)
  m.disc([x,y-h*.15,z+g*2],k*1.85,g*2,seal,12)
  if(m.detail)m.disc([x,y-h*.15,z+g*3.1],k*.9,g*.6,'badge',10)
}
export function winged(m:Model,x:number,y:number,z:number,size:number) {
  envelope(m,x,y,z,size)
  for (const s of [-1,1])for(let j=0;j<3;j++) {
    const a=x+s*size*.58,b=x+s*size*(1.2-.15*j),v=y+size*(.14-.15*j)
    m.plate([a,v,z],[b,v+size*.03,z],[b+s*size*.09,v+size*.15,z],[a,v+size*.095,z],'stamp')
  }
}
export function lifeRing(m:Model,pos:V,r:number,yaw=0) {
  m.at(pos,[0,yaw,0],()=>{
    m.ring([0,0,0],r,r*.247,orange,32,10)
    const path:V[]=[]
    for(let i=0;i<40;i++) {
      const a=TAU*i/40, rr=r*(1.3+.13*Math.cos(a*4))
      path.push([rr*Math.cos(a),rr*Math.sin(a),0])
    }
    if(m.detail)m.pipe(path,r*.047,rope,5,true)
    for(let i=0;i<4;i++){
      const t=TAU*(i+.5)/4
      m.ring([0,0,0],r,r*.264,salt,5,10,.41,t-.205)
      m.rod([r*.88*Math.cos(t),r*.88*Math.sin(t),-.192],[r*Math.cos(t),r*Math.sin(t),-.017],.029,brass,6)
    }
  })
}
function planking(m:Model){
  const n=m.count(42,22),rows=m.low?12:21
  const pine=[0xcf9057,0xc77e48,0xd58d50,0xca844f,0xd79a63]
  // Solid dark seams below the individual planks. Their ends follow the rising foredeck.
  const path=(left:number,right:number,p:Paint,raise:number) => {
    for(let i=0;i<=n;i++) {
      const z=mix(-3.61,3.42,i/n),b=beam(z)*.972, h=deck(z)+raise
      const x1=clamp(left,-b,b),x2=clamp(right,-b,b)
      const t=.72+.28*(1-step(.72,1,Math.abs((x1+x2)*.5)/Math.max(.03,b)))
      m.point(x2,h,z,p,t)
      m.point(x1,h,z,p,t)
      if(i>0)m.join(m.length-4,m.length-2,2,false)
    }
  }
  path(-1.6,1.6,0x653c28,0)
  let w=3/rows
  for(let i=0;i<rows;i++)path(i*w-1.5+.004,(i+1)*w-1.5-.004,pine[i%5],.009)
  if(m.detail)for(let j=0;j<rows;j++) {
    const x=(j+.5)*w-1.5
    for(let z=-2.83+(j%3)*.46;z<3.15;z+=1.39)if(beam(z)>Math.abs(x)+.14) {
      m.box([x,deck(z)+.011,z],[w,.005,.012],teak)
    }
  }
}
function shell(m:Model) {
  const stations = new CatmullRomCurve3(offsets.map(([z,x])=>new Vector3(x,0,z)),false,'centripetal')
    .getPoints(m.count(46,24))
  stations.push(...stations.slice(1,-1).reverse().map(a=>new Vector3(-a.x,0,a.z)))
  // Clockwise from above, matching the winding of longitudinal surfaces.
  stations.reverse()
  const steps=stations.length
  const band=(y:number,w:number,l:number,e:number,p:Paint,t:number,join=true)=>{
    const first=m.length
    for(const station of stations) {
      const z=station.z*l, rise=flare(station.z)
      const xx=station.x*w
      const yy=y+rise*e
      const foot=.94+.06*Math.cos(station.x*1.6)
      m.point(xx,yy,z,p,t*foot)
    }
    if(join)m.join(first-steps,first,steps)
  }
  band(-.67,.28,.74,.48,'line',.6,false)
  m.cover(m.length-steps,steps,true)
  band(-.52,.61,.84,.37,'line',.6)
  band(-.25,.85,.908,.25,'line',.91)
  band(.07,.946,.961,.15,'line',1)
  band(.18,.965,.971,.24,'trim',1)
  band(.216,.969,.972,.25,'milk',.9,false)
  band(.26,.972,.976,.26,'milk',1)
  // narrow painted boot stripe and the bright broad topsides
  band(.26,.972,.976,.26,'shadow',.9,false)
  band(.43,.986,.987,.40,'paint',.95)
  band(.78,.996,.998,.78,'paint',1)
  band(.80,.997,.999,.79,'shadow',1)
  band(.80,.997,.999,.79,'line',.9,false)
  band(.838,1.015,1.005,.83,'line',1)
  band(.9,1.012,1.004,.89,'line',1)
  band(.916,1,1,.92,'milk',1,false)
  band(1.008,1,1,.998,'milk',1)
  band(1.018,.992,.998,1,'milk',1)
  band(1.028,.946,.974,.998,'milk',1)
  band(.99,.934,.967,.98,'milk',.74)
  band(.70,.931,.96,.8,'trim',.56)
  // A continuous rolled gunwale and a bevel around the lower rubber rail.
  const line=(y:number,w:number,l:number,e:number,rad:number,p:Paint)=>{
    const path:V[]=stations.map(v=>[v.x*w,y+e*flare(v.z),v.z*l])
    m.pipe(path,rad,p,7,true)
  }
  line(.201,.963,.972,.245,.021,'milk')
  line(.912,1.005,1.002,.91,.025,'line')
  line(1.039,.98,.988,1,.043,teak)
  if(m.detail)line(.812,1.008,1,.806,.011,brass)
  planking(m)
}
function cleat(m:Model,x:number,y:number,z:number) {
  m.rod([x,y,z],[x,y+.098,z],.048,dark,9)
  m.rod([x,y+.105,z-.14],[x,y+.105,z+.14],.041,brass,8)
  if(m.detail)for(const d of [-1,1]) {
    m.rod([x,y+.09,z+d*.104],[x,y+.144,z+d*.161],.035,brass,7,.026)
  }
}
function railing(m:Model,s:number) {
  const loop=(zs:number[],e:number)=>{
    for(let i=0;i<zs.length;i++) {
      const z=zs[i],x=beam(z)*s*.979,y=1.028+flare(z)
      m.rod([x,y,z],[x,y+e,z],.024,salt,7)
      m.rod([x,y,z],[x,y+.092,z],.043,brass,8)
      if(m.detail)m.ball([x,y+e,z],[.04,.04,.04],honey,8,5)
    }
    for(const f of [1,.51]) {
      const curve:V[]=[]
      const count=m.count(19,9)
      for(let j=0;j<=count;j++) {
        const z=mix(zs[0],zs[zs.length-1],j/count)
        curve.push([beam(z)*s*.979,1.028+flare(z)+e*f,z])
      }
      m.pipe(curve,f===1?.031:.014,f===1?brass:salt,7)
    }
  }
  loop([-3.59,-3.07,-2.38,-1.6,-.85],.397)
  loop([1.14,1.85,2.53,3.17],.35)
  for (const z of [-1.98,.27,2.75])cleat(m,beam(z)*s*.965,1.05+flare(z),z)
}
function portHole(m:Model,x:number,y:number,z:number,yaw:number,r:number) {
  m.at([x,y,z],[0,yaw,0],()=>{
    m.ring([0,0,0],r,r*.236,'shadow',18)
    m.disc([0,0,r*.05],r,r*.29,'line',20)
    m.ring([0,0,r*.24],r*.88,r*.15,honey,18)
    m.disc([0,0,r*.3],r*.64,r*.03,0x1e6173,14)
    if(m.detail)m.ring([0,0,r*.33],r*.51,r*.085,0xb2dcd8,5,5,1.57,.75)
  })
}
function hardware(m:Model) {
  for(const s of [-1,1]) {
    railing(m,s)
    // Moored pneumatic fenders sit proud of the rubbing strake.
    for(const z of [-.78,1.18]) {
      const x=beam(z)*s,y=1.065+flare(z)
      m.at([x+s*.11,.64,z],[0,s*(Math.PI*.5+(z<0?.092:-.082)),s*.1],()=>{
        m.ring(O3,.204,.072,tyre,24,9)
        if(m.detail) {
          m.ring([0,0,.061],.194,.011,0x304551,20,5)
          m.ring([0,0,.065],.165,.009,0x384e56,20,5)
        }
        m.pipe([[0,.142,-.025],[0,.14,.082],[0,.274,.1],[0,y-.6,-.048],[0,y-.67,-.154]],.022,rope)
        if(m.detail)m.rod([0,.265,.11],[0,.318,.069],.038,teak)
      })
    }
    for(const [z,yaw] of [[-2.07,.39],[-1.65,.31],[.19,.01],[.62,-.043]]) {
      portHole(m,s*beam(z)*.998,.565+flare(z)*.62,z,s*(Math.PI/2+yaw),.115)
    }
    if(m.detail)for(let i=0;i<25;i++) {
      const z=mix(-2.84,2.94,i/24)
      m.ball([beam(z)*s*1.004,.952+flare(z)*.946,z],[.017,.018,.021],brass,6,4)
    }
    // White ceramic mooring chock high on the stem.
    const z=-2.88
    m.at([beam(z)*s,.72,z],[0,s*(Math.PI*.5+.553),0],()=>{
      m.disc([0,0,0],.132,.037,'line')
      m.ring([0,0,.027],.114,.024,honey,19)
      m.rod([0,.02,.056],[0,-.23,.09],.032,dark,8)
      m.pipe([[-.157,-.126,.078],[-.092,-.201,.09],[0,-.233,.09],[.092,-.201,.09],[.157,-.126,.078]],.031,dark,7)
      m.rod([-.083,-.036,.064],[.083,-.036,.064],.026,dark)
    })
  }
  m.box([0,1.04,-2.4],[.66,.136,.66],teak,.085)
  m.box([0,1.114,-2.4],[.47,.08,.52],'ink',.074)
  for(const s of [-1,1]) {
    const x=s*.141
    m.rod([x,1.14,-2.39],[x,1.374,-2.39],.069,'line',10)
    m.rod([x,1.32,-2.39],[x,1.396,-2.39],.091,brass,12)
    if(m.detail)for(let i=0;i<4;i++) {
      m.at([x,1.167+i*.041,-2.39],[Math.PI*.5,0,0],()=>m.ring(O3,.085,.02,rope,14,5))
    }
  }
  m.pipe([[0,1.22,-2.32],[0,1.26,-2.7],[0,1.556,-3.51],[0,1.563,-3.682],[0,.782,-3.485]],.029,rope)
  m.box([0,1.46,-3.525],[.224,.316,.235],'ink',.063)
  // Aft brass rail, split for the gangway.
  for(const s of [-1,1]) {
    const x=s*.479
    m.pipe([[x,1.13,3.366],[x,1.456,3.366],[x+s*.088,1.478,3.366],
      [s*.961,1.459,3.34],[s*1.12,1.448,3.29],[s*1.208,1.437,3.169]],.032,brass,7)
    m.rod([x,1.289,3.366],[s*1.097,1.276,3.298],.016,salt)
  }
  m.box([0,.605,3.43],[1.53,.448,.114],'line',.043)
  m.box([0,.604,3.494],[1.44,.381,.037],brass,.018)
  m.box([0,.604,3.521],[1.373,.33,.027],'ink',.011)
  for(const s of [-1,1])m.disc([s*.643,.606,3.54],.032,.025,honey,8)
  winged(m,0,.604,3.549,.426)
}
const O3:V=[0,0,0]
export function hull(m:Model){
  shell(m)
  hardware(m)
}
