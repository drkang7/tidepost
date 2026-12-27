import {icon,wings} from './icons'
import {button,tool,tag,modalHeader,numeral,esc,el} from './dom'
import {clockText,clamp} from '../core/math'
import type {Mixer,Song} from '../audio/mix'
import type {Voyage} from '../core/voyage'
export const playlist:[Song,string,string,string][]=[
 ['dance','老麦的手风琴','风车屿 · 码头舞会','00:55'],
 ['nocturne','海底的星图','鲸落湾 · 深夜航行','01:04'],
 ['homecoming','灶上温着汤','灯塔港 · 临窗小曲','01:24'],
 ['express','追上那道白浪','快邮挑战 · 海岸摇滚','01:48'],
 ['festival','七岛灯会','完航礼 · 纸鸥与烟火','00:40']
]
function time(seconds:number){const n=Math.floor(seconds);return numeral(Math.floor(n/60))+':'+numeral(n%60)}
export function radio(m:Mixer){
  const current=playlist.find(([x])=>x===m.fm)
  return `<section class="sheet radio-page" role="dialog" aria-label="海岸电台">${modalHeader('TIDE FM   /   76.8 MHz','海岸电台','close','audio')}
  <div class="sheet-scroll">
    <div class="tube-radio">
      <div class="grille"></div>
      <div class="frequency">
        <span class="small-overline">FM　 ·　 STEREO</span>
        <strong id="song-title">${current?.[1]??(m.fm==='off'?'只听海风':'随景播放')}</strong>
        <span class="dial-glass"><i id="elapsed-mark"></i></span>
        <small class="small-overline" id="song-progress">00:00</small>
      </div>
    </div>
    <div class="radio-choose">
      ${button('fm-auto','随景播放','tide',m.fm==='auto'?'solid-btn':'line-btn')}
      ${button('fm-off','只听海风','wind',m.fm==='off'?'solid-btn':'line-btn')}
    </div>
    ${playlist.map(([id,title,place,span],i)=>`<button class="song-item ${m.fm===id?'playing':''}" data-act="fm-${id}">
      <span>${m.fm===id?icon('audio',20):numeral(i+1)}</span><div><b>${title}</b><small>${place}</small></div>
      <span>${span}</span>${icon('play',18)}</button>`).join('')}
    <p class="footnote">${icon('info',16)}选一首带去海上，或让收音机跟着邮路和天色换台。</p>
  </div></section>`
}
export function radioTick(m:Mixer,muted:boolean){
  const progress=el('song-progress')
  if(!progress)return
  const title=el('song-title'),bar=el('elapsed-mark')
  const p=playlist.find(([id])=>m.currentSong===id)
  const label=m.fm==='off'?'只听海风':p?p[1]:m.fm==='auto'?'随景播放':'正在调频'
  const text=muted?'静 音  /  N':m.length?time(m.position)+' / '+time(m.length):'O C E A N'
  if(title.textContent!==label)title.textContent=label
  if(progress.textContent!==text)progress.textContent=text
  bar.style.left=(m.length?clamp(m.position/m.length)*100:2)+'%'
}
export function celebration(){
  return `<section class="ceremony">
    <i class="film-top"></i><i class="film-bottom"></i>
    <div class="show-title">${wings}<h2>七岛灯会</h2><span>LIGHTS  OF  THE  SEVEN  ISLES</span></div>
    <div class="show-controls">
      ${tool('showPause','暂停','pause','light','空格')}
      ${button('showExit','跳过','next','link-btn','Esc')}
    </div>
    <div class="show-time" id="festival-time"></div>
  </section>`
}
export const freeTimes=[['清晨',.296],['正午',.51],['夕照',.718],['暮色',.77],['星夜',.935],['黎明',.244]] as const
export const freeSkies=[['落日双虹','rainbow',.715],['极光星雨','meteors',.014],['碎银日晕','sunhalo',.302],['夜光海','firesea',.942]] as const
const opt=(id:string,label:string,active:boolean)=>`<button data-act="${id}" class="choice ${active?'chosen':''}" aria-pressed="${active}">${label}</button>`
export function almanac(v:Voyage,festival:boolean){
  return `<section class="sheet almanac" role="dialog" aria-label="自由航行">${modalHeader('OPEN WATERS','自由航行','close','sun')}
    <div class="sheet-scroll">
      <p class="manual-lead">七座航灯已经点亮。今天的海，想让它停在哪一个时刻？</p>
      <div class="climate">
        <h3>${icon('clock',21)} 天色 <small>${v.tides==='fixed'?clockText(v.desiredDay):'昼夜流转'}</small></h3>
        <div>${opt('sky-cycle','自动流转',v.tides==='cycle')+freeTimes.map(([s,time],i)=>opt('sky-'+i,s,v.tides==='fixed'&&Math.abs(v.desiredDay-time)<.001)).join('')}</div>
        <h3>${icon('wind',21)} 海况</h3><div>${['微风','阵雨','风暴'].map((s,i)=>opt('wind-'+i,s,Math.abs(v.freeWeather-[0,.43,.95][i])<.001)).join('')}</div>
        <h3>${icon('stars',21)} 天象</h3><div>${opt('wonder-off','自然',v.effect==='none'&&!festival)+freeSkies.map(([s,key],i)=>opt('wonder-'+i,s,key===v.effect)).join('')+opt('wonder-parade','七岛灯会',festival)}</div>
      </div>
      ${button('watchFestival','重看完航礼','film','line-btn')}
      <div class="sheet-actions">${button('sky-defaults','恢复自然','','line-btn')+button('resumeFree','返回海上','ship','solid-btn')}</div>
    </div></section>`
}
