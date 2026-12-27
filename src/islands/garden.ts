import { type V, IslandArt, PI,TAU,add,polar,up,sin,cos,pigment as P} from './atelier'
import {coast,shelf,tree,shrub,meadow,path,stairs,fence} from './land'
import {quay,lamppost,lantern} from './quay'
import {cottage} from './buildings'
import {drift} from './drift'
import {rosette} from './botany'
import {Ground} from './coating'
import {smooth} from '../core/math'

const frames=0x347871,light=0xe8e5bb,copper=0xbc8551
const pinks=[0xffc7b5,0xff928f,0xf87284,0xfac4d4,0xffd5c6,0xf3a8b5]
const darks=[0xf57082,0xd76179,0xf77886,0xd85d79]
const greens=[0x448053,0x427b53,0x6a9352,0x6e9843]

function bloom(a:IslandArt,p:V){
  const {g}=a
  const sphere=up(p,1.632)
  a.lamp.set(...sphere)
  g.cyl(up(p,-1.693),1.738,1.537,frames,14,1.324)
  g.cyl(up(p,-.274),1.628,.387,P.gold,14,1.884)
  g.cyl(up(p,-.035),.408,1.657,P.brass,10,.197)
  g.paint('beacon',()=>g.oval(sphere,[1.278,1.432,1.278],0xfff3d2,14,7))
  g.arc(sphere,1.316,.067,P.gold,'y',18)
  for(let i=0;i<6;i++){
    const t=TAU*i/6
    const node=a.motion('sea thrift petal',add(p,polar(t,.688)),b=>{
      const strips:V[][]=[[],[],[],[],[]]
      for(let j=0;j<=6;j++){
        const f=j/6
        const r=sin(f*PI)**.73
        for(let k=-2;k<=2;k++){
          const u=k*.5
          strips[k+2].push([r*1.122*u,f*3.758,.556*f+.621*sin(f*PI)+.334*r*(1-u*u)])
        }
      }
      for(let k=1;k<strips.length;k++){
        b.stitch(strips[k-1],strips[k],k===2||k===3?0xffb39e:0xf66d80,.853,1.13,false)
      }
      b.rope(strips[0],.052,P.gold,4)
      b.rope(strips[4],.052,P.gold,4)
      b.rope(strips[2],.042,0xffdfac,4)
    })
    node.rotation.order='YXZ'; node.rotation.y=t
    a.animate((time,_dt,_night,lit)=>{
      const k=a.kindleAge-.078*(i%3)
      const opening=a.kindleAge<0?lit:smooth((k-.154)/.954)
      const release=a.kindleAge<0?0:.139*sin(Math.min(PI,Math.max(0,(k-.789)*3.48)))
      node.rotation.x=.076+.88*opening+release+.037*sin(time*1.281+t)
    })
  }
}

function conservatory(a:IslandArt,p:V){
  const {g,q}=a
  const n=q?20:16
  g.at(p,.0,()=>{
    g.shade([0,0,0],8.949,9.125,.696)
    g.lathe([0,0,0],[[-.44,7.511],[.172,7.5],[.389,7.349],[.739,7.312],[1.146,7.194],[1.316,7.281]],
      [0xaa9979,P.ivory,0xc07850,0xc88457,light],n)
    const profile:[number,number][]=[[1.308,7.073],[5.927,7.071],[6.403,7.42],[7.547,7.143],[9.373,6.637],[10.998,5.512],[12.41,3.731],[13.487,1.695]]
    g.paint('glass',()=>{
      g.lathe([0,0,0],profile,[0xb9f4ee,0x91c7c3,0x96e4e2,0xa3eadc,0x94dbda,0xaceada,0xb8f6ec],n,false)
    })
    for(let i=0;i<n;i++){
      const t=i*TAU/n
      const line=profile.map(([h,r])=>polar(t,r+.045,h))
      g.silhouette(()=>g.rope(line,i%2?.081:.128,i%2?frames:light,6),i%2?2:(i%4?1:0))
      g.cyl(polar(t,7.104,1.177),.181,.686,light,6,.134)
      g.cyl(polar(t,7.104,5.494),.151,.519,P.brass,6,.207)
      if(q||i%2===0){
        const t1=(i+1)*TAU/n
        g.rope([polar(t,7.069,4.156),polar(t+.26*TAU/n,7.006,5.069),polar(t+.5*TAU/n,7.035,5.628),polar(t+.74*TAU/n,7.006,5.069),polar(t1,7.069,4.156)],.074,frames,4)
      }
    }
    for(let j=1;j<profile.length;j++){
      const [h,r]=profile[j]
      g.silhouette(()=>g.arc([0,h,0],r+.027,j===2?.186:.087,j===2?light:frames,'y',n),j%2)
    }
    g.arc([0,3.241,0],7.121,.082,frames,'y',n)
    g.arc([0,6.171,0],7.251,.123,copper,'y',n)
    for(let i=0;i<8;i++){
      const t=TAU*i/8
      const s=1.091+.337*cos(i*2.48)
      const pt=polar(t,4.728,1.211)
      g.tube(pt,polar(t,4.914,4.538*s),.181,P.timber,5,.063)
      g.oval(polar(t,4.893,4.651*s),[1.832,1.441,1.943],pinks[i%pinks.length],7,4)
      g.paint('lantern',()=>g.oval(polar(t,5.217,2.756),[.214,.316,.214],0xffdddd,6,3))
      g.glow(polar(t,5.591,2.73),2.362,.894,0xff7e7a)
    }
    g.tube([0,0,0],[-.531,9.758,0],.592,0x765140,8,.192)
    for(let i=0;i<10;i++){
      const t=i*2.243
      const tip=polar(t,2.787-.122*i,7.063+i*.459)
      g.tube([-.4,5.814+i*.238,0],tip,.241,0x7d6e43,5,.081)
      g.oval(tip,[2.223,1.593,2.04],pinks[i%pinks.length],8,4)
    }
    // Arched entrance and transom rosette.
    g.block([0,2.334,7.053],[4.513,4.944,1.578],frames)
    g.paint('window',()=>g.block([0,2.279,7.872],[3.692,4.222,.119],0xffddab))
    for(const s of [-1,1]){
      g.block([s*2.094,2.317,7.923],[.319,5.239,.303],light)
      g.block([s*.837,2.336,7.966],[.127,4.693,.232],frames)
      g.oval([s*.206,1.911,8.159],[.099,.124,.109],P.gold,6,4)
      g.block([s*2.117,4.953,7.876],[.613,.291,.639],P.gold)
      lantern(g,[s*1.992,3.959,8.271],1.018,frames)
    }
    for(const y of [.467,1.462,3.129,4.72])g.block([0,y,7.956],[4.415,.145,.331],light)
    g.block([0,2.327,7.959],[.168,4.826,.261],frames)
    g.tube([0,4.851,6.76],[0,4.851,7.955],2.295,frames,18,2.288,true)
    g.tube([0,4.851,7.912],[0,4.851,8.032],1.926,0x5fa591,18,1.926,true)
    g.arc([0,4.851,8.032],2.134,.168,light,'z',15,0,PI,6)
    for(let i=1;i<6;i++){
      const t=i*PI/6
      g.tube([0,4.842,8.071],[1.964*cos(t),4.842+1.964*sin(t),8.049],.063,copper,6)
    }
    g.block([0,4.854,8.096],[4.417,.183,.296],P.gold)
    g.tube([0,4.881,8.093],[0,4.881,8.242],.571,0xffbd87,10,.55,true)
  })
  bloom(a,up(p,14.422))
}

function flowerBed(a:IslandArt,p:V,w:number,d:number,yaw:number){
  const {g,dice:rng,q}=a
  g.at(p,yaw,()=>{
    g.block([0,-.011,0],[w,.394,d],0x946342)
    for(const s of [-1,1]){
      g.block([s*w/2,.128,0],[.103,.345,d+.093],0xc48a68)
      g.block([0,.128,s*d/2],[w,.345,.107],0xb47754)
    }
    g.block([0,.313,0],[w-.122,.309,d-.129],0x75944e)
    g.block([0,.491,0],[w-.214,.137,d-.221],0xe67f91)
    const n=Math.round(w*d*(q===2?3.661:2.071))
    g.detail(2,()=>{
    for(let i=0;i<n;i++){
      const x=rng.range(-w*.499,w*.499),z=rng.range(-d*.5,d*.5)
      const h=rng.range(.276,.831),c=rng.pick(rng.yes(.644)?pinks:darks)
      const s=rng.range(.166,.327)
      g.surface(Ground.Foliage,()=>g.oval([x,h*.547,z],[.41,.363,.431],rng.pick(greens),5,3))
      g.surface(Ground.Blossom,()=>g.oval([x,h+.209,z],[s,s*.593,s],c,5,3))
      if(q)g.detail(3,()=>g.at([x,h+.209+s*.573,z+.036],[.347+.382*sin(i*2.43),0,.286*cos(i*2.38)],()=>{
        rosette(g,[0,0,0],s*1.283,i%3?0xffb5ba:0xffd7c9,i*2.39)
        g.tri([-.04,.032,-.046],[.049,.033,-.058],[0,.118,.035],0xffe5a6)
      }))
    }
    })
  })
}

export function garden(a:IslandArt){
  const {g}=a
  coast(a,0x7aab5f,0x998878)
  shelf(a,[.123,5.171,-4.124],10.721,10.694,{foot:2.038,grass:0x86ad52,stone:0xb5967d,rough:.082,landing:5.342})
  conservatory(a,[.135,5.183,-4.146])
  stairs(g,[.02,2.697,9.326],[.138,5.295,5.636],3.731,0xc78b72,P.ivory)
  g.block([.135,4.933,4.834],[3.953,.729,2.089],0xd6ad85)
  path(g,[[.02,2.65,15.028],[0,2.65,11.881],[0,2.65,8.742]],2.544,0xceac79)
  cottage(a,[-10.226,2.677,4.023],.207,{width:5.124,depth:4.22,roof:0xb44455,wall:0xffe3bb,trim:frames,porch:true,chimney:false})
  cottage(a,[9.739,2.651,-7.517],1.043,{width:5.177,depth:4.263,roof:0xb96a60,trim:frames,simple:true,chimney:false})
  for(const [x,y,z,h] of [[-12.133,2.628,-1.475,9.723],[-9.044,2.611,-8.049,7.382],
    [10.586,2.61,2.128,9.746],[12.693,2.579,5.879,5.157],[6.954,2.674,5.862,6.141],
    [-6.409,2.876,5.857,5.63],[-9.712,2.64,8.634,3.792],[9.128,2.618,9.722,3.622],
    [-5.224,2.61,-12.083,6.456],[4.745,2.62,-12.541,7.517]]){
    tree(a,[x,y,z],h,'blossom')
  }
  for(const z of [7.413,9.738,12.078]){
    const w=z<11?5.61:4.703
    for(const s of [-1,1]){
      flowerBed(a,[s*(w*.5+1.939),2.673,z],w,1.854,s*.093)
    }
  }
  for(const s of [-1,1]){
    fence(g,[[s*1.89,2.65,13.544],[s*4.934,2.634,13.514],[s*7.057,2.61,12.447]],P.ivory,.574)
    lamppost(g,[s*2.016,2.662,13.139],1.049,frames)
    lamppost(g,[s*2.431,2.651,8.95],1.228,frames)
  }
  for(const [x,z] of [[-12.157,7.403],[-7.885,5.569],[-5.173,4.657],[7.453,3.688],[9.435,5.046],[11.037,-.491],[8.033,7.853]]){
    shrub(a,[x,2.648,z],1.029)
  }
  meadow(a,[-4.066,2.641,13.522],2.339,1.133,64,pinks)
  meadow(a,[4.291,2.638,13.43],2.538,1.127,71,pinks)
  // A wrought trellis and small climbing roses flank the landing.
  for(const z of [9.311,10.641]){
    g.silhouette(()=>g.arc([0,4.812,z],1.833,.083,frames,'z',13,0,PI,5))
    for(const s of [-1,1])g.silhouette(()=>g.cyl([s*1.834,2.612,z],.091,2.225,frames,6))
  }
  for(let i=0;i<10;i++){
    const t=i*PI/9
    const p:V=[1.837*cos(t),4.814+1.837*sin(t),9.213]
    g.silhouette(()=>g.tube(p,add(p,[0,0,1.545]),.056,frames,5),1)
    for(let j=0;j<4;j++){
      const q=add(p,[a.dice.range(-.214,.215),a.dice.range(-.264,.161),a.dice.range(.017,1.444)])
      g.surface(Ground.Foliage,()=>g.oval(q,[.394,.272,.332],a.dice.pick(greens),5,3))
      g.surface(Ground.Blossom,()=>g.oval(add(q,[.117,.153,.163]),[.197,.154,.116],a.dice.pick(pinks),5,3))
      g.detail(3,()=>g.at(add(q,[.117,.153,.324]),[1.143+.146*sin(i+j),.127*cos(i*2.41),0],()=>{
        rosette(g,[0,0,0],.254,(i+j)%3===0?0xffd3b9:0xfa7b84,t+.43*j)
        rosette(g,[0,.032,0],.147,(i+j)%3===0?0xfcab91:0xffbdc5,t+.43*j+.53)
        g.oval([0,.067,0],[.054,.041,.054],0xffdc64,6,3)
      }))
    }
  }
  drift(a,[[-8.314,10.94,3.433],[11.56,10.82,4.212],[6.274,9.016,11.292],[1.251,18.926,1.118]],177,pinks,.197)
  quay(a)
}
