import {type Voyage} from '../core/voyage'
import {completed,type Save,type Capsule,tier} from '../core/archive'
import {clockText,meters} from '../core/math'
import {ports,previous,home,type Harbor} from '../content/world'
import story from '../content/story.json'
import {puzzleNotes} from '../puzzles/logic'
import {airmail,icon,wings,strokes} from './icons'
import {button,tool,tag,numeral,postmark,esc,ornament,progressLabel,keycap} from './dom'

const interviews=['老麦叔','守钟人 · 阿钟','花匠 · 小满','船匠 · 老鲁','老星官','破晓门','外婆']
const portGreetings=['“有封信搁这儿等着，连面粉都快落满信封了。”',
 '“听，钟里还藏着上回那声回响。”','“花都认得你的船。看见没，齐刷刷朝这边点头呢。”',
 '“好船！听听这声音，木头记得在哪儿长大的。”','“星盘就借你再用一回。小心那只喜欢扑星星的猫。”',
 '石门背后藏着一个铜信箱。锁眼旁边刻着一艘小船。','“回来啦？汤还热，你先把那盏灯点上。”']
const deliverable=['旧面粉账','一封回音','海石竹种子','蜡笔木牌','一块旧星盘','星官的钥匙','贝壳信封']
export function arrival(v:Voyage){
  const p=v.docked!,i=ports.indexOf(p),main=p===v.target,played=i<v.data.leg
  const entry=main?portGreetings[i]:played?'船又回到了熟悉的栈桥。可以留一会儿，也可以重读送到这里的信。':'码头上还没人等信。先去'+(v.target?.name??'海上')+'看看吧。'
  return `<div class="landing">
    <div class="landing-shade"></div>
    <div class="place-card">
      <div class="place-index">${icon(p.id,24)}<b></b>${main?'邮路 '+numeral(i+1)+' / 07':played?'重访':'途经'}</div>
      <h2>${p.name}</h2><div class="place-en">${p.en}</div>
      <p class="port-site">${icon('locate',17)}${p.site}</p>
      <p class="greeting">${entry}</p>
      <div class="port-actions">
       ${main?button('solve',puzzleNotes[p.id].verb,'stars','red-btn','↵'):played?button('reread','重读信件','open','paper-btn'):''}
       ${played?button('solve','再玩机关','reset','line-btn'):''}
       ${button('leave',main?'稍后再来':'离开码头','ship',main||played?'link-btn':'paper-btn')}
      </div>
    </div>
    <div class="port-ui">${tool('menu','暂停','pause','light','Esc')}</div>
  </div>`
}
export function cinematic(v:Voyage){
  const p=v.docked!
  const wh=v.phase==='whale'
  return `<div class="cinema"><i class="film-top"></i><i class="film-bottom"></i>
      <div class="light-text ${wh?'whale-caption':''}"><span>${wh?'鲸落湾':p.name}</span>${wh?'远处传来一声长长的呼吸。':puzzleNotes[p.id].result}</div>
      ${button('skip','跳过','next','skip','↵')}
    </div>`
}
export function receipt(v:Voyage) {
  const p=v.docked!,i=ports.indexOf(p)
  const text=story.letters[i].after
  return `<section class="delivery-receipt">
     <div class="speech-fade"></div><div class="conversation">
       <div class="speech-name">${icon(p.id,20)} ${interviews[i]}</div>
       <p>${text}</p>
       ${button('depart',i===6?'回到邮局':i===5?'返航 · 灯塔港':'前往'+ports[i+1].name,'arrow','dialog-next','↵')}
     </div>
    </section>`
}
/** Tiny two-ink island illustrations survive both stamp-size and album-size rendering. */
export function postage(p:Harbor) {
  const i=ports.indexOf(p)
  const body=`<g transform="translate(24 18) scale(2.1)" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-width="1.13" stroke-linecap="round"><path d="${strokes[p.id]}"/></g>`
  return `<div class="postage" style="--ink-color:${p.ink}"><svg viewBox="0 0 100 121" aria-hidden="true" fill="currentColor">
    <rect x="5" y="5" width="90" height="111" fill="none" stroke="currentColor" stroke-width="2"/>
    <rect x="9" y="9" width="82" height="80" fill="currentColor" fill-opacity=".08" stroke="currentColor" stroke-width=".8"/>
    <g stroke-width=".7" stroke="currentColor" opacity=".45">${Array.from({length:36},(_,k)=>`<path d="M50 13v4" transform="rotate(${k*10} 50 46)"/>`).join('')}</g>
    ${body}
    <g transform="translate(11 71)" stroke="currentColor" fill="none" stroke-width="1.5">
      <path d="M0 3 q5-4 10 0t10 0t10 0t10 0t10 0t10 0t10 0q4-3 8 0 M0 10 q5-4 10 0t10 0t10 0t10 0t10 0t10 0t10 0q4-3 8 0"/>
    </g>
    <text fill="currentColor" font-family="TideSerif,serif" font-weight="700" text-anchor="middle" letter-spacing="3" font-size="15" x="51" y="108">${p.name}</text>
  </svg></div>`
}
export function stampDesk(v:Voyage){
  const p=v.docked!,i=ports.indexOf(p),letter=story.letters[i]
  return `<section class="desk active-pointer">
    <div class="desk-prompt">${tag('SEA MAIL   /   '+numeral(i+1))}<h2>为这封信盖上邮戳</h2></div>
    <div class="mail-area">
     <div class="envelope">
      <div class="front-side">
        <div class="env-title">${wings}<span>TIDEPOST</span></div>
        <div class="from-line">${previous(i).name} ${icon('arrow',15)} ${p.name}</div>
        <p class="addr">${letter.to}<span> 收</span></p>
        <p class="enclosed">${icon(i===5?'key':'letter',17)} 随信附上 · ${deliverable[i]}</p>
        <div class="mail-num">${('00000'+(31406+i)).slice(-6).split('').map(x=>`<b>${x}</b>`).join('')}</div>
        ${postage(p)}
        <div class="ink-well">${postmark(p,true,-16)}${airmail}</div>
        <button data-act="stamp" class="stamp-action" aria-label="给寄往${p.name}的信盖戳">
           <div class="stamp-target"><i></i>${icon('stamp',34)}</div>
        </button>
      </div>
     </div>
    </div>
    ${button('stamp','盖戳投递','stamp','paper-btn','↵')}
  </section>`
}
export function letterView(i:number,archive=false){
  const p=ports[i],l=story.letters[i]
  return `<section class="letter-scene active-pointer ${archive?'revisit':''}">
   <div class="paper-stack">
    <article class="letter-paper">
     <header class="letter-top">
       <div>${wings}<span>潮汐邮局</span></div>
       <span>${previous(i).name}<b>⟶</b>${p.name}</span>
     </header>
     <div class="letter-content">
       <div class="letter-index">${tag('SEA MAIL  ·  '+numeral(i+1)+' / 07')}</div>
       <h2>${l.title}</h2>
       <div class="letter-words"><h3>${l.salute}</h3>
         ${l.body.map(s=>`<p>${s}</p>`).join('')}
         <div class="sign-off"><span>${l.sign}</span></div>
       </div>
       <footer>${postmark(p,true,-13)}<span class="letter-code">TP · ${numeral(i+1)} / ${p.en}</span></footer>
     </div>
    </article>
    ${archive?tool('closeLetter','合起信笺','close','dark','Esc'):''}
   </div>
   <div class="letter-actions">${archive?button('closeLetter','收起信笺','book','paper-btn','Esc'):button('read',i===3?'听见口哨':'收好这封信','letter','paper-btn','↵')}</div>
  </section>`
}
export function epilogue(save:Save){
  return `<section class="ending active-pointer">
    <div class="ending-paper">
      <div class="end-top">${wings}<span>TIDEPOST</span></div>
      <h2>欢迎回家，船长。</h2>
      <p>${story.epilogue}</p>
      <div class="trophy-ink">${ports.map((p,i)=>postmark(p,true,[-8,7,-6,3,-5,12,-8][i])).join('')}</div>
      <div class="ribbon"><span>七封信已送达</span>${icon('star',14)}<span>航程 ${meters(save.distance)}</span></div>
      <div class="end-actions">
        ${button('capsule','写给未来的自己','pencil','red-btn')}
        ${button('certificate','收藏邮路纪念卡','save','line-btn')}
        <div class="end-extra">${button('watchFestival','重看灯会','film','link-btn')}${button('office','进邮局看看','home','link-btn')}</div>
        ${button('free','继续自由航行','ship','link-btn')}
      </div>
    </div>
  </section>`
}
