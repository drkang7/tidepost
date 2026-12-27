import {mkdir,writeFile,readFile,readdir} from 'node:fs/promises'
import {resolve,join} from 'node:path'
import {build} from 'esbuild'
import {root} from '../util.mjs'
const dest=resolve(root,'dist')
await mkdir(dest,{recursive:true})
const lib=join(root,'public/guide')
const imgs=Object.fromEntries(await Promise.all((await readdir(lib)).filter(f=>f.endsWith('.webp')).map(async f=>{
  return [f.slice(0,-5),'data:image/webp;base64,'+(await readFile(join(lib,f))).toString('base64')]
})))
const bundle=await build({absWorkingDir:root,entryPoints:['tools/guide/pages.ts'],outdir:dest,
  target:'es2022',platform:'browser',format:'iife',bundle:true,write:false,minify:true,
  define:{'import.meta.env.DEV':'false'},charset:'utf8',loader:{'.woff2':'dataurl','.mp3':'dataurl','.svg':'dataurl'}})
const css=bundle.outputFiles.find(o=>o.path.endsWith('.css')).text
const js=bundle.outputFiles.find(o=>o.path.endsWith('.js')).text.replace(/<\/script/gi,'<\\/script')
const licenses=await readFile(join(dest,'第三方许可.txt'),'utf8')
const doc=`<!doctype html>
<html lang="zh-CN" translate="no">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="theme-color" content="#103a40">
<meta name="description" content="潮汐邮局的离线航海手册。查看七港图鉴，亲手练习每一座岛的机关。">
<title>船长手册 · 潮汐邮局</title>
<link rel="icon" href="data:,"><style>${css}</style></head>
<body><main id="guide"></main><dialog id="practice" aria-label="练习灯室机关"></dialog><dialog id="detail" aria-label="照片大图"></dialog>
<noscript>请在支持 JavaScript 的浏览器打开本手册。</noscript>
<script id="plates" type="application/json">${JSON.stringify(imgs)}</script>
<script id="license" type="text/plain">${licenses.replaceAll('</script','<\\/script')}</script>
<script>${js}</script></body></html>`
if(/<script[^>]+src=/.test(doc))throw Error('Unexpected remote source')
await writeFile(join(dest,'操作手册.html'),doc)
console.log('操作手册.html',(Buffer.byteLength(doc)/1048576).toFixed(2)+' MiB',Object.keys(imgs).length,'local plates')
