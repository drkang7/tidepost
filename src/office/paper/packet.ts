import { Group, Mesh, PlaneGeometry } from 'three'
import { attach, liveries, O, step, TAU, type V } from '../../vessel/model'
import { p } from '../joinery'
import { Bend, contact, corners, holder, panel, perforatedStamp, rect, type XY } from './stock'
import type { Studio } from './studio'
import type { Beat } from './types'

export const width=1.812,height=1.032,half=width*.5,edge=height*.5
const bounds=rect(width,height)
const sealY=-.081

function folds(s:Studio,packet:Group){
  const ink=s.paint
  const back=panel('信封里侧',corners(bounds),bounds,ink.lining,ink.envelope,bounds,.007)
  packet.add(back)
  const seam=s.parts()
  for(const sign of [-1,1]) {
    const x=half*sign
    const outline:XY[]=[
      [x,-edge],[x,edge],[x*.941,edge-.014],[sign*.031,.04],[-sign*.037,-.019],[-sign*.036,-.144],
    ]
    const side=panel('边襟',outline,bounds,ink.envelope,ink.plain)
    side.position.z=.037+.002*sign;packet.add(side)
    seam.pipe([[x*.941,edge-.014,.041],[sign*.031,.04,.041],[-sign*.037,-.019,.041]],.003,p.faded,6)
    seam.plate([x,-edge,.003],[x,edge,.003],[x,edge,.038],[x,-edge,.038],p.paper)
    seam.rod([x,-edge,.037],[x,edge,.037],.003,p.parchment,7)
  }
  const lower:XY[]=[[-half,-edge],[half,-edge],[half,-edge+.044],[.078,.069],
    [.044,.088],[0,.094],[-.044,.088],[-.078,.069],[-half,-edge+.044]]
  const apron=panel('下襟',lower,bounds,ink.envelope,ink.plain)
  apron.position.z=.046;packet.add(apron)
  const ridge:V[]=lower.slice(2).map(([x,y])=>[x,y,.049])
  seam.pipe(ridge,.0034,p.faded,6)
  seam.plate([-half,-edge,.003],[half,-edge,.003],[half,-edge,.047],[-half,-edge,.047],p.parchment)
  s.seal('信封纸边',seam,packet)
  const pivot=holder(packet,'封舌转轴',[0,edge,.006])
  const flap:XY[]=[[-half,0],[half,0],[half-.033,.058],[.133,.621],[.061,.665],
    [.018,.682],[-.018,.682],[-.061,.665],[-.133,.621],[-half+.033,.058]]
  const tongue=panel('折叠封舌',flap,[-half,0,half,.683],ink.lining,ink.envelope,[-half,height,half,0],.004)
  pivot.add(tongue)
  const braid=s.parts()
  const hem:V[]=flap.slice(1).concat([flap[0]]).map(([x,y])=>[x,y,-.0017])
  const inner:V[]=flap.slice(1).concat([flap[0]]).map(([x,y])=>[x*.953,y*.958,.0026])
  braid.pipe(hem,.0039,p.faded,6);braid.pipe(inner,.008,p.thread,6)
  braid.rod([-half,0,.004],[half,0,.004],.004,p.parchment,5)
  s.seal('封舌卷边',braid,pivot)
  const tape=s.parts()
  tape.plate([-half,edge,0],[half,edge,0],[half,edge,.057],[-half,edge,.057],p.parchment)
  const spine=s.seal('封口压线',tape,packet)
  spine.position.z=.002
  s.updates.push(b=>{
    const closed=b.close
    pivot.rotation.x=Math.PI*closed
    pivot.position.z=.006+.054*step(.012,.463,closed)
    spine.scale.z=Math.max(.064,(pivot.position.z-.002)/.057)
  })
  return pivot
}

function postage(s:Studio,pivot:Group){
  // Mount the stamp on the outside of the flap. The back of the stamp
  // naturally disappears from view when the recipient lifts it.
  const area=holder(pivot,'贴票处',[.304,edge-.332,-.004])
  area.rotation.x=Math.PI
  const stamp=perforatedStamp(.256,.282,s.paint.stamp,s.paint.plain)
  area.add(stamp)
  const grip=new Bend(stamp)
  const imprint=new Mesh(new PlaneGeometry(.654,.318),s.paint.cancel)
  imprint.name='盖销戳';imprint.renderOrder=3
  imprint.position.set(-.208,-.006,.012);imprint.rotation.z=-.056
  area.add(imprint)
  const shadow=contact(area,'卷角下的纸影',.251,.278,.021,.017,.437)
  shadow.mesh.position.set(.007,-.007,.0015);shadow.mesh.rotation.z=.067
  s.updates.push(b=>{
    const t=b.postage,air=1-t
    area.visible=t>.001
    stamp.position.set(air*.49,air*.31,.005+air*.396)
    stamp.rotation.set(-.091*air,.357*air,.067-air*.427)
    stamp.scale.setScalar(.769+.231*t)
    grip.deform(t,(x,y,z,i,a)=>{
      const d=Math.max(0,y+.137-.269*t+.134*x)
      const r=.113,phi=d/r
      a.setXYZ(i,x,y-d+r*Math.sin(phi),z+r*(1-Math.cos(phi)))
    })
    shadow.strength.value=.364*step(.726,1,t)
    imprint.visible=b.ink>0
    s.paint.cancel.opacity=b.ink*.83
  })
}

function wax(s:Studio,packet:Group){
  const seal=holder(packet,'信封上的火漆',[0,sealY,.064])
  const m=s.parts(),n=64
  for(const [radius,h] of [[.093,.002],[.137,.003],[.151,.011],[.157,.023],[.144,.034],
    [.129,.037],[.119,.043],[.113,.053],[.103,.054],[.092,.039],[.057,.038],[.009,.039]]){
    const first=m.length
    for(let i=0;i<n;i++){
      const a=i*TAU/n
      const wobble=.046*Math.sin(3*a+.456)+.061*Math.sin(7*a)+.026*Math.sin(12*a+2.671)
      const r=radius*(1+wobble*step(.113,.151,radius))
      const z=h+.003*step(.037,.176,radius)*Math.sin(a*3.124)
      m.point(r*Math.cos(a),r*Math.sin(a),z,'stamp',.633+6.179*h)
    }
    if(first)m.join(first-n,first,n)
  }
  m.cover(m.length-n,n)
  m.ball([-.146,.081,.013],[.027,.019,.013],'stamp',16,9)
  m.ball([.16,-.023,.011],[.014,.011,.009],'stamp',12,7)
  const relief:V[]=[[-.048,-.034,.043],[.048,-.034,.043],[.048,.034,.043],[-.048,.034,.043]]
  m.pipe(relief,.0058,'stamp',7,true)
  m.pipe([relief[3],[0,-.004,.046],relief[2]],.006,'stamp',7)
  for(const sign of [-1,1]) {
    for(let i=0;i<3;i++){
      m.rod([sign*.059,.012-.012*i,.043],[sign*(.084-.005*i),.014-.011*i,.043],.0036,'stamp',5)
    }
    m.ball([0,.067*sign,.044],[.008,.009,.004],'stamp',8,5)
  }
  const {tint}=attach(seal,m,s.material,'海邮班 · 翼信浮雕')
  const shade=contact(packet,'漆印底影',.308,.306,.141,.021,.613)
  const loose=contact(s.flat,'取下的蜡封',.31,.31,.149,.032,.494)
  loose.mesh.position.set(-1.026,-.821,.091)
  let last=-1
  s.updates.push(b=>{
    if(last!==b.hue){
      tint({...liveries[b.hue],stamp:b.tint.wax});last=b.hue
    }
    const detached=b.open||b.sail
    const lift=detached?1-b.wax:0
    const grow=detached?1:b.wax
    const pressure=b.seal?step(.356,.453,b.t)*(1-step(.459,.526,b.t)):0
    seal.visible=grow>.001
    const dx=loose.mesh.position.x-packet.position.x-.011
    const dy=loose.mesh.position.y-packet.position.y+.013
    const c=Math.cos(packet.rotation.z),a=Math.sin(packet.rotation.z)
    seal.position.set((c*dx+a*dy)*lift,sealY*(1-lift)+(c*dy-a*dx)*lift,
      .064*(1-lift)+(.091-packet.position.z)*lift+.341*Math.sin(lift*Math.PI))
    seal.rotation.set(.329*Math.sin(lift*Math.PI),-.568*Math.sin(lift*Math.PI),-.137-.643*lift)
    seal.scale.set(grow,grow,(.261+.739*grow)*(1-.253*pressure))
    shade.mesh.position.set(.005,sealY-.006,.063)
    shade.strength.value=.439*grow*(1-step(0,.123,lift))
    loose.strength.value=.523*step(.777,1,lift)
  })
}

function press(s:Studio){
  const m=s.parts()
  m.lathe(O,[[0,.162],[.013,.171],[.042,.172],[.047,.164],[.052,.175],[.076,.166],[.092,.123],
    [.118,.111],[.135,.116],[.153,.082]],p.brass,39)
  m.hoop([0,.056,0],.173,.004,p.fine,31,6)
  m.hoop([0,.121,0],.111,.005,p.dull,27,6)
  m.lathe([0,.126,0],[[0,.079],[.041,.097],[.058,.106],[.073,.089],[.118,.062],
    [.196,.053],[.271,.079],[.326,.124],[.379,.127],[.413,.094],[.434,.047],[.436,.013]],p.mahogany,28)
  m.hoop([0,.197,0],.101,.009,p.brass,24,6)
  m.post([0,.553,0],.021,.061,p.brass,19)
  m.hoop([0,.564,0],.05,.005,p.fine,16,5)
  m.post([0,.565,0],.007,.039,p.vermilion,14)
  const tool=s.fitting(s.flat,'木柄黄铜火漆印',m)
  const cast=contact(s.flat,'火漆印的影子',.363,.363,.181,.047,.548)
  const post=s.parts()
  post.lathe(O,[[0,.186],[.034,.19],[.047,.174],[.064,.177],[.078,.161]],p.navy,28)
  post.post([0,.062,0],.014,.183,p.light,29)
  post.lathe(O,[[.071,.128],[.136,.073],[.198,.064],[.249,.091],[.278,.143],[.299,.173],
    [.351,.179],[.387,.156],[.398,.107]],p.jade,27)
  post.post([0,.397,0],.012,.084,p.brass,18)
  const canceller=s.fitting(s.flat,'灯塔港邮戳',post)
  s.updates.push(b=>{
    const {t,seal}=b
    const hand=seal?step(.159,.393,t)*(1-step(.513,.719,t)):0
    const thump=seal?step(.363,.442,t)*(1-step(.458,.561,t)):0
    const home:V=[1.629,-.737,-.061]
    tool.position.set(home[0]*(1-hand),home[1]*(1-hand)-.127*hand,
      home[2]*(1-hand)+hand*(.616-.411*thump)+.169*Math.sin(hand*Math.PI))
    tool.rotation.set(-.114*hand*(1-thump),.314*Math.sin(Math.PI*hand),.237-.516*hand)
    cast.mesh.position.set(home[0]+.011,home[1]-.013,-.064)
    cast.strength.value=.556*(1-hand)
    const cancel=seal?step(.678,.796,t)*(1-step(.823,.959,t)):0
    canceller.visible=cancel>.001
    canceller.position.set(.139,.279+.273*(1-cancel),.182+1.502*(1-cancel))
    canceller.rotation.z=-.117
    canceller.scale.setScalar(.413+cancel*.587)
  })
}

export function packet(s:Studio){
  const packet=holder(s.flat,'海邮信封')
  const shadow=contact(s.flat,'信封投影',width+.017,height+.011,.021,.051,.46)
  shadow.mesh.position.z=.091
  s.updates.push((b:Beat)=>{
    const flight=b.leave
    const offset=b.write?1-b.unfurl:0
    const direction=b.send?1:-1
    packet.position.set(.081*(1-b.tuck)+direction*flight*.984-.19*offset,
      -.041+.136*(1-b.tuck)+flight*.893+.096*offset,.105+.578*flight+.073*offset)
    packet.rotation.set(-.111*flight,.532*direction*flight,-.051-.118*(1-b.tuck)+direction*flight*.631)
    packet.scale.setScalar(1-flight*.994)
    packet.visible=flight<.994
    shadow.mesh.position.x=packet.position.x+.022
    shadow.mesh.position.y=packet.position.y-.017
    shadow.mesh.rotation.z=packet.rotation.z
    shadow.strength.value=.54*(1-step(.027,.337,flight))
  })
  const flap=folds(s,packet)
  postage(s,flap);wax(s,packet);press(s)
  return packet
}
