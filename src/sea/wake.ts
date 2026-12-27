import * as THREE from 'three'
import type { EnvironmentFrame, Quality } from '../contracts'

type Parcel = { x: number; z: number; yaw: number; speed: number; birth: number }
const side = 256
const resolution = .37
const life = 6.75
const { smoothstep } = THREE.MathUtils

/**
 * Each parcel, in world coordinates, emits diverging pressure fronts, spilling
 * wavelets and a wash from the propeller. The fourth channel contains the lower
 * energy eddies between the fronts. Time governs their propagation, broadening
 * and decay even after the ship stops or changes course.
 */
export function createWake() {
  const buffer = new Uint8Array(side*side*4)
  const texture = new THREE.DataTexture(buffer,side,side)
  texture.name = 'Tidepost · wake'
  texture.minFilter = texture.magFilter = THREE.LinearFilter
  texture.needsUpdate = true
  const origin = new THREE.Vector2()
  const uniforms = {
    uTrailActive: { value: 0 },
    uTrail: { value: texture }, uTrailOrigin: { value: origin },
    uTrailScale: { value: 1/(resolution*side) },
    uVessel: { value: new THREE.Vector4() },
    uSpeed: { value: 0 }
  }
  const trail: Parcel[] = []
  let interval = 1/40
  let lastRender = -1e4, dirty = false, previousTime = -1e4
  let previousX = 0, previousZ = 0

  function setQuality(q: Quality) {
    interval = q === 'low' ? 1/18 : q === 'medium' ? 1/30 : 1/60
  }

  function stroke(x0: number, z0: number, x1: number, z1: number,
    radius0: number, radius1: number, start: number, finish: number, channel: number) {
    x0 = (x0-origin.x)/resolution+side*.5-.5
    z0 = (z0-origin.y)/resolution+side*.5-.5
    x1 = (x1-origin.x)/resolution+side*.5-.5
    z1 = (z1-origin.y)/resolution+side*.5-.5
    const r = Math.max(radius0,radius1)/resolution
    const a = Math.max(1, Math.ceil(Math.min(x0,x1)-r))
    const b = Math.min(side-2, Math.max(x0,x1)+r)
    const c = Math.max(1, Math.ceil(Math.min(z0,z1)-r))
    const d = Math.min(side-2, Math.max(z0,z1)+r)
    const dx = x1-x0, dz = z1-z0
    const id2 = 1/(dx*dx+dz*dz+1e-6)
    const ir = resolution/radius0
    const dr = resolution/radius1-ir
    const peak = Math.min(1,start)*255
    const rise = Math.min(1,finish)*255-peak
    for (let y = c; y <= d; y++) {
      const q = y-z0
      let ix = (y*side + a)*4 + channel
      for (let x = a; x <= b; x++, ix+=4) {
        const p = x-x0
        const t = Math.max(0, Math.min(1,(p*dx + q*dz)*id2))
        const h = (p-t*dx)**2+(q-t*dz)**2
        const profile = 1-h*(ir+t*dr)**2
        const value = (peak+t*rise)*profile
        if (value > buffer[ix]) buffer[ix] = value
      }
    }
  }

  const anchors = new Float64Array(36)
  // A spatially coherent mixture of three wave trains, sampled at emission
  // and then propagated. This breaks the bow into asymmetric curling crests.
  const interference = (t: number) =>
    Math.sin(t)*.51 + Math.sin(t*1.569+1.54)*.316 + Math.sin(t*2.621-2.2)*.174
  function draw(t: number) {
    buffer.fill(0)
    for (let i = trail.length-1; i >= 0; i--) {
      const { x,z,birth,speed,yaw } = trail[i]
      const age = Math.max(0,t-birth)
      const v = Math.abs(speed)
      const power = smoothstep(v,0,5)*.42+smoothstep(v,1.5,16)*.58
      const fade = (1-smoothstep(age,.0,life))**1.36
      const speedSign = Math.sign(speed)
      const dx = Math.sin(yaw), dz = Math.cos(yaw)
      const impulse = 1-Math.exp(-age*2.28)
      const travel = (.72+v*.307)*age/(1+.156*age)
      const spread = .84+travel
      const stern = speedSign*(2.94+age*.67)
      const bow = speedSign*(-2.49+age*.81)
      const blur = .606+age*.248
      const strength = (.281+.827*power)*fade*smoothstep(v,.1,1.4)
      const join = i+1 < trail.length && trail[i+1].birth-birth < .35
      const pressure = interference(birth*3.118-age*.78)
      const left = interference(birth*5.987+age*1.332)
      const right = interference(birth*4.801+age*.394+2.746)
      const boil = interference(birth*2.725+age*2.105)
      for (let j = 0; j < 9; j++) {
        const sign = j & 1 ? 1 : -1
        const rattle = j & 1 ? right : left
        const roll = j & 1 ? left : right
        let along, across, weight, radius, channel
        if (j<2) {
          // Bow wave. A thin crest drifts outward and falls away behind.
          along=bow+impulse*(.71*pressure+.64*rattle)
          across=sign*(spread+impulse*(.34*roll+.85*rattle))
          weight=strength*(.836+.26*rattle+(.41*pressure+.17*boil)*impulse)
          radius=blur*(.866+.292*rattle+.169*pressure)+.086
          channel=0
        } else if (j<4) {
          // Stern shoulder, with a smaller angle and trailing eddies.
          along=stern-.29+impulse*(.54*roll-.43*boil)
          across=sign*(1.11+travel*.631+impulse*(.68*roll+.49*pressure))
          weight=strength*(.757+.321*roll-.271*pressure+.18*boil)
          radius=blur*(1.26-.277*rattle)+.056
          channel=1
        } else if (j<6) {
          // Rolling backs of the breakers widen faster than their sharp lips.
          along=bow+speedSign*(.796+.93*impulse)+.36*roll
          across=sign*(.69*spread+.39*rattle-.32*pressure)
          weight=strength*(.71-.201*pressure+.16*boil)
          radius=1.046+travel*.36
          channel=3
        } else if (j<8) {
          // Air entrained in the prop wash is shed in pairs of little vortices.
          along=stern+.57*speedSign+.66*boil
          across=sign*(.64+.31*travel+.56*rattle*impulse)
          weight=strength*(.42+.25*power-.26*boil-.16*roll)
          radius=.83+.31*age+.2*pressure
          channel=2
        } else {
          along=stern+.28*speedSign+.21*pressure
          across=impulse*(.53*boil+.43*pressure)
          weight=strength*(.46+.462*power+.147*boil)
          radius=1.24+age*.46+.27*pressure
          channel=2
        }
        const px = x + dx*along + dz*across
        const pz = z + dz*along - dx*across
        const s = j*4
        if (join) {
          stroke(anchors[s],anchors[s+1],px,pz,anchors[s+2],radius,anchors[s+3],weight,channel)
        }
        anchors[s] = px
        anchors[s+1] = pz
        anchors[s+2] = radius
        anchors[s+3] = weight
      }
    }
    texture.needsUpdate = true
    dirty = trail.length > 0
    uniforms.uTrailActive.value = dirty ? 1 : 0
  }

  function update(f: EnvironmentFrame) {
    const { time, speed, yaw, boat } = f
    const { x,z } = boat
    const dx = Math.sin(yaw), dz = Math.cos(yaw)
    uniforms.uVessel.value.set(x,z,dx,dz)
    uniforms.uSpeed.value = speed
    const distanceSq = (x-previousX)**2 + (z-previousZ)**2
    const elapsed = time-previousTime
    if (elapsed < 0 || elapsed > .7 || distanceSq > 30) {
      trail.length = 0
      lastRender = -1e4
      if (Math.abs(speed) > .3) {
        const step = Math.min(.101, .648/Math.abs(speed))
        for (let dt = life; dt > .0; dt -= step) {
          const behind = dt*speed
          if (Math.abs(behind) < 68) trail.push({x:x+dx*behind,z:z+dz*behind,yaw,speed,birth:time-dt})
        }
      }
    } else if (distanceSq < (.43*speed*elapsed)**2 && Math.abs(speed) > .4 && elapsed > .0) {
      // A tracking shot can pan slowly while the boat runs in place.
      for (const p of trail) {
        p.x += speed*elapsed*dx + x-previousX
        p.z += speed*elapsed*dz + z-previousZ
      }
    }

    previousX = x
    previousZ = z
    previousTime = time
    if (time < lastRender + interval - .0002) return
    lastRender = time
    while (trail.length && time - trail[0].birth >= life) trail.shift()
    const last = trail[trail.length-1]
    if (Math.abs(speed) > .17 && (!last || (x-last.x)**2+(z-last.z)**2>.321 || time-last.birth > .105)) {
      trail.push({x,z,yaw,speed,birth:time})
    }
    if (!dirty && !trail.length) return
    origin.set(Math.round(x/resolution)*resolution,Math.round(z/resolution)*resolution)
    const gap = trail.length && Math.abs(speed)>.17 && trail[trail.length-1].birth < time
    if (gap) trail.push({x,z,yaw,speed,birth:time})
    draw(time)
    if (gap) trail.pop()
  }

  // Same bilinear lookup as the water vertex shader, at texel centres.
  function sample(i: number) {
    return (.129*buffer[i]+.057*buffer[i+1]-.048*buffer[i+2]+.015*buffer[i+3])/255
  }
  function height(x: number,z: number) {
    if (!dirty) return 0
    const u=(x-origin.x)/resolution, v=(z-origin.y)/resolution
    const m=Math.max(Math.abs(u),Math.abs(v))/side
    if (m>=.497) return 0
    const ax=u+side*.5-.5, az=v+side*.5-.5
    const ix=Math.floor(ax), iz=Math.floor(az)
    const a=ax-ix, b=az-iz
    const row=(ix+iz*side)*4, second=row+4*side
    const h=(1-a)*sample(row)+a*sample(row+4)
    const k=(1-a)*sample(second)+a*sample(second+4)
    return ((1-b)*h+b*k)*(1-smoothstep(m,.379,.497))
  }
  return { uniforms, update, height, setQuality, dispose: () => texture.dispose() }
}

export const wakeGLSL = /* glsl */`
uniform sampler2D uTrail;
uniform vec2 uTrailOrigin;
uniform float uTrailScale;
uniform float uTrailActive;
uniform float uHull;
float traceHeight(vec2 uv){
  vec4 field=texture2D(uTrail,uv+.5);
  float h=dot(field,vec4(.129,.057,-.048,.015));
  return h*uHull*(1.-smoothstep(.379,.497,max(abs(uv.x),abs(uv.y))));
}
vec3 traceProfile(vec2 p) {
  vec2 uv=(p-uTrailOrigin)*uTrailScale;
  if (uHull<.5 || uTrailActive<.5 || max(abs(uv.x),abs(uv.y))>.5) return vec3(.0);
  float h=traceHeight(uv);
  #ifdef TIDEPOST_LOW
    return vec3(h,.0,.0);
  #else
  vec2 e=vec2(1./${side}.,.0);
  vec2 d=vec2(traceHeight(uv+e.xy)-traceHeight(uv-e.xy),
    traceHeight(uv+e.yx)-traceHeight(uv-e.yx));
  return vec3(h,d/${2*resolution});
  #endif
}
`

export type Wake = ReturnType<typeof createWake>
