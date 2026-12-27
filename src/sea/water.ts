import * as THREE from 'three'
import { atmosphereDeclarations } from './ephemeris'
import { skyShared } from './sky'
import { spectrumGLSL } from './phenomena'
import { echoGLSL } from './echo'
import { swellsGLSL } from './waves'
import { wakeGLSL } from './wake'
import type { Quality } from '../contracts'

const vertex = /* glsl */`
#include <common>
#include <shadowmap_pars_vertex>
uniform float uTime;
uniform float uStorm;
uniform mat4 uMirrorVP;
varying vec3 vWorld;
varying vec2 vGradient;
varying vec3 vReflectUV;
varying float vDistance;
${swellsGLSL}
${wakeGLSL}
bool projectedOutside(vec4 p,float extent) {
  vec2 slope=vec2(projectionMatrix[0].x,projectionMatrix[1].y);
  vec2 shift=vec2(projectionMatrix[2].x,projectionMatrix[2].y);
  vec2 excess=abs(p.xy*slope+p.z*shift)+p.z;
  return any(greaterThan(excess,extent*(1.+slope)));
}
void main() {
  vec2 offset=position.xz;
  float altitude=smoothstep(9.,100.,cameraPosition.y);
  offset *= 1. + altitude*1.2/(1.+.007*length(offset));
  vec2 p=cameraPosition.xz+offset;
  float d=length(offset);
  // The radial grid also surrounds the photographer behind the lens. Reject a
  // conservative invisible region before evaluating wave trains and shores.
  vec4 baseEye=viewMatrix*vec4(p.x,0.,p.y,1.);
  float guard=3.94+d*.193;
  if (baseEye.z>guard || projectedOutside(baseEye,guard)) {
    gl_Position=projectionMatrix*baseEye;
    return;
  }
  vec3 swell=surface(p)+traceProfile(p);
  float damp=1.-smoothstep(41.,267.,d);
  vGradient=swell.yz*(.42+.58*damp);
  vWorld=vec3(p.x,swell.x*damp,p.y);
  coast(p);
  vec4 worldPosition=vec4(vWorld,1.);
  vReflectUV=(uMirrorVP*vec4(p.x,0.,p.y,1.)).xyw;
  vec3 transformedNormal=mat3(viewMatrix)*vec3(0.,1.,0.);
  #include <shadowmap_vertex>
  vec4 mv=viewMatrix*worldPosition;
  vDistance=-mv.z;
  gl_Position=projectionMatrix*mv;
}
`

const fragment = /* glsl */`
#include <common>
#include <packing>
#include <bsdfs>
#include <lights_pars_begin>
#include <shadowmap_pars_fragment>
#include <shadowmask_pars_fragment>
` + atmosphereDeclarations + skyShared + spectrumGLSL + /* glsl */`
uniform sampler2D uCoast;
uniform sampler2D uTrail;
uniform float uTrailActive;
uniform sampler2D uMirror;
uniform sampler2D uRipple;
uniform vec2 uTrailOrigin;
uniform float uTrailScale;
uniform vec4 uVessel;
uniform float uSpeed;
uniform float uHull;
uniform float uReflection;
uniform float uDetail;
uniform vec4 uRare;
varying vec3 vWorld;
varying vec2 vGradient;
varying vec3 vReflectUV;
varying float vDistance;
varying vec4 vCoast;
varying vec2 vShoreStep;
${echoGLSL}

vec3 waterSky(vec3 zenith) {
  #ifdef TIDEPOST_LOW
    vec3 top=mix(vec3(.174,.601,.773),vec3(.063,.148,.289),uNight);
    return mix(uHaze,top,(1.-exp(-5.26*zenith.y))*(1.-.62*uStorm));
  #else
  // The balanced pass still mirrors the actual boat, docks and lamps. For
  // the sky in each ripple, reuse the haze gradient instead of evaluating
  // the cloud atlas and the astronomical projection over every water pixel.
  if (uDetail < .8) {
    vec3 top=mix(vec3(.174,.601,.773),vec3(.063,.148,.289),uNight);
    return mix(uHaze,top,(1.-exp(-5.26*zenith.y))*(1.-.62*uStorm));
  }
  vec3 sky=skyGradient(zenith);
  if (uDetail > .15) {
    vec2 polar=angular(zenith);
    vec4 clouds=cloudsAt(drift(polar));
    vec3 tint=mix(cloudBase(.4),cloudLit(.4),smoothstep(.35,.83,clouds.y*.45+clouds.z*.72));
    sky=mix(sky,tint,.56*clouds.w*smoothstep(.0,.14,zenith.y)*(1.-uNight));
    if(uNight>.004){
      float hem=.238+.068*sin(polar.x*tau*6.+uTime*.183)+.083*sin(polar.x*tau*3.+uTime*.08);
      float sheen=max(0.,1.-abs(zenith.y-hem-.042)*3.84);
      float glow=textureLod(uBreeze,polar*vec2(3.,1.)+vec2(0.,uTime*.011),1.21).z;
      float band=max(0.,1.-abs(dot(zenith,vec3(.74,.55,.437)))*4.58);
      vec3 nebula=vec3(.173,.138,.321)*band*band;
      sky+=(nebula+vec3(.01,.58,.46)*uMagic*sheen)*uNight*glow*(1.-uStorm);
    }
    if ((uRare.x+uRare.z)>.001) {
      vec3 source=sunlightDir.y>=.0 ? sunlightDir : moonDir;
      float alignment=clamp(dot(zenith,source),-1.,1.);
      float angle=acos(uRare.x>.0?-alignment:alignment);
      float delta=uRare.x>.0?angle-.716:.384-angle;
      float tintArc=exp(-sq(delta/.047));
      float halo=exp(-sq(delta/.091));
      vec3 prism=mix(spectrum(sat(.5+delta*14.9)),vec3(.83,.94,1.),.58*uNight+.16);
      sky=mix(sky,prism,(.42*tintArc+.13*halo)*(uRare.x+uRare.z)*(1.-.57*uStorm));
      if(uRare.x>.001) {
        float outer=angle-.923;
        vec3 reversed=mix(spectrum(sat(.5-outer*11.9)),vec3(.87,.95,1.),.55*uNight+.19);
        sky=mix(sky,reversed,.254*uRare.x*exp(-sq(outer/.053))*(1.-.57*uStorm));
      }
    }
  }
  return sky;
  #endif
}

vec4 reflectedWorld(vec2 slope, float range) {
  #ifdef TIDEPOST_LOW
  return vec4(0.);
  #else
  if (uReflection<.5 || range>230. || vReflectUV.z<=.0) return vec4(.0);
  vec3 offset=mat3(viewMatrix)*vec3(slope.x,0.,slope.y);
  vec2 uv=.5+.5*vReflectUV.xy/vReflectUV.z;
  uv+=vec2(-offset.x*.112,(offset.z-offset.y)*.308)/(1.+range*.015);
  vec2 centre=abs(uv-.5);
  vec4 sampleRef=texture2D(uMirror,uv);
  float edge=1.-smoothstep(.462,.50,max(centre.x,centre.y));
  vec3 rgb=sRGBTransferOETF(vec4(sampleRef.rgb/max(.01,sampleRef.a),1.)).rgb;
  return vec4(rgb,sampleRef.a*edge*(1.-smoothstep(138.,230.,range)));
  #endif
}

float raindrop(vec2 p) {
  p=mat2(.769,.639,-.639,.769)*p;
  vec2 grid=floor(p);
  vec2 f=fract(p)-.5;
  float seed=fract(47.15*fract(dot(grid,vec2(.10861,.83677))));
  float life=fract((.88+.27*fract(seed*3.))*uTime+seed);
  float radius=life*(.296+.085*seed);
  float d=length(f-vec2(fract(seed*7.),fract(seed*37.))*.239+.1195);
  float first=1.-smoothstep(.007,.041,abs(d-radius));
  float second=1.-smoothstep(.0,.034,abs(d-radius*.7));
  return (first+.43*second)*(1.-life)*smoothstep(.23,.95,seed);
}

void main() {
  vec2 p=vWorld.xz;
  vec3 eye=vWorld-cameraPosition;
  float range=length(eye);
  vec3 ray=normalize(eye);
  float day=dayLight();
  float dusk=duskLight();
  float nightSea=max(uNight,uRare.w*.91);
  float magic=max(uMagic*uNight,uRare.w);
  vec3 light=normalize(mix(sunlightDir,moonDir,smoothstep(.29,.70,uNight)));
  float sunVisible=smoothstep(-.074,.11,sunlightDir.y)*(1.-uNight);
  float sparkling=(sunVisible+.47*uNight)*(1.-uStorm*.86);
  vec2 wind=vec2(-.0058,-.011)*uWind;
  vec4 waves=texture2D(uBreeze,p*.024+wind);
  vec4 chop=texture2D(uBreeze,p*vec2(.062,.083)+vec2(wind.y,-wind.x)*1.81+.38);
  #ifdef TIDEPOST_LOW
  vec4 fine=chop;
  vec4 ridges=waves, small=chop;
  #else
  vec4 fine=texture2D(uBreeze,p.yx*vec2(.192,.128)+wind*3.6);
  vec2 foil=p*.043+wind*3.28+(waves.xy-.5)*.0154;
  vec4 ridges=texture2D(uRipple,foil);
  vec4 small=uDetail>.9?texture2D(uRipple,vec2(foil.y,-foil.x)*1.651+wind*.929):ridges;
  #endif
  vec2 trailAt=(p-uTrailOrigin)*uTrailScale;
  float trailEdge=max(abs(trailAt.x),abs(trailAt.y));
  float reach=1.-smoothstep(.379,.497,trailEdge);
  vec2 torque=(waves.xy-.5)*.472+(chop.xy-.5)*.621+(fine.xy-.5)*.153;
  vec4 trail=vec4(0.);
  if (uTrailActive>.5 && reach>.0 && uHull>.5)
    trail=texture2D(uTrail,.5+trailAt+torque*uTrailScale)*reach;
  float breaking=max(trail.r,trail.g);
  float washStrength=max(trail.a,trail.b);
  float windScale=1.+uStorm*.82;
  vec2 ripples=(waves.xy-.5)*.074+(chop.xy-.5)*.048+(fine.yx-.5)*.022;
  ripples+=(ridges.xy-.5)*vec2(.079,.094)+(small.yx-.5)*.043;
  float pulse=.5+.5*sin(p.x*.72+p.y*.4+uWind*.96);
  vec2 slope=vGradient+ripples*(windScale+washStrength*1.15)+breaking*.136*(fine.xy-.5);
  vec4 echo=vec4(0.);
  if(uEchoCount>0) {
    echo=soundWaves(p,vWorld.y,waves.b-.5+.52*(chop.b-.5),fine.b);
    slope+=echo.zw;
  }
  float detail=1.-smoothstep(35.,124.,range);
  vec3 normal=normalize(vec3(-slope.x,1.,-slope.y));
  vec3 mirror=reflect(ray,normal);
  mirror.y=abs(mirror.y);
  float NoV=sat(dot(normal,-ray));
  float facing=1.-NoV;
  float roughness=facing*facing*facing;
  float lightDot=max(0.,dot(mirror,light));
  float dSky=max(0.,dot(ray,light));
  float brush=.67*(ridges.b-.5)+.33*(small.b-.5);
  float scatter=sat(.46+dot(-slope,light.xz)*2.41+vWorld.y*.641+(waves.b-.5)*.366+brush*.192);
  vec3 shal=mix(vec3(.211,.818,.74),vec3(.271,.919,.742),day);
  vec3 basin=mix(vec3(.028,.307,.49),vec3(.014,.332,.613),day);
  vec3 peak=mix(vec3(.076,.652,.693),vec3(.038,.746,.75),day);
  shal=mix(shal,vec3(.042,.324,.435),uNight);
  basin=mix(basin,vec3(.018,.082,.201),uNight);
  peak=mix(peak,vec3(.035,.236,.355),uNight);
  float coast=texture2D(uCoast,vCoast.xy).r * 24.;
  coast=mix(24.,coast,vCoast.z);
  float depth=1.-smoothstep(.0,17.3,coast+waves.b*4.-1.);
  float shadow=1.;
  #ifdef USE_SHADOWMAP
    // Only the hull and the coast cast nearby shadows over the balanced sea.
    if (range<158. && (uDetail>.8 || range<13. || coast<15.)) shadow=getShadowMask();
  #endif

  float cells=texture2D(uBreeze,p*.0069+wind*.17).z;
  #ifndef TIDEPOST_LOW
  if (cameraPosition.y>12.) {
    vec2 displace=mat2(.541,.841,-.841,.541)*p*.00404+wind*.142;
    float reef=texture2D(uBreeze,displace).b;
    cells=mix(cells,reef,.421*smoothstep(12.,57.,cameraPosition.y));
  }
  #endif
  float shoal=smoothstep(.298,.817,cells+.129*(waves.b-.5));
  vec3 water=mix(basin,peak,sat(.034+.701*scatter+.245*shoal));
  water=mix(water,shal,.793*depth);
  water+=vec3(.0,.051,-.046)*shoal*(1.-uNight);
  if (depth>.002) {
    #ifdef TIDEPOST_LOW
    water+=smoothstep(.32,.81,chop.a)*vec3(.138,.151,.103)*depth*(1.-uNight);
    #else
    vec2 shoalUV=p*.036+(ridges.xy-.5)*.044+(waves.xy-.5)*.044+wind*.46;
    vec4 bed=texture2D(uBreeze,shoalUV);
    float caustics=smoothstep(.374,.812,.45*bed.a+.29*chop.a+.26*ridges.w);
    float pool=smoothstep(.218,.74,bed.b*.51+.49*waves.b);
    float sunlit=depth*(1.-.918*uNight)*(1.-.71*uStorm);
    water=mix(water,vec3(.038,.497,.504),.31*sunlit*(1.-pool));
    water+=sunlit*(vec3(.156,.065,.0)*pool+vec3(.173,.222,.186)*caustics)*(.41+.59*shadow);
    if (coast<5.2 && uDetail>.05) {
      vec3 through=refract(ray,normal,.7502);
      vec2 below=through.xz/max(.53,abs(through.y));
      vec2 uv=vCoast.xy+vShoreStep*(1.51*below+(chop.xy-.5)*.59);
      vec4 shelf=texture2D(uCoast,uv);
      float submersion=shelf.g;
      float lightRock=sat(.14+.76*shelf.b+.21*shelf.w+.21*caustics);
      vec3 teal=mix(vec3(.022,.201,.216),vec3(.36,.704,.559),lightRock);
      vec3 stone=mix(teal,vec3(.067,.166,.273),uNight);
      float transmission=(1.-submersion)*(1.-.53*roughness)*(1.-smoothstep(3.2,5.2,coast));
      water=mix(water,stone,transmission*.749);
    }
    #endif
  }
  water += vec3(.089,.076,.018)*smoothstep(.038,.39,vWorld.y)*(1.-uNight);
  water=mix(water,mix(vec3(.094,.25,.34),vec3(.049,.113,.191),uNight)+scatter*.085,uStorm*.83);

  // Local hull coordinates use the same -Z bow convention as the vessel.
  vec2 relative=p-uVessel.xy;
  vec2 ship=vec2(dot(relative,vec2(uVessel.w,-uVessel.z)),dot(relative,uVessel.zw));
  float keel=length(vec2(ship.x*.718,(ship.y-.13)*.286));
  float beam=1.422*sqrt(sat((ship.y+3.44)*.34))-.288*smoothstep(.60,3.52,ship.y);
  float hull=max(abs(ship.x)-beam,abs(ship.y)-3.36);
  float body=(1.-smoothstep(.61,1.45,keel))*uHull;
  float speed=smoothstep(.44,11.,abs(uSpeed));
  float flow=sin(ship.y*4.-uTime*(2.+speed*4.)+waves.z*4.);
  float forward=1.-smoothstep(-2.67,.16,ship.y);
  float wash=1.-smoothstep(.0,.23+speed*(.37+.29*forward),abs(hull-flow*.067-chop.z*.22));
  wash*=(.16+.65*speed+.134*forward)*uHull;
  float sleeve=max(trail.r,trail.g*.78);
  float suds=trail.b;
  float froth=max(max(suds*.75,sleeve),wash);
  float churn=sat(.71*trail.a+.69*trail.b+.47*breaking+.32*wash);

  float reflectionAmount=(.132+.603*roughness)*(1.-uStorm*.47);
  vec4 reflection=reflectedWorld(slope,range);
  vec3 sky=waterSky(mirror);
  vec3 surface=mix(water,sky,reflectionAmount);
  float weight=reflection.a*(.47+.28*roughness);
  surface=mix(surface,mix(water,reflection.rgb,.88),weight);
  float shadowWeight=.091+.182*depth+.104*body;
  surface*=1.-.29*body-shadowWeight*(1.-shadow)-.039*vCoast.w;
  surface=mix(surface,surface*vec3(.63,.85,.87),clamp(.61*body+.14*froth,.0,1.));
  surface=mix(surface,water+vec3(.028,.128,.164),churn*.502);

  // A sun-path broad lobe carries the colour. Intermittent sharp caps sparkle.
  vec3 warm=mix(vec3(1.,.685,.318),vec3(1.,.961,.77),day);
  vec3 glint=mix(warm,vec3(.48,.767,1.),uNight);
  float broad=pow(lightDot,45.);
  float fineSun=pow(lightDot,392.);
  float flash=smoothstep(.27,.48,fineSun);
  float strip=pow(dSky,38.)*.198;
  float lightPath=strip+broad*.303+fineSun*.562+flash*.51;
  lightPath*=1.-.252*smoothstep(14.,98.,cameraPosition.y);
  float shade=mix(shadow,1.,.59*(1.-depth)*(1.-body));
  lightPath*=sparkling*shade*(1.-reflection.a*.85)*(1.-.63*vCoast.w);
  surface+=lightPath*glint;
  if (uNight>.012 && dot(ship,ship)<169. && uHull>.5) {
    vec2 facingHull=vec2(dot(mirror.xz,vec2(uVessel.w,-uVessel.z)),dot(mirror.xz,uVessel.zw));
    vec3 localView=vec3(facingHull,mirror.y);
    vec3 lantern=normalize(vec3(-ship.x,-.907-ship.y,4.264-vWorld.y));
    vec3 cabin=normalize(vec3(sign(ship.x)*.816-ship.x,1.057-ship.y,2.143-vWorld.y));
    float lanternglow=pow(sat(dot(localView,lantern)),61.);
    float spill=pow(sat(dot(localView,cabin)),42.);
    float falloff=1.-smoothstep(2.,12.,length(ship));
    surface+=vec3(1.,.499,.118)*(.277*lanternglow+.253*spill)*uNight*falloff*(.71+.59*ridges.b);
  }
  float tip=smoothstep(.623,.906,ridges.w)*smoothstep(.62,.91,chop.a);
  tip*=smoothstep(.38,.69,fine.b)*smoothstep(-.045,.237,vWorld.y);
  surface+=vec3(.91,.99,1.)*tip*(.37+.39*day)*(1.-uNight);

  float grit=chop.a*.3+fine.a*.31+waves.b*.39;
  float shore=coast - .613*waves.b - vWorld.y*.965 + .18*flow*body;
  shore+=.366*(chop.b-.5)+.165*brush;
  float trim=1.-smoothstep(.046,.58+uStorm*.46,shore+grit*.238);
  float breakPhase=coast*2.18+uWind*1.522-3.074*waves.z+vWorld.y*3.;
  breakPhase+=.594*brush+.463*chop.b;
  float shoreMask=1.-smoothstep(.47,5.26,shore);
  float breaker=smoothstep(.686,.94,cos(breakPhase))*shoreMask;
  float foamMix=grit+.07*flow*body;
  float lace=smoothstep(.319,.72,foamMix*.6+.4*ridges.w);
  float foam=trim*(.41+.46*lace)+breaker*smoothstep(.11,.61,foamMix)+shoreMask*.194*lace;
  float crest=smoothstep(.22,.58,vWorld.y+waves.z*.16+chop.w*.088);
  foam+=crest*smoothstep(.44,.67,foamMix)*(.42+uStorm*.84);
  if (max(churn,froth)>.005) {
    float rolls=.5+.5*sin(1.46*ship.y+waves.b*4.-uTime*1.87);
    vec2 mist=p*.072+(waves.rg-.5)*.084+torque*.137+wind*1.44;
    #ifdef TIDEPOST_LOW
      vec4 knots=waves;
    #else
      vec4 knots=texture2D(uBreeze,mist);
    #endif
    float curls=smoothstep(.21,.75,.55*knots.a+.29*chop.a+.16*fine.z);
    float bubbles=smoothstep(.154,.637,.69*foamMix+.31*knots.z);
    float broken=smoothstep(.073,.91,froth+.103*bubbles);
    float cap=broken*(.193+.465*bubbles+.286*rolls)+.292*curls*churn;
    float veil=churn*(.063+.21*bubbles+.18*curls);
    float tendrils=smoothstep(.42,.663,cap+.22*curls+.096*knots.z);
    foam+=veil+.56*cap+.376*tendrils;
  }
  if (uStorm>.12 && range<34. && uDetail>.1)
    foam+=raindrop(p*1.28)*.40*uStorm*(1.-smoothstep(18.,34.,range));
  vec3 salt=mix(vec3(.929,1.,.962),vec3(.292,.601,.704),uNight);
  salt=mix(salt,vec3(1.,.874,.714),.51*dusk);
  salt=mix(salt,vec3(.362,.923,.978),magic*.72);
  salt*=.74+.26*shadow;
  foam=sat(foam);
  surface=mix(surface,salt,foam*.92);

  // Swirls of sea fire collect in the crest of each breaking wave.
  float wakeGlow=sat(churn*.53+foam*.68);
  float sparks=smoothstep(.64,.87,.36*chop.b+.37*fine.a+.27*waves.b);
  float fluorescence=.057*nightSea+magic;
  float tide=magic*smoothstep(.31,.74,cells*.68+waves.b*.24+.15*pulse);
  vec3 plankton=vec3(.025,.743,.81)*(.43+.57*detail);
  surface+=plankton*(fluorescence*(wakeGlow*.39+sparks*.96)+tide*(.076+foam*.16+fine.a*.16));
  surface+=plankton*nightSea*body*.086;
  if (uRare.w>.001) {
    vec2 deep=p*.0063+wind*.139;
    vec2 drift=vec2(texture2D(uBreeze,deep+.243).b,texture2D(uBreeze,deep-.13).b);
    float swirl=texture2D(uBreeze,deep+.291*(drift-.5)-wind*.069).b;
    float luminous=texture2D(uBreeze,p*.066+drift*.367+wind*.36).a;
    float thread=1.-smoothstep(.018,.21,abs(swirl-.595));
    float current=thread*(.146+.207*chop.a+.3*luminous);
    float glow=smoothstep(.41,.714,swirl)*(.218+.53*foam+.31*waves.a);
    float links=smoothstep(.27,.79,swirl)*smoothstep(.5,.81,luminous*.64+fine.b*.4);
    vec3 cool=mix(vec3(.158,.418,1.),vec3(.038,.94,.828),smoothstep(.27,.74,cells));
    surface+=uRare.w*(cool*(current+glow)+vec3(.37,.96,1.)*links)*(.38+.62*detail);
  }
  if(uEchoCount>0) {
    float life=.82+.24*smoothstep(.29,.76,fine.w);
    float halo=life*echo.x*(1.-.41*foam);
    float light=life*echo.y;
    surface=mix(surface,vec3(1.,.808,.412),sat(halo*.69));
    surface+=vec3(.649,.424,.162)*halo*.61;
    surface=mix(surface,vec3(.29,.97,1.),sat(light*.61));
    surface+=vec3(.39,.716,1.)*light*.73;
  }
  float fog=1.-exp(-sq(max(0.,mix(vDistance,range,.42))*uDensity*.809));
  vec3 horizon=marineHaze(ray,basin);
  surface=mix(surface,horizon,fog);
  vec3 excess=max(vec3(.0),surface-.876);
  surface=min(surface,vec3(.876))+excess/(1.+excess*7.16);
  gl_FragColor=outputColor(surface);
}
`

/**
 * More than half of the vertices serve the first 30 metres. The mesh then
 * expands rapidly to meet the horizon, including when the camera rolls.
 */
export function grid(q: Quality) {
  const divisions = q === 'high' ? 208 : q === 'medium' ? 150 : 98
  const geom = new THREE.PlaneGeometry(2,2,divisions,divisions)
  const p = geom.getAttribute('position')
  for (let i=0; i<p.count; i++) {
    const x = p.getX(i), z = -p.getY(i)
    const r = Math.max(Math.abs(x),Math.abs(z))
    const stretch = 31+66*r*r+120*r**5+982*r**13
    p.setXYZ(i,x*stretch,0,z*stretch)
  }
  geom.deleteAttribute('normal')
  geom.deleteAttribute('uv')
  return geom
}

export function makeWater(uniforms: Record<string, THREE.IUniform>, coast: string, q: Quality) {
  const material = new THREE.ShaderMaterial({
    name: 'Tidepost · ocean',
    defines: q==='low'?{TIDEPOST_LOW:1}:{},
    vertexShader: coast + vertex, fragmentShader: fragment,
    lights: true, toneMapped: false,
    uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.lights), ...uniforms }
  })
  const mesh = new THREE.Mesh(grid(q),material)
  mesh.name = 'Tidepost · sea'
  mesh.renderOrder = 970
  mesh.receiveShadow = true
  mesh.frustumCulled = false
  return mesh
}
