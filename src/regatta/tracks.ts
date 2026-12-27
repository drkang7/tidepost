import { findPort, home, type Harbor } from '../content/world'
import { bearing, delta, distance, local, type Point } from '../core/math'

export type CourseId = 'mill' | 'garden' | 'stars' | 'dawn'
export type Finish = { kind:'horn' } | { kind:'berth'; harbor:Harbor }
type Coordinate = readonly [x:number,z:number,halfWidth?:number]
type Draft = {
  id:CourseId
  name:string
  english:string
  call:string
  ink:string
  icon:string
  day:number
  magic:number
  storm:number
  thresholds:readonly [gold:number,silver:number,bronze:number]
  width:number
  start:Coordinate
  gates:readonly Coordinate[]
  finish:Finish
}
export interface Gate extends Point {
  index:number
  yaw:number
  halfWidth:number
  turn:number
  inBearing:number
  outBearing:number
}
export interface Track extends Omit<Draft,'gates'|'start'> {
  gates:Gate[]
  start:Point
  yaw:number
  length:number
  line:Point[]
}
const pos=([x,z]:Coordinate):Point=>({x,z})
const garden=findPort('garden')
const buoyOutside=(harbor:Harbor,reach:number,width:number):Coordinate=>{
  const p=local(harbor,harbor.yaw,0,reach)
  return [p.x,p.z,width]
}
function plan(d:Draft):Track {
  const start=pos(d.start)
  const line=[start,...d.gates.map(pos)]
  if(d.finish.kind==='berth')line.push(d.finish.harbor.dock)
  let length=0
  for(let i=1;i<line.length;i++)length+=distance(line[i-1],line[i])
  const gates=d.gates.map((point,i):Gate=>{
    const centre=line[i+1]
    const inBearing=bearing(line[i],centre)
    const outBearing=line[i+2]?bearing(centre,line[i+2]):inBearing
    const turn=delta(outBearing,inBearing)
    return {...centre,index:i,yaw:inBearing+turn*.5,halfWidth:point[2]??d.width,turn,inBearing,outBearing}
  })
  return {...d,start,gates,line,yaw:gates[0].inBearing,length}
}

/** Hand-set courses. Gates straddle the bisector of the two neighbouring legs. */
export const tracks:readonly Track[]=[
  plan({
    id:'mill',name:'乘风第一班',english:'Morning express',ink:'#b64c32',icon:'wind',
    call:'绕过风车屿，把清晨第一袋信捎进港。',day:.334,magic:0,storm:0,
    thresholds:[35,49,71],width:15,start:[0,269],
    gates:[[-43,272,17],[-91,301],[-140,342],[-201,350],[-262,330],[-293,279],[-274,221],[-222,194],[-167,214,17]],
    finish:{kind:'horn'}
  }),
  plan({
    id:'garden',name:'花房的晚报',english:'Evening edition',ink:'#aa5460',icon:'garden',
    call:'穿过潮钟下的余晖，在花信岛的栈桥前收住船。',day:.711,magic:0,storm:.035,
    thresholds:[50,68,96],width:12,start:[-315,98],
    gates:[[-357,121,15],[-430,104],[-473,51],[-457,-12],[-412,-53],[-354,-72],
      [-343,-132],[-302,-159],[-254,-118],[-199,-105],[-181,-137],buoyOutside(garden,68,10)],
    finish:{kind:'berth',harbor:garden}
  }),
  plan({
    id:'stars',name:'追星夜邮',english:'Midnight relay',ink:'#46629b',icon:'star',
    call:'追上北辰的亮光。连续折弯前点刹，出弯再加速。',day:.967,magic:.78,storm:0,
    thresholds:[70,98,137],width:10,start:[-95,-271],
    gates:[[-114,-323,13],[-91,-374],[-36,-405],[20,-437],[82,-398],[132,-417],
      [176,-379],[150,-321,11],[201,-280],[241,-321],[290,-295],[313,-337,12],
      [370,-307],[372,-243],[342,-195],[284,-155],[228,-201,13]],
    finish:{kind:'horn'}
  }),
  plan({
    id:'dawn',name:'破晓前归港',english:'Return by dawn',ink:'#226d66',icon:'sun',
    call:'穿过东岸暗礁和破晓门外的长弯，赶回灯塔港交班。',day:.274,magic:.061,storm:.215,
    thresholds:[96,132,187],width:9.4,start:[351,-205],
    gates:[[395,-171,13],[458,-163],[514,-115],[531,-56],[483,-3],[434,-20],
      [376,-41],[314,-18],[290,48],[330,105],[383,121],[422,90,11],[463,126],
      [449,201],[378,245],[317,297],[257,256],[198,311],[117,326],[57,315],buoyOutside(home,67,9.8)],
    finish:{kind:'berth',harbor:home}
  })
]

export type Medal=0|1|2|3
export const metal=['送达','铜牌','银牌','金牌'] as const
export function medal(t:Track,ms:number):Medal {
  if(!Number.isFinite(ms)||ms<=0)return 0
  return ms<=t.thresholds[0]*1000?3:ms<=t.thresholds[1]*1000?2:ms<=t.thresholds[2]*1000?1:0
}
export function stopwatch(ms:number,full=true):string {
  // Round race times upwards at display precision. A finish 1 ms over the
  // posted limit must never look like a tie with that limit.
  const n=Math.max(0,Math.ceil(ms/10))
  const min=String(Math.floor(n/6000)).padStart(2,'0')
  const sec=String(Math.floor(n/100)%60).padStart(2,'0')
  const frac=String(n%100).padStart(2,'0')
  return full?`${min}:${sec}.${frac}`:`${min}:${sec}`
}
