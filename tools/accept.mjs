import {openBrowser,watchPage} from './headless.mjs'
import {root} from './util.mjs'
import {pathToFileURL} from 'node:url'
import {mkdir,writeFile} from 'node:fs/promises'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'

const args=process.argv.slice(2)
const mobile=args.includes('--phone'), fast=!args.includes('--live'),prod=args.includes('--prod')
const shot=args.includes('--images'), deep=args.includes('--all')
if(prod&&fast)throw Error('test distribution with --live')
const out=resolve(root,'proof/game',mobile?'touch':fast?'run':'live')
await mkdir(out,{recursive:true})
const target=pathToFileURL(resolve(root,prod?'dist/潮汐邮局.html':'artifacts/preview.html')).href
const browser=await openBrowser()
const start=Date.now()
const stats={version:'campaign-1',prod,fast,mobile,completed:[],requests:[],warnings:[],errors:[],audio:null}
let page
let last=0
const track=async(name,ms=240,force=false)=>{
 if(!shot&&!force)return
 await page.waitForTimeout(ms)
 await page.screenshot({path:resolve(out,(last++).toString().padStart(2,'0')+'-'+name+'.png'),timeout:24000})
}
try{
 const context=await browser.newContext({
   viewport:mobile?{width:414,height:852}:{width:Number(process.env.WIDTH)||1232,height:Number(process.env.HEIGHT)||770},
   isMobile:mobile,deviceScaleFactor:1,hasTouch:mobile,acceptDownloads:true
 })
 await context.setOffline(true)
 page=await context.newPage()
 page.setDefaultTimeout(24000)
 stats.errors=watchPage(page)
 page.on('request',r=>{if(/^https?:/i.test(r.url()))stats.requests.push(r.url().split('?')[0].slice(0,120))})
 page.on('console',m=>{if(m.type()==='warning'&&!m.text().includes('ReadPixels'))stats.warnings.push(m.text().slice(0,200))})
 const selector=name=>page.locator('[data-act="'+name+'"]:visible').first()
 const tap=async(name,t=0)=>{
   const el=selector(name)
   if(mobile)await el.tap()
   else await el.click()
   if(t)await page.waitForTimeout(t)
 }
 const mode=name=>page.waitForSelector('[data-mode="'+name+'"]',{state:'attached',timeout:30000})
 const go=async()=>{
   await page.goto(target,{waitUntil:'load'})
   await page.waitForSelector('body[data-world=ready]',{timeout:55000})
   await page.waitForFunction(()=>!document.getElementById('loading'))
 }
 const save=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('tidepost.route.1')??'null'))
 await go()
 console.log('ready',Date.now()-start)
 await track('title',540)
 await tap('play')
 await mode('intro')
 await track('prologue')
 await tap('begin')
 await mode('sail')
 await track('sail')
 await tap('map')
 await page.waitForSelector('#atlas')
 await track('atlas',380)
 await tap('layer-wonder')
 await track('atlas-wonders',370)
 await tap('close')
 await tap('journal')
 await track('ledger')
 await tap('log-ship')
 await track('ship')
 await tap('close')
 if(!prod){
   stats.audio=await page.evaluate(()=>({state:app.mixer.context?.state,ready:app.mixer.ready,clips:[...app.mixer.cache.keys()]}))
   console.log('mixer',JSON.stringify(stats.audio))
 }
 if(args.includes('--short'))console.log('short mode')
 const limit=args.includes('--short')?1:7
 for(let i=0;i<limit;i++){
   await mode('sail')
   if(i===1&&deep){
     await page.reload()
     await page.waitForSelector('body[data-world=ready]',{timeout:48000})
     await tap('play');await mode('sail')
   }
   await tap('auto')
   if(fast){
     const crossing=await page.evaluate(()=>{
        const v=window.app.game
        let seconds=0
        for(let n=0;n<60*140&&v.course;n++){v.update(1/60);seconds+=1/60}
        window.stage.cut()
        return {seconds,ready:v.near?.id,goal:v.target?.id}
     })
     assert.equal(crossing.ready,crossing.goal)
     console.log('landfall',i,JSON.stringify(crossing))
   }else{
     await page.waitForFunction(()=>!document.querySelector('#pilot')?.classList.contains('on')&&!!document.querySelector('[data-act=interact]'),undefined,{timeout:230000})
   }
   await track('pier-'+i)
   await tap('interact')
   await mode('berth')
   if(i===0||i===5||deep)await track('arrival-'+i,975)
   await tap('solve')
   await mode('puzzle')
   await track('puzzle-'+i,624)
   if(!i&&deep){
     await tap('part-0')
     await tap('undo')
     await tap('reset')
     await tap('hint')
     await tap('quitPuzzle');await mode('berth')
     await tap('solve');await mode('puzzle')
   }
   if(args.includes('--assist'))await tap('assist')
   else {
     let count=0
     while((await page.locator('#instrument.solved').count())===0&&(await page.locator('#instrument').count())&&count<70){
       await tap('hint')
       const move=await page.locator('#instrument .suggest').first().getAttribute('data-act',{timeout:5500})
       await tap(move)
       count++
     }
     assert.ok(count<70,'too many moves')
   }
   await mode('kindle')
   if(i===0||deep)await track('lit-'+i,1530)
   if(fast&&await selector('skip').count())await tap('skip')
   await mode('stamp')
   if(i===0||i===4)await track('envelope-'+i,910)
   await tap('stamp')
   if(i===0)await track('ink',397)
   await mode('letter')
   if(i===1||i===6||deep)await track('letter-'+i,591)
   if(i===1&&deep){
     await page.reload()
     await page.waitForSelector('body[data-world=ready]',{timeout:49000})
     await tap('play');await mode('letter')
   }
   await tap('read')
   if(i===3){
     await mode('whale')
     if(shot&&!prod){
       await page.waitForFunction(()=>window.app.game.phaseTime>2.9)
       await track('whale',0)
     }
     if(fast&&await selector('skip').count())await tap('skip')
   }
   await mode('receipt')
   if(i===0||i===5||i===6||deep)await track('face-'+i,820)
   await tap('depart')
   const s=await save()
   assert.equal(s.leg,i+1)
   stats.completed.push({leg:s.leg,stage:s.stage,at:Date.now()-start,distance:Math.round(s.distance)})
   console.log('mail',JSON.stringify(stats.completed.at(-1)))
 }
 if(limit===7){
   if(fast){
     if(await page.locator('[data-mode=ceremony]').count())await tap('showExit')
     await mode('ending')
   }else await page.waitForSelector('[data-mode=ending]',{state:'attached',timeout:120000})
   await track('end',1540)
   if(deep){
     await tap('capsule')
     await page.locator('#future-text').fill('这是一次离线测试。海风 & 云。<b>原样</b>')
     await tap('sendCapsule')
     assert.ok(await page.locator('.capsule').innerText().then(x=>x.includes('信已投进')))
     await tap('close')
   }
   await tap('free');await mode('sail')
   await tap('journal');await track('journal-done',470)
   await tap('letter-2');await tap('closeLetter')
   await tap('log-honors');await track('honors',370);await tap('close')
   await tap('menu');await tap('collection')
   const fd=page.waitForEvent('download')
   await tap('backup');const dl=await fd
   const f=await dl.path()
   const {readFile}=await import('node:fs/promises')
   const archive=JSON.parse(await readFile(f,'utf8'))
   assert.equal(archive.route.leg,7)
   if(deep)assert.match(archive.capsule.message,/原样/)
   await tap('close');await tap('title');await mode('title')
   await tap('play');await mode('sail')
   assert.equal((await save()).leg,7)
 }
 assert.equal(stats.requests.length,0)
 assert.equal(stats.errors.length,0)
 stats.ok=true
}catch(e){
  stats.ok=false
  console.error(String(e).slice(0,1650))
  if(page){
    console.error(await page.evaluate(()=>document.body.innerText.slice(0,550)).catch(()=>''));await track('issue',1,true).catch(()=>{})
  }
  process.exitCode=1
}finally{
 stats.elapsed=Date.now()-start
 await writeFile(resolve(out,'acceptance.json'),JSON.stringify(stats,null,2))
 await browser.close()
 console.log('Total',stats.elapsed,'ms. OK',stats.ok)
}
