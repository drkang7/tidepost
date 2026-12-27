import {readFile,writeFile,mkdir,readdir,stat} from 'node:fs/promises'
import {root} from './util.mjs'
import {resolve,join} from 'node:path'
import {build} from 'esbuild'
import {createHash} from 'node:crypto'
const args=process.argv.slice(2)
const dev=args.includes('--inspect')
const out=resolve(root,dev?'artifacts':'dist')
await mkdir(out,{recursive:true})
const bundle=await build({
  absWorkingDir:root,entryPoints:['src/main.ts'],outdir:out,platform:'browser',target:'es2022',
  bundle:true,write:false,charset:'utf8',legalComments:'inline',
  define:{'import.meta.env.DEV':dev?'true':'false','import.meta.env.PROD':dev?'false':'true'},
  format:'iife',minify:!dev,treeShaking:true,loader:{'.woff2':'dataurl','.mp3':'dataurl','.svg':'dataurl','.png':'dataurl'}
})
const script=bundle.outputFiles.find(f=>f.path.endsWith('.js')).text
const style=bundle.outputFiles.find(f=>f.path.endsWith('.css')).text
const licenses=join(root,'public','licenses')
const list=(await readdir(licenses)).filter(s=>s.endsWith('.txt')).sort()
const texts=await Promise.all(list.map(async name=>name+'\n'+await readFile(join(licenses,name),'utf8')))
const legal=texts.join('\n\n-------------------------------\n\n')
const fileName=dev?'preview.html':'潮汐邮局.html'
const source=await readFile(join(root,'index.html'),'utf8')
const [head,rest]=source.split('<!-- bundle-css -->')
const [body,end]=rest.split('<script type="module" src="/src/main.ts"></script>')
if(!head||!body||!end)throw Error('Build anchors missing')
// Store only the clean application shell. An exported letter rebuilds from
// these same pieces so route, album, active inputs and old letters stay local.
const parts=[
  head+'<style id="appearance">',
  '</style>'+body+'<script id="license" type="text/plain">',
  '</script>\n<script id="mail-shell" type="application/json">',
  '</script>\n<script id="mail-data" type="application/json">',
  '</script>\n<script id="engine">',
  '</script>'+end
]
const shell=JSON.stringify(parts).replace(/[<>&\u2028\u2029]/g,ch=>'\\u'+ch.charCodeAt(0).toString(16).padStart(4,'0'))
const safe=s=>s.replace(/<\/script/gi,'<\\/script')
const markup=parts[0]+style+parts[1]+safe(legal)+parts[2]+shell+parts[3]+parts[4]+safe(script)+parts[5]
if(/<script[^>]+src=|<link[^>]+href=["'](https?:|\/)/.test(markup))throw Error('external resource')
const dest=join(out,fileName)
await writeFile(dest,markup)
if(!dev)await writeFile(join(out,'第三方许可.txt'),legal)
console.log(fileName,(Buffer.byteLength(markup)/1048576).toFixed(2)+' MiB',createHash('sha256').update(markup).digest('hex'))
