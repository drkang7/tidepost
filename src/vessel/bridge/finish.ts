import {recoverTextures} from '../../view/recovery'
import {
  Color, DirectionalLight, DoubleSide, Group, HemisphereLight, MeshPhongMaterial, Vector3, Vector4,
} from 'three'
import type { EnvironmentFrame } from '../../contracts'
import { createEphemeris } from '../../sea/ephemeris'
import { surfaceTile } from '../../office/lighting'
import { clamp, mix } from '../model'
import type { Instruments, Placement } from './motion'

const yAxis=new Vector3(0,1,0)

/** The cabin is much smaller than a world texel. Use its own directional
 * and sky lights, sampling the very same ephemeris as the sea outside. */
export function bridgeLight(parent:Group) {
  const sky=new HemisphereLight(0xffefd6,0xa96e49,1.326)
  const sun=new DirectionalLight(0xffd48e,1.973)
  const cabin=new DirectionalLight(0xffd098,1.229)
  const ephemeris=createEphemeris()
  const warm=new Color(0x985b3c),cold=new Color(0x363d54)
  cabin.position.set(-.67,.89,1.08)
  parent.add(sky,sun,cabin,sun.target,cabin.target)
  const tile=surfaceTile()
  const dark={value:0},sunward={value:0},tone={value:new Color()}
  const shape={value:new Vector4()},helm={value:new Vector4()},dials={value:new Vector4()},chart={value:new Vector4()}
  const lever={value:new Vector4()},signal={value:new Vector4()}
  const mat=new MeshPhongMaterial({side:DoubleSide,vertexColors:true,specular:0x6e6152})
  mat.name='驾驶室 · 盐蚀黄铜与清漆'
  mat.customProgramCacheKey=()=> 'tidepost-helm-metal-2'
  mat.onBeforeCompile=shader=>{
    recoverTextures(mat,tile)
    Object.assign(shader.uniforms,{
      uNight:dark,uFront:sunward,uSunColor:tone,timber:{value:tile},
      bridgeShape:shape,wheelPlace:helm,dialPlace:dials,chartPlace:chart,leverPlace:lever,bridgeSignal:signal,
    })
    const common='varying vec3 helmLocal;varying vec3 cabinPoint;varying float kind;\n'
    shader.vertexShader='attribute float finish;'+common+shader.vertexShader
      .replace('#include <project_vertex>',`
        #include <project_vertex>
        helmLocal=position;kind=finish;
        cabinPoint=(modelMatrix*vec4(transformed,1.)).xyz;
      `)
    shader.fragmentShader=common+`
      uniform float uNight;
      uniform float uFront;
      uniform vec3 uSunColor;
      uniform sampler2D timber;
      uniform vec4 bridgeShape,wheelPlace,dialPlace,chartPlace,leverPlace,bridgeSignal;
      float category(float v){return 1.-step(.456,abs(kind-v));}
      float wash(vec2 uv,vec2 r){
        vec2 w=max(abs(uv)-r,vec2(0.));
        return 1.-smoothstep(.0,.043,length(w));
      }
      // Local contact distances, in projected fractions of the glass
      // height. The hull rocks with its shadows, with no shadow-map pass.
      vec3 contact(vec2 uv){
        vec2 unit=vec2(bridgeShape.y,1.);
        vec2 fall=vec2(.007,.015)*bridgeShape.z;
        vec2 c=uv-fall;
        vec2 a=(c-dialPlace.xz)*unit/dialPlace.w;
        vec2 b=(c-dialPlace.yz)*unit/dialPlace.w;
        float dial=min(length(a)-.094,length(b)-.099);
        float lens=1.-smoothstep(-.003,.044,dial);
        vec2 map=(c-chartPlace.xy)*unit/chartPlace.z;
        map.y+=map.x*chartPlace.w;
        float paper=wash(map,vec2(.164,.104));
        vec2 lever=(c-leverPlace.xy)*unit/leverPlace.z;
        float housing=wash(lever+vec2(0.,.019),vec2(.091,.081));
        vec2 w=(c-wheelPlace.xy)*unit/wheelPlace.z;
        w.y-=.023;
        float shaft=1.-smoothstep(.061,.157,length(w));
        float rim=1.-smoothstep(.001,.043,abs(length(w)-.153));
        float trim=1.-smoothstep(.034,.087,min(uv.x,1.-uv.x)*bridgeShape.y);
        float edge=.172*trim;
        float shadow=max(max(.594*lens,.547*paper),max(.613*housing,.488*shaft+.119*rim));
        float lamp=exp(-length((abs(uv-vec2(.5,.693))-vec2(.333,0.))*unit)*17.8);
        vec3 colour=mix(vec3(1.),vec3(.127,.211,.294),shadow+edge);
        colour*=1.+vec3(1.78,.714,.207)*uNight*lamp;
        return colour;
      }
    `+shader.fragmentShader
      .replace('#include <color_fragment>',`
        #include <color_fragment>
        float metal=category(4.);
        float wood=category(1.)+category(2.)+category(3.);
        float leather=category(5.),paint=category(7.);
        float stamp=category(9.),ack=category(11.);
        float lamp=category(10.)+ack*(.087+.713*bridgeSignal.w+bridgeSignal.x*2.81);
        lamp+=stamp*(.031+2.56*max(bridgeSignal.y,bridgeSignal.z));
        vec2 p=helmLocal.xy+helmLocal.z*vec2(.74,.61);
        vec4 grain=texture2D(timber,p*vec2(2.47,11.48))-.5;
        vec4 hand=texture2D(timber,p*vec2(13.61,14.72))-.5;
        vec4 stain=texture2D(timber,p*vec2(1.29,1.996))-.5;
        float salt=hand.b*.061+stain.g*.132;
        float finish=1.+salt+wood*(grain.r*.544+.171*grain.g+.079*hand.r);
        finish+=metal*(.173*grain.g+.141*hand.g)+leather*(hand.a*.148+hand.b*.197);
        diffuseColor.rgb*=finish;
      `)
      .replace('#include <normal_fragment_maps>',`
        #include <normal_fragment_maps>
        float heightField=grain.r*wood*.094+grain.g*metal*.039+hand.b*(paint*.026+metal*.022);
        normal=normalize(normal-vec3(dFdx(heightField),dFdy(heightField),0.));
      `)
      .replace('#include <lights_phong_fragment>',`
        #include <lights_phong_fragment>
        material.specularShininess=18.+wood*34.+metal*119.+paint*42.;
        material.specularColor=vec3(.012+.018*wood+paint*.034)+metal*(.047+.28*diffuseColor.rgb);
      `)
      .replace('#include <opaque_fragment>',`
        vec3 eye=normalize(vViewPosition);
        vec3 ray=reflect(-eye,normal);
        float rim=pow(1.-max(0.,dot(normal,eye)),3.);
        float strip=exp(-abs(ray.y-.357)*8.83);
        float top=smoothstep(-.25,.38,ray.y);
        vec3 horizon=mix(vec3(.527,.762,.929),vec3(.072,.173,.356),uNight);
        vec3 reflected=mix(vec3(.297,.149,.049),horizon,top);
        float window=smoothstep(.256,.801,-ray.z);
        vec3 gleam=reflected*(.191+.417*strip+.391*window+.385*rim);
        gleam+=uSunColor*(.123+.297*uFront)*rim;
        outgoingLight+=gleam*(metal*(.053+diffuseColor.rgb*.898)+paint*(.028+rim*.298)+wood*(.026+.087*rim));
        float height=cabinPoint.y/max(.03,-cabinPoint.z);
        float shade=(1.-smoothstep(-.717,-.353,height))*.282;
        outgoingLight*=1.-shade;
        if(cabinPoint.z< -1.056 && cabinPoint.y<0.){
          vec2 uv=.5+cabinPoint.xy*vec2(1./bridgeShape.y,-1.)/(-cabinPoint.z*bridgeShape.x);
          outgoingLight*=contact(uv);
        }
        outgoingLight+=diffuseColor.rgb*lamp*(.713+1.417*uNight);
        outgoingLight+=vec3(.714,.237,.041)*(bridgeSignal.x*ack+max(bridgeSignal.y,bridgeSignal.z)*stamp);
        outgoingLight+=uNight*vec3(.135,.057,.014)*diffuseColor.rgb;
        vec3 hot=max(outgoingLight-.703,vec3(0.));
        outgoingLight=min(vec3(.703),outgoingLight)+.297*(1.-exp(-hot*3.42));
        #include <opaque_fragment>
      `)
  }
  return {
    material:mat,
    incident:sun.position,
    update(f:EnvironmentFrame,night:number,p:Placement,span:number,driver:Instruments){
      ephemeris.update(f)
      shape.value.set(span,p.a,p.scale,0)
      helm.value.set(p.pilot,p.helmY,p.wheelScale,0)
      dials.value.set(p.speed,p.compass,p.meterY,p.meterScale)
      chart.value.set(p.chart,p.chartY,p.mapScale,p.tall?.037:.098)
      lever.value.set(p.lever,p.leverY,p.engineScale,0)
      signal.value.set(driver.flash,driver.seal,driver.pet,driver.load)
      const l=ephemeris.light,n=clamp(night)
      sky.color.copy(l.skyLight)
      sky.groundColor.copy(warm).lerp(cold,n)
      sky.intensity=mix(1.824,1.189,n)
      sun.position.copy(l.sunDirection).applyAxisAngle(yAxis,-f.yaw)
      sun.intensity=l.sunIntensity*.867
      sun.color.copy(l.sunlight)
      cabin.intensity=mix(1.132,.713,n)
      dark.value=n
      sunward.value=Math.max(0,-sun.position.z)
      tone.value.copy(l.sunlight).multiplyScalar(.5+.18*l.sunIntensity)
    },
    dispose(){tile.dispose()},
  }
}
