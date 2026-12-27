import * as THREE from 'three'
import {type V,type C,type Brush,IslandArt,TAU,PI,add,polar,sin,cos,sh,pigment as P} from './atelier'
import { letter } from './quay'
import {star} from './stars'
import {Ground} from './coating'
import {brassKey,copperCoin,rivets,seedPacket,woodTag} from './souvenirs'

type Person='mill'|'bell'|'garden'|'whale'|'stars'|'home'
interface Cast {
  skin:C
  hair:C
  jacket:C
  cloth:C
  sash:C
  pants:C
  scale:number
  width:number
  yaw:number
  name:string
}
const people:Record<Person,Cast>={
  home:{skin:0xf7bd92,hair:0xe9dccc,jacket:0x397573,cloth:0xd96758,sash:0xf2c985,pants:0x344e64,scale:1.02,width:.986,yaw:.226,name:'秀姨'},
  mill:{skin:0xf0ae74,hair:0x8c4f2f,jacket:0x517b86,cloth:0xf8e0b4,sash:0xcd6338,pants:0x6d4c3d,scale:1.078,width:1.109,yaw:.193,name:'老麦'},
  bell:{skin:0xdf9d73,hair:0x363948,jacket:0x275b68,cloth:0x4e8a86,sash:0xcd4b32,pants:0x213854,scale:1.091,width:.936,yaw:.263,name:'阿钟'},
  garden:{skin:0xf8bc92,hair:0x623a2b,jacket:0x77a469,cloth:0xe68483,sash:0xeee4b5,pants:0x629665,scale:1.026,width:.917,yaw:.229,name:'小满'},
  whale:{skin:0xd78b5d,hair:0xbdb6a0,jacket:0x3c6481,cloth:0x924d35,sash:0xdf523b,pants:0x273f5b,scale:1.148,width:1.16,yaw:.193,name:'老鲁'},
  stars:{skin:0xe2a27c,hair:0xe6e1d5,jacket:0x344d79,cloth:0x5a6595,sash:0xc89842,pants:0x403955,scale:1.082,width:.967,yaw:.258,name:'司星官'},
}
const obsidian=0x392e34, ink=0x252a36
const localZero:V=[0,0,0]

function flower(b:Brush,p:V,r:number,c:C,roll:number){
  b.at(p,[.06,-.18,roll],()=>{
    for(let j=0;j<5;j++){
      const t=TAU*j/5
      b.at([r*.603*cos(t),r*.603*sin(t),0],[0,.043,t],()=>{
        b.round([0,0,0],[r*.682,r*.414,r*.384],sh(c,1+.072*sin(3*j)),6,3)
      })
    }
    b.round([0,0,r*.243],[r*.394,r*.39,r*.407],0xffce67,7,4)
  })
}

/** All six recipients have their own work clothes, stance and signature object. */
function workwear(b:Brush,id:Person,p:Cast){
  const {width:w,cloth,jacket,sash,pants}=p
  const dress=id==='home'||id==='garden'
  const coat=id==='stars'||id==='bell'
  b.glow([.434,1.338,1.137],1.05,.416)
  for(const s of [-1,1]){
    const x=s*.117*w,z=s>0?-.054:.056
    b.at([x,0,z],s*.152,()=>{
      const leather=id==='garden'?P.timber:id==='whale'?0x704032:0x603a35
      b.round([0,.075,.066],[.108,.081,.182],leather,12,6)
      b.round([0,.034,.059],[.111,.032,.184],0x3b3130,11,5)
      b.tube([-.084,.134,.094],[.084,.134,.094],.014,sh(leather,1.26),6)
      b.round([.007,.143,.105],[.031,.017,.023],coat?P.gold:0xbd8964,7,4)
      b.cyl([0,.084,0],.087,.271,pants,8,.102)
      if(dress){
        b.cyl([0,.154,0],.089,.121,0xf0d7b2,8,.094)
        b.cyl([0,.234,0],.096,.027,cloth,8)
      }else{
        b.cyl([0,.141,0],.092,.117,0x3c3934,8)
        b.cyl([0,.244,0],.105,.047,P.board,8)
      }
      b.cyl([0,.271,0],.107,.381,pants,9,.121)
    })
  }
  if(dress||coat){
    b.lathe(localZero,[[.284,.296*w],[.325,.31*w],[.523,.267*w],[.786,.239*w]],
      [sash,id==='garden'?jacket:coat?jacket:pants,id==='garden'?jacket:coat?jacket:pants],14)
    for(let i=0;i<6;i++){
      const t=TAU*i/6
      b.tube(polar(t,.224*w,.689),polar(t,.298*w,.322),.012,sh(jacket,.815),4)
    }
  }
  b.lathe(localZero,[[.566,.237*w],[.748,.267*w],[.986,.244*w],[1.086,.246*w],[1.167,.173*w],[1.204,.119*w]],jacket,14)
  b.cyl([0,1.09,0],.124,.223,p.skin,10,.115)
  if(coat){
    b.tube([-.142,1.121,.191],[.156,.736,.213],.039,cloth,5)
    b.tube([.12,1.124,.182],[-.082,.953,.239],.034,cloth,5)
    b.lathe(localZero,[[.652,.274*w],[.681,.284*w],[.789,.284*w],[.812,.271*w]],[sh(sash,.83),sash,sh(sash,1.091)],14)
    b.block([0,.718,.279*w],[.112,.097,.041],P.gold)
    b.block([0,.718,.303*w],[.068,.052,.027],id==='bell'?0x3e8988:0x684a63)
    if(id==='stars'){
      star(b,[-.143,.889,.219],.049,P.gold)
      star(b,[-.202,1.006,.157],.029,P.ivory)
      for(let j=0;j<3;j++){
        const x=.055*j
        b.round([x,.836+.051*j,.248-.009*j],[.017,.017,.013],P.gold,6,3)
      }
    }
  }else{
    // Fan of apron panels follows the body rather than a flat rectangle.
    const ring=(height:number,r:number,arc:number):V[]=>Array.from({length:9},(_,i)=>polar((i/8-.5)*arc,r*w,height))
    const hem=ring(.417,dress?.316:.282,2.181)
    const pocket=ring(.729,.289,2.278)
    const bib=ring(1.072,.265,1.294)
    b.stitch(hem,pocket,cloth,.808,.947,false)
    b.stitch(pocket,bib,cloth,.934,1.048,false)
    b.rope(hem,.019,sash,5)
    b.rope(bib,.012,sash,5)
    for(const s of [-1,1]){
      b.rope([[s*.146*w,1.044,.219*w],[s*.157*w,1.139,.144],[s*.14*w,1.171,-.06]],.028,cloth,5)
      b.round([s*.116*w,1.023,.231*w],[.022,.023,.017],P.gold,6,3)
    }
    b.block([0,.611,.312*w],[.237,.139,.026],sh(cloth,.899))
    b.block([0,.678,.323*w],[.246,.021,.028],sash)
    for(let i=0;i<9;i++)b.block([-.109+i*.027,.557,.326*w],[.014,.006,.005],sh(cloth,1.13))
    if(id==='whale'){
      b.tube([-.09,.661,.351],[.014,.852,.354],.018,P.gold,5)
      b.tube([.092,.659,.356],[.048,.886,.354],.017,0xb9a69a,6)
      b.oval([.041,.895,.346],[.039,.042,.025],0xb7b6a1,6,3)
    }else if(id==='home'){
      letter(b,[0,.859,.29*w],.18,P.ivory,P.red)
    }else if(id==='garden'){
      flower(b,[.007,.831,.292*w],.059,0xf3c8bf,.633)
    }else{
      b.tube([-.067,.803,.294*w],[.046,.964,.291*w],.011,0xb37b34,4)
      for(let j=0;j<3;j++){
        b.round([-.041+.042*j,.881+.037*j,.296*w],[.027,.029,.011],0xd79b42,6,3)
      }
    }
  }
  b.cyl([0,1.128,0],.194*w,.091,sash,12,.162*w)
  b.round([-.109*w,1.134,.203*w],[.061,.064,.056],sash,9,4)
  b.tube([-.111*w,1.112,.226*w],[-.19*w,.956,.239*w],.033,sash,5,.041,true)
  b.tube([-.104*w,1.107,.238*w],[-.064*w,.966,.286*w],.033,sh(sash,.866),5,.041,true)
  const upper:V=[.229*w,1.044,0], elbow:V=[.366*w,.811,.13], hand:V=[.297*w,.942,.388]
  b.tube(upper,elbow,.121*w,jacket,9,.104*w)
  b.round(upper,[.122*w,.126,.124],jacket,9,5)
  b.round(elbow,[.112,.107,.115],jacket,9,5)
  b.tube(elbow,hand,.106,jacket,9,.084)
  b.tube(mixV(elbow,hand,.615),mixV(elbow,hand,.853),.097,sash,9,.09)
  b.round(hand,[.096,.088,.085],p.skin,9,5)
  b.round(add(hand,[-.059,.041,.039]),[.043,.057,.042],p.skin,7,4)
  // The other sleeve ends at the waving elbow's pivot.
  const leftShoulder:V=[-.227*w,1.043,0]
  const leftElbow:V=[-.418*w,.937,.083]
  b.round(leftShoulder,[.127,.128,.128],jacket,9,5)
  b.tube(leftShoulder,leftElbow,.121,jacket,9,.102)
  b.round(leftElbow,[.115,.11,.109],jacket,9,5)
}
function mixV(a:V,b:V,t:number):V{
  return [a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t]
}

function hand(b:Brush,p:Cast){
  b.glow([-.35,.431,.768],.743,.464)
  b.tube([0,0,0],[0,.248,.037],.097,p.jacket,10,.076)
  b.tube([0,.177,.026],[0,.24,.032],.087,p.sash,10,.081,true)
  b.round([0,.312,.051],[.083,.086,.06],p.skin,11,6)
  b.round([.077,.311,.064],[.038,.057,.041],p.skin,9,5)
  for(let j=0;j<4;j++){
    const f=j/3-.5
    const h=.411+.028*cos(PI*f)
    const end:V=[.137*f,h,.046]
    b.tube([.114*f,.337,.044],end,.023,p.skin,6,.021)
    b.round(end,[.021,.03,.023],p.skin,7,4)
  }
}

function face(b:Brush,id:Person,p:Cast,w:number){
  const {hair,skin}=p
  const elder=id==='home'||id==='stars'
  const roundness=id==='whale'?.337:.352
  b.glow([.197,.142,.761],.684,.214)
  b.round([0,0,0],[w,roundness,.323],skin,22,14)
  const cap=id==='stars'||id==='whale'
  if(cap)b.round([0,.051,-.082],[w*.997,.251,.308],hair,16,9)
  else b.round([0,.099,-.065],[w*1.082,.323,.329],hair,16,9)
  b.round([0,-.151,-.209],[w*.928,.199,.166],hair,12,7)
  for(const side of [-1,1]){
    b.round([side*w,-.039,.011],[.073,.103,.063],skin,9,6)
    b.round([side*(w+.021),-.042,.059],[.046,.062,.017],sh(skin,.807),8,5)
    b.round([side*(w-.043),.092,.074],[cap?.063:.085,cap?.094:.157,.117],hair,10,5)
    if(id==='garden'||id==='home')b.round([side*(w+.02),-.119,.053],[.032,.046,.03],id==='home'?0x74b89d:P.gold,7,4)
    // A tapered fringe and one small lock curl over either temple.
    if(!cap)b.at([side*w*.467,.217,.167],[.013,side*.526,side*.482],()=>{
      b.round([0,0,0],[.166,.081,.081],hair,10,6)
      b.round([side*.156,-.018,-.027],[.071,.076,.07],sh(hair,.913),8,5)
    })
    const x=side*.14*w/.324
    b.at([x,.063,.282],[0,side*.417,0],()=>{
      for(let j=0;j<5;j++){
        const start:V=[(j/5-.5)*.117,.021*sin(j*PI/5),.012]
        const end:V=[((j+1)/5-.5)*.117,.021*sin((j+1)*PI/5),.012]
        b.tube(start,end,elder?.014:.012,elder?sh(hair,.697):hair,6,.011,j===4)
      }
    })
    b.at([side*w*.573,-.096,.244],[.224,side*.614,.031],()=>{
      b.round([0,0,0],[.069,.037,.012],id==='whale'?0xc86f52:id==='home'?0xe98a72:0xee896a,9,5)
      if(id==='mill'||id==='garden')for(let j=0;j<3;j++){
        b.round([.026*(j-1),.012*cos(j*PI),.014],[.007,.007,.006],0xa75c42,5,3)
      }
    })
    if(elder){
      const c=id==='home'?0xba7744:0xb47c44
      b.arc([x,-.018,.327],.094,.008,c,'z',16,0,TAU,5)
      b.tube([x+side*.093,-.014,.327],[side*(w+.021),.001,.069],.008,c,5)
    }
  }
  if(elder)b.rope([[-.038,-.013,.33],[0,.011,.343],[.038,-.013,.33]],.009,P.brass)
  b.round([0,-.073,.319],[.031,.028,.036],sh(skin,.974),9,5)
  const smile:V[]=[]
  const smileWidth=id==='garden'?.052:.069
  for(let j=0;j<=8;j++){
    const x=smileWidth*(j/4-1)
    const y=-.15-.026*sin(PI*j/8)
    const z=.323*Math.sqrt(1-(x/w)**2-(y/roundness)**2)
    smile.push([x,y,z+.006])
  }
  b.rope(smile,.008,id==='garden'?0xae5248:0x783f35,5)
  if(id==='mill'||id==='whale'||id==='stars')for(const side of [-1,1]){
    b.at([side*.067,-.117,.299],[0,.189*side,-.156*side],()=>{
      b.round([0,0,0],[.088,.033,.037],hair,10,6)
      b.tube([.047*side,-.009,.021],[side*.113,.038,-.015],.03,hair,6,.006)
    })
  }
  if(id==='stars'||id==='whale'){
    for(let j=-3;j<=3;j++){
      const x=j*.064
      const y=-.203-.094*cos(j*.51)
      const z=.249-.076*Math.abs(j/3)
      const h=id==='stars'?.173:.082
      b.round([x,y,z],[.075,h*(1-.064*Math.abs(j)),.058],sh(hair,.951+.033*cos(j)),9,5)
    }
    if(id==='stars')b.round([0,-.324,.226],[.084,.157,.077],hair,10,6)
  }
}

function eyes(b:Brush,id:Person,w:number){
  b.glow([0,.026,.774],.604,.42)
  for(const s of [-1,1]){
    const x=s*.14*w/.324
    const h=id==='garden'?.056:id==='home'?.041:.049
    b.at([x,0,.289],[.069,s*.435,0],()=>{
      b.round([0,0,.013],[.033,h,.014],obsidian,11,6)
      b.round([-.003,-.011,.025],[.021,h*.617,.006],0x55392f,8,5)
      b.round([.001,.004,.023],[.025,h*.682,.008],ink,9,4)
      b.round([-.009,.018,.034],[.009,.012,.006],0xfff2d9,6,4)
      if(id==='garden')b.tube([0,.034,.016],[s*.051,.051,.017],.011,0x522e32,5,.004)
      if(id==='home')b.tube([0,.018,.018],[s*.044,.031,.016],.008,0x875048,5,.003)
    })
  }
}

function hats(b:Brush,id:Person,p:Cast,w:number){
  const {hair,sash}=p
  if(id==='home'||id==='bell'){
    const y=id==='home'?.402:.414
    b.round([0,y,-.172],id==='home'?[.186,.165,.164]:[.149,.146,.144],hair,12,6)
    b.tube([-.194,y-.041,-.089],[.215,y+.073,-.203],.016,P.gold,6)
    b.round([.224,y+.078,-.203],[.036,.038,.044],id==='bell'?sash:0x73c4a7,8,5)
    if(id==='bell'){
      b.cyl([0,.292,-.132],.134,.084,sash,10)
      b.cyl([0,.164,0],w+.018,.095,P.teal,15,w+.006)
      b.arc([0,.225,0],w+.009,.011,P.gold,'y',18)
      b.round([0,.207,w+.013],[.062,.062,.022],P.gold,8,5)
      b.round([0,.207,w+.031],[.037,.037,.018],P.red,8,5)
      for(const s of [-1,1]){
        b.tube([s*.09,.232,-.239],[s*.254,-.111,-.361],.057,P.red,5,.031,true)
      }
    }else{
      b.at([0,.294,.099],[-.031,0,.021],()=>{
        b.round([0,-.006,.06],[.19,.111,.116],hair,14,7)
        b.round([-.131,-.011,.042],[.161,.093,.096],sh(hair,1.025),11,6)
        b.round([.142,-.012,.042],[.161,.093,.09],hair,11,6)
      })
      b.arc([0,.386,-.152],.166,.019,0x599a90,'y',14)
      b.at([.285,.166,.179],[.08,.465,.151],()=>flower(b,[0,0,0],.071,0xda7c72,.38))
    }
  }else if(id==='garden'||id==='mill'){
    const r=id==='garden'?.542:.489
    const pow=id==='garden'?0xe5ac64:0xd7934e
    b.at([0,.217,-.018],[-.108,0,id==='garden'?.068:-.048],()=>{
      b.lathe(localZero,[[-.019,r],[.014,r+.007],[.038,r-.086],[.071,.349],[.209,.278],[.273,.212],[.304,.077]],pow,20)
      b.arc([0,.002,0],r,.014,0xf4c87a,'y',22)
      b.arc([0,.041,0],r*.831,.007,0xa3773e,'y',22)
      b.cyl([0,.068,0],.356,.083,sash,18,.321)
      if(id==='garden'){
        flower(b,[.138,.111,.316],.085,0xff8285,.539)
        flower(b,[.247,.121,.234],.056,0xffcdc4,.194)
        flower(b,[.02,.108,.364],.047,0xf1989f,-.116)
      }else{
        for(let i=0;i<3;i++){
          const start:V=[.242,.1,.216]
          const tip:V=[.329+i*.053,.327-.037*i,.223]
          b.tube(start,tip,.008,P.brass,5)
          for(let j=1;j<=3;j++)b.round(mixV(start,tip,.272+.204*j),[.018,.029,.013],P.lightGold,6,4)
        }
      }
    })
    if(id==='garden')for(const s of [-1,1]){
      for(let j=0;j<6;j++){
        b.round([s*(w*.899+.018*cos(j*2.454)),.033-.096*j,.014+j*.031],[.074,.095,.079],sh(hair,1-.023*j),8,4)
      }
      b.round([s*.293,-.432,.18],[.066,.036,.058],0xd84a4d,7,4)
      b.tube([.288*s,-.464,.177],[.34*s,-.539,.204],.042,hair,6,.014)
    }
  }else if(id==='whale'){
    b.lathe([0,0,-.027],[[.157,w+.02],[.266,w+.017],[.361,w*.799],[.411,.128],[.421,.049]],sash,16)
    b.cyl([0,.151,-.021],w+.031,.098,0xc64031,16,w+.026)
    b.round([w-.014,.227,-.114],[.086,.077,.082],0xd14b35,9,4)
    b.tube([w-.011,.227,-.127],[w+.121,.11,-.181],.061,0xd54d38,6,.044,true)
    b.tube([w-.011,.227,-.126],[w+.063,.28,-.283],.057,0xcb4637,5,.048,true)
    for(let j=0;j<3;j++)b.round([.076*j-.076,.208,.366-.012*Math.abs(j-1)],[.011,.011,.012],P.ivory,6,3)
    b.tube([-.314,.014,-.104],[-.391,.212,.103],.017,P.ochre,6,.017,true)
  }else{
    b.lathe([0,0,-.025],[[.122,w+.024],[.18,w+.071],[.229,w+.042],[.302,w*.951],[.419,w*.628],[.488,.069]],[0x263f66,0x425183,0x353969,0x3f4e82,0x46588d],18)
    b.arc([0,.183,-.025],w+.062,.016,P.gold,'y',19)
    b.round([0,.489,-.025],[.055,.069,.056],P.gold,8,5)
    star(b,[0,.292,.356],.084,P.lightGold)
    const curve:V[]=[]
    for(let i=0;i<=9;i++){
      const f=i/9
      curve.push([.054+.273*f,.458-.176*f,.037+.016*sin(f*PI)])
    }
    b.rope(curve,.017,P.gold,5)
    b.tube([.19,.381,.031],[.342,.271,-.014],.025,P.gold)
    b.tube([.34,.272,-.014],[.359,.041,-.044],.027,P.ochre,5,.051,true)
  }
}

function keepsake(b:Brush,id:Person){
  b.glow([.241,.317,.512],.663,.448)
  if(id==='home'){
    const ceramic=0xcaded4
    b.lathe(localZero,[[0,.082],[.028,.093],[.061,.139],[.135,.189],[.174,.192],[.193,.194]],
      [P.teal,ceramic,ceramic,0x357389,P.ivory],16)
    b.cyl([0,.197,0],.173,.006,0xe8ac41,16)
    for(let i=0;i<7;i++){
      const t=TAU*i/7
      b.round(polar(t,i%2?.089:.128,.202),[.029,.011,.021],i%2?0x81903d:P.ivory,6,3)
    }
    b.tube([.118,.178,.036],[.202,.319,.073],.012,P.timber,5,.019,true)
  }else if(id==='mill'){
    b.at([.011,.139,0],[.154,.273,.483],()=>{
      b.round(localZero,[.221,.113,.128],0xd48538,14,7)
      for(let j=-1;j<=1;j++){
        b.tube([.071*j-.037,.098,.044],[.071*j+.019,.049,.109],.015,0xffd27b,6,.012)
      }
      b.block([-.133,-.059,0],[.131,.155,.233],P.ivory)
      b.tube([-.128,-.116,.12],[-.117,.016,.121],.008,P.red,4)
      copperCoin(b)
    })
  }else if(id==='bell'){
    b.tube([0,-.203,0],[0,.189,0],.017,P.rope,5)
    b.arc([0,.179,0],.047,.013,P.brass,'z',10)
    b.lathe([0,-.129,0],[[-.169,.138],[-.14,.144],[-.096,.112],[.029,.081],[.067,.039]],[P.gold,P.brass,0xb99043,P.gold],10)
    b.round([0,-.333,0],[.031,.041,.036],P.gold,7,4)
    b.tube([0,-.344,0],[0,-.432,.018],.013,P.red,5)
    b.cyl([0,-.519,.02],.032,.096,P.red,5,.029)
    seedPacket(b)
  }else if(id==='garden'){
    for(let j=0;j<7;j++){
      const t=j*2.346
      const x=.142*sin(t),y=.248+.067*cos(t*1.6),z=.074*cos(t)
      b.tube([-.027,-.129,.019],[x,y,z],.011,0x578442,4)
      b.round([.619*x,.16,.583*z],[.036,.064,.038],0x7a9749,7,3)
      flower(b,[x,y,z+.029],.043+.026*(j%2),j%3===0?0xffd6bb:j%2?0xeb6574:0xfe92a7,t)
    }
    b.cyl([0,.037,0],.059,.069,P.ivory,8,.108)
    woodTag(b)
  }else if(id==='whale'){
    b.block([0,.074,0],[.382,.119,.231],0x53727b)
    b.block([0,.136,0],[.393,.039,.237],0xad6a42)
    b.block([0,.101,.124],[.043,.071,.016],P.gold)
    for(const x of [-.151,.151])b.block([x,.079,0],[.024,.159,.256],0x864629)
    rivets(b)
  }else{
    b.arc([0,.168,.037],.161,.016,P.gold,'z',20)
    b.arc([0,.168,.036],.129,.009,P.brass,'z',20)
    b.tube([0,.168,-.042],[0,.168,.041],.116,0x434578,16,.116,true)
    star(b,[0,.168,.052],.091,P.lightGold)
    b.arc([0,.369,.046],.037,.009,P.gold,'z',9)
    for(let i=0;i<8;i++){
      const t=TAU*i/8
      b.tube([.12*cos(t),.168+.12*sin(t),.051],[.171*cos(t),.168+.171*sin(t),.05],.006,P.ivory,4)
    }
    brassKey(b)
  }
}

export function resident(a:IslandArt){
  if(a.id==='dawn')return
  const id=a.id,p=people[id],w=.332*(1+(p.width-1)*.412)
  const actor=new THREE.Group()
  actor.position.set(.828,1.359,a.r+3.843)
  actor.rotation.y=p.yaw
  actor.scale.setScalar(p.scale)
  actor.name='recipient · '+p.name
  a.root.add(actor)
  a.within(actor,111)
  const anchor:V=[0,1.464,0]
  a.resident=new THREE.Vector3(0,anchor[1]*p.scale,.276*p.scale)
    .applyAxisAngle(new THREE.Vector3(0,1,0),p.yaw).add(actor.position)
  a.g.shade([.828,1.351,a.r+3.843],.608,.491,.851)
  const own=(parent:THREE.Group,name:string,pos:V,draw:(b:Brush)=>void)=>{
    const node=a.motion(name,pos,draw)
    parent.add(node)
    return node
  }
  const body=own(actor,'workwear',[0,0,0],b=>b.surface(Ground.Canvas,()=>workwear(b,id,p)))
  const head=own(actor,'head',anchor,b=>{b.surface(Ground.Porcelain,()=>face(b,id,p,w));hats(b,id,p,w)})
  const gaze=own(head,'eyes',[0,-.022,0],b=>eyes(b,id,w))
  const wave=own(actor,'greeting',[-.418*p.width,.937,.083],b=>b.surface(Ground.Porcelain,()=>hand(b,p)))
  const prop=own(actor,'delivery',[.298*p.width,.966,.409],b=>keepsake(b,id))
  const steam=id==='home'?own(prop,'the soup is still hot',[0,.224,0],b=>{
    b.paint('glass',()=>{
      for(let j=0;j<3;j++){
        const path:V[]=[]
        for(let i=0;i<8;i++)path.push([.071*(j-1)+.023*sin(.931*i+j),.029*i,.011*cos(i*2.1)])
        b.rope(path,.008,0xffe7ca,4)
      }
    })
  }):undefined
  actor.traverse(node=>{node.userData.keepPortrait=true})
  const beat={home:1.57,mill:1.92,bell:1.26,garden:1.81,whale:1.37,stars:1.05}[id]
  let wasLit=false,arrival=-12
  a.animate((time,_dt,_night,lit)=>{
    if(!actor.visible)return
    if(lit>.641&&!wasLit){arrival=time;wasLit=true}
    if(lit<.125)wasLit=false
    const since=time-arrival
    const lift=Math.max(0,Math.min(1,since*2,(8.4-since)*.78))
    const t=time*beat
    const breath=.008*sin(time*2.057+beat)
    const wink=Math.min((time+beat*1.47)%4.327,(time+beat*.813)%7.669)
    const blink=Math.min(1,Math.abs(wink-.079)/.084)
    gaze.scale.y=.091+.909*blink
    body.scale.y=1+breath
    head.position.y=anchor[1]+breath
    head.rotation.set(.018+.043*sin(.886*t)+.093*lift*sin(2.123*t),.047+.074*cos(t*.668),.041*sin(t*.877)-.052*lift,'YXZ')
    wave.position.y=.937+breath
    wave.rotation.order='ZXY'
    const roll=id==='bell'?.923:id==='whale'?.378:id==='stars'?.239:id==='garden'?.422:.571
    wave.rotation.z=roll+.093*sin(t*.379)+(.157+.18*lift)*sin(3.061*t)
    wave.rotation.x=.162+.115*cos(2.31*t)
    wave.rotation.y=.146+.069*sin(2.714*t)
    prop.position.y=.967+breath+.017*lift*(1+sin(2.016*t))
    prop.rotation.z=.027*sin(t)
    prop.rotation.y=.056*sin(.886*t)
    if(steam){steam.scale.y=.833+.16*sin(2.637*time);steam.rotation.z=.142+.174*cos(2.144*time)}
  })
}
