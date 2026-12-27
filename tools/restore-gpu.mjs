/** Exercise a temporary WebGL2 device loss on the shipping build. The extension
 * affects only this page's context; no OS or graphics driver state is changed. */
import {openBrowser,watchPage} from './headless.mjs'
import {root} from './util.mjs'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {mkdir,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'

const trace=process.argv.includes('--inspect')
const input=pathToFileURL(join(root,trace?'artifacts/preview.html':'dist/潮汐邮局.html')).href
const directory=join(root,'proof/game/recovery')
await mkdir(directory,{recursive:true})
const browser=await openBrowser()
const page=await browser.newPage({viewport:{width:1184,height:720},offline:true})
const report={errors:watchPage(page),states:[],requests:[],warnings:[],ok:false}
page.on('console',m=>{if(/INVALID_OPERATION|INVALID_FRAMEBUFFER|GL_INVALID|GL_OUT_OF_MEMORY|too many errors/.test(m.text())&&report.warnings.length<5)report.warnings.push(m.text().slice(0,200))})
page.on('request',r=>{if(/^https?:/i.test(r.url()))report.requests.push(r.url().slice(0,115))})
page.setDefaultTimeout(28000)
const locate=name=>page.locator('[data-act="'+name+'"]:visible').first()
const tap=async name=>locate(name).click()
const wait=ms=>page.waitForTimeout(ms)
const save=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('tidepost.route.1')))
const mode=name=>page.waitForSelector('[data-mode="'+name+'"]',{state:'attached'})
const picture=async name=>page.screenshot({path:join(directory,name+'.png'),timeout:22000})
await page.addInitScript(trace=>{
  if(trace){
    const generations=new WeakMap(),proto=WebGL2RenderingContext.prototype
    let id=0
    document.addEventListener('webglcontextrestored',()=>id++,true)
    window.staleGL=[]
    for(const resource of ['Buffer','Texture','Program','VertexArray','Shader','Renderbuffer','Framebuffer']){
      const create=proto['create'+resource],remove=proto['delete'+resource]
      proto['create'+resource]=function(...args){
        const result=create.apply(this,args)
        if(result)generations.set(result,id)
        return result
      }
      proto['delete'+resource]=function(obj){
        if(obj&&generations.has(obj)&&generations.get(obj)!==id&&window.staleGL.length<10){
          window.staleGL.push({resource,age:id-generations.get(obj),stack:String(new Error().stack).replace(/file:.+?\.html:/g,'').split('\n').slice(1,12)})
        }
        return remove.call(this,obj)
      }
    }
  }
  const C=window.AudioContext
  window.audioEvents=[]
  window.AudioContext=class extends C {
    constructor(...args){
      super(...args)
      window.observedAudio=this
      this.addEventListener('statechange',()=>window.audioEvents.push(this.state))
    }
  }
},trace)
async function recycle(label){
  const before=await save()
  await page.evaluate(()=>{
    const box=document.querySelector('#sea')
    const api=box.getContext('webgl2')
    const extension=api.getExtension('WEBGL_lose_context')
    if(!extension)throw new Error('No context loss support')
    window.testLossDone=window.testRestoreDone=false
    box.addEventListener('webglcontextlost',()=>{window.testLossDone=true},{once:true})
    box.addEventListener('webglcontextrestored',()=>{window.testRestoreDone=true},{once:true})
    window.bringBack=()=>extension.restoreContext()
    extension.loseContext()
  })
  await page.waitForFunction(()=>window.testLossDone)
  await wait(420)
  const during=await save()
  assert.equal(before.started,during.started)
  await page.evaluate(()=>window.bringBack())
  await page.waitForFunction(()=>window.testRestoreDone)
  await wait(2100)
  const state=await page.evaluate(()=>{
    const sea=document.querySelector('#sea')
    return {lost:sea.getContext('webgl2').isContextLost(),error:!!document.querySelector('#no3d.visible'),
      audio:window.observedAudio?.state,events:window.audioEvents.slice(),hud:!!document.querySelector('#hud')}
  })
  report.states.push({label,...state})
  console.log(label,JSON.stringify(state))
  await picture(label)
  assert.equal(state.lost,false)
  assert.equal(state.error,false)
  const after=await save()
  assert.equal(after.leg,during.leg)
  assert.equal(after.started,during.started)
}
try{
  await page.goto(input)
  await page.waitForSelector('body[data-world=ready]',{timeout:65000})
  await page.waitForFunction(()=>!document.querySelector('#loading'))
  await tap('play');await tap('begin');await mode('sail')
  await page.waitForFunction(()=>window.observedAudio?.state==='running')
  await page.keyboard.press('4');await wait(850);await picture('bridge-before')
  await recycle('bridge-after')
  await page.keyboard.press('1');await page.keyboard.press('p')
  await page.waitForSelector('[data-act=cam-snap]')
  await recycle('photo-after')
  await tap('cam-snap')
  await page.waitForSelector('.print-preview img',{timeout:31000})
  await picture('photo-recovered')
  await tap('cam-exit')
  await tap('menu');await tap('office');await wait(1200)
  await recycle('office-after')
  await page.locator('[data-office=leave]').click()
  await mode('sail');await tap('menu');await tap('title');await mode('title')
  await tap('play');await mode('sail')
  assert.deepEqual(report.errors,[])
  assert.deepEqual(report.warnings,[])
  assert.deepEqual(report.requests,[])
  assert(report.states.every(s=>s.audio==='running'),'audio must resume after an interactive, previously playing viewport recovers')
  report.ok=true
}catch(error){
  console.error(String(error.stack||error).slice(0,1320))
  await picture('issue').catch(()=>{})
  process.exitCode=1
}finally{
  if(trace)report.stale=await page.evaluate(()=>window.staleGL).catch(()=>[])
  report.audio=await page.evaluate(()=>window.audioEvents).catch(()=>[])
  await writeFile(join(directory,trace?'diagnostic.json':'results.json'),JSON.stringify(report,null,2)+'\n')
  await browser.close()
}
