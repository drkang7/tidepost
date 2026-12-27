import type { IslandId } from '../contracts'
import {type Point, RAD, local, lerpPoint, bearing, distance} from '../core/math'

export interface Harbor extends Point {
  id:IslandId
  name:string
  en:string
  radius:number
  yaw:number
  dock:Point
  approach:Point
  ink:string
  light:string
  mark:string
  site:string
}
function harbor(id:IslandId,name:string,en:string,x:number,z:number,radius:number,angle:number,ink:string,light:string,mark:string,site:string):Harbor {
  const yaw = angle*RAD
  return {id,name,en,x,z,radius,yaw,ink,light,mark,site,
    dock:local({x,z},yaw,0,radius+9.75),approach:local({x,z},yaw,0,radius+27)}
}
export const ports = [
  harbor('mill','风车屿','WINDMILL',-228,258,23,69,'#b9682d','#ffc572','麦穗','迎风磨坊'),
  harbor('bell','回音礁','ECHO REEF',-400,10,25,94,'#267d83','#78e8e2','潮钟','听潮石桥'),
  harbor('garden','花信岛','BLOSSOM',-237,-234,23,23,'#bc5368','#ffa0ba','石竹','玻璃花房'),
  harbor('whale','鲸落湾','WHALE BAY',26,-371,29,-2,'#386da0','#7cd7ff','鲸尾','鲸骨船坞'),
  harbor('stars','望星台','STARGAZER',289,-222,25,-47,'#68569e','#c1b7ff','北辰','海崖星室'),
  harbor('dawn','破晓门','DAYBREAK',375,53,28,-93,'#b25031','#ffaf85','朝阳','环海石门'),
  harbor('home','灯塔港','LIGHTHOUSE',32,210,26,0,'#b63f39','#ffd481','灯塔','潮汐邮局')
] as const
export const home = ports[6]
export const findPort = (id:IslandId) => ports.find(p=>p.id===id)!
export const previous = (leg:number) => ports[(leg+6)%7]
export const departure = (leg:number) => {
  const p = previous(leg)
  return local(p,p.yaw,0,p.radius+31)
}
export const start = departure(0)
export const startYaw = bearing(start,ports[0].approach)
export const EDGE = 585
export type Relic = Point & {name:string, text:string, kind:'bottle'|'buoy'|'shell', index:number}
const things: [string,string,Relic['kind']][] = [
  ['盐花汽水','瓶盖背面印着一行小字。“再来一瓶。”','bottle'],
  ['蓝漆浮标','边上歪歪扭扭的刻痕，是岛上的孩子量身高留下的。','buoy'],
  ['招潮蟹的信','两粒细沙，一枚小钳印。收件人一栏空着。','shell'],
  ['倒着走的船','一张在玻璃瓶里折了十二年的船票，返程的日期比去程还早一天。','bottle'],
  ['雾中的路牌','有人在航标背面写着“往左三百步，有家很好吃的面馆”。','buoy'],
  ['半片春天','信封里夹着一片透明的花瓣，隔着它，月亮也变成了粉色。','shell'],
  ['小船图纸','一艘装了八根桅杆的渔船。图纸下方有人批了两个字。“会翻。”','bottle'],
  ['借来的尾巴','白漆剥落的地方，露出一条画在木头上的蓝鲸。','buoy'],
  ['海底来电','贴在耳边，能听见远得像从梦里传来的鲸歌。邮票也歪头听了听。','shell'],
  ['红色铅笔','泡了水的星图只剩一个红圈。旁边写着“从这里能看见家”。','bottle'],
  ['流星失物招领','浮标的小抽屉里放着一颗坑坑洼洼的石头。摸上去还是温的。','buoy'],
  ['日出兑换券','票面印着“持此券可在东边海面领取一个新的早晨”。','shell'],
  ['七点半的海','有人把瓶口塞得严严实实，标签上写着“今天七点半的风”。','bottle'],
  ['一张旧照片','红白灯塔前，一只小手用力举着一封比脸还大的信。','buoy'],
  ['圆满的缺口','一枚缺了角的贝壳，恰好能卡在舵轮磨损的那一处。','shell']
]
const offsets: [number,number][] = [
  [-89,274],[-154,175],[-286,147],[-373,-100],[-268,-86],[-146,-263],
  [-106,-394],[142,-318],[155,-183],[325,-90],[438,-130],[267,119],
  [165,236],[-4,332],[0,0]
]
export const relics:Relic[] = things.map(([name,text,kind],index)=>({name,text,kind,index,x:offsets[index][0],z:offsets[index][1]}))
export const liveries = [
  {name:'邮筒红',ink:'#ce4737',count:0},
  {name:'青瓷',ink:'#37928f',count:3},
  {name:'丁香',ink:'#a381be',count:7},
  {name:'星夜金',ink:'#203856',count:12},
]
/** Time unrolls along the post route, with no timer pressure while reading. */
export const daylight = [.648,.699,.738,.783,.925,1.157,1.263,1.314]
export const distances = ports.map((p,i)=>distance(departure(i),p.dock))
export const lineAt = (i:number,t:number) => lerpPoint(departure(i),ports[i].dock,t)
