import { O, step, type V } from '../vessel/model'
import { Sprites } from '../vessel/spray'
import type { Room } from './room'
import { p } from './joinery'

function deskLamp(room:Room){
  const item=room.item('lamp','黄铜台灯',[-1.101,0,-.384],[.827,.881,.566],[.034,.436,.131],[-.292,.575,.256])
  const base=room.parts()
  base.lathe(O,[[0,.183],[.012,.202],[.036,.201],[.044,.184],[.063,.173],[.084,.143],[.106,.092],[.117,.084]],p.bronze,35)
  base.hoop([0,.043,0],.184,.009,p.light,31)
  base.hoop([0,.081,0],.143,.007,p.brass,28)
  base.lathe(O,[[.1,.08],[.122,.084],[.139,.052],[.19,.03],[.197,.043],[.214,.041],[.223,.033]],p.brass,22)
  base.post([0,.372,0],.327,.029,p.brass,18)
  base.post([0,.384,0],.219,.033,p.jade,19)
  for(const h of [.25,.272,.488,.51])base.hoop([0,h,0],.033,.006,p.light,17,6)
  base.lathe(O,[[.515,.033],[.528,.059],[.541,.06],[.568,.046],[.593,.034]],p.brass,17)
  base.post([-.109,.093,.044],.046,.024,p.navy,10)
  base.post([-.109,.122,.044],.023,.018,p.light,11)
  for(const s of [-1,1]){
    base.curve([[0,.562,0],[s*.087,.585,0],[s*.296,.572,.046],[s*.37,.607,.085],[s*.377,.703,.132]],
      [.021,.022,.017,.016,.021],p.brass,21,9)
    base.horizontal([s*.353,.703,.132],.094,.038,p.bronze,14)
    base.horizontal([s*.387,.703,.132],.041,.046,p.brass,14)
    base.ball([s*.413,.703,.132],[.011,.029,.029],p.light,11,8)
  }
  room.seal('台灯 · 车制铜座',base,item.root)
  const shade=room.parts(),n=shade.count(27,17)
  // A moulded green glass half cylinder, closed at the ends and open below.
  const profile=[[-.343,.011],[-.337,.093],[-.327,.159],[-.293,.19],[-.253,.2],
    [.251,.2],[.292,.19],[.327,.159],[.337,.093],[.343,.011]]
  const edgeA:V[]=[],edgeB:V[]=[]
  for(let i=0;i<profile.length;i++){
    const [x,r]=profile[i]
    for(let j=0;j<=n;j++){
      const a=-.203+(Math.PI+.414)*j/n
      const y=.701+Math.sin(a)*r,z=.137+Math.cos(a)*r
      shade.point(x+.032,y,z,p.shade,.806+.167*Math.sin(a))
      if(!j)edgeA.push([x+.032,y,z])
      if(j===n)edgeB.push([x+.032,y,z])
    }
    if(i>0)shade.join(shade.length-2*(n+1),shade.length-(n+1),n+1,false)
  }
  shade.pipe(edgeA,.011,p.light,8)
  shade.pipe(edgeB,.011,p.brass,8)
  for(const s of [-1,1]){
    const edge:V[]=[]
    for(let j=0;j<=n;j++) {
      const a=-.203+(Math.PI+.414)*j/n
      edge.push([.032+s*.306,.701+.184*Math.sin(a),.137+.184*Math.cos(a)])
    }
    shade.pipe(edge,.009,p.brass,6)
  }
  room.seal('孔雀绿琉璃罩',shade,item.root)
  const bulb=room.parts()
  bulb.ball([.032,.657,.137],[.304,.048,.172],p.lamp,23,9)
  bulb.horizontal([.032,.638,.137],.393,.046,p.bulb,13)
  room.seal('暖白灯管',bulb,item.root,false)
  const chain=room.parts()
  chain.rod([0,.152,0],[0,-.264,0],.0043,p.bronze,5)
  if(chain.detail)for(let i=-8;i<15;i++)chain.ball([0,-.017*i,0],[.0076,.0081,.0076],p.light,6,4)
  chain.lathe([0,-.313,0],[[0,.011],[.018,.022],[.039,.013],[.057,.011]],p.brass,10)
  const pull=room.seal('台灯拉绳',chain,item.root,true,true)
  pull.position.set(-.241,.674,.246)
  const halo=new Sprites(item.root,5,'灯下光晕')
  room.pulses.push(f=>{
    const t=item.seconds
    const press=f.still?0:step(0,.105,t)*(1-step(.109,.337,t))
    pull.position.y=.674-.109*f.pull-.014*item.hover-.028*press
    pull.rotation.z=f.still?0:(1-f.pull)*(.039*Math.sin(f.time*1.717)+.211*Math.exp(-t*1.627)*Math.sin(t*13.311))
    halo.clear()
    const lit=f.lamp*(.937+.059*item.hover)
    halo.dot(.03,.612,.139,.544,.245,0,0xffc063,.18*lit,1)
    halo.dot(.031,.634,.228,.335,.097,0,0xffdb85,.33*lit,1)
    halo.dot(.035,.441,.224,.531,.431,0,0xffac48,.086*lit,1)
    halo.flush()
  })
}

function radio(room:Room) {
  const item=room.item('radio','木匣收音机',[1.243,.089,-.482],[.822,.694,.481],[0,.347,.041],[.235,.393,.227],-.23)
  const mat=room.parts()
  mat.at([1.244,.046,-.48],[0,-.23,0],()=>{
    mat.box(O,[.879,.084,.416],p.pine,.024)
    mat.box([0,.011,0],[.873,.021,.419],p.brass,.008)
  })
  room.seal('收音机支座',mat)
  const body=room.parts()
  for(const s of [-1,1]){
    for(const t of [-1,1])body.post([s*.277,.034,t*.115],.067,.047,p.grain,12)
  }
  body.panel([0,.285,0],.801,.506,.367,p.burl,.068,.018)
  body.panel([0,.288,.177],.776,.472,.049,p.maple,.06,.019)
  body.panel([0,.282,.202],.741,.424,.012,p.dull,.038)
  body.panel([0,.283,.211],.722,.403,.013,p.mahogany,.032)
  for(const s of [-1,1]) {
    body.box([s*.25,.551,0],[.097,.034,.086],p.brass,.012)
    body.tack([s*.25,.549,.048],.008,p.light)
    body.post([s*.249,.588,0],.083,.021,p.bronze,8)
  }
  body.curve([[-.25,.601,0],[-.201,.641,0],[0,.66,0],[.201,.641,0],[.25,.601,0]],.022,p.leather,19,9)
  body.horizontal([0,.653,.001],.244,.031,p.strap,12)
  for(const s of [-1,1])body.horizontal([s*.138,.648,.001],.021,.027,p.light)
  body.panel([-.146,.286,.226],.384,.336,.016,p.cloth,.037)
  body.disc([-.148,.296,.237],.148,.009,p.strap,27)
  const grille=body.count(24,15)
  for(let i=0;i<grille;i++) {
    const x=-.321+.345*i/(grille-1)
    body.rod([x,.137,.242],[x,.431,.242],.0023,p.linen,4)
  }
  for(let i=0;i<11;i++) {
    const y=.141+.029*i,w=.366-.024*Math.abs(i-5)/5
    body.panel([-.146,y,.251],w,.014,.02,p.cedar,.007)
  }
  body.horizontal([-.147,.29,.26],.364,.009,p.brass)
  body.disc([-.147,.29,.266],.034,.018,p.light,13)
  body.ring([-.147,.29,.277],.024,.005,p.bronze,14,5)
  body.panel([.197,.383,.224],.284,.127,.019,p.bronze,.01)
  body.panel([.197,.383,.238],.253,.096,.019,p.pilot,.008)
  room.type.addTo(item.root,'dial',[.197,.383,.249],.244,.079)
  body.panel([.197,.291,.222],.133,.019,.018,p.light)
  for(let i=0;i<3;i++)body.disc([.11+i*.088,.125,.237],.009,.034,i===1?p.phosphor:p.copper,9)
  for(const x of [.123,.262]) {
    body.disc([x,.219,.238],.065,.024,p.ink)
    body.ring([x,.219,.254],.061,.006,p.light,16,6)
  }
  room.seal('收音机 · 棉布扬声器与指示灯',body,item.root)
  const needle=room.parts()
  needle.box(O,[.004,.071,.006],p.vermilion)
  const dial=room.seal('调谐指针',needle,item.root,false,true)
  dial.position.set(.172,.383,.253)
  const knob=room.parts()
  knob.disc(O,.051,.046,p.brass,22);knob.disc([0,0,.025],.043,.013,p.fine,18)
  knob.box([0,.028,.034],[.005,.019,.005],p.bronze)
  const volume=room.seal('音量旋钮',knob,item.root,true,true)
  volume.position.set(.123,.219,.278)
  const tuner=volume.clone();tuner.position.x=.262;item.root.add(tuner)
  const glow=new Sprites(item.root,4,'老电台的暖光')
  room.pulses.push(f=>{
    const age=item.seconds,wake=f.still?0:Math.exp(-2.831*age)*Math.sin(age*8.184)
    const t=f.still?0:f.time
    const advance=item.visits-step(.388,0,age)
    dial.position.x=.192+.071*Math.sin(advance*1.684)+.024*wake+.006*item.hover
    tuner.rotation.z=-.586-advance*.667-.413*wake
    volume.rotation.z=.675-.297*item.hover
    item.root.rotation.y=-.23+.046*item.hover
    item.root.position.y=.089+.008*item.hover+.014*wake
    glow.clear()
    glow.dot(.197,.383,.259,.236,.097,0,0xffad4f,.144+.046*Math.sin(t*2.171)+.259*item.hover+.27*f.night,1)
    glow.dot(.198,.126,.267,.049,.048,0,0x8dfeb9,.371+.169*Math.cos(t*3.11),1)
    glow.flush()
  })
}

function mantel(room:Room) {
  const chime=room.parts()
  chime.curve([[0,0,0],[.004,-.115,0],[0,-.184,0]],.0031,p.thread,11,5)
  chime.lathe([0,-.301,0],[[0,.064],[.009,.07],[.014,.063],[.03,.051],[.094,.037],[.109,.017],[.121,.013]],p.brass,17)
  chime.hoop([0,-.291,0],.064,.006,p.light,15,5)
  chime.post([0,-.324,0],.12,.0031,p.strap,5)
  chime.ball([0,-.329,0],[.015,.018,.015],p.bronze,8,5)
  chime.panel([0,-.455,0],.053,.156,.006,p.apron,.003)
  chime.disc([0,-.474,.005],.014,.004,p.cream,9)
  const bell=room.seal('窗前风铃',chime,room.root,false,true)
  bell.position.set(-.945,1.66,-.801)
  room.pulses.push(f=>{
    if(f.still)return
    bell.rotation.z=.064*Math.sin(f.time*2.17)+.119*Math.cos(f.time*1.194)
    bell.rotation.y=.472*Math.cos(f.time*1.435)
  })
}
export function tools(room:Room) {
  deskLamp(room);radio(room);mantel(room)
}
