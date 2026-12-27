import * as THREE from 'three'
import type { EnvironmentFrame, Lighting } from '../contracts'

const { clamp, lerp, smoothstep } = THREE.MathUtils
const circle = Math.PI * 2
const west = Math.atan(.3)
const sunTilt = .27
const sunsetCorrection = Math.atan(Math.tan(.035 * circle) * Math.sin(sunTilt))

/**
 * Angles in this file face -Z at zero and are positive towards +X.
 * A northward camera sees the golden-hour sun a little right of centre.
 * Above the horizon, the sun and the moon follow different declinations.
 */
export function createEphemeris() {
  const light: Lighting = {
    sunDirection: new THREE.Vector3(), sunlight: new THREE.Color(), sunIntensity: 0,
    skyLight: new THREE.Color(), groundLight: new THREE.Color(), ambientIntensity: 0,
    fogColor: new THREE.Color(), fogDensity: .0037, night: 0
  }
  const sun = new THREE.Vector3(), moon = new THREE.Vector3()
  const uniforms = {
    sunlightDir: { value: sun }, moonDir: { value: moon },
    uNight: { value: 0 }, uStorm: { value: 0 }, uMagic: { value: 0 },
    uDisplay: { value: 1 },
    uTime: { value: 0 }, uHaze: { value: new THREE.Color() },
    uDensity: { value: light.fogDensity }, uWind: { value: 0 }
  }

  // Keep the fill light soft and cool enough to retain detail in shaded wood.
  const tmp = new THREE.Color(), dusk = new THREE.Color()
  const westAngle = west - sunsetCorrection
  const dx = Math.sin(westAngle), dz = -Math.cos(westAngle)
  let wind = 0, previous = -1
  function update({ day, storm, time, magic, dt }: Pick<EnvironmentFrame, 'day' | 'storm' | 'time' | 'magic' | 'dt'>) {
    const theta = (day - .5) * circle
    const hour = Math.sin(theta), elevation = Math.cos(theta), tilt = Math.sin(sunTilt) * elevation
    sun.set(hour * dx - tilt * dz, elevation * Math.cos(sunTilt), hour * dz + tilt * dx)
    const lunarTilt = -elevation * .89
    const mx = Math.sin(-.84), mz = -Math.cos(-.84)
    moon.set(-hour * mx - lunarTilt * mz, -elevation * Math.sqrt(1 - .89 ** 2), -hour * mz + lunarTilt * mx)

    const night = 1 - smoothstep(sun.y, -.205, .025)
    const daylit = smoothstep(sun.y, .025, .51)
    const clear = 1 - storm
    const morning = 1 - smoothstep(hour, -.75, -.2)
    light.night = 1 - smoothstep(sun.y, -.13, .15)
    light.sunDirection.copy(sun).lerp(moon, smoothstep(night, .28, .68))
    light.sunDirection.y = Math.max(light.sunDirection.y, .055)
    light.sunDirection.normalize()

    light.sunlight.setHex(0xffa557).lerp(tmp.setHex(0xfff3d5), Math.sqrt(daylit))
      .lerp(tmp.setHex(0x94c6ff), night).lerp(tmp.setHex(0xa9cee9), storm * .64)
    const daylightLux = lerp(2.85, 2.37, daylit) * smoothstep(sun.y, -.062, .1)
    light.sunIntensity = (daylightLux + .98 * night * night) * (.23 + .77 * clear)
    light.skyLight.setHex(0xffd7bf).lerp(tmp.setHex(0xd6ecff), Math.sqrt(daylit))
      .lerp(tmp.setHex(0x85b8f3), night).lerp(tmp.setHex(0x9cb9dc), storm * .78)
    light.groundLight.setHex(0xb2b5cd).lerp(tmp.setHex(0xdbded0), daylit)
      .lerp(tmp.setHex(0x5d7eaf), night).lerp(tmp.setHex(0x96b2c3), storm * .52)
    light.ambientIntensity = lerp(2.7, 2.04, daylit) * lerp(1, .6, night) * lerp(1, .87, storm)

    dusk.setHex(0xf6bc9b).lerp(tmp.setHex(0xffcdcd), morning)
    light.fogColor.copy(dusk).lerp(tmp.setHex(0xbde7f0), Math.sqrt(daylit))
      .lerp(tmp.setHex(0x284f7d), night).lerp(tmp.setHex(0x236281), night * magic * .43)
    dusk.setHex(0x799ba9).lerp(tmp.setHex(0x203a56), night)
    light.fogColor.lerp(dusk, storm)
    light.fogDensity = .00362 + .00021 * night + .0037 * storm * storm

    // Haze gradients are authored in display RGB. THREE lights/fog remain linear.
    uniforms.uHaze.value.copyLinearToSRGB(light.fogColor)
    uniforms.uDensity.value = light.fogDensity
    uniforms.uNight.value = night
    uniforms.uStorm.value = clamp(storm, 0, 1)
    uniforms.uTime.value = time
    uniforms.uMagic.value = clamp(magic, 0, 1)
    if (previous < 0 || time < previous || time - previous > .25) wind = time * (1 + 1.4 * storm)
    else wind += Math.min(time - previous, Math.max(dt, .05)) * (1 + 1.4 * storm)
    previous = time
    uniforms.uWind.value = wind
  }
  update({ day: .715, storm: 0, time: 0, magic: 0, dt: 0 })
  return { uniforms, light, update }
}

export type Ephemeris = ReturnType<typeof createEphemeris>

export const atmosphereDeclarations = /* glsl */`
uniform vec3 sunlightDir;
uniform vec3 moonDir;
uniform vec3 uHaze;
uniform float uTime;
uniform float uWind;
uniform float uNight;
uniform float uStorm;
uniform float uMagic;
uniform float uDisplay;
uniform float uDensity;
uniform sampler2D uBreeze;
uniform sampler2D uClouds;
const float tau = 6.2831853;
const float rad = .159154943;
float sq(float x) { return x*x; }
float sat(float x) { return clamp(x,0.,1.); }

float dayLight() { return smoothstep(.0,.47,sunlightDir.y); }
float duskLight() { return (1.-dayLight())*(1.-uNight); }

vec3 haze(vec3 ray) {
  float sunSide = max(0.,dot(sunlightDir,ray));
  float golden = duskLight() * pow(sunSide, 3.);
  vec3 tint = mix(vec3(1.,.69,.44), vec3(1.,.765,.64), smoothstep(.2, .94, sunlightDir.z));
  return mix(uHaze, tint, (1.-uStorm)*golden*.72);
}

// The negative sky hemisphere fills the last sliver beyond the finite water
// mesh. Use the identical grazing-angle tint on both sides of that boundary.
vec3 marineHaze(vec3 ray,vec3 deep) {
  return mix(haze(ray),deep,.186*smoothstep(.0,.027,-ray.y));
}

vec3 topSky(float y) {
  float daytime = dayLight();
  vec3 middle = mix(vec3(.278,.518,.723), vec3(.128,.643,.841), sqrt(daytime));
  vec3 zenith = mix(vec3(.11,.198,.452), vec3(.026,.295,.605), daytime);
  float violet = 1.-smoothstep(-.053,.096,sunlightDir.y);
  middle = mix(middle,vec3(.443,.336,.624),.56*violet);
  zenith = mix(zenith,vec3(.187,.128,.331),.71*violet);
  middle = mix(middle,vec3(.067,.156,.34),uNight);
  zenith = mix(zenith,vec3(.021,.032,.108),uNight);
  vec3 clear = mix(middle,zenith,smoothstep(.175,.94,y));
  return mix(clear,mix(vec3(.25,.35,.435),vec3(.072,.117,.18),uNight),uStorm);
}

// Shader colours are display-referred, but a linear output is also supported
// for a capture pass rendered to a THREE.WebGLRenderTarget.
vec4 outputColor(vec3 rgb) {
  vec3 dither = vec3(fract(52.982 * fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5)/255.;
  vec4 pixel=vec4(max(rgb+dither,vec3(0.)),1.);
  if (uDisplay>.5) return pixel;
  return linearToOutputTexel(sRGBTransferEOTF(pixel));
}
`
