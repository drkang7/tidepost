declare module '*.mp3' {
 const audio:string
 export default audio
}
interface Window {
  tidepostStation?:{
    menu:()=>string
    letters:readonly import('./mail/letter').Letter[]
    save:(blob:Blob,name:string)=>boolean
    fullscreen:()=>boolean
  }
}
