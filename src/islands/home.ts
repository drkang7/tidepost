import {IslandArt,TAU,polar,sin,cos,up,pigment as P, type V} from './atelier'
import {coast,crag,fence,meadow,path,shelf,shrub,stairs,tree} from './land'
import {barrel,bunting,chest,lamppost,mailbox,quay} from './quay'
import {cottage,fresnel} from './buildings'
import {Ground} from './coating'

function lighthouse(a:IslandArt,p:V){
  const {g,q}=a
  const white=P.pearl, red=0xe24632, trim=P.slate
  g.at(p,0,()=>{
    g.shade([0,0,0],5.73,5.16,.69)
    g.glow([0,2.213,3.372],1.78,.56)
    const n=q===2?20:16
    g.lathe([0,0,0],[[-.47,3.44],[.39,3.44],[.8,3.101],[1.011,3.06],[1.16,2.951]],[0x847d70,0xb6a987,P.ink,P.ivory],n)
    const rr=(h:number)=>2.937-.051*(h-1)
    const bands=[1.156,5.821,9.602,13.717,17.52,19.47]
    for(let i=1;i<bands.length;i++){
      const low=bands[i-1],hi=bands[i]
      const c=i%2?white:red
      g.surface(Ground.Plaster,()=>g.cyl([0,low,0],rr(low),hi-low,c,n,rr(hi),false,.866,1.05))
      if(i>=2&&q)g.cyl([0,low,0],rr(low)+.025,.078,i%2?0xf4dec2:0xc43e31,n,rr(low)+.032,false)
    }
    for(let j=0;j<4;j++){
      const h=4.109+j*4.055
      for(let i=0;i<3;i++){
        const t=(j*.24-.15)+TAU*i/3
        g.at(polar(t,rr(h)-.036,h),t,()=>{
          const edge=j%2?P.ivory:trim
          g.block([0,-.066,.021],[.726,1.315,.216],edge)
          g.tube([0,.574,-.082],[0,.574,.123],.361,edge,10,.361,true)
          g.paint('window',()=>{
            g.block([0,-.036,.123],[.503,1.144,.061],0xfdfce5)
            g.tube([0,.535,.126],[0,.535,.152],.251,0xfdfce5,10,.251,true)
          })
          g.block([0,.06,.155],[.059,1.41,.066],edge)
          g.block([0,.069,.155],[.561,.071,.066],edge)
          g.block([0,-.746,.093],[.942,.159,.382],P.ivory)
        })
      }
    }
    g.at([0,0,2.917],0,()=>{
      g.block([0,1.401,0],[1.696,2.723,.622],P.ivory)
      g.tube([0,2.692,-.318],[0,2.692,.314],.843,P.ivory,16,.843,true)
      g.block([0,1.39,.316],[1.343,2.72,.124],0x234552)
      g.tube([0,2.653,.304],[0,2.653,.377],.669,P.teal,14,.669,true)
      g.block([0,1.411,.387],[1.208,2.62,.062],P.teal)
      g.paint('window',()=>g.tube([0,2.557,.419],[0,2.557,.446],.417,0xffffff,12,.417,true))
      g.block([0,2.55,.449],[.881,.081,.054],P.slate)
      g.oval([.406,1.439,.453],[.083,.083,.083],P.gold,6,3)
      g.block([0,.193,.563],[1.865,.459,.696],P.coolStone)
    })
    g.lathe([0,0,0],[[19.417,2.039],[19.741,2.185],[19.962,2.202],[20.274,2.764],[20.479,3.111],[20.66,3.136],[20.794,2.813],[21.433,2.013]],
      [white,trim,white,trim,red,trim,white],n)
    for(let i=0;i<n;i++){
      const t=TAU*i/n
      g.tube(polar(t,2.904,20.616),polar(t,2.904,21.71),.054,trim,4)
      if(i%2===0)g.beam(polar(t,1.869,19.025),polar(t,2.896,20.444),.216,.239,trim)
    }
    for(const y of [20.973,21.326,21.728])g.arc([0,y,0],2.904,y>21.6?.072:.039,y>21.6?P.brass:trim,'y',n,0,TAU,4)
  })
  const lamp=up(p,23.038)
  fresnel(a,lamp,1.076,red,trim)
  const vane=a.motion('weather fish',up(lamp,3.453),b=>{
    b.tube([-1.133,0,0],[1.095,0,0],.041,P.brass,5)
    b.tri([1.182,.013,0],[.589,.222,0],[.661,-.184,0],P.gold)
    b.tri([-.493,0,0],[-1.116,.39,0],[-1.115,-.28,0],P.gold)
    b.oval([0,.122,0],[.39,.175,.114],P.gold,8,4)
    b.tri([-.266,.143,0],[-.573,.41,0],[-.481,-.064,0],P.gold)
  })
  a.animate(t=>{
    const f=Math.max(0,Math.min(1,(a.kindleAge-.118)/2.729))
    vane.rotation.y=.24+.36*sin(t*.914)+.117*sin(t*2.61)+TAU*f*f*(3-2*f)
  })
}

export function home(a:IslandArt){
  const {g}=a
  coast(a,0x89a852)
  shelf(a,[6,8.465,-4.506],9.721,9.324,{foot:1.64,stone:0x8c8780,rim:0xc2ae88,grass:0x88a74c})
  shelf(a,[-8.36,5.197,-6.456],8.143,7.819,{foot:1.24,grass:0x789244})
  shelf(a,[11.462,4.615,6.256],6.476,5.876,{foot:1.06,grass:0x819f48,stone:0x827e6f})
  for(const [x,z,h,w] of [
    [14.16,-7.52,3.17,2.61],[13.8,-1.3,3.5,2.74],[2.8,3.15,3.091,2.723],
    [3.96,-12.33,3.273,3.091],[-1.58,-8.17,3.353,2.642],[1.49,.98,2.693,2.124],
    [-13.117,-.129,2.26,2.538],[-4.842,-.096,2.13,2.263],[12.489,11.162,2.016,2.286],
  ])crag(a,[x,3.64,z],[w,h,w*.921],0x938572,0x74964e)
  lighthouse(a,[6,8.465,-4.506])
  cottage(a,[-5.723,2.649,6.361],.187,{width:7.382,depth:5.365,stories:2,post:true,porch:true,smoke:true,pitch:3.091,roof:0xdb5034})
  cottage(a,[-13.173,2.645,3.857],.436,{width:4.868,depth:4.511,roof:0xb64a34,trim:P.red,porch:true})
  cottage(a,[-8.376,5.196,-5.197],.169,{width:5.742,depth:4.761,stories:2,roof:0x425968,trim:P.timber})
  cottage(a,[-12.325,5.169,-8.355],-.428,{width:4.316,depth:4.579,roof:P.red,trim:0x567572,simple:true})
  cottage(a,[10.479,4.616,6.811],-.334,{width:5.959,depth:4.018,roof:0xd95534,trim:P.slate,porch:true})
  cottage(a,[8.922,8.435,-8.131],-.351,{width:4.09,depth:3.346,roof:P.red,trim:0x38786f,simple:true,chimney:false})
  cottage(a,[-2.08,2.63,-12.83],3.411,{width:5.312,depth:4.483,roof:0xad473c,trim:P.teal,simple:true})
  // A broken path from the post office to the lighthouse.
  path(g,[[0,2.65,16.64],[0,2.65,13.59],[-1.242,2.65,11.858],[-4.515,2.65,10.497]],2.313,0xc5ae76)
  path(g,[[-.796,2.677,13.403],[2.26,2.677,10.01],[3.735,2.677,8.803]],1.812,0xc5ae76)
  stairs(g,[3.47,2.662,9.193],[4.181,4.682,7.329],2.09,P.stone,P.timber)
  stairs(g,[4.181,4.684,7.329],[5.946,8.552,3.353],1.995,P.stone,P.timber)
  g.block([5.947,8.106,1.449],[2.134,.884,3.991],P.stone)
  for(let i=0;i<7;i++)g.block([5.947,8.575,-.293+i*.566],[2.137,.066,.533],i%2?0xbdb09a:0xb3a487)
  stairs(g,[-2.821,2.663,2.838],[-4.382,5.236,-1.283],1.753,P.stone)
  fence(g,[[1.115,8.431,-1.024],[2.679,8.447,.229],[4.683,8.449,.569]],P.ivory)
  fence(g,[[7.37,8.449,.547],[9.778,8.423,.053],[11.642,8.328,-1.278]],P.ivory)
  fence(g,[[-10.236,2.642,10.318],[-8.215,2.644,11.973],[-5.356,2.634,12.656]])
  fence(g,[[7.735,4.358,9.592],[8.624,4.411,10.52],[11.082,4.48,10.929]])
  mailbox(g,[-3.259,2.681,11.517],1.027)
  barrel(g,[-7.341,2.651,11.444],.967)
  chest(g,[-8.361,2.652,10.828],.891)
  lamppost(g,[1.768,2.699,13.745],1.14)
  lamppost(g,[4.643,8.468,-.674],.951)
  lamppost(g,[-8.616,2.637,11.501],1.03)
  bunting(g,[-2.193,8.462,8.704],[7.74,7.569,9.812],1.21,1.096,1.311)
  bunting(g,[-12.42,6.056,6.182],[-8.27,8.332,9.392],.871,.882,.942)
  const pines:V[]=[
    [-13.478,2.611,7.576],[-11.434,2.614,9.845],[-.185,2.67,4.897],
    [2.041,8.342,-4.092],[10.696,8.319,-3.728],[14.246,4.463,6.552],
    [-6.257,5.163,-9.473],[2.285,2.455,-15.131],[-14.747,2.616,-4.812],
    [11.113,2.411,-12.023],[-1.724,2.667,7.198],
  ]
  pines.forEach((p,i)=>tree(a,p,3.204+1.422*(1+cos(i*8.37)),i%4===2?'poplar':'pine'))
  for(const p of [[-10.641,2.654,7.846],[-6.963,2.638,12.126],[-2.071,2.641,12.91],[3.124,2.553,13.772],[5.69,2.61,11.26],
    [10.98,4.602,9.49],[13.533,4.586,8.658],[3.126,8.387,-.902],[1.614,8.452,-2.037],[10.454,8.405,-1.552],
    [-11.993,5.018,-3.295],[-3.307,5.129,-3.639]] as V[])shrub(a,p,a.dice.range(.58,1.413))
  for(let i=0;i<6;i++){
    const x=(i%2===0?-1:1)*(2.847+2.42*Math.floor(i/2))
    meadow(a,[x,2.656,13.453-1.38*Math.floor(i/2)],1.816,1.431,47)
  }
  meadow(a,[8.528,8.473,-1.961],2.15,1.253,52)
  meadow(a,[-8.354,5.201,-1.72],2.21,.869,48)
  quay(a)
}
