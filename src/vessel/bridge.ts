import { BufferAttribute, DoubleSide, Group, ShaderMaterial } from 'three'
import { attach, Model, O, step, TAU, unlit, type V } from './model'
import { brass, dark, honey, teak, rope, salt } from './hull'

/** A genuine opening. The cabin contents move behind the glass as the camera
 * passes, with narrow rubber gaskets protecting the coloured wooden frames. */
export function pane(m:Model,glass:Model,pos:V,yaw:number,w:number,h:number) {
  const x=w*.5,y=h*.5
  m.at(pos,[0,yaw,0],()=>{
    for(const s of [-1,1]) {
      m.box([0,s*(y+.014),-.012],[w+.067,.044,.053],'line')
      m.box([s*(x+.015),0,-.012],[.044,h+.011,.052],'line')
      if(m.detail)m.box([s*(x+.034),0,-.067],[.031,h+.07,.063],teak)
    }
    m.box([0,-y-.029,.013],[w+.103,.033,.083],teak,.022)
    if(m.high) {
      m.box([0,-y+.027,.018],[w,.013,.032],brass)
      m.box([0,y-.028,.018],[w,.011,.024],'ink')
    }
  })
  glass.at(pos,[0,yaw,0],()=>{
    const i=glass.length
    glass.point(-x-.002,-y-.002,0,0xffffff)
    glass.point(x+.002,-y-.002,0,0xffffff)
    glass.point(x+.002,y+.002,0,0xffffff)
    glass.point(-x-.002,y+.002,0,0xffffff)
    glass.quad(i,i+1,i+2,i+3)
  })
}

export function daylight(root:Group,glass:Model,lights:Model) {
  const watch={value:0},darkness={value:0}
  const material=new ShaderMaterial({
    name:'潮汐邮局 · 舷窗倒影',
    transparent:true, depthWrite:false, toneMapped:false, side:DoubleSide, forceSinglePass:true,
    uniforms:{uDark:darkness,uClock:watch},
    vertexShader:`
      attribute vec2 corner;
      varying vec3 vNormalW;
      varying vec3 vPos;
      varying vec2 vFrame;
      varying vec3 vRoom;
      void main() {
        vFrame=corner;
        vRoom=position;
        vNormalW=normalize(mat3(modelMatrix)*normal);
        vec4 world=modelMatrix*vec4(position,1.);
        vPos=world.xyz;
        gl_Position=projectionMatrix*viewMatrix*world;
      }
    `,
    fragmentShader:`
      uniform float uDark;
      uniform float uClock;
      varying vec3 vNormalW;
      varying vec3 vPos;
      varying vec2 vFrame;
      varying vec3 vRoom;
      float stripe(float t,float c,float w,float blur) {
        return 1.-smoothstep(w,w+blur,abs(t-c));
      }
      void main() {
        vec3 view=normalize(cameraPosition-vPos);
        vec3 n=normalize(vNormalW);
        vec3 reflection=reflect(-view,n);
        float edge=pow(1.-abs(dot(view,n)),2.);
        float line=reflection.y+.029*sin(vRoom.x*11.+vRoom.z*6.+uClock*1.326);
        float sky=smoothstep(-.09,.046,line);
        float horizon=exp(-abs(line)*13.4);
        vec3 day=mix(vec3(.026,.127,.167),vec3(.13,.353,.491),sky);
        day+=horizon*vec3(.137,.198,.204);
        vec3 lit=mix(vec3(.693,.178,.036),vec3(1.0,.587,.154),vFrame.y*.5+.5);
        vec3 current=mix(day,lit,uDark);
        vec3 tangent=cross(n,vec3(0.,1.,0.));
        float strip=vFrame.x-vFrame.y*.32+.336*dot(reflection,tangent);
        float aa=clamp(fwidth(strip)*.697,.007,.109);
        float ribbon=stripe(strip,-.527,.097,aa)+stripe(strip,-.276,.028,aa);
        float reflectionMask=(1.-smoothstep(.796,.964,abs(vFrame.y)))*(.5+.5*sky);
        current+=vec3(.21,.319,.319)*reflectionMask*ribbon*(1.-uDark*.75);
        float bevel=1.-smoothstep(.016,.133,1.-max(abs(vFrame.x),abs(vFrame.y)));
        current*=1.-.273*bevel;
        float inside=gl_FrontFacing?1.:.359;
        float opacity=mix(.531,.626,uDark)+.246*edge+.066*ribbon+.134*bevel;
        gl_FragColor=vec4(current,inside*min(.936,opacity));
        #include <colorspace_fragment>
      }
    `,
  })
  const windows=attach(root,glass,material,'舷窗 · 海光',false).mesh
  const frame:number[]=[]
  for(let i=0;i<glass.length;i+=4)frame.push(-1,-1,1,-1,1,1,-1,1)
  windows.geometry.setAttribute('corner',new BufferAttribute(new Float32Array(frame),2))
  windows.renderOrder=1
  const lamps=attach(root,lights,unlit(),'航灯 · 舱内仪表',false).mesh
  return (time:number,night:number)=>{
    darkness.value=step(0,.837,night)
    watch.value=time
    lamps.material.color.setHex(0xffedc7).multiplyScalar(1.21+.476*night)
  }
}

function dial(m:Model,x:number,y:number,z:number,r:number,hour:number) {
  m.at([x,y,z],[-.239,0,0],()=>{
    m.disc(O,r,.089,'line',18)
    m.disc([0,0,.044],r*.813,.016,0xffebbc,18)
    m.ring([0,0,.054],r*.88,.013,brass,18,6)
    if(m.high)for(let i=0;i<8;i++){
      const a=i*TAU/8
      m.rod([r*.57*Math.cos(a),r*.57*Math.sin(a),.058],[r*.746*Math.cos(a),r*.746*Math.sin(a),.058],.004,dark,4)
    }
    m.rod([0,0,.062],[r*.667*Math.cos(hour),r*.667*Math.sin(hour),.062],.007,'sash',5)
    m.disc([0,0,.066],.014,.011,dark,8)
  })
}

export function chart(m:Model) {
  // A weathered map on the hatch with a compass rose, a thread and three
  // thumbtacks. Everything is geometry, including the little island outlines.
  m.at([-.397,1.437,1.111],[0,0,0],()=>{
    m.box(O,[.856,.449,.102],teak,.037)
    m.box([0,0,.052],[.783,.381,.018],'line')
    m.box([0,0,.064],[.743,.346,.013],0x97c7bf)
    for(const x of [-.15,.118])m.box([x,0,.072],[.008,.344,.004],0xe0ecd0)
    const route:V[]=[[-.253,-.041,.085],[-.199,.089,.086],[.045,.061,.085],[.223,-.083,.085]]
    for(let i=0;i<route.length;i++){
      const [x,y]=route[i]
      m.ball([x,y,.073],[.071,.041,.008],0xeac082,10,6)
      m.ball([x+.027,y+.018,.079],[.046,.029,.008],0x61987a,8,5)
      m.disc([x,y,.092],.018,.023,i===0?'sash':brass,8)
    }
    m.pipe(route,.008,'sash',5)
    if(m.detail)for(const s of [-1,1])for(const t of [-1,1])m.disc([s*.391,t*.18,.055],.016,.024,honey,7)
  })
}

export function instruments(m:Model,lights:Model) {
  m.box([0,1.956,-.781],[1.553,.047,.879],0x915331,.094)
  m.box([0,1.981,-1.23],[1.586,.119,.211],'ink',.057)
  m.box([0,2.028,-1.275],[1.494,.067,.159],teak,.036)
  for(const s of [-1,1]) {
    const x=s*.626
    m.rod([x,2.041,-1.287],[x,2.194,-1.287],.024,brass,6)
  }
  m.rod([-.636,2.183,-1.287],[.636,2.183,-1.287],.021,honey,7)
  // A binnacle, a pair of pressure dials and a quadrant throttle.
  m.rod([-.301,1.968,-.775],[-.301,2.097,-.775],.183,'line',13,.151)
  m.rod([-.301,2.088,-.775],[-.301,2.137,-.775],.167,brass,14)
  m.ball([-.301,2.121,-.775],[.148,.117,.148],0x247f86,15,8)
  m.rod([-.386,2.222,-.776],[-.206,2.222,-.776],.012,honey)
  dial(m,.128,2.047,-.841,.131,1.24)
  if(m.detail)dial(m,.397,2.033,-.844,.094,2.04)
  m.box([.529,1.983,-.428],[.279,.123,.231],'line',.043)
  m.rod([.531,2.038,-.429],[.544,2.247,-.36],.021,brass)
  m.ball([.544,2.247,-.36],[.057,.044,.051],'sash',10,7)
  // An enamel mug, a folded note and a pencil on the chart table.
  m.rod([-.635,1.96,-.443],[-.635,2.116,-.443],.071,salt,14)
  m.rod([-.635,2.116,-.443],[-.635,2.123,-.443],.059,0x6d3926,13)
  m.ring([-.706,2.047,-.443],.047,.012,salt,12,6)
  m.at([.446,1.987,-1.04],[0,.147,0],()=>{
    m.box(O,[.468,.017,.262],0xffeabf)
    m.rod([-.16,.017,.031],[.087,.017,.074],.011,'sash',6)
  })
  // Tucked into the aft bulkhead is a stack of post books.
  for(let i=0;i<4;i++){
    const h=.196+i*.027
    m.box([.394+i*.079,1.821+h*.5,.625],[.071,h,.159],i%2?0x953535:0x287982,.012)
    m.box([.394+i*.079,1.883,.713],[.067,.018,.013],honey)
  }
  for(const s of [-1,1]) {
    m.rod([.641*s,2.478,.706],[.641*s,2.528,.706],.058,teak,9)
    lights.ball([.641*s,2.463,.706],[.048,.057,.048],0xffcf64,9,6)
  }
  m.pipe([[-.74,2.486,.745],[-.793,2.357,.802],[-.773,2.214,.84]],.009,rope,5)
}
