import type {Point} from '../core/math'
import {ports} from './world'
export type Reef = Point & {seed:number, radius:number, name:string, line:string, reward:string, icon:string}
export const reefs: Reef[] = [
  {seed:0,x:-116,z:401,radius:10,name:'一勺海',icon:'tide',line:'退潮的时候，石缝里也会留下一小片海。',reward:'潮池的海星'},
  {seed:1,x:-501,z:185,radius:10,name:'无人的晾衣绳',icon:'flag',line:'红衬衣晒了好久。风把两只空袖管吹得一直在挥手。',reward:'晒干的海风'},
  {seed:2,x:-318,z:-376,radius:12,name:'鲸鱼的逗号',icon:'tail',line:'岩石只露出半截尾巴，像一句话说到一半停下来换气。',reward:'一块鲸骨瓷'},
  {seed:3,x:186,z:-462,radius:9,name:'迟一拍的风',icon:'bell',line:'铃响以后，远处的另一只铃总是慢半拍才应。',reward:'玻璃风铃'},
  {seed:4,x:470,z:-216,radius:11,name:'抛锚处',icon:'anchor',line:'这里没有船留下，倒有一只锚在此安了家。',reward:'铜锈与盐'},
  {seed:5,x:350,z:339,radius:12,name:'愿望树',icon:'sprout',line:'树枝上系满了船票。风一吹，整棵树就要出发。',reward:'来年的船票'}
]
export const shores = [...ports,...reefs]
export type Miracle = 'rainbow'|'meteors'|'sunhalo'|'firesea'
export type Shoal = 'jelly'|'ray'|'calf'
export const wonders: (Point & {id:Miracle | Shoal,name:string,desc:string,time:number,icon:string})[] = [
  {id:'ray',x:-91,z:137,name:'飞鱼来信',desc:'两只琉璃鳐跃出海面，翅尖在风里发光。',time:.57,icon:'ray'},
  {id:'rainbow',x:-237,z:-4,name:'雨后双虹',desc:'背对太阳，有两道弧光悬在雨后的水汽里。',time:.706,icon:'rainbow'},
  {id:'jelly',x:-138,z:-153,name:'水晶灯会',desc:'水母的光一明一灭，像海底的灯会。',time:.827,icon:'jelly'},
  {id:'calf',x:9,z:-213,name:'鲸的摇篮',desc:'一头年幼的鲸在安静的海湾里练习换气。',time:.782,icon:'tail'},
  {id:'meteors',x:138,z:-97,name:'星雨落海',desc:'千百条短短的银线在夜空中穿行。',time:.018,icon:'stars'},
  {id:'sunhalo',x:238,z:4,name:'光的指环',desc:'穿过一层薄薄的冰晶，阳光围成一个圈。',time:.298,icon:'sun'},
  {id:'firesea',x:140,z:124,name:'蓝色焰火',desc:'船底一搅，整片海都亮了起来。',time:.924,icon:'tide'}
]
export type Wonder = typeof wonders[number]
export const isShoal = (id:string):id is Shoal=> id==='ray'||id==='jelly'||id==='calf'
