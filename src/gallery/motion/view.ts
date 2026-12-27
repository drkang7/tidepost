import { button, esc, el } from '../../ui/dom'
import { icon, wings } from '../../ui/icons'
import type { Duration } from './record'
import { lengths } from './record'
import type { Movie } from './webm'

const action=(id:string,label:string,glyph:string,cls='paper-btn')=>button('cam-motion-'+id,label,glyph,cls)
export const entry=()=>`<button type="button" class="tool light mc-launch" data-act="cam-motion"
    aria-label="动态明信片" data-tip="动态明信片 · V">${icon('film',22)}<span>动态明信片</span></button>`

export function setup(duration:Duration,available:boolean,notice:string,width:number,height:number,frozen:boolean){
  const choices=lengths.map(n=>`<button type="button" data-act="cam-motion-${n}" aria-pressed="${n===duration}">${n} 秒</button>`).join('')
  return `<section class="mc-curtain active-pointer">
    <div class="mc-paper" role="dialog" aria-label="会动的明信片">
      <div class="mc-heading">${wings} TIDEPOST · MOTION</div>
      <h2>会动的明信片</h2>
      <p>${available?'沿用当前画幅、相纸和滤镜。倒数两秒后，录下眼前的海。':'当前设备无法录制 WebM。你仍然可以用快门拍照。'}</p>
      ${available?`<div class="mc-length" role="group" aria-label="录制时长">${choices}</div>
        <div class="mc-meta">${icon('muted',17)} 无声 WebM · ${width} × ${height} px</div>`:''}
      ${notice?`<p role="alert" class="mc-alert">${esc(notice)}</p>`:''}
      <div class="mc-actions">
        ${action('back','回相机','back')}
        ${available?action('start','开始录制','film','red-btn'):''}
      </div>
      ${available?`<small>${frozen?'录制时会暂时解除定格。':''}视频仅供下载，不会收入相册。</small>`:''}
    </div>
  </section>`
}

export function live(label:string,step:'timer'|'record'|'finish',duration:Duration){
  return `<section class="photography mc-live">
    <div id="crop-box" class="crop-box"><i></i><i></i><i></i><i></i></div>
    <div class="mc-bar">
      <span class="mc-location">${icon('film',19)}${esc(label)}</span>
      <span class="mc-rec" role="status"><i></i>${step==='timer'?'准备录制':step==='finish'?'正在冲印':'录制中'}</span>
      <div>${action('back','取消','close','mc-stop')}</div>
    </div>
    ${step==='timer'?'<div id="mc-count" role="status">2</div>':''}
    ${step==='record'?`<div class="mc-time"><span id="mc-time">0.0</span> / ${duration} 秒
        <div role="progressbar" aria-label="已录时长" aria-valuemin="0" aria-valuemax="${duration}" aria-valuenow="0" id="mc-track"><b></b></div>
      </div>`:''}
    ${step==='finish'?'<div class="mc-finishing" role="status">正在检查短片能否播放…</div>':''}
  </section>`
}

export function watch(movie:Movie,label:string){
  return `<section class="mc-watch active-pointer" role="dialog" aria-label="回看动态明信片">
    <header>${wings}<b>${esc(label)}</b><small>${movie.w} × ${movie.h} px　·　${movie.duration.toFixed(1)} s　·　${(movie.file.size/1048576).toFixed(1)} MiB</small></header>
    <div class="mc-player"></div>
    <div class="mc-info" id="mc-message" role="status">无声短片不进相册。离开前，请先下载。</div>
    <div class="mc-actions">
      ${action('back','回相机','back')+action('repeat','重播','reset')+action('save','保存 WebM','save','red-btn')}
    </div>
    <div class="mc-curtain active-pointer" id="mc-confirm" hidden>
      <div role="alertdialog" aria-label="离开预览" class="mc-paper">
        <h2>放下这段海风？</h2>
        <p>短片只保留在本次预览里。回到相机后就无法再下载这段视频。</p>
        <div class="mc-actions">${action('drop','放弃短片','close')+action('keep','继续预览','film','solid-btn')}</div>
      </div>
    </div>
  </section>`
}

export function progress(elapsed:number){
  const value=el('mc-time'),track=el('mc-track')
  if(!value||!track)return
  const now=(Math.floor(elapsed/100)/10).toFixed(1)
  if(value.textContent!==now){
    value.textContent=now
    track.setAttribute('aria-valuenow',now)
  }
  track.style.setProperty('--progress',String(Math.min(1,elapsed/1000/Number(track.getAttribute('aria-valuemax')))))
}
