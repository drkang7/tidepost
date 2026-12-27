import { BufferAttribute, Color, DynamicDrawUsage, Group, MeshPhongMaterial } from 'three'
import type { Quality } from '../contracts'
import { attach, clamp, ink, mix, Model, step, TAU, type V } from './model'

const milk=0xfff2d6, soot=0x302839, ginger=0xfa9035, blush=0xf99781, iris=0x271c2d
interface Range {from:number;to:number;side:number}

/** A single continuous head surface. The blaze between the two ears, the
 * orange tabby stripes and the charcoal patch follow the cheek curvature. */
function fur(m:Model) {
  const quarters=m.count(12,8),segments=4*quarters,latitudes=m.count(31,19)
  const start=m.length
  const color=new Color()
  for(let j=0;j<=latitudes;j++){
    const phi=(j/latitudes-.5)*(Math.PI-.002)
    const u=Math.sin(phi),r=Math.cos(phi)
    // Give each colour boundary its own meridians. At a different LOD the
    // blaze still follows a smooth curve, without stair steps over the eyes.
    const w=.916-.659*step(.081,.983,u)+.034*Math.cos(8.47*u+.46)
    for(let i=0;i<segments;i++){
      const k=Math.min(i,segments-i)
      const theta=k<quarters?(w-.031)*k/(quarters-1):
        mix(w+.031,Math.PI,(k-quarters)/quarters)
      const a=i>2*quarters?-theta:theta,xx=Math.sin(a)*r,zz=Math.cos(a)*r
      const low=step(.14,-.364,u)
      const x=xx*(.332+.026*low)
      const y=u*.294
      const z=zz*(zz>0?.285:.27)
      const side=theta
      const mask=step(w-.033,w+.034,side)*step(-.196,-.052,u+.163*step(-.1,-.91,zz)+.053*xx)
      color.copy(ink(milk)).lerp(ink(xx<0?soot:ginger),mask)
      if(xx>0) {
        const stripe=.79*Math.pow(Math.max(0,Math.sin(11.39*side+2.67*u)),8)
        color.lerp(ink(0xd7632b),mask*stripe*step(.134,.823,u))
      } else {
        color.lerp(ink(0x594455),mask*.39*step(.36,.95,u))
      }
      const cheeks=step(.191,.031,Math.hypot((Math.abs(xx)-.679)*.873,(u+.196)*1.3))*step(.21,.83,zz)
      color.lerp(ink(blush),cheeks*.823)
      m.point(x,y,z,color,.793+.238*step(-.956,.273,u))
    }
    if(j>0)m.join(m.length-2*segments,m.length-segments,segments)
  }
  m.cover(start,segments,true);m.cover(m.length-segments,segments)
}

function ear(m:Model,s:number) {
  const coat=s<0?soot:ginger
  m.at([s*.197,.123,.003],[-.021,s*.268,-s*.293],()=>{
    const outline:V[]=[
      [-.136,-.018,.101],[.133,-.023,.092],[.12,.061,.072],[.084,.156,.05],
      [.039,.229,.034],[.018,.253,.023],[-.006,.256,.021],[-.029,.234,.031],
      [-.068,.169,.059],[-.11,.061,.087],
    ]
    const count=outline.length,first=m.length
    for(const [x,y,z] of outline)m.point(x,y,z,coat)
    for(const [x,y,z] of outline)m.point(x*.686,y*.711+.032,z+.009,coat,1.134)
    for(const [x,y,z] of outline)m.point(x*.623,y*.663+.027,z+.003,0xf5a18b)
    m.join(first,first+count,count)
    m.join(first+count,first+2*count,count)
    const back=m.point(.008,.08,-.142,coat,.825)
    const inside=m.point(-.012,.105,.048,0xbc5147)
    for(let j=0;j<count;j++) {
      const k=(j+1)%count
      m.face(first+k,first+j,back)
      m.face(first+count*2+j,first+count*2+k,inside)
    }
    for(let j=0;j<3;j++){
      const x=-.064+.026*j
      m.tri([x-.023,.008,.122],[x+.032,.012,.118],[x-.029,.064+.029*(j%2),.117],milk)
    }
  })
}

function eye(m:Model,s:number) {
  m.at([s*.135,.018,.253],[0,s*.383,-s*.082],()=>{
    // A dark limbal rim, honey-coloured lower iris, upper lid shadow, and
    // two different reflected lights. Every layer shares the same blink.
    const segments=m.count(24,14)
    const bands=[
      [1.047,.001,.003],[1,.007,.004],[.947,.017,.003],[.793,.024,-.003],
      [.663,.03,.002],[.502,.035,.009],[.167,.039,.012],
    ]
    const hue=new Color()
    const begin=m.length
    for(let i=0;i<bands.length;i++) {
      const [radius,depth,offset]=bands[i]
      for(let j=0;j<segments;j++) {
        const a=j*TAU/segments,u=Math.cos(a),v=Math.sin(a)
        if(i<2)hue.copy(ink(0x261c2c))
        else if(i<4)hue.copy(ink(i===2?0xa36126:0xffc355)).lerp(ink(0x281f35),step(-.85,.316,v))
        else hue.copy(ink(0x170f20)).lerp(ink(0x45405a),.425*step(.15,-.853,v))
        m.point(.071*u*radius,.087*v*radius+offset,depth,hue)
      }
      if(i>0)m.join(m.length-2*segments,m.length-segments,segments)
    }
    m.cover(begin+segments*(bands.length-1),segments)
    m.ball([-.019,.041,.034],[.021,.025,.009],0xfffdf3,12,8,1.7)
    m.ball([.027,.011,.04],[.0095,.009,.004],0xd2fcff,8,6,1.48)
    m.ball([.019,-.043,.032],[.014,.008,.003],0xffcd76,9,5,1.23)
  })
}

export function kittenFace(parent:Group,q:Quality,material:MeshPhongMaterial) {
  const m=new Model(q)
  fur(m)
  const ears:Range[]=[],eyes:Range[]=[]
  for(const s of [-1,1]) {
    const begin=m.length
    ear(m,s)
    ears.push({from:begin,to:m.length,side:s})
    // Two soft whisker pads, a small chin and tapering vibrissae.
    m.ball([s*.071,-.083,.248],[.104,.074,.048],0xfff5de,15,9)
    m.ball([s*.229,-.066,.199],[.046,.019,.013],0xffac93,11,6)
    if(m.detail)for(let j=0;j<3;j++) {
      const x=.183+.018*j
      m.rod([s*x,-.062,.234-j*.011],[s*(x-.011),-.081,.239-j*.011],.004,0xe77d69,5)
    }
    for(let j=0;j<3;j++) {
      m.pipe([[s*.142,-.061-j*.023,.261],[s*.244,-.041-j*.038,.253],[s*.364,-.032-j*.055,.233],
        [s*(.426-.017*j),-.031-j*.067,.195]],[.0053,.0047,.0035,.0009],0x593835,6)
      if(m.high)m.ball([s*(.109+.014*(j%2)), -.088+.014*(j-1),.293],[.004,.004,.004],0xb97e56,6,4)
    }
    m.pipe([[0,-.078,.302],[s*.021,-.099,.301],[s*.048,-.104,.297],[s*.071,-.094,.294],
      [s*.079,-.079,.293]],[.0076,.0073,.0069,.0063,.0038],iris,7)
    if(m.detail)m.pipe([[s*.082,.126,.249],[s*.111,.142,.239],[s*.143,.139,.223]],
      [.0051,.0083,.0031],s<0?0x705040:0x985532,6)
  }
  m.ball([0,-.124,.217],[.102,.047,.044],0xf6d8b5,11,7)
  m.ball([0,-.056,.295],[.035,.02,.016],0x864338,12,8)
  m.tri([-.03,-.05,.309],[.03,-.05,.309],[0,-.086,.303],0x733034)
  m.ball([-.008,-.05,.312],[.012,.004,.002],0xffab84,8,5)
  for(const s of [-1,1]) {
    const begin=m.length
    eye(m,s)
    eyes.push({from:begin,to:m.length,side:s})
  }
  const head=attach(parent,m,material,'邮票 · 两颗琥珀眼睛').mesh
  const p=head.geometry.getAttribute('position') as BufferAttribute
  const colors=head.geometry.getAttribute('color') as BufferAttribute
  const eyeOffset=eyes[0].from*3
  const pigments=colors.array.slice(eyeOffset)
  const outline=ink(iris)
  p.setUsage(DynamicDrawUsage)
  const rest=p.array.slice()
  let lastBlink=-1,lastWink=0,previousEar=-1,lastListen=-1
  function express(blink:number,twitch:number,listen:number,time:number,wink=0) {
    if(blink===lastBlink&&wink===lastWink&&twitch===previousEar&&listen===0&&lastListen===0)return
    if(blink!==lastBlink||wink!==lastWink) {
      for(const {from,to,side} of eyes){
        // Positive closes only the orange eye, negative the charcoal one.
        const lid=clamp(blink+Math.max(0,side*wink))
        const k=1-.917*lid
        for(let i=from;i<to;i++){
          const x=rest[i*3],y=rest[i*3+1],z=rest[i*3+2]
          const u=clamp(Math.abs(x)-.135,-.079,.079)
          const curve=.031-.033*(u/.072)**2
          const focus=clamp((z-.245)*16)
          const target=.013+curve+.032*focus
          p.setXYZ(i,x,.017+(y-.017)*k+lid*(target-.032),mix(z,.281-.418*u-.003*side,lid*.48))
          const j=i*3-eyeOffset,dark=step(.493,.917,lid)
          colors.setXYZ(i,mix(pigments[j],outline.r,dark),mix(pigments[j+1],outline.g,dark),mix(pigments[j+2],outline.b,dark))
        }
      }
      lastBlink=blink;lastWink=wink
      colors.clearUpdateRanges()
      colors.addUpdateRange(eyeOffset,pigments.length)
      colors.needsUpdate=true
    }
    for(const {from,to,side} of ears){
      const flick=twitch*side*(side>0?1:.31)+listen*(.177+.056*Math.sin(time*10.73))*side
      const c=Math.cos(flick),s=Math.sin(flick)
      for(let i=from;i<to;i++){
        const x=rest[i*3],y=rest[i*3+1],z=rest[i*3+2]
        const u=x-side*.204,v=y-.154
        p.setXYZ(i,.204*side+u*c+v*s,.154+v*c-u*s,z-.031*listen)
      }
    }
    previousEar=twitch
    lastListen=listen
    // A frame can be sampled several times before a camera draw. Keep the
    // whole head coherent even when a later ear twitch follows a blink.
    p.needsUpdate=true
  }
  return {head,express}
}
