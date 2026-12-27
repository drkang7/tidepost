import * as THREE from 'three'

// Each sky is a continuous panorama, so there are no cubemap seams and no
// network assets. A single seed also keeps the same weather from session to session.
export function seedRandom(seed: number) {
  return function next() {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
    return seed / 0x100000000
  }
}

export function makeTexture(data: Uint8Array, width: number, height: number, tileY: boolean, mip: boolean) {
  const t = new THREE.DataTexture(data, width, height)
  t.wrapS = THREE.RepeatWrapping
  t.wrapT = tileY ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping
  t.generateMipmaps = mip
  t.magFilter = THREE.LinearFilter
  t.minFilter = mip ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter
  t.needsUpdate = true
  return t
}

const ramp = (t: number) => t * t * (3 - 2 * t)
const byte = (t: number) => Math.round(Math.max(0, Math.min(255, t)))
const mix = (a: number, b: number, t: number) => a + t * (b - a)

/** RG = capillary slopes. B = broad value noise. A = short broken foam lines. */
export function makeBreeze() {
  const side = 256, n = side * side
  const random = seedRandom(428280)
  const data = new Uint8Array(n * 4)
  const height = new Float32Array(n), noise = new Float32Array(n), lattice = new Float32Array(n)
  const turb = new Float32Array(n)
  for (let i = 0; i < n; i++) lattice[i] = random() - .5

  function field(nx: number, nz: number, h: number, f: number, a: number) {
    let k = 0
    for (let y = 0; y < side; y++) {
      const z = y / side * nz, iz = Math.floor(z)
      const fz = ramp(z - iz)
      const r0 = iz * side, r1 = ((iz + 1) % nz) * side
      for (let x = 0; x < side; x++) {
        const q = x / side * nx, i0 = Math.floor(q), i1 = (i0 + 1) % nx
        const fx = ramp(q - i0)
        const v = mix(mix(lattice[r0 + i0], lattice[r0 + i1], fx),
          mix(lattice[r1 + i0], lattice[r1 + i1], fx), fz)
        height[k] += v * h
        noise[k] += v * f
        turb[k] += v * a
        k++
      }
    }
  }

  field(5, 5, 0, .72, 0)
  field(11, 10, .32, .42, 0)
  field(15, 24, .87, .24, .35)
  field(33, 45, .51, .14, .51)
  field(61, 88, .22, .078, .28)
  field(127, 126, .089, .036, .11)
  for (let i = 0; i < n; i++) {
    const row = i & ~255
    data[i * 4] = byte(127.5 + 412 * (height[row | ((i + 1) & 255)] - height[row | ((i - 1) & 255)]))
    data[i * 4 + 1] = byte(127.5 + 412 * (height[(i + side) & (n - 1)] - height[(i - side) & (n - 1)]))
    data[i * 4 + 2] = byte(127.5 + noise[i] * 221)
    data[i * 4 + 3] = byte(255 - 1490 * Math.abs(turb[i]))
  }
  const result = makeTexture(data, side, side, true, true)
  result.name = 'Tidepost · salt wind'
  return result
}

/**
 * Short waves have a dominant wind direction and a weaker cross sea. Bake a
 * periodic sum of 32 travelling modes once, storing their slopes and curvature.
 * Integer frequencies keep the tile seamless in every channel and mip level.
 */
export function makeRipples() {
  const w=256
  const data=new Uint8Array(w*w*4)
  const waves=new Float32Array(data.length)
  const random=seedRandom(3314831)
  const norm=[0,0,0,0]
  for (let j=0;j<32;j++) {
    const direction=(j%4===0?1.964:.319)+(.5-random())*.98
    const k=6+46*(j/32)**1.2
    const kx=Math.round(Math.sin(direction)*k), kz=Math.round(Math.cos(direction)*k)
    const phase=random()*Math.PI*2
    const tx=kx*Math.PI*2/w, tz=kz*Math.PI*2/w
    const c=Math.cos(tx), s=Math.sin(tx)
    const amp=(.317+.682*random())/k
    const ax=amp*kx, az=amp*kz, curl=amp*k*k
    norm[0]+=ax*ax
    norm[1]+=az*az
    norm[2]+=amp*amp
    norm[3]+=curl*curl
    let i=0
    for (let y=0;y<w;y++) {
      let u=Math.cos(phase+y*tz),v=Math.sin(phase+y*tz)
      for (let x=0;x<w;x++) {
        waves[i++]+=ax*u
        waves[i++]+=az*u
        waves[i++]+=amp*v
        waves[i++]+=curl*v
        const next=u*c-v*s
        v=u*s+v*c
        u=next
      }
    }
  }
  const scales=norm.map(x=>57/Math.sqrt(.5*x))
  for (let i=0;i<data.length;i++) data[i]=byte(127.5+scales[i%4]*waves[i])
  const tex=makeTexture(data,w,w,true,true)
  tex.name='Tidepost · capillary waves'
  return tex
}

/**
 * A height field of overlapping soft ellipsoids forms an angular atlas of
 * cumulus banks. We store the slopes, thickness and coverage, not the colour.
 * Sunside, warm rim and shadow colours are calculated each frame.
 */
export function makeClouds() {
  const w = 2048, h = 288, n = w * h
  const data = new Uint8Array(n * 4)
  const depth = new Float32Array(n), relative = new Float32Array(n)
  const random = seedRandom(824577)
  const detail = seedRandom(1487287)
  const randomAround = () => random() * 2 - 1
  function daub(cx: number, cy: number, rx: number, ry: number, rz: number,
    z0: number, floor: number, top: number, softness: number) {
    const start = Math.max(0, Math.floor(cy - ry)), end = Math.min(h, Math.ceil(cy + ry))
    for (let y = start; y < end; y++) {
      const ny = (y - cy) / ry
      const edge = Math.max(.001, 1 - ny * ny)
      const cut = Math.min(1, (y - floor + 5) * .22)
      if (cut <= 0) continue
      const width = rx * Math.sqrt(edge)
      for (let x = Math.floor(cx - width); x <= cx + width; x++) {
        const nx = (x - cx) / rx
        const shell = edge - nx * nx
        if (shell < 0) continue
        const index = y * w + (x & (w - 1))
        const d = Math.sqrt(shell)
        const front = cut * (z0 * Math.min(1, shell * 7) + rz * d)
        const old = depth[index]
        const blend = Math.max(0, 1 - Math.abs(front - old) / softness)
        const added = Math.max(front, old) + .25 * softness * blend * blend
        if (added > old) {
          depth[index] = added
          const altitude = (y - floor) / (top - floor)
          const r = altitude * .83 + Math.min(1, front / 32) * .17
          relative[index] = mix(relative[index], r, (added - old) / Math.max(.001, added))
        }
      }
    }
  }
  function bank(cx: number, floor: number, halfWidth: number, rise: number) {
    const top = floor + rise
    const count = 7 + Math.floor(random() * 6)
    const peak = randomAround() * .26
    for (let i = 0; i < count; i++) {
      const p = (i + .22 * randomAround()) / (count - 1) * 2 - 1
      const centre = Math.exp(-3.55 * (p - peak) ** 2)
      const x = cx + halfWidth * p
      const height = (.18 + .82 * centre) * rise * (.76 + .34 * random())
      const width = Math.min(halfWidth * .33, (height * .52 + halfWidth * .1)) * (.65 + random() * .53)
      const y = floor + height * .41
      const base = floor + Math.abs(p) * rise * .043 + randomAround() * 1.8
      const z = Math.max(1, width) * (.62 + random() * .4)
      daub(x, y, width, height * .60, z, random() * 2, base, top, 2)
      if (height > 17) {
        // A cap and little rising curls keep the main anvils from reading
        // as a row of ellipses. Their light side moves with the sun.
        const r = Math.min(height*.34,width*.66)
        const crestY = y+height*.548
        const capX = x + (detail()-.5)*width*.63
        daub(capX,crestY-r*.43,r*1.13,r*.91,r*.91,z*.31,base,top,2.3)
        const curls = 7 + Math.floor(detail()*5)
        for (let j=0;j<curls;j++) {
          const theta=(j+detail()*.65)*Math.PI/curls
          const rad=r*(.136+detail()*.368)
          const px=capX+Math.cos(theta)*r*(.89+detail()*.13)
          const py=crestY-r*.51+Math.sin(theta)*r*(.66+.139*detail())
          daub(px,py,rad*1.05,rad*.9,rad,z*(.16+.39*detail()),base,top,1.95)
        }
        for (let j=0;j<5;j++) {
          const px=x+width*(detail()-.5)*1.66
          const py=y+height*(detail()-.28)*.51
          const r0=(.203+detail()*.465)*r
          daub(px,py,r0*1.13,r0,r0*.92,z*.88,base,top,1.5)
        }
      }
      for (let j = 0; j < 6; j++) {
        const a = j * .56 + random() * .5
        const r = .14 + random() * .45
        const px = x + Math.cos(a) * width * (.56 + .21 * random())
        const py = y + Math.sin(a) * height * (.29 + .23 * random())
        const sz = width * r
        daub(px, py, sz, Math.min(sz, r * height * .69), z * r, z * .15, base, top, 1.2)
      }
      daub(x + randomAround() * width * .5, floor + height * .21,
        width * (.55 + random() * .44), height * (.15 + .21 * random()), z * .77, z * .53, base, top, 1.5)
    }
  }

  // The gap around +17 degrees azimuth frames the setting sun.
  for (const [x, y, w, h] of [
    [-9, 7, 98, 41], [135, 4, 62, 27], [244, 20, 95, 93], [389, 6, 48, 36],
    [501, 18, 75, 55], [664, 5, 126, 42], [791, 64, 38, 17], [837, 8, 57, 32],
    [908, 23, 87, 69], [1025, 7, 54, 31], [1102, 12, 42, 14], [1241, 20, 91, 117],
    [1333, 5, 97, 68], [1466, 10, 46, 17], [1598, 23, 120, 90], [1767, 4, 69, 33],
    [1918, 17, 55, 52]
  ]) bank(x, y, w, h)
  for (let i = 0; i < 61; i++) {
    const x = random() * w, y = 26 + random() * 134
    if (Math.abs(x - 1119) < 47 && Math.abs(y - 69) < 22) continue
    const length = 10 + random() * 61
    if (random() < .28) bank(x, y, length, length * (.12 + .22 * random()))
    else {
      // Frayed sheets below the long cirrus, peeled away from the banks.
      const slope=(detail()-.5)*.25
      for (let j=0;j<9;j++) {
        const t=(j-4)*.25
        const width=(.12+.21*detail())*length
        const height=1.13+(.017+.063*detail())*length*(1-.81*Math.abs(t))
        const offset=t*length*.89
        const cy=y+offset*slope+(detail()-.5)*3.21
        daub(x+offset,cy,width,height,height*1.21,1,cy-height,cy+height,.53)
      }
    }
  }
  // Light penetrates between columns. A second, half-size atlas stores three
  // horizon directions for a coarse self-shadow and the optical thickness.
  // Re-lighting these fields per frame is inexpensive even on integrated GPUs.
  const ao = new Uint8Array(n)
  const steps=[2,5,11,22,41]
  for (let y=0; y<h; y+=2) {
    for (let x=0;x<w;x+=2) {
      const i=y*w+x, z=depth[i]
      if (z<=.01) continue
      let left=0,right=0,over=0
      for (let s=0;s<steps.length;s++) {
        const k=steps[s]
        if (y+k>=h) break
        const row=(y+(k>>1))*w
        const falloff=1/(k+3.8)
        left=Math.max(left,(depth[row+((x-k)&(w-1))]-z)*falloff)
        right=Math.max(right,(depth[row+((x+k)&(w-1))]-z)*falloff)
        over=Math.max(over,(depth[i+k*w]-z)*falloff)
      }
      const j=y*w+2*x
      ao[j]=byte(left*151)
      ao[j+1]=byte(right*151)
      ao[j+2]=byte(over*156)
      ao[j+3]=byte(255*(1-Math.exp(-z*.061)))
    }
  }
  for (let y = 0; y < h; y++) {
    const line = y * w
    for (let x = 0; x < w; x++) {
      const i = line + x, j = i * 4
      const dx = depth[line | ((x - 1) & (w - 1))] - depth[line | ((x + 1) & (w - 1))]
      const dy = depth[Math.max(0, i - w)] - depth[Math.min(n - 1, i + w)]
      const k = 121 / Math.sqrt(dx * dx + dy * dy + 4)
      data[j] = byte(127 + dx * k)
      data[j + 1] = byte(127 + dy * k)
      data[j + 2] = byte(relative[i] * 255)
      data[j + 3] = byte(depth[i] * 63)
    }
  }
  const t = makeTexture(data, w, h, false, true)
  t.name = 'Tidepost · scalloped cumulus'
  const lighting=makeTexture(ao,w/2,h/2,false,true)
  lighting.name='Tidepost · cloud shadow and optical depth'
  return { clouds:t, lighting }
}

/** Receding cordillera, folded hills, wooded capes and weathered sea stacks. */
export function makeRidges() {
  const width = 4096
  const random = seedRandom(7156112)
  const detail = seedRandom(50281)
  const pixels = new Uint8Array(width * 4)
  for (let layer = 0; layer < 4; layer++) {
    const heights = new Float32Array(width)
    for (let octave = 0; octave < 9; octave++) {
      const cells = 11 * 2 ** octave
      const granules = Array.from({ length: cells }, () => random() - .5)
      const amplitude = 214 * Math.pow(.572, octave)
      for (let x = 0; x < width; x++) {
        const u = x / width * cells
        const i = Math.floor(u)
        const t=mix(ramp(u-i),u-i,layer<2?.58:.32)
        heights[x] += amplitude * mix(granules[i], granules[(i + 1) % cells], t)
      }
    }
    for (let x = 0; x < width; x++) {
      const az=x*.5
      const bay = Math.exp(-Math.pow((az - 1119) / 74, 2))
      const broken=1+.11*Math.cos(az*.00306796*7+layer*.85)
      let silhouette = (heights[x] + 85 - layer * 46) * (1 - .65 * bay)*broken
      if (layer===3) silhouette=-10
      pixels[x * 4 + layer] = byte(silhouette)
    }
  }
  function peak(layer: number,centre: number,rise: number,left: number,right: number, power: number) {
    for (let i=Math.floor((centre-left)*2);i<(centre+right)*2;i++) {
      const x=i*.5-centre
      const d=Math.max(0,1-Math.abs(x<0?x/left:x/right)**power)
      const ridge=1+.027*Math.sin(.41*x+.761*centre)+.023*Math.cos(x*.644-centre)
      const h=d*rise*ridge*(.972+.056*detail())
      const index=(i&(width-1))*4+layer
      pixels[index]=byte(Math.max(h,pixels[index]))
    }
  }
  for (let group=0;group<16;group++) {
    const centre=(group*141+detail()*92)%2048
    if (Math.abs(centre-1119)<80) continue
    const top=75+detail()*105
    for (let j=0;j<5;j++) {
      const off=(j-2)*13+8*detail()
      peak(0,centre+off,top*(1-Math.abs(off)*.012),32+detail()*33,21+detail()*38,.81)
    }
  }
  for (const [cx,top,left,right] of [
    [38,79,54,13],[241,117,34,18],[488,72,38,13],[677,97,10,60],
    [840,82,51,9],[987,87,20,34],[1043,36,13,32],[1199,74,22,29],
    [1350,103,42,10],[1572,77,52,19],[1829,126,48,27]
  ]) {
    peak(2,cx,top,left,right,1.41)
    for (let j=0;j<8;j++) {
      const t=detail()*1.87-.93
      const x=cx+t*(t<0?left:right)
      peak(2,x,(1-.72*Math.abs(t))*top*(.91+detail()*.43),6+detail()*10,8+detail()*18,1.17)
    }
  }
  for (const [cx,top] of [
    [84,62],[230,114],[414,84],[615,66],[759,102],[993,59],[1073,31],[1236,46],
    [1399,82],[1518,56],[1623,92],[1756,119],[1992,83]
  ]) {
    peak(3,cx,top*.323,21,27,.96)
    for (let i=0;i<6;i++) {
      const x=cx+(detail()-.5)*31
      const shape=detail()
      peak(3,x,top*(.25+.77*detail()),2.1+shape*7,6.6-shape*4,2+3.6*detail())
    }
  }
  const t = makeTexture(pixels, width, 1, false, false)
  t.name = 'Tidepost · hazy capes'
  return t
}
