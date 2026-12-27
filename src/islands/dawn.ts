import {Vector3,Vector2,type Mesh,type MeshBasicMaterial} from 'three'
import {type V,type C,type Brush,IslandArt,PI,TAU,add,polar,sin,cos,pigment as P,sh} from './atelier'
import {shelf,crag,tree,shrub,meadow,path} from './land'
import {quay,letter} from './quay'
import {drift} from './drift'
import {oldPouch} from './souvenirs'
import {smooth} from '../core/math'
import {plateAngle} from './kindle/rhythm'

const milk=0xe7d4ad, pale=0xffebc6, stone=0xb8a385
const teal=0x397775, verdigris=0x426e6b, copper=0xaf7742, ochre=0xe3974f

function ringTile(g:Brush,from:number,to:number,ri:number,ro:number,z:number,d:number,c:C){
  const arc=(angle:number,r:number,depth:number):V=>[r*cos(angle),r*sin(angle),depth]
  const A=arc(from,ri,z+d), B=arc(to,ri,z+d), C=arc(to,ro,z+d), D=arc(from,ro,z+d)
  const E=arc(from,ri,z-d), F=arc(to,ri,z-d), G=arc(to,ro,z-d), H=arc(from,ro,z-d)
  g.quad(A,B,C,D,c,.771,1.1)
  g.quad(E,F,G,H,c,.869,1.01)
  g.quad(A,D,H,E,c,.751,.91)
  g.quad(B,C,G,F,c,.711,.966)
  g.quad(A,B,F,E,c,.633,.83)
  g.quad(D,C,G,H,c,1.11,.941)
}

/** Joined meridians let the light graze the bronze without gaps at tube joints. */
function meridian(b:Brush,axis:'x'|'y',r:number,tube:number,tint:C){
  const turns=32,sides=6
  const ring=(angle:number)=>Array.from({length:sides},(_,i):V=>{
    const t=i*TAU/sides
    const rho=r+tube*cos(t),x=rho*cos(angle),y=rho*sin(angle),z=tube*sin(t)
    return axis==='x'?[z,x,y]:[x,z,y]
  })
  b.detail(1,()=>{
    let previous=ring(0)
    for(let i=1;i<=turns;i++){
      const next=ring(i*TAU/turns)
      b.stitch(previous,next,tint)
      previous=next
    }
  })
}

/** A broken outer trilithon, a geared brass race, then the small travelling sun.
 * The aperture stays open all the way through to the horizon. */
function daybreak(a:IslandArt,p:V){
  const {g,q}=a
  a.lamp.set(...p)
  const n=36
  g.at(p,0,()=>{
    for(let i=0;i<n;i++){
      const b=TAU*i/n,c=TAU*(i+1)/n
      const important=(i+1)%6===0
      const off=.216*sin(i*9.876)+.096*cos(i*5.28)
      const ro=14.77+off,ri=11.934+off*.374
      ringTile(g,b+.002,c-.002,ri,ro,off,1.664,sh(milk,1+.05*sin(i*3.769)))
      ringTile(g,b+.003,c-.003,ri-.133,ri+.241,off,1.794,verdigris)
      ringTile(g,b+.001,c-.001,ro-.326,ro+.034,off,1.809,stone)
      g.at([0,0,0],[0,0,(b+c)*.5-PI/2],()=>{
        for(const s of [-1,1]){
          g.block([0,13.377,(off+s*1.711)],[important?1.644:.411,important?1.954:1.181,.222],important?teal:copper)
          g.block([0,13.377,(off+s*1.792)],[important?.982:.183,important?1.397:.887,.222],important?P.gold:milk)
          if(important){
            g.paint('rune',()=>g.oval([0,13.444,off+s*1.965],[.337,.54,.166],0xffe7b9,7,4))
            g.glow([0,13.443,off+s*2.034],2.197,.91,0xffad67,true)
          }
          if(q&&i%2===0)for(const f of [-1,1]){
            g.block([f*.761,13.395,off+s*1.717],[.108,.827,.097],stone)
          }
        }
        if(i%3===1){
          g.block([0,14.984,off],[.886,.541,2.876],teal)
          g.block([0,15.222,off],[.598,.215,2.613],P.gold)
          g.tri([-.325,15.297,off],[.321,15.297,off],[0,16.407,off],P.gold)
        }
      })
    }
    for(const s of [-1,1]){
      g.arc([0,0,s*.773],11.644,.169,P.gold,'z',44)
      g.arc([0,0,s*1.23],11.281,.068,verdigris,'z',44)
    }
    // The sun's cardinal pointers.
    for(let i=0;i<4;i++)g.at([0,0,0],[0,0,PI*i/2],()=>{
      g.block([0,12.419,0],[1.667,1.691,3.691],teal)
      const point:V=[0,9.391,0]
      const rim:V[]=[[-.771,12.11,.063],[0,12.11,1.747],[.771,12.11,.063],[0,12.11,-1.747]]
      g.lid(rim,point,P.gold,.84,1.148)
      g.paint('rune',()=>g.oval([0,12.622,1.857],[.395,.396,.184],0xffeeb6,8,4))
    })
  })
  const ring=a.motion('brass calendar',p,b=>{
    const count=24
    b.silhouette(()=>b.arc([0,0,0],8.632,.139,P.gold,'z',48))
    b.arc([0,0,0],7.568,.083,copper,'z',48)
    for(let i=0;i<count;i++){
      const t=i*TAU/count
      if(i%4!==1)ringTile(b,t+.024,t+TAU/count-.024,7.639,8.546,0,.284,i%3?teal:copper)
      b.at([0,0,0],[0,0,t-PI/2],()=>{
        b.block([0,8.124,0],[.112,1.508,.729],P.gold)
        if(i%4===1){
          b.tube([0,8.076,-.561],[0,8.076,.561],.721,copper,8,.732,true)
          b.paint('beacon',()=>b.oval([0,8.084,0],[.547,.546,.74],0xffebd4,9,5))
        }
      })
    }
  })
  const face=a.motion('daybreak rays',p,b=>{
    for(const s of [-1,1])b.arc([0,0,s*.488],2.282,.104,copper,'z',24)
    b.arc([0,0,0],3.381,.075,P.gold,'z',28)
    for(let i=0;i<16;i++){
      const t=TAU*i/16
      b.at([0,0,0],[0,0,t],()=>{
        const ray=i%2?3.917:5.796
        const base:V[]=[[-.347,2.253,.0],[0,2.363,.377],[.347,2.253,0],[0,2.363,-.377]]
        b.lid(base,[0,ray,0],i%2?ochre:P.lightGold,.77,1.123)
        b.lid(base,[0,1.844,0],copper)
        if(i%2===0)b.paint('beacon',()=>b.oval([0,ray+.342,0],[.134,.178,.157],0xfff1d7,5,3))
      })
    }
  })
  const heart=a.motion('travelling sun',p,b=>{
    b.paint('beacon',()=>b.oval([0,0,0],[2.108,2.108,2.108],0xfffbd4,18,12))
    meridian(b,'x',2.183,.09,ochre)
    meridian(b,'y',2.162,.109,P.gold)
  })
  // The lens is larger than a normal lighthouse lamp. Give the solid centre
  // its own amber edge and internal bands, readable at arm's length.
  const lens=heart.getObjectByName('beacon') as Mesh
  const glass=(lens.material as MeshBasicMaterial).clone()
  const pulse={value:new Vector2(0,0)}
  lens.material=glass
  glass.customProgramCacheKey=()=>'tidepost.travelling.sun'
  glass.onBeforeCompile=shader=>{
    shader.uniforms.sunPulse=pulse
    const shared='varying vec3 vLens; varying vec3 vNormalLens; varying vec3 vEyeLens;\n'
    shader.vertexShader=shared+shader.vertexShader.replace('#include <project_vertex>',`
      #include <project_vertex>
      vLens=position;
      vNormalLens=normalMatrix*position;
      vEyeLens=-mvPosition.xyz;
    `)
    shader.fragmentShader=shared+'uniform vec2 sunPulse;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec3 p=normalize(vLens);
      vec3 n=normalize(vNormalLens);
      float t=sunPulse.x;
      float facing=clamp(dot(n,normalize(vEyeLens)),0.,1.);
      float stripe=sin(p.y*14.+sin(p.z*4.46-.38*t)*1.63+sin(p.x*5.72+.69*t));
      float cloud=.7*stripe+.32*sin(p.x*11.+p.z*18.+2.*stripe+.36*t);
      float glow=clamp(.137+.964*facing+.047*cloud,0.,1.);
      vec3 ember=mix(vec3(1.,.249,.042),vec3(1.,.978,.608),glow*glow);
      float glaze=pow(max(0.,dot(n,normalize(vec3(-.317,.463,.834)))),34.);
      ember+=vec3(.022,.047,.317)*glaze+vec3(.0,.109,.253)*pow(1.-facing,3.);
      vec3 sleeping=vec3(.059,.146,.162)*(.661+.333*facing+.067*cloud);
      diffuseColor.rgb=mix(sleeping,ember,sunPulse.y)+vec3(.103,.092,.053)*glaze;
    `)
  }
  a.onDispose(()=>glass.dispose())
  g.glow(p,8.741,.752,0xffb34e,true)
  a.animate((time,_dt,_night,lit)=>{
    pulse.value.set(time,lit)
    ring.rotation.z=.045*sin(time*.414)+lit*PI*.765
    ring.rotation.y=.124*sin(time*.658)*lit
    face.rotation.z=.05*time-lit*PI*.522
    if(a.kindleAge>=0){
      const t=a.kindleAge
      const raised=smooth((t-2.416)/.947)
      const gear=-plateAngle(t,0)
      const rays=-plateAngle(t,2)
      ring.rotation.z=gear+(PI*.765+.045*sin(time*.414))*raised
      ring.rotation.y*=raised
      const target=.05*time-PI*.522
      const rest=target-TAU*Math.round(target/TAU)
      face.rotation.z=rays+rest*raised
    }
    face.scale.setScalar(.672+.357*lit)
    face.position.y=p[1]+.285*sin(.927*time)*lit
    heart.position.y=face.position.y
    heart.rotation.set(.224*cos(time*.5),time*.335,.492*lit)
    heart.scale.setScalar(.683+.296*lit+.017*cos(time*1.792))
  })
  for(const s of [-1,1]){
    const fragments=a.motion('detached keystone',add(p,[s*15.397,5.672,0]),b=>{
      for(let i=0;i<5;i++){
        const c:V=[s*(1.669-.923*i),1.647*i,1.514*sin(i*4.83)]
        b.at(c,[.268,.49*i,.627*s],()=>{
          const sc=.551+.378*cos(i*2.473)
          b.block([0,0,0],[sc,sc*1.937,sc*.799],i%2?teal:milk)
          b.block([0,.116*sc,0],[sc*1.118,sc*.316,sc*.93],P.gold)
        })
      }
    })
    a.animate((t,_dt,_night,lit)=>{
      fragments.position.y=p[1]+5.171+.733*lit+.281*sin(t*1.372+s)
      fragments.rotation.z=s*(.131+.051*sin(t*.771))*lit
    })
  }
}

function pillar(a:IslandArt,p:V,h:number,tilt:number,w=1.498){
  const {g}=a
  g.at(p,[0,.163,tilt],()=>{
    g.block([0,-.219,0],[w*1.597,1.429,w*1.597],stone)
    g.block([0,.546,0],[w*1.385,.239,w*1.385],pale)
    g.block([0,h*.5,0],[w,h,w],milk)
    for(const t of [.801,h-.42]){
      g.block([0,t,0],[w*1.146,.328,w*1.146],teal)
      g.block([0,t+.193,0],[w*1.086,.097,w*1.086],P.gold)
    }
    g.block([0,h+.073,0],[w*1.25,.33,w*1.25],stone)
    for(let i=0;i<4;i++)g.at([0,0,0],i*PI/2,()=>{
      g.block([0,h*.524,w*.492],[w*.411,h*.642,w*.086],stone)
      g.paint('rune',()=>g.block([0,h*.532,w*.539],[w*.069,h*.611,w*.047],0xffecbe))
      g.at([0,h*.657,w*.561],[0,0,PI/4],()=>{
        g.block([0,0,0],[w*.352,w*.352,.084],verdigris)
        g.block([0,0,.048],[w*.231,w*.231,.088],copper)
      })
    })
    if(h>5){
      g.cyl([0,h+.264,0],w*.541,.754,P.brass,6,w*.311)
      g.paint('beacon',()=>g.oval([0,h+1.313,0],[.493,.926,.493],0xffeabe,7,4))
      g.glow([0,h+1.33,0],2.419,.764,0xff9966,true)
    }
  })
}

/** Brass lockbox at eye level on the very last basalt post. */
function timeCapsule(a:IslandArt,p:V){
  const {g}=a
  const yaw=.21
  g.at(p,yaw,()=>{
    g.shade([0,0,0],1.25,.974,.747)
    g.block([0,.119,0],[1.314,.239,.989],stone)
    g.block([0,.263,0],[1.198,.099,.914],milk)
    g.block([0,.86,0],[.843,1.115,.738],milk)
    g.block([0,.419,0],[.991,.173,.881],teal)
    g.block([0,1.28,0],[.997,.109,.887],copper)
    g.block([0,1.391,0],[1.264,.156,.976],pale)
    for(const x of [-.307,.307]){
      g.block([x,.846,.369],[.05,.688,.025],stone)
    }
    g.at([0,.839,.391],[0,0,PI/4],()=>{
      g.block([0,0,0],[.319,.319,.083],teal)
      g.block([0,0,.053],[.224,.224,.095],P.gold)
      g.paint('rune',()=>g.block([0,0,.125],[.132,.132,.055],0xffda97))
    })
    g.block([0,1.577,0],[1.118,.258,.772],teal)
    g.block([0,1.512,0],[1.172,.094,.824],P.brass)
    for(const side of [-1,1]){
      g.block([0,1.841,.321*side],[1.111,.591,.119],0xab673c)
      g.block([side*.496,1.85,0],[.136,.595,.738],0x8a623d)
      g.block([side*.413,1.855,.406],[.088,.611,.064],P.gold)
      g.block([side*.574,1.846,0],[.038,.611,.084],P.gold)
      for(let j=0;j<4;j++){
        g.oval([side*.411,1.626+.151*j,.446],[.024,.024,.02],P.lightGold,5,3)
      }
      g.arc([side*.621,1.929,0],.119,.025,P.gold,'x',11)
    }
    for(const h of [1.64,2.118])g.block([0,h,0],[1.164,.081,.822],P.brass)
    g.block([0,1.871,.401],[.706,.391,.074],verdigris)
    letter(g,[0,1.873,.451],.468,P.ivory,copper)
    g.oval([0,1.803,.482],[.059,.061,.028],P.brass,7,4)
    g.cyl([0,1.761,.531],.019,.061,P.ink,6,.021)
    g.oval([0,1.826,.529],[.025,.024,.024],P.ink,6,3)
    for(let i=0;i<5;i++){
      const y=1.882+i*.049
      g.block([0,y,.135-i*.082],[.734,.043,.341],i%2?P.ivory:P.plaster)
    }
    // Two folded scallops around the address label.
    for(const s of [-1,1]){
      const x=.276*s
      for(let j=0;j<4;j++){
        const t=(j-1.5)*.51
        g.tube([x,1.791,.464],[x+.085*sin(t),1.794+.095*cos(t),.485],.011,0xffd9ae,4,.023,true)
      }
    }
    g.glow([0,1.916,.534],.942,.418,0xffc582,true)
    a.keepsake=new Vector3(...g.place([0,2.225,.399]))
  })
  const hinge=add(p,polar(yaw,-.365,2.165))
  const lid=a.motion('lockbox lid',hinge,b=>{
    b.block([0,.069,.367],[1.174,.123,.826],0xbe8554)
    b.block([0,.152,.367],[1.086,.097,.717],P.brass)
    b.block([0,.214,.367],[.902,.073,.566],verdigris)
    b.block([0,.256,.367],[.842,.031,.465],0xc38a43)
    for(const t of [-1,1])b.block([t*.433,.133,.367],[.091,.176,.822],P.gold)
    b.tube([-.56,.041,.011],[.56,.041,.011],.069,P.gold,8,.069,true)
    b.block([0,-.086,.799],[.151,.29,.08],P.gold)
    b.block([0,-.006,.354],[.891,.034,.552],0x754835)
  })
  const packet=a.motion('a twelve-year letter',add(p,polar(yaw,.035,2.065)),oldPouch)
  lid.rotation.order='YXZ';packet.rotation.order='YXZ'
  a.animate((t,_dt,_night,lit)=>{
    lid.rotation.y=yaw;lid.rotation.x=-1.898*lit
    const lift=Math.max(0,Math.min(1,(lit-.217)/.759))
    const roll=lift*lift*(3-2*lift)
    packet.visible=lit>.105&&a.distance<178
    packet.position.y=p[1]+1.991+.478*roll+.027*roll*sin(t*1.653)
    packet.rotation.set(-1.558+1.398*roll,yaw+.047*sin(t),.104*roll,'YXZ')
  })
}

export function dawn(a:IslandArt){
  const {g,dice:d}=a
  const anchor:V=[0,15.138,-3.071]
  for(const s of [-1,1]){
    shelf(a,[s*14.769,4.383,-2.652],7.817,10.377,{grass:0x8f9b64,stone:0x837e7a,rim:0xb39a76})
    shelf(a,[s*13.04,6.719,-2.421],5.923,7.828,{grass:0x8da36b,stone:0x878475,rim:0xaf946c,foot:2.677})
    shelf(a,[s*10.776,3.223,9.459],5.381,5.211,{grass:0xa3aa63,stone:0x9c8d74})
    for(let i=0;i<17;i++){
      const t=i*TAU/17
      const p=add([s*14.236,.473,-2.611],[sin(t)*7.919,0,cos(t)*10.395])
      crag(a,p,[d.range(1.642,2.867),d.range(1.247,3.862),2.419],d.pick([0x827971,0x7f7c79,0x907f6d]),0x7b8b56,true)
    }
    for(const [x,y,z,w,h] of [[18.122,4.279,1.118,1.935,8.697],[12.513,6.74,1.082,2.167,4.714],[17.071,4.273,-6.294,1.439,5.262],
      [11.937,3.219,8.897,1.538,6.701],[9.088,3.24,11.286,1.047,3.897],[4.051,2.639,14.139,1.032,3.21]]){
      pillar(a,[x*s,y,z],h*d.range(.801,1.13),s*d.range(-.08,.167),w)
    }
    tree(a,[s*17.193,4.366,3.247],4.639,'pine')
    tree(a,[s*12.251,3.211,11.39],3.51,'pine')
    tree(a,[s*14.246,6.576,-6.234],5.38,'pine')
  }
  shelf(a,[0,2.65,14.475],8.918,7.068,{grass:0xacb36e,stone:0x897f72,rough:.058,segments:21})
  shelf(a,[0,2.976,-3.433],6.119,6.178,{grass:0x83945b,stone:0x826f63,rim:0x9c8c72})
  g.cyl([0,2.796,-3.427],5.287,.472,stone,16)
  g.cyl([0,3.269,-3.427],4.783,.208,pale,16)
  g.cyl([0,3.487,-3.427],4.565,.188,verdigris,16)
  g.arc([0,3.697,-3.427],3.797,.073,P.gold,'y',32)
  g.arc([0,3.68,-3.427],2.379,.079,P.gold,'y',24)
  for(let i=0;i<15;i++){
    const f=i/14,z=10.971-11.337*f
    const h=2.754+.91*f
    g.block([0,h-.29,z],[4.629,.634,.801],i%2?milk:0xcdba94)
    for(const s of [-1,1]){
      g.block([2.027*s,h+.047,z],[.21,.092,.801],teal)
      if(i%3===0){
        g.cyl([1.986*s,-1.602,z],.414,h+1.743,stone,7,.392)
        g.block([s*2.034,h+.289,z],[.452,.735,.459],teal)
        g.paint('beacon',()=>g.oval([s*2.033,h+.812,z],[.178,.299,.177],0xffddb5,6,3))
      }
    }
  }
  path(g,[[0,2.663,17.29],[0,2.657,11.081]],3.487,0xd1b27b)
  for(const s of [-1,1]){
    for(const [x,z] of [[3.568,11.782],[4.334,15.73],[6.023,12.47],[6.539,16.311]]){
      shrub(a,[x*s,2.615,z],1.043)
    }
    meadow(a,[s*3.936,2.645,16.162],2.249,1.334,52,[0xffcb71,0xffbc68,0xffefaf])
    crag(a,[s*7.324,.22,16.118],[2.995,1.832,2.741],0x8f8777,0x89934d,true)
  }
  daybreak(a,anchor)
  drift(a,[[-4.615,5.918,2.319],[4.811,6.541,.123],[1.64,13.919,-1.742]],118,[0xffeab3,0xef9256,0xffcd68],.214,'rise',4.665)
  quay(a)
  timeCapsule(a,[.741,1.359,a.r+3.775])
}
