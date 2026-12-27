import { type V, IslandArt, TAU, PI, add, polar, sin, sh, pigment as P } from './atelier'
import { coast, shelf, path, fence, shrub, tree, stairs, meadow } from './land'
import { windowBay, cottage, fresnel } from './buildings'
import { quay, barrel, chest, lamppost, bunting } from './quay'
import {smooth} from '../core/math'
import {rotorTargets} from '../puzzles/logic'
import {gust} from './kindle/rhythm'

/** Tensioned canvas on a timber spine. Only the spar assembly turns. */
function windmill(a:IslandArt,p:V,yaw:number,s:number,main=false){
  const {g,q}=a
  const n=q?16:12
  const dark=0x69412e, cap=main?0x356672:0xa65038
  const trim=main?0x2d787e:P.red
  const deck=4.287*s
  g.at(p,yaw,()=>{
    g.shade([0,0,0],5.73*s,5.72*s,.72)
    g.lathe([0,0,0],[[-.57*s,4.11*s],[.49*s,4.02*s],[.691*s,3.904*s],[3.885*s,3.694*s],[4.17*s,3.727*s]],
      [0x8c806c,P.ivory,0xb57e5b,0x90603f],n)
    g.cyl([0,4.1*s,0],3.63*s,8.52*s,P.ivory,n,2.438*s)
    g.cyl([0,11.972*s,0],2.681*s,.45*s,dark,n)
    g.cyl([0,12.373*s,0],2.652*s,.26*s,P.gold,n)
    g.lathe([0,0,0],[[12.526*s,3.125*s],[12.916*s,2.894*s],[13.742*s,2.53*s],[14.544*s,1.644*s],[14.972*s,1.146*s]],cap,n)
    for(let i=0;i<8;i++){
      const t=i*TAU/8
      g.rope([polar(t,3.133*s,12.543*s),polar(t,2.906*s,12.941*s),polar(t,2.553*s,13.761*s),polar(t,1.672*s,14.559*s),polar(t,1.132*s,15.008*s)],.069*s,sh(cap,.72))
    }
    if(!main){
      g.cyl([0,14.956*s,0],1.212*s,.891*s,P.ochre,n,.142*s)
      g.oval([0,15.957*s,0],[.319*s,.319*s,.319*s],P.gold,6,4)
    }
    g.block([0,1.638*s,3.892*s],[2.027*s,3.411*s,.368*s],P.ivory)
    g.block([0,1.493*s,4.115*s],[1.735*s,3.093*s,.134*s],trim)
    g.block([0,1.518*s,4.186*s],[.093*s,3.071*s,.085*s],dark)
    for(const y of [.42,2.23])g.block([0,y*s,4.223*s],[1.767*s,.129*s,.096*s],dark)
    g.block([0,.071*s,4.346*s],[2.473*s,.291*s,.571*s],P.stone)
    for(let i=0;i<8;i++){
      const t=TAU*i/8
      if(i%2===1||main&&i%4===0){
        const h=i%2===1?9.431:6.21
        g.at(polar(t,s*(3.707-.142*(h-4)),s*h),t,()=>{
          windowBay(g,[0,0,0],s*.947,1.619*s,trim,!!q)
        })
      }
      if(i%2===1)g.at(polar(t,3.854*s,2.098*s),t,()=>{
        windowBay(g,[0,0,0],.883*s,1.38*s,dark)
      })
    }
    // Timber gallery and radial support struts.
    g.cyl([0,deck-.244*s,0],4.783*s,.378*s,P.board,n)
    g.cyl([0,deck+.093*s,0],4.834*s,.099*s,P.oak,n)
    for(let i=0;i<n;i++){
      const t=i*TAU/n
      g.beam(polar(t,3.617*s,2.979*s),polar(t,4.544*s,4.119*s),.202*s,.219*s,dark)
      g.silhouette(()=>g.beam(polar(t,4.681*s,4.354*s),polar(t,4.681*s,5.615*s),.134*s,.134*s,P.timber),1)
    }
    g.silhouette(()=>g.arc([0,5.486*s,0],4.68*s,.103*s,P.timber,'y',n),1)
    g.arc([0,4.971*s,0],4.68*s,.061*s,P.oak,'y',n)
    g.tube([0,11.636*s,1.683*s],[0,11.636*s,5.826*s],.621*s,dark,8,.417*s,true)
    g.tube([0,11.636*s,2.634*s],[0,11.636*s,2.887*s],.992*s,P.brass,8,.948*s,true)
    g.glow([0,1.573*s,4.397*s],2.589*s,.54)
  })
  if(main)fresnel(a,add(p,[0,16.096*s,0]),.692*s,0xc86637)
  const centre=add(p,polar(yaw,5.679*s,11.636*s))
  const wheel=a.motion('sails of the mill',centre,b=>{
    const linen=main?0xffedc6:0xffefcc
    b.tube([0,0,-.517*s],[0,0,.563*s],.896*s,dark,12,.682*s,true)
    b.tube([0,0,.571*s],[0,0,.827*s],.623*s,P.brass,12,.413*s,true)
    b.paint('beacon',()=>b.tube([0,0,.786*s],[0,0,.929*s],.369*s,0xfffbcb,10,.329*s,true))
    for(let i=0;i<4;i++)b.at([0,0,0],[0,0,i*TAU/4],()=>{
      const lo=2.398*s, hi=9.772*s
      b.block([0,hi*.495,0],[.334*s,hi,.361*s],dark)
      b.block([0,hi*.92,.193*s],[.367*s,hi*.163,.077*s],P.red)
      b.block([0,hi*.753,.197*s],[.369*s,.344*s,.074*s],P.ochre)
      b.beam([-.082*s,lo,-.092*s],[-1.697*s,hi,-.307*s],.104*s,.103*s,dark)
      b.beam([-1.135*s,lo,-.194*s],[-1.802*s,hi,-.293*s],.125*s,.11*s,dark)
      const count=main?10:7
      function sail(u:number,v:number):V{
        const y=lo+(hi-lo)*v
        return [-(.046+u*(1.042+.683*v))*s,y,(-u*.277+.222*sin(u*PI)+.036*sin(v*PI))*s]
      }
      for(let j=0;j<=count;j++){
        const v=j/count
        b.tube(add(sail(0,v),[.377*s,0,.063*s]),add(sail(1.141,v),[0,0,.031*s]),.056*s,P.timber,4)
        if(j===count)break
        const c=j===count-1?0xdd7035:j===count-2?0xe3ad54:linen
        for(let k=0;k<2;k++){
          const u=k*.5
          b.quad(sail(u,v),sail(u+.5,v),sail(u+.5,v+1/count),sail(u,v+1/count),c,.919,1)
        }
      }
      b.tube([0,1.565*s,.19*s],[0,lo+.232*s,.19*s],.064*s,P.gold,5)
    })
  })
  wheel.rotation.order='YXZ'
  wheel.rotation.y=yaw
  let spin=main?.664:.283
  let previous=-1,brake=spin
  a.animate((time,dt,_night,lit,wind)=>{
    const t=a.kindleAge
    if(t>=0){
      if(previous<0||t<previous)brake=spin
      const turn=-rotorTargets[main?0:1]*PI/4
      const notch=turn+Math.round((brake-turn)/(PI*.5))*PI*.5
      const u=Math.max(0,t-(main?.194:.442))
      // The brake clicks into its notch before the sail catches the gust.
      const rush=.539*(u-.291*(1-Math.exp(-u/.291)))+1.416*smooth((u-.017)/2.668)
      spin=brake+(notch-brake)*smooth(t/.377)+rush/Math.sqrt(s)
    }else{
      spin+=dt*.517*lit*(.84+wind*.98+.19*sin(time*.573))/Math.sqrt(s)
    }
    wheel.rotation.z=spin+(1-lit)*.0081*sin(time*1.217)
    previous=t
  })
}

function grainField(a:IslandArt,p:V,w:number,d:number,yaw:number){
  const {g,dice:rng,q}=a
  const crop=a.motion('barley in the wind',p,b=>{
    const rows=Math.ceil(d/(q?.496:.78))
    const per=Math.ceil(w/(q===2?.256:q===1?.384:.578))
    for(let j=0;j<rows;j++){
      for(let i=0;i<per;i++){
        const x=((i+rng.range(.059,.924))/per-.5)*w
        const z=((j+rng.range(.08,.897))/rows-.5)*d
        const y=rng.range(.548,1.184)
        const tip:V=[x-.115,y,z+.061]
        const gold=rng.pick([0xf0bb52,0xffd065,0xe4a340,0xf3ce6d,0xeeb75f])
        b.tri([x-.183,-.064,z-.061],[x+.141,-.08,z+.063],tip,gold,.502,.509,.939)
        b.tri([x+.073,-.055,z-.178],[x-.098,-.03,z+.163],[x-.059,y*.741,z-.134],gold,.48,.41,1)
        const head:V=[tip[0]-.123,tip[1]+.24,tip[2]]
        b.tri([x-.235,y-.055,z+.108],[x-.031,y-.061,z-.043],head,sh(gold,1.136),.79,.83,1.19)
        if(q)b.tri([x-.218,y-.072,z-.051],[x-.07,y-.025,z+.141],head,sh(gold,1.058),.831,.785,1.203)
      }
    }
  })
  crop.rotation.y=yaw
  crop.rotation.order='YXZ'
  a.animate((t,_dt,_n,lit,wind)=>{
    const k=a.kindleAge
    const u=k-.041*p[2]-.024*p[0]
    const wave=gust(u)*(.134-.081*sin(7.69*u))
    const sway=.207+.793*lit
    crop.rotation.z=.044+sway*((.033+.053*wind+.027*lit)*sin(t*2.078+p[0])+.038*sin(t*3.53))+wave*.448
    crop.rotation.x=.018*sway*sin(t+.55*p[2])+wave*.138
  })
  g.at(p,yaw,()=>{
    g.block([0,-.044,0],[w,.184,d],0xbe8031)
    for(let j=0;j<4;j++)g.block([0,.049,d*((j+.5)/4-.5)],[w+.051,.167,.084*d],0xd39a37)
    for(const s of [-1,1])g.block([0,-.008,s*d/2],[w+.124,.241,.118],P.board)
  })
}

function sheaf(a:IslandArt,p:V,s=1){
  const {g}=a
  g.shade(p,s*1.89,s*1.42)
  g.lathe(p,[[0,.762*s],[.36*s,.677*s],[1.09*s,.336*s],[1.49*s,.556*s],[1.722*s,.307*s]],0xd89a3e,9)
  g.cyl(add(p,[0,.938*s,0]),.436*s,.217*s,P.rope,9,.411*s)
  for(let i=0;i<9;i++){
    const t=i*TAU/9
    g.tube(add(p,polar(t,.356*s,1.181*s)),add(p,polar(t,.58*s,1.793*s)),.091*s,0xf6bd50,4,.025*s)
  }
}

export function mill(a:IslandArt){
  const {g}=a
  coast(a,0xa8b451,0x9e896b)
  shelf(a,[-3.88,6.114,-4.862],8.341,8.665,{foot:1.813,grass:0xb1b957,stone:0xc19b70,rim:0xd1b477})
  shelf(a,[8.011,4.861,-6.772],6.724,7.011,{foot:1.49,grass:0xa6aa44,stone:0xad8f67})
  windmill(a,[-3.913,6.114,-4.898],.227,1,true)
  windmill(a,[8.377,4.861,-6.443],-.432,.665)
  cottage(a,[-11.732,2.647,1.771],.394,{width:5.732,depth:5.597,stories:1,roof:0xad492d,trim:P.timber,porch:true,pitch:2.565,smoke:true})
  cottage(a,[7.722,2.631,2.596],-.152,{width:6.012,depth:4.651,wall:0xf6c479,roof:0x786049,trim:0x457773,porch:true,chimney:false})
  cottage(a,[.655,2.591,-12.482],3.21,{width:4.978,depth:4.236,roof:0xae5934,trim:P.slate,simple:true})
  stairs(g,[.067,2.673,7.519],[-1.464,6.23,3.921],2.246,0xb99977,P.timber)
  g.at([-2.25,6.185,1.994],.39,()=>{
    g.block([0,-.447,0],[2.295,.861,4.563],0xb99977)
    for(let i=0;i<8;i++)g.block([0,.024,-1.994+i*.577],[2.355,.081,.558],i%2?0xc3ac90:0xd4ba93)
  })
  stairs(g,[3.648,2.681,2.485],[5.912,4.92,-.345],1.86,0xb99977)
  path(g,[[0,2.65,14.891],[-.821,2.65,10.347],[.518,2.65,6.219],[-.485,2.65,3.076]],2.123,0xc18f53)
  path(g,[[.277,2.689,7.807],[2.623,2.689,6.601],[7.203,2.689,6.014]],1.751,0xcf9f68)
  grainField(a,[-6.212,2.664,7.491],7.637,4.792,.082)
  grainField(a,[-5.244,2.622,11.89],5.391,3.063,-.204)
  grainField(a,[7.266,2.659,9.53],7.418,3.156,.129)
  grainField(a,[12.35,2.627,1.026],2.239,5.833,-.19)
  fence(g,[[-9.428,2.603,10.453],[-7.962,2.617,12.509],[-4.437,2.645,13.511],[-2.447,2.645,13.528]],P.ivory,.779)
  fence(g,[[2.759,2.641,12.053],[7.244,2.636,11.46],[10.523,2.603,10.943]],P.ivory,.742)
  fence(g,[[-10.855,2.647,5.239],[-11.657,2.635,6.494],[-10.872,2.604,9.103]],P.timber,.73)
  lamppost(g,[1.499,2.649,11.846],1.047)
  lamppost(g,[-1.716,2.644,7.127],.877)
  lamppost(g,[5.193,2.686,6.769],.961)
  barrel(g,[3.883,2.651,5.413],1.115)
  chest(g,[3.224,2.657,5.623],.817)
  sheaf(a,[-1.826,2.68,8.692],.913)
  sheaf(a,[2.686,2.671,9.468],1.159)
  sheaf(a,[2.477,2.667,10.572],.881)
  sheaf(a,[-9.498,2.639,4.694],.919)
  bunting(g,[1.505,5.66,11.851],[5.194,5.629,6.763],.692,.717,.801)
  for(const [x,y,z,h] of [[-13.32,2.53,-2.63,8.41],[-13.637,2.52,-1.48,6.53],[-12.572,2.47,-4.938,5.72],
    [11.65,4.719,-7.13,6.722],[11.444,4.69,-5.398,5.44],[13.159,4.448,-5.716,4.374],
    [-9.073,6.056,-6.941,5.342],[-7.874,5.999,-9.058,6.166],[2.46,2.41,-12.651,8.117],[3.038,2.694,2.313,4.231]]){
    tree(a,[x,y,z],h,'poplar',0x68823f)
  }
  for(const [x,z,h] of [[-13.32,5.826,3.416],[12.241,5.028,3.802],[2.447,-2.43,4.71]]){
    tree(a,[x,2.562,z],h,'oak',0x8b9742)
  }
  for(const [x,z] of [[-1.363,12.376],[9.536,6.263],[5.685,1.749],[3.091,3.441],[-10.86,6.635],[-11.417,8.497]])shrub(a,[x,2.644,z],.807)
  meadow(a,[1.523,2.65,9.078],1.328,3.029,38)
  meadow(a,[-1.933,2.647,8.779],1.006,2.847,44)
  quay(a)
}
