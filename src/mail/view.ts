import {ports,liveries} from '../content/world'
import {type Letter,climates,limits,shellAvailable} from './letter'
import {icon,wings} from '../ui/icons'
import {button,tool,numeral,esc,postmark} from '../ui/dom'

export type Mode='draft'|'packing'|'outbox'|'welcome'|'crossing'|'landing'|'wax'|'opening'|'read'|'launch'|'afloat'
const act=(id:string,title:string,ico:string,cls='')=>button('mail-'+id,title,ico,'mail-action '+cls)
const heading=(title:string,line:string)=>`<div class="mail-head"><small>${wings} ${line}</small><h2>${title}</h2></div>`
const choice=(id:string,n:number,label:string,art:string,checked:boolean,tint:string,cls='')=>
  `<button type="button" aria-label="${label}" aria-pressed="${checked}" class="mail-choice ${cls}" title="${label}" data-act="mail-${id}-${n}" style="--color:${tint}">${art}</button>`

export function draft(d:Letter){
  const person=(id:'to'|'from',label:string,example:string)=>`<label class="mail-name"><b>${label}</b><input id="post-${id}" name="${id}" type="text" autocapitalize="off" spellcheck="false" autocomplete="off" placeholder="${example}" value="${esc(d[id])}" maxlength="${limits.label}"></label>`
  return `<div class="mail-sheet draft-sheet active-pointer">
    <div class="postbar">${heading('写一封海上来信','SEA MAIL')}${act('import','读信件文件','upload','subtle')}</div>
    <input hidden tabindex="-1" id="letter-file" type="file" accept=".json,application/json" aria-label="打开来信文件">
    <div class="draft-flow">
      <div class="mail-names">${person('to','寄给','小船长')}${person('from','来自','海的另一边')}</div>
      <label class="mail-words"><textarea id="post-words" rows="5" spellcheck="false" autocomplete="off" maxlength="${limits.body}" placeholder="挑一座岛，留几句话。对方可以开着鹭鸶号去取信。" aria-label="信的正文">${esc(d.words)}</textarea><output id="post-length">${d.words.length} / ${limits.body}</output></label>
      <div class="mail-label"><b>收信的岛</b><span id="mail-port-name">${ports[d.port].name}</span></div>
      <div class="mail-islands" role="group" aria-label="收信的岛">${ports.map((p,i)=>choice('port',i,p.name,icon(p.id,29,1.55),i===d.port,p.ink)).join('')}</div>
      <div class="mail-palette">
        <div class="mail-climate" role="group" aria-label="取信时的海天">${climates.map((c,i)=>choice('sky',i,c.name,icon(c.icon,20)+'<span>'+c.name+'</span>',i===d.sky,c.color)).join('')}</div>
        <div class="mail-colors" role="group" aria-label="信封和邮船的颜色">${liveries.map((l,i)=>choice('hue',i,l.name,'<i></i>',i===d.hue,l.ink)).join('')}</div>
      </div>
    </div>
    <div class="mail-foot"><small>草稿仅在此页保留。封好后可导出，信件为明文。</small>${act('seal','封信','stamp','accent')}</div>
  </div>`
}
function outbox(d:Letter){
  const full=shellAvailable()
  return `<section class="mail-note active-pointer">
    ${heading('封好了，等你带走','READY TO SAIL')}
    <p><strong>${esc(d.to)}</strong> 将驾船前往${ports[d.port].name}取信。${climates[d.sky].name}，${liveries[d.hue].name}邮船。</p>
    <div class="delivery-choices">
      ${window.tidepostStation?`<button type="button" data-act="mail-print">${icon('frame',27)}<span><b>保存信纸长图</b><small>附上岛屿的风景 · PNG</small></span>${icon('save',23)}</button>`:''}
      ${full?`<button type="button" data-act="mail-page">${icon('ship',27)}<span><b>导出可以玩的信</b><small>一份完整游戏 · 用浏览器打开 HTML</small></span>${icon('save',23)}</button>`:''}
      <button type="button" data-act="mail-data">${icon('letter',26)}<span><b>只导出这封信</b><small>适合已有游戏的朋友 · JSON</small></span>${icon('save',23)}</button>
    </div>
    <p class="mail-fine">只会保存到你的设备，不会代发。文件含明文，分享前请确认内容。对方可从「写信」的「读信件文件」导入 JSON。</p>
    <div class="mail-row">${act('edit','返回修改','pencil','subtle')}${act('test','试着收信','play','accent')}</div>
  </section>`
}
function welcome(d:Letter){
  const p=ports[d.port]
  return `<section class="mail-invitation active-pointer">
    <div class="air-title">${wings} <span>T I D E P O S T</span></div>
    <div class="invite-to">给 <strong dir="auto">${esc(d.to)}</strong></div><h2>有一封信在等你</h2>
    <p>${icon('anchor',19)}${p.name}　·　${climates[d.sky].name}</p>
    <div class="invite-sender"><span>寄信人</span><b dir="auto">${esc(d.from)}</b></div>
    <div class="mail-row">${act('sail','启航去取信','ship','accent')}${act('land','直接拆信','open','subtle')}</div>
  </section>`
}
function crossing(d:Letter,touch:boolean){
  return `<section class="mail-crossing">
    <div class="mail-destination">${icon(ports[d.port].id,39,1.4)}<div><small id="mail-status">自动领航</small>
      <strong>${ports[d.port].name} <span id="mail-range"></span></strong></div></div>
    <button id="mail-beacon" data-act="mail-nav" aria-label="向收信的岛自动领航">${icon('letter',24)}</button>
    ${touch?`<div class="touch-wheel active-pointer" data-stick="wheel"><span>${icon('ship',25)}</span><i></i></div>`:''}
    <div class="mail-console">
      <span>${touch?'拖动摇杆可自己掌舵':'WASD 可自己掌舵　·　空格鸣笛'}</span>
      <div>${act('horn','鸣笛','horn')}${act('nav','领航','compass')}${act('land','靠岸收信','open')}</div>
    </div>
  </section>`
}
function read(d:Letter,sample:boolean) {
  return `<div class="mail-sheet read-sheet active-pointer">
  <div class="mail-receipt">${wings}<span>${ports[d.port].name} · 第 ${numeral(d.port+1)} 号邮路</span>${act('print','存为长图','save','subtle')}</div>
  <article class="mail-body" tabindex="0" aria-label="来信全文">
    <h2 dir="auto">${esc(d.to)}：</h2>
    <p dir="auto">${esc(d.words)}</p>
    <footer>${postmark(ports[d.port])}<strong dir="auto">${esc(d.from)}</strong></footer>
  </article>
  <div class="mail-row">${sample?act('outbox','返回导出','undo','subtle'):act('reply','写回信','pencil','subtle')}${act('launch','折成纸船','ship','accent')}</div>
  </div>`
}
export function panel(mode:Mode,d:Letter,sample:boolean,touch:boolean) {
  if(mode==='draft')return draft(d)
  if(mode==='outbox')return outbox(d)
  if(mode==='welcome')return welcome(d)
  if(mode==='crossing')return crossing(d,touch)
  if(mode==='read')return read(d,sample)
  if(mode==='wax')return `<button type="button" class="wax-open" data-act="mail-open" aria-label="揭开火漆"><span>${icon('open',22)} 揭开火漆</span></button>`
  if(mode==='afloat')return `<div class="mail-afloat active-pointer">
      <h2>一路顺风，${esc(d.to)}</h2><div class="mail-row">${act('read','重读','book','glass')}
      ${sample?act('outbox','返回导出','undo','glass'):act('reply','回信','pencil','glass')}
      ${act('close','回邮局','home','accent')}</div></div>`
  return `<div class="mail-animation"><div><span id="fold-title"></span><i><b id="fold-progress"></b></i></div>${act('finish','跳过','next','glass')}</div>`
}
export function toolbar(muted:boolean,mode:Mode,preview:boolean) {
  return `<nav class="mail-toolbar">${tool('mail-back',preview?'返回导出':mode==='draft'?'收起信纸':'返回','back','light','Esc')}
    ${tool('mute',muted?'开启声音':'静音',muted?'muted':'audio','light','N')}</nav>`
}
export function confirmDrop(){
  return `<div class="mail-dimmer active-pointer"><section role="alertdialog" aria-label="离开写信桌">
    <h2>要放下这封信吗？</h2><p>草稿没有自动保存。离开后，此页上的文字会清空。</p>
    <div class="mail-row">${act('stay','继续写','pencil','accent')}${act('discard','放下草稿','close','subtle')}</div>
  </section></div>`
}
