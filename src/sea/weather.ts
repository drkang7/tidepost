import * as THREE from 'three'
import type { EnvironmentFrame, Quality } from '../contracts'
import { seedRandom } from './atlas'
import { swellsGLSL } from './waves'

type Uniforms = Record<string,THREE.IUniform>
const { smoothstep } = THREE.MathUtils
const colour = /* glsl */`
vec4 weatherOutput(vec3 rgb, float alpha) {
  return linearToOutputTexel(sRGBTransferEOTF(vec4(rgb,alpha)));
}`

/** Small ballistic droplets detach from the hull in world coordinates. */
function createSpray(shared: Uniforms, wave: (x: number,z: number)=>number) {
  const count = 720
  const random = seedRandom(551828)
  const xyz = new THREE.BufferAttribute(new Float32Array(count*3),3).setUsage(THREE.DynamicDrawUsage)
  const sizes = new THREE.BufferAttribute(new Float32Array(count*2),2).setUsage(THREE.DynamicDrawUsage)
  const geom = new THREE.BufferGeometry()
  geom.setAttribute('position',xyz)
  geom.setAttribute('drop',sizes)
  geom.setDrawRange(0,0)
  const mat = new THREE.ShaderMaterial({
    name: 'Tidepost · spindrift', uniforms: shared, depthWrite: false,
    transparent: true, toneMapped: false,
    vertexShader: /* glsl */`
      attribute vec2 drop;
      uniform float uScreenY;
      varying float vBrightness;
      void main(){
        vec4 eye=viewMatrix*vec4(position,1.);
        gl_Position=projectionMatrix*eye;
        float lens=.5*uScreenY*projectionMatrix[1].y;
        float px=drop.x*lens/max(.15,-eye.z);
        gl_PointSize=clamp(px,1.27,19.);
        vBrightness=drop.y*smoothstep(.07,.92,px);
      }
    `,
    fragmentShader: /* glsl */`
      uniform float uNight;
      uniform float uMagic;
      uniform vec4 uRare;
      varying float vBrightness;
      ${colour}
      void main(){
        float d=length(gl_PointCoord-.5);
        float alpha=1.-smoothstep(.11,.48,d);
        vec3 salt=mix(vec3(.967,.999,1.),vec3(.304,.64,.78),uNight);
        salt=mix(salt,vec3(.38,1.,1.),max(uNight*uMagic,uRare.w));
        gl_FragColor=weatherOutput(salt,vBrightness*alpha);
      }
    `
  })
  const mesh = new THREE.Points(geom,mat)
  mesh.name = 'Tidepost · bow spray'
  mesh.frustumCulled = false
  mesh.renderOrder = 18
  mesh.visible = false

  const drops = Array.from({length:count}, () => ({
    x:0, y:0, z:0, vx:0, vy:0, vz:0, size:0, age:0, life:0, opacity:0
  }))
  let next = 0, fraction = 0
  let px = 0, pz = 0, pt = -1000
  function update(f: EnvironmentFrame, quality: Quality) {
    const { time, yaw, speed, storm, boat } = f
    const jump = time - pt
    const dx = boat.x-px, dz = boat.z-pz
    if (jump === 0 && dx*dx+dz*dz<.001) return
    const reset = jump < 0 || jump > .48 || dx*dx+dz*dz > 36
    const dt = reset ? .72 : jump
    const fixed = !reset && dx*dx+dz*dz < (.43*speed*dt)**2
    const sin = Math.sin(yaw), cos = Math.cos(yaw)
    const v = Math.abs(speed)
    const intensity = smoothstep(v,.59,12)
    const side = Math.sign(speed)
    const budget = quality === 'low' ? 233 : quality === 'medium' ? 491 : 810
    const burst = .79+.14*Math.sin(time*6.9)+.07*Math.sin(time*11.8+3.1)
    fraction += dt*budget*burst*smoothstep(v,.55,5.25)*(.44+.56*intensity)
    const births = Math.floor(fraction)
    fraction -= births
    for (let i=0; i<count; i++) {
      const p=drops[i]
      if (reset) p.life=0
      else if (p.life>p.age) {
        p.age += dt
        if (fixed) {
          p.x+=sin*speed*dt+dx
          p.z+=cos*speed*dt+dz
        }
      }
    }
    for (let i=0; i<births; i++) {
      const p=drops[next]
      next=(next+1)%count
      const edge = random()<.5 ? -1 : 1
      const prop = random()<.263
      const gauge = random()
      const age = (i+random())*dt/births
      const offset = side*(prop ? 3.04+random()*.38 : -2.97+random()*.99)
      const abeam = edge*(prop ? .43+random()*.71 : .72+random()*.22)
      const lateral = edge*(.62+v*.14+(.82+v*.086)*random())*(prop ? .64 : 1)
      const axial = speed*(prop ? .076+random()*.22 : -.06-random()*.32)
      const sourceX = boat.x + (reset || fixed ? sin*speed*age : -dx*age/dt)
      const sourceZ = boat.z + (reset || fixed ? cos*speed*age : -dz*age/dt)
      p.x = sourceX + sin*offset + cos*abeam
      p.z = sourceZ + cos*offset - sin*abeam
      p.y = wave(p.x,p.z) + .052
      p.vx = axial*sin + lateral*cos + storm*.89
      p.vz = axial*cos - lateral*sin + storm*.42
      const vertical = .79+intensity*.86 + gauge*(1.42+intensity*1.26)
      p.vy = (prop ? .72 : 1)*vertical
      p.size = (.051+random()*.106)*(1-.61*gauge)*(.81+.42*intensity)
      p.age = age
      p.life = Math.min(.93,p.vy/4.9+.084)
      p.opacity = .56+.43*random()
    }
    let n = 0
    for (let i=0; i<count; i++) {
      const p=drops[i]
      const t=p.age
      if (t>=p.life) continue
      const horizontal=t*(1-.19*t)
      const y=p.y+t*(p.vy-4.905*t)
      const alpha=p.opacity*(1-smoothstep(t/p.life,.48,1))
      xyz.setXYZ(n,p.x+p.vx*horizontal,y,p.z+p.vz*horizontal)
      sizes.setXY(n,p.size,alpha)
      n++
    }
    px = boat.x
    pz = boat.z
    pt = time
    mesh.visible = n>0
    if (n > 0) {
      geom.setDrawRange(0,n)
      xyz.needsUpdate = sizes.needsUpdate = true
    }
  }
  return { mesh, update, hide() { mesh.visible=false; pt=-1000 } }
}

/**
 * Rain streaks wrap in a box following the camera. They use projected 3-D
 * velocities, so their angle changes while turning. A narrow quad gives a
 * more stable sub-pixel streak than the platform line-width implementation.
 */
function createRain(shared: Uniforms) {
  const count=4992
  const random=seedRandom(640992)
  const seeds=new Float32Array(count*4)
  for (let i=0;i<seeds.length;i++) seeds[i]=random()
  const geom = new THREE.InstancedBufferGeometry()
  geom.setAttribute('position',new THREE.Float32BufferAttribute([-1,0,0, 1,0,0, -1,1,0, 1,1,0],3))
  geom.setAttribute('rainSeed',new THREE.InstancedBufferAttribute(seeds,4))
  geom.setIndex([0,1,2, 2,1,3])
  const mat = new THREE.ShaderMaterial({
    name: 'Tidepost · rain', uniforms: shared, transparent: true, depthWrite: false,
    toneMapped: false, side: THREE.DoubleSide, forceSinglePass: true,
    vertexShader: /* glsl */`
      attribute vec4 rainSeed;
      uniform float uTime;
      uniform float uStorm;
      uniform float uScreenY;
      varying float vAlpha;
      varying vec2 vCoord;
      void main() {
        vec3 velocity=vec3(4.16+uStorm*3.71,-17.8-rainSeed.w*5.7,3.2);
        vec3 box=vec3(38.,20.,38.);
        vec3 seed=rainSeed.xyz*box+velocity*uTime;
        vec3 local=mod(seed-cameraPosition+.5*box,box)-.5*box;
        vec3 p=cameraPosition+local;
        float fade=(1.-smoothstep(11.,18.,length(local.xz)))*(1.-smoothstep(7.,10.,abs(local.y)));
        vec4 eye=viewMatrix*vec4(p,1.);
        vec3 v=mat3(viewMatrix)*velocity;
        float shutter=.012+.023*rainSeed.w;
        float depth=max(.07,-eye.z);
        vec2 along=normalize(v.xy*depth+eye.xy*v.z+vec2(.0001));
        vec2 normal=vec2(-along.y,along.x);
        float px=(1.29+.42*rainSeed.w);
        float width=max(.008,px*depth/(projectionMatrix[1][1]*uScreenY));
        eye.xyz+=v*(position.y-.5)*shutter;
        eye.xy+=normal*position.x*width;
        vCoord=position.xy;
        gl_Position=projectionMatrix*eye;
        vAlpha=fade*smoothstep(.79,3.7,depth)*smoothstep(-.21,.19,p.y)
           *(.11+.237*rainSeed.w)*smoothstep(.08,.82,uStorm);
      }
    `,
    fragmentShader: /* glsl */`
      varying float vAlpha;
      varying vec2 vCoord;
      uniform float uNight;
      ${colour}
      void main(){
        float radial=1.-abs(vCoord.x);
        float lengthFade=1.-smoothstep(.19,.5,abs(vCoord.y-.5));
        vec3 tint=mix(vec3(.854,.93,.981),vec3(.54,.736,.896),uNight);
        gl_FragColor=weatherOutput(tint,radial*lengthFade*vAlpha);
      }
    `
  })
  const mesh = new THREE.Mesh(geom,mat)
  mesh.name = 'Tidepost · rain sheets'
  mesh.frustumCulled=false
  mesh.renderOrder=23
  mesh.visible=false
  function update(f: EnvironmentFrame,q: Quality) {
    mesh.visible=f.storm>.08
    const budget=q==='low'?1170:q==='medium'?2900:count
    geom.instanceCount=Math.round(budget*(.24+.76*f.storm))
  }
  return { mesh, update }
}

/** Airborne motes follow a tidal swell, then fade before wrapping. */
function createPlankton(shared: Uniforms) {
  const count=1416
  const random=seedRandom(314958)
  const sites=new Float32Array(count*3)
  for (let i=0;i<sites.length;i++) sites[i]=random()
  const geom=new THREE.BufferGeometry()
  geom.setAttribute('position',new THREE.BufferAttribute(sites,3))
  const mat = new THREE.ShaderMaterial({
    name: 'Tidepost · sea fire', uniforms: shared,
    transparent: true, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */`
      uniform float uTime;
      uniform float uStorm;
      uniform float uScreenY;
      uniform float uMagic;
      uniform float uNight;
      uniform vec4 uRare;
      varying float vLife;
      varying float vShade;
      ${swellsGLSL}
      void main(){
        float s=position.z;
        float power=max(uRare.w,uMagic*uNight);
        vec2 zone=vec2(56.,56.);
        vec2 bias=mod(position.xy*zone-cameraPosition.xz+.5*zone,zone)-.5*zone;
        vec2 p=bias+cameraPosition.xz;
        float life=fract(uTime*(.071+.18*s)+s*71.48);
        p+=vec2(sin(life*4.+s*235.),cos(life*3.+s*47.))*.39;
        float bob=surface(p).x;
        float lift=life*(.29+power*s*s*2.22);
        float fade=1.-smoothstep(16.,27.,length(bias));
        vec4 world=vec4(p.x,bob+.076+lift,p.y,1.);
        vec4 eye=viewMatrix*world;
        gl_Position=projectionMatrix*eye;
        float depth=max(.1,-eye.z);
        float px=projectionMatrix[1].y*uScreenY*(.061+.076*s)/depth;
        gl_PointSize=clamp(px,1.33,23.);
        vLife=smoothstep(.015,.19,life)*(1.-smoothstep(.33,.989,life))*fade;
        vLife*=smoothstep(.39,2.24,depth)*(.61+.39*sin(uTime*4.9+s*74.4));
        vLife*=power*(.48+.5*s)*(1.-.77*uStorm);
        vShade=s;
      }
    `,
    fragmentShader: /* glsl */`
      varying float vLife;
      varying float vShade;
      ${colour}
      void main() {
        vec2 uv=gl_PointCoord-.5;
        float r=length(uv);
        float core=1.-smoothstep(.0,.137,r);
        float halo=.33*exp(-r*5.78)*(1.-smoothstep(.37,.5,r));
        vec3 tint=mix(vec3(.095,.429,.978),vec3(.377,1.,.971),vShade);
        gl_FragColor=weatherOutput(tint,(core+halo)*vLife);
      }
    `
  })
  const mesh = new THREE.Points(geom,mat)
  mesh.name='Tidepost · rising plankton'
  mesh.frustumCulled=false
  mesh.renderOrder=19
  mesh.visible=false
  function update(_f: EnvironmentFrame,q: Quality) {
    const threshold=Math.max(shared.uRare.value.w,shared.uNight.value*shared.uMagic.value)
    mesh.visible=threshold>.015
    const max=q==='low'?394:q==='medium'?932:count
    geom.setDrawRange(0,Math.round(max*(.41+.59*threshold)))
  }
  return { mesh, update }
}

/** Small short-lived points of reflected light align with the moving crests. */
function createGlints(shared: Uniforms) {
  const count=3264
  const random=seedRandom(131918)
  const sites=new Float32Array(count*3)
  for (let i=0;i<sites.length;i++) sites[i]=random()
  const geom=new THREE.BufferGeometry()
  geom.setAttribute('position',new THREE.BufferAttribute(sites,3))
  const mat = new THREE.ShaderMaterial({
    name:'Tidepost · facets', uniforms:shared,
    transparent:true, depthWrite:false, toneMapped:false, blending:THREE.AdditiveBlending,
    vertexShader: /* glsl */`
      uniform vec3 sunlightDir;
      uniform vec3 moonDir;
      uniform float uTime;
      uniform float uStorm;
      uniform float uNight;
      uniform float uScreenY;
      varying float vLight;
      varying float vShape;
      ${swellsGLSL}
      void main() {
        float seed=position.z;
        float fringe=step(.20,seed);
        float width=mix(46.,146.,fringe);
        vec2 local=mod(position.xy*width-cameraPosition.xz+width*.5,width)-width*.5;
        float dist=length(local);
        vec2 p=cameraPosition.xz+local;
        vec3 wave=surface(p);
        vec3 world=vec3(p.x,wave.x+.027+.044*fringe,p.y);
        vec3 ray=normalize(world-cameraPosition);
        vec3 key=mix(sunlightDir,moonDir,uNight);
        float look=max(.0,dot(ray,key));
        float sparkle=max(.0,sin(uTime*(1.9+seed*2.3)+seed*2381.23+wave.y*3.));
        float blink=pow(sparkle,23.);
        float crest=smoothstep(-.073,.186,wave.x);
        float edge=(1.-smoothstep(.29,.497,dist/width))*smoothstep(1.67,6.83,dist);
        float energy=(.62+.77*look)*(.15+.85*crest);
        vLight=energy*edge*blink*(1.-.849*uNight)*(1.-uStorm)*1.17;
        vec4 eye=viewMatrix*vec4(world,1.);
        gl_Position=projectionMatrix*eye;
        vShape=fract(seed*94.153);
        float lens=uScreenY*projectionMatrix[1][1]*.5;
        float size=lens*(.068+.29*vShape*vShape)/(5.2+dist*.32);
        gl_PointSize=clamp(size*(.62+.45*blink),2.,27.);
        if (vLight<.012) gl_Position=vec4(2.,2.,2.,1.);
      }
    `,
    fragmentShader: /* glsl */`
      varying float vLight;
      varying float vShape;
      uniform float uNight;
      ${colour}
      void main() {
        vec2 uv=abs(gl_PointCoord-.5);
        float bead=1.-smoothstep(.013,.16,length(uv*vec2(.63,1.)));
        float h=(1.-smoothstep(.0,.5,uv.x))*exp(-uv.y*34.);
        float v=(1.-smoothstep(.0,.40,uv.y))*exp(-uv.x*44.);
        float alpha=bead+.46*h+.41*v*vShape;
        vec3 tint=mix(vec3(1.,.988,.827),vec3(.412,.853,1.),uNight);
        gl_FragColor=weatherOutput(tint,vLight*alpha);
      }
    `
  })
  const mesh=new THREE.Points(geom,mat)
  mesh.name='Tidepost · sea glints'
  mesh.frustumCulled=false
  mesh.visible=false
  mesh.renderOrder=16
  function update(f: EnvironmentFrame,q: Quality) {
    mesh.visible=f.storm<.97
    geom.setDrawRange(0,q==='low'?1040:q==='medium'?2064:count)
  }
  return { mesh, update }
}

export function createWeather(shared: Uniforms, wave: (x: number,z: number)=>number) {
  const u = { ...shared, uScreenY: { value: 768 } }
  const spray=createSpray(u,wave), rain=createRain(u), fireflies=createPlankton(u)
  const glints=createGlints(u)
  const passes=[spray,rain,fireflies,glints]
  const v = new THREE.Vector2()
  function configure(renderer: THREE.WebGLRenderer) {
    const target=renderer.getRenderTarget()
    u.uScreenY.value=target?target.height:renderer.getDrawingBufferSize(v).y
  }
  return {
    nodes: passes.map(p=>p.mesh),
    screenY:u.uScreenY,
    configure,
    update(f: EnvironmentFrame,quality: Quality,showHull: boolean) {
      if (showHull) spray.update(f,quality)
      else spray.hide()
      rain.update(f,quality)
      fireflies.update(f,quality)
      glints.update(f,quality)
    },
    dispose() {
      for (const pass of passes) {
        pass.mesh.geometry.dispose()
        pass.mesh.material.dispose()
      }
    }
  }
}
