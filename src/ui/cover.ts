import {type Save,type Settings} from '../core/archive'
import {button,tool,numeral,ornament,progressLabel} from './dom'
import {icon,wings} from './icons'
import story from '../content/story.json'
export function title(save:Save|null,s:Settings,letter=false){
  return `<section class="title-screen">
    <div class="cover-actions">
      ${tool('manual','航海手册','book','cover-tool','H')}
      ${tool('collection','航程档案','stamp','cover-tool')}
      ${tool('mute',s.muted?'开启声音':'静音',s.muted?'muted':'audio','cover-tool','N')}
      ${tool('full','切换全屏','full','cover-tool','F')}
      ${tool('prefs','设置','settings','cover-tool')}
    </div>
    <div class="cover-art">
      <div class="title-head">
        <div class="brand-roman"><b></b>${wings}<span>TIDEPOST</span><b></b></div>
        <h1 aria-label="潮汐邮局"><span>潮</span><span>汐</span><span>邮</span><span>局</span><i aria-hidden="true">海<br>上</i></h1>
        <div class="subtitle"><i></i><span>寄往十二年后</span><i></i></div>
      </div>
      <div class="departure">
        <button class="start" data-act="play"><span class="start-edge"></span>${icon('ship',27,1.6)}<span>${save?'继续航程':'开始航程'}</span>${icon('arrow',25,1.65)}</button>
        ${save?`<div class="progress-caption">${progressLabel(save)}</div>`:''}
        <div class="title-options">
          ${button('office','外婆的邮局','home','link-btn')}
          <i></i>${button('regatta','快邮挑战','flag','link-btn')}
          <i></i>
          ${window.tidepostStation?button('station','白栖来信','letter','link-btn special-mail'):letter?button('inbox','来信','letter','link-btn'):button('write','写信','pencil','link-btn')}
        </div>
      </div>
    </div>
    <button class="credits-link" data-act="credits">${icon('info',15)} 关于邮局</button>
    <span class="edition">TIDEPOST  /  1.1${window.tidepostStation?' · TOY':''}</span>
  </section>`
}
export function prologue(){
  return `<section class="intro">
    <div class="film-top"></div><div class="film-bottom"></div>
    <div class="scene-tag"><span>灯塔港</span><small>归乡后的第一班邮船</small></div>
    <div class="conversation entry-dialog">
      <div class="speech-name">${icon('home',19)} 外婆</div>
      <p>${story.prologue}</p>
      ${button('begin','解缆出发','arrow','dialog-next','↵')}
    </div>
    <button class="intro-back" type="button" data-act="escape" aria-label="取消出发，返回标题">${icon('back',19)}<span>返回</span></button>
  </section>`
}
