import { touchMode } from '../core/input'
import type { Settings } from '../core/archive'
import { bearing, clamp, delta, meters, RAD } from '../core/math'
import type { Stage } from '../view/stage'
import { esc, keycap } from '../ui/dom'
import { icon, wings } from '../ui/icons'
import type { RecordBook } from './archive'
import { num, rosette, RouteChart } from './graphics'
import { metal, medal, stopwatch, tracks, type Track, type Medal } from './tracks'
import { reserve, type Run, type RunRecord } from './race'
import { exactTime, gap, verdict } from './duel'
import { ghostAt } from './trace'
import { padActive } from './gamepad'

const caption=(t:Track)=>t.finish.kind==='horn'?'鸣笛冲线':'刹停靠港'
const code=(i:number)=>num(i+1)
const ranks=(t:Track)=>t.thresholds.map((s,i)=>
  `<span>${rosette((3-i) as Medal)}<b>${stopwatch(s*1000,false)}</b><em>${metal[3-i]}</em></span>`).join('')
const action=(id:string,label:string,glyph:string,classes='rg-button',attr='')=>
  `<button type="button" data-act="regatta:${id}" class="${classes}" ${attr}>${icon(glyph,19)}<span>${label}</span></button>`
const tool=(id:string,title:string,glyph:string)=>
  `<button type="button" data-act="regatta:${id}" class="tool light rg-round" aria-label="${title}" data-tip="${title}">${icon(glyph,21)}</button>`
const toggle=(checked:boolean,rival=false)=>action('ghost',rival?'对手船影':'最佳船影','ship','rg-ghost-toggle',
  `aria-pressed="${checked}" aria-label="${rival?'对手':'个人最佳'}船影，${checked?'已开启':'已关闭'}"`)
const invitation=(result=false)=>action('invite',result?'约赛与赛卡':'约一场','letter','rg-invite',
  'aria-label="'+(result?'约赛与赛卡':'约一场比赛')+'，查看航迹复盘、导出约赛信或赛卡"')
const seconds=(ms:number)=>`${(Math.ceil(Math.abs(ms)/10)/100).toFixed(2)} 秒`
const id=(s:string)=>`data-rg="${s}"`

export class RegattaView {
  readonly root=document.createElement('section')
  private cache=new Map<string,HTMLElement>()
  private chart:RouteChart|null=null
  private lastNotice=0
  private focusStarted=false
  private pad=false
  private settings:Settings
  private touch=false
  private duel=false
  private ghostEnabled=true
  constructor(screen:HTMLElement,settings:Settings) {
    this.settings=settings
    this.root.className='rg-root'
    this.root.setAttribute('aria-label','快邮挑战')
    screen.replaceChildren(this.root)
  }
  private set(html:string) {
    this.touch=touchMode(this.settings)
    this.root.classList.toggle('rg-touch',this.touch)
    this.root.classList.toggle('rg-contrast',this.settings.contrast)
    this.root.classList.toggle('rg-calm',!this.settings.motion)
    this.cache.clear()
    this.root.innerHTML=html
    this.root.querySelectorAll<HTMLElement>('[data-rg]').forEach(n=>this.cache.set(n.dataset.rg!,n))
    this.lastNotice=0
  }
  private node(k:string) {return this.cache.get(k)!}
  private text(k:string,s:string) {
    const n=this.node(k)
    if(n.textContent!==s)n.textContent=s
  }
  private focus(key:string) {
    if(!document.documentElement.classList.contains('keys')&&!padActive())return
    const button=this.root.querySelector<HTMLButtonElement>(`[data-act="regatta:${key}"]`)
    button?.focus({preventScroll:true})
  }
  select(index:number,book:RecordBook) {
    const pad=padActive()
    const t=tracks[index], rec=book.records[index]
    const count=book.records.filter(Boolean).length
    const routes=tracks.map((course,i)=>{
      const best=book.records[i],achieved=best?medal(course,best.time):0
      return `<button class="rg-option" type="button" style="--rg-ink:${course.ink}" data-act="regatta:pick:${i}" aria-pressed="${index===i}">
        <span class="rg-seal">${icon(course.icon,24)}<small>${code(i)}</small></span>
        <span class="rg-name"><strong>${course.name}</strong>
        <small>${meters(course.length)}<i></i>${course.gates.length} 道门<i></i>${caption(course)}</small></span>
        ${best?`<span class="rg-small-rank">${rosette(achieved)}<b>${stopwatch(best.time)}</b></span>`:`<span class="rg-rank-empty">首次挑战</span>`}
        ${icon('next',15)}
      </button>`
    }).join('')
    const chart=new RouteChart(t)
    this.root.style.setProperty('--rg-ink',t.ink)
    this.set(`<div class="rg-select active-pointer">
      <div class="rg-paper rg-board">
        <div class="rg-airmail"></div>
        <header class="rg-board-head">
          <div><p>${wings} TIDEPOST · EXPRESS</p><h1>快邮挑战</h1></div>
          <span class="rg-complete">${icon('flag',16)} ${count} / ${tracks.length} 已送达</span>
        </header>
        <p class="rg-intro">依次穿过亮起的浮标门。每过一道门就能补充冲刺，从正中穿过补得更多。</p>
        <nav class="rg-routes" aria-label="选择航线">${routes}</nav>
        <footer>${action('exit','返回','back','rg-link')}${invitation()}${toggle(book.ghost)}</footer>
      </div>
      <div class="rg-vista">
        <div class="rg-map-ticket"><div class="rg-map-frame">${chart.svg('select')}</div>
          <b>NO. ${code(index)} <i></i> ${t.english}</b>
        </div>
        <div class="rg-slip rg-paper">
          <div class="rg-brief"><small>第 ${code(index)} 班 · ${caption(t)}</small>
            <h2>${t.name}</h2><p>${t.call}</p></div>
          <div class="rg-thresholds" aria-label="奖牌时限">${ranks(t)}</div>
          <div class="rg-start-line">
            ${action('start',rec?'再次挑战':'开始挑战','play','rg-button rg-primary')}
            <span>${pad?'方向键选择 · A 确认':rec?'个人最佳 '+stopwatch(rec.time):'准备好后，按回车出发'}</span>
          </div>
        </div>
      </div>
    </div>`)
    if(pad)this.focus('start')
    else if(this.focusStarted)this.focus('pick:'+index)
    this.focusStarted=true
  }

  play(run:Run,record:RunRecord|null,enabled:boolean,duel=false) {
    this.duel=duel
    this.ghostEnabled=enabled
    const course=run.course
    this.root.style.setProperty('--rg-ink',course.ink)
    const pad=this.pad=padActive()
    this.chart=new RouteChart(course)
    const prior=record?duel?exactTime(record.time):stopwatch(record.time):'—'
    const controls=touchMode(this.settings)
    this.set(`<section class="rg-hud">
      <div class="rg-heading">
        <small>${icon('flag',15)} ${course.name}</small>
        <b ${id('progress')}></b>
        <span class="rg-segments" aria-hidden="true">${course.gates.map(()=>'<i></i>').join('')}</span>
      </div>
      <div class="rg-timepiece">
        <span>${icon('clock',17)} <b ${id('time')}>00:00.00</b></span>
        <small ${id('target')}>金牌 ${stopwatch(1000*course.thresholds[0],false)}</small>
        <small ${id('diff')}></small>
      </div>
      <aside class="rg-controls">
        ${record?tool('ghost',enabled?'隐藏最佳船影':'显示最佳船影','ship'):''}
        ${tool('pause',pad?'暂停 · Menu':'暂停 · Esc','pause')}
      </aside>
      <aside class="rg-mini-chart"><div>${this.chart.svg('hud')}</div><small>${duel?'对手':'个人最佳'} <b>${prior}</b></small></aside>
      <div class="rg-pin" ${id('marker')} aria-hidden="true">
        <span><i ${id('needle')}>${icon('arrowhead',17)}</i><b ${id('goal')}></b></span>
        <small ${id('turn')}></small>
      </div>
      <div class="rg-starting" ${id('start')} aria-live="polite">
        <b ${id('lights')}></b><span ${id('launch')}></span>
      </div>
      <div class="rg-callout" ${id('notice')} aria-live="polite" hidden></div>
      <div class="rg-replay-badge${duel?' rg-rival-label':''}" ${id('ghost')} hidden>${icon('ship',14)} ${duel?'对手':'最佳'}</div>
      <div class="rg-engine" ${id('engine')}>
        <div><b ${id('speed')}>0</b><small>kn</small>
          <i>冲刺 <strong ${id('charge')}>5.0 s</strong></i></div>
        <span><i ${id('fill')}></i></span>
      </div>
      <div class="rg-command" ${id('command')} aria-live="polite">
        ${action('recover','回到航线'+keycap(pad?'A':'E'),'reset','rg-button rg-rescue')}
        ${action('horn','鸣笛交件'+keycap(pad?'X':'Space'),'horn','rg-button rg-horn')}
        <div ${id('berth')} class="rg-berth">${icon('anchor',18)}<span ${id('berthText')}></span><i ${id('hold')}></i></div>
      </div>
      <div class="rg-instructions" ${id('help')}>
        <span>${keycap(pad?'RT':'W')} 前进</span><span>${pad?keycap('LS'):keycap('A')+keycap('D')} 转向</span>
        <span>${keycap(pad?'RB':'Shift')} 冲刺</span><span>${keycap(pad?'B':'X')} 刹停</span>
      </div>
      ${controls?`<div class="rg-wheel active-pointer" data-stick="wheel" aria-label="方向摇杆">
        <span>${icon('ship',26)}</span><i></i></div>
        <div class="rg-pedals active-pointer">
          <button type="button" data-press="brake" aria-label="刹停">${icon('anchor',20)}刹停</button>
          <button type="button" data-press="boost" aria-label="冲刺">${icon('up',21)}冲刺</button>
        </div>`:''}
    </section>`)
    const buttons=this.node('command').querySelectorAll('button')
    this.cache.set('recover',buttons[0])
    this.cache.set('horn',buttons[1])
    this.cache.set('ticks',this.root.querySelector('.rg-segments')!)
    this.status(run,record)
  }

  note(message:string,seconds=1.22) {
    const el=this.cache.get('notice')
    if(!el)return
    el.hidden=false
    el.textContent=message
    this.lastNotice=seconds
  }
  ghostToggle(enabled:boolean) {
    this.ghostEnabled=enabled
    const icon=this.root.querySelector<HTMLButtonElement>('.rg-round[data-act="regatta:ghost"]')
    if(!icon)return
    const label=(enabled?'隐藏':'显示')+(this.duel?'对手船影':'最佳船影')
    icon.dataset.tip=label
    icon.title=label
    icon.setAttribute('aria-label',label)
    icon.setAttribute('aria-pressed',String(enabled))
  }
  split(diff:number){
    if(!this.cache.has('diff'))return
    this.text('diff',this.duel?diff?gap(diff):'与对手持平':diff===0?'与最佳持平':'比最佳 '+(diff<0?'快 ':'慢 ')+seconds(diff))
    this.node('diff').classList.toggle('rg-slower',diff>0)
  }
  private status(run:Run,record:RunRecord|null) {
    const course=run.course
    this.text('time',stopwatch(run.elapsed))
    this.text('progress',run.waitingSignal?'过线 · 待鸣笛':run.berth?'抵达泊位':`第 ${num(Math.min(course.gates.length,run.index+1))} / ${num(course.gates.length)} 门`)
    const ticks=this.node('ticks')
    if(ticks.dataset.count!==String(run.index)){
      ticks.dataset.count=String(run.index)
      for(let i=0;i<ticks.children.length;i++) {
        ticks.children[i].className=i<run.index?'rg-passed':i===run.index?'rg-current':''
      }
      if(record&&run.index>0)this.split(run.splits[run.index-1]-record.splits[run.index-1])
    }
    const tier=course.thresholds.findIndex(s=>run.elapsed<=s*1000)
    if(this.duel&&record){
      this.text('target',run.elapsed>record.time?'对手已送达':'对手 '+exactTime(record.time))
      if(run.elapsed>record.time)this.split(run.elapsed-record.time)
    }else this.text('target',tier<0?'完成这一程':metal[3-tier]+' '+stopwatch(1000*course.thresholds[tier],false))
    this.text('speed',String(Math.round(Math.abs(run.boat.speed)*1.94384)))
    this.text('charge',run.fuel.toFixed(1)+' s')
    this.node('engine').classList.toggle('rg-boosting',run.boosting)
    this.node('fill').style.transform='scaleX('+clamp(run.fuel/reserve)+')'

    const lights=run.countdown
    const launch=lights>0||run.elapsed<606
    this.node('start').hidden=!launch
    if(launch) {
      this.text('lights',lights?String(lights):'出发')
      this.text('launch',lights?(this.pad?'按住 RT 前进，RB 冲刺':this.touch?'向上推摇杆，按住右侧冲刺':'可提前按住前进，倒数结束后起跑'):'')
    }
    const signal=run.lastHorn&&!run.signalled&&!run.missed
    this.node('recover').hidden=!run.recoverable
    this.node('horn').hidden=!signal
    this.node('berth').hidden=!run.berth
    const intervene=signal || !!run.berth || run.recoverable
    this.node('command').hidden=!intervene||lights>0
    this.node('help').hidden=intervene
    if(run.berth) {
      this.text('berthText',run.securing>0?'正在交件，保持停船':run.brakeNow?
        (this.touch?'刹停，留在金色泊位内':`按住 ${this.pad?'B':'X'} 刹停，留在金色泊位内`):'驶入金色泊位 · 近港减速')
      this.node('hold').style.transform='scaleX('+run.securing+')'
      this.node('berth').classList.toggle('rg-stop',run.brakeNow)
    }
  }

  update(dt:number,run:Run,record:RunRecord|null,stage:Stage,shadow:PointLike|null){
    this.status(run,record)
    const target=run.goal, b=run.boat
    const marker=this.node('marker')
    const d=run.targetDistance
    const tag=stage.project(target,run.berth?3.36:9.13)
    const a=delta(bearing(b,target),b.yaw)
    const away=tag.behind||tag.x<.079||tag.x>.921
    const viewport=stage.size
    const limit=clamp(64/viewport.w,.086,.285)
    const left=tag.behind?tag.x>.5:a>0
    const x=clamp(tag.behind?(left?limit:1-limit):tag.x,limit,1-limit)
    const y=clamp(tag.behind?.455:tag.y,viewport.h<490?.31:.253,.557)
    marker.hidden=run.waitingSignal||run.countdown>0||(!away&&d<6.5)
    marker.style.left=(x*100).toFixed(2)+'%'
    marker.style.top=(y*100).toFixed(2)+'%'
    marker.classList.toggle('rg-outside',away)
    this.node('needle').style.transform='rotate('+(-a/RAD).toFixed(1)+'deg)'
    this.text('goal',(run.missed?'绕回 · ':run.berth?'泊位 · ':away?'转向 · ':'')+meters(d))
    const bend=run.gate?.turn??0
    const cue=run.missed?'从正面穿门':away?(left?'向左转':'向右转'):run.lastHorn?
      (run.signalled?'已鸣笛 · 冲线':'最后一道门'):run.berth?'':Math.abs(bend)>.36&&d<38?
      '过门'+(bend>0?'左转':'右转')+(Math.abs(bend)>1.05?' · 减速':''):''
    this.text('turn',cue)
    this.node('turn').hidden=!cue
    const boat=this.chart!.point(b)
    this.node('miniBoat').setAttribute('transform',`translate(${clamp(boat.x,6,226)} ${clamp(boat.z,7,165)}) rotate(${-b.yaw/RAD})`)
    this.node('miniTarget').setAttribute('transform',this.chart!.marker(target))
    if(this.duel&&record){
      const show=this.ghostEnabled&&!run.lights
      const pin=this.node('miniRival')
      pin.setAttribute('visibility',show?'visible':'hidden')
      if(show){
        const other=ghostAt(record,run.elapsed)
        const pos=this.chart!.point(other)
        pin.setAttribute('transform',`translate(${clamp(pos.x,6,226)} ${clamp(pos.z,7,165)}) rotate(${-other.yaw/RAD})`)
      }
    }
    const ghost=this.node('ghost')
    if(shadow) {
      const p=stage.project(shadow,5.5)
      ghost.hidden=!p.visible||p.y<.165||p.y>.81||Math.abs(x-p.x)<.086&&Math.abs(p.y-y)<.119
      ghost.style.left=(p.x*100).toFixed(2)+'%'
      ghost.style.top=(p.y*100).toFixed(2)+'%'
    } else ghost.hidden=true
    if(this.lastNotice>0){
      this.lastNotice-=dt
      if(this.lastNotice<=0)this.node('notice').hidden=true
    }
  }
  pause(run:Run,book:RecordBook,duel=false,enabled=book.ghost,lost=false) {
    this.set(`<div class="rg-curtain active-pointer">
      <section class="rg-paper rg-pause" role="dialog" aria-label="挑战暂停">
        <div class="rg-airmail"></div>
        <p class="rg-kicker">${wings} EXPRESS · HOLD</p>
        <h2>${lost?'手柄已断开':'暂停计时'}</h2><p>${lost?'计时已暂停，可换键盘或重新连接手柄':(duel?'约赛 · ':'')+run.course.name+' · '+stopwatch(run.elapsed)}</p>
        ${action('resume','继续航行','play','rg-button rg-primary')}
        ${action('again','重新出发','reset')}
        ${action('select','更换航线','map')}
        ${toggle(enabled,duel)}
        ${action('exit','退出快邮挑战','back','rg-link')}
      </section>
    </div>`)
    this.focus('resume')
  }
  finish(index:number,run:Run,prior:RunRecord|null,saved:boolean,other?:RunRecord) {
    const t=run.course,record=run.result!
    const rank=medal(t,record.time)
    const diff=prior?record.time-prior.time:0
    const reward=rank===3?'金牌送达':rank===2?'银牌送达':rank===1?'铜牌送达':'快件送达'
    const caption=prior?diff<0?'刷新个人最佳 · 快了 '+seconds(diff):
      diff===0?'与个人最佳持平':'距个人最佳 '+seconds(diff):'首次完成 · 已记录航迹'
    const chart=new RouteChart(t)
    const target=rank===3?'已达金牌时限':`再快 ${seconds(record.time-1000*t.thresholds[2-rank])}，获得${metal[rank+1]}`
    const comparison=other?verdict(record,other):null
    const heat=other&&comparison?`<div class="rg-heat-sheet" role="status">
      <div><span>我　<b>${exactTime(record.time)}</b></span>
        <strong>${comparison.result}</strong>
        <span class="rg-opponent">对手　<b>${exactTime(other.time)}</b></span></div>
      <small>${comparison.margin}${comparison.decisive?' · '+comparison.decisive:''}</small>
    </div>`:''
    this.set(`<div class="rg-curtain active-pointer">
      <section class="rg-paper rg-result${other?' rg-duel-result':''}" role="dialog" aria-label="快邮挑战成绩">
        <div class="rg-airmail"></div>
        <header><p class="rg-kicker">${wings}<small>EXPRESS · ${code(index)}</small><b>${esc(t.name)}</b></p>${invitation(true)}</header>
        <div class="rg-receipt">
          ${rosette(rank,true)}
          <div><h2>${reward}</h2><b>${other?exactTime(record.time):stopwatch(record.time)}</b><small>${caption}</small></div>
          <div class="rg-map-frame">${chart.svg('finish',record)}</div>
        </div>
        ${heat}
        <div class="rg-stats">
          <span>正中穿门<b>${record.centres} / ${t.gates.length}</b></span>
          <span>连续正中<b>${record.streak}</b></span>
          <span>碰岸<b>${record.bumps}</b></span>
          <span>回位<b>${record.returns}</b></span>
        </div>
        <p class="rg-explain">${target}${record.centres===t.gates.length?' · 全部门都正中':''}${record.bumps===0&&record.returns===0?' · 一路平安':''}</p>
        ${!saved?'<p class="rg-warning">本机存储不可用，本次成绩仅在当前会话中保留。</p>':''}
        <footer>
          ${action('again',other?'再比一场':'再跑一次','reset','rg-button rg-primary')}
          ${action('next','下一条航线','next')}
          ${action('select','返回选线','map','rg-link')}
        </footer>
      </section>
    </div>`)
    this.focus('again')
  }
  dispose(){this.cache.clear();this.root.remove()}
}

type PointLike={x:number;z:number}
