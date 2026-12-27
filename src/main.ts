import './style/base.css'
import './style/title.css'
import './style/sail.css'
import './style/panels.css'
import './style/puzzles.css'
import './style/letters.css'
import './style/chart.css'
import './style/journal.css'
import './style/photo.css'
import './style/extra.css'
import {App} from './app'
import {paperDesk} from './mail/shore'
import {crash,showLoading} from './ui/dom'
async function init(){
  showLoading(.19,'邮船正在靠岸')
  await new Promise<void>(r=>requestAnimationFrame(()=>r()))
  if(location.hash==='#paper'){paperDesk(true);return}
  let app:App
  try{app=new App()}catch(e){
    if(/WebGL|context|canvas/i.test(String(e))){paperDesk();return}
    throw e
  }
  if(import.meta.env.DEV)Object.assign(window,{app,stage:app.stage})
  await app.start()
}
init().catch(crash)
