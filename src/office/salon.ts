import { BufferAttribute, DynamicDrawUsage, Mesh } from 'three'
import { O, randomStream, step, TAU } from '../vessel/model'
import type { Room } from './room'
import { settle } from './types'
import { Joinery, p } from './joinery'

function woodwork(m:Joinery) {
  // The counter is a continuous worn surface, with soft-rolled ends and an
  // inset leather lip. Drawer handles also hold up under a low camera angle.
  m.box([0,-.117,-.033],[4.727,.178,1.726],p.mahogany,.085,.031)
  const boards=[p.ash,p.cedar,p.maple,p.cedar,p.teak,p.maple,p.teak]
  for(let j=0;j<7;j++) {
    const z=-.783+j*.244
    m.box([0,-.044,z],[4.718,.088,.2429],boards[j],.011,.004,.945+j*.006)
    if(m.detail)for(const s of [-1,1]) {
      m.post([s*2.276,.0007,z],.0032,.012,p.bronze,8)
      if(m.high)m.rod([s*2.273,.002,z-.006],[s*2.28,.002,z+.007],.0014,p.grain,4)
    }
  }
  m.box([0,-.073,.836],[4.741,.134,.12],p.teak,.039,.024)
  m.box([0,-.143,.844],[4.727,.022,.124],p.bronze,.01)
  m.box([0,-.192,.809],[4.693,.093,.109],p.grain,.038)
  m.box([0,-.683,-.034],[4.526,.969,1.647],p.mahogany,.086)
  for(let j=0;j<5;j++) {
    const x=(j-2)*.886
    m.panel([x,-.398,.794],.837,.283,.061,p.burl,.032)
    m.inset([x,-.398,.826],.763,.213,.013,.012,p.elm)
    m.panel([x,-.352,.843],.237,.072,.014,p.bronze,.006)
    m.panel([x,-.352,.851],.208,.044,.011,p.parchment,.003)
    m.pipe([[x-.126,-.421,.825],[x-.118,-.444,.887],[x-.096,-.457,.899],
      [x+.096,-.457,.899],[x+.118,-.444,.887],[x+.126,-.421,.825]],.016,p.brass,8)
    m.panel([x,-.816,.802],.824,.46,.04,p.elm,.024)
    m.inset([x,-.816,.833],.747,.373,.026,.022,p.burl)
  }
  // Warm lime plaster with a tall window cut out of it.
  for(const s of [-1,1]) {
    m.box([s*3.113,.584,-.42],[.221,4.367,4.28],p.plaster)
    m.box([s*2.961,.811,-1.018],[.206,3.677,.221],p.beam,.018)
  }
  m.box([-2.34,1.024,-1.188],[1.613,3.29,.218],p.plaster)
  m.box([1.854,1.024,-1.188],[2.471,3.29,.218],p.plaster)
  m.box([-.46,2.244,-1.188],[2.171,1.139,.218],p.wall)
  m.box([-.46,-.446,-1.188],[2.171,1.224,.218],p.moss)
  for(let i=-15;i<=15;i++){
    const x=i*.194
    const top=x<-1.601||x>.692?.724:.191
    m.box([x,(top-.994)*.5,-1.058],[.189,top+.994,.068],i%3?p.moss:p.seaWall,.011)
  }
  for(const [x,w,y] of [[-2.275,1.39,.738],[1.815,2.346,.738],[-.47,2.139,.179]]) {
    m.box([x,y,-1.001],[w,.069,.139],p.beam,.017)
    m.box([x,y+.039,-1.001],[w,.017,.162],p.bronze,.008)
  }
  // The window has several nested profiles, alternating between paint and
  // exposed wood. A clear central pane leaves room for a working harbour.
  const cx=-.46,cy=.929
  m.inset([cx,cy,-1.05],2.344,1.717,.104,.181,p.beam,.018)
  m.inset([cx,cy,-.968],2.302,1.668,.059,.103,p.moss,.014)
  m.inset([cx,cy,-.979],2.173,1.569,.057,.074,p.pine,.009)
  m.inset([cx,cy,-.973],2.101,1.501,.024,.039,p.brass,.007)
  for(const x of [-1.07,.137]) {
    m.box([x,.935,-.985],[.039,1.466,.099],p.strut,.011)
    m.box([x,.935,-.927],[.026,1.466,.023],p.moss,.007)
  }
  m.box([cx,1.408,-.968],[2.106,.043,.093],p.strut,.008)
  m.box([cx,.209,-.923],[2.346,.077,.272],p.teak,.024)
  m.box([cx,.163,-.906],[2.289,.031,.206],p.beam,.013)
  m.box([cx,.124,-.941],[2.211,.061,.153],p.jade,.023)
  m.horizontal([cx,1.772,-.784],2.636,.026,p.bronze,11)
  for(const s of [-1,1]) {
    m.ball([cx+s*1.347,1.772,-.784],[.068,.046,.046],p.brass,13,8)
    m.box([cx+s*1.083,.68,-.964],[.063,.21,.071],p.brass,.012)
  }
  // Ceiling beams and an upper shelf cover tall portrait framing.
  for(let i=0;i<8;i++)m.box([0,2.327,-1.077+i*.412],[6.239,.106,.408],i%2?p.ash:p.pine,.01)
  for(let i=-2;i<=2;i++)m.box([1.32*i,2.189,.211],[.151,.274,3.62],p.beam,.018)
  m.box([0,1.882,-1.022],[6.138,.16,.21],p.beam,.026)
  m.box([0,1.837,-.877],[6.167,.042,.105],p.elm,.018)
}
function curtains(room:Room){
  const m=room.parts(),tie=room.parts()
  const nx=m.count(28,16),ny=m.count(26,16)
  for(const s of [-1,1]){
    const start=m.length
    for(let j=0;j<=ny;j++) {
      const f=j/ny, gather=.093+.19*step(.687,.948,f)+.286*step(.673,.007,f)
      for(let i=0;i<=nx;i++){
        const u=i/nx
        const x=-.46+s*((s>0?1.032:1.186)-u*gather-.096*Math.cos(Math.PI*f))
        const pleat=Math.cos(TAU*u*4.46+s*.324*f)
        const y=1.754-1.581*f+.043*f**4*Math.cos(u*TAU*3.21)
        const z=-.79+(.028+.041*gather)*pleat+f*.017
        m.point(x,y,z,j===ny-1||i===nx?p.biscuit:p.ivory,.833+.166*pleat)
      }
      if(j>0)m.join(start+(j-1)*(nx+1),start+j*(nx+1),nx+1,false)
    }
    const x=-.46+s*(s>0?1.075:1.186)
    tie.ball([x,.691,-.781],[.094,.043,.074],p.strap,12,7)
    tie.hoop([x,.691,-.779],.086,.009,p.brass,18,5)
    tie.curve([[x,.69,-.711],[x-.036*s,.621,-.687],[x-.023*s,.546,-.69]],.009,p.thread,8)
    tie.lathe([x-.023*s,.48,-.69],[[0,.029],[.009,.037],[.066,.014],[.079,.022],[.088,.007]],p.brass,11)
    for(let i=0;i<6;i++) {
      const h=x-.081*i*s
      tie.ring([h,1.757,-.78],.046,.009,p.brass,14,5)
    }
  }
  room.seal('窗帘系带',tie)
  const mesh=room.seal('日晒亚麻帘',m,room.root,false,true)
  const position=mesh.geometry.getAttribute('position') as BufferAttribute
  position.setUsage(DynamicDrawUsage)
  const base=position.array.slice()
  room.pulses.push(f=>{
    if(f.still)return
    const t=f.time
    for(let i=0;i<position.count;i++) {
      const x=base[i*3],y=base[i*3+1],z=base[i*3+2]
      const sway=.033*Math.sin(t*1.103+x*2.91-y*4.17)+.013*Math.cos(t*.77+y*9.4)
      const free=step(.693,.15,y)+.57*step(.71,1.19,y)*step(1.79,1.23,y)
      position.setXYZ(i,x+sway*free,y,z+free*(sway+.017))
    }
    position.needsUpdate=true
  })
}
function clock(room:Room) {
  const item=room.item('clock','上弦船钟',[-1.981,1.096,-.948],[.627,.906,.208],[0,-.108,0],[.131,-.131,.104])
  const m=room.parts()
  m.panel([0,-.209,-.037],.312,.698,.143,p.mahogany,.045)
  m.panel([0,-.272,.031],.247,.473,.031,p.grain,.024)
  m.panel([0,-.537,.013],.374,.052,.171,p.teak,.019)
  m.disc(O,.298,.141,p.beam,45)
  m.ring([0,0,.069],.276,.036,p.burl,42,8)
  m.ring([0,0,.093],.246,.011,p.brass,46,7)
  m.disc([0,0,.073],.239,.039,p.ivory,43)
  m.disc([0,0,.115],.016,.034,p.bronze)
  room.seal('钟壳与铜圈',m,item.root)
  room.type.addTo(item.root,'clock',[0,0,.094],.478,.478)
  const hands:Mesh[]=[]
  for(let i=0;i<3;i++) {
    const pointer=room.parts(),d=[.125,.183,.192][i],r=[.012,.007,.003][i]
    pointer.rod([0,-.024,0],[0,d,0],r,i===2?p.vermilion:p.navy,8,r*.481)
    if(i<2)pointer.ball([0,d*.761,0],[r*1.29,r*2.81,r],p.navy,8,6)
    const hand=room.seal('钟针',pointer,item.root,false,true)
    hand.position.z=.101+i*.009
    hands.push(hand)
  }
  const weight=room.parts()
  weight.rod([0,-.218,0],[0,-.435,0],.009,p.light)
  weight.disc([0,-.411,0],.067,.021,p.brass,22)
  weight.ring([0,-.411,.016],.049,.007,p.light)
  const pendulum=room.seal('摆锤',weight,item.root,true,true)
  pendulum.position.z=.069
  room.pulses.push(f=>{
    const t=f.still?0:f.time
    const minutes=17*60+42.61+f.night*166.38+t/60
    hands[0].rotation.z=-TAU*minutes/720-f.winding/12
    hands[1].rotation.z=-TAU*minutes/60-f.winding
    hands[2].rotation.z=-TAU*Math.floor(minutes*60)/60
    pendulum.rotation.z=.111*Math.sin(t*3.142)+.026*Math.sin(f.winding)
    item.root.position.z=-.948+.01*item.hover
  })
}
function cabinet(room:Room){
  const m=room.parts()
  const x=1.398,y=.997,z=-.924
  const group=room.group('七座岛的分拣格',[x,y,z])
  // Eight cubbies: seven for the route, the last for the keeper's tools.
  const w=1.377,sx=.329
  m.panel([0,0,-.126],w,.914,.049,p.grain,.022)
  for(const s of [-1,1]){
    m.box([s*.679,0,0],[.074,.921,.34],p.pillar,.013)
    m.box([s*.679,0,.169],[.047,.921,.043],p.teak,.008)
  }
  for(const [v,width] of [[.473,1.544],[.42,1.475],[.254,w],[-.03,w],[-.316,w],[-.458,1.503]]) {
    m.box([0,v,0],[width,.041,.372],p.burl,.012)
    m.box([0,v,.188],[width,.048,.028],p.maple,.01)
  }
  for(let i=-1;i<=1;i++)m.box([i*sx,-.039,.006],[.031,.562,.343],p.pillar,.008)
  m.panel([0,.339,.117],1.319,.151,.116,p.jade,.012)
  room.type.addTo(group,'harbour',[0,.338,.178],.467,.143)
  for(const s of [-1,1]) {
    m.rod([s*.294,.342,.177],[s*.566,.342,.177],.004,p.light)
    m.tack([s*.596,.342,.178],.013,p.brass)
  }
  for(let j=0;j<5;j++) {
    const xx=(j-2)*.259
    m.panel([xx,-.39,.151],.247,.098,.071,p.elm,.007)
    m.disc([xx,-.389,.198],.018,.026,p.brass,10)
  }
  const rng=randomStream(9713)
  for(let i=0;i<8;i++) {
    const cx=(i%4-1.5)*sx,cy=i<4?.118:-.168
    const height=cy-.128
    for(let j=0;j<3+i%3;j++) {
      const v=height+.02+j*.011
      m.at([cx+rng()*.026-.013,v,.032+.053*rng()],[0,.131*(rng()-.5),0],()=>{
        m.box(O,[.246,.012,.153],j%2?p.canvas:p.paper,.003)
      })
    }
    if(i<7){
      m.panel([cx,cy-.138,.206],.187,.061,.021,p.bronze,.007)
      room.type.addTo(group,'port'+i,[cx,cy-.138,.219],.164,.044)
      const received=room.group('第'+(i+1)+'格',[cx,cy+.014,.117],group)
      received.rotation.z=(i%2?-.071:.061)
      const paper=room.parts()
      paper.panel(O,.244,.151,.018,p.ivory,.007)
      paper.plate([-.121,.074,.011],[.121,.074,.011],[.024,-.014,.014],[-.024,-.014,.014],p.parchment)
      paper.pipe([[-.121,.074,.011],[0,-.041,.018],[.121,.074,.011]],.0029,p.faded,4)
      paper.disc([0,-.012,.019],.021,.011,p.vermilion,11)
      paper.ball([.089,.068,.021],[.011,.011,.008],p.keeper,7,5)
      room.type.addTo(received,'post'+i,[.066,.006,.021],.099,.099)
      room.seal('归档的信',paper,received)
      room.changes.push(f=>{received.visible=i<f.stock.letters})
      let peek=0
      room.pulses.push(f=>{
        const active=f.mailSlot===i&&f.hovered==='letters'
        peek+=((active?1:0)-peek)*(f.still?1:settle(f.dt,12.31))
        received.position.z=.117+peek*(f.still?.068:.14)
        received.position.y=cy+.014+.024*peek
        received.rotation.z=(i%2?-.071:.061)*(1-peek)
        received.rotation.x=-.094*peek
      })
    }else{
      for(let j=0;j<4;j++){
        const h=.121+.03*rng()
        m.box([cx-.079+j*.049,cy-.05+h*.44,.061],[.044,h,.137],j%2?p.apron:p.vermilion,.008)
        m.box([cx-.079+j*.049,cy+.031,.134],[.041,.009,.013],p.brass)
      }
    }
  }
  room.seal('分拣架 · 黄铜牌与木抽屉',m,group)
}
function boxes(room:Room) {
  const m=room.parts()
  for(const [x,y,z,w,h,d,r] of [[-1.842,.143,-.332,.437,.293,.364,.071],[-1.852,.386,-.32,.433,.196,.309,-.059],
    [-1.984,.553,-.351,.286,.143,.269,.097],[1.804,.146,-.391,.421,.303,.45,-.11],[1.877,.44,-.376,.453,.294,.467,.061]]) {
    m.at([x,y,z],[0,r,0],()=>{
      m.box(O,[w,h,d],p.cloth,.019)
      m.box([0,0,0],[w+.003,h+.006,.021],p.thread)
      m.box([0,0,0],[.021,h+.008,d+.005],p.strap)
      m.panel([w*.202,h*.14,d*.5+.005],w*.287,h*.296,.008,p.cream)
      if(m.high)for(let j=0;j<3;j++)m.box([w*.206,h*(.196-j*.063),d*.5+.01],[w*.168,.004,.002],p.faded)
    })
  }
  m.panel([-2.54,1.152,-1.053],.389,.482,.055,p.teak,.018)
  room.type.addTo(room.root,'wallprint',[-2.54,1.152,-1.021],.357,.431)
  m.panel([2.46,1.142,-1.053],.486,.563,.052,p.pillar,.018)
  room.type.addTo(room.root,'snapshot0',[2.46,1.142,-1.021],.441,.501)
  room.seal('待寄出的邮包',m)
}
export function salon(room:Room) {
  const m=room.parts()
  woodwork(m)
  room.seal('柜台与墙裙',m)
  curtains(room)
  clock(room)
  cabinet(room)
  boxes(room)
}
