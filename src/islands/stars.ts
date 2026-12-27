import {type V,type C,type Brush,IslandArt,PI,TAU,add,up,polar,sin,cos,pigment as P,sh} from './atelier'
import {coast,shelf,crag,tree,shrub,meadow,path,stairs,fence} from './land'
import {quay,lamppost,lantern} from './quay'
import {cottage} from './buildings'
import {drift} from './drift'

const navy=0x344d72, trim=0x244465, ivory=0xd9e1d9, blue=0x607da2, gold=0xd5984e

export function star(g:Brush,p:V,r:number,c:C,inner=.366,points=4){
  const rim=Array.from({length:points*2},(_,j)=>{
    const t=j*PI/points
    const radius=(j%2?inner:1)*r
    return add(p,[cos(t)*radius,sin(t)*radius,0])
  })
  g.lid(rim,add(p,[0,0,r*.206]),c,.79,1.133)
  g.lid(rim.reverse(),add(p,[0,0,-r*.206]),c,.761,1.061)
}

function barrel(a:IslandArt,p:V,r:number,h:number){
  const {g}=a
  const n=20
  g.shade(p,r*1.401,r*1.406,.732)
  g.at(p,0,()=>{
    g.lathe([0,0,0],[[-.974,r*1.146],[.266,r*1.146],[.584,r*1.088],[.785,r*1.061],[h-.928,r*1.007],[h-.751,r*1.058],[h-.452,r*1.093],[h-.169,r*1.071],[h,r]],
      [navy,ivory,gold,navy,gold,trim,ivory,trim],n)
    for(let i=0;i<n;i++){
      const t=TAU*(i+.5)/n
      const port=polar(t,r*1.026,h*.486)
      g.at(port,t,()=>{
        const w=.204*r
        g.block([0,0,.036],[w*.931,h*.473,.286],trim)
        g.tube([0,h*.232,-.157],[0,h*.232,.169],w*.462,trim,9,w*.462,true)
        g.paint('window',()=>{
          g.block([0,0,.198],[w*.717,h*.427,.086],0xe9d1ff)
          g.tube([0,h*.209,.196],[0,h*.209,.259],w*.358,0xe9d1ff,9,w*.358,true)
        })
        g.block([0,.059*h,.261],[.077,h*.562,.093],gold)
        g.block([0,.038*h,.263],[w*.759,.117,.091],gold)
        g.block([0,-.238*h,.217],[w*1.02,.148,.396],ivory)
        if(i%3===1)g.glow([0,0,.321],.336*r,.521,0xffb767)
      })
      g.at(polar(t-PI/n,r*1.039,.699),t-PI/n,()=>{
        g.block([0,(h-1.5)/2,0],[.263,h-1.52,.331],ivory)
        g.block([0,h-1.697,0],[.47,.251,.479],P.gold)
        g.block([0,.205,0],[.433,.421,.492],P.gold)
      })
    }
    g.cyl([0,h-.173,0],r*1.012,.184,midnight,20)
  })
}
const midnight=0x16273d

/** The observatory rolls on a full azimuth bearing. Two separate shell sectors
 * leave an actual meridian slit wide enough for the independently pitched scope. */
function observatory(a:IslandArt,p:V){
  const {g,q}=a
  const R=7.256, h=7.738
  barrel(a,p,R,h)
  g.at(p,0,()=>{
    g.block([0,2.809,7.54],[3.632,5.617,.946],trim)
    g.block([0,2.565,8.034],[2.941,5.141,.187],0x936049)
    g.block([0,5.012,8.055],[3.989,.268,.646],gold)
    g.block([0,2.581,8.163],[.095,5.004,.071],gold)
    g.tube([0,4.995,7.363],[0,4.995,8.241],1.816,trim,18,1.816,true)
    star(g,[0,5.069,8.324],1.121,P.lightGold)
    for(const s of [-1,1]){
      g.block([s*1.616,2.633,8.198],[.226,5.286,.166],ivory)
      lantern(g,[s*1.394,3.224,8.362],1.247,trim)
    }
    g.cyl([0,h+.038,0],R*1.035,.217,gold,24)
  })
  const centre=up(p,h+.312)
  const dome=a.motion('meridian dome',centre,b=>{
    const slots=q?14:10
    const arcs=q?16:12
    for(const side of [-1,1]){
      const point=(t:number,j:number):V=>{
        const f=.252+(PI*.5-.252)*t
        const r=R*cos(f)
        const angle=j*PI
        return [R*sin(f)*side,r*sin(angle),r*cos(angle)]
      }
      for(let i=0;i<slots;i++){
        const f=i/slots
        for(let j=0;j<arcs;j++){
          const left=point(f,j/arcs),right=point(f,(j+1)/arcs)
          const back=point((i+1)/slots,(j+1)/arcs),front=point((i+1)/slots,j/arcs)
          b.quad(left,right,back,front,sh(ivory,1+.037*cos(i*4.72)))
          if(i===0)b.tube(left,right,.198,gold,6)
          if(j%4===0)b.tube(left,front,.057,blue,4)
          if(i%4===2)b.tube(left,right,.041,blue,4)
        }
      }
      b.block([side*1.786,.57,0],[.24,1.185,R*1.953],trim)
      b.block([side*1.366,.739,0],[.104,1.513,4.162],gold)
    }
    b.arc([0,.129,0],R,.186,trim,'y',24)
    b.cyl([0,-.079,0],R-.281,.121,midnight,24)
    b.cyl([0,0,0],1.264,2.596,navy,10,.882)
    b.tube([-1.742,2.496,0],[1.745,2.496,0],.672,P.gold,10,.624,true)
  })
  const scope=a.motion('brass refractor',up(centre,2.496),b=>{
    b.tube([0,0,-1.981],[0,0,11.864],.749,navy,18,1.228,true)
    b.tube([0,0,8.364],[0,0,12.068],1.254,0xc38a4f,18,1.366,true)
    b.tube([0,0,11.307],[0,0,12.292],1.482,trim,18,1.488,true)
    b.tube([0,0,12.207],[0,0,12.583],1.527,P.gold,18,1.545,true)
    b.tube([0,0,12.571],[0,0,12.632],1.273,midnight,18,1.263,true)
    b.paint('rune',()=>b.oval([0,0,12.603],[1.173,1.173,.18],0x95b2f3,14,7))
    for(const [z,r] of [[1.217,.958],[3.441,1.071],[6.341,1.195],[8.512,1.393],[10.512,1.471]]){
      b.tube([0,0,z],[0,0,z+.189],r,P.gold,16,r,true)
    }
    for(const s of [-1,1]){
      b.tube([s*.926,0,1.214],[s*1.273,0,8.587],.086,0xb0743d,5)
    }
    b.tube([0,.992,7.222],[0,1.622,7.222],.16,trim,6)
    b.tube([0,1.611,6.341],[0,1.611,9.617],.239,navy,10,.372,true)
    b.tube([0,1.611,9.421],[0,1.611,9.677],.384,P.gold,10,.397,true)
  })
  scope.rotation.order='YXZ'
  a.animate((time,_dt,_n,lit)=>{
    const k=a.kindleAge
    const seek=k<0?0:.248*sin(Math.min(PI,k*.914))*(.638+.362*cos(k*4.9))
    const yaw=-1.073+.134*sin(time*.216)-.19*lit+seek
    dome.rotation.y=yaw
    scope.rotation.y=yaw
    scope.rotation.x=-.519-.109*sin(time*.584)-.206*lit-.63*seek
  })
}

function orrery(a:IslandArt,p:V){
  const {g}=a
  g.at(p,0,()=>{
    g.shade([0,0,0],4.988,4.983)
    g.lathe([0,0,0],[[-.583,3.852],[.397,3.763],[.556,3.564],[.94,3.339],[3.823,2.938],[4.163,3.521],[4.618,3.734],[5.043,3.181],[5.374,1.771],[6.448,.666]],
      [navy,ivory,gold,blue,trim,gold,navy,trim,gold],14)
    for(let i=0;i<12;i++){
      const t=i*TAU/12
      g.cyl(polar(t,3.164,.652),.141,3.421,ivory,6,.126)
      g.at(polar(t+PI/12,3.085,2.429),t+PI/12,()=>{
        g.paint('window',()=>g.block([0,0,0],[.791,1.916,.196],0xf8e4ff))
        g.block([0,0,.127],[.094,2.054,.071],gold)
      })
    }
    for(const s of [-1,1])g.silhouette(()=>g.beam([s*2.269,4.711,0],[s*4.363,9.962,0],.308,.319,trim))
    g.tube([-4.652,10.233,0],[4.652,10.233,0],.187,P.brass,8)
    g.silhouette(()=>g.arc([0,10.238,0],4.466,.129,gold,'z',36))
    for(let j=0;j<24;j++){
      const t=TAU*j/24
      g.tube([4.371*cos(t),10.238+4.371*sin(t),0],[4.781*cos(t),10.238+4.781*sin(t),0],.063,P.gold,4)
    }
    star(g,[0,15.137,0],.848,P.gold)
  })
  const anchor=up(p,10.239)
  a.lamp.set(...anchor)
  g.paint('beacon',()=>g.oval(anchor,[1.134,1.134,1.134],0xfff1da,14,8))
  const tilt=a.motion('orbit of the moon',anchor,b=>{
    b.silhouette(()=>b.arc([0,0,0],3.746,.116,P.lightGold,'y',30),1)
    b.oval([3.743,0,0],[.694,.694,.694],ivory,9,5)
    b.arc([3.743,0,0],.814,.044,gold,'y',16)
    b.oval([-3.742,0,0],[.314,.314,.314],P.gold,8,4)
  })
  const dial=a.motion('orbit of Venus',anchor,b=>{
    b.silhouette(()=>b.arc([0,0,0],2.803,.104,ivory,'x',24),1)
    b.arc([0,0,0],2.455,.089,gold,'z',22)
    b.oval([0,0,2.798],[.476,.476,.476],0xc097af,8,5)
    b.oval([0,-2.417,0],[.267,.267,.267],P.gold,7,3)
    b.paint('rune',()=>b.arc([0,0,0],1.561,.063,0xebcdff,'y',21))
  })
  a.animate((t,_dt,_night,lit)=>{
    tilt.rotation.set(.463,.17*t+.3*lit,.72+.178*sin(.239*t),'ZXY')
    dial.rotation.set(.178*t,.27*t+.79*lit,.872)
    if(a.kindleAge>=0){
      const f=Math.min(1,a.kindleAge/2.653)
      const turn=TAU*f*f*(3-2*f)
      tilt.rotation.y+=turn
      dial.rotation.x-=turn
    }
  })
}

export function stars(a:IslandArt){
  const {g}=a
  coast(a,0x728c78,0x757e8c)
  shelf(a,[-3.271,6.385,-2.964],14.113,12.776,{foot:1.287,grass:0x879780,stone:0x737d8b,rim:0x88939c})
  shelf(a,[-3.623,11.291,-3.881],10.178,10.661,{foot:4.962,grass:0x828c88,stone:0x798591,rim:0xb3ab95})
  shelf(a,[9.158,6.618,3.162],6.792,7.821,{foot:1.754,grass:0x82a27c,stone:0x677584,rim:0x978f8d})
  for(const [x,z,w,h] of [[-14.937,3.562,3.387,3.937],[-10.584,6.351,3.774,4.312],[-12.324,-10.743,4.317,5.137],
    [2.467,-12.742,3.841,5.098],[6.231,-8.562,3.695,5.532],[15.119,2.073,2.328,3.173]]){
    crag(a,[x,4.563,z],[w,h,w*.831],0x798491,0x647e64,false,7)
  }
  observatory(a,[-3.719,11.327,-3.968])
  orrery(a,[9.112,6.634,3.017])
  cottage(a,[-10.386,2.638,8.183],.309,{width:6.713,depth:4.239,roof:navy,wall:0xc8bea0,trim:trim,porch:true,chimney:false})
  stairs(g,[.141,2.714,14.911],[.018,6.587,11.462],2.467,0xb1a389,ivory)
  g.block([-1.513,4.481,10.284],[5.791,4.052,2.202],navy)
  g.block([-1.513,6.567,10.284],[5.811,.165,2.232],ivory)
  stairs(g,[-3.012,6.653,11.149],[-3.717,11.421,7.481],2.878,0xc2ad8e,ivory,.297)
  g.block([-3.747,10.793,5.792],[3.588,1.307,3.531],ivory)
  for(const x of [-3.967,-2.092,-.121,1.038])g.block([x,4.432,11.387],[.293,4.277,.245],blue)
  stairs(g,[3.288,2.683,12.943],[7.941,6.683,8.664],1.918,0xa59689,navy)
  path(g,[[.715,2.65,15.311],[1.831,2.65,13.741],[4.841,2.65,11.748]],1.826,0xac9679)
  fence(g,[[6.761,6.626,7.229],[10.824,6.657,7.329],[13.625,6.418,5.461]],ivory)
  lamppost(g,[1.603,2.61,13.736],1.056,trim)
  lamppost(g,[-4.353,6.584,9.662],1.104,trim)
  lamppost(g,[6.402,6.554,8.234],1.154,trim)
  for(const [x,y,z,h] of [[-6.485,6.38,6.697,4.682],[-5.771,6.398,7.661,5.291],[-15.931,2.641,6.413,5.761],
    [-14.523,2.546,8.231,4.544],[15.916,2.641,7.031,6.651],[13.344,2.714,9.343,4.711],
    [10.327,2.435,-10.348,8.669],[13.439,2.545,-7.338,7.89],[-6.447,2.39,-14.646,6.829],[-8.611,2.447,-14.214,5.659],
    [1.716,6.305,7.717,5.451],[2.881,6.191,7.182,4.381]]){
    tree(a,[x,y,z],h,'fir',0x436a67)
  }
  for(const [x,z] of [[-10.264,11.192],[-7.843,11.448],[-4.024,12.063],[-2.131,13.387],[7.563,12.181],[11.229,10.886]])shrub(a,[x,2.645,z],1.328)
  meadow(a,[-4.891,2.649,12.179],2.848,1.446,61,[0xb895ce,0xd3b5db,0xffedb4])
  meadow(a,[6.448,2.649,12.049],2.946,1.583,51,[0xaf98cc,0x677cc1,0xfff6c7])
  drift(a,[[7.284,12.415,2.741],[10.642,15.027,4.176]],55,[0xf6d69c,0xd6c3ff,0xefe9ff],.198,'rise',4.17)
  quay(a)
}
