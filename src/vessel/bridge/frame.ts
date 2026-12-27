import { p } from '../../office/joinery'
import { O, randomStream, TAU, type V } from '../model'
import type { Deck } from './deck'

const full=16/9
/** One continuous moulded sill, rounded at both ends. */
function casing(s:Deck){
  const m=s.parts()
  const n=m.count(42,23)
  const arch=(x:number)=>.197-.046*Math.pow(Math.abs(x),4)
  const layers=[
    [.022,-.035,p.pine],[.008,-.028,p.ash],[0,0,p.maple],[.013,.011,p.teak],
    [.033,.012,p.elm],[.042,.007,p.grain],[.049,.004,p.brass],[.057,.004,p.light],
    [.061,0,p.deep],[.079,.012,p.jade],[.301,.019,p.moss],[.493,.026,p.deep],
  ]
  const first=m.length
  for(let j=0;j<layers.length;j++){
    const [dy,z,c]=layers[j]
    for(let i=0;i<=n;i++){
      const t=2*i/n-1,x=t*(full*.527)
      m.point(x,-arch(t)-dy,z+.029*t*t,c,(.962-.267*t*t)*(j===10?.89:1))
    }
    if(j)m.join(first+j*(n+1),first+(j-1)*(n+1),n+1,false)
  }
  for(const [dy,z,r,c] of [[.016,.012,.0034,p.light],[.082,.019,.0029,p.oxide],[.241,.019,.009,p.grain]]){
    const edge:V[]=[]
    for(let i=0;i<=n;i++){
      const t=2*i/n-1
      edge.push([t*(full*.527),-arch(t)-dy,z+.029*t*t])
    }
    m.pipe(edge,r,c,6)
  }
  for(const side of [-1,1]){
    m.panel([side*.694,-.371,.044],.354,.211,.017,p.deep,.029)
    m.panel([side*.694,-.371,.055],.331,.182,.016,p.oxide,.021)
    for(let i=0;i<4;i++){
      m.panel([side*.688,-.323-i*.023,.066],.236,.009,.01,p.night,.004)
      m.panel([side*.688,-.319-i*.023,.072],.234,.004,.006,p.mint,.002)
    }
    for(const sign of [-1,1])m.tack([side*.811,-.317+sign*.057,.067],.0063,p.brass)
    m.panel([side*.587,-.195,.061],.107,.019,.014,p.bronze,.006)
    m.panel([side*.587,-.183,.064],.081,.009,.013,side<0?p.pilot:p.phosphor,.004)
  }
  // Recessed green instrument bed and the copper lips of the tool drawers.
  m.panel([.119,-.352,.029],.781,.166,.051,p.night,.039)
  m.panel([.119,-.352,.054],.765,.15,.021,p.moss,.032)
  for(let j=0;j<3;j++){
    const x=-.281+j*.366
    m.panel([x,-.539,.041],.348,.192,.017,p.deep,.024)
    m.panel([x,-.539,.056],.332,.177,.013,p.oxide,.021)
    m.panel([x,-.481,.073],.089,.018,.02,p.brass,.007)
  }
  const rng=randomStream(3527)
  for(let i=0;i<47;i++){
    const x=(rng()-.5)*1.622
    const y=-arch(x/(full*.527))-.019-.014*rng(),z=.014+.029*(x/(full*.527))**2
    m.rod([x,y,z],[x+.009+.034*rng(),y-.002,z],.00051,i%3?p.pine:p.grain,4)
  }
  return s.seal('柚木窗台与绿漆驾驶柜',m)
}

function arch(s:Deck){
  const m=s.parts()
  const n=m.count(16,9)
  // The reveal is a continuous sweep around the glass, with a brass
  // bead between a lacquered frame, hardwood fillet and rubber gasket.
  // A compensating taper keeps the inner lip clear at the eye point.
  const curve=(side:number,inset:number,z:number):V[]=>{
    const k=1-1.382*z
    const x=full*.5-inset,y=.5-inset
    const r=.132-inset
    const pts:V[]=[[side*(x-.018),-.231,z],[side*(x-.017),-.166,z],[side*x,.168,z],[side*x,y-r,z]]
    for(let i=1;i<=n;i++){
      const t=i/n*Math.PI*.5
      pts.push([side*(x-r+r*Math.cos(t)),y-r+r*Math.sin(t),z])
    }
    return pts.map(([x,y,z])=>[x*k,y*k,z])
  }
  const layers=[
    [-.063,-.011,p.navy],[-.004,.001,p.deep],[.008,.004,p.oxide],
    [.011,.005,p.jade],[.012,.006,p.light],[.015,.007,p.brass],[.018,.005,p.bronze],
    [.019,.004,p.deep],[.024,.006,p.jade],[.028,.003,p.moss],[.029,.001,p.navy],
    [.031,-.003,p.ink],[.033,-.004,p.teak],[.042,-.001,p.elm],[.046,.001,p.light],
    [.047,.001,p.brass],[.049,-.002,p.dull],[.052,-.003,p.night],[.053,-.011,p.ink],
  ]
  let old=-1
  for(const [inset,z,c] of layers){
    const path=[...curve(-1,inset,z),...curve(1,inset,z).reverse()]
    const first=m.length
    for(const [x,y,d] of path)m.point(x,y,d,c,.89-.18*y)
    if(old>=0)m.join(first,old,path.length,false)
    old=first
  }
  for(const side of [-1,1]) {
    const x=side*(full*.5-.055)
    m.panel([x,-.104,.014],.039,.164,.017,p.bronze,.009)
    m.panel([x,-.104,.023],.031,.144,.011,p.brass,.009)
    m.post([x,-.104,.033],.108,.007,p.light,10)
    for(const y of [-.166,-.042])m.tack([x,y,.035],.0061,p.dull)
    for(const y of [.024,.207,.365])m.tack([side*(full*.5-.036),y,.011],.0054,p.light)
    for(const u of [.107,.299,.512,.726]){
      m.tack([side*u,.474,.008],.004,p.light)
    }
    const corner:V=[side*(full*.5-.061),.439,.009]
    m.disc(corner,.013,.006,p.bronze,15)
    m.tack([corner[0],corner[1],.014],.0085,p.light)
  }
  const rail=s.seal('圆角挡风窗 · 带铆钉的柚木压条',m)
  const bit=s.parts()
  bit.panel([0,0,0],.208,.067,.012,p.pillar,.009)
  bit.panel([0,0,.008],.196,.059,.009,p.brass,.006)
  for(const side of [-1,1])bit.tack([side*.088,0,.015],.004,p.bronze)
  const plaque=s.mount('鹭鸶号铭牌')
  s.seal('铜边铭牌',bit,plaque)
  s.face.put(plaque,'name',[0,0,.014],.157,.051)
  s.steps.push((_f,_b,o,p)=>{
    s.place(rail,.5,.5,1.34)
    rail.scale.x*=p.a/full
    plaque.visible=p.a>1.408&&!o.touch
    s.place(plaque,.288,.046,1.024,p.scale*.743)
  })
}
function pendant(s:Deck){
  const loop=s.parts(),chain=s.parts()
  loop.horizontal(O,.049,.009,p.brass,10)
  loop.ring([0,-.008,.003],.017,.003,p.bronze,14,6)
  const hook=s.mount('窗框挂钩')
  s.seal('黄铜钩',loop,hook)
  const pivot=s.mount('邮票的小铃铛',hook,[0,-.017,.003])
  chain.rod([0,0,0],[0,-.051,0],.0023,p.thread,6)
  chain.lathe([0,-.095,0],[[0,.027],[.004,.03],[.009,.026],[.017,.02],[.041,.012],[.043,.005]],p.brass,17)
  chain.hoop([0,-.091,0],.029,.002,p.light,17,5)
  // The tongue has its own hinge and overshoots on a horn response.
  const tongue=s.mount('铃舌与红穗',pivot,[0,-.085,0])
  const string=s.parts()
  string.ball([0,-.013,.001],[.005,.007,.005],p.dull,9,5)
  for(const side of [-1,1]){
    chain.at([side*.014,-.044,0],[0,0,side*.37],()=>chain.ball(O,[.016,.007,.009],'sash',10,6))
  }
  for(let j=0;j<3;j++)string.rod([0,-.016,0],[(j-1)*.009,-.059,.002*Math.sin(TAU*j/3)],.0033,'sash',6,.0014)
  string.hoop([0,-.023,0],.0044,.0012,p.fine,11,5)
  s.seal('小铃铛',chain,pivot)
  s.seal('铃心',string,tongue)
  s.steps.push((_f,b,o,p)=>{
    const {clock,shake,motion}=s.gauges
    hook.visible=p.a>1.431&&!o.touch
    s.place(hook,.719,.024,1.108,p.scale*.934)
    pivot.rotation.z=motion*b.heel*.81+shake*(.087*Math.sin(clock*2.37)+.027*Math.sin(clock*3.716))+.493*s.gauges.ring
    pivot.rotation.x=.071*shake*Math.cos(clock*2.73)
    tongue.rotation.z=.582*s.gauges.clapper-.741*s.gauges.ring+.083*shake*Math.sin(clock*3.189+.143)
  })
}
export function cabinFrame(s:Deck){
  const face=casing(s)
  s.steps.push((_f,_b,_o,p)=>{
    s.place(face,.5,p.tall?.493:.5,1.29)
    face.scale.x*=p.a/full
  })
  arch(s);pendant(s)
}
