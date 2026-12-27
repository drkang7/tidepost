import { ports } from '../content/world'
import { reefs } from '../content/shoals'
import { distance, type Point, RAD, rng, TAU } from '../core/math'
import { icon } from '../ui/icons'
import { metal, type Medal, type Track } from './tracks'
import type { RunRecord } from './race'

const paints=['#708984','#b66e3f','#648493','#b77a1e'] as const
export function rosette(rank:Medal,big=false){
  const color=paints[rank]
  const stops=Array.from({length:72},(_,i)=>{
    const a=i*TAU/72,r=i%2===0?26.8:24.38
    return (Math.cos(a)*r).toFixed(1)+','+(Math.sin(a)*r).toFixed(1)
  })
  const emblem=rank===3?'star':rank===2?'stars':rank===1?'flag':'check'
  return `<span class="rg-rosette${big?' rg-large':''}" style="--rg-metal:${color}" role="img" aria-label="${metal[rank]}">
    <svg viewBox="-32 -30 64 73" aria-hidden="true">
      <path fill="#9e432f" d="M-7 11 -2 16 -11 40 -17 32 -27 34 -17 9Z"/>
      <path fill="#c4563b" d="M3 10 18 9 27 34 17 32 11 40 1 15Z"/>
      <path d="M-22 30 -14 15M-12 35 -4 17M22 30 14 15M12 35 4 17" fill="none" stroke="#fae2a3" stroke-width="1.3"/>
      <polygon points="${stops.join(' ')}" fill="currentColor"/>
      <circle r="22.7" fill="#fff2cc"/><circle r="20" fill="none" stroke="currentColor" stroke-width=".85" stroke-dasharray="1 2.4"/>
      <circle r="17.6" fill="currentColor"/>
      <path d="M-14 14Q-26 0-13-14" fill="none" stroke="#fffaf0" stroke-width="1.3" opacity=".84"/>
    </svg>${icon(emblem,27,1.56)}</span>`
}
export const num=(i:number)=>String(i).padStart(2,'0')
const px=(x:number)=>x.toFixed(2)

/** A north-up chart in the exact coordinates used by advanceBoat. */
export class RouteChart {
  private readonly scale:number
  private readonly x:number
  private readonly z:number
  private readonly track:Track
  constructor(track:Track){
    this.track=track
    const xs=track.line.map(p=>p.x),zs=track.line.map(p=>p.z)
    const minX=Math.min(...xs),maxX=Math.max(...xs)
    const minZ=Math.min(...zs),maxZ=Math.max(...zs)
    this.scale=Math.min(191/(maxX-minX+1),131/(maxZ-minZ+1))
    this.x=116-(minX+maxX)/2*this.scale
    this.z=86-(minZ+maxZ)/2*this.scale
  }
  point(p:Point) {return {x:p.x*this.scale+this.x,z:p.z*this.scale+this.z}}
  pair=(p:Point)=>{
    const q=this.point(p)
    return px(q.x)+','+px(q.z)
  }
  marker(p:Point,yaw=0){
    const z=this.point(p)
    return 'translate('+px(z.x)+' '+px(z.z)+') rotate('+px(-yaw/RAD)+')'
  }
  private islands(){
    const g=rng(1017)
    return [...ports,...reefs].map(island=>{
      const point=this.point(island)
      const r=island.radius*this.scale
      if(point.x< -r || point.x>232+r || point.z< -r || point.z>172+r)return ''
      const outline=Array.from({length:20},(_,i)=>{
        const a=i*TAU/20, d=r*(.834+.22*g())
        return px(Math.sin(a)*d)+','+px(Math.cos(a)*d)
      }).join(' ')
      return `<g transform="translate(${this.pair(island)})">
        <polygon points="${outline}" fill="#a7bf9e" stroke="#63816c" stroke-width=".91"/>
        <polygon points="${outline}" transform="scale(.67)" fill="none" stroke="#68826d" stroke-width=".88" stroke-opacity=".67"/>
        <circle fill="#4c7266" r="${Math.min(3.1,r*.28)}"/></g>`
    }).join('')
  }
  private historical(record:RunRecord){
    let path='',previous:Point|undefined
    const size=record.trace.length/3
    const skip=Math.max(1,Math.round(size/301))
    for(let i=0;i<size;i+=skip) {
      const pt={x:record.trace[i*3]/16,z:record.trace[i*3+1]/16}
      const gap=previous&&distance(pt,previous)>record.stride*skip*.021+.31
      path+=(i===0||gap?'M':'L')+this.pair(pt)
      previous=pt
    }
    return `<path d="${path}" fill="none" stroke="#197276" stroke-width="2.5" stroke-linejoin="round" opacity=".79"/>`
  }
  svg(mode:'select'|'hud'|'finish',record?:RunRecord|null){
    const line=this.track.line.map(this.pair).join(' ')
    const start=this.track.start
    const end=this.track.line[this.track.line.length-1]
    const active=mode==='hud'
    const dots=this.track.gates.map(g=>`<circle cx="${px(this.point(g).x)}" cy="${px(this.point(g).z)}" r="${active?2.52:2.18}" fill="#fffaea" stroke="currentColor" stroke-width="1.42"/>`).join('')
    const grid=Array.from({length:12},(_,i)=>`M${i*21+5} 0V172M0 ${i*21+3}H232`).join('')
    return `<svg class="rg-chart" viewBox="0 0 232 172" role="img" aria-label="${this.track.name}航线图，三角是起航点，旗帜是终点">
      <path d="${grid}" fill="none" stroke="#447e82" stroke-width=".61" opacity=".22"/>
      ${this.islands()}
      <polyline points="${line}" fill="none" stroke="#fff9e6" stroke-width="4.4" stroke-linecap="round" stroke-linejoin="round"/>
      <polyline points="${line}" fill="none" stroke="currentColor" stroke-width="2.21" stroke-dasharray="4 3" stroke-linecap="round" stroke-linejoin="round"/>
      ${record?this.historical(record):''}${dots}
      <path d="M-5.1 6 0-7 5.1 6 0 4Z" transform="${this.marker(start,this.track.yaw)}" fill="#285a62" stroke="#fff7df" stroke-width="1.29"/>
      <g transform="translate(${this.pair(end)})"><circle r="3.1" fill="#a43828" stroke="#fffcde" stroke-width="1.41"/>
        <path d="M0 0V-15L11-11 0-6Z" fill="#cb5031" stroke="#873d30" stroke-width="1.29" stroke-linejoin="round"/></g>
      <g transform="translate(220 13)" fill="#315e60"><path d="M-3 5 0-3 3 5 0 3Z"/><text x="0" y="-4.1" font-size="7.5" text-anchor="middle">N</text></g>
      ${active?`<g data-rg="miniTarget"><circle r="6" fill="#ffda74" stroke="#913f22" stroke-width="1.8"/><circle r="2.2" fill="#8d3c25"/></g>
        <g data-rg="miniRival" visibility="hidden"><path d="M-6 7 0-8 6 7 0 4Z" fill="#874baa" stroke="#fff6fe" stroke-width="1.66" stroke-linejoin="round"/></g>
        <g data-rg="miniBoat"><path d="M-6 7 0-8 6 7 0 4Z" fill="#133848" stroke="white" stroke-width="1.58" stroke-linejoin="round"/></g>`:''}
    </svg>`
  }
}
