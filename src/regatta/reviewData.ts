import { clamp, distance, local, RAD, type Point } from '../core/math'
import { centreRatio, dockHold, type Incident, type LegNotes, type RunRecord } from './race'
import { ghostAt } from './trace'
import { matchesRace, type VerifiedRace } from './challenge'
import type { Gate, Track } from './tracks'

export type ReviewBoat={label:'本次'|'最佳'|'此前最佳'|'对手'|'可寄纪录';record:RunRecord;notes?:readonly LegNotes[]}
export type ReviewSource={track:Track;primary:ReviewBoat;other?:ReviewBoat}
export type Period={from:number;to:number;duration:number}
export type Leg={
  index:number;name:string;gate?:Gate;main:Period;reference?:Period
  delta?:number;gap?:number;notes?:LegNotes;fault?:Incident;detail:string
}
export type Mark=Point&{ms:number;move:boolean}

/** A new record has already replaced its predecessor in the public book by
 * the time the result sheet opens. Compare against the pre-race receipt,
 * never against the new record itself. A loaded opponent has priority. */
export function chooseReview(track:Track,best:RunRecord|null,mine:VerifiedRace|null,
  rival:VerifiedRace|null,latest?:ReviewBoat,previous?:RunRecord|null):ReviewSource|null{
  const here=(r:RunRecord|null|undefined)=>r?.id===track.id
  const opponent:ReviewBoat|undefined=rival&&here(rival.record)?
    {record:rival.record,notes:rival.notes,label:'对手'}:undefined
  const library=mine&&here(mine.record)?mine:undefined
  if(latest&&here(latest.record)){
    const prior:ReviewBoat|undefined=previous&&here(previous)?{label:'此前最佳',record:previous}:undefined
    return {track,primary:latest,other:opponent??prior}
  }
  if(best&&here(best)){
    const notes=library&&matchesRace(library.record,best)?library.notes:undefined
    return {track,primary:{label:'最佳',record:best,notes},other:opponent}
  }
  if(library)return {track,primary:{label:'可寄纪录',record:library.record,notes:library.notes},other:opponent}
  return opponent?{track,primary:opponent}:null
}

export function gateBounds(gate:Gate){
  return [local(gate,gate.yaw,-gate.halfWidth,0),local(gate,gate.yaw,gate.halfWidth,0)]
}
function period(r:RunRecord,index:number):Period{
  const from=index===0?0:r.splits[index-1]
  const to=r.splits[index]??r.time
  return {from,to,duration:to-from}
}

/** The small floating-point interpolation error in a measured overrun should
 * never turn into a statement that a boat missed by exactly zero metres. */
const metres=(d:number)=>Math.abs(d)<.05?'不足 0.1 米':Math.abs(d).toFixed(1)+' 米'
function debrief(index:number,track:Track,a:Period,stats?:LegNotes){
  const g=track.gates[index]
  const miss=stats?.firstMiss
  if(miss){
    const side=miss.overrun===undefined?'穿到了门后方':
      '从门'+(miss.overrun<0?'左':'右')+'侧错过，差'+metres(miss.overrun)
    return side+'。回到浮标前，朝两灯中间穿过。'
  }
  if(stats?.firstBump)return '本段碰岸 '+stats.bumps+' 次。先减速转过岸角，再沿航标加速。'
  if(stats?.firstReturn)return '本段回位 '+stats.returns+' 次。回位会停船，计时继续。'
  if(!g){
    if(track.finish.kind==='horn')return a.duration?
      '过线后等了 '+(a.duration/1000).toFixed(3)+' 秒。最后一道门亮起时就能鸣笛。':'过线即交件，没有额外等待。'
    return '进入金圈后刹停，稳住 '+dockHold.toFixed(2)+' 秒即可交件。'
  }
  const hit=stats?.crossing
  if(hit&&Math.abs(hit.offset)>g.halfWidth*centreRatio){
    const correction=Math.abs(hit.offset)-g.halfWidth*centreRatio
    const n=correction<.1?'微调一点':(Math.ceil(correction*10)/10).toFixed(1)+' 米'
    return '贴'+(hit.offset>0?'右':'左')+'侧过门。往门心再收 '+n+'，可正中穿门。'
  }
  const last=track.gates[index-1]
  const turn=last?last.turn:0
  if(Math.abs(turn)>.74)return '上一道门后航线'+(turn>0?'左':'右')+'转 '+Math.round(Math.abs(turn)/RAD)+'°。入弯前点刹，对准后再冲刺。'
  if(hit)return '正中穿门，过门速度 '+(hit.speed*1.94384).toFixed(1)+' 节。'
  return '旧航迹只有采样位置与分段用时。图上两座浮标之间是过门范围。'
}

/** Positive differences are time lost by the primary boat. A terminal
 * interval accounts for berth holding or a horn after the final gate. */
export function breakdown({track,primary,other}:ReviewSource){
  const a=primary.record,b=other?.record
  if(a.id!==track.id||b&&b.id!==track.id)throw Error('different courses')
  const tail=track.finish.kind==='berth'||a.time>a.splits.at(-1)!||!!(b&&b.time>b.splits.at(-1)!)
  const count=track.gates.length+Number(tail)
  const legs:Leg[]=[]
  let gain=-1,loss=-1,missed=-1,incident=-1
  for(let i=0;i<count;i++){
    const main=period(a,i)
    const reference=b?period(b,i):undefined
    const delta=reference?main.duration-reference.duration:undefined
    const gap=reference?main.to-reference.to:undefined
    const gate=track.gates[i]
    const name=gate?'第 '+(i+1)+' 门':track.finish.kind==='horn'?'鸣笛交件':'进港停泊'
    const notes=primary.notes?.[i]
    const fault=notes?.firstMiss??notes?.firstBump??notes?.firstReturn
    legs.push({index:i,main,reference,delta,gap,gate,name,notes,fault,detail:debrief(i,track,main,notes)})
    if(delta!==undefined){
      if(delta<(legs[gain]?.delta??0))gain=i
      if(delta>(legs[loss]?.delta??0))loss=i
    }
    if(notes?.misses&&missed<0)missed=i
    if(fault&&incident<0)incident=i
  }
  const first=missed>=0?missed:loss>=0?loss:incident>=0?incident:gain>=0?gain:0
  return {legs,first,missed,gain,loss,duration:Math.max(a.time,b?.time??0)}
}
export function currentLeg(legs:Leg[],ms:number){
  const hit=legs.findIndex(l=>ms<=l.main.to)
  return hit<0?legs.length-1:hit
}

/** Include both cut points; leave a pen-up at recovery jumps. The player's
 * selected segment and its reference use their respective *actual* splits. */
export function pathBetween(r:RunRecord,from=0,end=r.time):Mark[]{
  const a=clamp(from,0,r.time),b=clamp(end,a,r.time)
  const path:Mark[]=[]
  function add(ms:number){
    const pose=ghostAt(r,ms)
    const last=path.at(-1)
    const move=!last||distance(last,pose)>(ms-last.ms)*.021+.34
    path.push({ms,move,x:pose.x,z:pose.z})
  }
  add(a)
  for(let t=(Math.floor(a/r.stride)+1)*r.stride;t<b;t+=r.stride)add(t)
  if(b>a)add(b)
  return path
}

export function bounds(points:Point[],width=560,height=336){
  let minX=Infinity,minZ=Infinity,maxX=-Infinity,maxZ=-Infinity
  for(const p of points){
    minX=Math.min(minX,p.x);maxX=Math.max(maxX,p.x)
    minZ=Math.min(minZ,p.z);maxZ=Math.max(maxZ,p.z)
  }
  const scale=Math.min((width-60)/Math.max(34,maxX-minX),(height-57)/Math.max(28,maxZ-minZ))
  const left=(width-(maxX+minX)*scale)/2,top=(height-(maxZ+minZ)*scale)/2
  const xy=(p:Point)=>({x:left+p.x*scale,y:top+p.z*scale})
  return {xy,scale,left,top}
}
