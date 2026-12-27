import {recoverTextures} from '../view/recovery'
import {
  Color, Data3DTexture, DataTexture, DirectionalLight, DoubleSide, Group, HemisphereLight,
  LinearFilter, LinearMipmapLinearFilter, Mesh, MeshPhongMaterial, RedFormat, RepeatWrapping,
  SpotLight, Vector3,
} from 'three'
import type {Quality} from '../contracts'
import {clamp, mix, randomStream, TAU} from '../vessel/model'
import type {RoomFrame} from './types'

export const lampLocation=new Vector3(-1.068,.591,-.194)
const sunsetDirection=new Vector3(-1.09,1.61,-2.11)
const evening=new Color(0xffe8cb),dusk=new Color(0x98b4df)
const shade=new Color(0xbba59f),midnight=new Color(0x435778)
const sunColor=new Color(0xffc180),moonColor=new Color(0x83b9f3)

/** Four material studies in a small repeatable field. Channels carry
 * annual rings, broad mottling, paper grain, and a woven thread pattern. */
export function surfaceTile() {
  const n=256,rng=randomStream(6482),data=new Uint8Array(n*n*4)
  const bands=Array.from({length:24},()=>rng()*TAU)
  for(let j=0;j<n;j++)for(let i=0;i<n;i++) {
    const x=i*TAU/n,z=j*TAU/n
    let wave=.456*Math.sin(x*.999+2*z+bands[2])+.373*Math.cos(z*4-x+bands[0])
    wave+=.129*Math.sin(3*x+7*z+bands[3])+.116*Math.sin(5*x-9*z+bands[4])
    const grain=z+wave*.042+.063*Math.sin(x+bands[17])
    let veins=.368*Math.sin(11*grain)+.245*Math.sin(23*grain+.617*wave)
    veins+=.183*Math.cos(39*grain+wave)+.119*Math.cos(71*grain+2*wave)
    const cloth=Math.sin(x*38+Math.sin(z*42)*.233)*Math.cos(41*z)+.063*(rng()-.5)
    const o=(i+j*n)*4
    data[o]=128+123*veins
    data[o+1]=128+97*wave
    data[o+2]=rng()*255
    data[o+3]=128+103*cloth
  }
  const tile=new DataTexture(data,n,n)
  tile.name='邮局 · 木纹、织物与纸纤维'
  tile.wrapS=tile.wrapT=RepeatWrapping
  tile.minFilter=LinearMipmapLinearFilter
  tile.magFilter=LinearFilter
  tile.generateMipmaps=true
  tile.needsUpdate=true
  return tile
}

/** Occupancy sampled at three radii. This room is small enough that its
 * entire contact field costs less than a 1024-square RGBA texture. */
function bake(root:Group,material:MeshPhongMaterial,density:number) {
  const nx=density*6,ny=density*3,nz=density*3
  const row=nx*ny,data=new Uint8Array(row*nz)
  root.updateMatrixWorld(true)
  const pos=new Vector3()
  root.traverseVisible(node=>{
    if(!(node instanceof Mesh)||node.material!==material||node.userData.moving)return
    const g=node.geometry,idx=g.index?.array
    if(!idx)return
    const a=g.getAttribute('position'),temp=new Float32Array(a.count*3)
    for(let i=0;i<a.count;i++) {
      pos.fromBufferAttribute(a,i).applyMatrix4(node.matrixWorld)
      temp[3*i]=(pos.x+3)*density;temp[3*i+1]=(pos.y+.53)*density;temp[3*i+2]=(pos.z+1.61)*density
    }
    for(let i=0;i<idx.length;i+=3) {
      const a=idx[i]*3,b=idx[i+1]*3,c=idx[i+2]*3
      const x=temp[a],y=temp[a+1],z=temp[a+2]
      const ux=temp[b]-x,uy=temp[b+1]-y,uz=temp[b+2]-z
      const vx=temp[c]-x,vy=temp[c+1]-y,vz=temp[c+2]-z
      const area=Math.sqrt((uy*vz-uz*vy)**2+(uz*vx-ux*vz)**2+(ux*vy-uy*vx)**2)
      if(area<.0081)continue
      const value=Math.min(255,58+area*139)|0
      const tangent=Math.sqrt(ux*ux+uy*uy+uz*uz)
      const steps=Math.ceil(1.117*Math.sqrt(Math.max(vx*vx+vy*vy+vz*vz,(vx-ux)**2+(vy-uy)**2+(vz-uz)**2)))
      for(let j=0;j<=steps;j++) {
        const t=j/steps
        const count=Math.max(1,Math.ceil((1-t)*tangent*1.117)),du=(1-t)/count
        const ax=x+t*vx,ay=y+t*vy,az=z+t*vz
        for(let k=0;k<=count;k++){
          const u=k*du
          const px=(ax+u*ux)|0,py=(ay+u*uy)|0,pz=(az+u*uz)|0
          if(px<0||px>=nx||py<0||py>=ny||pz<0||pz>=nz)continue
          const id=px+nx*py+row*pz
          if(data[id]<value)data[id]=value
        }
      }
    }
  })
  const field=new Data3DTexture(data,nx,ny,nz)
  field.format=RedFormat
  field.minFilter=LinearMipmapLinearFilter;field.magFilter=LinearFilter
  field.generateMipmaps=true;field.needsUpdate=true
  field.name='邮局 · 陈设遮蔽'
  return field
}
const vertex=/* glsl */`
  attribute float finish;
  varying vec3 vStation;
  varying vec3 vLocal;
  varying vec3 vSurface;
  varying float vFinish;
`
const fragment=/* glsl */`
  varying vec3 vStation;
  varying vec3 vLocal;
  varying vec3 vSurface;
  varying float vFinish;
  uniform float officeNight;
  uniform float officeLamp;
  uniform float officeMoon;
  uniform float voxelSize;
  uniform sampler2D textile;
  uniform vec3 tableLight;
  #ifdef TIDE_FURNITURE
    uniform highp sampler3D volumes;
  #endif
  float contact(vec3 p,vec3 n) {
    #ifdef TIDE_FURNITURE
      vec3 scale=vec3(1./6.,1./3.,1./3.);
      vec3 q=(p+vec3(3.,.53,1.61))*scale;
      vec3 dir=n*voxelSize*scale;
      float a=textureLod(volumes,q+dir*2.09,1.15).r;
      float b=textureLod(volumes,q+dir*4.27,2.25).r;
      float c=textureLod(volumes,q+dir*6.97+vec3(0.,.034,0.),3.29).r;
      return clamp(.765*a+1.236*b+1.539*c,0.,.693);
    #else
      return .13-.094*n.y;
    #endif
  }
  float kind(float k) { return 1.-step(.45,abs(vFinish-k)); }
`
const paint=/* glsl */`
  vec3 planeN=normalize(vSurface+vec3(.00001))*(gl_FrontFacing?1.:-1.);
  vec3 an=abs(planeN);
  vec2 surfaceUV=an.y>max(an.x,an.z)?vLocal.xz:an.z>an.x?vLocal.xy:vLocal.zy;
  vec2 grain=kind(1.)>.5?vec2(vLocal.x,vLocal.y+vLocal.z):
    kind(2.)>.5?vec2(vLocal.y,vLocal.x+vLocal.z):vec2(vLocal.z,vLocal.x+vLocal.y);
  vec4 detail=texture2D(textile,grain*vec2(.573,2.153)+.164)-.5;
  vec4 fibre=texture2D(textile,surfaceUV*vec2(3.824,4.362))-.5;
  vec4 mottling=texture2D(textile,surfaceUV*vec2(.423,.643))-.5;
  float wood=kind(1.)+kind(2.)+kind(3.),metal=kind(4.),cotton=kind(5.);
  float paper=kind(6.),lacquer=kind(7.)+kind(13.),wall=kind(8.);
  float bulb=kind(9.),diode=kind(10.),marker=kind(11.);
  float ao=contact(vStation,planeN);
  vec3 pigment=diffuseColor.rgb;
  float age=mottling.g*.15+fibre.b*.071;
  float polish=1.+wood*(detail.r*.318+detail.g*.139+age+fibre.b*.078);
  polish+=cotton*(fibre.a*.193+fibre.b*.253+mottling.g*.088);
  polish+=paper*(fibre.b*.129+fibre.g*.056+mottling.g*.074);
  polish+=wall*(fibre.g*.138+age*1.21);
  polish+=metal*(detail.g*.166+fibre.r*.105);
  polish+=lacquer*(mottling.g*.066+fibre.b*.043);
  diffuseColor.rgb*=polish;
  // Contact under the sleeping cat and the deep inside of the cubbyholes.
  float bed=length((vStation.xz-vec2(1.04,.236))*vec2(1.,1.23));
  float bedShadow=(1.-smoothstep(.176,.489,bed))*(1.-smoothstep(.181,.262,vStation.y));
  diffuseColor.rgb*=1.-bedShadow*.411;
`
const specular=/* glsl */`
  material.specularShininess=14.+wood*27.+metal*117.+lacquer*79.;
  material.specularColor=vec3(.008+.012*wood+.054*lacquer)+metal*(.029+.213*pigment);
`
const glow=/* glsl */`
  vec3 point=tableLight-vStation;
  float d=length(point);
  float bounce=(.13+.87*max(0.,dot(planeN,point/max(d,.001))))/(.24+d*d);
  float pool=smoothstep(.284,.91,dot(normalize(-point+.0001),normalize(vec3(.454,-.666,.418))));
  float warmBounce=(.114+.603*pool)*officeLamp*bounce;
  vec3 warm=vec3(1.,.491,.127);
  vec3 viewDir=normalize(vViewPosition);
  vec3 reflection=inverseTransformDirection(reflect(-viewDir,normal),viewMatrix);
  float fresnel=pow(1.-max(0.,dot(normal,viewDir)),3.);
  float strip=exp(-abs(reflection.y-.246)*7.46);
  vec3 sky=mix(vec3(.872,.752,.579),vec3(.211,.39,.514),officeNight);
  vec3 reflectedColor=mix(vec3(.207,.119,.045),sky,smoothstep(-.21,.38,reflection.y));
  float facingWindow=smoothstep(.53,.91,dot(reflection,normalize(vec3(-.567,1.01,-1.062)-vStation)));
  vec3 shine=reflectedColor*(.19+.529*strip+.32*facingWindow);
  shine*= (metal*pigment*(.598+fresnel)+lacquer*(.093+.57*fresnel)+wood*(.026+.089*fresnel));
  vec3 lampGlow=warm*officeLamp*exp(-13.*distance(reflection,normalize(point+.0001)));
  shine+=lampGlow*(.171*wood+.639*metal+.438*lacquer);
  float belt=1.-smoothstep(-.012,.186,vStation.y);
  float reflectedSky=belt*max(0.,dot(planeN,vec3(0.,-.91,.323)));
  totalEmissiveRadiance+=shine*(1.-ao*.83);
  totalEmissiveRadiance+=warmBounce*warm*(.046+.954*pigment)*(1.-ao*.651);
  float bank=officeLamp*exp(-1.127*length((vStation-vec3(-.64,.21,.083))*vec3(.862,1.487,.881)));
  float reflected=(.198+.191*officeNight)*bank*(1.-ao*.613);
  totalEmissiveRadiance+=vec3(1.,.438,.109)*reflected*(.019+.981*pigment);
  float greenGlass=kind(13.)*officeLamp;
  totalEmissiveRadiance+=greenGlass*(vec3(.012,.077,.049)+vec3(.215,.267,.052)*exp(-19.*abs(vStation.y-.683)));
  float radioWarm=exp(-7.769*distance(vStation,vec3(1.413,.482,-.184)));
  totalEmissiveRadiance+=vec3(.498,.213,.066)*(.173+officeNight*.81)*radioWarm*(.059+.941*pigment);
  float shelf=1.-smoothstep(.612,.861,length((vStation-vec3(1.382,1.161,-.79))*vec3(.906,1.188,1.719)));
  totalEmissiveRadiance+=vec3(.123,.078,.039)*shelf*pigment*(1.-ao*.53);
  float spill=(1.-smoothstep(.584,1.889,length(vStation.xz-vec2(-.312,-.634))))*officeMoon;
  totalEmissiveRadiance+=spill*vec3(.041,.218,.287)*(.051+.91*pigment)*(.53+.451*max(0.,planeN.y));
  totalEmissiveRadiance+=vec3(.083,.041,.023)*reflectedSky*pigment;
  totalEmissiveRadiance+=bulb*pigment*officeLamp*1.871+diode*pigment*.741;
  totalEmissiveRadiance+=marker*pigment*(.323+officeNight*.89);
  reflectedLight.indirectDiffuse*=vec3(1.)-ao*vec3(.968,.928,.863);
  reflectedLight.directDiffuse*=1.-ao*.31;
  reflectedLight.directSpecular*=1.-ao*.33;
`
const rolloff=/* glsl */`
  // Convex coated front element. These are the aperture and reflections
  // seen through glass, rendered in local lens coordinates.
  if (kind(12.)>.5) {
    vec2 lens=(vLocal.xy-vec2(0.,.162))/.074;
    float r=length(lens);
    float iris=length(lens+vec2(.092,.041));
    vec3 steel=mix(vec3(.009,.042,.058),vec3(.064,.211,.238),smoothstep(.46,.91,r));
    float opening=1.-smoothstep(.348,.39,iris);
    vec3 glass=mix(steel,vec3(.002,.006,.016),opening);
    glass+=vec3(.156,.376,.476)*smoothstep(.684,.919,r)*(1.-smoothstep(.87,1.,r));
    glass+=vec3(.203,.466,.711)*exp(-abs(iris-.514)*74.);
    float tilt=lens.y-.28*lens.x-.286+.161*reflection.x;
    float top=(1.-smoothstep(.263,.327,abs(tilt-.394)))*(1.-smoothstep(.58,.93,r));
    glass+=mix(vec3(.152,.364,.531),vec3(.042,.109,.192),officeNight)*top;
    float glint=length((lens-vec2(-.342,.48))*vec2(.83,1.277));
    float small=length(lens-vec2(-.057,.285));
    float ray=(1.-smoothstep(.127,.178,glint))+.79*(1.-smoothstep(.044,.082,small));
    glass+=vec3(.749,.821,.881)*ray*(1.-officeNight*.276);
    glass+=vec3(.527,.284,.093)*exp(-14.*length(lens-vec2(.42,-.199)))*officeLamp;
    outgoingLight=glass*(.661-.191*officeNight)+outgoingLight*.116;
  }
  // Leave detail in an ivory sheet just under the lamp.
  vec3 hi=max(outgoingLight-vec3(.691),vec3(0.));
  outgoingLight=min(outgoingLight,vec3(.691))+.309*(1.-exp(-hi*3.25));
  if(vStation.z< -2.1) {
    vec3 haze=mix(vec3(.458,.592,.574),vec3(.047,.112,.163),officeNight);
    outgoingLight=mix(outgoingLight*.72+pigment*(.406-.279*officeNight),haze,.168);
  }
`

export function lighting(scene:Group,q:Quality) {
  const hemi=new HemisphereLight(evening,shade,1.278)
  const sun=new DirectionalLight(sunColor,2.856)
  const glowSpot=new SpotLight(0xffcb79,1.85,2.89,1.012,.641,1.431)
  sun.position.copy(sunsetDirection).multiplyScalar(4.03)
  sun.target.position.set(.113,.374,-.091)
  sun.castShadow=q!=='low'
  sun.shadow.autoUpdate=false
  const side=q==='high'?2048:1024
  sun.shadow.mapSize.set(side,side)
  Object.assign(sun.shadow.camera,{left:-3.11,right:3.11,bottom:-2.46,top:2.46,near:.3,far:25})
  sun.shadow.camera.updateProjectionMatrix()
  sun.shadow.bias=-.000074;sun.shadow.normalBias=.0034
  glowSpot.position.copy(lampLocation)
  glowSpot.target.position.set(-.614,0,.17)
  glowSpot.castShadow=q==='high'
  glowSpot.shadow.autoUpdate=false
  glowSpot.shadow.mapSize.set(1024,1024)
  glowSpot.shadow.bias=-.000233;glowSpot.shadow.normalBias=.0021
  glowSpot.shadow.camera.near=.059
  scene.add(hemi,sun,sun.target,glowSpot,glowSpot.target)

  const tile=surfaceTile()
  const density=q==='high'?32:q==='medium'?24:0
  const uniforms={
    textile:{value:tile},tableLight:{value:lampLocation},
    volumes:{value:null as Data3DTexture|null},voxelSize:{value:1/(density||1)},
    officeNight:{value:0},officeLamp:{value:1},officeMoon:{value:0},
  }
  const material=new MeshPhongMaterial({side:DoubleSide,vertexColors:true,specular:0x35312e})
  material.name='灯塔港 · 黄铜、棉麻、旧木'
  material.customProgramCacheKey=()=>density?'office-detailed-3':'office-lite-3'
  material.onBeforeCompile=shader=>{
    recoverTextures(material,tile,uniforms.volumes.value)
    Object.assign(shader.uniforms,uniforms)
    shader.vertexShader=vertex+shader.vertexShader.replace('#include <project_vertex>',`
      #include <project_vertex>
      vStation=(modelMatrix*vec4(transformed,1.)).xyz;
      vLocal=position;
      vSurface=mat3(modelMatrix)*normal;
      vFinish=finish;
    `)
    shader.fragmentShader=(density?'#define TIDE_FURNITURE\n':'')+fragment+shader.fragmentShader
      .replace('#include <color_fragment>','#include <color_fragment>\n'+paint)
      .replace('#include <lights_phong_fragment>','#include <lights_phong_fragment>\n'+specular)
      .replace('#include <aomap_fragment>','#include <aomap_fragment>\n'+glow)
      .replace('#include <opaque_fragment>',rolloff+'\n#include <opaque_fragment>')
  }
  function update(f:RoomFrame,moved:boolean) {
    const n=clamp(f.night),lamp=clamp(f.lamp)
    sun.shadow.needsUpdate=moved||!sun.shadow.map
    glowSpot.shadow.needsUpdate=!glowSpot.shadow.map||(moved&&lamp>.001)
    uniforms.officeNight.value=n
    uniforms.officeLamp.value=lamp
    uniforms.officeMoon.value=f.glimmer
    sun.color.copy(sunColor).lerp(moonColor,n)
    sun.intensity=mix(3.05,.83,n)
    glowSpot.intensity=lamp*mix(1.531,2.441,n)
    hemi.color.copy(evening).lerp(dusk,n)
    hemi.groundColor.copy(shade).lerp(midnight,n)
    hemi.intensity=mix(1.683,.997,n)
  }
  return {
    material,update,
    finish(){if(density)uniforms.volumes.value=bake(scene,material,density)},
    dispose(){tile.dispose();uniforms.volumes.value?.dispose();sun.shadow.dispose();glowSpot.shadow.dispose()},
  }
}
