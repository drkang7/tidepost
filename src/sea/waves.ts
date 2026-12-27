/**
 * The camera-centred mesh and buoyancy queries use these exact same swells.
 * Small ripples in the fragment shader change reflection only.
 */
const swells = [
  // kx, kz, angular velocity, amplitude, phase
  [.311, .166, 1.65, .135, 1.4],
  [-.189, .440, 2.02, .076, 3.0],
  [.667, -.243, 2.31, .052, 0.0],
  [-.417, .988, 2.92, .033, 1.0],
  [.475, 1.417, 3.69, .023, 2.0]
] as const

export class Tide {
  private phases = new Float64Array(swells.length)
  private scale = 1

  update(time: number, storm: number) {
    this.scale = 1 + storm * 1.42
    for (let i = 0; i < swells.length; i++) {
      const [,, rate,, phase] = swells[i]
      this.phases[i] = (phase - rate * time) % (Math.PI * 2)
    }
  }

  sample = (x: number, z: number) => {
    let height = 0
    for (let i = 0; i < swells.length; i++) {
      const [kx,kz,,amp] = swells[i]
      height += amp * Math.sin(kx * x + kz * z + this.phases[i])
    }
    return this.scale * height
  }
}

export const swellsGLSL = /* glsl */`
vec3 surface(vec2 p) {
  vec3 result = vec3(0.);
  float phase;
  ${swells.map(([x,z,rate,a,phase]) => `
  phase = dot(p,vec2(${x},${z})) + ${phase.toFixed(3)} - ${rate}*uTime;
  result += ${a} * vec3(sin(phase),cos(phase)*vec2(${x},${z}));`).join('')}
  return result * (1. + 1.42*uStorm);
}
`
