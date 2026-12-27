import {resolve} from 'node:path'
import {mkdir} from 'node:fs/promises'
import {browserPath,root} from './util.mjs'
import child from 'node:child_process'
import {syncBuiltinESMExports} from 'node:module'

export const cache=resolve(root,'.local','browser')
await mkdir(cache,{recursive:true})
if(process.platform==='win32'){
  process.env.TEMP=process.env.TMP=cache
  const spawn=child.spawn.bind(child)
  child.spawn=(program,args,options)=>spawn(program,args,{...options,windowsHide:true,detached:false})
  syncBuiltinESMExports()
}
const {chromium}=await import('playwright-core')
export async function openBrowser(){
  return chromium.launch({executablePath:browserPath(),headless:true,args:[
    '--disable-background-networking','--disable-extensions','--disable-component-update','--disable-sync',
    '--disable-default-apps','--enable-webgl','--enable-unsafe-swiftshader','--disable-notifications',
    '--mute-audio','--no-default-browser-check','--no-first-run',
    ...(process.env.CPU?['--use-angle=swiftshader']:[]),
    ...(process.env.GPU?['--force_high_performance_gpu','--use-angle=d3d11']:[])
  ]})
}
export function watchPage(page,fail=true){
  const errors=[]
  const record=e=>{
    console.error(String(e).slice(0,2600));errors.push(String(e))
    if(fail)process.exitCode=1
  }
  page.on('pageerror',e=>record(e.stack||e.message))
  page.on('console',m=>{
    if(m.type()==='error')record(m.text())
    else if(m.type()==='warning'&&/webgl|error|shader|performance/i.test(m.text()))console.warn(m.text().slice(0,360))
    else if(process.env.VERBOSE)console.log(m.text().slice(0,330))
  })
  return errors
}
