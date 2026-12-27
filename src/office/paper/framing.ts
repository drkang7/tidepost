import { clamp, mix, step } from '../../vessel/model'
import type { Beat } from './types'

/** Match the host's sheet and outbox breakpoints in CSS pixels. A square
 * window follows portrait layout. During the folds the workspace opens up
 * so the actor can use the entire screen, including the far corners. */
export function framing(width:number,height:number,b:Beat){
  const w=Math.max(1,width),h=Math.max(1,height)
  const a=w/h,wide=w>h,note=b.outbox>0
  const ui=Math.max(b.ui,b.outbox)
  const fly=b.send?step(.064,.72,b.t)*(1-b.outbox):b.arrive?1-step(0,.878,b.t):0
  const sail=b.sail?step(.237,.91,b.t):0
  const angle=.416+.124*b.sealed+.021*b.swell+.385*sail-.106*ui
  const base=Math.max(2.613-.426*b.sealed+.269*b.swell+.508*fly-.223*sail,(3.336-.439*b.sealed+.387*fly)/a)
  const left=h<=640?.976-Math.min(.56,470/w):note?.9734-clamp(.3346,350/w,530/w):
    w<=1140?.513:1-Math.min(.43,685/w)-clamp(.034,23/w,124/w)
  const desk=wide?Math.max(note?1.96:2.523,(note?2.541:2.279)/(a*left)):
    note?Math.max(4.199,2.284/a):Math.max(5.762,2.199/a)
  const spanY=mix(base,desk,ui),spanX=spanY*a
  const centerX=clamp(.5*left,.197,.349)
  const targetX=(wide?(.5-centerX)*ui:0)*spanX
  const targetY=(wide?0:-(note?.309:.258)*ui)*spanY+.107*b.swell+.087*b.sealed+.136*fly+.321*sail
  return {angle,spanX,spanY,targetX,targetY}
}
