import './folio.css'
import type { Frame } from '../album'
import { icon, wings } from '../../ui/icons'
import { dateText, downloadBlob, esc } from '../../ui/dom'
import { FolioError, limits, MiB, number, splitVolumes, validTitle, type Shelf } from './format'
import { packBook, previewBook, saveBook, type Receipt } from './transfer'

export interface FolioHost {
  album:Shelf
  photos:readonly Frame[]
  back():void
}
type Job={controller:AbortController;mode:'pack'|'read'|'save';message:string}
type View='select'|'order'
const weight=(frames:readonly Frame[])=>frames.reduce((n,f)=>n+f.image.size,0)
const sizeText=(n:number)=>n>0&&n<MiB*.1?'< 0.1':(n/MiB).toFixed(1)
const cmd=(key:string,label:string,glyph:string,cls='tf-command',disabled=false,aria=label)=>
  `<button type="button" data-folio="${key}" class="${cls}" aria-label="${esc(aria)}" ${disabled?'disabled':''}>${glyph?icon(glyph,18):''}${label?'<span>'+esc(label)+'</span>':''}</button>`
const design=`<svg class="tf-seal" viewBox="-44 -44 88 88" stroke="currentColor" fill="none" stroke-width="1.4" aria-hidden="true">
  <circle r="40"/><circle r="36" stroke-dasharray="1 3"/><circle r="31"/>
  <path d="M-20 4Q0 0 20 4L12 14H-12Z M0 1V-23L17 -2H1 M-18 -2L-4 -17V-2Z M-15 19Q-10 15-5 19T5 19T15 19"/>
  <path d="M-19-22L-17-17 -12-15 -17-13 -19-8 -21-13 -26-15 -21-17Z" fill="currentColor" stroke="none"/>
</svg>`

/** Mounted inside the existing Album modal. A draft is local to this sheet.
 * No writes until the player explicitly confirms a verified preview. */
export class TravelFolio {
  readonly root=document.createElement('section')
  private volumes:Frame[][]
  private selected:Frame[]
  private current=0
  private title='寄给海风'
  private view:View='select'
  private receipt?:Receipt
  private job?:Job
  private disposed=false
  private notice=''
  private problem=false
  private urls=new Map<Blob,string>()
  private used=new Set<Blob>()
  private dragged=-1
  private draftScroll=0
  constructor(private host:FolioHost){
    this.volumes=splitVolumes(host.photos)
    this.selected=this.page.slice()
    this.root.className='sheet tf-sheet active-pointer'
    this.root.setAttribute('role','dialog')
    this.root.setAttribute('aria-label','旅行邮册')
    this.root.addEventListener('click',e=>{
      const key=this.button(e.target)?.dataset.folio
      if(key)this.act(key)
    })
    this.root.addEventListener('keydown',e=>this.keys(e))
    this.root.addEventListener('dragstart',e=>{
      if(this.job||this.view!=='order'||this.receipt||!(e.target instanceof HTMLElement))return
      this.dragged=Number(e.target.closest<HTMLElement>('[data-move]')?.dataset.move??-1)
      if(this.dragged>=0&&e.dataTransfer){
        e.dataTransfer.effectAllowed='move'
        e.dataTransfer.setData('text/plain',String(this.dragged+1))
      }
    })
    const endDrag=()=>{
      this.root.querySelector('.tf-target')?.classList.remove('tf-target')
      this.dragged=-1
    }
    this.root.addEventListener('dragend',endDrag)
    this.root.addEventListener('dragover',e=>{
      if(this.dragged<0||!(e.target instanceof Element))return
      const row=e.target.closest<HTMLElement>('[data-move]')
      if(!row)return
      e.preventDefault()
      this.root.querySelector('.tf-target')?.classList.remove('tf-target')
      row.classList.add('tf-target')
    })
    this.root.addEventListener('drop',e=>{
      if(this.dragged<0||!(e.target instanceof Element))return
      e.preventDefault()
      const from=this.dragged,to=Number(e.target.closest<HTMLElement>('[data-move]')?.dataset.move??-1)
      endDrag()
      if(!this.job&&!this.receipt&&this.view==='order')this.move(from,to)
    })
    this.paint()
    queueMicrotask(()=>this.focus(this.selected.length?'select':'import'))
  }
  private get page(){return this.volumes[this.current]??[]}
  private button(target:EventTarget|null){
    return target instanceof Element?target.closest<HTMLButtonElement>('button[data-folio]:not(:disabled)'):null
  }
  private focus(key:string,reveal=false){
    if(!document.documentElement.classList.contains('keys')||this.disposed)return
    const el=this.root.querySelector<HTMLElement>('[data-folio="'+key+'"]:not(:disabled)')
    el?.focus({preventScroll:true})
    if(reveal)el?.scrollIntoView({block:'nearest',inline:'nearest'})
  }
  private keys(e:KeyboardEvent){
    if(e.isComposing||e.ctrlKey||e.altKey||e.metaKey)return
    if(e.key==='Escape'){
      e.preventDefault();e.stopPropagation()
      if(!e.repeat)this.back()
      return
    }
    if(e.target instanceof HTMLInputElement){
      if(e.code==='Enter'){
        e.preventDefault();e.stopPropagation()
        this.root.querySelector<HTMLButtonElement>('[data-folio="select"]')?.focus()
      }
      return
    }
    const el=this.button(e.target)
    if(!el)return
    if(e.code==='Space'||e.code==='Enter'||e.code==='NumpadEnter'){
      // The outer game's keyboard layer normally owns Space.
      e.stopPropagation()
      if(e.repeat)e.preventDefault()
    }
    if(this.job||this.receipt||this.view!=='order'||!e.shiftKey)return
    const i=Number(el.closest<HTMLElement>('[data-move]')?.dataset.move??-1)
    const shift=e.code==='ArrowUp'?-1:e.code==='ArrowDown'?1:0
    if(shift&&i>=0){
      e.preventDefault();e.stopPropagation()
      this.move(i,i+shift)
    }
  }
  private url(thumb:Blob){
    this.used.add(thumb)
    if(!this.urls.has(thumb))this.urls.set(thumb,URL.createObjectURL(thumb))
    return this.urls.get(thumb)!
  }
  private release(){
    for(const [blob,url] of this.urls)if(!this.used.has(blob)){
      URL.revokeObjectURL(url);this.urls.delete(blob)
    }
  }
  private cover(title:string,frames:Frame[]){
    const first=frames[0]
    return `<aside class="tf-sleeve" aria-hidden="true">
      <div class="tf-book">
        <div class="tf-book-line">${wings} TIDEPOST</div>
        <h3 class="tf-cover-title">${esc(title||'旅行邮册')}</h3>
        <div class="tf-cover-print">${first?
          '<img src="'+this.url(first.thumb)+'" alt=""><small>'+esc(first.label)+' · '+esc(first.clock)+'</small>':
          '<div class="tf-blank">'+icon('ship',45,1.25)+'</div><small>第 一 张 作 封 面</small>'}</div>
        ${design}
        <div class="tf-spread"><span>TRAVEL ALBUM</span><span>${number(frames.length)} PCS</span></div>
      </div>
    </aside>`
  }
  private choose(){
    const several=this.volumes.length>1
    const pager=several?`<div class="tf-pager">
      ${cmd('prev','','prev','tf-mini',this.current===0,'上一组照片')}
      <b>${this.current+1} / ${this.volumes.length}</b>
      ${cmd('next','','next','tf-mini',this.current===this.volumes.length-1,'下一组照片')}
    </div>`:''
    const grid=this.page.map((f,i)=>{
      const at=this.selected.indexOf(f)
      const name=(at<0?'选取':'取消第 '+(at+1)+' 页')+'，'+f.label+'，'+f.clock+(f.note?'，'+f.note:'')
      return `<button type="button" class="tf-card" data-folio="pick-${i}" aria-pressed="${at>=0}" aria-label="${esc(name)}">
        <img src="${this.url(f.thumb)}" alt="" draggable="false" loading="lazy" decoding="async">
        <i>${at<0?icon('plus',15):number(at+1)}</i>
        <span><b>${esc(f.label)}</b><small>${esc(f.clock)}</small></span>
      </button>`
    }).join('')
    return `<div class="tf-filter">${pager}<span>${several?'每组可装成一卷':'按点选顺序装订'}</span>
      <div>${cmd('all',several?'仅选这组':'全选','','tf-link')+cmd('clear','清空','','tf-link',!this.selected.length)}</div></div>
      <div class="tf-roll"><div class="tf-grid">${grid}</div></div>`
  }
  private arrange(){
    const rows=this.selected.map((f,i)=>{
      const p='第 '+(i+1)+' 页'
      return `<div class="tf-row" data-move="${i}" draggable="true">
        <b>${number(i+1)}</b>
        <button type="button" class="tf-pick-cover" aria-label="${esc(p+'，'+f.label+(i?'，移至封面':'，当前封面'))}" data-folio="first-${i}">
          <img src="${this.url(f.thumb)}" alt="" draggable="false">
          <span><strong>${esc(f.label)}</strong><small>${i?dateText(f.date)+' · '+esc(f.clock):'封面'}</small></span>
        </button>
        <div class="tf-move">
          ${cmd('up-'+i,'','up','tf-mini',i===0,'上移'+p)}
          ${cmd('down-'+i,'','down','tf-mini',i===this.selected.length-1,'下移'+p)}
          ${cmd('remove-'+i,'','close','tf-mini',false,'从邮册移除'+p)}
        </div>
      </div>`
    }).join('')
    return `<div class="tf-filter"><span>点图设为封面，或用箭头调整页序。</span></div>
      <div class="tf-roll"><div class="tf-order">${rows}</div></div>`
  }
  private preview(r:Receipt){
    const images=r.frames.map((f,i)=>`<div class="tf-card tf-check">
        <img src="${this.url(f.thumb)}" alt="${esc(f.label)}" loading="lazy" decoding="async">
        <i>${number(i+1)}</i>
        ${r.duplicates.has(i)?'<em>已有</em>':''}
        <span><b>${esc(f.label)}</b><small>${esc(f.clock)}</small></span>
      </div>`).join('')
    return `<div class="tf-received"><h3>${esc(r.title)}</h3><p>${icon('check',17)}已核对每一张原图。确认后加入本机相册。</p></div>
      <div class="tf-roll"><div class="tf-grid">${images}</div></div>`
  }
  private editor(){
    if(!this.volumes.length)return `<div class="tf-empty">
      ${icon('letter',49,1.25)}
      <h3>让明信片跟你去下一站</h3>
      <p>如果你带来了另一台设备上的旅行邮册，直接选取原来的 ZIP 文件。预览后再决定是否加入相册。</p>
      ${cmd('import','选择邮册 ZIP','upload','solid-btn')}
    </div>`
    return `<label class="tf-title"><b>书名</b>
      <input data-folio="title" value="${esc(this.title)}" placeholder="给邮册起个名字" maxlength="${limits.title}" autocomplete="off" spellcheck="false">
    </label>
    <div class="tf-tabs">
      <button type="button" data-folio="select" aria-pressed="${this.view==='select'}">${icon('grid',17)}选照片</button>
      <button type="button" data-folio="order" aria-pressed="${this.view==='order'}" ${this.selected.length?'':'disabled'}>${icon('book',17)}排顺序<span>${this.selected.length}</span></button>
    </div>
    ${this.view==='select'?this.choose():this.arrange()}`
  }
  private footer(){
    const r=this.receipt
    const count=r?r.frames.length-r.duplicates.size:this.selected.length
    const frames=r?.frames??this.selected
    const label=r?count?'加入相册':'按原序查看':'装订 ZIP'
    const ready=r||this.selected.length&&validTitle(this.title.trim())
    const tip=r?
      '新增 '+count+' 张，跳过 '+r.duplicates.size+' 张已有照片。':
      !this.volumes.length?'在海上按 P 拍一张明信片，也可以从这里带回整卷。':
      '每卷最多 24 张、96 MiB。含原图、题字、地点和拍摄时间。'
    return `<footer>
      <div class="tf-ledger">
        ${frames.length||this.volumes.length?`<strong>${r?'收到':'已选'} ${frames.length} 张<i></i>${esc(sizeText(weight(frames)))} MiB</strong>`:''}
        <p>${tip}</p>
      </div>
      ${r||this.volumes.length?cmd(r?'accept':'pack',label,r?'check':'save','red-btn tf-main',!ready):''}
    </footer>`
  }
  private drawStatus(){
    const job=this.job
    const box=this.root.querySelector<HTMLElement>('.tf-status')
    if(!box)return
    const message=job?job.message:this.notice
    box.hidden=!message
    box.classList.toggle('tf-error',this.problem&&!job)
    box.querySelector('span')!.textContent=message
  }
  private message(s:string,error=false){
    this.notice=s;this.problem=error
    this.drawStatus()
  }
  private paint(focus='',keep=false){
    if(this.disposed)return
    this.dragged=-1
    const scroll=keep?this.root.querySelector<HTMLElement>('.tf-roll')?.scrollTop??0:0
    const r=this.receipt
    const title=r?.title??this.title
    const frames=r?.frames??this.selected
    const pending=!!this.job
    this.used.clear()
    this.root.innerHTML=`<header class="tf-head">
      ${cmd('back',r?'回编辑页':'回相册','back','tf-link',pending)}
      <div><small>${wings} TIDEPOST</small><h2>${r?'邮册预览':'旅行邮册'}</h2></div>
      ${!r&&this.volumes.length?cmd('import','导入邮册','upload','tf-command',pending):'<i></i>'}
    </header>
    <div class="tf-body" ${pending?'inert':''}>
      ${this.cover(title,frames)}
      <div class="tf-editor">${r?this.preview(r):this.editor()}</div>
    </div>
    <div class="tf-status" hidden><span role="status"></span>
      ${pending&&this.job?.mode!=='save'?cmd('cancel','取消','close','tf-link'):''}</div>
    <div class="tf-bottom" ${pending?'inert':''}>${this.footer()}</div>
    <input type="file" accept=".zip,application/zip" hidden>`
    this.root.setAttribute('aria-busy',String(pending))
    const roll=this.root.querySelector<HTMLElement>('.tf-roll')
    if(roll)roll.scrollTop=scroll
    const titleInput=this.root.querySelector<HTMLInputElement>('input[data-folio="title"]')
    if(titleInput)titleInput.oninput=()=>{
      this.title=titleInput.value
      this.root.querySelector('.tf-cover-title')!.textContent=this.title.trim()||'旅行邮册'
      this.root.querySelector<HTMLButtonElement>('[data-folio="pack"]')!.disabled=!this.selected.length||!validTitle(this.title.trim())
      this.message('')
    }
    const file=this.root.querySelector<HTMLInputElement>('input[type=file]')!
    file.onchange=()=>{
      const book=file.files?.[0]
      file.value=''
      if(book&&!this.job&&!this.disposed&&!this.receipt&&file.isConnected)void this.read(book)
    }
    this.release()
    this.drawStatus()
    if(focus)this.focus(focus,true)
  }
  private move(from:number,to:number,button='first'){
    if(from===to||!this.selected[from]||!this.selected[to])return
    const [moved]=this.selected.splice(from,1)
    this.selected.splice(to,0,moved)
    this.notice='';this.problem=false
    if(button==='up'&&to===0||button==='down'&&to===this.selected.length-1)button='first'
    this.paint(button+'-'+to,true)
    this.root.querySelector('[data-move="'+to+'"]')?.scrollIntoView({block:'nearest'})
  }
  private act(key:string){
    if(this.disposed)return
    if(key==='back'||key==='cancel'){this.back();return}
    if(this.job)return
    if(this.receipt){
      if(key==='accept')void this.accept(this.receipt)
      return
    }
    if(key==='import'){
      const file=this.root.querySelector<HTMLInputElement>('input[type=file]')!
      const inactive=navigator.userActivation&&!navigator.userActivation.isActive
      file.click()
      if(inactive&&!this.job){
        this.message('若没有打开文件选择框，请按回车或轻点导入按钮。')
      }
      return
    }
    if(key==='pack'){
      if(this.selected.length&&!validTitle(this.title.trim()))this.message('请先给邮册取名。',true)
      else if(this.selected.length)void this.pack()
      return
    }
    this.message('')
    if(key==='select'||key==='order'){
      if(key==='order'&&!this.selected.length)return
      this.view=key;this.paint(key);return
    }
    if(key==='next'||key==='prev'){
      const i=this.current+(key==='next'?1:-1)
      if(this.volumes[i]){
        this.current=i
        this.paint(this.volumes[i+(key==='next'?1:-1)]?key:'pick-0')
      }
      return
    }
    if(key==='clear'||key==='all'){
      this.selected=key==='clear'?[]:this.page.slice()
      this.paint('all',true);return
    }
    const [cmd,index]=key.split('-'),i=Number(index)
    if(!Number.isInteger(i)||i<0)return
    if(cmd==='pick'&&this.page[i]){
      const frame=this.page[i],at=this.selected.indexOf(frame)
      if(at>=0)this.selected.splice(at,1)
      else if(this.selected.length>=limits.pages||weight(this.selected)+frame.image.size>limits.images){
        this.message('本卷已满。请先装订，再清空选片或选择下一组。',true)
        return
      }else this.selected.push(frame)
      this.paint(key,true)
      return
    }
    if(this.view!=='order'||!this.selected[i])return
    if(cmd==='remove'){
      this.selected.splice(i,1)
      if(!this.selected.length)this.view='select'
      this.paint(this.selected.length?'remove-'+Math.min(i,this.selected.length-1):'select',true)
    }else if(cmd==='up'||cmd==='down'||cmd==='first')this.move(i,cmd==='first'?0:i+(cmd==='up'?-1:1),cmd)
  }
  private begin(mode:Job['mode'],message:string){
    const job:Job={controller:new AbortController(),mode,message}
    this.job=job;this.notice='';this.problem=false
    this.paint('cancel',true)
    return {
      signal:job.controller.signal,
      progress:(s:string)=>{if(!this.disposed&&job===this.job){job.message=s;this.drawStatus()}}
    }
  }
  private finish(signal:AbortSignal,message:string,error=false,focus=''){
    if(this.disposed||signal.aborted||signal!==this.job?.controller.signal)return
    this.job=undefined
    this.notice=message;this.problem=error
    this.paint(focus,error)
  }
  private fail(signal:AbortSignal,e:unknown){
    this.finish(signal,e instanceof FolioError?e.message:'暂时无法处理这份邮册，请确认文件完整后重试。',true,
      this.receipt?'back':this.volumes.length?'select':'import')
  }
  private async read(file:Blob){
    this.draftScroll=this.root.querySelector<HTMLElement>('.tf-roll')?.scrollTop??0
    const options=this.begin('read','正在检查邮册')
    try{
      const review=await previewBook(file,this.volumes.flat(),options)
      if(this.disposed||options.signal.aborted)return
      this.receipt=review
      this.finish(options.signal,'',false,'back')
    }catch(e){this.fail(options.signal,e)}
  }
  private async accept(receipt:Receipt){
    const options=this.begin('save','正在加入相册')
    try{
      const saved=await saveBook(receipt,this.host.album,options)
      if(this.disposed||options.signal.aborted)return
      this.receipt=undefined
      this.volumes=splitVolumes(saved.all)
      this.current=0;this.title=receipt.title;this.selected=saved.order;this.view='order'
      const s=saved.count?'已加入 '+saved.count+' 张。':'相册里已有全部照片。'
      this.finish(options.signal,s+(saved.durable?'已按邮册页序排列。':'本次仅存于会话内，请保留 ZIP。'),!saved.durable,'order')
    }catch(e){this.fail(options.signal,e)}
  }
  private async pack(){
    const options=this.begin('pack','正在装订邮册')
    const n=this.current+1
    const group=this.volumes.length>1&&this.selected.length===this.page.length&&this.selected.every(f=>this.page.includes(f))
    try{
      const data=await packBook(this.title,this.selected,options)
      if(this.disposed||options.signal.aborted)return
      downloadBlob(data,'潮汐邮局_旅行邮册_'+dateText(Date.now())+(group?'_第'+number(n)+'卷':'')+'.zip')
      this.finish(options.signal,'已请求下载 ZIP。完整解压后打开 index.html 翻阅，换设备导入时请用原 ZIP。',false,'pack')
    }catch(e){this.fail(options.signal,e)}
  }
  back(){
    if(this.disposed)return
    if(this.job){
      if(this.job.mode==='save')return
      this.job.controller.abort()
      this.job=undefined;this.notice='操作已取消。';this.problem=false
      this.paint(this.volumes.length?'select':'import',true)
    }else if(this.receipt){
      this.receipt=undefined;this.notice='';this.problem=false
      this.paint('import')
      const roll=this.root.querySelector<HTMLElement>('.tf-roll')
      if(roll)roll.scrollTop=this.draftScroll
    }else this.host.back()
  }
  dispose(){
    this.disposed=true
    this.job?.controller.abort()
    this.job=undefined;this.receipt=undefined
    this.used.clear();this.release()
    this.selected=[];this.volumes=[]
    this.root.replaceChildren()
  }
}
