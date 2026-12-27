import { CatmullRomCurve3, Color, Group, Vector3 } from 'three'
import { kittenFace } from '../vessel/kitten'
import { companionFinish } from '../vessel/finish'
import { attach, ink, Model, step, TAU, type V } from '../vessel/model'
import { Sprites } from '../vessel/spray'
import type { Room } from './room'
import { p } from './joinery'

const fur=0xfff2d6,soot=0x362938,orange=0xf18b33
function sack(room:Room,root:Group) {
  const bag=room.parts()
  bag.box([0,.076,0],[.81,.147,.548],p.apron,.138,.057)
  bag.box([0,.131,0],[.783,.079,.518],p.sea,.116,.037)
  bag.box([0,.166,0],[.723,.033,.479],p.canvas,.128,.014)
  const cord:V[]=[]
  for(let corner=0;corner<4;corner++)for(let j=0;j<=5;j++){
    const a=TAU*(corner+j/5)/4
    cord.push([(corner===0||corner===3?.264:-.264)+.139*Math.cos(a),.088,
      (corner<2?-.128:.128)-.139*Math.sin(a)])
  }
  bag.pipe(cord,.009,p.thread,6,true)
  for(const x of [-.224,.227]){
    bag.box([x,.081,0],[.053,.153,.557],p.strap,.012)
    bag.panel([x,.088,.281],.063,.057,.009,p.brass,.007)
    bag.panel([x,.088,.287],.041,.034,.006,p.strap,.004)
    bag.tack([x,.045,.279],.007,p.bronze)
  }
  bag.at([.342,.061,-.036],[0,.264,-.173],()=>{
    bag.ball([.043,.053,0],[.136,.09,.17],p.apron,13,9)
    bag.rod([.072,.054,0],[.228,.078,0],.071,p.apron,17,.095)
    bag.rod([.116,.056,0],[.169,.072,0],.088,p.thread,15)
    bag.curve([[.128,.051,.076],[.163,.019,.123],[.238,0,.178],[.269,.001,.134],[.214,.018,.087]],.006,p.thread,19,6)
  })
  bag.panel([-.024,.086,.278],.263,.077,.011,p.canvas,.007)
  room.type.addTo(root,'bag',[-.024,.086,.285],.246,.068)
  room.seal('晒暖的帆布邮袋',bag,root)
}
function body(m:Model){
  const n=m.count(31,20),rows=m.count(17,11)
  const blend=new Color()
  for(let j=0;j<=rows;j++){
    const a=(j/rows-.5)*(Math.PI-.01),r=Math.cos(a),y=Math.sin(a)
    for(let i=0;i<n;i++) {
      const t=TAU*i/n,x=r*Math.cos(t),z=-r*Math.sin(t)
      const black=step(.518,.65,x-.324*z+.178*y)
      const rusty=step(-.127,.132,y+.238*Math.sin(t*3.123)+.06)*(1-black)
      blend.copy(ink(fur)).lerp(ink(orange),rusty).lerp(ink(soot),black)
      m.point(.041+x*.294,.087+y*.141,-.028+z*.181,blend,.72+.293*step(-.789,.257,y))
    }
    if(j>0)m.join(m.length-2*n,m.length-n,n)
  }
  m.ball([.176,.067,.055],[.136,.101,.114],orange,15,9)
  m.ball([.042,.036,.108],[.083,.048,.107],fur,12,9)
}
function paw(m:Model) {
  m.ball([0,-.01,.021],[.049,.073,.044],fur,11,8)
  m.ball([0,-.067,.033],[.061,.046,.063],fur,14,9)
  m.ball([0,-.108,.028],[.027,.009,.021],0xf18a77,11,7)
  for(let i=0;i<4;i++){
    const n=i-1.5
    m.ball([n*.023,-.069,.072-.007*n*n],[.019,.029,.027],fur,9,6)
    m.ball([n*.023,-.098,.067-.007*n*n],[.012,.007,.012],0xf2927e,8,5)
  }
}
function curledTail(m:Model) {
  const path:V[]=[
    [.209,.064,-.095],[.314,.076,-.117],[.372,.063,-.043],[.368,.048,.059],
    [.306,.041,.126],[.22,.046,.164],[.141,.053,.181],[.071,.053,.186],
    [.026,.056,.18],[-.011,.064,.168],
  ]
  const curve=new CatmullRomCurve3(path.map(v=>new Vector3(...v)))
  const n=m.count(42,24),sides=m.count(13,8)
  const up=new Vector3(0,1,0),across=new Vector3(),v=new Vector3()
  for(let i=0;i<=n;i++){
    const t=i/n,point=curve.getPoint(t),dir=curve.getTangent(t)
    const radius=(.062-.021*t)*Math.sqrt(1-.998*step(.919,1,t)**2)
    across.crossVectors(dir,up).normalize()
    up.crossVectors(across,dir).normalize()
    const c=t<.169?orange:t<.35?soot:t<.499?orange:t<.68?fur:t<.786?soot:t<.918?orange:fur
    for(let j=0;j<sides;j++) {
      const a=j*TAU/sides
      v.copy(point).addScaledVector(up,Math.cos(a)*radius).addScaledVector(across,Math.sin(a)*radius)
      m.point(v.x,v.y,v.z,c)
    }
    if(i>0)m.join(m.length-2*sides,m.length-sides,sides)
  }
  m.cover(m.length-sides,sides)
}

export function officeCat(room:Room) {
  const item=room.item('pet','三花猫邮票',[1.009,0,.284],[.916,.608,.551],[.066,.307,0],[.194,.352,.132],-.14)
  sack(room,item.root)
  const coat=companionFinish(item.root,[0,.176,0])
  const bed=room.group('猫窝',[0,.171,0],item.root)
  const torso=new Model(room.q),tail=new Model(room.q),fore=new Model(room.q)
  body(torso);curledTail(tail);paw(fore)
  const sleeping=attach(bed,torso,coat.material,'卷起的三花猫').mesh
  const plume=attach(bed,tail,coat.material,'毛茸茸的尾巴').mesh
  const foot=attach(bed,fore,coat.material,'藏着肉垫的前爪').mesh
  const other=foot.clone();bed.add(other)
  const accent=room.parts()
  accent.ball([-.139,.118,.091],[.136,.058,.109],p.vermilion,16,9)
  accent.ball([-.053,.104,.155],[.041,.039,.041],p.brass,12,7)
  accent.rod([-.075,.104,.188],[-.031,.104,.188],.004,p.bronze,5)
  accent.curve([[-.069,.11,.119],[.054,.104,.156],[.121,.089,.136]],.023,p.vermilion,13,7)
  const collar=room.seal('小小的铜铃',accent,bed,true,true)
  const face=kittenFace(bed,room.q,coat.material)
  face.head.scale.setScalar(.504)
  const feelings=new Sprites(item.root,17,'邮票的呼噜')
  const clock=room.items.get('clock')!,lamp=room.items.get('lamp')!,radio=room.items.get('radio')!
  room.pulses.push(f=>{
    const t=f.still?0:f.time,s=item.seconds
    const taps=Math.max(f.stock.pets,f.petsAtDoor+item.visits)
    const trust=Math.min(1,.839*(1-Math.exp(-taps*.173))+(f.stock.home?.161:0))
    const greeting=step(.041,.426,s)*(1-step(2.97,3.791,s))
    const nuzzle=greeting*(1-step(.59,1.471,s))
    const open=step(.438,.74,s)*(1-step(2.438,3.307,s))
    // A click of the lamp or a turn of the tuning dial can lift one ear.
    // Wait for the next quiet moment before peeking out of the mailbag.
    const heard=Math.min(clock.seconds,lamp.seconds,radio.seconds)
    const wonder=f.glimmer*(1-greeting)
    const rustle=f.still?0:(1-greeting)*step(.113,.389,heard)*(1-step(.793,1.437,heard))
    const glance=rustle*(radio.seconds===heard?1:-1)
    const smile=1-Math.max(open*(1-step(.117,0,Math.abs(s-1.847))),.691*rustle,wonder)
    const wink=glance*.856+(taps%4===1?step(.184,0,Math.abs(s-2.193))*trust:0)
    const snuggle=nuzzle*trust*(taps%4===2?1:.193)
    const knead=(taps%4===3||taps%4===0)?trust*open:0
    const press=knead*Math.sin(t*10.736)
    const snooze=.5+.5*Math.sin(t*1.79)
    const flick=step(.184,0,Math.abs(t%5.338-1.561))*Math.cos(t*20.77)
    const look=.119*f.lookX*open
    const stretch=.041*greeting+.013*item.hover+.026*wonder
    const awake=Math.max(step(.03,.412,s)*(1-step(3.13,4.07,s)),.883*wonder)
    sleeping.scale.y=1+.036*snooze+.116*awake
    sleeping.position.y=.007*snooze
    plume.rotation.set(.031+.064*Math.cos(t*1.13),.028*Math.sin(t*1.372)+.116*snuggle,
      .017+.027*Math.sin(t*1.243)+.072*rustle)
    plume.position.y=.004*snooze+.008*awake
    collar.position.y=stretch*.817
    foot.position.set(-.211-.027*nuzzle,.104+.034*awake+.019*press,.137+.02*greeting+.019*knead)
    foot.rotation.set(-1.849*nuzzle-.378*press,.083-.137*nuzzle,.211*nuzzle)
    other.position.set(-.111,.101+.038*knead-.023*press,.131+.037*knead)
    other.rotation.x=-.164-.796*knead+.41*press
    face.head.position.set(-.15-.011*awake-.024*snuggle,.144+.093*awake+.005*snooze+.021*item.hover
      +.012*rustle-.011*snuggle,.071+.033*awake+.029*snuggle)
    face.head.rotation.set(.117-.423*awake-.146*nuzzle-.11*item.hover-.078*f.lookY*open-.066*rustle,
      -.221+.136*awake+look+.181*glance-(1.367-.473*step(2.341,4.386,f.visit))*wonder,
      -.312+.375*awake+.126*nuzzle+.029*Math.sin(t*1.748)-.221*snuggle+.098*wonder,'YXZ')
    face.express(smile,.276*flick+.223*glance,nuzzle+.303*rustle,t,wink)
    coat.update(.511+.423*f.night)
    feelings.clear()
    if(s<3.947) {
      for(let j=0;j<4;j++) {
        const phase=(s-.127-j*.37)/1.58
        if(phase<=0||phase>=1)continue
        const size=(j%2?.041:.064)*step(0,.174,phase)
        const x=-.124+(j%2?.117:-.113)+.051*Math.sin(phase*TAU+j*.873)
        const y=.508+phase*.339,z=.163
        const alpha=step(0,.189,phase)*(1-step(.614,1,phase))
        feelings.dot(x,y,z,size*1.53,size*1.53,0,0xffc685,alpha*.5,1)
        feelings.dot(x,y,z,size,size,.143*Math.cos(j+phase*3.417),j%2?0xff452c:0xff825a,alpha,4)
      }
    }
    feelings.flush()
  })
}
