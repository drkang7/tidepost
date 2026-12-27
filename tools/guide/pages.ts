import '../../src/style/base.css'
import '../../src/style/puzzles.css'
import './sheets.css'
import {ports} from '../../src/content/world'
import {reefs} from '../../src/content/shoals'
import {manualGroups} from '../../src/ui/panels'
import {el,esc,numeral,button} from '../../src/ui/dom'
import {icon,wings} from '../../src/ui/icons'
import {Mechanism,puzzleNotes} from '../../src/puzzles/logic'
import {drawPanel,panel} from '../../src/puzzles/panel'
import {tactile} from '../../src/puzzles/gesture'

const plates:Record<string,string>=JSON.parse(el('plates').textContent!)
const pages=[
  ['start','启航','ship'],['helm','驾驶','helm'],['map','七岛与机关','map'],
  ['craft','写信','letter'],['prints','摄影','camera'],['racing','快邮','flag'],
  ['room','收藏','stamp'],['files','存档与设备','settings']
]
const heading=(a:string,b:string,c:string)=>`<header class="chapter-heading"><small>${a}</small><h2>${b}</h2><p>${c}</p></header>`
const photo=(id:string,title:string)=>`<figure class="plate"><button data-zoom="${id}" type="button" aria-label="查看大图，${title}"><img src="${plates[id]}" alt="${title}" loading="lazy">${icon('full',19)}</button><figcaption>${title}</figcaption></figure>`
const key=(k:string)=>`<kbd>${k}</kbd>`
const nav=(dest:string,title:string)=>`<a class="guide-next" href="#${dest}">${title} ${icon('arrow',18)}</a>`
const play=`<a class="guide-play" href="./潮汐邮局.html">${icon('ship',20)}<span>打开游戏</span>${icon('arrow',18)}</a>`
const chapter=(i:number,body:string)=>`<article id="${pages[i][0]}" data-chapter="${i}" tabindex="-1">${body}</article>`
const section=(title:string,body:string)=>`<section class="instruction"><h3>${title}</h3><p>${body}</p></section>`
const pair=(id:string,title:string,body:string,flip=false)=>`<div class="guide-pair ${flip?'reverse':''}">${photo(id,title)}<div>${body}</div></div>`
const route=`<div class="chapter-menu"><div class="chapter-track">${pages.map(([id,label,mark])=>`<a href="#${id}" data-route="${id}">${icon(mark,19)}${label}</a>`).join('')}</div></div>`
const tasks=[
  ['解开缆绳','在标题画面选「开始航程」，听完外婆的嘱咐，点「解缆出发」。第一封信的收件人在风车屿。'],
  ['对准航灯',`点「自动领航」或按 ${key('R')} 让鹭鸶号自己走。也可以推摇杆或按 ${key('W')}，跟着方向标驶向栈桥边的光圈。`],
  ['盖第一枚邮戳',`点「靠泊」或按 ${key('E')}。解开磨坊机关，点亮航灯，在信封上盖戳。收好回信再出发。`]
]
const first=chapter(0,`<div class="first-grid"><div class="first-run">
   ${heading('01   /   FIRST CROSSING','第一班船','从灯塔港出发，循着七封信回到家。')}
   <ol class="lesson-list">${tasks.map(([title,body],i)=>`<li><span>${numeral(i+1)}</span>${section(title,body)}</li>`).join('')}</ol>
  </div><div class="first-photos">${photo('guide','鹭鸶号  ·  第一段邮路')}
   <div class="cat-slip">${icon('cat',35)}<p>点猫咪或按 ${key('T')} 摸摸三花猫「邮票」。把船停稳，再摸一次。</p></div>
   ${nav('map','去灯室练习')}</div></div>`)
const controls=chapter(1,`${heading('02   /   AT THE HELM','掌舵','想自己开船，推一下油门或转向，就能从自动领航手里接过舵。')}
  <div class="helm-grid">
    <aside>${photo('bridge','按 4 进入驾驶室，按 1 回到跟船视角')}
    ${section('传来回声的方向','打开引导再鸣笛。135 米内可直达、还没捡过的漂流物，会向你发回一道蓝光。岛和礁石会挡住回声。')}
    ${section('搁浅时','先停船，转向空旷的海面再出发。也可以在暂停菜单中选择拖回安全港。')}</aside>
    <div><div id="device">${['键盘鼠标','触屏','标准手柄'].map((s,i)=>`<button data-device="${i}" aria-pressed="${i===0}">${s}</button>`).join('')}</div><div id="pilot-guide"></div></div>
  </div>`)
function device(which:number){
  const column=[1,3,4][which]
  for(const b of document.querySelectorAll<HTMLButtonElement>('[data-device]'))b.setAttribute('aria-pressed',String(Number(b.dataset.device)===which))
  el('pilot-guide').innerHTML=manualGroups.filter(line=>line[column]).map(line=>`<div class="binding"><b>${which?line[column]:line[column].split(' ').map(key).join(' ')}</b><p>${line[2]}</p></div>`).join('')+
    (which===2?'<p class="quiet">先轻按一下手柄，再松开。照片编辑和文字输入可配合触屏或鼠标。</p>':'')
}
const mapPoint=(p:{x:number;z:number})=>[222+.404*p.x,207+.397*p.z]
const mapPorts=ports.map(mapPoint)
function chart(){
  const line=[mapPorts[6],...mapPorts].map(([x,y])=>x.toFixed(2)+','+y.toFixed(2)).join(' ')
  return `<div class="field-map">
   <svg viewBox="0 0 444 344" aria-hidden="true" fill="none">
     <defs><pattern id="soundings" width="28" height="28" patternUnits="userSpaceOnUse"><path d="M0 0H28V28" stroke="#07545b" opacity=".166"/></pattern></defs>
     <rect width="444" height="344" fill="url(#soundings)"/>
     <g opacity=".44" stroke="#609a9c">${Array.from({length:18},(_,i)=>`<path d="M${(i*37+53)%390+15} ${(i*i*13.44+41)%304+17}q4-4 8 0t8 0t8 0"/>`).join('')}</g>
     <g transform="translate(222 170)" stroke="#826125" opacity=".41"><circle r="44"/><circle r="50" stroke-dasharray="1 3"/>${Array.from({length:8},(_,i)=>`<path transform="rotate(${i*45})" d="M0 -${i%2?30:43} 5 0H-5Z" fill="#e7d69b"/>`).join('')}</g>
     <polyline points="${line}" stroke="#bf553c" stroke-width="2.5" stroke-dasharray="5 6" stroke-linecap="round"/>
     ${reefs.map(p=>{const [x,y]=mapPoint(p);return `<path d="M${x-4} ${y}l5-4 6 5 -3 3h-8z" fill="#739694" stroke="#306b68"/>`}).join('')}
     <g transform="translate(41 36)" fill="#20434a" font-family="TideRoman" font-size="15"><text text-anchor="middle">N</text><path d="M0 8l5 20 -5-6-5 6Z" fill="#be4a33"/></g>
    </svg>${ports.map((p,i)=>{
      const [x,y]=mapPorts[i]
      return `<button type="button" data-port="${i}" aria-pressed="false" style="left:${x/4.44}%;top:${y/3.44}%;--local:${p.ink}"><i>${icon(p.id,23)}</i><span>${p.name}</span></button>`
    }).join('')}
  </div>`
}
const atlas=chapter(2,`${heading('03   /   THE ARCHIPELAGO','七座灯室','选一座岛，亲手试一试机关。手册中的练习不会读取或改写游戏存档。')}
  <div class="atlas-grid">${chart()}<div id="field-port" aria-live="polite"></div></div>
  <div class="instrument-help">${icon('stars',22)}<span>按「提示」看下一步。卡住时可以撤销，也可以请邮票演示完整解法。</span></div>`)
function showPort(index:number){
  const p=ports[index],n=puzzleNotes[p.id]
  for(const b of document.querySelectorAll('[data-port]'))b.setAttribute('aria-pressed',String(b.getAttribute('data-port')===String(index)))
  el('field-port').innerHTML=`${photo(p.id,p.site+'  /  '+p.en)}<div class="harbor-name"><h3>${numeral(index+1)} · ${p.name}</h3>${button('practice','试试机关','play','red-btn')}</div>
    <p><strong>${n.name}</strong>　${n.instruction}</p>`
}
const stationery=chapter(3,`${heading('04   /   SEA MAIL','寄一封可以玩的信','选好岛屿、时间和船色，对方打开文件后就能驾船去取信。')}
  ${pair('write','在写信桌盖下属于你的邮戳',
     section('先写信，再封口','从标题页点「写信」，或在外婆的邮局按 W。只写正文也可以。折好后用「试着收信」预览。退回桌面，还能改动信里的字。')+
     section('对方没有游戏','选「导出可以玩的信」，把完整的 HTML 文件交给对方。对方把它保存在电脑上，用浏览器打开。文件只收录这一封信和游戏，不带你的存档。')+
     section('对方已经有游戏','选「只导出这封信」，得到小巧的 .letter.json。对方从「写信」进入「读信件文件」，选这份文件就行。'))}
  ${pair('desk','收信人可以揭开火漆、回信或折一只纸船',
    section('先给自己试寄一次','在写信桌封好信，点「试着收信」，可以亲自开船去取，也能直接揭开火漆。')+
    section('写给未来的自己','外婆桌上的明信片是时光信。选定日期，把它投入邮筒。留在本机的时光信另有独立位置，只随航程备份一起带走。')+
    section('没有三维加速时','如果设备无法启动 WebGL 2，网页会打开纸上通信处。仍然可以拆信、回信、读取信件文件或导出已有航程。换台设备启航前，请先带走备份。')+
    section('寄出之前','游戏不会替你发送。信件和备份均为明文。只打开可信来源的网页文件，分享前请检查内容。'),true)}`)
const prints=chapter(4,`${heading('05   /   CONTACT SHEET','拍照与装订','一卷胶片可以装下很多种天色。')}
  ${pair('photo','鹭鸶号船尾的一位常客',
    section('找个角度',`航行中按 ${key('P')}。拖动镜头，滚轮或双指拉近。可以暂停时间、打开构图线，挑选画幅、相纸和滤镜。按回车拍下。`)+
    section('留下原图','拍摄后可以下载 PNG 或回到相机继续拍。可用的相册保存在本机，浏览器阻止存储时请当场另存。')+
    section('装订成册','从航程档案打开「海上相册」，点「装订与导入」。选择照片、排好顺序、写下册名，导出 ZIP。每卷最多 24 张，原图合计不超过 96 MiB。'))}
  ${pair('glow','星夜航路  ·  汽笛点亮水面',
    section('翻阅与打印','完整解压邮册，再用浏览器打开里面的 index.html。阅读器可以翻页、放大和打印，照片原文件也在册内。')+
    section('换设备','保留原封的 ZIP。在另一台设备打开相册，导入邮册，核对预览再加入。相册与航程分别保存。')+
    section('会动的明信片',`取好景按 ${key('V')} 或点胶片，选 6、8 或 10 秒。倒数两秒后开拍。预览满意后下载无声 WebM。短片不会进相册，也不计入摄影成就。设备不支持录像时，仍可以拍照。`)+
    section('海上奇遇','沿海图标出的七处奇遇靠近，打开相机，试试把飞鳐或发光的水母收入取景框。'),true)}`)
const race=chapter(5,`${heading('06   /   EXPRESS','快邮挑战','跟自己的最好成绩赛跑，或让另一位船长留下影子船。')}
  ${pair('race','极光下的夜邮航线',
    section('从第一面旗子开始','在标题画面点「快邮挑战」。按顺序穿过浮标门，留心需要鸣笛的信号。最后一段控制好速度，进港停稳。')+
    section('和影子船比赛','进入「约一场」，选取 .tpr 约赛文件。离线包的「快邮约赛」文件夹里已有四条实录，可以从第一班开始。')+
    section('带走自己的比赛','成绩页可保存赛卡和约赛文件。对方的船不会占用你的最佳纪录。只有存下了操纵过程的成绩才能导出可重演的约赛文件。'))}
  ${pair('review','同一时间轴上看两艘船的航迹',
    section('找出一段值得重跑的弯道','在约赛和赛卡页面看航迹复盘。拖动时间轴，比一比两艘船从哪一面旗门开始拉开距离。分段只算这一段，累计差则从出发算起。')+
    section('换台电脑继续跑','航程备份保留快邮成绩。要和影子船再比一次，请把 .tpr 另存一份。'),true)}`)
const room=chapter(6,`${heading('07   /   AFTER HOURS','留在港口的东西','每投递一封信，桌上就多一段航程的痕迹。')}
  ${pair('office','外婆的邮局',
    section('翻一翻，碰一碰','试试桌上的相机、册子和收音机。分拣架上亮着的格子可以读旧信。拨一拨时钟，拉下灯绳，看看窗外。')+
    section('给小船换漆','集齐 3、7、12 件漂流物，分别解锁一款新涂装。到邮差手记的「邮船」里选颜色。')+
    section('回应六座小礁','看一眼海图，在没有码头的小礁旁鸣笛。它们的回音会留在邮差手记里。'))}
  ${pair('globe','瓶中群岛  ·  每枚邮戳对应一只玻璃球',
    section('轻摇瓶中群岛','有了第一枚邮戳，就能从手记的信件页进去。拖动旋转，滚轮或双指缩放。轻摇看看，试试在夜里再摇一次。')+
    section('收藏照片',`用 ${key('Q')} 和 ${key('E')} 换岛，方向键转动，空格轻摇，${key('T')} 换天色，${key('P')} 下载纪念照。`)+
    section('信送完之后','自由航行可以随心调整天气、时间和奇遇。还能回到旧码头，再解一次当年的机关。'),true)}`)
const support=chapter(7,`${heading('08   /   LOCAL ARCHIVE','存档与设备','离开这台设备前，先把想保留的东西带走。')}
  <div class="support-grid">
    ${section('浏览器单文件','用支持 WebGL 2 的 Chrome 或 Edge 打开「潮汐邮局.html」。离线即可运行。移动文件、更换浏览器或清理数据，都有可能让原存档不再可见。')}
    ${section('Windows 桌面版','解压完整个离线包。双击 Windows 文件夹里的 EXE，保留配置文件和运行库目录。它需要 64 位 Windows、.NET Framework 4.8 和 Edge WebView2，程序未签名。')}
    ${section('航程和纪念品','从标题页的邮戳图标打开「航程档案」，选「导出本机备份」。在另一份游戏里点「导入备份文件」。导入前先给当前进度留一份副本。')}
    ${section('照片和操纵记录','相册原图与约赛操纵文件需要分别导出。写信桌的草稿只在当前页面里，请先封好信并保存文件。')}
    ${section('如果画面卡顿','在设置中启用自动画质，或试试低画质。关闭其他占用显卡的页面再重新打开游戏。手册里的练习无需三维图形。')}
    ${section('如果没有声音','先点一下页面。检查右上角声音按钮和游戏设置里的音乐、音效音量。切换到其他窗口时，游戏可能暂停声音。')}
  </div><details><summary>第三方许可</summary><pre id="license-list"></pre></details>`)

el('guide').innerHTML=`<div class="guide-shell">
 <header class="mast"><a href="#start" class="guide-brand">${wings}<span>潮汐邮局</span><small>T I D E P O S T</small></a><div><button id="paper-print">${icon('book',18)}打印本章</button>${play}</div></header>
 <div class="guide-hero" style="background-image:url('${plates.cover}')">
    <div><small>O F F I C I A L　　F I E L D　　G U I D E</small><h1>船长手册</h1><p>鹭鸶号　·　七岛邮路</p></div>
    <span>灯塔港发行　　VOL. 01</span>
 </div>
 ${route}
 <div class="chapters">${first+controls+atlas+stationery+prints+race+room+support}</div>
 <footer class="end-sheet"><div>${wings} <span>潮汐邮局 · 寄往十二年后</span></div><span id="leaf"></span><a id="page-next" href="#helm"></a></footer>
 </div>`
el('license-list').textContent=el('license').textContent

let port=0
const modal=el<HTMLDialogElement>('practice'),lightbox=el<HTMLDialogElement>('detail')
let puzzle:Mechanism|undefined
let helpJob=0
function navigate(reveal=true){
  const key=location.hash.slice(1)
  const index=Math.max(0,pages.findIndex(([id])=>id===key))
  for(const n of document.querySelectorAll<HTMLElement>('article[data-chapter]'))n.hidden=Number(n.dataset.chapter)!==index
  for(const n of document.querySelectorAll<HTMLElement>('[data-route]')){
    if(n.dataset.route===pages[index][0])n.setAttribute('aria-current','page')
    else n.removeAttribute('aria-current')
  }
  const tab=document.querySelector<HTMLElement>('[data-route][aria-current]')!
  const list=tab.parentElement!
  list.scrollLeft=tab.offsetLeft-list.offsetLeft-list.clientWidth*.5+tab.clientWidth*.5
  document.body.classList.toggle('front',index===0)
  el('leaf').textContent=numeral(index+1)+'  /  08'
  const next=pages[(index+1)%pages.length]
  const anchor=el<HTMLAnchorElement>('page-next')
  anchor.href='#'+next[0];anchor.innerHTML=next[1]+icon('arrow',18)
  if(reveal)window.scrollTo(0,0)
}
function practice(){
  helpJob++
  const p=puzzle=new Mechanism(ports[port].id)
  modal.innerHTML=panel(p).replace('请邮票帮忙','看演示')
  modal.showModal()
  drawPanel(p)
  tactile(el('instrument'),p,move)
}
function move(action:string){
  if(action==='quitPuzzle'){modal.close();return}
  const m=puzzle
  if(!m)return
  const id=++helpJob
  if(action==='reset')m.reset()
  else if(action==='undo')m.undo()
  else if(action==='hint'){const h=m.hint();drawPanel(m,h.message,h.move);return}
  else if(action==='assist'){
    if(m.done)m.reset()
    const step=()=>{
      if(!modal.open||puzzle!==m||id!==helpJob||m.done)return
      const h=m.hint()
      m.assistOne()
      drawPanel(m,'跟着邮票试一次。',-1,h.move)
      setTimeout(step,460)
    }
    step();return
  }else if(action.startsWith('part-')){
    const n=Number(action.slice(5)),result=m.move(n)
    drawPanel(m,result.message,-1,n)
    return
  }else return
  drawPanel(m)
}
modal.addEventListener('close',()=>{helpJob++;puzzle=undefined;modal.replaceChildren()})
lightbox.addEventListener('click',()=>lightbox.close())
modal.addEventListener('click',e=>{
  const target=(e.target as Element).closest<HTMLElement>('[data-act]')
  if(target?.dataset.act)move(target.dataset.act)
})
document.addEventListener('click',e=>{
  const t=(e.target as Element).closest<HTMLElement>('[data-zoom],[data-port],[data-device],[data-act="practice"]')
  if(!t)return
  if(t.dataset.port){port=Number(t.dataset.port);showPort(port)}
  if(t.dataset.device)device(Number(t.dataset.device))
  if(t.dataset.act==='practice')practice()
  if(t.dataset.zoom){
    const alt=t.querySelector('img')?.alt??'原画'
    lightbox.innerHTML=`<button aria-label="关闭大图">${icon('close')}</button><img alt="${esc(alt)}" src="${plates[t.dataset.zoom]}">`
    lightbox.showModal()
  }
})
el('paper-print').addEventListener('click',()=>window.print())
document.addEventListener('keydown',e=>{
  if(e.ctrlKey||e.altKey||e.metaKey||e.isComposing||!modal.open||!puzzle)return
  const digit=/^(?:Digit|Numpad)([1-9])$/.exec(e.code)
  if(digit)move('part-'+(Number(digit[1])-1))
  else if(e.code==='KeyI')move('hint')
  else if(e.code==='KeyZ')move('undo')
})
window.addEventListener('hashchange',()=>navigate())
if(matchMedia('(prefers-reduced-motion: reduce)').matches)document.documentElement.classList.add('no-motion')
device(matchMedia('(pointer: coarse)').matches?1:0);showPort(0);navigate()
