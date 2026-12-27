import {type V, type C, type Brush, IslandArt, TAU, PI, add, up, polar, sin, cos, sh, pigment as P} from './atelier'
import {shelf,crag,tree,shrub,stairs,meadow,path} from './land'
import {quay,lamppost,lantern} from './quay'
import {cottage} from './buildings'
import {clapper} from './kindle/rhythm'

const lacquer=0xc74a33, dark=0x78362d, verdigris=0x307875, slate=0x295e65

/** Curved eaves, ribs of glazed clay, raised corners and a dark timber soffit. */
function eaves(g:Brush,p:V,r:number,top:number,h:number,c:C,q:number){
  const n=q===2?12:8
  for(let side=0;side<4;side++)g.at(p,side*PI/2,()=>{
    const point=(u:number,v:number):V=>{
      const edge=r+(top-r)*v
      return [u*edge, h*v**1.68+r*.189*u**4*(1-v)**1.24, edge]
    }
    for(let i=0;i<n;i++){
      const u=i*2/n-1, v=(i+1)*2/n-1
      const a=point(u,0),b=point(v,0)
      g.quad(up(a,-.295),up(b,-.295),b,a,slate,.66,1)
      g.tube(up(a,-.235),up(b,-.235),.076,P.gold,5)
      g.tube(a,b,.118,verdigris,5)
      for(let j=0;j<4;j++){
        const born=point(u,j/4),end=point(u,(j+1)/4)
        const left=point(v,j/4),right=point(v,(j+1)/4)
        g.quad(born,left,right,end,sh(c,i%2?.968:1.021))
        g.quad(up(born,-.291),up(left,-.291),up(right,-.291),up(end,-.291),dark)
        g.tube(born,end,i===0?.154:.064,i===0?P.gold:sh(c,1.139),5)
        if(j===0&&i%2===0)g.tube(up(born,-.254),up(end,-.291),.116,lacquer,5)
      }
    }
    g.beam(point(-1,0),[-r-.329,r*.189+.359,r+.329],.184,.218,P.gold)
    g.oval([-r-.337,r*.189+.419,r+.337],[.156,.226,.156],P.gold,6,3)
    g.tube([-r+.23,r*.189,-r+.23],[-r+.23,r*.189-.832,-r+.23],.029,P.brass,4)
    g.cyl([-r+.23,r*.189-1.109,-r+.23],.209,.297,P.gold,6,.109)
  })
}

function bellTower(a:IslandArt,p:V){
  const {g,q}=a
  g.at(p,0,()=>{
    g.shade([0,0,0],7.623,6.872,.72)
    g.block([0,-.233,0],[10.487,1.48,9.974],0x817e70)
    g.block([0,.565,0],[10.722,.273,10.192],0xcebd94)
    g.block([0,.773,0],[10.001,.175,9.923],P.timber)
    for(const x of [-1,1])for(const z of [-1,1]){
      const foot:V=[x*3.917,.842,z*3.843]
      g.cyl(foot,.733,.664,P.stone,8,.61)
      g.cyl(up(foot,.582),.641,.233,P.ivory,8,.482)
      g.cyl(up(foot,.782),.469,8.66,lacquer,10,.356)
      for(const y of [.757,8.128])g.cyl(up(foot,y),y<1?.487:.402,.228,P.gold,10)
      for(let j=0;j<3;j++){
        g.block(up(foot,8.177+j*.322),[1.174+j*.64,.224,1.586+j*.325],j%2?lacquer:slate)
        g.block(up(foot,8.302+j*.314),[1.782+j*.163,.191,1.338+j*.638],j%2?P.gold:dark)
      }
    }
    for(let side=0;side<4;side++)g.at([0,0,0],PI*.5*side,()=>{
      g.silhouette(()=>g.block([0,9.298,3.88],[9.967,.57,.576],lacquer))
      g.block([0,9.625,3.88],[10.155,.134,.693],P.gold)
      g.block([0,10.078,3.88],[11.368,.627,.88],slate)
      g.block([0,10.359,3.897],[11.521,.213,.953],verdigris)
      for(const s of [-1,1]){
        g.beam([s*3.82,7.293,3.857],[s*1.946,9.654,3.857],.376,.392,lacquer)
        g.beam([s*3.82,7.863,3.865],[s*2.356,9.647,3.865],.309,.295,P.gold)
      }
      if(side!==0){
        g.block([0,2.196,4.294],[9.114,.177,.176],lacquer)
        g.block([0,1.251,4.294],[9.054,.211,.215],dark)
        for(let j=-4;j<=4;j++)g.block([j*1.037,1.57,4.294],[.168,1.664,.166],lacquer)
      }
    })
    g.block([0,10.074,0],[9.461,.62,8.937],dark)
    g.block([0,9.66,0],[8.274,.526,.729],P.timber)
    eaves(g,[0,10.452,0],6.696,2.876,2.647,verdigris,q)
    g.block([0,13.894,0],[5.887,1.796,5.887],lacquer)
    for(let j=0;j<4;j++)g.at([0,0,0],j*PI/2,()=>{
      g.block([0,13.995,2.976],[5.512,1.349,.184],dark)
      g.paint('window',()=>g.block([0,14.014,3.112],[4.966,.926,.123],0xffedbd))
      for(let i=-5;i<=5;i++)g.block([i*.482,14.005,3.205],[.136,1.098,.166],lacquer)
    })
    eaves(g,[0,14.708,0],4.824,1.209,2.617,slate,q)
    g.cyl([0,17.243,0],1.407,.365,P.brass,8,1.307)
    g.paint('beacon',()=>g.cyl([0,17.571,0],1.069,1.784,0xfffcdb,8))
    for(let i=0;i<8;i++){
      const t=(i+.5)*TAU/8
      g.cyl(polar(t,1.061,17.428),.071,2.071,dark,5)
    }
    g.lathe([0,19.288,0],[[0,1.226],[.161,1.568],[.378,1.19],[.787,.479],[1.203,.199],[1.737,.047]],[P.brass,verdigris,slate,P.gold,P.gold],8)
    g.oval([0,20.564,0],[.271,.276,.271],P.gold,8,4)
    for(const s of [-1,1]){
      g.silhouette(()=>g.tube([s*4.62,9.29,4.127],[s*4.62,7.516,4.127],.034,P.gold))
      lantern(g,[s*4.62,7.114,4.127],1.363,slate)
    }
  })
  a.lamp.set(...up(p,18.494))
  const bronze=0x498979
  const cloche=a.motion('the tide bell',up(p,9.459),b=>{
    b.silhouette(()=>b.arc([0,-.649,0],.518,.154,P.brass,'z',14))
    b.lathe([0,0,0],[[-6.815,2.929],[-6.578,2.813],[-6.399,2.516],[-6.054,2.291],[-3.388,2.114],[-2.261,1.829],[-1.583,1.254],[-1.241,.631],[-1.035,.413]],
      [P.brass,P.gold,slate,bronze,bronze,verdigris,bronze,P.brass],20,false)
    b.cyl([0,-6.831,0],2.766,.114,0x233e43,20)
    for(const [y,r] of [[-6.118,2.351],[-5.816,2.345],[-4.364,2.238],[-2.987,2.085],[-2.499,1.975]]){
      b.cyl([0,y,0],r,.136,P.gold,20,r-.024,false)
    }
    for(let i=0;i<12;i++){
      const t=i*TAU/12
      const c=polar(t,2.217,-5.117)
      b.oval(c,[.161,.231,.161],P.gold,5,3)
      if(i%2===0)b.tube(polar(t,2.331,-5.828),polar(t,2.04,-2.522),.052,P.brass)
      if(q){
        for(let j=0;j<3;j++)b.oval(polar(t+.218,2.081+.064*j,-3.223-.338*j),[.148,.136,.148],sh(P.brass,1.077),5,3)
      }
    }
    b.silhouette(()=>b.cyl([0,-7.753,0],.133,1.081,P.timber,6))
    b.oval([0,-7.372,0],[.386,.413,.386],P.gold,7,4)
    b.paint('rune',()=>b.arc([0,-6.744,0],2.928,.078,0xbffff8,'y',22))
  })
  const striker=a.motion('cedar striker',add(p,[2.541,8.969,.007]),b=>{
    for(const z of [-1.604,1.604]){
      b.tube([0,0,z],[.591,-4.369,z],.093,P.rope,5)
      b.tube([1.127,0,z],[.591,-4.369,z],.093,P.rope,5)
    }
    b.tube([.591,-4.412,-2.362],[.591,-4.412,2.362],.298,P.board,8,.276,true)
    for(const z of [-1.865,1.865])b.tube([.591,-4.412,z-.118],[.591,-4.412,z+.118],.309,P.iron,8)
  })
  a.animate((t,_dt,_n,lit,wind)=>{
    const beat=(t*1.15)%TAU
    const wave=Math.exp(-beat*.437)*sin(beat*4.011)
    cloche.rotation.z=-.041+lit*(.036*cos(beat)+.123*wave)+.012*wind*sin(t)
    striker.rotation.z=-.083-.082*lit*wave+.026*wind*cos(t*1.17)
    const k=a.kindleAge
    if(k>=0){
      const weight=Math.min(1,(3.451-k)*2.981)
      const strike=clapper(k)
      cloche.rotation.z+=(-.041-.257*strike-cloche.rotation.z)*weight
      striker.rotation.z+=(-.034-.236*clapper(k+.118)+.122*strike-striker.rotation.z)*weight
    }
  })
}

function tideBridge(a:IslandArt){
  const {g}=a
  const c:V=[-7.746,0,.894],span=10.211
  const sections=23
  function rim(t:number,outer:boolean,z:number):V{
    const x=Math.cos(t)
    const y=outer?8.227+2.097*sin(t):.951+7.861*sin(t)
    return add(c,[x*span,y,z])
  }
  const balustrades:V[][]=[[],[]]
  g.paint('littoral',()=>{
    for(let i=0;i<sections;i++){
      const t0=i*PI/sections,t1=(i+1)*PI/sections
      const c=sh(0xb3a88e,1+.091*sin(i*12.4))
      for(const s of [-1,1]){
        const z=s*2.106
        const l=rim(t0,false,z),r=rim(t1,false,z)
        const u=rim(t0,true,z),v=rim(t1,true,z)
        g.quad(l,r,v,u,c,.639,.936)
        g.beam(l,r,.327,.352,0xcac2a4)
        g.beam(u,v,.354,.311,0xa19a87)
        g.beam(add(l,[0,.131,.061*s]),add(u,[0,-.009,.061*s]),.084,.087,0x7b7768)
      }
      g.quad(rim(t0,false,-2.108),rim(t1,false,-2.108),rim(t1,false,2.108),rim(t0,false,2.108),0x786d61,.741,.88)
      g.quad(rim(t0,true,-2.129),rim(t1,true,-2.129),rim(t1,true,2.129),rim(t0,true,2.129),0xb3a18a)
    }
  })
  for(let i=0;i<=18;i++){
    const t=Math.acos(1-2*i/18)
    for(const s of [-1,1]){
      const p=rim(t,true,s*1.896)
      const posts=balustrades[s>0?0:1],prev=posts.at(-1)
      g.silhouette(()=>g.block(up(p,.682),[.193,1.631,.199],lacquer),i%2)
      if(i%3===0){
        g.block(up(p,1.407),[.282,.131,.291],P.gold)
        g.oval(up(p,1.601),[.134,.165,.134],P.gold,5,3)
      }
      if(prev){
        g.silhouette(()=>g.beam(up(prev,1.223),up(p,1.223),.174,.17,lacquer))
        g.beam(up(prev,.634),up(p,.634),.128,.13,dark)
      }
      posts.push(p)
    }
  }
  for(const s of [-1,1])for(let i=0;i<3;i++){
    const x=(i*.164+.128)*s
    const base=rim(Math.acos(x),false,1.742)
    const start=up(base,-1.336+i*.288)
    g.tube(base,start,.04,P.gold,4)
    g.cyl(up(start,-.448),.289,.481,P.gold,7,.149)
    g.tube(up(start,-.423),up(start,-.839),.036,P.timber)
    g.block(up(start,-1.063),[.19,.615,.043],i%2?P.coral:verdigris)
  }
}

export function bell(a:IslandArt){
  const {g,dice:d}=a
  shelf(a,[7.734,3.995,-1.144],11.453,14.537,{grass:0x678e58,stone:0x728480,segments:23,rough:.084})
  shelf(a,[7.311,7.959,-2.446],8.839,8.868,{foot:2.511,grass:0x84a958,stone:0x7f8a81})
  shelf(a,[-18.606,8.136,1.147],4.963,6.874,{grass:0x659555,stone:0x74817a,segments:15,rough:.093})
  shelf(a,[2.952,2.65,11.593],7.794,7.633,{grass:0x88a454,stone:0x957f66,segments:17,rough:.067})
  shelf(a,[12.763,3.144,8.626],6.776,6.013,{grass:0x84a542,stone:0x827969,segments:15})
  for(let i=0;i<22;i++){
    const t=TAU*i/22
    const p=add([7.167,1.025,-1.435],[11.619*sin(t),.023,13.667*cos(t)])
    if(p[0]<.14&&p[2]>5)continue
    if(p[2]>6&&p[0]<16)continue
    crag(a,p,[2.321,d.range(1.163,4.025),d.range(1.329,3.486)],d.pick([0x697b78,0x7e8175,0x657774]),0x648350,true,6)
  }
  for(let i=0;i<15;i++){
    const t=TAU*i/15
    const p=add([-18.616,1.305,1.175],[4.751*sin(t),0,6.447*cos(t)])
    crag(a,p,[1.743,d.range(1.809,4.672),2.284],0x728280,0x567c51,true,7)
  }
  for(const [x,z,h] of [[-4.528,11.875,2.162],[-2.771,15.742,1.744],[6.261,16.637,1.314],[10.041,14.018,2.037],[14.983,13.827,1.532],[17.226,10.921,2.377]]){
    crag(a,[x,.027,z],[1.928,h,1.726],0x828279,0x6e9047,true)
  }
  tideBridge(a)
  bellTower(a,[7.411,7.971,-2.376])
  cottage(a,[12.525,3.141,8.455],-.37,{width:5.112,depth:4.393,trim:dark,roof:verdigris,wall:0xe6c895,porch:true,chimney:false})
  stairs(g,[1.961,2.78,11.949],[4.056,4.092,9.879],2.384,0x999380,lacquer)
  stairs(g,[4.068,4.105,9.86],[6.121,8.174,5.726],2.314,0xaba48f,lacquer)
  g.block([6.822,7.693,4.968],[3.721,.947,2.341],0xa49374)
  stairs(g,[6.842,8.155,4.243],[7.345,8.952,2.449],3.126,0xab9e81)
  path(g,[[0,2.656,15.474],[.738,2.655,13.226],[2.523,2.649,11.424]],2.538,0xb6996f)
  tree(a,[-19.067,8.101,1.863],6.542,'pine')
  tree(a,[-20.316,7.966,-.248],4.152,'pine')
  tree(a,[-17.512,8.107,-2.369],5.479,'pine')
  tree(a,[14.774,3.976,3.669],6.291,'pine')
  tree(a,[16.466,3.072,8.647],5.431,'pine')
  tree(a,[12.342,7.671,-6.139],6.743,'pine')
  tree(a,[1.187,7.753,-4.738],5.44,'pine')
  tree(a,[-1.365,2.597,11.017],3.726,'pine')
  tree(a,[6.983,2.551,13.221],3.751,'oak',0xb85b37)
  for(const [x,y,z] of [[-18.934,7.97,5.319],[-16.534,8.035,3.541],[6.072,2.612,13.397],[5.522,2.609,14.645],[11.666,3.112,11.369],[-1.74,2.663,12.834]]){
    shrub(a,[x,y,z],1.136,0x55754a)
  }
  lamppost(g,[-1.522,2.672,14.433],1.046,lacquer)
  lamppost(g,[4.06,2.674,12.497],1.191,lacquer)
  lamppost(g,[-15.893,7.983,3.119],1.031,lacquer)
  lamppost(g,[1.986,7.961,3.054],1.095,lacquer)
  meadow(a,[4,2.658,14],2.005,1.744,42)
  meadow(a,[-1.832,2.671,12.228],1.393,1.953,29)
  quay(a)
}
