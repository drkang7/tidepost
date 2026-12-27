import {fileURLToPath} from 'node:url'
import {resolve, dirname} from 'node:path'
import {existsSync} from 'node:fs'

export const root=resolve(dirname(fileURLToPath(import.meta.url)),'..')
export function browserPath(){
  const candidates=[process.env.TIDEPOST_BROWSER,
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/usr/bin/google-chrome','/usr/bin/chromium']
  return candidates.find(p=>p && existsSync(p))
}
