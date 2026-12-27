import {recoverTextures} from '../view/recovery'
import {
  BufferGeometry, Color, Data3DTexture, Group, LinearFilter, LinearMipmapLinearFilter, RedFormat, Vector3,
} from 'three'
import type { Quality } from '../contracts'
import { enamel, type Paint } from './model'

const brass=new Set([0xe89c45,0xffcc73,0xffbf35,0xf6ac4c])
const wood=new Set([0xb76937,0xcf9057,0xc77e48,0xd58d50,0xca844f,0xd79a63,0x653c28,0x86472d,0xbb7642,0xde9658])
const hard=new Set([0x172534,0xfff5de,0x1e6173,0xb2dcd8,0x4f9ea8,0xff5329])
export function surfaceFinish(p:Paint|Color) {
  if(typeof p==='string')return p==='badge'?3:p==='sash'||p==='sail'?0:1
  if(typeof p!=='number')return 0
  if(brass.has(p))return 3
  if(wood.has(p))return 2
  if(hard.has(p))return 1
  return 0
}

/** A light occupancy field for the static portion of the boat. The pitched
 * hull and all of its fittings move together, so a small local volume also
 * works in mirrors, pause mode, the dry dock and every lighting condition.
 * Only surface intersections are marked. Filtered mip levels give us three
 * contact scales without a depth pre-pass or a full-screen AO pass. */
function occlusionField(geometry:BufferGeometry,q:Quality) {
  const density=q==='high'?20:16
  const nx=4*density,ny=6*density,nz=8*density
  const grid=new Uint8Array(nx*ny*nz)
  const pos=geometry.getAttribute('position').array
  const index=geometry.getIndex()!.array
  const row=nx*ny
  const coords=new Float32Array(pos.length)
  for(let i=0;i<pos.length;i+=3) {
    coords[i]=(pos[i]+2)*density
    coords[i+1]=(pos[i+1]+1)*density
    coords[i+2]=(pos[i+2]+4)*density
  }
  for(let i=0;i<index.length;i+=3) {
    const a=index[i]*3,b=index[i+1]*3,c=index[i+2]*3
    const x=coords[a],y=coords[a+1],z=coords[a+2]
    const dx=coords[b]-x,dy=coords[b+1]-y,dz=coords[b+2]-z
    const ex=coords[c]-x,ey=coords[c+1]-y,ez=coords[c+2]-z
    const length=Math.sqrt(dx*dx+dy*dy+dz*dz)
    const m=Math.sqrt(ex*ex+ey*ey+ez*ez)
    const n=Math.sqrt((dx-ex)**2+(dy-ey)**2+(dz-ez)**2)
    const ax=dy*ez-dz*ey,ay=dz*ex-dx*ez,az=dx*ey-dy*ex
    const area=Math.sqrt(ax*ax+ay*ay+az*az)
    if(area<.00012)continue
    const weight=Math.min(255,62+area*186)|0
    const rows=Math.max(1,Math.ceil(Math.max(m,n)*1.23))
    for(let j=0;j<=rows;j++) {
      const t=j/rows
      const steps=Math.max(1,Math.ceil((1-t)*length*1.23))
      const xx=x+ex*t,yy=y+ey*t,zz=z+ez*t
      const stride=(1-t)/steps
      for(let k=0;k<=steps;k++){
        const u=k*stride
        const hit=((xx+dx*u)|0)+((yy+dy*u)|0)*nx+((zz+dz*u)|0)*row
        if(grid[hit]<weight)grid[hit]=weight
      }
    }
  }
  const texture=new Data3DTexture(grid,nx,ny,nz)
  texture.name='邮船 · 局部遮蔽'
  texture.format=RedFormat
  texture.generateMipmaps=true
  texture.minFilter=LinearMipmapLinearFilter
  texture.magFilter=LinearFilter
  texture.needsUpdate=true
  return {texture,density}
}

const shipVertex=/* glsl */`
  attribute float finish;
  varying vec3 vYard;
  varying vec3 vYardN;
  varying float vFinish;
`
const shipFragment=/* glsl */`
  varying vec3 vYard;
  varying vec3 vYardN;
  varying float vFinish;
  uniform float uWatch;
  uniform float uDark;
  uniform float uThrow;
  #ifdef TIDE_LOCAL_VOLUME
    uniform highp sampler3D uHull;
    uniform float uVoxel;
  #endif
  float yardNoise(vec2 p) {
    vec3 a=fract(p.xyx*vec3(.1031,.11369,.13787));
    a+=dot(a,a.yzx+19.19);
    return fract((a.x+a.y)*a.z);
  }
  float varnish(vec3 p,vec3 n) {
    vec2 q=abs(n.y)>.63?vec2(p.x,p.z):vec2(p.y,p.z+p.x);
    float waviness=sin(q.y*5.131+sin(q.x*108.243)*.27);
    float u=q.x*209.+sin(q.y*3.734+q.x*36.105)*.696+.586*waviness;
    float weight=1.-smoothstep(.18,3.67,length(fwidth(q*vec2(22.,3.))));
    float grain=.52*sin(u)+.27*sin(2.117*u+1.724*q.y)+.18*cos(5.271*u);
    float knots=sin(19.136*q.x+sin(3.464*q.y)*.58);
    return 1.+(.104*grain+.047*knots)*weight;
  }
  float cavity(vec3 p,vec3 n) {
    #ifdef TIDE_LOCAL_VOLUME
      vec3 basis=vec3(.25,1./6.,.125);
      vec3 uvw=(p+vec3(2.,1.,4.))*basis;
      vec3 ray=n*basis*uVoxel;
      float nearFit=textureLod(uHull,uvw+ray*2.02,1.16).r;
      float joint=textureLod(uHull,uvw+ray*4.13,2.24).r;
      float eave=textureLod(uHull,uvw+ray*6.84+vec3(0.,.033,0.),3.22).r;
      return clamp(nearFit*.697+joint*.93+eave*1.067,0.,.62);
    #else
      return .077*(1.-n.y);
    #endif
  }
`
const coloration=/* glsl */`
  vec3 board=vYard;
  vec3 planeN=normalize(vYardN+vec3(0.,.0001,0.))*(gl_FrontFacing?1.:-1.);
  float enamelPaint=1.-step(.49,abs(vFinish-1.));
  float wood=1.-step(.49,abs(vFinish-2.));
  float metal=1.-step(.49,abs(vFinish-3.));
  float rough=1.-enamelPaint-wood-metal;
  float shadowing=cavity(board,planeN);
  vec3 baseInk=diffuseColor.rgb;
  float salt=yardNoise(floor(board.xz*183.+board.y*221.));
  float weave=.5+.5*sin(board.y*283.+board.x*62.)*cos((board.z+board.x)*236.);
  float localDetail=1.-smoothstep(.004,.013,length(fwidth(board)));
  diffuseColor.rgb*=1.+(salt-.5)*(.017+.062*rough)*localDetail;
  diffuseColor.rgb*=1.+(weave-.5)*.076*rough*localDetail;
  diffuseColor.rgb*=mix(1.,varnish(board,planeN),wood);
  float sea=sin(board.z*3.23+uWatch*2.93)+.61*cos(board.x*4.1+board.z*1.13+uWatch*3.45);
  float wet=1.-smoothstep(.172,.359,board.y+.061*sea);
  float stroke=1.-smoothstep(.002,.094,abs(board.y-.156+.069*sea));
  diffuseColor.rgb*=1.-.147*wet;
  float shade=1.-.082*(1.-smoothstep(.734,1.629,board.y));
  diffuseColor.rgb*=shade;
  float contact=(1.-smoothstep(.11,.421,distance(board.xz,vec2(.654,2.588))))*(1.-smoothstep(.014,.104,abs(board.y-1.617)));
  diffuseColor.rgb*=1.-contact*(.57-.29*uThrow);
`
const gloss=/* glsl */`
  material.specularShininess=18.+enamelPaint*61.+148.*metal+6.*wood+48.*wet;
  material.specularColor=vec3(.012)+enamelPaint*vec3(.027,.028,.03)+wood*vec3(.011,.009,.007);
  material.specularColor+=metal*mix(vec3(.091),baseInk*.231,.73)+vec3(.048,.068,.082)*wet;
`
const finish=/* glsl */`
  vec3 eye=normalize(vViewPosition);
  float edge=pow(max(0.,1.-max(0.,dot(normal,eye))),3.);
  vec3 skyDir=inverseTransformDirection(reflect(-eye,normal),viewMatrix);
  float skyFactor=smoothstep(-.21,.33,skyDir.y);
  vec3 skyTint=mix(vec3(.17,.527,.61),vec3(.841,.94,1.),skyFactor);
  skyTint=mix(skyTint,vec3(.103,.227,.41),uDark);
  float horizon=exp(-abs(skyDir.y-.12)*6.1);
  float band=smoothstep(.46,.87,skyDir.y);
  vec3 reflections=skyTint*(.078+.641*horizon+.383*band);
  float clearcoat=enamelPaint*(.047+.304*edge)+wood*(.012+.083*edge)+wet*(.046+.19*edge);
  vec3 brass=baseInk*vec3(1.26,1.06,.769);
  vec3 shine=reflections*clearcoat+metal*(reflections*brass*(.301+edge*.678)+brass*.082);
  float caustic=pow(max(0.,.524+.384*sea),4.)*(1.-smoothstep(.25,1.281,board.y));
  shine+=vec3(.013,.061,.07)*(caustic+stroke*.73)*(1.-uDark*.71);
  vec3 cavityTint=vec3(1.)-shadowing*vec3(1.,.941,.837);
  reflectedLight.indirectDiffuse*=cavityTint;
  reflectedLight.directDiffuse*=1.-shadowing*.29;
  reflectedLight.directSpecular*=1.-shadowing*.44;
  vec3 lamp=vec3(1.,.459,.134);
  float aft=distance(board,vec3(-.816,2.143,1.057));
  float bow=distance(board,vec3(0.,2.74,-1.963));
  float mast=distance(board,vec3(0.,4.26,-.91));
  float radiance=.062/(.117+aft*aft)+.031/(.108+bow*bow)+.047/(.169+mast*mast);
  totalEmissiveRadiance+=shine*cavityTint+lamp*radiance*(.062+.941*uDark)*(.223+.873*baseInk);
`

export function hullFinish(geometry:BufferGeometry,q:Quality) {
  const field=q!=='low'?occlusionField(geometry,q):null
  const material=enamel()
  const time={value:0},dark={value:0},jump={value:0}
  material.name='Tidepost · enamel, teak and brass'
  material.customProgramCacheKey=()=>field?'vessel-detailed-4':'vessel-light-4'
  material.onBeforeCompile=shader=>{
    recoverTextures(material,field?.texture)
    shader.uniforms.uWatch=time
    shader.uniforms.uDark=dark
    shader.uniforms.uThrow=jump
    if(field) {
      shader.uniforms.uHull={value:field.texture}
      shader.uniforms.uVoxel={value:1/field.density}
    }
    shader.vertexShader=shipVertex+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      vYard=position;
      vYardN=normal;
      vFinish=finish;
    `)
    const define=field?'#define TIDE_LOCAL_VOLUME\n':''
    shader.fragmentShader=define+shipFragment+shader.fragmentShader
      .replace('#include <color_fragment>','#include <color_fragment>\n'+coloration)
      .replace('#include <lights_phong_fragment>','#include <lights_phong_fragment>\n'+gloss)
      .replace('#include <aomap_fragment>','#include <aomap_fragment>\n'+finish)
  }
  return {
    material,
    update(t:number,n:number,leap:number){time.value=t;dark.value=n;jump.value=leap},
    dispose(){field?.texture.dispose()},
  }
}

/** Warm bounce from the cabin, a soft cool edge from the sea, and the
 * reflected pin lights in the kitten's eyes. All vectors are in world space. */
export function companionFinish(deck:Group,origin:[number,number,number]){
  const mat=enamel()
  mat.name='邮票 · 绒光'
  mat.shininess=13
  mat.specular.setHex(0x28212d)
  const anchor={value:new Vector3()},lamp={value:new Vector3()},night={value:0}
  mat.customProgramCacheKey=()=>'tidepost-calico-1'
  mat.onBeforeCompile=shader=>{
    shader.uniforms.uCatAnchor=anchor
    shader.uniforms.uCabinLamp=lamp
    shader.uniforms.uPurrDark=night
    shader.vertexShader='varying vec3 vPet; varying vec3 vStrand;\n'+shader.vertexShader
      .replace('#include <project_vertex>',`
        #include <project_vertex>
        vPet=(modelMatrix*vec4(transformed,1.)).xyz;
        vStrand=position;
      `)
    shader.fragmentShader=`
      varying vec3 vPet;
      varying vec3 vStrand;
      uniform vec3 uCabinLamp;
      uniform vec3 uCatAnchor;
      uniform float uPurrDark;
    `+shader.fragmentShader.replace('#include <opaque_fragment>',`
      vec3 eye=normalize(vViewPosition);
      vec3 n=inverseTransformDirection(normal,viewMatrix);
      float soft=max(0.,dot(n,uCabinLamp)*.68+.32);
      float rim=pow(1.-max(0.,dot(eye,normal)),2.54);
      float height=vPet.y-uCatAnchor.y;
      float cushion=1.-smoothstep(-.015,.127,height);
      float collar=1.-smoothstep(.031,.171,abs(height-.296));
      float fluff=.5+.5*cos(vStrand.y*751.+sin(vStrand.x*724.)+sin(vStrand.z*483.));
      float near=1.-smoothstep(.0016,.0057,length(fwidth(vStrand)));
      vec3 warm=vec3(1.,.582,.218)*(soft*soft*.871+soft*.146);
      vec3 color=diffuseColor.rgb;
      outgoingLight*=.987+(fluff-.5)*near*.046;
      outgoingLight+=color*(vec3(.201,.162,.121)+warm)*uPurrDark;
      outgoingLight+=vec3(.162,.128,.089)*rim*(.74+.5*soft);
      outgoingLight*=1.-cushion*.196-collar*.113;
      float spec=step(1.132,min(color.r,color.g));
      outgoingLight=max(outgoingLight,vec3(1.,.969,.871)*spec);
      #include <opaque_fragment>
    `)
  }
  return {
    material:mat,
    update(n:number){
      night.value=n
      anchor.value.set(...origin).applyQuaternion(deck.quaternion).add(deck.position)
      lamp.value.set(-.648,.366,-.72).normalize().applyQuaternion(deck.quaternion)
    },
  }
}
