import { Vector3 } from 'three'
import { Model, O, TAU, type Paint, type V } from './model'
import { brass, dark, envelope, honey, lifeRing, rope, salt, teak, winged } from './hull'
import { chart,instruments,pane } from './bridge'

export const lantern = new Vector3(0,4.264,-.907)
export const funnel: V = [-.628,3.849,.675]
export const flagOrigin: V = [.157,4.639,-.902]
export const catOrigin: V = [.654,1.62,2.588]
const plank=0x86472d


function lamp(m:Model,lights:Model,pos:V,r:number,h:number,col:number){
  const [x,y,z]=pos
  for(const s of [-1,1]) {
    const v=y+s*h*.5
    m.rod([x,v-.024,z],[x,v+.024,z],r*1.23,'line',12)
    m.rod([x,v-.012,z],[x,v+.012,z],r*1.275,brass,12)
  }
  m.rod([x,y+h*.5,z],[x,y+h*.5+.086,z],r*1.24,brass,14,r*.42)
  lights.rod([x,y-h*.5,z],[x,y+h*.5,z],r,col,16)
  if(m.detail)for(let i=0;i<4;i++) {
    let a=(i+.55)*Math.PI/2,xx=x+Math.cos(a)*r*1.035,zz=z+Math.sin(a)*r*1.035
    m.rod([xx,y-h*.5,zz],[xx,y+h*.5,zz],r*.076,dark,5)
  }
}
function mainCabin(m:Model,glass:Model,lights:Model) {
  // Raised coaming, warm white hull panels and dark waterproof skirt.
  m.box([0,.978,-.304],[2.228,.186,2.896],'line',.22)
  m.box([0,1.362,-.305],[2.145,.745,2.81],'milk',.211)
  m.box([0,1.103,-.302],[2.169,.161,2.825],'trim',.157)
  m.box([0,1.176,-.302],[2.176,.039,2.83],brass,.165)
  m.box([0,1.712,-.318],[2.179,.121,2.855],'line',.19)
  m.box([0,1.768,-.318],[2.206,.094,2.872],teak,.187)
  for(const s of [-1,1]) {
    const yaw=s*Math.PI*.5
    m.at([s*1.073,1.473,-.783],[0,yaw,0],()=>{
      m.box([0,0,0],[1.097,.412,.065],'paint',.024)
      winged(m,0,-.007,.046,.349)
    })
    m.at([s*1.075,1.44,.36],[0,yaw,0],()=>{
      m.box(O,[.776,.425,.052],teak,.023)
      m.box([0,0,.03],[.691,.356,.029],'milk')
      for(let i=0;i<4;i++)m.box([0,-.099+i*.068,.052],[.532,.028,.025],'ink')
    })
    // Ladders and roof braces.
    for(const z of [.814,-1.431]) {
      const x=s*.876
      m.rod([x,1.741,z],[x+s*.071,2.696,z+(z<0?-.08:.08)],.096,'milk',13)
      if(m.detail)m.rod([x+s*.1,1.728,z],[x+s*.139,2.642,z+(z<0?-.08:.08)],.023,brass,8)
    }
    for(const z of [-1.427,-.679,.089,.847]) {
      m.box([s*.931,2.191,z],[.121,.781,.133],'milk',.024)
    }
    m.box([s*.931,1.831,-.303],[.121,.077,2.34],'milk',.021)
    m.box([s*.931,2.534,-.303],[.121,.078,2.347],'milk',.021)
    for(let j=0;j<3;j++)pane(m,glass,[s*.997,2.19,-1.063+j*.768],yaw,.623,.656)
    // The aft door is open, leaving the wheel and watchkeeper visible.
    m.box([s*.852,2.197,.811],[.209,.946,.165],'milk',.057)
    lamp(m,lights,[s*1.035,2.965,-1.255],.077,.151,s>0?0x7bffb3:0xff401f)
  }
  for(const x of [-.862,-.29,.29,.862])m.box([x,2.19,-1.473],[.111,.793,.144],'milk',.026)
  m.box([0,1.831,-1.467],[1.821,.089,.164],'milk',.036)
  m.box([0,2.537,-1.467],[1.821,.063,.164],'milk',.021)
  for(let i=0;i<3;i++)pane(m,glass,[(i-1)*.58,2.184,-1.551],Math.PI,.462,.672)
  m.at([0,1.462,-1.72],[0,Math.PI,0],()=>{
    m.box([0,0,0],[1.61,.385,.067],'paint',.025)
    winged(m,0,0,.042,.461)
  })
  m.box([0,2.596,-.328],[2.181,.133,2.716],'line',.22)
  m.box([0,2.694,-.328],[2.453,.163,2.961],'milk',.267)
  m.box([0,2.779,-.328],[2.478,.114,2.958],'shadow',.278)
  m.box([0,2.84,-.328],[2.409,.095,2.899],'paint',.262)
  // Sun visor overhang and front lamp.
  m.box([0,2.597,-1.668],[1.919,.077,.444],'paint',.138)
  m.at([0,2.741,-1.865],[0,Math.PI,0],()=>{
    m.disc(O,.178,.163,'line',24)
    m.ring([0,0,.078],.152,.024,brass)
  })
  lights.disc([0,2.741,-1.958],.138,.025,0xffedab,23)
  for(const s of [-1,1]) {
    const x=s*1.041
    m.pipe([[x,2.857,-1.004],[x,2.99,-1.004],[x,3.021,-.951],[x,3.021,.723],[x,2.99,.784],[x,2.857,.784]],.028,'milk')
    m.rod([x,2.846,.13],[x,3.01,.13],.024,honey)
  }
  // Rear transom window, coat hooks and side lamp.
  m.box([0,2.544,.882],[1.807,.127,.189],teak,.055)
  m.box([0,1.839,.886],[1.865,.076,.198],'milk',.059)
  for(const x of [.286,.739])m.box([x,2.197,.873],[.081,.743,.11],'milk',.026)
  m.box([.517,1.89,.873],[.516,.071,.11],'milk',.021)
  m.box([.517,2.503,.873],[.516,.056,.11],'milk',.021)
  pane(m,glass,[.516,2.202,.942],0,.373,.575)
  lamp(m,lights,[-.816,2.143,1.057],.119,.257,0xffce68)
  m.rod([-.814,2.38,.876],[-.814,2.38,1.065],.034,brass)
  m.rod([-.814,2.257,1.052],[-.814,2.412,1.052],.031,dark)
  lifeRing(m,[.576,1.533,1.208],.273)
  chart(m)
  // Wheelhouse interior: low, well-worn wooden controls under a blue-green visor.
  instruments(m,lights)
  m.box([0,1.855,-.772],[1.605,.194,1.112],teak,.146)
  m.disc([-.287,2.039,-.223],.089,.16,brass)
  m.ring([-.287,2.039,-.153],.234,.034,plank,24)
  for(let i=0;i<6;i++) {
    const x=-.287+.261*Math.sin(i*TAU/6),y=2.039+.261*Math.cos(i*TAU/6)
    m.rod([-.287,2.039,-.153],[x,y,-.153],.016,honey)
  }
  m.box([.184,1.955,-.38],[.237,.143,.18],'line')
  if(m.detail)for(let i=0;i<3;i++)lights.disc([.109+i*.078,1.985,-.278],.021,.018,0xffbf4c)
}

function chimney(m:Model) {
  const [x,,z]=funnel
  m.at([x,2.843,z-.145],[.149,0,0],()=>{
    m.rod(O,[0,.216,0],.32,'line',20,.254)
    m.rod([0,.176,0],[0,.862,0],.245,'ink',23,.222)
    m.rod([0,.369,0],[0,.64,0],.249,'paint',24,.242)
    for(const y of [.348,.662])m.rod([0,y-.031,0],[0,y+.031,0],.256,'milk',24)
    m.rod([0,.827,0],[0,.891,0],.266,brass,24,.268)
    m.rod([0,.884,0],[0,1.021,0],.29,'line',24,.286)
    m.rod([0,1.021,0],[0,1.035,0],.21,0x090e19,20)
    if(m.detail)for(let i=0;i<8;i++){
      const a=TAU*i/8
      m.ball([Math.sin(a)*.261,.897,Math.cos(a)*.261],[.024,.021,.024],honey,6,4)
    }
  })
  // A short, forward-facing brass foghorn.
  m.rod([.624,2.868,-.384],[.624,3.039,-.384],.071,'line',11)
  m.rod([.624,3.031,-.18],[.624,3.031,-.486],.073,brass,11,.095)
  m.rod([.624,3.031,-.48],[.624,3.031,-.717],.09,honey,14,.177)
  m.ring([.624,3.031,-.713],.17,.024,brass)
  m.disc([.624,3.031,-.718],.157,.009,plank,16)
  // A skylight in a deep blue bezel.
  m.box([.378,2.9,.521],[.781,.095,.737],'line',.103)
  m.box([.378,2.953,.521],[.684,.035,.632],0x4f9ea8,.078)
  for(let i=0;i<3;i++)m.rod([.077+i*.296,2.976,.196],[.077+i*.296,2.976,.85],.017,honey)
}
function mast(m:Model,lights:Model){
  const z=flagOrigin[2]
  m.rod([0,2.875,z],[0,3.191,z],.164,'ink',14,.118)
  m.rod([0,3.19,z],[0,4.769,z],.067,teak,14,.042)
  m.ball([0,4.825,z],[.081,.09,.081],honey,11,8)
  for(const h of [3.16,3.445,4.01,4.61,4.737])m.rod([0,h-.026,z],[0,h+.026,z],h===3.16?.137:.078,brass,14)
  m.rod([-.766,3.534,z],[.766,3.534,z],.037,'milk',9)
  for(const s of [-1,1]) {
    m.ball([s*.787,3.534,z],[.062,.065,.06],honey,10,7)
    m.rod([0,3.926,z],[s*.745,3.555,z],.01,rope,5)
    m.rod([s*.684,3.534,z],[s*.963,2.937,.572],.011,rope,5)
    m.rod([s*.65,3.534,z],[s*.958,2.918,-1.593],.011,rope,5)
    m.rod([s*.958,2.869,-1.593],[s*.958,2.943,-1.593],.034,brass,8)
    m.rod([s*1.064,2.698,-1.75],[s*1.144,1.551,-2.101],.011,rope,5)
    m.ball([s*1.064,2.698,-1.75],[.034,.034,.034],brass,8,5)
    // Wooden signal stays and brass terminal caps.
    m.rod([s*.706,3.522,z],[s*.703,3.442,z],.046,brass,8)
  }
  lamp(m,lights,lantern.toArray(),.138,.293,0xffde77)
  m.rod([.046,4.739,z],[.157,4.835,z],.014,rope,6)
  m.rod([.11,4.406,z],[.157,4.334,z],.014,rope,6)
}
function parcel(m:Model,pos:V,yaw:number,size:V,color:Paint,ribbon:Paint){
  const [w,h,d]=size
  m.at(pos,[0,yaw,0],()=>{
    m.box([0,h*.5,0],size,color,.049)
    m.box([0,h*.5,0],[w+.011,h+.009,.053],ribbon)
    m.box([0,h*.5,0],[.055,h+.012,d+.009],ribbon)
    m.box([w*.26,h+.012,d*.259],[w*.339,.012,d*.273],salt)
    if(m.detail)for(let i=0;i<2;i++)m.box([w*.255,h+.019,d*(.23+i*.08)],[w*.208,.004,.012],teak)
    if(m.detail) {
      for(const s of [-1,1]) {
        m.at([s*.074,h+.035,0],[0,0,s*.241],()=>{
          m.ring(O,.062,.013,ribbon,12,5)
        })
      }
    }
  })
}
function cargo(m:Model){
  // Two canvas-covered mail hampers and their teak retaining slats.
  for (const s of [-1,1]) {
    const x=s*.659,z=2.427
    m.box([x,1.169,z],[.929,.54,1.218],plank,.108)
    for(let j=0;j<4;j++) {
      m.box([x,.98+j*.117,z],[.947,.09,1.231],j%2===0?0xbb7642:0xde9658,.059)
    }
    m.box([x,1.464,z],[.978,.151,1.258],'trim',.095)
    for(const dx of [-.31,.31]) {
      m.box([x+dx,1.212,z],[.063,.637,1.27],0x713c2e,.021)
      m.box([x+dx,1.344,3.072],[.104,.104,.04],brass,.017)
    }
    m.box([x,1.198,3.052],[.361,.231,.048],'paint',.021)
    envelope(m,x,1.198,3.087,.271)
  }
  m.box([.652,1.557,2.548],[.884,.119,.884],0x154259,.129)
  if(m.detail) {
    const piping:V[]=[]
    for(let corner=0;corner<4;corner++)for(let j=0;j<=4;j++){
      const a=TAU*(corner+j/4)/4
      piping.push([.652+(corner===0||corner===3?.309:-.309)+.135*Math.cos(a),
        1.569,2.548+(corner<2?-.309:.309)-.135*Math.sin(a)])
    }
    m.pipe(piping,.008,0x88b6b1,5,true)
  }
  parcel(m,[-.657,1.539,2.247],.048,[.844,.41,.743],0xf1b366,'sash')
  parcel(m,[-.624,1.946,2.161],-.238,[.5,.241,.482],'milk','trim')
  parcel(m,[-.657,1.539,2.837],-.068,[.729,.282,.359],0xc97f51,rope)
  // A tied canvas postbag with the lip gathered into a small ruffle.
  m.ball([.69,1.303,1.45],[.342,.444,.31],0xf2d398,15,10)
  m.rod([.69,1.6,1.47],[.651,1.887,1.514],.118,rope,12,.179)
  m.rod([.683,1.671,1.484],[.671,1.756,1.503],.148,'sash',12)
}
export function cabin(m:Model,glass:Model,lights:Model){
  mainCabin(m,glass,lights)
  chimney(m)
  mast(m,lights)
  cargo(m)
}
