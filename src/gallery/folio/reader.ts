import { encode, manifestBytes, type Manifest } from './format'
import { downloadPlan, type Entry } from './container'

// The standalone reader ships as literal, local-only markup. No build-time
// dependency, network resource, game script or dynamic code is needed.
// Keep these strings stable for v1 archives across developer/production builds.
const style=`
:root{color-scheme:light;--sea:#1a5054;--navy:#143b46;--red:#a9422c;--cream:#fff9e9;--line:#af987353;--serif:'Songti SC',STSong,SimSun,serif;--mono:'SFMono-Regular',Consolas,monospace;font:16px/1.45 'PingFang SC','Microsoft YaHei UI','Microsoft YaHei',system-ui,sans-serif;color:var(--navy)}
*{box-sizing:border-box}
body,h1,p,h2,figure{margin:0}
body{--space:clamp(16px,3.5vmin,40px);min-height:100vh;min-height:100svh;display:grid;place-items:center;padding:var(--space);background:radial-gradient(ellipse at 26% -8%,#396a6c,transparent 68%),repeating-linear-gradient(92deg,#fff1 0 .25px,transparent .45px 6px),#11383e}
button,a,select{font:inherit;border:1px solid #536c6759;background:#fffcf1;color:inherit;text-decoration:none;display:inline-flex;justify-content:center;align-items:center;gap:7px;padding:7px 14px;min-height:43px;border-radius:7px;cursor:pointer;white-space:nowrap;box-shadow:0 2px #513d201a;touch-action:manipulation}
button:disabled,a[aria-disabled=true]{opacity:.47;pointer-events:none}
button:hover:not(:disabled),a:hover,select:hover{border-color:var(--sea)}
:focus-visible{outline:3px solid #d17d23;outline-offset:3px}
[hidden]{display:none!important}
svg{display:block;flex:none}
main{--pad:clamp(21px,3vw,42px);position:relative;width:min(100%,1300px);min-width:0;height:calc(100vh - 2 * var(--space));height:calc(100svh - 2 * var(--space));min-height:470px;max-height:1100px;display:grid;grid-template-rows:auto 1fr auto auto;grid-template-columns:minmax(0,1fr);padding:0 var(--pad) var(--pad);background:linear-gradient(115deg,#fffcf4,#fbf3dd 90%);box-shadow:0 4px #c7b995,0 8px #8e8060,0 22px 62px #05151d9c;border-radius:10px}
main:before{content:'';position:absolute;inset:0 0 auto;height:9px;background:repeating-linear-gradient(-55deg,#b84b34 0 13px,transparent 13px 24px,#2d6264 24px 37px,transparent 37px 48px);border-radius:9px 9px 0 0}
header,.notes,footer,nav,.tools,.lightbox-head,.topic{display:flex;align-items:center;gap:12px;justify-content:space-between}
header{padding:clamp(20px,3.7vh,36px) 0 clamp(12px,2.5vh,25px)}
.topic{justify-content:start;min-width:0;gap:17px}
.mark{width:57px;height:57px;color:var(--red);transform:rotate(-9deg)}
h1{font:700 clamp(22px,2.3vw,32px)/1.4 var(--serif);letter-spacing:.07em;overflow-wrap:anywhere}
small{display:block;color:var(--red);font:12px/1.5 var(--mono);letter-spacing:.16em}
#count{font:17px var(--mono);color:var(--sea);white-space:nowrap}
#count strong{font-size:1.65em}
figure{position:relative;min-height:0;display:grid;place-items:center;overflow:hidden;background:radial-gradient(ellipse at top,#305f62,#11373d);box-shadow:inset 0 2px 7px #001a21a8;border-radius:4px}
#shot{display:block;position:absolute;inset:0;width:100%;height:100%;object-fit:contain;cursor:zoom-in;touch-action:pan-y pinch-zoom}
#help{color:#fffbea;padding:20px;line-height:1.85;max-width:26em;text-align:center}
.notes{padding:clamp(11px,2vh,25px) 0;color:var(--sea)}
#label{font:700 20px/1.45 var(--serif);letter-spacing:.05em;overflow-wrap:anywhere}
#note{font-size:15px;line-height:1.5;overflow-wrap:anywhere}
#date{font:14px var(--mono);white-space:nowrap;align-self:flex-end}
footer{padding-top:clamp(12px,2vh,24px);border-top:1px dashed #99774a75}
footer button,footer a,select{font-size:15px}
select{max-width:135px;padding-inline:8px}
#save{color:#fffcef;background:#1b5654}
#lightbox{position:fixed;inset:0;z-index:5;color:#fffbea;background:#061c22fa;display:grid;grid-template-rows:auto minmax(0,1fr);grid-template-columns:minmax(0,1fr)}
.lightbox-head{padding:12px 5%;font-size:14px}
#close{color:#164248}
#surface{overscroll-behavior:contain;overflow:auto;cursor:grab;touch-action:pan-x pan-y pinch-zoom;background:#061c22}
#surface:active{cursor:grabbing}
#detail{display:block;margin:auto;max-width:none;max-height:none;user-select:none}
#original{padding:clamp(17px,3vw,30px);width:min(480px,calc(100% - 30px));border:1px solid #fffcf1;color:var(--navy);background:var(--cream);box-shadow:0 4px #aea281,0 17px 62px #061e2a88;border-radius:11px}
#original::backdrop{background:#021d27bd}
#original .lightbox-head{padding:0 0 14px;gap:6px}
#original h2{font:700 22px/1.4 var(--serif)}
#original button{font-size:14px;min-height:36px}
#copy{display:block;width:100%;object-fit:contain;height:min(31vh,258px);background:#124046;border-radius:5px}
#original p{font-size:14px;margin:14px 0;color:#315252;line-height:1.76}
#original code{font-weight:700;color:#96402e}
#original #connect{width:100%;background:#1b5654;color:#fff9e9;padding-inline:5px}
#original #answer:not(:empty){color:#943622}
@media(max-width:860px){
 body{--space:14px}
 main{--pad:16px}
 header{padding:20px 0 12px}
 .mark{width:42px;height:42px}
 .topic{gap:10px}
 h1{font-size:1.24rem}
 nav,.tools{gap:6px}
 footer button,footer a,select{padding-inline:9px;font-size:14px;gap:4px}
 select{max-width:97px}
 #date{font-size:13px}
}
@media(max-width:680px){
 body{--space:9px;padding-bottom:14px}
 main{--pad:12px;min-height:490px}
 .mark{display:none}
 small{font-size:10px;letter-spacing:.1em}
 #count{font-size:13px}
 #count strong{font-size:1.28em}
 .notes{display:grid;gap:6px;padding-block:10px}
 #label{font-size:17px}
 #note,#date{font-size:13px}
 footer{flex-direction:column;gap:8px;padding-top:10px}
 nav,.tools{width:100%;gap:7px}
 nav button,nav select,.tools>*{flex:1;max-width:none;min-width:0;min-height:39px;padding-inline:4px}
 #save{flex:1.22}
}
@media(max-width:374px){
 footer button,footer a,select{font-size:13px}
 .tools svg{display:none}
}
@media(max-height:515px) and (min-width:500px){
 body{--space:6px;padding-bottom:11px}
 main{--pad:10px;min-height:287px}
 main:before{height:5px}
 header{padding:11px 0 6px}
 .mark,small,.tools svg{display:none}
 h1{font-size:17px}
 #count,#count strong{font-size:14px}
 .notes{display:flex;padding-block:5px}
 .notes>div{display:flex;align-items:center;gap:10px}
 #label{font-size:15px}
 #note,#date{font-size:12px}
 footer{padding-top:6px;flex-direction:row}
 nav,.tools{width:auto;gap:5px}
 nav button,nav select,.tools>*{flex:none;padding:4px 7px;font-size:13px;min-height:32px}
 nav select{max-width:77px}
}
@page{size:A4 landscape;margin:12mm}
@media print{
 html,body{display:block;height:auto;background:white;padding:0;margin:0;color:#163e41}
 main{display:block;padding:0;min-height:0;max-height:none;height:auto;width:100%;background:white;box-shadow:none}
 header{padding:0 0 4mm}
 main:before,#lightbox,#original,footer,#help{display:none!important}
 figure{display:block;box-shadow:none;background:white;height:137mm}
 #shot{position:static;height:137mm;display:block;width:100%;object-fit:contain}
 h1{font-size:15pt}
 .mark,small{display:none}
 .notes{display:flex;padding:3mm 0 0}
 #label{font-size:12pt}
 #note,#date,#count,#count strong{font-size:10pt}
}
`

const script=`
'use strict';
(function(){
 const $=id=>document.getElementById(id);
 const book=JSON.parse($('pages').textContent),all=book.pages;
 const text=(id,s)=>{$(id).textContent=s};
 const num=n=>String(n).padStart(2,'0');
 const date=n=>{const d=new Date(n);return d.getFullYear()+'.'+num(d.getMonth()+1)+'.'+num(d.getDate())};
 let index=0,drag=null,swipe=null;
 document.title=book.title+' · 旅行邮册';
 text('title',book.title);text('total',num(all.length));
 all.forEach((p,i)=>{
   const option=document.createElement('option');
   option.textContent=num(i+1)+' · '+p.label;
   option.value=String(i);
   $('pick').append(option);
 });
 function available(ok){
   $('help').hidden=ok;
   $('shot').hidden=!ok;
   $('zoom').disabled=$('print').disabled=!ok;
   $('save').disabled=!ok;
 }
 $('shot').onerror=()=>available(false);
 $('shot').onload=()=>available(true);
 function page(i){
   index=Math.max(0,Math.min(all.length-1,i));
   const p=all[index],n=num(index+1);
   const url='prints/'+n+'.png';
   text('current',n);
   text('label',p.label);
   text('date',date(p.date)+'  ·  '+p.clock);
   text('note',p.note);
   $('note').hidden=!p.note;
   $('pick').value=String(index);
   $('prev').disabled=index===0;
   $('next').disabled=index===all.length-1;
   $('shot').alt=p.label+(p.note?'，'+p.note:'');
   $('help').hidden=true;
   $('shot').hidden=false;
   $('shot').src=url;
 }
 function zoom(){
   if($('zoom').disabled||!$('shot').naturalWidth)return;
   $('lightbox').hidden=false;
   $('book').inert=true;
   $('detail').src=$('shot').src;
   $('detail').alt=$('shot').alt;
   const area=$('surface'),photo=all[index];
   const scale=Math.max(1,1.6*Math.min(area.clientWidth/photo.width,area.clientHeight/photo.height));
   const w=Math.round(photo.width*scale),h=Math.round(photo.height*scale);
   $('detail').width=w;$('detail').height=h;
   area.scrollLeft=(w-area.clientWidth)/2;area.scrollTop=(h-area.clientHeight)/2;
   $('close').focus();
 }
 function close(){
   $('lightbox').hidden=true;
   $('book').inert=false;
   $('detail').removeAttribute('src');
   drag=null;
   $('zoom').focus();
 }
 $('close').onclick=close;
 $('zoom').onclick=zoom;
 $('print').onclick=()=>window.print();
 const plan=JSON.parse($('layout').textContent);
 const table=Uint32Array.from({length:256},(_,i)=>{
   let c=i;for(let k=0;k<8;k++)c=(c>>>1)^((c&1)?0xedb88320:0);
   return c>>>0;
 });
 let sources=null,sequence=0;
 const get=async(b,start,n)=>new Uint8Array(await b.slice(start,start+n).arrayBuffer());
 const same=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i]);
 const value=(data,i)=>new DataView(data.buffer).getUint32(i,true);
 function check(ok){if(!ok)throw Error('unexpected book')}
 async function attach(file,token){
   check(file.size>plan.directory&&file.size<=plan.maximum);
   const text=new TextEncoder().encode(JSON.stringify(book));
   let at=plan.list.length+text.length;
   check(same(await get(file,0,plan.list.length),plan.list));
   check(same(await get(file,plan.list.length,text.length),text));
   const h=await get(file,at,plan.html.length);
   check(h.length===plan.html.length&&h.every((v,i)=>(i>=14&&i<26)||v===plan.html[i]));
   const length=value(h,18);
   check(length===value(h,22)&&length>0&&length<=plan.htmlLimit);
   at+=h.length+length;
   const files=[];
   for(let i=0;i<all.length;i++){
     if(token!==sequence)throw Error('cancelled');
     const expected=plan.pages[i],bytes=all[i].bytes;
     check(same(await get(file,at,expected.length),expected));
     at+=expected.length;
     check(at+bytes<=file.size);
     files.push(file.slice(at,at+bytes,'application/octet-stream'));
     at+=bytes;
   }
   check(at+plan.directory===file.size);
   return files;
 }
 function ask(){
   $('copy').src=$('shot').src;
   text('where','prints/'+num(index+1)+'.png');
   text('answer','');
   if(!$('original').open)$('original').showModal();
 }
 async function save(file){
   const i=index,token=++sequence;
   $('connect').disabled=$('save').disabled=true;
   try{
     if(file){
       text('answer','正在核对这本邮册…');
       const result=await attach(file,token);
       if(token!==sequence)return;
       sources=result;
     }
     const item=sources[i];
     let c=0xffffffff;
     for(let offset=0;offset<item.size;offset+=262144){
       const data=await get(item,offset,262144);
       if(token!==sequence)return;
       if(!offset)check(same(data.subarray(0,8),[137,80,78,71,13,10,26,10]));
       for(let j=0;j<data.length;j++)c=table[(c^data[j])&255]^(c>>>8);
     }
     check(((c^0xffffffff)>>>0)===value(new Uint8Array(plan.pages[i]),14));
     const ref=URL.createObjectURL(item),link=document.createElement('a');
     link.download='TIDEPOST_'+num(i+1)+'.png';link.href=ref;
     document.body.append(link);link.click();link.remove();
     setTimeout(()=>URL.revokeObjectURL(ref),30000);
     if($('original').open)$('original').close();
   }catch{
     if(token!==sequence)return;
     sources=null;ask();
     text('answer','这份 ZIP 和当前邮册不符或已损坏。请选回原来的文件。');
   }finally{
     if(token===sequence)$('connect').disabled=$('save').disabled=false;
   }
 }
 $('save').onclick=()=>sources?save():ask();
 $('leave').onclick=()=>$('original').close();
 $('original').onclose=()=>{
   sequence++;$('connect').disabled=$('save').disabled=false;
   $('copy').removeAttribute('src');
 };
 $('connect').onclick=()=>$('archive').click();
 $('archive').onchange=()=>{
   const file=$('archive').files[0];$('archive').value='';
   if(file&&$('original').open)save(file);
 };
 $('pick').onchange=()=>page(Number($('pick').value));
 $('prev').onclick=()=>page(index-1);
 $('next').onclick=()=>page(index+1);
 $('surface').onpointerdown=e=>{
   if(e.pointerType!=='mouse'||e.button!==0)return;
   const a=$('surface');
   a.setPointerCapture(e.pointerId);
   drag={x:e.clientX+a.scrollLeft,y:e.clientY+a.scrollTop,id:e.pointerId};
 };
 $('surface').onpointermove=e=>{
   if(!drag||e.pointerId!==drag.id)return;
   $('surface').scrollLeft=drag.x-e.clientX;
   $('surface').scrollTop=drag.y-e.clientY;
 };
 $('surface').onpointerup=$('surface').onpointercancel=()=>{drag=null};
 $('shot').onpointerdown=e=>{
   if(!e.isPrimary||e.button!==0){swipe=null;return}
   swipe={x:e.clientX,y:e.clientY,id:e.pointerId};
   $('shot').setPointerCapture(e.pointerId);
 };
 $('shot').onpointercancel=()=>{swipe=null};
 $('shot').onpointerup=e=>{
   if(!swipe||swipe.id!==e.pointerId)return;
   const dx=e.clientX-swipe.x,dy=e.clientY-swipe.y;swipe=null;
   if(Math.abs(dx)>44&&Math.abs(dx)>Math.abs(dy)*1.4)page(index+(dx<0?1:-1));
   else if(Math.hypot(dx,dy)<9)zoom();
 };
 document.addEventListener('keydown',e=>{
   if(e.altKey||e.metaKey||e.ctrlKey||$('original').open)return;
   if(!$('lightbox').hidden){
     if(e.key==='Escape'){e.preventDefault();close()}
     return;
   }
   if(e.target===$('pick'))return;
   if(e.key==='ArrowLeft')page(index-1);
   else if(e.key==='ArrowRight')page(index+1);
   else if(e.key==='Home')page(0);
   else if(e.key==='End')page(all.length-1);
   else return;
   e.preventDefault();
 });
 page(0);
})();
`

const path={
  prev:'M15 5L8 12l7 7',next:'M9 5l7 7-7 7',zoom:'M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0M15 15l6 6M6 10h8m-4-4v8',
  save:'M12 2v13m-5-5 5 5 5-5 M4 15v6h16v-6',print:'M6 9V3h12v6M6 17H3V9h18v8h-3M6 14h12v7H6z'
}
const glyph=(name:keyof typeof path)=>`<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="${path[name]}"/></svg>`
const stamp=`<svg class="mark" viewBox="-33 -33 66 66" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true">
  <circle r="31"/><circle r="27.8" stroke-dasharray="1.5 3.2"/><circle r="23"/>
  <path d="M-16 4L0 0 16 4 10 11H-10Z M0 0V-16L14-2H1 M-15 0L-3-12V-2Z M-13 15Q-9 12-4 15T5 15T13 15"/>
  </svg>`
export function readerBytes(book:Manifest,images:readonly Entry[]){
  // Only JSON text is dynamic, and it cannot contain a literal '<' token.
  // No caption, date, path or title is interpolated in markup or code.
  const data=JSON.stringify(book).replace(/[<>&\u2028\u2029]/g,c=>'\\u'+c.charCodeAt(0).toString(16).padStart(4,'0'))
  const plan=JSON.stringify(downloadPlan(manifestBytes(book),images))
  return encode(`<!doctype html><html lang="zh-CN"><head><meta charset="UTF-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src 'self' file:; script-src 'unsafe-inline'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>旅行邮册 · 潮汐邮局</title><style>${style}</style></head>
<body><main id="book">
<header><div class="topic">${stamp}<div><small>TIDEPOST · 旅行邮册</small><h1 id="title"></h1></div></div>
<div id="count"><strong id="current"></strong> / <span id="total"></span></div></header>
<figure><img id="shot" draggable="false" alt=""><p id="help" hidden>请先把 ZIP 完整解压，保留旁边的 prints 文件夹，再打开 index.html。</p></figure>
<div class="notes" aria-live="polite" aria-atomic="true"><div><h2 id="label"></h2><p id="note"></p></div><span id="date"></span></div>
<footer><nav aria-label="翻页"><button id="prev">${glyph('prev')}上一页</button>
<select id="pick" aria-label="选择页码"></select><button id="next">下一页${glyph('next')}</button></nav>
<div class="tools"><button id="zoom">${glyph('zoom')}放大</button>
<button id="print">${glyph('print')}打印本页</button><button id="save">${glyph('save')}存原图</button></div></footer>
<noscript>请启用浏览器脚本翻阅邮册，或直接打开旁边的 prints 文件夹。</noscript>
</main>
<div id="lightbox" role="dialog" aria-label="查看原图" aria-modal="true" hidden>
<div class="lightbox-head">拖动查看原图<button id="close">完成</button></div>
<div id="surface" tabindex="0" aria-label="原图，可用方向键滚动"><img id="detail" alt="" draggable="false"></div></div>
<dialog id="original" aria-labelledby="save-title">
<div class="lightbox-head"><h2 id="save-title">明信片原图</h2><button id="leave">返回</button></div>
<img id="copy" alt="此页明信片原图">
<p>原图就在解压目录的 <code id="where"></code>。也可以右键上图另存，或在手机上长按保存。</p>
<p>要逐页下载，请选取原 ZIP。仅在本机读取，本次翻阅期间选一次即可。</p>
<button id="connect">选取原 ZIP 并保存本页</button><input type="file" accept=".zip,application/zip" hidden id="archive">
<p id="answer" role="status"></p></dialog>
<script type="application/json" id="pages">${data}</script><script type="application/json" id="layout">${plan}</script><script>${script}</script>
</body></html>`)
}
