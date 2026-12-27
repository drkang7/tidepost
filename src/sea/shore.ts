import * as THREE from 'three'

export type Shore = { x: number; z: number; radius: number }
const side = 192
const span = (r: number) => r + 22
const maxDistance = 24

/**
 * A small, per-island chamfer distance field for breakers. The initial circle
 * is a fallback until a terrain mesh arrives. Islands may load asynchronously,
 * so we inspect the scene on render, when its world matrices are current.
 */
export function createCoastAtlas(shores: readonly Shore[]) {
  const count = Math.max(shores.length,1)
  const cols = Math.ceil(Math.sqrt(count))
  const rows = Math.ceil(count / cols)
  const width = cols * side, height = rows * side
  const bytes = new Uint8Array(width * height * 4).fill(255)
  const data = new THREE.DataTexture(bytes,width,height)
  data.name = 'Tidepost · foreshore distance and submerged shelves'
  data.minFilter = data.magFilter = THREE.LinearFilter
  data.needsUpdate = true

  const uShore = new Float32Array(4 * count)
  const uTile = new Float32Array(2 * count)
  if (!shores.length) uShore.set([1e5,1e5,1e-5,1e-5])
  function tileStart(id: number) {
    return id % cols * side + Math.floor(id / cols) * width * side
  }
  for (let i = 0; i < shores.length; i++) {
    const { x, z, radius } = shores[i]
    const extent = span(radius)
    uShore.set([x,z,.5 / extent,radius],i * 4)
    uTile.set([(i % cols + .5) / cols, (Math.floor(i/cols) + .5) / rows],i * 2)
    const offset = tileStart(i)
    const step = 2 * extent / (side - 1)
    for (let b = 0; b < side; b++) {
      const row = offset + b * width
      for (let a = 0; a < side; a++) {
        const d = Math.sqrt((a*step-extent)**2 + (b*step-extent)**2)
        const s = Math.abs(d - radius * .84)
        bytes[4*(row + a)] = Math.min(255, Math.round(s / maxDistance * 255))
      }
    }
  }

  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3()
  const p = new THREE.Vector3(), q = new THREE.Vector3()
  const grid = new Float32Array(side * side)
  function traceWaterline(id: number, node: THREE.Mesh) {
    const { x, z, radius } = shores[id]
    const extent = span(radius)
    const scale = (side - 1) * .5 / extent
    const geometry: THREE.BufferGeometry = node.geometry
    const position = geometry.getAttribute('position')
    if (!position) return false
    const indices = geometry.getIndex()
    const n = indices?.count ?? position.count
    const transform = node.matrixWorld
    const offset = tileStart(id)
    const pigment = geometry.getAttribute('color')
    const ab = new THREE.Vector3(), ac = new THREE.Vector3(), face = new THREE.Vector3()
    // Orthographically rasterise only the edge of the terrain that a wave
    // can reveal. Alongside distance, store the nearest depth, rock albedo and
    // a slope reference. Water can now bend the image of the actual cliffs
    // without another render pass or a screen-space dependence.
    function submerged(tri: number) {
      if (Math.min(a.y,b.y,c.y) > .24 || Math.max(a.y,b.y,c.y)<-4.2) return
      const ax=(a.x-x+extent)*scale, az=(a.z-z+extent)*scale
      ab.subVectors(b,a)
      ac.subVectors(c,a)
      const bx=ab.x*scale, bz=ab.z*scale, cx=ac.x*scale, cz=ac.z*scale
      const signed=bx*cz-bz*cx
      if (Math.abs(signed)<.00001) return
      const inverse=1/signed
      const left=Math.max(0,Math.ceil(ax+Math.min(0,bx,cx)))
      const right=Math.min(side-1,Math.floor(ax+Math.max(0,bx,cx)))
      const top=Math.max(0,Math.ceil(az+Math.min(0,bz,cz)))
      const bottom=Math.min(side-1,Math.floor(az+Math.max(0,bz,cz)))
      face.crossVectors(ab,ac).normalize()
      const slope=Math.round(Math.abs(face.y)*255)
      const j=indices?indices.getX(tri):tri
      const base=pigment ? .258*pigment.getX(j)+.62*pigment.getY(j)+.122*pigment.getZ(j) : .21
      const colour=Math.min(255,Math.round(Math.sqrt(Math.max(base,0))*321))
      for (let row=top;row<=bottom;row++) {
        const dz=row-az
        let out=(offset+row*width+left)*4
        for (let col=left;col<=right;col++,out+=4) {
          const dx=col-ax
          const u=(dx*cz-dz*cx)*inverse
          const v=(dz*bx-dx*bz)*inverse
          if (u<0 || v<0 || u+v>1) continue
          const y=a.y+u*ab.y+v*ac.y
          const depth=Math.round(Math.max(0,-y)*255/4.2)
          if (depth>=bytes[out+1]) continue
          bytes[out+1]=depth
          bytes[out+2]=colour
          bytes[out+3]=slope
        }
      }
    }
    const segment = (p: THREE.Vector3,q: THREE.Vector3) => {
      const sx = (p.x - x + extent) * scale, sz = (p.z - z + extent) * scale
      const dx = (q.x - p.x) * scale, dz = (q.z - p.z) * scale
      const steps = Math.ceil(Math.max(Math.abs(dx),Math.abs(dz)) * 1.5) + 1
      for (let i = 0; i <= steps; i++) {
        const xx = sx + dx * i / steps, zz = sz + dz * i / steps
        const ix = Math.round(xx), iz = Math.round(zz)
        if (ix >= 0 && ix < side && iz >= 0 && iz < side) {
          const j = iz * side + ix
          grid[j] = Math.min(grid[j],Math.sqrt((ix-xx)**2+(iz-zz)**2))
        }
      }
    }

    grid.fill(1e3)
    let found = false
    const load = (out: THREE.Vector3, offset: number) => out.fromBufferAttribute(
      position, indices ? indices.getX(offset) : offset
    ).applyMatrix4(transform)
    function edge(from: THREE.Vector3,to: THREE.Vector3,hit: THREE.Vector3) {
      return hit.lerpVectors(from,to,from.y/(from.y-to.y))
    }
    for (let i = 0; i + 2 < n; i += 3) {
      load(a,i)
      load(b,i+1)
      load(c,i+2)
      submerged(i)
      const aboveA = a.y > 0, aboveB = b.y > 0, aboveC = c.y > 0
      if (aboveA === aboveB && aboveA === aboveC) continue
      if (aboveA === aboveB) segment(edge(c,a,p),edge(c,b,q))
      else if (aboveB === aboveC) segment(edge(a,b,p),edge(a,c,q))
      else segment(edge(b,c,p),edge(b,a,q))
      found = true
    }
    if (!found) return false

    const d = Math.SQRT2
    for (let j = 1; j < side - 1; j++) {
      for (let i = j*side+1; i < j*side + side - 1; i++) {
        grid[i] = Math.min(grid[i],grid[i-1]+1,grid[i-side]+1,grid[i-side-1]+d,grid[i-side+1]+d)
      }
    }
    for (let j = side - 2; j >= 1; j--) {
      for (let i = j*side+side-2; i > j*side; i--) {
        grid[i] = Math.min(grid[i],grid[i+1]+1,grid[i+side]+1,grid[i+side+1]+d,grid[i+side-1]+d)
        bytes[4*(offset + j*width + (i%side))] = Math.min(255, Math.round(grid[i]*255/(scale*maxDistance)))
      }
    }
    return true
  }

  const complete = new Set<number>()
  let next = -Infinity, previousChildren = -1
  function findTerrain(scene: THREE.Scene, t: number) {
    if (complete.size >= shores.length || (scene.children.length===previousChildren && t >= next - 1.1 && t < next)) return
    previousChildren=scene.children.length
    next = t + 1
    scene.traverse(node => {
      if (node.name !== 'littoral' || !(node as THREE.Mesh).isMesh) return
      const centre = a.setFromMatrixPosition(node.matrixWorld)
      let nearest = -1, best = Infinity
      for (let i = 0; i < shores.length; i++) {
        if (complete.has(i)) continue
        const s = shores[i]
        const d = (centre.x-s.x)**2+(centre.z-s.z)**2
        if (d < s.radius**2 && d < best) {
          best = d
          nearest = i
        }
      }
      if (nearest >= 0 && traceWaterline(nearest,node as THREE.Mesh)) {
        complete.add(nearest)
        data.needsUpdate = true
      }
    })
  }

  const uniforms = {
    uShore: { value: uShore }, uTile: { value: uTile },
    uTileScale: { value: new THREE.Vector2((side-1)/width,(side-1)/height) },
    uCoast: { value: data }
  }

  const vertex = /* glsl */`
  uniform vec4 uShore[${count}];
  uniform vec2 uTile[${count}];
  uniform vec2 uTileScale;
  uniform vec3 sunlightDir;
  varying vec4 vCoast;
  varying vec2 vShoreStep;
  void coast(vec2 p) {
    float d=1e10;
    vec2 uv=vec2(0.),centre=vec2(0.);
    vec2 local=vec2(1e4);
    float r=.0;
    vShoreStep=vec2(.0);
    for (int i=0; i<${count}; i++) {
      vec2 diff=p-uShore[i].xy;
      float dd=dot(diff,diff);
      if (dd < d) {
        uv=diff*uShore[i].z;
        centre=uTile[i];
        d=dd;
        local=diff;
        r=uShore[i].w;
        vShoreStep=uTileScale*uShore[i].z;
      }
    }
    vCoast.xy=centre+clamp(uv,vec2(-.5),vec2(.5))*uTileScale;
    vCoast.z=1.-smoothstep(.41,.5,max(abs(uv.x),abs(uv.y)));
    vec2 light=normalize(sunlightDir.xz);
    float along=-dot(local,light);
    float across=abs(dot(local,vec2(-light.y,light.x)));
    vCoast.w=(1.-smoothstep(.52*r+.01,1.10*r+.02,across))*smoothstep(.0,r+.1,along);
    vCoast.w*=1.-smoothstep(.35*r+.01,1.06*r+.02,along*max(.19,sunlightDir.y));
  }`
  return { uniforms, vertex, findTerrain, dispose: () => data.dispose() }
}

export type CoastAtlas = ReturnType<typeof createCoastAtlas>
