import { DoubleSide, type Group, Mesh, PlaneGeometry, ShaderMaterial } from 'three'
import { p } from '../../office/joinery'
import { O, TAU } from '../model'
import { courseAngle, speedAngle, wheelAngle } from './motion'
import { chartHeight, chartUV, chartWidth } from './dials'
import type { Deck } from './deck'

function helm(s:Deck){
  const bracket=s.mount('舵机柱')
  const base=s.parts()
  base.panel([0,-.082,0],.207,.287,.118,p.deep,.048)
  base.disc(O,.102,.059,p.bronze,35)
  base.ring([0,0,.027],.087,.007,p.light,32)
  base.disc([0,0,.057],.067,.091,p.navy,29)
  base.disc([0,0,.117],.059,.131,p.bronze,26)
  s.seal('舵柱 · 铜轴承',base,bracket)
  const fork=s.mount('斜置舵轮')
  const wheel=s.mount('主舵 · 八根轮辐',fork)
  const m=s.parts()
  // Turned teak grips with bronze ferrules and a working king spoke.
  const rim=.15
  m.ring(O,rim,.015,p.teak,65,12)
  for(const z of [-.012,.012])m.ring([0,0,z],rim,.0032,p.bronze,61,6)
  m.ring([0,0,.009],rim-.011,.0027,p.ash,54,5)
  for(let j=0;j<8;j++) {
    const head=j===0
    const angle=j*TAU/8
    m.at(O,[0,0,angle],()=>{
      m.lathe(O,[[.031,.013],[.051,.0134],[.057,.0147],[.064,.011],[.089,.0072],
        [.107,.008],[.121,.011],[.126,.009],[.139,.012]],p.elm,11)
      for(const h of [.046,.059,.123,.132])m.post([0,h,0],.004,.0132,p.brass,10)
      m.lathe(O,[[.157,.014],[.164,.014],[.169,.0097],[.181,.011],[.193,.014],[.202,.0113],[.208,.0034]],
        head?'paint':p.teak,14)
      m.post([0,.163,0],.009,.015,p.bronze,13)
      m.post([0,.168,0],.0034,.014,p.light,13)
      m.ball([0,.196,.011],[.004,.006,.0017],head?p.fine:p.pine,8,5)
      m.at([0,rim,0],[0,0,0],()=>{
        m.horizontal(O,.033,.017,head?p.light:p.brass,16)
        m.disc([0,0,.016],.0071,.004,p.dull,10)
        m.tack([0,0,.018],.0049,p.light)
      })
    })
    if(m.detail){
      for(const u of [-.143,.143]) {
        const x=Math.sin(angle+u)*rim,y=Math.cos(angle+u)*rim
        m.at([x,y,0],[0,Math.PI*.5,-angle-u],()=>m.ring(O,.0154,.0022,head?p.thread:p.strap,12,5))
      }
    }
  }
  m.disc(O,.051,.052,p.bronze,31)
  m.disc([0,0,.027],.047,.013,p.brass,31)
  m.ring([0,0,.035],.039,.0037,p.fine,28,7)
  m.disc([0,0,.035],.035,.008,'paint',26)
  m.ring([0,0,.04],.032,.0017,'edge',26,5)
  m.panel([0,0,.041],.034,.021,.003,p.cream,.002)
  for(const side of [-1,1]){
    m.rod([side*.016,.009,.043],[0,-.002,.043],.0012,'shadow',5)
    for(let j=0;j<3;j++)m.rod([side*.02,.004-.004*j,.041],[side*(.029-.002*j),.004-.004*j,.041],.0013,p.fine,5)
  }
  for(let i=0;i<6;i++){
    const a=i*TAU/6
    m.tack([Math.sin(a)*.045,Math.cos(a)*.045,.035],.0031,p.dull)
  }
  s.seal('握柄与邮班珐琅舵帽',m,wheel)
  s.steps.push((_frame,b,_opts,p)=>{
    s.place(bracket,p.pilot,p.helmY+.004,.911,p.wheelScale)
    s.place(fork,p.pilot,p.helmY,.539,p.wheelScale)
    fork.rotation.set(-.246,.028,0,'YXZ')
    wheel.rotation.z=wheelAngle(b.rudder)
  })
}

function gauges(s:Deck){
  const highlights=new ShaderMaterial({
    depthWrite:false,transparent:true,toneMapped:false,side:DoubleSide,forceSinglePass:true,
    uniforms:{tilt:{value:0},dark:{value:0},flash:{value:0}},
    vertexShader:`varying vec2 vUV;void main(){vUV=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 vUV;uniform float tilt,dark,flash;
      void main(){
        float r=length(vUV);if(r>1.)discard;
        float strip=vUV.x+.346*vUV.y+tilt;
        float glass=1.-smoothstep(.041,.163,abs(strip+.379));
        float line=1.-smoothstep(.011,.046,abs(strip+.164));
        float arc=smoothstep(.714,.994,r)*smoothstep(-.083,.92,vUV.y);
        float bevel=smoothstep(.924,.978,r);
        float scratch=(1.-smoothstep(.004,.019,abs(r-.891)))*smoothstep(.47,.938,-vUV.x);
        vec3 color=mix(vec3(.783,.943,1.),vec3(1.,.637,.273),dark);
        color=mix(color,vec3(.08,.047,.023),bevel);
        color=mix(color,vec3(1.,.699,.243),flash*.687);
        gl_FragColor=vec4(color,(.107*glass+.139*line+.17*arc+.28*bevel+.27*scratch)*(.82+.18*dark+.54*flash));
        #include <colorspace_fragment>
      }`,
  })
  for(const id of ['speed','rose'] as const){
    const compass=id==='rose',r=compass?.083:.078
    const mount=s.mount(compass?'方位罗盘':'航速表')
    const m=s.parts()
    m.disc([0,0,-.012],r+.017,.047,p.navy,37)
    m.disc([0,0,.003],r+.012,.047,p.bronze,37)
    m.disc([0,0,.018],r+.009,.021,p.light,37)
    m.ring([0,0,.026],r+.004,.0052,p.brass,42,8)
    m.ring([0,0,.027],r-.001,.0032,p.dull,37,6)
    for(let i=0;i<4;i++){
      const a=(i+.5)*Math.PI*.5
      m.tack([Math.cos(a)*(r+.009),Math.sin(a)*(r+.009),.028],.0029,p.fine)
    }
    if(compass){
      m.tri([-.01,r+.01,.036],[.01,r+.01,.036],[0,r-.009,.036],p.pilot)
      m.disc([0,0,.034],.005,.006,p.light,12)
    }
    s.seal(compass?'罗盘座':'航速表壳',m,mount)
    const face=s.face.put(mount,id,[0,0,.03],r*1.97,r*1.97)
    const moving=s.mount('指针',mount)
    if(!compass){
      const pointer=s.parts()
      pointer.rod([0,-.021,.035],[0,.061,.035],.0037,p.vermilion,6,.0013)
      pointer.disc([0,0,.037],.008,.006,p.navy,13)
      pointer.tack([0,0,.041],.004,p.brass)
      s.seal('黄铜表芯和红针',pointer,moving)
    }
    const lens=new Mesh(new PlaneGeometry(r*1.93,r*1.93),highlights)
    lens.name='防水玻璃';lens.position.z=.043;lens.renderOrder=3;mount.add(lens)
    s.steps.push((_frame,b,opts,p)=>{
      const x=compass?p.compass:p.speed
      s.place(mount,x,p.meterY,.906,p.meterScale)
      mount.rotation.set(-.196,p.tall?(compass?-.112:.12):-.103,0,'YXZ')
      if(compass)face.rotation.z=courseAngle(b.yaw)
      else moving.rotation.z=speedAngle(b.speed)
      highlights.uniforms.tilt.value=b.heel*.49+.17*Math.sin(b.yaw)
      highlights.uniforms.dark.value=opts.night
      highlights.uniforms.flash.value=s.gauges.flash
    })
  }
}

function telegraph(s:Deck){
  const mount=s.mount('车钟与操纵杆')
  const base=s.parts(),lever=s.parts()
  base.panel([0,.028,-.017],.208,.193,.083,p.navy,.027)
  base.panel([0,.036,.014],.199,.164,.031,p.bronze,.022)
  base.panel([0,.049,.031],.191,.139,.012,p.deep,.011)
  base.ring([0,0,.042],.063,.006,p.dull,19,6,1.53,.821)
  base.ring([0,0,.044],.058,.004,p.light,20,6,1.481,.83)
  for(const x of [-.089,.089])for(const y of [-.013,.112])base.tack([x,y,.038],.0031,p.fine)
  base.disc([-.072,.094,.041],.0103,.007,p.bronze,14)
  base.ring([-.072,.094,.045],.008,.0019,p.light,14,6)
  base.ball([-.072,.094,.045],[.0063,.0063,.0039],p.keeper,11,7)
  base.disc([0,0,.041],.031,.064,p.navy,19)
  base.disc([0,0,.068],.023,.027,p.brass,15)
  base.tack([0,0,.082],.011,p.bronze)
  s.seal('刻度盘与车钟座',base,mount)
  s.face.put(mount,'lever',[0,.049,.039],.181,.125)
  const pivot=s.mount('进退杆',mount,[0,0,.057])
  lever.rod(O,[0,.099,0],.009,p.brass,11,.006)
  lever.rod([0,.012,.006],[0,.088,.006],.0024,p.fine,5)
  lever.post([0,.093,0],.009,.013,p.brass,13)
  lever.lathe(O,[[.093,.009],[.1,.017],[.114,.023],[.127,.02],[.136,.011],[.137,.004]],'paint',17)
  lever.hoop([0,.102,0],.019,.003,p.light,14,6)
  lever.ball([-.006,.126,.016],[.006,.004,.0021],'edge',8,5)
  lever.post([0,.138,0],.006,.009,p.brass,11)
  s.seal('车钟 · 漆木手柄',lever,pivot)
  s.steps.push((_f,_b,_o,p)=>{
    s.place(mount,p.lever,p.leverY,.797,p.engineScale)
    mount.rotation.set(-.139,-.109,0,'YXZ')
    const power=s.gauges.lever
    pivot.rotation.set(-.283*power,-.013,.212-.847*power,'ZXY')
  })
}

function chart(s:Deck){
  const folder=s.mount('航路夹')
  const m=s.parts()
  m.panel([0,0,-.007],chartWidth+.019,chartHeight+.02,.014,p.strap,.009)
  m.panel([.004,-.003,0],chartWidth+.003,chartHeight+.004,.008,p.ivory,.004)
  m.panel([-.027,.102,.009],.093,.027,.013,p.brass,.005)
  m.horizontal([-.027,.101,.019],.076,.008,p.dull,11)
  m.horizontal([-.027,.105,.021],.079,.006,p.light,11)
  m.panel([-.027,.094,.016],.069,.014,.005,p.bronze,.003)
  // The little enamel pin on the chart is a keepsake from the cat.
  m.disc([.127,.083,.014],.0175,.007,p.bronze,17)
  m.ring([.127,.083,.018],.0152,.0024,p.light,17,6)
  m.disc([.127,.083,.018],.0139,.002,p.claret,17)
  m.ball([.127,.080,.021],[.0058,.0048,.0018],p.lamp,9,5)
  for(let j=0;j<4;j++){
    const a=(j-1.5)*.684
    m.ball([.127+.009*Math.sin(a),.080+.009*Math.cos(a),.021],[.0022,.0026,.0016],p.lamp,7,4)
  }
  s.seal('海图纸边与铜夹',m,folder)
  s.face.put(folder,'chart',[0,0,.0045],chartWidth,chartHeight,true)
  const pointer=s.parts()
  pointer.tri([-.008,-.011,0],[.008,-.011,0],[0,.016,0],p.vermilion)
  pointer.ring([0,0,-.001],.018,.0019,p.ink,17,5)
  pointer.ring([0,0,-.001],.021,.0013,p.cream,17,5)
  const arrow=s.seal('海图 · 本船位置',pointer,folder)
  const letter=s.mount('随船邮件')
  const parcel=s.parts()
  parcel.panel(O,.212,.135,.009,p.ivory,.006)
  parcel.panel([-.017,.065,.007],.034,.021,.008,p.brass,.005)
  s.seal('小信封与邮票的爪印',parcel,letter)
  s.face.put(letter,'mail',[0,0,.006],.203,.13,true)
  parcelStamp(s,letter)
  s.steps.push((_f,b,_o,p)=>{
    s.place(folder,p.chart,p.chartY,.86,p.mapScale)
    folder.rotation.set(-.204,p.tall?-.013:.104,p.tall?.037:.098,'YXZ')
    const [x,y]=chartUV(b.x,b.z)
    arrow.position.set((x-.5)*chartWidth,(.5-y)*chartHeight,.012)
    const border=Math.min(Math.min(x,1-x)*chartWidth,Math.min(y,1-y)*chartHeight)
    arrow.scale.setScalar(Math.min(1,border/.024))
    arrow.rotation.z=b.yaw
    s.place(letter,.932,.816,.929,p.scale*.756)
    letter.rotation.set(-.08,-.208,-.128+.041*s.gauges.seal-.017*s.gauges.pet,'YXZ')
    letter.position.y+=.011*s.gauges.seal
    letter.visible=!p.tall&&!_o.touch
  })
}

function parcelStamp(s:Deck,letter:Group){
  const wax=s.mount('邮票的爪印',letter,[.061,-.042,.007])
  const m=s.parts()
  m.disc(O,.021,.002,p.bronze,22)
  m.ring([0,0,.001],.0203,.0017,p.lamp,23,5)
  s.seal('蜡印 · 金边',m,wax)
  s.face.put(wax,'brass',[0,0,.0017],.041,.041)
  s.steps.push(()=>{
    const react=s.gauges.pet+s.gauges.seal
    wax.scale.setScalar(1+.064*react)
    wax.rotation.z=.103*s.gauges.pet-.051*s.gauges.seal
  })
}

export function controls(s:Deck){helm(s);gauges(s);telegraph(s);chart(s)}
