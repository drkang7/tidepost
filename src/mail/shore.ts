import {ports} from '../content/world'
import {Archive,encodeBackup} from '../core/archive'
import {readRegattaArchive,regattaArchiveIssue} from '../regatta/archive'
import {el,esc,downloadBlob,postmark} from '../ui/dom'
import {icon,wings} from '../ui/icons'
import {blank,incoming,limits,pack,parseLetter,shellAvailable,toPage,canonical,type Letter} from './letter'
import './shore.css'

// A reader should never need working 3D acceleration to open a personal
// letter. This mode doesn't start a Stage or modify the voyage archive.
export function paperDesk(requested=false){
  const root=el('no3d')
  let current=incoming()
  el('loading')?.remove()
  el('world').hidden=true
  root.className='visible shore'
  root.setAttribute('role','main')
  root.innerHTML=`<section class="harbor-station">
    <header>${wings}<h1>潮汐邮局</h1><span>纸上通信处</span></header>
    <p id="reason">${requested?'这里可以静静读信，也可以给远方的人写一封回信。':'这台设备暂时无法打开三维海面，信件仍可在这里收发。航行需要支持 WebGL 2 的 Chrome 或 Edge。'}</p>
    <article id="stock"></article>
    <div id="shore-status" aria-live="polite" role="status"></div>
    <footer>
      <button id="shore-sail">${icon('ship',19)}${requested?'打开游戏':'重试启航'}</button>
      <button id="shore-open">${icon('open',19)}读信件文件</button>
      <input type="file" id="shore-file" accept=".letter.json,.json,application/json" hidden>
      <button id="shore-rescue">${icon('save',19)}导出航程备份</button>
    </footer>
    <small>信件与备份是明文。若导出航程，文件可能包含私人明信片。不会自动联网或寄出。</small>
  </section>`
  const stock=el('stock'),input=el<HTMLInputElement>('shore-file')
  const status=(message:string)=>el('shore-status').textContent=message
  const show=(mode:'cover'|'read'|'write')=>{
    status('')
    const g=current,port=ports[g?.port??6]
    const writing=mode==='write'
    stock.dataset.view=mode
    el<HTMLButtonElement>('shore-open').disabled=writing
    el<HTMLButtonElement>('shore-sail').disabled=writing
    stock.innerHTML=`<div class="station-head"><span>${icon('letter',20)} TIDEPOST</span><b>${port.name} · ${port.site}</b></div>`
    if(mode==='cover'){
      stock.innerHTML+=`<div class="station-front">
       <div>${postmark(port,true,-12)}</div>
       <h2>${g?esc(g.to)+' 收':'岸上的信箱'}</h2>
       <p>${g?esc(g.from)+' 寄来了一封信':'可以从头写一封信，或用下方按钮打开收到的 .letter.json 文件。'}</p></div>
       <div class="station-actions"><button class="station-main" id="shore-start">${g?'拆开来信':'写一封信'}${icon('arrow',20)}</button></div>`
      el('shore-start').onclick=()=>show(g?'read':'write')
    }else if(mode==='read'&&g){
      stock.innerHTML+=`<div class="station-letter">
       <h2>${esc(g.to)}</h2>
       <p>${esc(g.words)}</p>
       <div class="station-signature">${postmark(port,true,-12)}<strong>${esc(g.from)}</strong></div>
       </div>
       <div class="station-actions">
       <button id="shore-fold">收起</button><button id="shore-print">打印</button>
       <button id="shore-save">保存原信</button><button id="shore-reply" class="station-main">${icon('pencil',18)}回信</button></div>`
      el('shore-fold').onclick=()=>show('cover')
      el('shore-print').onclick=()=>window.print()
      el('shore-save').onclick=()=>save(g,false)
      el('shore-reply').onclick=()=>show('write')
    }else{
      const initial=g?{...g,to:g.from,from:g.to,words:''}:blank()
      stock.innerHTML+=`<div class="station-form">
       <label>收信人<input id="shore-to" maxlength="18" autocomplete="off" placeholder="小船长"></label>
       <label>署名<input id="shore-from" maxlength="18" autocomplete="off" placeholder="海的另一边"></label>
       <label class="shore-text">信纸 <small id="shore-count">0 / 420</small><textarea id="shore-words" maxlength="420" rows="7" placeholder="这封信想从哪一句开始呢？"></textarea></label>
       <p>回信不带上原信正文，离开页面前请先保存。选择网页会附上完整游戏。</p>
      </div>
      <div class="station-actions">
       <button type="button" id="shore-cancel">返回</button>
       ${shellAvailable()?'<button id="shore-send-page">保存网页</button>':''}
       <button id="shore-send" class="station-main">${icon('save',17)}保存信件 JSON</button>
      </div>`
      const to=el<HTMLInputElement>('shore-to'),from=el<HTMLInputElement>('shore-from'),body=el<HTMLTextAreaElement>('shore-words')
      to.value=initial.to;from.value=initial.from
      const edited=()=>body.value||to.value!==initial.to||from.value!==initial.from
      let discarding=false
      const cancel=el('shore-cancel')
      cancel.onclick=()=>{
        if(!discarding&&edited()){
          discarding=true;cancel.textContent='放弃草稿'
          status('返回会丢失未保存的文字。再次点「放弃草稿」确认。');return
        }
        show(g?'read':'cover')
      }
      const updated=()=>{
        el('shore-count').textContent=body.value.length+' / 420'
        cancel.textContent='返回';discarding=false;status('')
      }
      for(const field of [to,from,body])field.oninput=updated
      const send=(page=false)=>{
        const draft=canonical({...initial,to:to.value,from:from.value,words:body.value})
        if(!draft){
          status(!body.value.trim()?'还没写正文。':'请检查姓名、特殊字符和换行。信纸最多换行 18 次。')
          return
        }
        save(draft,page)
      }
      el('shore-send').onclick=()=>send()
      if(shellAvailable())el('shore-send-page').onclick=()=>send(true)
    }
    root.scrollTop=0
  }
  const save=(text:Letter,page:boolean)=>{
    try{
      const file=page?toPage(text):new Blob([pack(text)],{type:'application/json'})
      downloadBlob(file,'潮汐邮局_'+ports[text.port].name+(page?'来信.html':'来信.letter.json'))
      status('已请求下载。请确认文件保存成功后再离开。')
    }catch{status('无法导出这份文件，请先复制正文。')}
  }
  el('shore-sail').onclick=()=>{
    if(location.hash==='#paper')location.hash=''
    location.reload()
  }
  el('shore-open').onclick=()=>input.click()
  input.onchange=async()=>{
    const file=input.files?.[0]
    input.value=''
    if(!file)return
    try{
      const parsed=file.size<=limits.bytes?parseLetter(await file.text()):null
      if(!parsed){status('请打开潮汐邮局导出的 .letter.json 信件。');return}
      current=parsed;show('cover')
    }catch{status('这封信未能打开，原件仍然保留。')}
  }
  el('shore-rescue').onclick=()=>{
    const a=new Archive(),route=a.current(),capsule=a.capsule(),races=readRegattaArchive()
    const standalone=races.records.some(Boolean)
    if(!route&&!capsule&&!standalone){status('当前文件下没有可读取的航程、时光信或快邮记录。');return}
    const text=encodeBackup(route,capsule,regattaArchiveIssue()&&!standalone?undefined:races)
    downloadBlob(new Blob([text],{type:'application/json'}),'潮汐邮局_航程备份.json')
    status('已请求下载备份。照片和草稿需另行保存。')
  }
  show('cover')
}
