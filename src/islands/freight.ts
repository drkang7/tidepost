import {type V,type C,type Brush,type IslandArt,PI,TAU,add,up,polar,sin,cos,mix,sh,pigment as P} from './atelier'
import type { IslandId } from '../contracts'
import { Ground } from './coating'
import { flowerPot } from './facades'

/** Painted customs marks, repeated on the station enamel, crate and tools. */
export function seal(g:Brush,p:V,id:IslandId,r:number,c:C=0xffe9b0){
  g.at(p,0,()=>{
    const q=(x:number,y:number,z=.02):V=>[x*r,y*r,z*r]
    if(id==='home'){
      g.quad(q(-.41,-.797),q(.421,-.797),q(.245,.313),q(-.236,.313),c)
      g.block(q(0,.356),q(1.071,.117,.131),c)
      g.block(q(0,.551),q(.473,.328,.151),c)
      g.tri(q(-.451,.752),q(.451,.752),q(0,1.052),c)
      g.tube(q(-.279,.522),q(-.917,.419),.063*r,c,4)
      g.tube(q(.279,.522),q(.917,.419),.063*r,c,4)
    }else if(id==='mill'){
      for(let i=0;i<4;i++)g.at([0,0,0],[0,0,PI*.5*i+.478],()=>{
        g.quad(q(-.053,.127),q(.121,.146),q(.382,.918),q(-.063,.974),c)
      })
      g.oval(q(0,0),q(.173,.178,.054),c,6,3)
    }else if(id==='bell'){
      g.arc(q(0,.236),r*.422,r*.061,c,'z',9,0,PI)
      g.quad(q(-.646,-.457),q(.646,-.457),q(.417,.266),q(-.417,.266),c)
      g.block(q(0,-.461),q(1.445,.168,.124),c)
      g.oval(q(0,-.689),q(.179,.193,.084),c,6,3)
      g.oval(q(0,.786),q(.143,.167,.076),c,6,3)
    }else if(id==='garden')g.round(local,[.419*r,.429*r,.119*r],c,7,3)
    else if(id==='whale'){
      for(const s of [-1,1]){
        g.quad(q(0,-.661),q(s*.284,-.442),q(s*.856,.534),q(0,.096),c)
        g.tri(q(s*.978,.727),q(s*.819,.292),q(s*.341,.307),c)
        g.tri(q(0,.071),q(s*.339,.406),q(s*.786,.488),c)
      }
    }else if(id==='stars'){
      for(let i=0;i<4;i++)g.at([0,0,0],[0,0,i*PI/2],()=>{
        g.tri(q(0,1.043),q(-.235,-.073),q(.235,-.073),c)
      })
      g.arc([0,0,0],r*.592,r*.038,c,'z',14)
    }else{
      g.arc([0,0,0],r*.538,r*.084,c,'z',13,0,PI)
      for(let j=0;j<7;j++){
        const t=PI*j/6
        g.tube(q(.687*cos(t),.687*sin(t)),q(.973*cos(t),.973*sin(t)),r*.055,c,4)
      }
      for(let j=0;j<3;j++)g.block(q(0,-.19-j*.219),q(1.722-.356*j,.104,.087),c)
    }
    if(id==='garden')for(let j=0;j<5;j++){
      const t=TAU*j/5
      g.round(q(.571*cos(t),.571*sin(t),.017),q(.351,.37,.125),c,6,3)
    }
  })
}
const local:V=[0,0,0]

function parcel(g:Brush,p:V,yaw:number,s:number,c:C,id:IslandId){
  g.at(p,yaw,()=>{
    g.surface(Ground.Canvas,()=>g.block([0,.113*s,0],[.554*s,.226*s,.35*s],c))
    for(const x of [-1,1])g.block([x*.179*s,.119*s,0],[.024*s,.247*s,.363*s],P.rope)
    g.block([0,.126*s,0],[.569*s,.039*s,.366*s],P.rope)
    g.block([-.026*s,.118*s,.186*s],[.184*s,.147*s,.025*s],P.ivory)
    seal(g,[-.026*s,.119*s,.201*s],id,.064*s,0xb24c32)
    g.oval([-.182*s,.245*s,.036*s],[.052*s,.04*s,.055*s],P.red,6,3)
  })
}

function sack(g:Brush,p:V,s:number,c:C,id:IslandId){
  g.at(p,0,()=>{
    g.surface(Ground.Canvas,()=>{
      g.lathe(local,[[.0,.246*s],[.147*s,.329*s],[.481*s,.339*s],[.632*s,.274*s],[.789*s,.119*s],[.934*s,.199*s]],c,10)
      for(let i=0;i<7;i++){
        const t=TAU*i/7
        g.tube(polar(t,.291*s,.532*s),polar(t+.126,.126*s,.796*s),.025*s,sh(c,.881),4,.017*s)
      }
    })
    g.cyl([0,.732*s,0],.165*s,.089*s,P.timber,9,.148*s)
    g.rope([[.062*s,.78*s,.145*s],[.172*s,.736*s,.165*s],[.069*s,.645*s,.287*s]],.017*s,P.rope,4)
    g.block([0,.424*s,.329*s],[.343*s,.251*s,.049*s],P.ivory)
    seal(g,[0,.439*s,.36*s],id,.094*s,id==='mill'?P.timber:P.red)
  })
}

function sheaves(g:Brush,p:V){
  for(let i=0;i<11;i++){
    const t=i*2.411
    const tip=add(p,polar(t,.483+.124*sin(i),1.247+.19*cos(i*4.236)))
    g.tube(add(p,polar(t,.107)),tip,.019,0xb38948,4)
    for(let j=0;j<5;j++){
      const bead=mix(p,tip,.72+j*.066)
      const point=add(bead,polar(t+j*PI,.074,.116))
      g.tube(bead,point,.031,j%2?0xec9d3c:0xfac257,5,.017)
    }
  }
}

function chimeRack(g:Brush,p:V){
  g.at(p,0,()=>{
    for(const s of [-1,1])g.block([s*.419,.594,0],[.068,1.196,.096],0xa7422c)
    g.block([0,1.085,0],[1.241,.134,.154],P.timber)
    g.block([0,1.192,0],[1.342,.101,.325],0x417068)
    for(let i=0;i<3;i++){
      const x=(i-1)*.289,y=.777-.09*sin(i*2.341)
      g.tube([x,1.105,0],[x,y-.041,0],.013,P.rope,4)
      g.lathe([x,y,0],[[-.193,.114],[-.124,.096],[0,.069],[.038,.027]],[P.gold,P.brass,P.gold],8)
      g.tube([x,y-.196,0],[x,y-.325,0],.013,P.rope,4)
      g.block([x,y-.416,0],[.069,.215,.037],i===1?P.ivory:P.red)
    }
  })
}

function wateringCan(g:Brush,p:V){
  g.at(p,-.296,()=>{
    g.lathe(local,[[0,.229],[.067,.252],[.418,.239],[.493,.171]],[P.copper,0x5a9d8d,P.copper],9)
    g.arc([0,.487,0],.207,.026,P.brass,'z',9,0,PI)
    g.tube([-.207,.144,.031],[-.578,.512,.048],.058,P.copper,6,.036)
    g.tube([-.58,.511,.048],[-.671,.586,.047],.046,P.gold,7,.107,true)
  })
}

function toolbox(g:Brush,p:V){
  g.at(p,.064,()=>{
    g.block([0,.131,0],[.923,.273,.563],0x4e777e)
    for(const x of [-.432,.432])g.block([x,.278,0],[.066,.519,.533],0x486068)
    g.tube([-.434,.497,0],[.436,.497,0],.053,P.oak,6,.053,true)
    for(const i of [-1,1]){
      g.block([.369*i,.141,0],[.044,.258,.589],P.brass)
      g.tube([.188*i,.249,0],[.331*i,.689,.179],.039,P.board,5)
    }
    g.at([.336,.738,.165],[.116,.075,-.364],()=>{
      g.block(local,[.248,.126,.13],P.iron)
      g.block([-.111,.006,0],[.061,.153,.147],0xbdbdb0)
    })
    g.block([-.334,.591,.146],[.091,.187,.089],0xbd4c3a)
    g.arc([-.339,.789,.16],.077,.026,0xb1b4a9,'z',9,.868,5.377)
    g.block([0,.147,.287],[.259,.157,.033],0xd9d5b0)
    seal(g,[0,.156,.311],'whale',.09,P.teal)
  })
}

function survey(g:Brush,p:V){
  g.at(p,-.316,()=>{
    for(let i=0;i<3;i++){
      const t=TAU*i/3
      g.tube(polar(t,.361),[0,.737,0],.042,P.timber,6,.027,true)
      g.tube(polar(t,.343,.018),polar(t,.306,.121),.047,P.gold,6,.039,true)
    }
    g.cyl([0,.684,0],.154,.147,P.gold,9)
    g.at([0,.839,0],[-.326,-.644,0],()=>{
      g.tube([0,0,-.48],[0,0,.473],.09,0x354665,10,.134,true)
      for(const z of [-.317,.038,.343])g.tube([0,0,z],[0,0,z+.048],.139,P.gold,9,.14,true)
      g.tube([0,0,.41],[0,0,.544],.16,P.gold,10,.173,true)
      g.tube([0,0,.536],[0,0,.576],.139,0x385382,10,.137,true)
      g.tube([0,0,-.471],[0,0,-.639],.065,P.brass,8,.06,true)
    })
  })
}

/** A few things left on the dock make every delivery close-up a different place. */
export function freight(a:IslandArt,y:number,join:number,c:C){
  const {g,id}=a
  const base:V=[2.555,y+.888,join+.651]
  const side:V=[2.269,y+.011,join+1.911]
  g.detail(3,()=>{
    switch(id){
      case 'home':
        sack(g,base,1.168,0xb77750,id)
        parcel(g,side,.26,1.37,0xbc7151,id)
        parcel(g,up(side,.327),-.113,.94,0xf5d69f,id)
        break
      case 'mill':
        sack(g,side,1.238,0xf9e5b1,id)
        sack(g,add(base,[.171,0,.026]),.914,0xe2b67c,id)
        sheaves(g,[3.28,y+.92,join+1.811])
        break
      case 'bell':
        chimeRack(g,base)
        parcel(g,side,.262,1.134,0x84705c,id)
        flowerPot(g,up(side,.271),.638,P.coral)
        break
      case 'garden':
        flowerPot(g,base,1.12,0xef7b92)
        wateringCan(g,add(side,[.162,0,.016]))
        flowerPot(g,[3.281,y+.978,join+1.818],.832,0xffb0c7)
        break
      case 'whale':
        toolbox(g,base)
        for(let j=0;j<3;j++){
          g.tube(add(side,[.144*j-.293,0,0]),add(side,[.209*j-.376,.767+.143*j,.056]),.088,P.ivory,8,.086,true)
          g.tube(add(side,[.175*j-.332,.339,.036]),add(side,[.179*j-.337,.421,.042]),.098,c,8,.098,true)
        }
        break
      case 'stars':
        survey(g,base)
        parcel(g,side,-.187,1.267,0x566987,id)
        for(let j=0;j<3;j++){
          const q:V=[2.263,y+.394,join+1.73+j*.174]
          g.tube(add(q,[-.377,0,0]),add(q,[.418,0,0]),.093,P.ivory,8,.092,true)
          g.tube(add(q,[-.04,0,0]),add(q,[.06,0,0]),.101,P.gold,8,.101,true)
        }
        break
      case 'dawn':
        g.block(up(base,.073),[.843,.164,.561],P.ivory)
        g.block(up(base,.184),[.893,.067,.615],0x956548)
        g.cyl(up(base,.222),.221,.147,P.gold,10)
        g.cyl(up(base,.371),.194,.031,P.teal,10)
        g.at(up(base,.413),[-PI*.5,0,.216],()=>seal(g,local,'stars',.144,P.ivory))
        break
    }
  })
}
