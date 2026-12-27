import { shores } from '../content/shoals'
import { clamp, local, RAD, rng, TAU, type Point } from '../core/math'
import { bounds, gateBounds, pathBetween, type Leg, type Mark, type ReviewSource } from './reviewData'
import { centreRatio, dockTolerance, type RunRecord } from './race'
import { ghostAt } from './trace'

const W=560,H=336
const px=(n:number)=>n.toFixed(2)
type Sheet=ReturnType<typeof bounds>
export function position(sheet:Sheet,record:RunRecord,ms:number){
  const pose=ghostAt(record,ms)
  const {x,y}=sheet.xy(pose)
  // A faster boat can reach the next gate while watching the other boat
  // turn. Keep a hollow edge pointer for it when this leg is enlarged.
  const ratio=Math.max(1,Math.abs(x-W/2)/(W/2-16),Math.abs(y-H/2)/(H/2-16))
  const tx=W/2+(x-W/2)/ratio,ty=H/2+(y-H/2)/ratio
  const angle=ratio===1?-pose.yaw/RAD:Math.atan2(x-W/2,H/2-y)/RAD
  return {transform:`translate(${px(tx)} ${px(ty)}) rotate(${px(angle)})`,
    visible:pose.visible,off:ratio>1}
}

function land({xy,scale}:Sheet){
  return shores.map((s,i)=>{
    const {x,y}=xy(s),r=s.radius*scale
    if(x< -r-17||x>W+r+17||y< -r-17||y>H+r+17)return ''
    const random=rng(153+i)
    const outline=Array.from({length:38},(_,i)=>{
      const a=i*TAU/38,d=(.858+.061*Math.sin(4*a)+random()*.093)*r
      return px(Math.cos(a)*d)+','+px(Math.sin(a)*d)
    }).join(' ')
    return `<g transform="translate(${px(x)} ${px(y)})" stroke-linejoin="round">
      <polygon points="${outline}" fill="#b3cfaf" stroke="#fff5d1" stroke-width="${clamp(r*.14,2,14)}"/>
      <polygon points="${outline}" fill="none" stroke="#6f8d70" stroke-width="1.4"/>
      <polygon points="${outline}" transform="scale(.76)" fill="#9abc99" stroke="#577852" stroke-opacity=".5"/>
      <polygon points="${outline}" transform="scale(.48)" fill="none" stroke="#55795d" stroke-width="2" opacity=".5"/>
    </g>`
  }).join('')
}
function grid({scale,left,top}:Sheet){
  const step=[2,5,10,20,25,50,100,200,500].find(n=>n*scale>=39)??500
  const interval=step*scale
  const lines=[]
  for(let x=left%interval;x<W;x+=interval)lines.push('M'+px(x)+' 0v336')
  for(let y=top%interval;y<H;y+=interval)lines.push('M0 '+px(y)+'h560')
  return `<path d="${lines.join('')}" fill="none" stroke="#326767" stroke-width="1" opacity=".19"/>
    <g fill="#184a50" transform="translate(20 316)">
      <path d="M0 -7V0h${px(interval)}v-7" fill="none" stroke="currentColor" stroke-width="2"/>
      <text x="${px(interval/2)}" y="-8" text-anchor="middle" font-size="15" font-family="var(--code)">${step}m</text>
    </g>
    <g transform="translate(529 41)" fill="#16494e">
      <path d="M-8 13 0-9 8 13 0 9Z" stroke="#fffaec" stroke-width="1.4"/>
      <path d="M0 9L0-9 8 13Z" fill="#5a9991"/>
      <text y="-11" text-anchor="middle" font-size="16" font-family="var(--code)">N</text>
    </g>`
}
const marker=(rival:boolean)=>rival?
  '<g data-rg="other-boat"><path d="M-13 13 0-16 13 13 0 8Z" fill="#795089" stroke="#ffebe6" stroke-width="3"/></g>':
  '<g data-rg="local-boat"><path d="M-9 11 0-13 9 11 0 7Z" fill="#084f53" stroke="#fff7df" stroke-width="2.5"/></g>'

/** Prepare chart geometry once per sheet. Only the two marker transforms
 * change during playback, until the primary boat enters the next leg. */
export class ReviewChart {
  private primary:Mark[]
  private other:Mark[]
  private overview:Sheet
  constructor(private source:ReviewSource) {
    const {track,primary,other}=source
    this.primary=pathBetween(primary.record)
    this.other=other?pathBetween(other.record):[]
    const incidents=primary.notes?.flatMap(n=>[n.firstMiss,n.firstBump,n.firstReturn].filter((p):p is NonNullable<typeof p>=>!!p))??[]
    this.overview=bounds([...track.line,...track.gates.flatMap(gateBounds),...this.primary,...this.other,...incidents])
  }
  draw(leg:Leg,focus:boolean){
    const {primary,other,track}=this.source
    const {gate,fault,main,reference}=leg
    const port=track.finish.kind==='berth'?track.finish.harbor.dock:null
    const target=gate??port??track.gates.at(-1)!
    const edges=gate?gateBounds(gate):[]
    const mine=pathBetween(primary.record,main.from,main.to)
    const rival=other&&reference?pathBetween(other.record,reference.from,reference.to):[]
    const previous=track.gates[leg.index-1]
    const berth=port&&!gate?[0,1,2,3].map(i=>local(port,i*TAU/4,0,dockTolerance)):[]
    const arrival=previous?gateBounds(previous):[track.start]
    const chart=focus?bounds([target,...edges,...arrival,...berth,...mine,...rival,...(fault?[fault]:[])]):this.overview
    const pair=(p:Point)=>{
      const q=chart.xy(p)
      return px(q.x)+' '+px(q.y)
    }
    const at=(p:Point)=>'translate('+pair(p)+')'
    const line=(p:Mark[])=>p.map(m=>(m.move?'M':'L')+pair(m)).join('')
    const all=track.line.map(pair).join(' ')
    const lights=track.gates.filter(g=>g!==gate).map(g=>{
      const ends=gateBounds(g)
      return `<path d="M${pair(ends[0])}L${pair(ends[1])}" fill="none" stroke="#307374" stroke-width="1.7" opacity=".68"/>
        <circle transform="${at(g)}" fill="#fff9e5" stroke="#297274" stroke-width="2" r="4"/>`
    }).join('')
    const start=`<g transform="${at(track.start)} rotate(${px(-track.yaw/RAD)})">
      <path d="M-6 7 0-8 6 7 0 4Z" fill="#21585c" stroke="#fff6d8" stroke-width="2"/></g>`
    const end=port??track.gates.at(-1)!
    const finish=`<g transform="${at(end)}">
      ${port?`<circle fill="#feda6b66" stroke="#975522" stroke-dasharray="5 4" stroke-width="2.5" r="${px(dockTolerance*chart.scale)}"/>`:''}
      <path d="M0 0V-23L17-18 0-10Z" fill="#c34632" stroke="#762813" stroke-width="1.7" stroke-linejoin="round"/>
    </g>`
    const centre=gate?[-1,1].map(k=>pair(local(gate,gate.yaw,k*gate.halfWidth*centreRatio,0))):[]
    const arrows=gate&&focus?`<g transform="${at(local(gate,gate.yaw,0,Math.min(12,gate.halfWidth*.78)))} rotate(${px(-gate.yaw/RAD)})" fill="none" stroke-linejoin="round">
      <path d="M-7 0 0-6 7 0 M-7 8 0 2 7 8" stroke="#fff8de" stroke-width="6"/>
      <path d="M-7 0 0-6 7 0 M-7 8 0 2 7 8" stroke="#ad5125" stroke-width="3"/>
    </g>`:''
    const crossing=gate?`<path d="M${pair(edges[0])}L${pair(edges[1])}" stroke="#af5839" stroke-width="4"/>
      <path d="M${centre[0]}L${centre[1]}" stroke="#fff4c5" stroke-width="8"/>
      <path d="M${centre[0]}L${centre[1]}" stroke="#d78d28" stroke-width="4"/>
      ${edges.map(p=>`<g transform="${at(p)}"><circle r="7" fill="#fff1ad" stroke="#933921" stroke-width="2.3"/><circle r="3" fill="#b64222"/></g>`).join('')}`:''
    const error=fault?`<g fill="none" stroke="#ac3925" stroke-width="3.4" stroke-linecap="round">
      ${gate&&fault.overrun!==undefined?`<path stroke-dasharray="4 5" d="M${pair(fault)}L${pair(edges[fault.overrun<0?0:1])}"/>`:''}
      <g transform="${at(fault)}"><circle r="16" stroke="#fffae9" stroke-width="6"/><circle r="16"/>
        <path d="M-6-6L6 6 M-6 6L6-6"/></g></g>`:''
    const name=track.name+'航迹，北向上。实线是'+primary.label+'，'+(other?'虚线是'+other.label+'，':'')+
      (gate?'亮起的浮标是'+leg.name+'。':'当前复盘'+leg.name+'。')+(fault?'红圈标出本段失误位置。':'')
    const ink=`<svg class="rg-log-chart" viewBox="0 0 560 336" role="img" aria-label="${name}">
      ${grid(chart)}${land(chart)}
      <g fill="none" stroke-linejoin="round" stroke-linecap="round">
        <polyline points="${all}" stroke="#fff7d9" stroke-width="5.6" opacity=".8"/>
        <polyline points="${all}" stroke="#8d714f" stroke-width="1.7" stroke-dasharray="3 5"/>
        <path d="${line(this.primary)}" stroke="#31706f" stroke-width="3.7" opacity=".53"/>
        ${other?`<path d="${line(this.other)}" stroke="#653d7b" stroke-dasharray="6 8" stroke-width="3.8" opacity=".56"/>`:''}
      </g>${lights}${start}${finish}
      <g fill="none" stroke-linejoin="round" stroke-linecap="round">
        <path d="${line(mine)}" stroke="#fff9e2" stroke-width="10"/>
        <path d="${line(mine)}" stroke="#096160" stroke-width="6.5"/>
        ${other?`<path d="${line(rival)}" stroke="#79448a" stroke-dasharray="7 9" stroke-width="5"/>`:''}
      </g>
      ${crossing}${arrows}${error}${other?marker(true):''}${marker(false)}
    </svg>`
    return {chart,ink}
  }
}
