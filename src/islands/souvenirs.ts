import {type Brush,type V,pigment as P,TAU,cos,sin,sh} from './atelier'
import {Ground} from './coating'

/** The child's boat appears twice, on the shipwright's scrap of wood and the
 * little waterproof pouch. The sail and hull are deliberately asymmetric. */
function boat(b:Brush,x:number,y:number,z:number,s:number){
  const at=(u:number,v:number,d=0):V=>[x+u*s,y+v*s,z+d*s]
  b.quad(at(-.99,-.17),at(1,-.14),at(.617,-.553),at(-.718,-.568),0xc34330)
  b.tri(at(-.794,-.107),at(-.144,.889),at(-.043,-.084),0xffefc4)
  b.tri(at(.104,-.112),at(.035,.637),at(.819,-.077),0x39799a)
  b.tri(at(-.014,.792),at(.432,.651),at(.021,.492),P.red)
  b.tube(at(-.017,-.189,.044),at(-.061,.936,.044),.041*s,P.timber,4)
  b.rope([at(-1.07,-.71),at(-.633,-.636),at(.146,-.744),at(.93,-.652)],.049*s,0x42799e,4)
}

function cockle(b:Brush,p:V,r:number,yaw:number){
  b.at(p,[.018,.193,yaw],()=>{
    b.surface(Ground.Seashell,()=>{
      const tip:V=[0,-r*.462,0]
      const point=(t:number,y:number):V=>[r*sin(t)*y,r*(-.413+cos(t)*y),r*(.037+.169*y)]
      for(let j=0;j<7;j++){
        const t=(j-3)*.263
        const a=point(t-.143,.943),c=point(t+.144,.943)
        const m=point(t,1.02)
        m[2]+=.111*r
        b.tri(tip,a,m,0xffd4b0,.682,1.029,1.016)
        b.tri(tip,m,c,0xffe6b9,.741,1.041,.861)
        b.tri(tip,c,a,0xd38061)
      }
      b.oval([0,-.377*r,.027*r],[r*.155,r*.163,r*.139],0xffb285,7,3)
    })
  })
}

export function oldPouch(b:Brush){
  // Oilcloth folded around a letter. The edge binding has been repaired by a
  // young hand, with a few doubled stitches at the two corners.
  const ink=0x19454f,cloth=0x367b77,hem=0x214e5a,thread=0xf0d7a2
  const corners:V[]=[[-.376,-.184,0],[-.354,-.224,0],[.35,-.222,0],[.386,-.181,0],[.37,.198,0],[.343,.226,0],[-.351,.227,0],[-.388,.19,0]]
  const face=corners.map(([x,y])=>[x,y,.049] as V)
  const back=corners.map(([x,y])=>[x,y,-.059] as V)
  b.surface(Ground.Canvas,()=>{
    b.stitch(back,face,hem,.61,.984)
    b.lid(face,[.006,.001,.061],cloth,.721,1.092)
    b.lid(back,[0,0,-.069],ink)
    b.rope(face.concat([face[0]]),.012,hem,5)
    b.quad([-.38,.189,.062],[.369,.191,.062],[.339,.069,.088],[-.354,.054,.088],0x4e938e)
    b.tri([-.349,.056,.084],[.337,.069,.084],[-.014,-.066,.097],0x4e8e86)
    b.rope([[-.374,.063,.086],[-.016,-.063,.098],[.352,.078,.085]],.008,ink,5)
    b.block([-.018,.186,.072],[.728,.039,.02],0xc9563f)
    for(let j=0;j<15;j++){
      const x=-.341+.0461*j
      b.tube([x,-.193+.006*sin(j*2),.067],[x+.027,-.188+.007*cos(j*2.39),.066],.0046,thread,4)
      b.tube([x,.129+.004*cos(j*2.387),.08],[x+.023,.127+.006*sin(j*1.663),.085],.0038,thread,4)
    }
    for(const sign of [-1,1]){
      for(let j=0;j<7;j++){
        const y=-.173+j*.046
        const x=sign*(.346+.006*cos(7*j))
        const z=j>4?.086:.066
        b.tube([x,y,z],[x+.013*sin(1+j*2.39),y+.027,z],.0046,thread,4)
      }
    }
    b.at([-.23,-.092,.077],[0,0,-.084],()=>{
      b.block([0,0,0],[.166,.129,.013],P.ivory)
      boat(b,-.002,-.009,.009,.063)
    })
  })
  b.tube([-.013,-.005,.078],[-.013,-.005,.099],.083,P.brass,13,.081,true)
  b.arc([-.013,-.005,.097],.08,.009,P.lightGold,'z',14)
  cockle(b,[-.012,-.013,.113],.094,-.072)
  cockle(b,[.197,-.112,.082],.067,-.213)
  cockle(b,[.271,-.103,.079],.046,.385)
  // The old envelope peeks over the flap.
  b.at([.073,.226,-.014],[.016,-.026,.057],()=>{
    b.block([0,0,0],[.532,.113,.027],P.pearl)
    b.tube([-.257,.039,.018],[.239,.039,.018],.006,0xcc6456,4)
    for(let i=0;i<6;i++){
      const u=.083*i-.239
      b.block([u,.04,.021],[.024,.011,.006],0x357884)
    }
  })
}

export function copperCoin(b:Brush){
  b.at([-.122,-.054,.129],[.086,-.323,.107],()=>{
    b.tube([0,0,0],[0,0,.014],.046,0xc27f37,12,.046,true)
    b.arc([0,0,.016],.042,.0047,P.lightGold,'z',12)
    b.block([0,0,.016],[.024,.022,.004],P.timber)
  })
}

export function seedPacket(b:Brush){
  b.rope([[.015,.153,0],[.074,.145,.024],[.13,.033,.059]],.006,0xa9613b,4)
  b.at([.139,-.021,.061],[-.068,.191,-.131],()=>{
    b.block([0,0,0],[.168,.162,.038],0xffeabb)
    b.tri([-.086,.081,.022],[.086,.081,.022],[0,.018,.024],0xd1b589)
    b.rope([[-.082,.075,.025],[0,.021,.028],[.083,.073,.025]],.004,P.brass,4)
    b.tube([.004,.058,.018],[.004,.058,.027],.021,P.gold,8,.022,true)
    for(let j=0;j<5;j++){
      const t=TAU*j/5
      b.oval([.026*sin(t),-.024+.026*cos(t),.025],[.017,.018,.011],0xe66778,6,3)
    }
    b.oval([0,-.023,.035],[.017,.016,.007],0xffc457,6,3)
    b.tube([-.069,-.066,.024],[.071,-.066,.024],.006,0x95ad76,4)
  })
}

export function woodTag(b:Brush){
  b.rope([[.018,.022,.082],[.064,-.015,.122],[.082,-.108,.165]],.007,P.rope,5)
  b.at([.108,-.142,.138],[-.052,.068,.153],()=>{
    b.surface(Ground.Wood,()=>{
      b.block([0,0,0],[.23,.166,.037],0xc78a52)
      b.block([0,-.009,.019],[.218,.137,.009],0xe4b16d)
      b.block([0,-.077,.022],[.202,.011,.009],0x8e5741)
    })
    b.oval([-.068,.055,.027],[.015,.015,.009],P.timber,6,3)
    boat(b,.016,-.012,.026,.084)
  })
}

export function rivets(b:Brush){
  for(const x of [-1,1]){
    b.tube([x*.147,.095,.13],[x*.147,.095,.138],.013,P.lightGold,6,.011,true)
    for(let i=0;i<3;i++){
      b.oval([x*(.059+.031*i),.049+.037*sin(i*3.132+x),.115],[.016,.013,.008],sh(0xb36a43,.887+.042*i),5,3)
    }
  }
  b.block([0,.115,.132],[.018,.021,.009],P.timber)
}

export function brassKey(b:Brush){
  b.rope([[.129,.26,.068],[.19,.206,.061],[.217,.133,.053]],.007,P.red,5)
  b.at([.216,.109,.063],[.13,.146,.296],()=>{
    b.surface(Ground.Brass,()=>{
      b.arc([0,0,0],.039,.011,P.lightGold,'z',12)
      b.arc([0,0,.001],.029,.006,P.brass,'z',12)
      b.tube([0,-.043,0],[0,-.223,0],.012,P.gold,7,.012,true)
      for(let j=0;j<2;j++)b.cyl([0,-.067-.019*j,0],.017,.016,P.lightGold,8)
      b.block([.018,-.197,0],[.052,.058,.021],P.lightGold)
      b.block([.046,-.202,0],[.017,.014,.026],P.brass)
      b.block([.045,-.177,0],[.014,.014,.023],P.gold)
    })
  })
}
