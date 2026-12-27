import type { Group } from 'three'
import { randomStream, O, type Paint } from '../vessel/model'
import { p } from './joinery'
import type { Room } from './room'

/** Each find has its own miniature in the box. The index list is compacted
 * when a save changes, so all fifteen objects still cost just one draw. */
export function beachcombing(room:Room,parent:Group){
  const lining=room.parts(),rng=randomStream(773)
  lining.box([0,.126,0],[.647,.032,.309],p.velvet,.028)
  for(let i=0;i<23;i++) {
    const x= -.273+.119*(i%5)+.049*rng(),z=-.128+.062*Math.floor(i/5)
    const r=.021+.023*rng()
    lining.at([x,.145,z],[rng()*.267,rng()*3.14,rng()*.416-.208],()=>{
      lining.ball(O,[r*1.47,r*.683,r],[p.mint,p.glass,p.biscuit,p.cream,p.sage][i%5],9,6)
    })
  }
  room.seal('海磨圆的碎玻璃',lining,parent)
  const m=room.parts(),spans=[0]
  const item=(x:number,y:number,z:number,tilt:number,yaw:number,roll:number,fn:()=>void)=>{
    m.at([x,y,z],[tilt,yaw,roll],fn);spans.push(m.indices.length)
  }
  function bottle(c:Paint,size:number,cap:Paint) {
    const r=.245*size
    m.lathe(O,[[0,r*.816],[size*.063,r],[size*.587,r],[size*.683,r*.918],[size*.78,r*.487],
      [size*.868,r*.457],[size*.91,r*.563]],c,15)
    m.post([0,.936*size,0],.118*size,r*.577,cap,11)
    m.hoop([0,.883*size,0],r*.532,.014*size,p.thread,14,5)
    m.post([0,.341*size,0],.298*size,r*1.039,p.parchment,15)
    m.disc([0,size*.341,r],r*.354,r*.094,p.vermilion,13)
    m.ball([-.526*r,size*.593,.826*r],[.061*r,size*.084,.081*r],p.cream,8,5)
  }
  function ticket(c:Paint) {
    m.box(O,[.107,.004,.069],p.cream,.005)
    m.box([-.031,.003,0],[.022,.002,.051],c)
    for(let i=0;i<4;i++)m.box([.016,.003,.016-i*.011],[.043,.002,.003],i===1?p.brass:c)
  }
  item(.163,.193,.082,-.11,.046,-.978,()=>bottle(p.glass,.229,p.copper))
  item(-.248,.191,-.073,-.163,.651,.352,()=>{
    m.ball(O,[.049,.056,.049],p.blue,14,8)
    m.hoop(O,.048,.007,p.cream,15,5)
    m.post([0,.054,0],.029,.018,p.brass,9)
    m.ring([0,.074,0],.016,.005,p.bronze,10,4)
  })
  item(-.225,.212,.097,.671,-.184,.121,()=>{
    m.box(O,[.129,.007,.076],p.ivory,.006)
    m.pipe([[-.061,.005,-.036],[0,.005,.016],[.061,.005,-.036]],.002,p.faded,4)
    m.post([0,.007,.008],.004,.01,p.vermilion,10)
  })
  item(.052,.181,-.029,.378,.678,.239,()=>ticket(p.blue))
  item(.137,.168,-.055,.241,-.36,.06,()=>{
    m.rod([-.039,0,.061],[.024,0,-.039],.006,p.strut,6)
    m.box([.016,.008,-.012],[.119,.012,.048],p.pine,.005)
    m.rod([-.011,.015,-.012],[.046,.015,-.012],.003,p.navy,5)
    m.tri([-.026,.015,-.011],[-.007,.015,.001],[-.007,.015,-.024],p.navy)
  })
  item(-.131,.191,.029,.916,.363,.37,()=>{
    for(let i=0;i<5;i++)m.at(O,[0,i*Math.PI*.4,0],()=>m.ball([0,0,.024],[.019,.009,.032],p.bloom,9,6))
    m.ball([0,.007,0],[.016,.013,.016],p.pollen,9,6)
  })
  item(-.072,.201,-.046,.129,-.172,.358,()=>{
    m.horizontal(O,.149,.026,p.ivory,14)
    m.horizontal([-.017,0,0],.008,.028,p.vermilion,11)
    m.horizontal([.076,0,0],.004,.016,p.faded,11)
  })
  item(-.183,.197,-.093,.127,.374,.121,()=>{
    m.ball(O,[.043,.025,.027],p.blue,12,7)
    for(const s of [-1,1])m.at([.041,0,s*.009],[0,-s*.448,0],()=>m.ball(O,[.026,.009,.015],p.mint,8,5))
  })
  item(.043,.203,.092,.753,-.191,-.326,()=>m.scallop(O,-.168,.099,p.bloom))
  item(-.106,.204,.109,-.044,.183,.207,()=>{
    m.horizontal(O,.213,.008,p.vermilion,6)
    m.horizontal([.117,0,0],.021,.009,p.biscuit,6,.001)
    m.horizontal([-.091,0,0],.009,.0084,p.brass,6)
  })
  item(.058,.197,-.089,-.196,.538,-.132,()=>{
    m.ball(O,[.051,.064,.046],0x4b5466,8,5)
    for(let i=0;i<4;i++)m.ball([-.026+.013*i,.026*Math.cos(i),.042],[.005,.006,.004],p.tin,6,4)
  })
  item(.133,.191,.027,.769,-.29,.451,()=>ticket(p.vermilion))
  item(.237,.173,-.083,.31,-.157,-.301,()=>bottle(p.blue,.127,p.cedar))
  item(-.269,.19,.019,.531,.186,.297,()=>{
    m.box(O,[.081,.005,.102],p.ivory)
    m.box([0,.004,-.006],[.069,.003,.074],p.mint)
    for(let i=0;i<5;i++)m.box([.011,.006,.017-i*.01],[.016,.001,.01],i%2?p.cream:p.vermilion)
  })
  item(-.072,.211,.072,.583,-.494,.134,()=>m.scallop(O,-.496,.082,p.faded))
  const part=room.seal('拾珍匣中的十五份回忆',m,parent,true,true)
  const geo=part.geometry,index=geo.getIndex()!,all=index.array.slice()
  room.changes.push(f=>{
    let end=0
    for(let i=0;i<spans.length-1;i++)if(f.stock.relicMask&(1<<i)) {
      const portion=all.subarray(spans[i],spans[i+1])
      index.array.set(portion,end)
      end+=portion.length
    }
    geo.setDrawRange(0,end)
    part.visible=end>0
    index.needsUpdate=true
  })
}
