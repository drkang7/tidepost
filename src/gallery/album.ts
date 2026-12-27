export interface Frame {
  id:string; label:string; note:string; clock:string; date:number; width:number; height:number
  image:Blob
  thumb:Blob
  place:number
}
export type Print = Pick<Frame,'image'|'width'|'height'|'thumb'>
const table='photos'
export function idAt(date:number){return date.toString(36)+'-'+Math.floor(Math.random()*1e8).toString(36)}
export const filename=(f:Frame)=>'潮汐邮局_'+f.label.replace(/[\\/:*?"<>|]/g,'_')+'_'+f.id+'.png'

/** Store the postcard and its tiny contact print in a single atomic transaction.
 * A blocked or unavailable IndexedDB never prevents immediate file export. */
export class Album {
  private db?:Promise<IDBDatabase>
  private local=new Map<string,Frame>()
  private urls:string[]=[]
  durable=true
  private open(){
    return this.db??=new Promise<IDBDatabase>((resolve,reject)=>{
      const req=indexedDB.open('tidepost.album',1)
      req.onupgradeneeded=()=>{if(!req.result.objectStoreNames.contains(table))req.result.createObjectStore(table,{keyPath:'id'})}
      req.onsuccess=()=>{
        const db=req.result
        db.onversionchange=()=>{db.close();this.db=undefined}
        resolve(db)
      }
      req.onerror=()=>reject(req.error)
      req.onblocked=()=>reject(Error('Album unavailable'))
    })
  }
  private async txn<T>(write:boolean,run:(store:IDBObjectStore)=>IDBRequest<T>){
    const db=await this.open()
    return await new Promise<T>((resolve,reject)=>{
      const t=db.transaction(table,write?'readwrite':'readonly')
      const req=run(t.objectStore(table))
      t.oncomplete=()=>resolve(req.result)
      t.onabort=t.onerror=()=>reject(t.error)
    })
  }
  async add(frame:Frame){
    try{
      if(this.durable){await this.txn(true,s=>s.put(frame));return true}
    }catch{this.durable=false}
    this.local.set(frame.id,frame)
    return false
  }
  /** A single transaction imports the entire verified collection. ID
   * conflicts abort the whole import, never overwrite an existing picture. */
  async addBatch(frames:Frame[]){
    if(!frames.length)return this.durable
    const ids=new Set(frames.map(f=>f.id))
    if(ids.size!==frames.length||frames.some(f=>this.local.has(f.id)))throw Error('Duplicate print ID')
    if(this.durable){
      try{
        const db=await this.open()
        await new Promise<void>((resolve,reject)=>{
          const tx=db.transaction(table,'readwrite')
          let problem:DOMException|null=null
          tx.oncomplete=()=>resolve()
          tx.onabort=()=>reject(problem??tx.error)
          try{
            const store=tx.objectStore(table)
            for(const item of frames){
              const req=store.add(item)
              req.onerror=()=>{problem??=req.error}
            }
          }catch(e){tx.abort();reject(e)}
        })
        return true
      }catch(e){
        if(e instanceof DOMException&&e.name==='ConstraintError')throw Error('Photo import conflict')
        this.durable=false
      }
    }
    for(const item of frames)this.local.set(item.id,item)
    return false
  }
  async list(){
    const rows=[...this.local.values()]
    try{rows.push(...await this.txn<Frame[]>(false,s=>s.getAll()))}catch{this.durable=false}
    return rows.filter(f=>f&&f.image instanceof Blob&&f.thumb instanceof Blob&&typeof f.label==='string'&&typeof f.id==='string').sort((a,b)=>b.date-a.date)
  }
  async remove(id:string){
    if(this.local.delete(id))return true
    try{await this.txn(true,s=>s.delete(id));return true}catch{return false}
  }
  url(img:Blob){const src=URL.createObjectURL(img);this.urls.push(src);return src}
  clearURLs(){this.urls.forEach(x=>URL.revokeObjectURL(x));this.urls.length=0}
}
