import type {Harbor} from '../../content/world'
import {clamp,local,mix,smooth} from '../../core/math'
import type {Eye,Pose} from '../../view/lens'
import {stillTime} from './moments'

/** A dolly begins level with the part that moved. Each path is specified in
 * island metres. The view rises and widens to include the lamp and village. */
type Shot={
  target:[number,number,number]
  distance:number
  height:number
  azimuth:number
  finish:[number,number,number]
  range:number
  rise:number
  endAngle:number
}
const shots:Record<Harbor['id'],Shot>={
  mill:{target:[-2.615,18.041,.67],distance:20.937,height:21.469,azimuth:.572,
    finish:[-.86,10.172,-.721],range:52.462,rise:26.52,endAngle:-.361},
  bell:{target:[7.411,13.116,-2.376],distance:13.375,height:12.771,azimuth:-.093,
    finish:[-.754,12.489,.114],range:55.41,rise:21.828,endAngle:.395},
  garden:{target:[.135,20.542,-3.17],distance:13.04,height:23.771,azimuth:-.506,
    finish:[.211,10.681,.146],range:42.487,rise:19.187,endAngle:.376},
  whale:{target:[-7.635,14.636,.566],distance:15.102,height:15.363,azimuth:.907,
    finish:[.082,12.916,-1.788],range:53.796,rise:23.161,endAngle:.097},
  stars:{target:[9.112,18.027,3.017],distance:16.388,height:17.348,azimuth:-.355,
    finish:[2.872,22.643,.672],range:56.44,rise:23.048,endAngle:.16},
  dawn:{target:[0,15.64,-2.107],distance:21.819,height:13.871,azimuth:-.216,
    finish:[0,15.49,-2.353],range:54.916,rise:19.317,endAngle:.216},
  home:{target:[6,31.503,-4.506],distance:13.362,height:31.102,azimuth:-.441,
    finish:[1.52,19.877,-.609],range:60.801,rise:28.189,endAngle:.343},
}
export function kindlePose(p:Harbor,time:number,aspect:number,lamp:Eye,still=false):Pose{
  const s=shots[p.id]
  const clock=still?stillTime[p.id]:clamp(time,0,3.45)
  const t=smooth((clock+.177)/3.687)
  const pan=smooth((clock+.197)/3.785)
  const retreat=smooth((clock+.21)/3.947)
  const portrait=clamp((1.25-aspect)/.699)
  const width=clamp(.978/Math.max(.22,aspect),1,2.74)
  const wide=p.id==='whale'||p.id==='bell'||p.id==='stars'||p.id==='home'
  const expand=1+(width-1)*(wide?.965:.671)
  const start=s.target,end=s.finish
  const x=mix(start[0],end[0],pan)
  const y=mix(start[1],end[1],t)
  const z=mix(start[2],end[2],pan)
  const yaw=mix(s.azimuth,s.endAngle,pan)
  const range=mix(s.distance,s.range,retreat)*expand
  const aim=local(p,p.yaw,x,z)
  const eye=local(aim,p.yaw+yaw,0,range)
  const tallest=Math.max(lamp.y,s.rise)
  const h=mix(s.height,s.rise,pan)+portrait*t*(tallest-s.rise)*.263
  return {eye:{...eye,y:h},aim:{...aim,y},fov:mix(45.41,54.28,t)+portrait*7.14}
}
