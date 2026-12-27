import * as THREE from 'three'
import type { IslandId, Quality } from '../contracts'
import { type V, type C, type Brush, IslandArt, TAU, PI, add, mix, mul, up, polar, sin, cos, sh, pigment as P } from './atelier'
import { shelf, crag, tree, shrub, meadow } from './land'
import { gable, windowBay } from './buildings'
import { chest, barrel, lantern, coil } from './quay'

export interface Islet {
  readonly root: THREE.Group
  readonly lamp: THREE.Vector3
  update(time:number,dt:number,night:number,lit:number,wind:number):void
  setDistance(distance:number,quality:Quality,fov?:number):void
  dispose():void
}

const materials:{rock:C,grass:C,id:IslandId}[]=[
  {rock:0x83776d,grass:0xccac74,id:'mill'}, {rock:0x737f7b,grass:0x929e59,id:'home'},
  {rock:0x546975,grass:0x779a86,id:'whale'}, {rock:0x8a8e89,grass:0x77a376,id:'bell'},
  {rock:0x746d68,grass:0x7e954d,id:'dawn'}, {rock:0x917f6b,grass:0x93a450,id:'garden'},
]

function foundation(a:IslandArt,kind:number,h:number,depth=7.091){
  const {dice:d}=a
  const {rock,grass}=materials[kind]
  if(kind!==3)shelf(a,[0,h,-.123],7.471,depth,{stone:rock,grass,segments:17,rough:.108})
  for(let i=0;i<15;i++){
    const t=TAU*(i+d.range(-.36,.36))/15
    if(kind===3&&Math.abs(sin(t))<.418)continue
    const length=d.range(6.691,8.23)
    const w=d.range(1.243,2.813)
    const y=cos(t)>.473?d.range(.737,h*.896+.24):d.range(h*.742,h*1.221+.571)
    crag(a,polar(t,length,-.171),[w,y,w*d.range(.78,1.269)],sh(rock,d.range(.816,1.143)),d.yes(.381)?grass:undefined,true,6)
    if(a.q&&d.yes(.662)){
      crag(a,polar(t+.064,8.966,-.136),[.812,d.range(.556,1.026),.913],sh(rock,1.081),undefined,true,5)
    }
  }
}

/** A faceted five-armed sea star. */
function seastar(g:Brush,p:V,s:number,yaw:number,c:C){
  g.at(p,[0,yaw,.21],()=>{
    const e:V[]=Array.from({length:10},(_,j)=>{
      const t=j*PI/5
      const r=j%2?s*.392:s
      return [r*sin(t),r*cos(t),j%2?0:.061*s]
    })
    g.lid(e,[0,0,.303*s],c,.914,1.162)
    g.lid(e,[0,0,-.172*s],sh(c,.83))
    for(let j=0;j<5;j++){
      const pt=e[j*2]
      for(const t of [.339,.598]){
        const k=mix([0,0,.303*s],pt,t)
        g.oval(k,[.049*s,.057*s,.046*s],0xffd28c,5,3)
      }
    }
  })
}

function tidepool(a:IslandArt){
  const {g}=a
  foundation(a,0,1.461,6.874)
  const p:V=[-.51,1.536,1.191]
  const n=19
  const lip:V[]=[],inside:V[]=[],waterline:V[]=[],feet:V[]=[]
  for(let i=0;i<n;i++){
    const t=TAU*i/n,s=1+.068*sin(t*7.554)+.052*cos(t*5.817),e=.172+.199*(1-cos(t))
    const k:V=[4.438*sin(t)*s,0,3.084*cos(t)*s]
    waterline.push(add(p,k))
    inside.push(add(p,up(k,e)))
    lip.push(add(p,up(mul(k,1.178),e+.108)))
    feet.push(add(p,up(mul(k,1.343),-.788)))
  }
  g.stitch(feet,lip,0xb19074,.48,.94)
  g.stitch(lip,inside,0xe0bd8a,.914,1.021)
  g.stitch(inside,waterline,0x618c7e,.71,.92)
  g.paint('rune',()=>g.lid(waterline,p,0x52d8d6,.729,1.081))
  const rings=a.motion('a scoop of sea',up(p,.036),b=>{
    b.paint('rune',()=>{
      b.arc([.124,0,0],1.687,.033,0x9ffff3,'y',19)
      b.arc([.143,0,0],2.388,.021,0xd5ffef,'y',23)
    })
  })
  a.within(rings,122)
  a.animate(t=>{const amp=1+.074*sin(t*2.48);rings.scale.set(amp,1,.72*amp);rings.position.y=p[1]+.059+.026*sin(t*1.233)})
  crag(a,[-1.428,2.642,-3.683],[3.886,2.947,1.962],0x8c7661,0xd6b170)
  crag(a,[2.898,2.051,-3.413],[2.289,2.036,2.033],0x9e8771,0xe1b77c)
  const centre:V=[-1.283,4.044,-1.619]
  g.paint('lantern',()=>seastar(g,centre,1.977,.136,0xff8e63))
  a.lamp.set(...add(centre,[0,.06,.622]))
  g.glow(add(centre,[0,0,.627]),2.52,.924,0xff9b61,true)
  for(const [x,y,z,s] of [[3.265,2.964,-1.493,.727],[-4.047,2.186,.312,.586],[-2.691,1.892,3.42,.509],[1.277,1.848,4.269,.633]]){
    seastar(g,[x,y,z],s,.28,0xe67151)
  }
  for(const s of [-1,1])for(let k=0;k<4;k++){
    const root:V=[4.987*s,1.016,1.293*k-2.244],height=1.416+.898*sin(k*4.887+s)
    for(let j=0;j<5;j++){
      const tip=add(root,polar(j*TAU/5,.529,height*a.dice.range(.718,1.259)))
      const m=mix(root,tip,.62)
      g.tube(root,m,.108,0x408d71,4,.23)
      g.tube(m,tip,.23,0x83aa5a,4,.041)
    }
  }
}

function clothesline(a:IslandArt){
  const {g}=a
  foundation(a,1,1.895)
  const cabin:V=[-1.635,2.619,-1.782]
  g.at(cabin,.091,()=>{
    g.shade([0,-.684,0],5.352,4.363)
    for(const x of [-2.133,2.133])for(const z of [-1.532,1.532]){
      g.silhouette(()=>g.cyl([x,-1.79,z],.141,1.895,P.timber,6))
      g.block([x,1.641,z],[.195,3.577,.195],P.timber)
    }
    g.block([0,.042,0],[5.371,.254,4.447],P.oak)
    g.block([0,1.751,0],[4.453,3.311,3.227],0xb47e55)
    for(let i=0;i<8;i++)g.block([0,.38+.396*i,0],[4.482,.094,3.267],0x895533)
    gable(g,[0,3.415,0],4.471,3.261,1.833,0xd6ab78,0x397487,P.ivory,1)
    g.block([-.771,1.441,1.692],[1.447,2.541,.155],P.teal)
    g.oval([-.33,1.393,1.817],[.083,.074,.066],P.gold,5,3)
    windowBay(g,[.993,1.963,1.645],1.162,1.114,P.ivory)
    g.glow([1.076,2,1.882],2.144,.643)
    g.block([0,.027,2.391],[4.72,.195,1.794],P.oak)
    for(const side of [-1,1]){
      g.silhouette(()=>g.block([side*2.113,1.676,2.812],[.162,3.465,.173],P.timber))
      g.silhouette(()=>g.block([side*2.113,-.506,2.812],[.17,1.207,.17],P.timber))
    }
    g.at([0,3.128,2.339],[.223,0,0],()=>g.block([0,0,0],[4.671,.171,1.935],P.teal))
  })
  const left:V=[-4.75,5.578,2.39],right:V=[4.235,6.196,2.907]
  for(const p of [left,right]){
    g.silhouette(()=>g.cyl([p[0],1.342,p[2]],.139,p[1]-1.141,P.timber,7,.107))
    g.cyl(up(p,-.117),.157,.159,P.rope,6)
  }
  const line=(f:number)=>up(mix(left,right,f),-2.566*f*(1-f))
  g.silhouette(()=>g.rope(Array.from({length:12},(_,i)=>line(i/11)),.032,P.rope))
  for(const [i,f] of [.193,.468,.747,.896].entries()){
    const p=line(f)
    const cloth=a.motion(i===1?'the red shirt':'wash in the breeze',p,b=>{
      if(i===1){
        const c=P.red
        b.quad([-.661,-1.973,.278],[.647,-1.976,.191],[.623,.017,0],[-.646,-.02,0],c,.711,1.116)
        b.quad([-.671,-1.996,.281],[.647,-1.997,.193],[.65,-1.819,.198],[-.667,-1.821,.282],0xd8382c)
        for(const s of [-1,1]){
          b.quad([s*.597,-.716,.072],[s*1.358,-1.336,.177],[s*1.726,-.791,.064],[s*.573,-.04,0],c)
          b.tube([s*1.346,-1.326,.171],[s*1.703,-.797,.061],.059,P.ivory,5)
        }
        b.arc([0,.017,.065],.223,.061,P.ivory,'z',8,PI,TAU)
      }else{
        const w=i===3?.443:.659,h=i===3?1.056:1.49
        b.quad([-w,-h,.208],[w,-h,.271],[w,.013,0],[-w,.007,0],i===0?P.ivory:i===2?0xe6ba55:0xb7d9d4)
        b.quad([-w,-h+.189,.206],[w,-h+.189,.266],[w,-h+.287,.247],[-w,-h+.291,.169],P.teal)
      }
      for(const s of [-1,1])b.block([s*.386,-.068,.052],[.072,.207,.121],P.pine)
    })
    cloth.rotation.order='YXZ'
    a.animate((t,_dt,_night,lit,wind)=>{
      cloth.rotation.x=-.453-.313*wind+(.19+.122*lit)*sin(t*2.642+i)
      cloth.rotation.z=.116+.074*sin(2.711*t+i)
      cloth.rotation.y=-.104+.091*sin(1.92*t+f)
    })
  }
  lantern(g,up(right,.398),1.311)
  a.lamp.set(...up(right,.398))
  chest(g,[3.368,1.898,-.358],1.166)
  barrel(g,[3.61,1.896,-1.469],1.157)
  coil(g,[3.067,1.918,1.321],.637)
  tree(a,[3.911,1.83,-3.246],4.686,'pine')
  shrub(a,[-4.153,1.815,2.418],1.168)
  meadow(a,[-1.217,1.898,3.458],2.711,1.118,22)
}

/** Paired swept flukes with an explicit dorsal notch in the carved stone. */
function fluke(a:IslandArt){
  const {g}=a
  foundation(a,2,1.461)
  const light=0x8fbfc0, dark=0x2f535d
  const centre:V=[0,1.314,-.896]
  g.at(centre,[-.118,-.176,.069],()=>{
    const outline:V[]=[[0,6.217,.881],[1.133,7.312,.747],[2.632,8.281,.713],[4.779,9.026,.439],[6.772,9.199,.055],[7.748,9.672,-.427],
      [7.118,8.281,-.58],[5.832,6.893,-.766],[4.015,6.18,-.943],[2.893,5.057,-.77],[1.877,3.184,-.79],[1.445,-.447,-.883],[0,-.636,-.879]]
    for(const s of [-1,1]){
      const e:V[]=outline.map(([x,y,z])=>[x*s,y,z])
      const ridge:V[]=e.map(([x,y,z],i)=>[x*.899+.211*s,y*.901+.591,z+.293+.532*sin(i*PI/13)])
      const back:V[]=e.map(([x,y,z])=>[x*.875+.24*s,y*.924+.32,z-.641])
      const center:V=[1.633*s,5.882,.792]
      for(let i=0;i<outline.length-1;i++){
        g.quad(e[i],e[i+1],ridge[i+1],ridge[i],i<=5?light:0x508187,.711,1.09)
        g.tri(ridge[i],ridge[i+1],center,i%2?0x467781:0x446f74,.951,1.022,.863)
        g.quad(e[i],e[i+1],back[i+1],back[i],dark)
        g.tri(back[i],back[i+1],[s*1.606,5.011,-1.438],dark,.862,.973,.812)
      }
      g.tri(center,ridge[0],[0,6.211,.874],0x426e75)
      g.tri(center,[0,6.211,.874],[0,-.633,.53],0x426e75)
      g.tri(center,[0,-.633,.53],ridge[12],0x426e75)
      g.paint('rune',()=>g.rope(ridge.slice(1,10),.079,0x91edff,5))
      for(let i=1;i<5;i++)g.tube(add(center,[0,0,.098]),add(ridge[i],[0,.043,.093]),.037,light,4)
    }
    g.cyl([0,-.421,-.244],1.464,4.749,dark,8,1.618)
    g.paint('beacon',()=>g.oval([0,4.839,.866],[.404,.613,.352],0xbbfdff,8,4))
    g.glow([0,4.813,1.03],1.741,.783,0x8ed9ff,true)
    a.lamp.set(...g.place([0,4.818,1.026]))
  })
  for(const [x,z,s] of [[1.62,2.277,1.384],[-2.263,1.524,1.744],[.461,2.183,1.042],[-.692,3.381,.577]]){
    crag(a,[x,1.491,z],[s,s*1.126,s],0x6a8086,0xb3d7ca)
  }
  const drops=a.motion('salt spray',[0,2.036,1.363],b=>{
    for(let i=0;i<24;i++){
      const sign=i%2===0?1:-1
      const k=a.dice.range(.014,.992)
      const pt:V=[sign*(1.754+4.772*k),.314+3.114*sin(PI*k)*a.dice.range(.481,1.187),a.dice.range(-1.373,1.326)]
      const s=a.dice.range(.049,.128)
      b.paint('rune',()=>b.oval(pt,[s,2.106*s,s],0x8bd9ed,5,3))
    }
  })
  a.within(drops,136)
  a.animate((t,_dt,_n,lit)=>{drops.scale.y=.551+.211*sin(t*1.747)+.371*lit})
}

function chimes(a:IslandArt){
  const {g}=a
  foundation(a,3,2.774)
  for(const side of [-1,1]){
    const x=side*5.369
    shelf(a,[x,2.634,.055],3.226,5.741,{segments:12,grass:0x82a563,stone:0x818584})
    const foot:V=[x,2.23,0]
    g.cyl(foot,.689,.872,0x7d807a,7,.476)
    g.cyl(up(foot,.767),.394,6.11,P.timber,7,.267)
    g.cyl(up(foot,5.877),.378,.338,P.gold,7)
    g.silhouette(()=>g.beam(up(foot,4.193),[side*3.154,8.621,0],.312,.276,P.timber))
    g.block([x,9.392,0],[.744,.271,.736],P.teal)
    g.oval([x,9.715,0],[.263,.484,.266],P.gold,6,4)
    tree(a,[x+side*.963,2.493,-2.465],3.479,'pine')
    shrub(a,[x-side*.678,2.648,1.832],1.149)
    const y=side===1?8.11:8.574
    const bell=a.motion(side>0?'echo':'first chime',[side*2.024,y,0],b=>{
      const s=side>0?.836:1.07
      b.silhouette(()=>b.tube([0,.632,0],[0,-1.104,0],.045,P.rope))
      b.cyl([0,-1.206,0],.389,.246,P.gold,8,.164)
      b.paint('glass',()=>b.lathe([0,-1.17,0],[[-1.893*s,1.299*s],[-1.049*s,1.241*s],[-.507*s,1.147*s],[-.157*s,.716*s],[0,.238*s]],side>0?0x9bdfea:0x93e6cf,12,false))
      b.arc([0,-1.152-1.916*s,0],1.305*s,.071,P.gold,'y',12)
      b.silhouette(()=>b.tube([0,-1.09,0],[0,-1.172-2.959*s,0],.042,P.rope,4))
      b.paint('beacon',()=>b.oval([0,-1.136-1.354*s,0],[.328,.442,.328],0xc6ffff,7,4))
      b.quad([-.327,-1.167-4.646*s,.093],[.296,-1.178-4.647*s,.118],[.287,-1.147-2.874*s,.031],[-.294,-1.148-2.874*s,0],side>0?P.ivory:P.coral)
      b.block([0,-1.177-3.172*s,.048],[.36,.179,.072],P.gold)
    })
    a.animate((t,_dt,_night,lit,wind)=>{
      const phase=t*2.071-(side===1?1.46:0)
      bell.rotation.z=(.172+.154*lit+.111*wind)*sin(phase)
      bell.rotation.x=.086*cos(phase*1.42)
    })
  }
  g.block([0,8.963,0],[13.638,.491,.679],P.red)
  g.block([0,9.297,0],[13.977,.252,.893],0x346c68)
  g.block([0,8.621,0],[12.336,.286,.361],P.timber)
  lantern(g,[0,9.805,0],1.462,P.teal)
  a.lamp.set(0,9.805,0)
}

export function anchorShape(g:Brush,p:V,s:number,tilt=0){
  g.at(p,[.022,-.183,tilt],()=>{
    const v=(x:number,y:number,z=0):V=>[x*s,y*s,z*s]
    g.tube(v(0,.43),v(0,6.464),.281*s,P.teal,9,.208*s,true)
    g.tube(v(-2.925,5.334),v(2.925,5.334),.229*s,P.teal,8,.268*s,true)
    g.silhouette(()=>g.arc(v(0,7.018),.734*s,.214*s,P.teal,'z',16))
    for(const k of [-1,1]){
      g.oval(v(k*2.899,5.334),v(.325,.331,.332),P.gold,7,4)
      const arc:V[]=[v(0,.436),v(k*1.196,.824),v(k*2.383,1.812),v(k*2.917,2.789)]
      g.silhouette(()=>g.rope(arc,.272*s,P.teal,7))
      g.tri(v(k*1.833,2.336),v(k*3.637,2.287),v(k*3.438,3.998),0x457d75)
      g.tri(v(k*1.833,2.336,.03),v(k*3.438,3.998,.031),v(k*2.921,2.485,.344),0x6a9d8d)
      g.tube(v(k*.122,5.324,.261),v(k*2.643,5.329,.261),.046*s,P.gold,4)
    }
    g.cyl(v(0,3.847),.291*s,.427*s,P.brass,7)
  })
}

function mooring(a:IslandArt){
  const {g}=a
  foundation(a,4,1.763)
  crag(a,[-2.789,2.841,-2.016],[3.78,3.211,2.351],0x768275,0x8b9a5c)
  crag(a,[1.491,2.368,-2.09],[2.992,2.861,2.774],0x827e74,0x8a9654)
  anchorShape(g,[.454,1.386,1.632],1.061,.237)
  g.cyl([3.875,1.65,-.889],1.123,6.349,P.ivory,8,.887)
  g.cyl([3.875,3.259,-.889],1.088,1.218,P.red,8,1.054)
  g.cyl([3.875,5.489,-.889],.987,1.406,P.red,8,.963)
  g.cyl([3.875,7.861,-.889],1.355,.326,P.slate,8,1.339)
  lantern(g,[3.875,8.885,-.889],2.413)
  a.lamp.set(3.875,8.885,-.889)
  const links=a.motion('mooring chain',[-1.274,9.019,1.379],b=>{
    for(let i=0;i<16;i++){
      const t=i/15, centre:V=[-3.576*t,-6.945*t**1.138,.651*sin(PI*t)]
      b.at(centre,[0,(i%2)*PI/2,-.497],()=>b.arc([0,0,0],.318,.069,P.slate,'z',8))
    }
  })
  a.within(links,156)
  a.animate(t=>{links.rotation.x=.031*cos(t*1.459)})
  crag(a,[-4.791,1.477,1.627],[1.569,1.389,1.451],0x757b75)
  for(const [x,y,z,s] of [[-.421,1.777,3.341,.714],[2.739,1.714,3.059,.993],[-2.596,1.719,3.387,.826]]){
    g.cyl([x,y,z],s*.313,s*1.043,P.ivory,7,s*.281)
    g.cyl([x,y+.363*s,z],s*.334,s*.276,P.coral,7)
    g.cyl([x,y+.951*s,z],s*.191,s*.323,P.timber,6)
  }
  shrub(a,[4.732,1.772,1.124],1.12)
  tree(a,[-4.281,1.721,-2.621],4.576,'pine')
}

function tickets(a:IslandArt){
  const {g,dice:d}=a
  foundation(a,5,1.924)
  const p:V=[.184,1.832,-.459]
  g.shade(p,6.837,5.662,.674)
  const trunk:V[]=[[.148,1.519,-.477],[-.626,3.553,.041],[.449,5.029,.217],[.743,6.787,-.094],[-.528,8.063,-.883],[-.19,10.538,-.738]]
  for(let i=1;i<trunk.length;i++){
    g.tube(trunk[i-1],trunk[i],1.264-.182*i,0x684539,8,1.153-.183*i,true)
  }
  for(let i=0;i<8;i++){
    const t=TAU*i/8
    g.tube(trunk[1],add(p,polar(t,2.927,.048)),.444,P.timber,6,.088)
  }
  const colors=[0x84a751,0xcaa447,0xb0b240,0x63913f,0x76984e]
  const papers:V[]=[]
  for(let i=0;i<9;i++){
    const t=2.403*i
    const w=5.173-.292*i
    const q=add(p,polar(t,w,5.063+.452*i))
    const base=trunk[2+Math.floor(i/4)]
    const joint=up(mix(base,q,.544),-.613)
    g.tube(base,joint,.373,P.timber,6,.267)
    g.silhouette(()=>g.tube(joint,q,.279,P.timber,5,.114))
    for(let j=0;j<3;j++){
      const edge=add(q,polar(j*TAU/3+t,d.range(.735,1.382),d.range(-.037,.794)))
      const s=d.range(1.074,1.773)
      g.oval(edge,[1.546*s,.994*s,1.338*s],d.pick(colors),6,4)
      const source=up(edge,-.431)
      const end=up(source,-d.range(1.052,2.536))
      papers.push(end)
      g.silhouette(()=>g.tube(source,end,.029,i%2?P.coral:P.rope,4),1)
    }
  }
  const swaying=a.motion('tickets for next year',[0,0,0],b=>{
    for(const [i,pt] of papers.entries()){
      const s=.358+.206*(i%3)/2
      b.at(pt,[.135*sin(i),i*.795,.094*cos(i)],()=>{
        b.block([0,-s*.656,0],[s,1.397*s,.031],i%5?P.ivory:P.red)
        b.block([0,-s*.239,0],[s*.936,.103*s,.044],i%2?P.red:P.teal)
        b.block([0,-s*.843,0],[s*.641,.067*s,.046],P.timber)
        b.block([0,-s*1.021,0],[s*.363,.058*s,.047],P.timber)
      })
    }
  })
  a.within(swaying,311)
  a.animate((t,_dt,_n,_lit,wind)=>{
    swaying.position.x=(.037+.051*wind)*sin(t*2.712)
    swaying.rotation.y=.017*sin(t*2.421)
  })
  for(const x of [-1,1]){
    g.silhouette(()=>g.cyl([x*1.923,1.865,2.53],.366,1.309,P.stone,6,.272))
    lantern(g,[x*1.923,3.478,2.53],1.419,0x457061)
    shrub(a,[x*3.352,1.944,1.682],1.098)
  }
  g.silhouette(()=>g.tube([.727,6.56,.287],[.471,5.473,1.79],.027,P.gold,5))
  lantern(g,[.471,5.157,1.789],1.836,0x9f4634)
  a.lamp.set(.471,5.157,1.789)
  meadow(a,[.118,1.936,3.473],3.133,1.18,53)
}

const forms=[tidepool,clothesline,fluke,chimes,mooring,tickets]
export function createIslet(seed:number,radius:number,quality:Quality):Islet{
  const key=Math.trunc(seed)
  const kind=((key%forms.length)+forms.length)%forms.length
  const art=new IslandArt(materials[kind].id,10,quality)
  art.dice.seed=(0x751047^Math.imul(key+1,31337))||17
  forms[kind](art)
  art.finish()
  art.root.name='islet-'+key
  // Build in a ten-metre local space. Keep the foreshore mesh a direct child
  // for the sea's signed-distance pass, and expose a metre-space signal anchor.
  const scale=radius/10
  const small=new THREE.Group()
  for(const child of [...art.root.children]){
    if(child.name==='littoral'){
      child.scale.setScalar(scale)
      child.updateMatrix()
    }else small.add(child)
  }
  small.scale.setScalar(scale)
  art.root.add(small)
  art.lamp.multiplyScalar(scale)
  return art
}
