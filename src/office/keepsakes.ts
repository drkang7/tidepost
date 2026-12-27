import { Vector3 } from 'three'
import { attach, liveries, O, randomStream, step, TAU, type V } from '../vessel/model'
import { Sprites } from '../vessel/spray'
import type {Room} from './room'
import { Joinery,p } from './joinery'

function found(room:Room,n:number,name:string,m:Joinery) {
  const item=room.seal(name,m,room.root,true,true)
  room.changes.push(f=>{item.visible=f.stock.letters>=n})
}
function coins(room:Room) {
  const m=room.parts()
  for(const [x,z,r] of [[-.756,.526,.048],[-.856,.58,.044],[-.792,.626,.041]]) {
    m.post([x,.011,z],.016,r,p.brass,18)
    m.hoop([x,.019,z],r*.79,.003,p.light,16,5)
    m.box([x,.02,z],[.018,.004,.018],p.dull)
  }
  m.scallop([-.952,.003,.627],-.741,.064)
  m.scallop([-.729,.003,.637],.461,.058,p.bloom)
  found(room,1,'磨坊的铜板与两枚贝壳',m)
}
function bell(room:Room) {
  const m=room.parts()
  m.at([-.784,0,-.094],O,()=>{
    m.post([0,.012,0],.023,.089,p.mahogany,21)
    m.lathe(O,[[.017,.083],[.026,.081],[.035,.087],[.059,.061],[.107,.046],[.117,.031],
      [.129,.016],[.157,.011]],p.brass,21)
    m.hoop([0,.043,0],.074,.004,p.light,17,5)
    m.ring([0,.171,0],.023,.006,p.bronze,13,5)
  })
  found(room,2,'回音礁的掌心潮钟',m)
}
function leaf(m:Joinery,base:V,tip:V,width:number,color:number) {
  const a=new Vector3(...base),b=new Vector3(...tip)
  const side=new Vector3(-(b.y-a.y),b.x-a.x,.046).normalize()
  const p0=new Vector3(),start=m.length
  for(let j=0;j<=6;j++){
    const t=j/6,curve=Math.sin(Math.PI*t)
    p0.lerpVectors(a,b,t)
    const w=width*curve**.734
    for(let i=-1;i<=1;i++){
      m.point(p0.x+side.x*w*i,p0.y+side.y*w*i+curve*.011,
        p0.z+side.z*w*i+curve*.016-(i===0?.017*curve:0),color,(.451+.641*t)*(i>0?.853:1))
    }
    if(j>0)m.join(start+3*(j-1),start+3*j,3,false)
  }
}
function flowers(room:Room) {
  const pot=room.parts(),flowers=room.parts()
  const bowl=room.group('石竹瓶',[-.677,0,-.484])
  pot.lathe(O,[[.002,.073],[.012,.087],[.039,.088],[.082,.108],[.133,.114],[.172,.107],
    [.206,.081],[.227,.047],[.261,.042],[.272,.053],[.288,.052],[.292,.041],[.273,.034]],p.ceramic,27)
  for(const [h,r] of [[.027,.084],[.079,.109],[.188,.099],[.263,.046]])pot.hoop([0,h,0],r,.004,p.blue,22,5)
  for(let i=0;i<11;i++){
    const a=TAU*i/11
    pot.at([.114*Math.sin(a),.127,.114*Math.cos(a)],[0,a,0],()=>{
      pot.disc(O,.013,.008,p.blue,9)
      for(let j=0;j<3;j++)pot.rod(O,[.022*Math.sin(TAU*j/3),.022*Math.cos(TAU*j/3),0],.004,p.blue,5)
    })
  }
  const rng=randomStream(5119)
  for(let i=0;i<8;i++) {
    const a=i*2.399,x=.141*Math.cos(a),z=.099*Math.sin(a),y=.531+.168*rng()
    pot.curve([[0,.231,0],[x*.12,.303,z*.127],[x*.731,.426,z*.81],[x,y,z]],
      [.006,.005,.004,.002],p.stem,12,5)
    for(let j=0;j<3;j++) {
      const v:V=[x*(.23+j*.229),.323+j*.046,z*(.347+.19*j)]
      const theta=a+j*1.371
      const l=.116+rng()*.071
      leaf(pot,v,[v[0]+l*Math.cos(theta),v[1]+.111+rng()*.061,v[2]+.081*Math.sin(theta)],
        .018+rng()*.014,[p.sage,p.olive,p.leaf][(i+j)%3])
    }
    flowers.at([x,y,z],[.773+rng()*.596,a,0],()=>{
      for(let j=0;j<5;j++){
        const theta=TAU*j/5
        flowers.at([.025*Math.cos(theta),.006,.025*Math.sin(theta)],[0,-theta,0],()=>{
          flowers.ball(O,[.026,.011,.019],i%3===1?p.bloom:p.pink,8,5)
          if(flowers.detail)flowers.ball([.004,.004,.007],[.021,.009,.014],p.bloom,8,5)
        })
      }
      flowers.ball([0,.014,0],[.014,.011,.014],p.pollen,8,5)
    })
  }
  room.seal('青花瓶与常青枝',pot,bowl)
  const buds=room.seal('海石竹',flowers,bowl,true,true)
  room.changes.push(f=>{buds.visible=f.stock.letters>=3})
  room.pulses.push(f=>{buds.rotation.z=f.still?0:.012*Math.sin(f.time*1.624)})
}

function vines(room:Room){
  const m=room.parts(),rng=randomStream(1741)
  m.lathe([1.934,1.481,-.879],[[0,.091],[.036,.102],[.166,.128],[.177,.147],[.209,.146]],p.copper,19)
  for(let s=0;s<5;s++){
    const root:V=[1.919+.104*rng(),1.677,-.819]
    const path:V[]=[root]
    const hanging=s<3
    for(let j=0;j<9;j++){
      const v=j*.125
      const x=hanging?2.054+.173*(s-1)+.059*Math.sin(6.783*v+s):
        1.944-.661*v+.127*(s-3)
      const y=hanging?1.673-(.37+.251*s)*v:1.673-.046*v-.102*v*v
      const z=-.641+.043*Math.cos(9.16*v+s)
      const base:V=[x,y,z]
      path.push(base)
      for(const sign of [-1,1]) {
        const l=.049+.076*rng()
        leaf(m,base,[x+sign*l,y-.094+rng()*.067,z+.069*rng()],l*.411,[p.leaf,p.olive,p.sage][(j+s+(sign===1?1:0))%3])
      }
    }
    m.curve(path,.005,p.stem,22,5)
  }
  // A small plant keeps the left wall from turning into bare panelling.
  m.lathe([-1.533,0,-.61],[[.002,.087],[.178,.123],[.218,.143],[.226,.149]],p.blue,17)
  for(let i=0;i<17;i++){
    const theta=TAU*i/17,r=.147+.106*rng()
    const x=-1.533+r*Math.sin(theta),z=-.614+r*.666*Math.cos(theta),y=.356+.266*rng()
    leaf(m,[-1.533,.217,-.61],[x,y,z],.034+rng()*.043,[p.moss,p.leaf,p.sage][i%3])
  }
  room.seal('橱顶长春藤',m)
}
function boatModel(room:Room) {
  const m=room.parts()
  m.at([-.326,.254,-.858],[0,.138,0],()=>{
    m.box([0,.018,0],[.314,.036,.11],p.mahogany,.014)
    for(const x of [-.079,.079])m.post([x,.061,0],.061,.011,p.brass)
    m.ball([0,.084,0],[.19,.048,.063],p.deep,17,8)
    m.ball([0,.101,0],[.204,.046,.068],'paint',19,8)
    m.box([0,.131,0],[.318,.031,.119],p.cream,.019)
    m.box([-.028,.17,0],[.148,.077,.088],p.paper,.012)
    m.box([-.028,.211,0],[.171,.019,.104],'paint',.009)
    m.post([.019,.239,0],.066,.016,p.navy,10)
    for(let i=0;i<3;i++)m.panel([-.079+.051*i,.177,.048],.034,.033,.009,p.sea,.004)
    m.post([-.099,.253,0],.11,.005,p.brass,6)
    m.tri([-.093,.308,0],[-.026,.296,0],[-.093,.274,0],'stamp')
    m.hoop([.087,.151,0],.021,.005,p.brass,10,5)
    m.ring([.092,.16,.057],.018,.006,'stamp',12,5)
    for(const z of [-.04,.04])m.post([.149,.16,z],.066,.004,p.bronze,6)
  })
  const {mesh,tint}=attach(room.root,m,room.light.material,'鹭鸶号的木模')
  mesh.userData.moving=true
  room.changes.push(f=>{
    mesh.visible=f.stock.letters>=4
    tint(liveries[f.stock.livery]??liveries[0])
  })
}
function instrument(room:Room){
  const m=room.parts()
  m.at([-.281,0,-.275],[0,.347,0],()=>{
    m.post([0,.012,0],.023,.096,p.mahogany,19)
    m.post([0,.051,0],.062,.024,p.bronze)
    m.ball([0,.083,0],[.031,.022,.031],p.light,11,7)
    m.ring([0,.193,0],.116,.009,p.brass,23)
    m.at([0,.193,0],[.596,.498,.133],()=>m.ring(O,.107,.008,p.light))
    m.at([0,.193,0],[-.612,-.689,.25],()=>m.ring(O,.101,.007,p.brass))
    m.rod([-.049,.092,.006],[.061,.314,.004],.005,p.light,7)
    m.ball([.061,.314,.004],[.012,.013,.012],p.keeper,9,7)
    m.ball([0,.193,0],[.048,.048,.048],p.blue,14,9)
    m.hoop([0,.193,0],.048,.004,p.light,13,5)
  })
  found(room,5,'当年借走的星盘',m)
}
function key(room:Room) {
  const m=room.parts()
  m.at([-.118,.013,.714],[0,-.126,0],()=>{
    m.hoop([0,0,0],.035,.008,p.light,17,6)
    m.horizontal([.099,0,0],.139,.008,p.brass,7)
    for(const x of [.13,.158])m.rod([x,0,0],[x,0,.025],.007,p.light,5)
    m.hoop([-.048,.001,0],.017,.004,p.bronze,13,5)
    m.curve([[-.065,0,0],[-.092,0,-.012],[-.131,0,.014],[-.186,0,.011]],.005,p.vermilion,13,6)
  })
  found(room,6,'破晓门寄来的钥匙',m)
}
function broth(room:Room) {
  const bowl=room.parts(),cx=.525,cz=-.066
  bowl.at([cx,0,cz],O,()=>{
    bowl.lathe(O,[[.003,.042],[.014,.047],[.028,.068],[.061,.106],[.111,.134],
      [.143,.139],[.149,.132],[.13,.123],[.09,.098],[.037,.054]],p.ceramic,32)
    bowl.hoop([0,.141,0],.137,.006,p.blue,28,5)
    bowl.hoop([0,.114,0],.135,.004,p.blue,28,5)
    bowl.post([0,.12,0],.009,.124,0xd6943c,25)
    const rng=randomStream(811)
    for(let i=0;i<11;i++){
      const a=i*2.399,r=.038+.049*rng()
      bowl.at([Math.cos(a)*r,.124,Math.sin(a)*r],[.14,a,.073],()=>{
        if(i%4===0)bowl.ball(O,[.031,.019,.029],p.ivory,10,7)
        else if(i%2===0)bowl.hoop(O,.011,.004,p.sage,10,5)
        else bowl.box(O,[.012,.006,.028],p.stem,.003)
      })
    }
    for(const d of [-.011,.011])bowl.rod([-.161,.159,-.084+d],[.173,.169,.015+d],.0056,p.mahogany,7,.008)
    for(let i=0;i<13;i++){
      const a=i*TAU/13
      bowl.at([.126*Math.sin(a),.091,.126*Math.cos(a)],[0,a,0],()=>{
        bowl.disc(O,.009,.003,p.blue,7)
      })
    }
  })
  found(room,7,'外婆留的热汤',bowl)
  const steam=new Sprites(room.root,24,'汤碗里升起的热气')
  room.pulses.push(f=>{
    steam.clear()
    if(f.stock.letters>=7)for(let i=0;i<18;i++){
      const t=f.still?2.41:f.time
      const f0=(i/18+t*.462)%1
      const u=cx+.028*Math.sin(i*8.17)+.042*Math.sin(f0*TAU+t*.836)
      const radius=.036+f0*.047
      steam.dot(u,.137+.337*f0,cz+.027*Math.cos(i*1.68),radius,radius*1.574,.141,0xfff6d8,
        step(0,.215,f0)*(1-step(.411,.984,f0))*.139,1)
    }
    steam.flush()
  })
}
export function keepsakes(room:Room){
  coins(room);bell(room);flowers(room);boatModel(room);instrument(room);key(room);broth(room)
  vines(room)
}
