/** Exercise the built page, including a reply in a new browser context. */
import {openBrowser,watchPage} from './headless.mjs'
import {root} from './util.mjs'
import {pathToFileURL} from 'node:url'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {resolve} from 'node:path'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
const args=process.argv.slice(2)
const phone=args.includes('--phone'),prod=args.includes('--prod'),still=args.includes('--still')
const opens=args.includes('--author')
const mode=phone?'phone':'pc'
const folder=resolve(root,'proof/game/mail',mode)
const output=resolve(root,'artifacts','postbox-'+mode)
await mkdir(output,{recursive:true});await mkdir(folder,{recursive:true})
const initial=resolve(root,prod?'dist/潮汐邮局.html':'artifacts/preview.html')
const sent=resolve(output,'come-aboard.html'),back=resolve(output,'thank-you.html')
const current=await readFile(initial,'utf8')
const report={mode,prod,still,steps:[],failures:[],requests:[],overflow:[],files:{},sentinelCheck:false,replyCheck:false}
const main='这封只在这一轮收信中出现的字串_7123'
const special='</script> <!-- "A&B" <i>听见海了吗？</i> 🌊'
const memory='not-for-delivery_160727_tidepost'
const dims=phone?[390,844]:[1366,768]
const browser=await openBrowser()
let page,context,errors=[]
const stop=(msg)=>{console.error(msg);process.exitCode=1}
async function open(path){
  if(context)await context.close()
  report.failures.push(...errors)
  context=await browser.newContext({acceptDownloads:true,hasTouch:phone,isMobile:phone,viewport:{width:dims[0],height:dims[1]},
    reducedMotion:still?'reduce':'no-preference',deviceScaleFactor:1,offline:true})
  page=await context.newPage()
  page.setDefaultTimeout(16000)
  errors=watchPage(page)
  page.on('request',r=>{if(/^https?:/i.test(r.url()))report.requests.push(r.url().split('?')[0])})
  await page.goto(pathToFileURL(path).href,{timeout:50000})
  await page.waitForSelector('body[data-world="ready"]',{timeout:50000})
  await page.evaluate(()=>document.fonts.ready)
}
const scene=id=>page.locator('.mail-work[data-scene="'+id+'"]').waitFor({state:'attached',timeout:55000})
const button=id=>page.locator('[data-act="'+id+'"]:visible').first()
async function click(id){
  if(phone)await button(id).tap()
  else await button(id).click()
}
async function snap(id,delay=560){
  await page.waitForTimeout(delay)
  const invalid=await page.evaluate(()=>{
    const problems=[]
    for(const p of document.querySelectorAll('.mail-sheet,.mail-note,.mail-invitation,.mail-console,.mail-row,.mail-palette,.mail-islands,.mail-body,.title-options,.mail-head,.mail-name,.mail-toolbar')){
      const b=p.getBoundingClientRect()
      if(!b.width||!b.height)continue
      if(p.clientWidth+3<p.scrollWidth||b.left< -2||b.right>innerWidth+2)problems.push([p.className,Math.round(b.left),Math.round(b.right),p.clientWidth,p.scrollWidth])
    }
    return problems
  })
  if(invalid.length)report.overflow.push({id,invalid})
  if(!args.includes('--lean'))await page.screenshot({path:resolve(folder,id+'.png')})
  report.steps.push(id)
  console.log(id,invalid.length?JSON.stringify(invalid):'ok')
}
async function file(id,out){
  const pending=page.waitForEvent('download',{timeout:25000})
  await click(id)
  const download=await pending
  const data=await readFile(await download.path())
  assert.equal(await download.failure(),null)
  if(out)await writeFile(out,data)
  const suffix=download.suggestedFilename()
  report.files[id+'-'+Object.keys(report.files).length]={suffix,bytes:data.length,sha256:createHash('sha256').update(data).digest('hex')}
  return data
}
async function set(w,h){await page.setViewportSize({width:w,height:h})}
async function write(to,from,words) {
  await page.locator('#post-to').fill(to)
  await page.locator('#post-from').fill(from)
  await page.locator('#post-words').fill(words)
}
async function finish(mode){
  if(!still&&await button('mail-finish').count())await click('mail-finish')
  await scene(mode)
}
async function seal(){
  await click('mail-seal')
  if(still)return scene('outbox')
  await scene('packing')
  await snap('fold',770)
  await scene('outbox')
}
async function openLetter(){
  await scene('wax')
  await snap('wax')
  await click('mail-open')
  await scene('read')
  await snap('letter')
}
async function test(){
  await open(initial)
  await snap('cover')
  await page.evaluate(token=>{
    localStorage.setItem('tidepost.capsule.1',JSON.stringify({written:1000,opens:16000,message:token}))
    localStorage.setItem('tidepost.route.1',JSON.stringify({version:1,stage:'sailing',leg:0,boat:{x:32,z:267,yaw:0},journal:token}))
    const hidden=document.createElement('div')
    hidden.hidden=true;hidden.innerText=token;document.body.appendChild(hidden)
  },memory)
  await click('write');await scene('draft')
  await snap('blank',1180)
  await click('mail-seal');await scene('draft')
  const body='如果你看见船头那封信，请朝海上鸣一声汽笛。\n\n那座岛把一整夜的星星，留在了你的船尾。'
  await write('船长','三花猫邮票',body)
  await click('mail-port-4');await click('mail-hue-2');await click('mail-sky-3')
  await snap('draft',2250)
  const sizes=phone?[[320,568],[430,932],[736,414]]:[[1280,720],[1024,768],[768,600],[667,375]]
  if(!args.includes('--lean'))for(const [w,h] of sizes){await set(w,h);await snap('desk-'+w)}
  await set(...dims)
  await click('mail-back')
  await page.waitForSelector('[role=alertdialog]')
  await click('mail-stay')
  assert.equal(await page.locator('#post-words').inputValue(),body)
  await seal()
  await snap('outbox')
  await click('mail-test')
  await scene('welcome')
  await snap('preview')
  await click('mail-back')
  await scene('outbox')
  await click('mail-edit')
  const message=body+'\n\n'+main+'\n'+special
  await page.locator('#post-words').fill(message)
  await click('mail-seal')
  await finish('outbox')
  const json=await file('mail-data',resolve(output,'letter.json'))
  assert.deepEqual(JSON.parse(json.toString()).letter,{to:'船长',from:'三花猫邮票',words:message,port:4,hue:2,sky:3})
  const html=(await file('mail-page',sent)).toString()
  assert(!html.includes(memory)&&!html.includes(special))
  assert(html.includes(main)&&html.includes('\\u003c/script\\u003e'))
  const extract=s=>s.replace(/(<script id="mail-data" type="application\/json">).*?(<\/script>)/s,'$1$2')
  assert.equal(createHash('sha256').update(extract(html)).digest('hex'),createHash('sha256').update(extract(current)).digest('hex'))
  report.sentinelCheck=true
  await click('mail-back')
  await page.waitForSelector('[data-act=write]')
  await click('write')
  await page.locator('#letter-file').setInputFiles({name:'wrong.json',mimeType:'application/json',buffer:Buffer.from('{"version":8}')})
  await page.waitForFunction(()=>document.getElementById('toast')?.innerText.includes('无法识别'))
  await scene('draft')
  await page.locator('#letter-file').setInputFiles(resolve(output,'letter.json'))
  await scene('welcome')
  await click('mail-back')
  assert((await page.evaluate(()=>localStorage.getItem('tidepost.route.1'))).includes(memory))
  await open(sent)
  await scene('welcome')
  await snap('arrival')
  if(phone){
    await click('mail-land')
  }else{
    await click('mail-sail')
    await scene('crossing')
    await page.waitForTimeout(1400)
    await page.keyboard.press('Space')
    await page.keyboard.down('a')
    await page.waitForTimeout(270)
    await page.keyboard.up('a')
    await page.waitForFunction(()=>document.getElementById('mail-status')?.innerText.includes('掌舵'))
    await click('mail-nav')
    await snap('piloted',980)
  }
  await openLetter()
  assert.equal(await page.locator('.mail-body p').textContent(),message)
  assert.equal(await page.locator('.mail-body i').count(),0)
  assert.equal(await page.evaluate(()=>localStorage.getItem('tidepost.route.1')),null)
  const photo=await file('mail-print',resolve(folder,'stationery.png'))
  assert.equal(photo.readUInt32BE(16),1560)
  assert(photo.readUInt32BE(20)<=4052)
  await click('mail-launch');await scene('afloat')
  await snap('paperboat',730)
  await click('mail-reply');await scene('draft')
  assert.equal(await page.locator('#post-words').inputValue(),'')
  assert.equal(await page.locator('#post-from').inputValue(),'船长')
  assert.equal(await page.locator('#post-to').inputValue(),'三花猫邮票')
  const thanks='谢谢你留在海上的星星。明日返航。'
  await page.locator('#post-words').fill(thanks)
  await click('mail-seal');await finish('outbox')
  const reply=(await file('mail-page',back)).toString()
  assert(!reply.includes(main)&&!reply.includes(memory)&&!reply.includes(special)&&reply.includes(thanks))
  report.replyCheck=true
  await open(back);await scene('welcome');await click('mail-land')
  await finish('wax')
  await click('mail-open')
  await finish('read')
  assert.equal(await page.locator('.mail-body p').textContent(),thanks)
  await click('mail-back')
  await page.waitForSelector('[data-act=inbox]')
  await click('inbox');await scene('welcome')
  assert.equal(report.requests.length,0)
  assert.equal(report.overflow.length,0,JSON.stringify(report.overflow))
}
try{
  await test()
} catch(e) {
  report.failures.push(String(e).slice(0,760))
  if(page){
    await page.screenshot({path:resolve(folder,'issue.png')}).catch(()=>{})
    console.log('Last scene',await page.locator('body').innerText().then(x=>x.slice(0,260)).catch(()=>null))
  }
  stop(e)
}finally{
  report.failures.push(...errors)
  await writeFile(resolve(folder,'verification.json'),JSON.stringify(report,null,2))
  await browser.close()
}
