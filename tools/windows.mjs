import {root} from './util.mjs'
import {join} from 'node:path'
import {access} from 'node:fs/promises'
import {execFileSync} from 'node:child_process'
if(process.platform!=='win32')throw Error('Windows build host required')
const msbuild=process.env.TIDEPOST_MSBUILD||join(process.env.WINDIR,'Microsoft.NET','Framework64','v4.0.30319','MSBuild.exe')
const sdk=join(root,'.local','webview','sdk')
await access(join(sdk,'runtimes/win-x64/native/WebView2Loader.dll'))
await access(join(sdk,'lib/net462/Microsoft.Web.WebView2.Core.dll'))
const run=(exe,args)=>execFileSync(exe,args,{cwd:root,stdio:'inherit',shell:false,windowsHide:true})
run(process.execPath,['tools/build.mjs'])
run(msbuild,['native/Tidepost.csproj','/nologo','/target:Rebuild','/verbosity:minimal'])
console.log('Desktop build is in artifacts/windows/.')
