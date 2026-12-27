import * as THREE from 'three'
import type { EnvironmentFrame, Quality, Seascape } from '../contracts'
import { makeBreeze, makeClouds, makeRidges, makeRipples } from './atlas'
import { createEphemeris } from './ephemeris'
import { createEchoes, type EchoPoint } from './echo'
import { createMirror } from './reflection'
import { makeMoon } from './moon'
import { createCoastAtlas, type Shore } from './shore'
import { makeSky } from './sky'
import { createWake } from './wake'
import { grid, makeWater } from './water'
import { Tide } from './waves'
import { createWeather } from './weather'
import { meteorStream, rareVector, type Phenomenon } from './phenomena'
export { getSkyGuide, type Phenomenon } from './phenomena'

export interface TidepostSea extends Seascape {
  setPhenomenon(name: Phenomenon, strength?: number): void
  setHullVisible(visible: boolean): void
  soundHorn(origin: EchoPoint, reply?: EchoPoint|null, elapsed?: number): void
  clearEchoes(): void
}

export function createSeascape(quality: Quality, shores: ReadonlyArray<Shore>): TidepostSea {
  const root = new THREE.Group()
  root.name = '潮汐邮局 · 海天'
  const solar = createEphemeris()
  const tide = new Tide()
  const mirror = createMirror(root)
  const coast = createCoastAtlas(shores)
  const wake = createWake()
  const { clouds, lighting }=makeClouds()
  const shared = {
    ...solar.uniforms,
    uRare: { value: new THREE.Vector4(0,0,0,0) },
    uHull: { value: 1 },
    uDetail: { value: 1 },
    uBreeze: { value: makeBreeze() },
    uClouds: { value: clouds }
  }
  const ridges = makeRidges()
  const moon = makeMoon()
  const shower = meteorStream(shared)
  const sky = makeSky({
    ...shared,
    uRidges: { value: ridges }, uScatter: { value: lighting }, uMoon: { value: moon }
  })
  const ripple = makeRipples()
  const wave = (x: number,z: number) => tide.sample(x,z)+shared.uHull.value*wake.height(x,z)
  const weather = createWeather(shared,wave)
  const echoes = createEchoes({...shared,uScreenY:weather.screenY,uVessel:wake.uniforms.uVessel})
  const water = makeWater({
    ...shared, ...wake.uniforms, ...coast.uniforms, ...mirror.uniforms, ...echoes.uniforms, uRipple: { value: ripple }
  },coast.vertex,quality)
  root.add(water,sky,shower.mesh,...weather.nodes,echoes.mesh)
  tide.update(0,0)
  function setQuality(next: Quality) {
    if (quality !== next) {
      water.geometry.dispose()
      water.geometry = grid(next)
      if ((quality==='low')!==(next==='low')) {
        water.material.defines=next==='low'?{TIDEPOST_LOW:1}:{}
        water.material.needsUpdate=true
      }
    }
    quality = next
    shared.uDetail.value = next === 'low' ? 0 : next === 'medium' ? .55 : 1
    mirror.setQuality(next)
    wake.setQuality(next)
  }
  setQuality(quality)
  let frame: EnvironmentFrame | undefined
  const output=(renderer: THREE.WebGLRenderer)=>{
    shared.uDisplay.value=!renderer.getRenderTarget() && renderer.outputColorSpace===THREE.SRGBColorSpace ? 1 : 0
  }
  sky.onBeforeRender=output
  water.onBeforeRender = (renderer,scene,camera) => {
    output(renderer)
    weather.configure(renderer)
    coast.findTerrain(scene, shared.uTime.value)
    mirror.draw(renderer,scene,camera,frame,shared.uHull.value)
  }

  function update(f: EnvironmentFrame) {
    frame=f
    solar.update(f)
    tide.update(f.time,f.storm)
    wake.update(f)
    echoes.update(f,quality)
    weather.update(f,quality,shared.uHull.value>0)
    shower.update(f.time)
  }

  return {
    root, light: solar.light, update, setQuality, wave,
    soundHorn: echoes.soundHorn, clearEchoes: echoes.clearEchoes,
    setHullVisible(visible) { shared.uHull.value = visible ? 1 : 0 },
    setPhenomenon(name, strength = 1) {
      rareVector(shared.uRare.value,name,strength)
      shower.update(shared.uTime.value)
    },
    dispose() {
      water.onBeforeRender = () => {}
      sky.onBeforeRender = () => {}
      root.removeFromParent()
      root.clear()
      water.geometry.dispose()
      water.material.dispose()
      sky.geometry.dispose()
      sky.material.dispose()
      wake.dispose()
      weather.dispose()
      echoes.dispose()
      shower.dispose()
      coast.dispose()
      mirror.dispose()
      shared.uBreeze.value.dispose()
      shared.uClouds.value.dispose()
      lighting.dispose()
      ripple.dispose()
      ridges.dispose()
      moon.dispose()
    }
  }
}
