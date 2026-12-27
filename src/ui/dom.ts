import {icon, wings} from './icons'
import {ports,type Harbor} from '../content/world'
import type {Save} from '../core/archive'
export const el=<T extends HTMLElement=HTMLElement>(id:string)=>document.getElementById(id) as T
export const qs=<T extends Element=HTMLElement>(root:ParentNode,sel:string)=>root.querySelector<T>(sel)!
export const esc=(s:string)=>s.replace(/[&<>"']/g,k=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[k]!))
export function button(action:string,label:string,id='',cls='paper-btn',key=''){
  return `<button type="button" data-act="${action}" class="${cls}">${id?icon(id,20):''}<span>${label}</span>${key?keycap(key):''}</button>`
}
export const keycap=(text:string)=>`<kbd>${text}</kbd>`
export const tool=(action:string,label:string,id:string,cls='',key='')=>`<button type="button" class="tool ${cls}" data-act="${action}" aria-label="${esc(label)}" data-tip="${esc(label)+(key?' · '+key:'')}">${icon(id)}</button>`
export const numeral=(i:number,n=2)=>String(i).padStart(n,'0')
export const delay=(n:number)=>new Promise<void>(r=>setTimeout(r,n))
export const cd=(b:boolean)=>b?' disabled':''
export const tag=(text:string)=>`<span class="small-overline">${text}</span>`
export const clear=(target:HTMLElement)=>{target.innerHTML='';target.hidden=true}
export const dateText=(v:number)=>{const d=new Date(v);return d.getFullYear()+'.'+numeral(d.getMonth()+1)+'.'+numeral(d.getDate())}
export function downloadBlob(blob:Blob,name:string) {
  if(window.tidepostStation?.save(blob,name))return
  const a=document.createElement('a'),url=URL.createObjectURL(blob)
  a.href=url;a.download=name;a.style.display='none'
  document.body.append(a)
  a.click();a.remove()
  setTimeout(()=>URL.revokeObjectURL(url),60000)
}
export function postmark(p:Harbor,inked=true,angle=-9) {
  const n=ports.indexOf(p)
  return `<span class="postmark ${inked?'inked':''}" style="--angle:${angle}deg;--stamp:${p.ink}" role="img" aria-label="${p.name}${inked?'邮戳':'尚未盖戳'}">
    <svg viewBox="-52 -52 104 104" fill="none" stroke="currentColor" aria-hidden="true">
      <circle r="48.8" stroke-width="2.2"/><circle r="44.6" stroke-width=".9"/>
      <path d="M-33 -18q33-43 66 0 M-32 21q32 39 64 0" stroke-width="1"/>
      <path d="M-42-1h13m-6-4v9 M42-1H29m6-4v9 M-41 8h11m60 0h11"/>
    </svg>
    <span class="postal-name">${inked?p.name:'未 盖 戳'}</span>
    ${icon(inked?p.id:'letter',32,1.45)}
    <span class="postal-no">T P · ${numeral(n+1)}</span>
  </span>`
}
export function ornament(){return `<span class="ornament"><i></i>${icon('star',13,2)}<i></i></span>`}
export function modalHeader(eng:string,text:string,close='close',iconId='') {
  return `<header class="sheet-head"><div class="hgroup">${iconId?icon(iconId,32,1.35):''}<div>${tag(eng)}<h2>${text}</h2></div></div>${tool(close,'关闭','close','dark','Esc')}</header>`
}
export const goBack=()=>tool('close','返回海上','close','light','Esc')
export function progressLabel(s:Save){
  return s.leg===7?'自由航行':`第 ${numeral(s.leg+1)} 站 · ${ports[s.leg].name}`
}
export const updateText=(el:Element|null,text:string)=>{if(el&&el.textContent!==text)el.textContent=text}
export function showLoading(v:number,label?:string) {
  el('loading').style.setProperty('--load',Math.round(v*100)+'%')
  if(label)el('load-label').textContent=label
}
export function crash(e:unknown){
  console.error(e)
  const text=e instanceof Error?e.message:String(e)
  const webgl=/webgl|context|canvas/i.test(text)
  el('reason').textContent=webgl?'当前浏览器未能启动三维海面。请用支持 WebGL 2 的新版 Chrome 或 Edge 打开，检查硬件加速后再试。':'邮局尚未装载完成。'+text.slice(0,250)
  el('no3d').classList.add('visible')
}
