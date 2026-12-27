// Offline comparison on the same viewport. Records timings locally and never sends GPU names.
import {openBrowser,watchPage} from './headless.mjs'
import {resolve, join} from 'node:path'
import {mkdir,writeFile} from 'node:fs/promises'
import {pathToFileURL} from 'node:url'
import {root} from './util.mjs'
import assert from 'node:assert/strict'

const [label='current',source='artifacts/preview.html',argWidth='1920',argHeight='1080',seconds='12',quality='auto']=process.argv.slice(2)
const width=Number(argWidth),height=Number(argHeight)
const dir=resolve(root,'artifacts','benchmark')
await mkdir(dir,{recursive:true})
const browser=await openBrowser()
try{
  const context=await browser.newContext({viewport:{width,height},deviceScaleFactor:1})
  await context.setOffline(true)
  const page=await context.newPage()
  const errors=watchPage(page)
  page.setDefaultTimeout(60000)
  const t0=Date.now()
  await page.goto(pathToFileURL(resolve(root,source)).href)
  await page.waitForFunction(()=>document.body.dataset.world==='ready'&&!document.getElementById('loading'))
  const loaded=Date.now()-t0
  const device=await page.evaluate(()=>{
    const gl=document.getElementById('sea').getContext('webgl2')
    const ext=gl.getExtension('WEBGL_debug_renderer_info')
    return {device:ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):'unknown',aa:gl.getContextAttributes().antialias,hint:gl.getContextAttributes().powerPreference}
  })
  console.log(label,loaded,device.device)
  if(quality!=='auto')await page.evaluate(q=>{window.app.changeQuality(q)},quality)
  const samples=[]
  for(const [scene,ms] of [['title',Math.min(6500,Number(seconds)*1000)],['sail',Number(seconds)*1000]]){
    if(scene==='sail'){
      await page.locator('[data-act=play]:visible').first().click()
      await page.locator('[data-act=begin]:visible').first().click()
      await page.waitForSelector('[data-mode=sail]',{state:'attached'})
      await page.keyboard.press('r')
    }
    const rows=await page.evaluate(ms=>new Promise(resolve=>{
      const start=performance.now(),c=document.getElementById('sea'),r=[]
      let prev
      function take(t){
        if(prev!=null){
          const s=window.stage
          r.push([Math.round(t-prev),c.width,c.height,s?.quality??null,s?.renderer.info.render.calls,s?.renderer.info.render.triangles,Math.round(t-start)])
        }
        prev=t
        if(t-start<ms)requestAnimationFrame(take)
        else resolve(r)
      }
      requestAnimationFrame(take)
    }),ms)
    const stats=rr=>{
      const dt=rr.map(r=>r[0]).sort((a,b)=>a-b),count=dt.length
      const avg=i=>Math.round(rr.reduce((t,r)=>t+r[i],0)/count)
      const end=rr.at(-1)
      return {fps:+(1000*count/dt.reduce((t,v)=>t+v,0)).toFixed(1),p50:dt[Math.floor(count*.5)],p95:dt[Math.floor(count*.95)],long:dt.filter(x=>x>50).length,frames:count,end:end.slice(1,4),calls:avg(4),tris:avg(5)}
    }
    const sample={scene,total:stats(rows),steady:stats(rows.filter(r=>r[6]>ms*.4)),steps:rows.filter((r,i)=>!i||rows[i-1][1]!==r[1]||rows[i-1][3]!==r[3]).map(r=>[r[6],...r.slice(1,4)]),rows}
    samples.push(sample)
    console.log(scene,JSON.stringify(sample.steady),JSON.stringify(sample.steps))
    await page.screenshot({path:join(dir,label+'-'+scene+'.jpg'),quality:89})
  }
  assert.equal(errors.length,0)
  await writeFile(join(dir,label+'.json'),JSON.stringify({label,width,height,loaded,...device,samples,errors},null,1))
}finally{await browser.close()}
