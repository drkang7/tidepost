import type * as THREE from 'three'

// Three's context reset creates new GL resource maps. The old geometry,
// instance, target and texture listeners must release their entries while
// the lost context is still current. Otherwise a later scene change tries
// to delete the previous context's objects on the live device.
type Surface=NonNullable<Parameters<THREE.WebGLRenderer['setRenderTarget']>[0]>
class Active<T extends object>{
  private seen=new WeakSet<T>()
  private refs=new Set<WeakRef<T>>()
  observe(value:T){
    if(this.seen.has(value))return
    this.seen.add(value)
    if(this.refs.size>=20)for(const ref of this.refs)if(!ref.deref())this.refs.delete(ref)
    this.refs.add(new WeakRef(value))
  }
  each(action:(item:T)=>void){
    for(const ref of this.refs){
      const obj=ref.deref()
      if(obj)action(obj)
      else this.refs.delete(ref)
    }
  }
}
// Extra samplers injected by onBeforeCompile do not appear on the parent
// Phong material. Capture only their texture references, never a GL handle.
const additional=new WeakMap<THREE.Material,THREE.Texture[]>()
export function recoverTextures(material:THREE.Material,...maps:(THREE.Texture|null|undefined)[]){
  additional.set(material,maps.filter((map):map is THREE.Texture=>!!map))
}
function freeSurfaces(roots:Active<THREE.Object3D>,targets:Active<Surface>){
  const textures=new Set<THREE.Texture>(),geometry=new Set<THREE.BufferGeometry>()
  const materials=new Set<THREE.Material>(),instances=new Set<THREE.InstancedMesh>()
  const texture=(v:unknown)=>{
    if(Array.isArray(v)){for(const item of v)if(item&&item.isTexture)textures.add(item);return}
    if(v&&(v as THREE.Texture).isTexture)textures.add(v as THREE.Texture)
  }
  roots.each(root=>root.traverse(node=>{
    const o=node as THREE.Mesh
    if(o.geometry?.isBufferGeometry)geometry.add(o.geometry)
    if(o.material){
      if(Array.isArray(o.material))for(const m of o.material)materials.add(m)
      else materials.add(o.material)
    }
    const batch=node as THREE.InstancedMesh
    if(batch.isInstancedMesh){
      instances.add(batch)
      texture(batch.morphTexture)
    }
    const shadow=(node as THREE.DirectionalLight).shadow
    if(shadow){
      // Some still-life views deliberately bake their shadows just once.
      // Invalidating the map lets those views rebuild it even when frozen.
      if(shadow.map){shadow.map.dispose();shadow.map=null}
      if(shadow.mapPass){shadow.mapPass.dispose();shadow.mapPass=null}
      shadow.needsUpdate=true
    }
    const scene=node as THREE.Scene
    if(scene.isScene){texture(scene.background);texture(scene.environment)}
  }))
  for(const m of materials){
    texture(additional.get(m))
    for(const value of Object.values(m))texture(value)
    const shader=m as THREE.ShaderMaterial
    if(shader.isShaderMaterial)for(const u of Object.values(shader.uniforms))texture(u?.value)
    m.dispose()
  }
  // InstancedMesh.dispose also clears the CPU reference to morphTexture.
  // Dispatch only the GL-side event so the gull and jellyfish morphs survive.
  for(const object of instances)object.dispatchEvent({type:'dispose'})
  for(const geo of geometry)geo.dispose()
  for(const map of textures)if(!map.isRenderTargetTexture)map.dispose()
  targets.each(t=>t.dispose())
}

/** The renderer is shared by the world, cabin, photo desk, mail room and
 * keepsake cases. Register only their actual passes, without owning them. */
export function retainForRestore(renderer:THREE.WebGLRenderer){
  const roots=new Active<THREE.Object3D>(),targets=new Active<Surface>()
  const draw=renderer.render.bind(renderer),bind=renderer.setRenderTarget.bind(renderer)
  renderer.render=(root,camera)=>{roots.observe(root);draw(root,camera)}
  renderer.setRenderTarget=(target,face,mip)=>{
    if(target)targets.observe(target)
    bind(target,face,mip)
  }
  const lost=()=>freeSurfaces(roots,targets)
  const canvas=renderer.domElement
  canvas.addEventListener('webglcontextlost',lost)
  return ()=>{
    canvas.removeEventListener('webglcontextlost',lost)
    renderer.render=draw;renderer.setRenderTarget=bind
  }
}
