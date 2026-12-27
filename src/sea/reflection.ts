import * as THREE from 'three'
import type { Quality, EnvironmentFrame } from '../contracts'

/**
 * Only opaque-world content goes in this pass. The procedural sky and water
 * share the same gradient and cloud atlas, so the empty background stays clear.
 * Geometry below the waterline is rejected by an oblique near clip plane.
 */
export function createMirror(group: THREE.Group) {
  const textureMatrix = new THREE.Matrix4()
  const uniforms = {
    uMirror: { value: null as THREE.Texture | null },
    uMirrorVP: { value: textureMatrix },
    uReflection: { value: 0 }
  }
  const target = new THREE.WebGLRenderTarget(1,1, {
    minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter,
    depthBuffer: true, stencilBuffer: false, generateMipmaps: false
  })
  target.texture.name = 'Tidepost · planar reflection'
  target.texture.colorSpace = THREE.SRGBColorSpace

  const cam = new THREE.PerspectiveCamera()
  cam.name = 'Tidepost · mirrored observer'
  cam.matrixAutoUpdate = false
  const reflectionY = new THREE.Matrix4().makeScale(1,-1,1)
  const handedness = new THREE.Matrix4().makeScale(-1,1,1)
  const plane = new THREE.Plane()
  const eq = new THREE.Vector4(), corner = new THREE.Vector4()
  const clear = new THREE.Color()
  const hidden: THREE.Object3D[] = []
  const size = new THREE.Vector2()
  let inPass = false, quality: Quality = 'high', distanceLimit = 190
  const previousWorld = new THREE.Matrix4(), previousProjection = new THREE.Matrix4()
  const previousBoat = new THREE.Vector3()
  let lastTime = -Infinity, lastDay=0, lastStorm=0, lastYaw=0, lastHull=1, lastChildren=-1
  let lastOutput: THREE.WebGLRenderTarget | null = null
  let lastCamera: THREE.Camera | undefined

  function setQuality(q: Quality) {
    lastTime=-Infinity
    quality = q
    distanceLimit = quality === 'high' ? 203 : 125
    if (q === 'low' && uniforms.uMirror.value) {
      uniforms.uMirror.value = null
      uniforms.uReflection.value = 0
      target.dispose()
    }
  }
  function hideRecursively(node: THREE.Object3D, x: number,z: number) {
    if (!node.visible) return
    const bounds = node.userData.reflectBounds
    if (node === group || node.userData.noReflection ||
      (bounds && (x - bounds[0])**2 + (z - bounds[1])**2 > (distanceLimit + bounds[2])**2)) {
      hidden.push(node)
      node.visible = false
      return
    }
    for (let i = 0; i < node.children.length; i++) hideRecursively(node.children[i],x,z)
  }

  function project(camera: THREE.Camera) {
    // A second axis flip restores a right-handed projection, including roll.
    cam.matrix.multiplyMatrices(reflectionY,camera.matrixWorld).multiply(handedness)
    cam.updateMatrixWorld(true)
    cam.layers.mask = camera.layers.mask
    const perspective = camera as THREE.PerspectiveCamera
    cam.near = perspective.near
    cam.far = perspective.far
    cam.aspect = perspective.aspect
    cam.fov = perspective.fov
    cam.zoom = perspective.zoom
    cam.projectionMatrix.copy(camera.projectionMatrix)
    const m = cam.projectionMatrix.elements
    // Small overscan keeps distorted off-screen glints from streaking at edges.
    m[0] *= .91
    m[5] *= .91
    m[8] *= -1
    const vp = cam.matrixWorldInverse
    textureMatrix.multiplyMatrices(cam.projectionMatrix,vp)
    plane.normal.set(0,1,0)
    plane.constant = .032
    plane.applyMatrix4(vp)
    eq.set(plane.normal.x,plane.normal.y,plane.normal.z,plane.constant)
    cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert()
    corner.set(Math.sign(eq.x),Math.sign(eq.y),1,1).applyMatrix4(cam.projectionMatrixInverse)
    const depth = eq.dot(corner)
    if (depth < 1e-5) return false
    eq.multiplyScalar(2 / depth)
    // In OpenGL homogeneous clip coordinates the near plane is row3 + row4.
    for (let i = 0; i < 4; i++) m[4*i+2] = eq.getComponent(i) - m[4*i+3]
    cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert()
    return true
  }

  function draw(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera,
    frame?: EnvironmentFrame, hull=1) {
    if (inPass) return
    uniforms.uReflection.value = 0
    if (quality === 'low' || scene.overrideMaterial || !(camera as THREE.PerspectiveCamera).isPerspectiveCamera) return
    const position = camera.matrixWorld.elements
    if (position[13] <= .12) return

    const previous = renderer.getRenderTarget()
    if (previous) size.set(previous.width,previous.height)
    else renderer.getDrawingBufferSize(size)
    const side = quality === 'high' ? 720 : 368
    const factor = Math.min(.59,side / Math.max(size.x,size.y,1))
    const w = Math.max(1,Math.round(size.x*factor))
    const h = Math.max(1,Math.round(size.y*factor))
    if (w !== target.width || h !== target.height) {
      target.setSize(w,h)
      lastTime=-Infinity
    }
    // Between close tracking shots the reflected landmarks scarcely move.
    // Reproject the last capture via its *original* VP, leaving real-time
    // distortion and foam running. Never reuse a frame after a cut, a frozen
    // photo, a change of lens, or sizeable motion of either camera or ship.
    if (frame && frame.dt>0 && uniforms.uMirror.value && frame.time>lastTime &&
      previous===lastOutput && camera===lastCamera &&
      frame.time-lastTime < (quality==='high'?.0329:.0494) &&
      Math.abs(frame.day-lastDay)<.0009 && Math.abs(frame.storm-lastStorm)<.007 &&
      Math.abs(frame.yaw-lastYaw)<.013 && hull===lastHull && lastChildren===scene.children.length &&
      previousBoat.distanceToSquared(frame.boat)<.032 &&
      previousProjection.equals(camera.projectionMatrix)) {
      const m=previousWorld.elements
      const delta=(m[12]-position[12])**2+(m[13]-position[13])**2+(m[14]-position[14])**2
      const forward=m[8]*position[8]+m[9]*position[9]+m[10]*position[10]
      const up=m[4]*position[4]+m[5]*position[5]+m[6]*position[6]
      if (delta<.036 && forward>.999944 && up>.999944) {
        uniforms.uReflection.value=1
        return
      }
    }
    if (!project(camera)) return

    const face = renderer.getActiveCubeFace()
    const level = renderer.getActiveMipmapLevel()
    const autoReset = renderer.info.autoReset
    const alpha = renderer.getClearAlpha()
    const updates = renderer.shadowMap.autoUpdate
    const dirty = renderer.shadowMap.needsUpdate
    const xr = renderer.xr.enabled
    const background = scene.background
    const autoMatrix = scene.matrixWorldAutoUpdate
    renderer.getClearColor(clear)
    inPass = true
    try {
      hideRecursively(scene,position[12],position[14])
      scene.matrixWorldAutoUpdate = false
      scene.background = null
      renderer.info.autoReset = false
      renderer.shadowMap.autoUpdate = false
      renderer.shadowMap.needsUpdate = false
      renderer.xr.enabled = false
      renderer.setClearColor(0,0)
      renderer.setRenderTarget(target)
      renderer.state.buffers.depth.setMask(true)
      if (!renderer.autoClear || !renderer.autoClearColor || !renderer.autoClearDepth) renderer.clear(true,true,false)
      renderer.render(scene,cam)
      uniforms.uMirror.value = target.texture
      uniforms.uReflection.value = 1
      if (frame) {
        lastTime=frame.time
        lastOutput=previous
        lastCamera=camera
        lastDay=frame.day
        lastStorm=frame.storm
        lastYaw=frame.yaw
        lastHull=hull
        lastChildren=scene.children.length
        previousWorld.copy(camera.matrixWorld)
        previousProjection.copy(camera.projectionMatrix)
        previousBoat.copy(frame.boat)
      }
    } finally {
      renderer.setRenderTarget(previous,face,level)
      renderer.setClearColor(clear,alpha)
      renderer.xr.enabled = xr
      renderer.shadowMap.autoUpdate = updates
      renderer.shadowMap.needsUpdate = dirty
      renderer.info.autoReset = autoReset
      scene.background = background
      scene.matrixWorldAutoUpdate = autoMatrix
      for (const item of hidden) item.visible = true
      hidden.length = 0
      inPass = false
    }
  }
  return {
    uniforms, draw, setQuality, dispose() {
      lastOutput=null
      lastCamera=undefined
      uniforms.uMirror.value=null
      target.dispose()
    }
  }
}
