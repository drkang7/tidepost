import {type Save,completed,tier} from '../core/archive'
import {meters} from '../core/math'
import {ports,relics,liveries} from '../content/world'
import {reefs,wonders} from '../content/shoals'
import story from '../content/story.json'
import {icon,wings} from './icons'
import {tool,button,esc,postmark,numeral,modalHeader,tag} from './dom'
import {postage} from './letters'
export const tabs=['letters','relics','reefs','spots','ship','honors'] as const
export type JournalTab=typeof tabs[number]
export interface Trophy{icon:string;name:string;line:string;count:number;goal:number}
export const honors=(s:Save):Trophy[]=>[
  {icon:'letter',name:'见习邮差',line:'投递第一封信',count:Math.min(1,completed(s)),goal:1},
  {icon:'whale',name:'鲸的回信',line:'在鲸落湾读完第四封信',count:+(s.leg>=4||s.leg===3&&s.stage==='opened'),goal:1},
  {icon:'home',name:'欢迎回家',line:'完成整条邮路',count:s.leg,goal:7},
  {icon:'key',name:'机巧匠',line:'不托管，亲手解开七套机关，可重玩',count:s.solved.length,goal:7},
  {icon:'cat',name:'猫爪盖戳',line:'摸摸邮票七次',count:Math.min(s.pets,7),goal:7},
  {icon:'anchor',name:'回响尚在',line:'在每座小礁旁鸣笛',count:s.reefs.length,goal:6},
  {icon:'bottle',name:'潮汐收藏家',line:'找到海上所有漂流物',count:s.relics.length,goal:relics.length},
  {icon:'camera',name:'取景框里的海',line:'为七处奇遇各留一张照片',count:s.photos.length,goal:7},
  {icon:'helm',name:'远航手',line:'累计驾驶十公里',count:Math.min(10,Math.floor(s.distance/1000)),goal:10},
  {icon:'stars',name:'群岛守灯人',line:'完成邮路、漂流物、小礁与奇遇留影',count:+(s.leg===7)+ +(s.reefs.length===6)+ +(s.relics.length===15)+ +(s.photos.length===7),goal:4}
]
function ledger(s:Save,active:JournalTab,aboard:boolean){
  const canSail=aboard
  const map=(kind:string,i:number)=>!canSail?'':button('track-'+kind+'-'+i,'标记','locate','link-btn')
  if(active==='letters')return `${completed(s)?`<button class="glass-ticket" data-act="display">
    <svg viewBox="0 0 66 66" width="56" height="56" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8" aria-hidden="true">
      <circle cx="33" cy="27" r="23.1"/><path d="M14 15q3-6 10-8m-8 38-5 13h44l-5-13M17 51h32m-3 3h-9M11 35q6 4 12 0t12 0 12 0 8 0M30 35l1-14h7l2 12m-11-12h11l-5-5-6 5m-8-3v8m-4-4h8m18-9v5m-2-2.5h4"/>
    </svg><span><strong>瓶中群岛</strong><small>轻摇玻璃球，看看岛上下起什么雨。</small></span><b>${completed(s)} / 7</b>${icon('next',18)}
    </button>`:''}<div class="route-list">${ports.map((p,i)=>{
    const got=i<completed(s),main=s.leg===i
    const letter=story.letters[i]
    return `<div class="route-entry ${main?'current':''} ${got?'collected':''}">
     ${got?postage(p):`<span class="waiting">${icon(p.id,31)}</span>`}
     <div><small>${numeral(i+1)} · ${p.name}</small><h3>${got?letter.title:main?'投递中':'未投递'}</h3>
       <p>${got?letter.from+' → '+letter.to:main?'收件人 · '+letter.to:p.site}</p>
     </div>
     ${got?`<button class="letter-link" data-act="letter-${i}" aria-label="阅读《${letter.title}》">${postmark(p,true,[8,-13,12,7,-13,-18,5][i])}<span>重读 ${icon('next',15)}</span></button>`:map('port',i)}
     </div>`
  }).join('')}</div>`
  if(active==='relics')return `<p class="journal-intro">在水面寻找闪着金光的漂流物，靠近便能打捞。集齐 3、7、12 件时，小船各解锁一款涂装。</p><div class="object-list">${relics.map((r,i)=>{
    const got=s.relics.includes(i)
    return `<section class="object-entry ${got?'collected':''}"><span>${icon(r.kind,26)}</span><div><h3>${got?r.name:'漂流物 '+numeral(i+1)}</h3><p>${got?r.text:'还在浪里漂着。'}</p></div>${!got?map('relic',i):icon('check',19)}</section>`
  }).join('')}</div>`
  if(active==='reefs')return `<p class="journal-intro">从前每一处小礁上，都有一位等信人。驶近它们，鸣笛回应。</p><div class="object-list">${reefs.map((p,i)=>{
    const got=s.reefs.includes(i)
    return `<section class="object-entry ${got?'collected':''}"><span>${icon(p.icon,26)}</span><div><h3>${p.name}</h3><p>${got?p.line:'尚未收到回音'}</p>${got?`<small>纪念物 · ${p.reward}</small>`:''}</div>${map('reef',i)}</section>`
  }).join('')}</div>`
  if(active==='spots')return `<p class="journal-intro">七处奇遇都有自己的光和潮汐。驶进海域，打开相机，在取景框里找到它们。</p><div class="object-list">${wonders.map((p,i)=>{
    const got=s.wonders.includes(i),photo=s.photos.includes(i)
    return `<section class="object-entry ${got?'collected':''}"><span>${icon(p.icon,26)}</span><div><h3>${p.name}</h3><p>${p.desc}</p><small>${photo?'已留影':got?'已发现 · 等待留影':'尚未探索'}</small></div>${map('wonder',i)}</section>`
  }).join('')}</div>`
  if(active==='ship')return `<div class="boat-note"><h3>${icon('ship',28)} 鹭鸶号</h3><p>随船邮差　邮票（三花）</p>
    <div class="ship-readouts"><span><b>${meters(s.distance)}</b>航行距离</span><span><b>${Math.floor(s.seconds/60)} min</b>相处时间</span><span><b>${s.horns}</b>汽笛声</span><span><b>${s.frames}</b>拍下照片</span></div>
    <h4>邮船涂装</h4>
    <div class="swatch-box">${liveries.map((p,i)=>{
      const got=s.relics.length>=p.count
      return `<button class="paint ${s.livery===i?'on':''}" style="--paint:${p.ink}" data-act="paint-${i}" ${!got?'disabled':''}>
         <div class="paint-sample">${wings}</div>
         <h4>${p.name}</h4>
         <span>${!got?icon('lock',15)+p.count+' 件漂流物':i===s.livery?icon('check',16)+'已使用':'换装'}</span>
      </button>`
    }).join('')}</div>
  </div>`
  return `<div class="object-list">${honors(s).map(r=>`<section class="object-entry ${r.count===r.goal?'collected':''}"><span>${icon(r.icon,29)}</span><div><h3>${r.name}</h3><p>${r.line}</p></div><b>${r.count===r.goal?icon('check',20):r.count+' / '+r.goal}</b></section>`).join('')}</div>`
}
export function journal(s:Save,active:JournalTab,aboard:boolean){
  const counts=[completed(s)+'/7',s.relics.length+'/15',s.reefs.length+'/6',s.photos.length+'/7','',honors(s).filter(t=>t.count===t.goal).length+'/10']
  return `<section class="sheet journal" role="dialog" aria-label="邮差手记">
    ${modalHeader('POSTMAN’S LOG','邮差手记','close','book')}
    <div class="journal-frame">
      <div class="journal-side">
       <div class="badge-title">${wings} <b>${tier(s)}</b></div>
       <div class="journal-tabs">${tabs.map((t,i)=>`<button class="tab ${t===active?'selected':''}" aria-pressed="${t===active}" data-act="log-${t}">${icon(['letter','bottle','anchor','camera','ship','trophy'][i],19)}<span>${['信件','漂流物','小礁','奇遇','邮船','荣誉'][i]}</span><small>${counts[i]}</small></button>`).join('')}</div>
       ${s.leg>=7?button('capsule','未来的信','pencil','link-btn'):''}
      </div>
      <div class="journal-pages">${ledger(s,active,aboard)}</div>
    </div></section>`
}
