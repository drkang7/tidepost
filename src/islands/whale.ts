import { type V, IslandArt, PI,TAU,add,mul,mix,up,sin,cos,sh,pigment as P } from './atelier'
import {coast,shelf,tree,shrub,meadow,path,stairs,fence} from './land'
import {quay,lamppost,lantern,lifeRing,barrel,chest,coil} from './quay'
import {cottage,fresnel} from './buildings'
import {drift} from './drift'

const bone=0xffe6b3, pale=0xffefd2, worn=0xd7bb8d
const steel=0x344c5a, midnight=0x233a45, rust=0xa84d38, timber=0x865236
const cyan=0x73daff

function vertebra(f:number):V{
  return [-6.178+19.717*f,.618+1.003*sin(f*PI*1.426)+4.289*f**4,-1.023*f-.591*sin(f*TAU)]
}

/** The specimen is not a smooth hull. It has paired, tapering ribs, individually
 * separated vertebrae, a broad baleen skull and finger bones in the flippers. */
function specimen(a:IslandArt,p:V,yaw:number){
  const {g,q}=a
  g.at(p,yaw,()=>{
    const n=q===2?29:24
    for(let i=0;i<n;i++){
      const t=i/n
      const start=vertebra(t),end=vertebra((i+.873)/n)
      const v=.537-.32*t
      const s=.694-.483*t
      const k=mix(start,end,.544)
      g.silhouette(()=>g.tube(start,end,v,bone,7,v*.957,true))
      g.tube(start,mix(start,end,.171),v*1.141,pale,8,v*1.12,true)
      g.tube(up(k,.238*s),add(k,[.567*s,1.918*s,0]),.28*s,pale,5,.074*s,true)
      if(i%2===0||q){
        for(const z of [-1,1]){
          g.tube(k,add(k,[.071*s,-.184*s,z*1.497*s]),.256*s,worn,5,.138*s,true)
        }
      }
      if(i%5===0)g.glow(up(k,.186),1.948,.887,cyan,true)
    }
    for(let j=0;j<13;j++){
      const t=j/12,from=vertebra(.02+t*.474)
      const w=2.092+1.424*sin(t*PI*.925)-.274*t
      const h=4.274+.98*sin(t*PI*1.249)-1.916*t**3
      const x=.137+1.657*t
      for(const s of [-1,1]){
        const joints:V[]=[
          [0,0,s*.275],[.08,.185,s*w*.591],[x*.261,-.241,s*w*.893],
          [x*.537,-h*.308,s*w],[x*.756,-h*.701,s*w*.829],
          [x*.876,-h*.886,s*w*.564],[x,-h,s*w*(.147+t*.311)]
        ].map(t=>add(from,t as V))
        for(let k=1;k<joints.length;k++){
          const radius=.151-.036*t-.007*k
          g.silhouette(()=>g.tube(joints[k-1],joints[k],radius,k>3?bone:pale,5,radius-.011,k===joints.length-1),j%2)
        }
      }
    }
    g.oval([-3.774,-3.117,-.399],[2.209,.292,.792],bone,8,4)
    const skull=vertebra(0)
    g.oval(add(skull,[-.921,-.281,0]),[1.664,1.172,2.373],bone,10,5)
    g.oval(add(skull,[-.858,.356,0]),[1.629,.824,1.62],pale,10,5)
    const tips:V[]=[]
    for(const s of [-1,1]){
      const top:V[]=[],base:V[]=[],brow:V[]=[],jaw:V[]=[]
      for(let j=0;j<=9;j++){
        const t=j/9,x=-1.382-6.457*t
        const y=.449-1.424*t+.184*sin(PI*t)
        const w=2.009*(1-t**1.638)+.119
        top.push(add(skull,[x,y+.311*(1-t),s*.054]))
        brow.push(add(skull,[x,y-.083,s*w*.481]))
        base.push(add(skull,[x,y-.499*(1-.53*t),s*w]))
        jaw.push(add(skull,[x,-1.108-1.277*sin(t*PI*.471),s*(2.349*(1-t**2.119)+.143)]))
      }
      g.stitch(top,brow,pale,.961,1.103,false)
      g.stitch(brow,base,bone,.913,.941,false)
      g.rope(top,.135,pale,6)
      g.silhouette(()=>g.rope(base,.237,bone,6))
      for(let j=1;j<jaw.length;j++){
        const r=.341-.017*j
        g.silhouette(()=>g.tube(jaw[j-1],jaw[j],r,bone,7,r-.015))
      }
      tips.push(jaw.at(-1)!)
      g.tube(add(skull,[-.348,-1.39,s*1.81]),jaw[0],.376,bone,6,.321)
      g.oval(add(skull,[-1.141,-.038,s*1.958]),[.982,.722,.388],bone,9,5)
      g.oval(add(skull,[-1.311,-.136,s*2.234]),[.615,.448,.22],midnight,8,4)
      g.arc(add(skull,[-1.317,-.147,s*2.281]),.582,.089,pale,'z',12)
      g.paint('rune',()=>g.oval(add(skull,[-1.378,-.101,s*2.434]),[.244,.232,.102],0xc0e9ff,7,4))
      g.glow(add(skull,[-1.38,-.102,s*2.512]),1.453,.817,cyan,true)
      const shoulder=add(vertebra(.137),[-.374,-1.512,s*3.229])
      g.oval(shoulder,[1.021,1.096,.228],bone,7,4)
      const elbow=add(shoulder,[-.281,-1.232,s*1.349])
      const wrist=add(shoulder,[.674,-2.729,s*2.825])
      g.silhouette(()=>g.tube(shoulder,elbow,.329,bone,7,.273))
      for(const j of [-1,1]){
        g.silhouette(()=>g.tube(add(elbow,[j*.172,0,0]),add(wrist,[j*.304,0,0]),.169,bone,5,.133))
      }
      g.oval(wrist,[.489,.29,.37],worn,7,3)
      for(let j=-2;j<=2;j++){
        const base=add(wrist,[j*.152,-.106,0])
        const length=1-.091*Math.abs(j)
        const v:V=[1.44+j*.317,-1.217*length,s*(1.647-.308*Math.abs(j))]
        const m=add(base,mul(v,.56))
        g.tube(base,m,.114,bone,5,.084,true)
        g.tube(add(m,mul(v,.047)),add(base,v),.083,pale,4,.039,true)
      }
    }
    g.silhouette(()=>g.tube(tips[0],tips[1],.194,bone,6,.192,true))
    g.paint('rune',()=>{
      const nodes=Array.from({length:33},(_,i)=>up(vertebra(i/32),.036))
      g.rope(nodes,.096,0xd3eeff,5)
    })
    // Stainless suspension wires at the skull and along the backbone.
    for(const t of [0,.279,.588,.887]){
      const k=vertebra(t)
      for(const s of [-1,1]){
        g.silhouette(()=>g.tube(add(k,[0,-.137,s*.41]),[k[0],6.807,s*1.737],.038,steel,4))
      }
    }
    for(const s of [-1,1]){
      g.silhouette(()=>g.tube([-11.671,-1.606,s*1.86],[-11.841,6.814,s*1.727],.029,steel,4))
    }
    for(const t of [.123,.39,.658,.85]){
      g.glow(up(vertebra(t),.823),3.414,.519,cyan,true)
    }
  })
  const pulse=a.motion('whalesong',p,b=>{
    b.paint('rune',()=>{
      b.oval([0,0,0],[.286,.242,.232],0xd4fcff,6,4)
      for(let i=1;i<7;i++){
        const s=.237-.029*i
        b.oval([-i*.392,.116*sin(i),.09*i],[s,s,s],0xb6e6ff,6,3)
      }
    })
  })
  a.animate((t,_dt,_night,lit)=>{
    const f=a.kindleAge<0?(t*.177+.156)%1:Math.min(1,Math.max(0,(a.kindleAge-.432)/2.014))
    const [x,y,z]=vertebra(f)
    const offset=z+1.117
    pulse.position.set(p[0]+x*cos(yaw)+offset*sin(yaw),p[1]+y+1.303+.362*sin(f*9.428),p[2]-x*sin(yaw)+offset*cos(yaw))
    pulse.scale.setScalar(lit*Math.min(1,f*7,(1-f)*5))
    pulse.visible=lit>.01&&a.distance<175
  })
}

function gantry(a:IslandArt,p:V,yaw:number){
  const {g}=a
  g.at(p,yaw,()=>{
    for(const side of [-1,1])g.at([side*10.42,0,0],0,()=>{
      for(const s of [-1,1]){
        g.block([0,.301,s*3.433],[1.951,1.473,1.972],0x817c72)
        g.beam([0,.881,s*3.433],[0,16.563,s*1.832],.562,.736,steel)
        g.beam([-.387,1.026,s*3.433],[-.387,16.497,s*1.832],.118,.169,rust)
        g.beam([.387,1.026,s*3.433],[.387,16.497,s*1.832],.118,.169,rust)
        g.silhouette(()=>g.beam([0,13.532,s*2.106],[-side*3.783,16.718,s*1.772],.333,.353,timber))
      }
      for(let i=0;i<5;i++){
        const f=i/5
        const z=3.434-1.547*f
        g.block([0,1.175+3.028*i,0],[.964,.297,z*2+.329],P.board)
        g.beam([0,1.22+i*3.03,z],[0,4.25+3.03*i,-z+.233],.224,.234,steel)
        g.beam([0,1.22+i*3.03,-z],[0,4.25+3.03*i,z-.233],.224,.234,steel)
      }
      g.block([0,16.407,0],[1.833,.61,5.746],timber)
      g.block([0,16.811,0],[2.123,.198,6.042],P.oak)
      for(const s of [-1,1])lantern(g,[0,16.003,s*2.683],1.741,steel)
    })
    for(const side of [-1,1]){
      const z=side*1.755
      g.block([0,17.125,z],[26.241,.375,.329],steel)
      g.block([0,18.57,z],[26.441,.34,.391],P.ochre)
      for(let i=0;i<17;i++){
        const x=-12.756+i*1.499
        const y=i%2?18.55:17.125
        g.silhouette(()=>g.beam([x,y,z],[x+1.49,35.675-y,z],.151,.193,0xd69246),side>0?0:1)
      }
      g.tube([-13.118,17.401,z],[-13.118,19.617,z],.081,steel,5)
      g.tube([13.118,17.401,z],[13.118,19.617,z],.081,steel,5)
    }
    for(let i=-5;i<=5;i++)g.block([i*2.494,17.168,0],[.244,.195,3.453],steel)
    for(const x of [-12.411,-8.467,-2.734,4.036,9.144]){
      g.silhouette(()=>g.tube([x,16.92,1.824],[x,16.437,1.824],.046,P.brass,5))
      g.cyl([x,16.218,1.824],.468,.337,steel,8,.169)
      g.paint('window',()=>g.cyl([x,16.113,1.824],.402,.127,0xffffff,9))
      g.glow([x,16.003,1.824],3.176,.64,0x8bd8ff)
    }
    g.block([10.311,19.161,0],[4.141,.538,4.305],P.board)
    g.cyl([10.311,19.334,0],1.953,.578,steel,14,1.671)
    g.cyl([10.311,19.81,0],1.847,.216,P.ochre,14)
  })
  fresnel(a,add(p,[10.311*cos(yaw),21.224,-10.311*sin(yaw)]),.721,0xe89d43)
}

function slipway(a:IslandArt,p:V,yaw:number){
  const {g}=a
  g.at(p,yaw,()=>{
    g.shade([0,0,0],7.434,3.901,.683)
    for(const x of [-3.954,-1.327,1.316,3.923]){
      g.silhouette(()=>g.block([x,.36,0],[.448,.731,4.643],P.timber))
      for(const s of [-1,1])g.beam([x,.534,s*2.275],[x,2.245,s*1.318],.158,.219,P.oak)
    }
    g.block([0,.961,0],[11.511,.388,.348],P.timber)
    const n=10
    for(const s of [-1,1]){
      const rails:V[][]=[[],[],[],[]]
      for(let i=0;i<=n;i++){
        const x=-5.75+11.5*i/n,y=.714+.824*(2*i/n-1)**2,w=(.286+1.676*sin(PI*i/n))*s
        const spine:V[]=[[x,y,0],[x,y+.38,w*.536],[x,y+1.08,w*.917],[x,y+2.34,w]]
        g.rope(spine,.116,P.oak,5)
        spine.forEach((j,k)=>rails[k].push(j))
      }
      g.stitch(rails[0],rails[1],P.timber,.754,.931,false)
      g.stitch(rails[1],rails[2],0xac4d37,.88,.989,false)
      g.rope(rails[2],.107,P.ivory)
      g.rope(rails[3],.104,timber)
    }
    g.block([-5.776,2.697,0],[.246,3.348,.531],P.timber)
    lifeRing(g,[3.037,1.85,1.772],.529)
  })
}

export function whale(a:IslandArt){
  const {g}=a
  coast(a,0x7b936a,0x728287)
  shelf(a,[.0,3.781,-3.172],17.72,11.69,{foot:1.45,grass:0x9b9680,stone:0x7d7e79,rough:.063})
  const centre:V=[.423,3.78,-2.118], yaw=.168
  gantry(a,centre,yaw)
  specimen(a,up(centre,10.19),yaw)
  cottage(a,[-7.589,2.685,-11.62],2.729,{width:9.028,depth:6.281,roof:0x455867,trim:steel,wall:0xc59a70,chimney:false,simple:true,pitch:2.147})
  cottage(a,[5.874,2.685,-12.283],3.426,{width:8.572,depth:5.921,roof:0x9e442b,trim:midnight,wall:0xedc79b,simple:true,pitch:1.839})
  cottage(a,[12.529,2.682,6.468],-.389,{width:7.521,depth:5.753,roof:0x416075,trim:rust,wall:0xeaac75,porch:true,stories:2,smoke:true})
  g.at([15.339,2.564,-6.093],0,()=>{
    g.cyl([0,-.328,0],2.376,5.123,steel,12,1.978)
    g.cyl([0,4.467,0],2.198,.561,P.ochre,12)
    g.lathe([0,5.01,0],[[0,1.824],[1.191,1.161],[3.658,1.04],[5.483,.993],[7.021,.942],[7.51,1.072]],[steel,rust,P.ivory,rust,midnight],12)
    g.cyl([0,12.506,0],.917,.044,midnight,10)
  })
  slipway(a,[-9.424,2.683,8.998],-.214)
  stairs(g,[.0,2.722,9.73],[.149,3.894,7.487],2.851,P.oak,P.timber)
  path(g,[[0,2.65,18.331],[0,2.65,9.73]],2.413,0xa88a65)
  path(g,[[1.126,2.691,11.112],[6.421,2.696,10.83],[10.62,2.687,9.527]],2.039,0xb3946e)
  g.block([.321,3.542,5.918],[3.574,.728,3.243],P.board)
  g.block([.231,3.568,-1.341],[18.847,.663,8.881],P.board)
  for(let i=0;i<18;i++)g.block([.248,3.951,-5.482+i*.498],[18.943,.117,.481],sh(P.oak,1+.048*cos(i*2.603)))
  for(const [x,z,y] of [[-3.211,4.148,3.815],[-2.467,11.617,2.678],[6.622,10.73,2.664],[-12.684,7.442,2.681],[11.017,10.819,2.637]]){
    barrel(g,[x,y,z],1.097)
    chest(g,[x-1.132,y,z-.19],1.082)
    if(a.q)coil(g,[x+.16,y,z+.928],.354)
  }
  // The small iron case waits underneath the ribs, exactly where the letter describes.
  g.block([.041,4.213,2.873],[1.554,.443,.844],0x385867)
  g.block([.041,4.469,2.873],[1.602,.123,.876],0x91583f)
  g.block([.041,4.351,3.331],[.214,.269,.082],P.gold)
  for(let i=0;i<8;i++)g.tube([4.124,2.918+.482*Math.floor(i/3),7.314+i%3*.552],[9.021,2.918+.482*Math.floor(i/3),7.314+i%3*.552],.268,P.board,7,.268,true)
  for(const [x,y,z,h] of [[-15.924,2.624,1.486,7.916],[-15.337,2.522,-2.769,6.376],[-12.732,2.491,-10.913,7.011],
    [16.646,2.588,1.696,5.887],[14.231,2.639,10.847,4.621],[-1.997,2.48,-16.244,5.819]]){
    tree(a,[x,y,z],h,'pine')
  }
  for(const [x,z] of [[-11.484,11.663],[-14.918,6.903],[13.72,10.329],[6.613,12.502],[9.614,11.847]])shrub(a,[x,2.643,z],1.124)
  meadow(a,[4.886,2.644,13.31],3.239,1.735,62)
  meadow(a,[-5.792,2.643,12.931],3.113,1.378,49)
  lamppost(g,[2.243,2.645,14.359],1.331,steel)
  lamppost(g,[-2.003,2.692,9.901],1.103,steel)
  lamppost(g,[-13.641,2.612,10.64],1.292,steel)
  lamppost(g,[5.169,2.676,9.996],1.144,steel)
  fence(g,[[-12.717,2.661,12.333],[-9.049,2.66,13.942],[-3.669,2.652,13.991]],timber)
  drift(a,[[-5.168,11.042,1.612],[1.784,10.347,.879],[6.532,12.041,-1.564]],71,[0x57b9de,0x96deff,0xe6ffff],.154,'rise',2.896)
  quay(a)
}
