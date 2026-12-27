import { downloadBlob, esc } from '../ui/dom'
import { icon, wings } from '../ui/icons'
import type { RecordBook } from './archive'
import { exportTicket, MAX_TICKET, TicketError, verifyTicket, type VerifiedRace } from './challenge'
import { HEADER, PACKET } from './tape'
import { readPersonal, type PersonalRace } from './personal'
import { raceCard, printCard } from './card'
import { exactTime } from './duel'
import { num, rosette, RouteChart } from './graphics'
import { medal, tracks } from './tracks'
import { padActive } from './gamepad'
import type { RunRecord } from './race'
import { Review } from './review'
import { chooseReview, type ReviewBoat } from './reviewData'

interface DeskHost {
  root:HTMLElement
  book:RecordBook
  index:number
  previous:VerifiedRace|null
  latest?:ReviewBoat
  benchmark?:RunRecord|null
  start(challenger:VerifiedRace):void
  back():void
  sound(success:boolean):void
}
const button=(id:string,label:string,glyph:string,type='rg-button',disable=false)=>
  `<button type="button" data-act="regatta:${id}" class="${type}" ${disable?'disabled':''}>${icon(glyph,18)}<span>${label}</span></button>`
function warning(error:unknown){
  if(error instanceof TicketError){
    switch(error.fault){
      case 'size':return '这份约赛文件太大，或航程超出了十分钟。'
      case 'format':return '请选择《潮汐邮局》导出的 .tpr 约赛文件。'
      case 'version':return '约赛版本不同。请用相同版本的游戏重新导出。'
      case 'checksum':return '文件可能有损坏，重新保存一份再试。'
      case 'timeout':return '本次核验超时，等设备空闲一些再试。'
      case 'cancelled':return '已取消。'
      case 'mismatch':return '操舵记录与航迹不同，本次未导出。'
      default:return '按这份操舵记录无法完成比赛。请换一个文件。'
    }
  }
  return '暂时无法处理文件，稍后再试。'
}

type Job='in'|'out'|'print'
const jobs={in:'正在逐门重放对手的操作',out:'正在核对你的整段航迹',print:'正在冲印赛卡'}

function readFile(file:File,signal:AbortSignal){
  if(file.size>MAX_TICKET)throw new TicketError('size')
  if(file.size<HEADER+PACKET)throw new TicketError('format')
  return new Promise<Uint8Array>((resolve,reject)=>{
    const reader=new FileReader()
    const conclude=(error?:Error)=>{
      clearTimeout(limit)
      signal.removeEventListener('abort',cancel)
      reader.onload=reader.onerror=reader.onabort=null
      if(error){
        if(reader.readyState===FileReader.LOADING)reader.abort()
        reject(error)
      }else if(reader.result instanceof ArrayBuffer&&reader.result.byteLength===file.size){
        resolve(new Uint8Array(reader.result))
      }else reject(new TicketError('format'))
    }
    const cancel=()=>conclude(new TicketError('cancelled'))
    const limit=setTimeout(()=>conclude(new TicketError('timeout')),7000)
    if(signal.aborted){cancel();return}
    signal.addEventListener('abort',cancel,{once:true})
    reader.onload=()=>conclude()
    reader.onerror=()=>conclude(new Error('file access'))
    reader.onabort=cancel
    try{reader.readAsArrayBuffer(file.slice(0,MAX_TICKET+1))}
    catch{conclude(new Error('file access'))}
  })
}

/** A self-contained local exchange. The source filename is never copied to
 * the DOM, used for routing, or retained once file reading completes. */
export class Exchange {
  private opponent:VerifiedRace|null
  private mine?:PersonalRace|null
  private current?:{job:Job;controller:AbortController}
  private card?:HTMLCanvasElement
  private review?:Review
  private notice=''
  private failed=false
  private disposed=false
  private readonly input=document.createElement('input')
  private generation=0
  private route:number
  constructor(private host:DeskHost) {
    this.opponent=host.previous
    this.route=host.previous?.index??host.index
    this.input.type='file'
    this.input.accept='.tpr'
    this.input.hidden=true
    this.input.dataset.rgFile=''
    this.input.onchange=()=>{
      const file=this.input.files?.[0]
      this.input.value=''
      if(file&&!this.disposed&&!this.card&&!this.review)void this.accept(file)
    }
    host.root.parentElement?.append(this.input)
    this.refresh()
  }
  private refresh(){
    this.mine=undefined
    const serial=++this.generation
    this.paint()
    void readPersonal(this.route).then(own=>{
      if(serial!==this.generation||this.disposed)return
      this.mine=own
      if(!this.current)this.paint()
    })
  }
  private focus(btn:string){
    if(!document.documentElement.classList.contains('keys')&&!padActive())return
    this.host.root.querySelector<HTMLElement>('[data-act="regatta:'+btn+'"]')?.focus({preventScroll:true})
  }
  private courseLog(){
    const {book,latest,benchmark}=this.host
    return chooseReview(tracks[this.route],book.records[this.route],this.mine??null,this.opponent,latest,benchmark)
  }
  private showLog(){
    if(this.mine===undefined||this.current)return
    const source=this.courseLog()
    if(!source)return
    this.review=new Review(this.host.root,source)
    this.host.sound(true)
  }
  private boat(r:RunRecord|null,other=false){
    const course=tracks[this.route]
    const title=other?'对手':'我的最佳'
    return `<div class="rg-player ${other?'rg-opponent':''}">
      <small>${icon(other?'flag':'ship',19)} ${title}</small>
      <strong>${r?exactTime(r.time):other?'等待来信':'尚未送达'}</strong>
      ${r?`<span>${rosette(medal(course,r.time))} 正中 ${r.centres} / ${course.gates.length} 门</span>`:
        `<span>${other?'从本机载入约赛文件':'首次挑战也能应赛'}</span>`}
    </div>`
  }
  private paint(){
    if(this.disposed)return
    const host=this.host,root=host.root
    const callback=document.activeElement instanceof HTMLElement?document.activeElement.dataset.act:''
    const currentTrack=tracks[this.route]
    const best=host.book.records[this.route],other=this.opponent?.record??null
    const busy=!!this.current
    const back=button('desk-back',this.card?'返回约赛':'返回','back','rg-link')
    const status=this.current?jobs[this.current.job]:this.notice
    const notice=`<div class="rg-transfer-note ${this.failed?'rg-problem':''}" role="status" ${status?'':'hidden'}>
      ${icon(busy?'clock':this.failed?'info':'check',17)}
      <span>${esc(status)}</span>
      ${busy?button('desk-cancel','取消','close','rg-link'):''}</div>`
    const header=`<header class="rg-exchange-head">
        <div><p class="rg-kicker">${wings} TIDEPOST · ${this.card?'PRINT':'INVITATION'}</p>
        <h2>${this.card?'纪念赛卡':'约一场比赛'}</h2></div>
        <div class="rg-exchange-route"><small>NO. ${num(this.route+1)}</small><strong>${currentTrack.name}</strong></div>
      </header>`
    if(this.card){
      root.innerHTML=`<div class="rg-curtain active-pointer">
        <section class="rg-paper rg-exchange rg-print" role="dialog" aria-label="纪念赛卡">
          <div class="rg-airmail"></div>${header}
          <figure class="rg-card-frame"></figure>
          ${notice}
          <footer>${back}<span>1800 × 1125 px</span>
          ${button('desk-print','保存 PNG','save','rg-button rg-primary',busy)}</footer>
        </section>
      </div>`
      root.querySelector('.rg-card-frame')!.appendChild(this.card)
      this.focus(busy?'desk-cancel':'desk-print')
      return
    }
    const summary=!other?'收到朋友的约赛文件，就能和对方的船影一起出发。':
      !best?'已按操舵记录跑完全程。穿过第一道门，看看时间差。':
      best.time===other.time?'两条船的纪录相同，谁能再快一点？':
      '你的最佳成绩'+(best.time<other.time?'领先':'落后')+'对手 '+(Math.abs(best.time-other.time)/1000).toFixed(3)+' 秒。'
    const description=this.mine===undefined?'正在查找可寄出的航迹…':
      !this.mine?best?'这条航迹暂无可寄出的操作。十分钟内再跑一趟，原有最佳保留。':'完成这条航线后，就可以把自己的操舵记录寄给朋友。':
      (!this.mine.durable?'本次只暂存在内存里。':'')+
      (this.mine.record.time===best?.time?'可寄出这条航线的个人最佳。':'可寄出已核验的 '+exactTime(this.mine.record.time)+'。')
    const mineDisabled=busy||!this.mine
    const action=other?button('desk-run','接受挑战','play','rg-button rg-primary',busy):button('desk-load','打开约赛文件','upload','rg-button rg-primary',busy)
    root.innerHTML=`<div class="rg-curtain active-pointer">
      <section class="rg-paper rg-exchange" style="--rg-ink:${currentTrack.ink}" role="dialog" aria-label="约一场比赛">
        <div class="rg-airmail"></div>${header}
        <div class="rg-match">
          ${this.boat(best)}
          <div class="rg-fold-map"><div class="rg-map-frame">${new RouteChart(currentTrack).svg('finish',other||this.mine?.record)}</div></div>
          ${this.boat(other,true)}
        </div>
        <div class="rg-race-ready">
          <p>${other?icon('check',19):icon('letter',19)}<span>${summary}</span></p>
          <div>${other?button('desk-load','换个对手','upload','rg-link',busy):''}${action}</div>
        </div>
        <div class="rg-my-packet"><div><b>我的约赛信</b><p>${description}</p></div>
          <div>${button('desk-save','导出 .tpr','save','rg-button',mineDisabled)}
          ${button('desk-card','看赛卡','frame','rg-button',mineDisabled)}
          ${button('desk-review','航迹复盘','film','rg-button',busy||this.mine===undefined||!this.courseLog())}</div>
        </div>
        ${notice}
        <footer>${back}<small>仅读取本机文件。约赛信只含航线和十分钟内的操作，导入不会更改你的纪录。</small></footer>
      </section>
    </div>`
    const relevant=callback?.startsWith('regatta:desk-')?callback.slice(8):''
    this.focus(busy?'desk-cancel':other?'desk-run':relevant&&relevant!=='desk-cancel'?relevant:'desk-load')
  }
  private begin(job:Job){
    const task={job,controller:new AbortController()}
    this.failed=false;this.notice=''
    this.current=task;this.paint()
    return task.controller.signal
  }
  private done(signal:AbortSignal,success:boolean,message=''){
    if(this.disposed||signal.aborted||signal!==this.current?.controller.signal)return
    this.current=undefined
    this.failed=!success
    this.notice=message
    this.host.sound(success)
    this.paint()
  }
  private async accept(file:File){
    if(this.disposed||this.current)return
    const signal=this.begin('in')
    try{
      const buffer=await readFile(file,signal)
      if(signal.aborted)return
      const next=await verifyTicket(buffer,signal)
      if(signal.aborted||this.disposed)return
      this.opponent=next
      const different=this.route!==next.index
      if(different){this.route=next.index;this.mine=undefined}
      this.done(signal,true)
      if(different)this.refresh()
    }catch(error){this.done(signal,false,warning(error))}
  }
  private pickFile(){
    this.input.value=''
    const advisory=navigator.userActivation&&!navigator.userActivation.isActive&&padActive()
    this.input.click()
    if(advisory&&!this.current&&!this.disposed){
      this.notice='如果没有弹出文件选择框，请按回车，或轻点打开按钮。'
      this.failed=false;this.paint()
      this.focus('desk-load')
    }
  }
  private async send(){
    const r=this.mine
    if(!r||this.current)return
    const signal=this.begin('out')
    try{
      const file=await exportTicket(r.index,r.record,r.bytes,signal)
      if(signal.aborted||this.disposed)return
      downloadBlob(file,'潮汐邮局_约赛_'+tracks[r.index].name+'.tpr')
      this.done(signal,true,'已请求保存约赛文件。把 .tpr 文件交给对方即可。')
    }catch(error){this.done(signal,false,warning(error))}
  }
  private showCard(){
    if(!this.mine||this.current)return
    this.failed=false;this.notice=''
    try{
      this.card=raceCard(this.route,this.mine.record)
    }catch{
      this.failed=true
      this.notice='本机暂时无法生成赛卡。仍可导出约赛文件。'
    }
    this.paint()
  }
  private async saveCard(){
    if(!this.card||this.current)return
    const signal=this.begin('print')
    try{
      const print=await printCard(this.card)
      if(signal.aborted||this.disposed)return
      downloadBlob(print,'潮汐邮局_纪念赛卡_'+tracks[this.route].name+'.png')
      this.done(signal,true,'已请求保存赛卡。')
    }catch(error){this.done(signal,false,warning(error))}
  }
  private clearCard(){
    if(this.card){this.card.width=1;this.card.height=1;this.card=undefined}
  }
  key(e:KeyboardEvent){return this.review?.key(e)??false}
  update(dt:number){this.review?.update(dt)}
  sleep(){this.review?.pause()}
  action(key:string){
    if(this.disposed)return true
    if(this.review){
      if(key==='escape'||key==='log-back'||key==='desk-back'){
        this.review=undefined
        this.paint()
        this.focus('desk-review')
        return true
      }
      return this.review.action(key)
    }
    if(key==='escape'||key==='desk-back'||key==='desk-cancel'){
      if(this.current){
        this.current.controller.abort()
        this.current=undefined;this.failed=false;this.notice='已取消。'
        this.paint()
      }else if(this.card){
        this.clearCard();this.notice='';this.failed=false;this.paint()
      }else this.host.back()
      return true
    }
    if(this.current)return true
    if(this.card){
      if(key==='desk-print')void this.saveCard()
      return true
    }
    if(key==='desk-load')this.pickFile()
    if(key==='desk-card')this.showCard()
    if(key==='desk-review')this.showLog()
    if(key==='desk-save')void this.send()
    if((key==='desk-run'||key==='enter')&&this.opponent)this.host.start(this.opponent)
    return true
  }
  dispose(){
    this.disposed=true
    this.generation++
    this.current?.controller.abort()
    this.current=undefined
    this.input.onchange=null
    this.input.remove()
    this.review=undefined
    this.clearCard()
    this.opponent=null
    this.mine=undefined
  }
}
