/** Isolated browser only. Simulate an external save between actual UI actions.
 * Run against the minified standalone game with no app/debug APIs. */
import {openBrowser,watchPage} from './headless.mjs'
import {root} from './util.mjs'
import {pathToFileURL} from 'node:url'
import {readFile,writeFile,mkdir} from 'node:fs/promises'
import assert from 'node:assert/strict'
import {join} from 'node:path'
const proof=join(root,'proof/game/saves')
await mkdir(proof,{recursive:true})
const pagePath=process.argv.includes('--inspect')?'artifacts/preview.html':'dist/潮汐邮局.html'
const report={input:pagePath,tests:[],requests:[],ok:false}
const game=pathToFileURL(join(root,pagePath)).href
const browser=await openBrowser()
const context=await browser.newContext({offline:true,viewport:{width:1064,height:662},acceptDownloads:true,reducedMotion:'reduce'})
const page=await context.newPage()
page.setDefaultTimeout(21000)
report.errors=watchPage(page)
page.on('request',r=>{if(/^https?:/i.test(r.url()))report.requests.push(r.url().slice(0,160))})
const key='tidepost.route.1',mailbox='tidepost.capsule.1'
const read=async(k=key)=>JSON.parse(await page.evaluate(k=>localStorage.getItem(k),k))
const external=(value,k=key)=>page.evaluate(([k,value])=>localStorage.setItem(k,JSON.stringify(value)),[k,value])
async function boot(){
  await page.goto(game+'?test=storage',{waitUntil:'load'})
  await page.waitForSelector('body[data-world=ready]',{timeout:65000})
  await page.waitForFunction(()=>!document.getElementById('loading'))
}
const act=code=>page.locator('[data-act="'+code+'"]:visible').first()
const click=async id=>await act(id).click()
const mode=name=>page.waitForSelector('[data-mode="'+name+'"]',{state:'attached'})
const record=test=>{console.log(test);report.tests.push(test)}
const screenshot=async file=>{
  await page.waitForTimeout(350)
  await page.screenshot({path:join(proof,file+'.png')})
}
const exportData=async()=>{
  const pending=page.waitForEvent('download')
  await click('backup')
  const dl=await pending
  const bytes=await readFile(await dl.path())
  return JSON.parse(bytes.toString())
}
async function importData(value){
  await page.locator('#import-file').setInputFiles({name:'voyage.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(value))})
  await click('doImport')
}
const refuseWrites=target=>page.evaluate(k=>{
  const write=Storage.prototype.setItem
  Storage.prototype.setItem=function(name,v){
    if(name===k)throw new DOMException('quota in isolated test','QuotaExceededError')
    return write.call(this,name,v)
  }
},target)
try{
  await boot();await click('play');await click('escape');await mode('title')
  assert.equal(await read(),null)
  record('back from the prologue leaves the empty shelf untouched')
  await click('play');await click('begin');await mode('sail')
  const start=await read()
  assert.equal(start.leg,0)
  const newer={...start,leg:3,updated:start.updated+212,horns:6,journal:'newer voyage'}
  await external(newer)
  await click('menu')
  assert.match(await page.locator('.save-flag').innerText(),/其他窗口/)
  await click('collection')
  await screenshot('other-window')
  assert.match(await page.locator('.storage').innerText(),/其他窗口/)
  const backup=await exportData()
  assert.equal(backup.route.leg,0)
  assert(!('previousRoute' in backup.route))
  assert.deepEqual(await read(),newer)
  await boot()
  assert.deepEqual(await read(),newer)
  record('stale page can export its own branch without overriding the external save on unload')
  await click('collection')
  await importData(backup)
  await mode('sail')
  const imported=await read()
  assert.equal(imported.leg,0);assert.equal(imported.previousRoute.leg,3)
  await click('menu');await click('collection')
  await click('restore');await click('doRestore');await mode('sail')
  const restored=await read()
  assert.equal(restored.leg,3)
  assert.equal(restored.journal,'newer voyage')
  assert.equal(restored.previousRoute.leg,0)
  record('import and one-write swap preserve the two voyages')
  await click('menu');await click('collection')
  await refuseWrites(key)
  const pinned=await read()
  await click('restore');await click('doRestore')
  assert.deepEqual(await read(),pinned)
  assert.match(await page.locator('.storage').innerText(),/导出/)
  await screenshot('quota')
  record('rejected swap preserves both slots and offers export')
  await click('close');await click('title')
  await boot() // reset this tab's simulated full storage before the external upgrade
  const current=await read()
  const unknown={...current,version:22,journal:'future route must remain intact'}
  await external(unknown)
  await boot()
  await click('collection')
  assert.match(await page.locator('.storage').innerText(),/其他版本/)
  await click('close')
  await click('play');await click('begin')
  await mode('title')
  assert.deepEqual(await read(),unknown)
  record('future routes remain untouched; the touch user is returned to title')
  const day=Date.now()
  const letter={written:day-1234567,opens:day+43200000,message:'private letter in another window'}
  await external(current)
  await external({...letter,message:'old private letter'},mailbox)
  await boot()
  await click('collection');await click('capsule')
  await click('deleteCapsule')
  await external(letter,mailbox)
  await click('doDelete')
  assert.deepEqual(await read(mailbox),letter)
  await click('close');await click('close')
  record('a stale confirmation does not delete a newly posted letter')
  await page.evaluate(()=>localStorage.clear())
  await boot()
  await refuseWrites(key)
  await click('play');await click('begin');await mode('sail');await click('menu')
  await click('collection')
  assert.equal(await read(),null)
  assert.equal((await exportData()).route.leg,0)
  record('an empty read-only shelf can play and export a temporary route')
  assert.deepEqual(report.requests,[])
  assert.deepEqual(report.errors,[])
  report.ok=true
}catch(e){
  console.error(String(e.stack||e).slice(0,1600))
  console.error((await page.locator('body').innerText().catch(()=>'' )).slice(0,370))
  await screenshot('issue').catch(()=>{})
  process.exitCode=1
}finally{
  await writeFile(join(proof,'report.json'),JSON.stringify(report,null,2)+'\n')
  await browser.close()
}
