import type { Room } from './room'
import { Joinery,p } from './joinery'
import { O, step, TAU, type V } from '../vessel/model'
import { Sprites } from '../vessel/spray'
import { beachcombing } from './beachcombing'

function camera(room:Room){
  const item=room.item('photos','海边照相机',[-1.047,0,.266],[.59,.411,.464],[.013,.2,.05],[.163,.203,.154],.244)
  const m=room.parts()
  m.panel([0,.159,0],.488,.31,.263,p.leather,.037,.021)
  m.box([0,.298,0],[.497,.068,.269],p.tin,.039,.011)
  m.box([0,.027,0],[.496,.041,.265],p.bronze,.034,.009)
  m.panel([0,.151,.136],.465,.201,.017,p.navy,.009)
  m.panel([.017,.337,.024],.174,.076,.179,p.tin,.015)
  m.panel([.017,.354,.118],.113,.061,.019,p.ink,.009)
  m.panel([.017,.355,.13],.083,.036,.006,p.glass,.004)
  for(const s of [-1,1]) {
    m.post([s*.172,.343,0],.044,.049,p.bronze,16)
    m.post([s*.172,.363,0],.018,.046,p.tin,16)
    m.ring([s*.241,.21,.081],.025,.007,p.brass,13,6)
  }
  m.post([.172,.383,.008],.022,.021,p.vermilion,11)
  m.disc([.163,.203,.152],.026,.016,p.vermilion,13)
  m.tack([.163,.203,.164],.011,p.light)
  for(const [z,r,d,c] of [[.166,.137,.072,p.tin],[.209,.128,.021,p.navy],[.231,.126,.028,p.bronze],
    [.262,.117,.046,p.ink],[.29,.114,.016,p.tin],[.298,.094,.013,p.navy],[.31,.079,.014,p.deep]]) {
    m.disc([0,.162,z],r,d,c,29)
  }
  m.ring([0,.162,.294],.097,.0036,p.bronze,31,5)
  m.ring([0,.162,.309],.081,.004,p.dull,27,5)
  m.ball([0,.162,.31],[.074,.074,.024],p.optic,26,18)
  for(let i=0;i<22;i++) {
    const a=i*TAU/22
    m.rod([.125*Math.cos(a),.162+.125*Math.sin(a),.215],[.125*Math.cos(a),.162+.125*Math.sin(a),.246],.003,p.light,4)
  }
  m.curve([[-.244,.202,.066],[-.307,.132,.08],[-.326,.017,.183],[-.325,.004,.244],
    [-.266,.002,.297],[-.131,.002,.324],[.062,.003,.327],[.181,.005,.303],
    [.246,.017,.219],[.281,.087,.127],[.245,.217,.075]],.011,p.strap,39)
  m.at([-.261,.006,.297],[0,-.334,0],()=>{
    m.box(O,[.061,.015,.032],p.bronze,.007)
    m.box([-.003,.009,0],[.029,.006,.021],p.strap,.004)
    m.post([.02,.013,0],.008,.005,p.light,7)
  })
  room.seal('胶片相机 · 取景器与镜头',m,item.root)
  for(let i=0;i<3;i++) {
    const photo=room.group('显影的照片',[-.796+.085*i,.012+.008*i,.338-i*.135])
    photo.rotation.y=-.37+.396*i
    const paper=room.parts()
    paper.box(O,[.217,.008,.233],p.ivory,.008)
    room.seal('白边相纸',paper,photo,false)
    room.type.addTo(photo,'snapshot'+i,[0,.0047,0],.207,.225,[-Math.PI/2,0,0])
    room.changes.push(f=>{photo.visible=i===0||f.stock.photos>=2*i})
  }
  const flash=new Sprites(item.root,2,'镁光灯')
  room.pulses.push(f=>{
    const s=item.seconds
    const a=f.still?0:step(0,.071,s)*(1-step(.086,.449,s))
    flash.clear()
    flash.dot(0,.163,.361,.362,.362,.127,0xfffadc,a*.518,1)
    flash.dot(0,.163,.363,.18,.18,.091,0xfff5bb,a,2)
    flash.flush()
    item.root.rotation.y=.244-.178*item.hover
    item.root.position.y=.014+.008*item.hover-.006*a
  })
}

function book(m:Joinery,cover:Joinery,y:number,w:number,h:number,d:number,c:number) {
  m.box([0,y+h*.5,0],[w-.021,h-.014,d-.024],p.parchment,.009)
  for(let i=0;i<3;i++)m.box([0,y+h*(.277+i*.211),0],[w-.018,.0014,d-.021],p.faded,.008)
  for(const a of [0,1]) {
    const v=y+a*h
    const part=a===1?cover:m
    part.box([0,v,0],[w,.023,d],c,.018,.006)
    for(const sx of [-1,1])for(const sz of [-1,1]){
      const x=sx*(w*.5-.032),z=sz*(d*.5-.032)
      part.box([x,v,z],[.067,.026,.062],p.brass,.011)
      if(part.detail&&a===1)part.post([x,v+.015,z],.004,.007,p.fine,6)
    }
  }
  const spine=-.5*w+.012
  m.box([spine+.001,y+h*.5,0],[.029,h,d-.012],c,.009)
  const arch=(angle:number,z:number):V=>[spine-.029*Math.sin(angle),y+h*(.5-.5*Math.cos(angle)),z]
  const centers=[-1,1].map(side=>m.point(spine,y+h*.5,side*(d*.5-.013),c,.793))
  const steps=m.count(12,8),start=m.length
  for(let i=0;i<=steps;i++){
    const a=Math.PI*i/steps
    for(const side of [-1,1])m.point(...arch(a,side*(d*.5-.013)),c,.817+i/steps*.171)
    if(i>0)m.join(start+2*(i-1),start+2*i,2,false)
    if(i>0)for(const side of [0,1]){
      const j=start+2*(i-1)+side
      if(side)m.face(j,j+2,centers[side])
      else m.face(j+2,j,centers[side])
    }
  }
  for(const z of [-d*.34,-d*.275,d*.275,d*.34]) {
    const rib:V[]=[]
    for(let i=0;i<=steps;i++)rib.push(arch(Math.PI*i/steps,z))
    m.pipe(rib,.0048,p.brass,6)
  }
}

function ledger(room:Room) {
  const item=room.item('letters','海上邮册',[-.398,.033,.308],[.614,.183,.696],[0,.077,0],[.219,.139,-.227],.113)
  const m=room.parts(),cover=room.parts()
  const hinge=room.group('邮册装订处',[-.271,.121,0],item.root)
  const binding=room.group('烫金封面',[.271,-.121,0],hinge)
  book(m,cover,0,.562,.121,.663,p.jade)
  m.plate([.06,.111,.299],[.114,.111,.299],[.114,.109,.341],[.06,.109,.341],p.vermilion)
  m.plate([.06,.109,.341],[.114,.109,.341],[.114,.094,.351],[.06,.094,.351],p.vermilion)
  m.plate([.06,.094,.351],[.114,.094,.351],[.118,.057,.354],[.064,.057,.354],p.vermilion)
  m.tri([.064,.057,.354],[.091,.057,.354],[.063,.033,.354],p.vermilion)
  m.tri([.091,.057,.354],[.118,.057,.354],[.117,.033,.354],p.vermilion)
  cover.box([.263,.118,.008],[.043,.041,.118],p.strap,.012)
  cover.post([.261,.146,.004],.012,.018,p.brass,10)
  m.box([.012,.113,0],[.466,.004,.591],p.paper,.007)
  for(let j=0;j<7;j++){
    const z=-.231+j*.077
    m.hoop([-.154,.116,z],.021,.0016,p.faded,13,4)
    m.rod([-.094,.116,z],[.184,.116,z],.0015,p.faded,4)
  }
  room.seal('邮册 · 内页与红缎书签',m,item.root)
  room.seal('邮册 · 铜包角和搭扣',cover,binding,true,true)
  room.type.addTo(binding,'ledger',[.001,.134,0],.474,.59,[-Math.PI/2,0,0])
  for(let i=0;i<7;i++) {
    const tab=room.parts()
    const x=.276,z=-.228+.076*i
    tab.box([x,.113-i*.01,z],[.061,.005,.056],i%2===0?p.vermilion:p.ceramic,.003)
    tab.rod([-.166,.117,z],[-.155,.117,z+.009],.0028,p.vermilion,5)
    tab.rod([-.155,.117,z+.009],[-.138,.117,z-.016],.0028,p.vermilion,5)
    const strip=room.seal('第'+(i+1)+'张书签',tab,item.root,false)
    room.changes.push(f=>{strip.visible=i<f.stock.letters})
  }
  room.pulses.push(f=>{
    const open=f.still||f.mailSlot>=0?0:step(0,.351,item.seconds)*(1-step(.411,.939,item.seconds))
    const angle=.041*item.hover+.891*open
    hinge.rotation.z=angle
    item.anchor.set(-.271+.49*Math.cos(angle),.139+.49*Math.sin(angle),-.227)
    item.bounds.max.y=.173+.563*Math.sin(angle)
    item.root.position.y=.029+.021*item.hover+.017*open
    item.root.rotation.x=.039+.059*item.hover+.042*open
    item.root.rotation.y=.113-.031*item.hover
  })
}
function postcard(room:Room) {
  const item=room.item('future','明信片', [.291,.022,.445],[.689,.171,.518],[0,.029,0],[.181,.088,-.073],-.141)
  const m=room.parts()
  m.box([0,.008,0],[.682,.029,.492],p.claret,.024,.008)
  m.stitched([0,.024,0],.653,.458,0,p.thread)
  for(let i=0;i<4;i++) {
    m.at([-.034+.003*i,.027+.0047*i,.013],[0,(i-2)*.044,0],()=>{
      m.box(O,[.523,.0045,.335],i%2?p.ivory:p.parchment,.003)
    })
  }
  m.box([-.025,.049,.012],[.533,.008,.331],p.ivory,.004)
  room.type.addTo(item.root,'card',[-.025,.054,.012],.519,.314,[-Math.PI/2,0,0])
  m.at([.265,.057,.021],[0,.084,0],()=>{
    m.rod([0,0,-.202],[0,0,.119],.016,p.navy,11,.019)
    m.rod([0,0,-.139],[0,0,-.126],.018,p.brass,11)
    m.rod([0,0,.109],[0,0,.139],.018,p.brass,11,.013)
    m.rod([0,0,.139],[0,0,.208],.013,p.fine,9,.001)
    m.rod([0,.016,-.19],[0,.019,-.1],.0034,p.fine,6)
  })
  room.seal('给未来的自己 · 写字垫和蘸水笔',m,item.root)
  const stamp=room.parts()
  stamp.lathe(O,[[0,.079],[.017,.082],[.031,.074],[.04,.061],[.051,.061]],p.bronze,21)
  stamp.lathe([0,.039,0],[[0,.048],[.026,.05],[.041,.036],[.092,.031],[.144,.057],[.189,.061],[.206,.045],[.217,.022]],p.claret,19)
  stamp.hoop([0,.078,0],.042,.007,p.brass,16)
  stamp.post([0,.25,0],.014,.024,p.light,13)
  const press=room.seal('火漆印章',stamp,room.root,true,true)
  press.position.set(-.036,.004,-.021)
  const pot=room.parts()
  pot.lathe([.163,.002,.005],[[0,.041],[.019,.071],[.08,.057],[.101,.037],[.122,.035]],p.deep,17)
  pot.post([.163,.128,.005],.024,.043,p.brass,14)
  room.seal('蓝黑墨水',pot)
  room.pulses.push(f=>{
    const tap=f.still?0:step(.021,.362,item.seconds)*(1-step(.438,.894,item.seconds))
    const arc=Math.sin(Math.PI*tap)
    press.position.set(-.036+.488*tap,.004+(.079+.024*item.hover)*tap+.277*arc,-.021+.394*tap)
    press.rotation.set(-.128*arc,-.364*tap,.184*arc)
    item.root.position.y=.012+.022*item.hover+.007*tap
    item.root.rotation.x=.027+.086*item.hover
    item.root.rotation.y=-.141+.033*item.hover
  })
}

function beachBox(room:Room) {
  const item=room.item('collection','拾珍匣',[.156,0,-.419],[.793,.449,.526],[0,.223,-.027],[.178,.308,-.072],-.087)
  const chest=room.parts()
  chest.box([0,.037,0],[.713,.067,.38],p.grain,.032)
  chest.box([0,.069,0],[.666,.031,.342],p.apron,.018)
  for(const s of [-1,1]) {
    chest.box([s*.339,.113,0],[.039,.157,.374],p.pillar,.008)
    chest.box([0,.113,s*.173],[.704,.157,.031],p.elm,.011)
    chest.box([s*.248,.116,.191],[.04,.177,.012],p.bronze)
    chest.tack([s*.248,.156,.201])
    chest.tack([s*.248,.056,.201])
  }
  chest.box([0,.128,.194],[.103,.116,.024],p.brass,.009)
  chest.disc([0,.136,.211],.017,.011,p.ink,9)
  chest.box([0,.114,.211],[.014,.033,.015],p.ink)
  room.seal('小木匣 · 铜锁',chest,item.root)
  const lid=room.group('匣盖',[0,.178,-.179],item.root)
  const inside=room.parts()
  inside.panel([0,.161,0],.719,.341,.052,p.mahogany,.028)
  inside.panel([0,.158,.028],.622,.25,.012,p.apron,.016)
  inside.inset([0,.159,.041],.65,.278,.018,.021,p.brass)
  inside.panel([0,.339,.016],.107,.026,.068,p.bronze,.009)
  for(const s of [-1,1])inside.horizontal([s*.223,.004,.02],.123,.017,p.brass,11)
  room.seal('铺绒的匣盖',inside,lid)
  const compass=room.parts()
  compass.disc([-.169,.162,.073],.113,.053,p.bronze,24)
  compass.disc([-.169,.162,.101],.094,.016,p.ivory,22)
  compass.ring([-.169,.162,.107],.1,.011,p.light,22)
  for(let i=0;i<8;i++){
    compass.at([-.169,.162,.111],[0,0,TAU*i/8],()=>{
      compass.tri([-.012,0,0],[0,i%2?.05:.083,0],[.012,0,0],i===0?p.vermilion:p.moss)
    })
  }
  compass.disc([-.169,.162,.118],.009,.011,p.brass)
  room.seal('铜罗盘',compass,lid)
  for(let i=0;i<3;i++){
    const keepsake=room.parts()
    const x=.011+i*.097
    keepsake.disc([x,.165,.065],.043,.012,i%2?p.copper:p.brass,15)
    keepsake.ring([x,.165,.073],.033,.004,p.light,14,5)
    keepsake.tack([x,.165,.081],.011,p.keeper)
    const obj=room.seal('海上徽章',keepsake,lid)
    room.changes.push(f=>{obj.visible=f.stock.relics>=1+i*5})
  }
  beachcombing(room,item.root)
  room.pulses.push(f=>{
    lid.rotation.x=-.45+.236*item.hover+(f.still?0:.134*Math.exp(-item.seconds*4.47)*Math.sin(item.seconds*17.73))
    item.root.position.y=.006*item.hover
  })
}

export function desk(room:Room){
  camera(room);ledger(room);postcard(room);beachBox(room)
}
