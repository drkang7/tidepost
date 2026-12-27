import {defaultSettings,completed, tier,type Archive,type Settings,type Save,type Capsule} from '../core/archive'
import {regattaArchiveIssue} from '../regatta/archive'
import type {Voyage} from '../core/voyage'
import {meters,clockText} from '../core/math'
import {ports,home,liveries,relics} from '../content/world'
import {reefs,wonders} from '../content/shoals'
import {icon,wings} from './icons'
import {tool,button,tag,modalHeader,dateText,postmark,numeral,esc,progressLabel,keycap} from './dom'
import story from '../content/story.json'
const option=(a:string,t:string,active:boolean)=>`<button type="button" data-act="${a}" aria-pressed="${active}" class="choice${active?' chosen':''}">${t}</button>`
const row=(name:string,second:string,control:string)=>`<div class="pref-row"><label>${name}${second?`<small>${second}</small>`:''}</label><div class="segments">${control}</div></div>`
const sw=(k:string,on:boolean)=>`<button type="button" data-act="set-${k}" role="switch" class="switch" aria-label="${({motion:'镜头动效',contrast:'高对比度',guidance:'航行提示',muted:'静音'} as Record<string,string>)[k]}" aria-checked="${on}"><i></i></button>`
const range=(k:string,value:number,label:string,min=0,max=1,step=.01)=>`<span class="slider"><input type="range" aria-label="${label}" min="${min}" max="${max}" step="${step}" value="${value}" data-range="${k}"/><output id="range-${k}">${Math.round(value*100)}%</output></span>`
const cap=(s:string)=>s.split(' ').map(k=>keycap(k)).join('')
function sheet(title:string,eng:string,html:string,iconId:string,cls='',back='close'){
  return `<section class="sheet ${cls}" role="dialog" aria-label="${title}">${modalHeader(eng,title,back,iconId)}<div class="sheet-scroll">${html}</div></section>`
}

export function saveNotice(a:Archive,switching=false){
  if(a.routeIssue==='conflict')return switching?'其他窗口已更新航程。请先导出这份进度，刷新后再切换。':'其他窗口已更新航程。这份进度只在当前窗口，请导出备份。'
  if(a.routeIssue==='version')return '本机存档来自其他版本，已保留原档。请用对应版本打开。'
  return switching?'无法保留原来的航程，已取消切换。请先导出备份。':'进度只在当前窗口，请在离开前导出航程备份。'
}
export function pause(v:Voyage,a:Archive){
  return `<section class="pause-card paper-grain" role="dialog" aria-label="暂停航行">
    <div class="anagram">${wings}<span>TIDEPOST</span></div>
    <h2>航程暂停</h2>
    <p>${progressLabel(v.data)} · ${meters(v.data.distance)}</p>
    <div class="pause-list">
      ${button('close','继续','play','solid-btn','Esc')}
      ${v.phase==='sail'?button('map','海图','map','row-btn','M'):''}
      ${button('journal','邮差手记','book','row-btn','J')}
      ${v.isOpen&&v.phase==='sail'?button('almanac','天色与灯会','sun','row-btn'):''}
      ${v.phase==='sail'||v.phase==='ending'?button('office','外婆的邮局','home','row-btn'):''}
      ${v.phase==='sail'?button('regatta','快邮挑战','flag','row-btn'):''}
      ${button('radio','海岸电台','audio','row-btn')}
      ${button('manual','航海手册','help','row-btn','H')}
      ${button('prefs','声音与设置','settings','row-btn')}
      ${button('collection','航程档案','stamp','row-btn')}
      ${v.phase==='sail'?button('recall','拖回安全港','anchor','row-btn'):''}
      ${button('title',!a.routeIssue?'保存并回标题':'回到标题','home','row-btn')}
    </div><div class="save-flag">${icon(!a.routeIssue?'check':'info',16)}${!a.routeIssue?'航程已保存在本机':a.routeIssue==='conflict'?'已保留其他窗口的航程，请导出本次进度':a.routeIssue==='version'?'已保护其他版本的存档':'临时航程，请导出备份'}</div>
  </section>`
}
export function preferences(s:Settings,actual:string,adapter='',w=0,h=0,fps=0){
  return sheet('声音与设置','OPTIONS',`<div class="pref-list">
    <h3>${icon('audio',20)} 声音</h3>
    ${row('静音','快捷键 N',sw('muted',s.muted))}
    ${row('总音量','',range('volume',s.volume,'总音量'))}
    ${row('配乐','',range('music',s.music,'配乐音量'))}
    ${row('海浪与音效','',range('effects',s.effects,'海浪与音效'))}
    <h3>${icon('frame',20)} 画面</h3>
    ${row('渲染品质',s.autoQuality?'当前为'+({low:'流畅',medium:'均衡',high:'精美'}[actual]??actual):'切换后立即生效',
      option('quality-auto','自动',s.autoQuality)+['low','medium','high'].map((x,i)=>option('quality-'+x,['流畅','均衡','精美'][i],!s.autoQuality&&s.quality===x)).join(''))}
    ${w&&h?`<div class="gpu-note"><span>${esc(adapter||'WebGL 2')}</span><span>${w} × ${h}${fps?' · '+fps+' 帧/秒':''}</span></div>`:''}
    ${row('镜头动效','关闭可减轻摇晃与过渡动画',sw('motion',s.motion))}
    ${row('高对比度','加深驾驶界面的衬底',sw('contrast',s.contrast))}
    ${row('航行提示','航向指示和按键帮助',sw('guidance',s.guidance))}
    <h3>${icon('helm',20)} 驾驶</h3>
    ${row('触控摇杆','',(['auto','show','hide'] as const).map((k,i)=>option('touch-'+k,['自动','显示','隐藏'][i],s.touch===k)).join(''))}
    ${row('跟随方式','',option('camera-follow','紧跟',s.camera==='follow')+option('camera-loose','舒缓',s.camera==='loose'))}
    ${row('转动镜头灵敏度','',range('sensitivity',s.sensitivity,'转动镜头灵敏度',.35,2,.05))}
    <div class="sheet-actions">${button('defaults','恢复默认设置','reset','line-btn')}${button('close','完成','check','solid-btn')}</div>
    </div>`,'settings','prefs')
}
export const manualGroups=[
  ['出发','W S','前进与倒车','左侧摇杆上下推','左摇杆 / 扳机'],
  ['','A D','向左、向右转舵，停船也能转向','左侧摇杆左右推','左摇杆'],
  ['','Shift','按住加速，松开油门会自然减速','按住加速','RB'],
  ['','X','快速刹停','按住刹停','B'],
  ['送信','R','自动驶向所选航标，手动驾驶立即接管','点自动领航','Y'],
  ['','E','靠泊，离码头较远时切换自动领航','点靠泊提示','A'],
  ['','空格','鸣笛回应小礁。开启引导时，附近的漂流物会传回一道光波','点鸣笛','X'],
  ['','T','摸摸邮票。停船后能看到猫的特写','点击猫或摸摸邮票',''],
  ['探索','M','打开海图，点海面或岛屿即可设定方向','海图','View'],
  ['','J','读旧信，翻找收藏，给小船换漆','邮差手记',''],
  ['','C','切换跟船、船头瞭望、高空和驾驶室视角','点视角','LB'],
  ['','1–4','航行时直达对应视角，4 进入驾驶室','点视角轮换','LB 轮换'],
  ['','P','打开相机，拍摄和导出明信片','点相机',''],
  ['','V','在相机里录制无声的动态明信片','相机内点胶片',''],
  ['','拖动','按住左键环顾，滚轮拉近或拉远','单指环顾，双指缩放','右摇杆'],
  ['其他','Esc','暂停、返回、离开机关','点右上角按钮','Menu / B'],
  ['','Enter','继续剧情、盖戳或操作选中项','点画面按钮','A'],
  ['','1–9','选择机关部件，可用 Tab 和 Enter 操作','点对应部件','方向键选择'],
  ['','N F','静音或切换全屏','设置或标题页',''],
  ['','V','隐藏或恢复航行界面','',''],
  ['','B','将镜头转回船头','',''],
  ['','H','打开航海手册','暂停菜单','']
]
export function manual(tab='keys'){
  const mode=tab==='keys'?1:tab==='touch'?3:4
  let s=`<p class="manual-lead">从灯塔港启程，把邮袋里的信交到下一座岛。靠近木栈桥的金色圆圈后，停船、点灯、盖戳，再收下回信。</p>
    <div class="sheet-tabs">${option('manual-keys','键盘鼠标',mode===1)+option('manual-touch','触屏',mode===3)+option('manual-pad','手柄',mode===4)}</div>`
  for(const line of manualGroups){
    if(!line[mode])continue
    if(line[0])s+=`<h3 class="manual-label">${line[0]}</h3>`
    s+=`<div class="manual-line"><span>${mode===1?cap(line[mode]):line[mode]}</span><p>${line[2]}</p></div>`
  }
  return sheet('航海手册','FIELD GUIDE',s+`<div class="footnote">${icon('info',18)}${mode===4?'适用于浏览器识别的标准手柄。先按一下手柄按键唤醒。摄影和文字输入请配合鼠标或触屏。':'海面亮点藏着漂流物。航程会自动保存在当前浏览器，可随时从档案导出备份。'}</div>`,'book','guide-page')
}
export function credits(){
  return sheet('关于邮局','TIDEPOST  /  1.1',`<div class="credits-body">
  ${wings}<h3>潮汐邮局</h3><span>寄往十二年后</span>
  <p>一艘小船，一条绕岛的邮路。十二年前，有人在这片海上寄出了一封信。</p>
  <dl><dt>制作</dt><dd>Codex · 海岛、海洋、船与旅人</dd>
   <dt>书信</dt><dd>Gemini 4 Carbon · 剧情协作</dd>
   <dt>声音</dt><dd>Sound · 原创配乐与环境录音合成<br>Web Audio · 交互音效</dd>
   <dt>图形</dt><dd>Three.js · WebGL 2</dd>
   <dt>字体</dt><dd>马善政、站酷小薇、思源宋体<br>EB Garamond、DM Mono</dd></dl>
  <p>${window.tidepostStation?'本站航程和相册仅保存在当前设备。清理缓存或更换设备前，请先备份。写信内容不会自动发送，保存长图后可自行分享。':'打开文件即可离线游玩。信件、照片与存档由你的浏览器保存在本机。更换浏览器或文件位置前，请先导出备份。'}</p>
  ${button('license','第三方许可','book','line-btn')}</div>`,'letter','credits')
}
export function licenses(){
  return sheet('第三方许可','LICENSES',`<pre class="licenses">${esc(document.getElementById('license')?.textContent??'详见 public/licenses。')}</pre>`,'book')
}
export function files(a:Archive,v:Voyage|null){
  const s=v?.sync()??a.current()
  const c=a.capsule()
  const location=(globalThis as {tidepostLocation?:unknown}).tidepostLocation
  const placement=location==='portable'?'桌面版的进度保存在程序旁边的「本机存档」里。':
    location==='profile'?'当前目录的写入受限。进度保存在本机应用数据目录的 Tidepost / Profile 文件夹里。':
    '存档只在当前浏览器、当前地址下生效。'
  const raceIssue=regattaArchiveIssue()
  const raceText=raceIssue==='corrupt'?'有部分快邮记录损坏，已保留能读取的成绩。请先导出备份，再导入完整记录。':raceIssue==='version'?'已保护其他版本的快邮记录，新成绩只在当前窗口可用。':raceIssue==='storage'&&!a.routeIssue?'本机暂时无法保存快邮记录，请导出备份。':''
  const letterText=a.capsuleIssue==='conflict'?'其他窗口更新了邮筒。导出这份备份后，刷新即可查看新信。':a.capsuleIssue==='version'?'已保护其他版本的明信片。请用对应版本打开。':a.capsuleIssue&&c?'明信片只在当前窗口，请及时备份。':''
  return sheet('航程档案','LOCAL ARCHIVE',`
    <div class="archive-intro">
     ${icon('ship',39,1.4)}
     <div><h3>${s?progressLabel(s):'新的邮路'}</h3><p>${s?`${dateText(s.started)} 启航 · 已盖 ${completed(s)} 枚邮戳 · ${meters(s.distance)}`:'还没有出航记录，第一次启航后会自动保存。'}</p></div>
    </div>
    ${a.routeIssue?`<p class="warn" role="status">${saveNotice(a)}</p>`:''}
    ${letterText?`<p class="warn" role="status">${letterText}</p>`:''}
    ${raceText?`<p class="warn" role="status">${raceText}</p>`:''}
    <div class="file-list">
    ${button('backup',!a.routeIssue?'导出本机备份':'导出当前窗口的备份','save','row-btn')}
    ${button('photos','海上相册','frame','row-btn')}
    ${s&&!v?button('restart','开始新航程','reset','row-btn'):''}
    ${button('import','导入备份文件','upload','row-btn')}
    <input type="file" id="import-file" accept=".json,application/json" hidden>
    ${s?button('journal','打开邮差手记','book','row-btn'):''}
    ${s?.leg===7?button('certificate','下载邮路纪念卡','stamp','row-btn'):''}
    ${c||s?.leg===7?button('capsule',c?'我写的明信片':'给未来的信','letter','row-btn'):''}
    ${a.previous()?button('restore','找回上一段航程','reset','row-btn'):''}
    </div>
    <div class="footnote">${icon('info',18)}<p>${placement}导出的 JSON 包含航程进度、快邮记录${c?'和你写给未来的明信片原文':''}。私人的文字请妥善保管。</p></div>`,'stamp','storage')
}
export function future(c:Capsule|null){
  const now=Date.now(),sealed=!!c&&c.opens>now
  const min=new Date(now+86400000)
  const later=new Date(now);later.setFullYear(later.getFullYear()+1)
  const iso=(d:Date)=>dateText(d.getTime()).replaceAll('.','-')
  return sheet('寄给未来的自己','TIME CAPSULE',c?`<div class="capsule">
     ${icon(sealed?'lock':'open',44,1.3)}
     <h3>${sealed?'信已投进老邮筒':'来信已到'}</h3>
     <p>${dateText(c.written)} 寄出 · ${dateText(c.opens)} 开启</p>
     ${sealed?'':`<article>${esc(c.message)}</article>`}
     <div class="footnote">${icon('info',18)}这里按本机日期开信。明信片只保存在本机，以后记得回到航程档案来读。</div>
     <div class="sheet-actions">${button('deleteCapsule','取回并清空','undo','line-btn')}${button('backup','备份到文件','save','solid-btn')}</div>
     </div>`:`<div class="capsule">
     <p>想把今天的哪一件事，留给以后的自己？</p>
     <textarea id="future-text" maxlength="360" rows="6" placeholder="未来的我，今天我开着鹭鸶号……" spellcheck="false" aria-label="明信片正文"></textarea>
     <label>可以开信的日子<input type="date" id="future-date" min="${iso(min)}" max="2199-12-31" value="${iso(later)}"></label>
     <div class="footnote">${icon('info',18)}只写进本机存档。不会联网寄出或自动提醒。开信日期按本机时间计算。</div>
     <div class="sheet-actions">${button('close','先不写了','','line-btn')}${button('sendCapsule','投进老邮筒','letter','red-btn')}</div>
    </div>`,'letter')
}
export function confirmDialog(title:string,text:string,action:string,yes='确定',cancel='取消'){
  return `<article class="confirm-dialog paper-grain" role="alertdialog" aria-modal="true" aria-label="${esc(title)}"><h2>${esc(title)}</h2><p>${esc(text)}</p><div class="sheet-actions">${button('decline',cancel,'','line-btn')+button(action,yes,'','red-btn')}</div></article>`
}
