let unavailable=false
export function rescanPads(){unavailable=false}

/** Follow the same first standard controller selected by Controls.poll().
 * Holding the live device is transient. No device identifier goes into a run. */
export function primaryPad():Gamepad|null{
  if(unavailable)return null
  try{
    const pads=navigator.getGamepads?.()
    if(pads)for(const p of pads)if(p?.connected&&p.mapping==='standard')return p
  }catch{unavailable=true}
  return null
}
export type PadId=Pick<Gamepad,'index'|'id'>
export function identify(p:Gamepad|null):PadId|null{return p?{index:p.index,id:p.id}:null}
export function samePad(a:PadId|null,b:PadId|null){
  return !!a&&!!b&&a.index===b.index&&a.id===b.id
}
export const padActive=()=>!!primaryPad()
