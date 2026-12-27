import * as THREE from 'three'
import { atmosphereDeclarations } from './ephemeris'
import { rareSkyGLSL } from './phenomena'

export const skyShared = /* glsl */`
vec2 angular(vec3 ray) {
  return vec2(atan(ray.x+1e-7,-ray.z),asin(clamp(ray.y,-1.,1.))) * rad + vec2(.5,0.);
}

// UVs wrap at due south. A derivative taken across that branch cut would
// select the coarsest mip for one strip of pixels all the way up the sky.
vec4 cloudLayer(sampler2D tex,vec2 uv) {
  vec2 dx=dFdx(uv),dy=dFdy(uv);
  dx.x-=floor(dx.x+.5);
  dy.x-=floor(dy.x+.5);
  return textureGrad(tex,uv,dx,dy);
}
vec4 cloudsAt(vec2 uv) { return cloudLayer(uClouds,uv); }

vec3 skyGradient(vec3 ray) {
  float h = max(0.,ray.y);
  vec3 sky = mix(haze(ray),topSky(h),1.-exp(-h*mix(5.15,7.33,dayLight())));
  float distanceSun = length(ray-sunlightDir);
  float golden = duskLight();
  float sunset=1.-smoothstep(.0,.284,sunlightDir.y);
  float shore=exp(-sq((h-.056)*8.8));
  vec3 peach=mix(vec3(1.,.774,.538),vec3(1.,.471,.285),sunset);
  float reach=exp(-1.82*distanceSun);
  sky = mix(sky,peach, (.329+.544*shore)*golden*reach*(1.-uStorm));
  return sky;
}

vec3 cloudLit(float alignment) {
  vec3 lit = mix(vec3(1.,.758,.519),vec3(1.,.997,.942),sqrt(dayLight()));
  lit = mix(lit,vec3(1.,.95,.73),duskLight()*alignment);
  lit = mix(lit,vec3(.337,.53,.697),uNight);
  return mix(lit,mix(vec3(.65,.758,.79),vec3(.17,.248,.32),uNight),uStorm);
}

vec3 cloudBase(float alignment) {
  vec3 shade = mix(vec3(.582,.421,.539),vec3(.494,.683,.817),dayLight());
  shade = mix(shade,vec3(.894,.49,.37),duskLight()*alignment*.66);
  shade = mix(shade,vec3(.069,.132,.277),uNight);
  return mix(shade,mix(vec3(.193,.298,.39),vec3(.045,.081,.144),uNight),uStorm);
}

vec2 drift(vec2 polar) {
  return vec2(polar.x - uWind*.00014, polar.y * 7.111111);
}
`

const vertex = /* glsl */`
varying vec3 vRay;
void main() {
  vec2 offset=vec2(projectionMatrix[2].x,projectionMatrix[2].y);
  vec2 f=vec2(projectionMatrix[0].x,projectionMatrix[1].y);
  vRay = vec3((position.xy+offset)/f,-1.) * mat3(viewMatrix);
  gl_Position=vec4(position.xy,1.,1.);
}
`

const fragment = atmosphereDeclarations + skyShared + rareSkyGLSL + /* glsl */`
varying vec3 vRay;
uniform sampler2D uRidges;
uniform sampler2D uScatter;
uniform sampler2D uMoon;
uniform float uDetail;

vec3 cellNoise(vec2 q) {
  vec3 p=fract(vec3(q.xyx)*vec3(.1061,.1033,.0973));
  p+=dot(p,p.yxz+33.33);
  return fract((p.xxy+p.yxx)*p.zyx);
}

vec3 stars(vec2 uv, float scale, float starRadius, float sparsity) {
  vec2 coord = uv * scale;
  vec2 id = floor(coord);
  vec3 r = cellNoise(id);
  vec2 anchor = .154+.692*r.xy;
  vec2 delta = fract(coord) - anchor;
  float width = max(starRadius,.38*length(fwidth(coord)));
  float intensity = min(1.,starRadius/width) * smoothstep(sparsity,1.,r.z);
  float light = 1.-smoothstep(.0,width,length(delta));
  vec2 margins=min(anchor,1.-anchor);
  float haloRadius=min(.383,min(margins.x,margins.y));
  float halo = sq(max(0.,1.-length(delta)/haloRadius));
  float shimmer = .805+.195*cos(25.*r.x+uTime*(.6+r.y*2.5));
  vec3 tint = mix(vec3(.66,.868,1.),vec3(1.,.936,.755),r.y);
  return tint*(light*1.35 + .199*halo)*intensity*shimmer;
}

vec3 aurora(vec2 angularCoord, vec3 ray) {
  vec2 p = vec2(angularCoord.x,angularCoord.y*tau);
  vec2 scroll = vec2(uTime*.008,uTime*.014);
  float meander = textureLod(uBreeze, vec2(p.x*3.,.36)+scroll*.11,0.).z - .5;
  float hem = .234+.063*sin(p.x*tau*6.+uTime*.183) + .16*meander;
  hem += .089*sin(p.x*tau*3.+uTime*.08);
  float primary = p.y-hem;
  float second = p.y - hem*.96 - .18 - meander * .34;
  float glow = smoothstep(-.028,.015,primary)*exp(-abs(primary)*8.);
  glow += .62*smoothstep(-.021,.026,second)*exp(-abs(second)*11.);
  float warp=meander*.083+p.y*.012;
  float fringe = textureLod(uBreeze,vec2((p.x+warp)*23.-scroll.x,.016*p.y+scroll.y),.85).z;
  float curtain = textureLod(uBreeze,vec2((p.x+warp)*8.+scroll.x*.3,.135*p.y-scroll.y*.85),.29).z;
  vec3 tint = mix(vec3(.12,.95,.721),vec3(.422,.219,.78),smoothstep(.058,.34,primary));
  return tint*glow*(fringe*.41+curtain*.80)*smoothstep(.04,.13,ray.y);
}

vec3 starfield(vec3 ray, vec2 polar) {
  float angle=uTime*.000093;
  ray.xz=mat2(cos(angle),sin(angle),-sin(angle),cos(angle))*ray.xz;
  vec3 pole = normalize(vec3(.74,.55,.437));
  vec3 tangent = normalize(cross(pole, vec3(.0,1.,0.)));
  vec3 bitangent = cross(tangent,pole);
  float across = dot(pole,ray);
  vec2 band = vec2(atan(dot(tangent,ray),dot(bitangent,ray))*rad,across);
  float filaments = textureLod(uBreeze, band*vec2(6.,1.15),.0).z;
  float dust = textureLod(uBreeze, band*vec2(17.,3.)+vec2(.17,.62),.23).z;
  float galactic = exp(-sq((across+.12*(filaments-.5))*5.1));
  vec3 colour = mix(vec3(.117,.35,.51),vec3(.411,.234,.468),filaments);
  colour *= galactic * (.15+filaments*.68+dust*.2) * smoothstep(.17,.8,dust+.016);
  // Stereographic projection has neither a longitude seam nor a pinched
  // pole. Looking straight up in the camera leaves the stars circular.
  vec2 chart = .212*ray.xz/(1.+ray.y)+vec2(.34,.21);
  vec3 pinpoints = stars(chart,381.,.064,.756);
  if (uDetail > .1) pinpoints += stars(chart,816.,.093,.59)*(.36+galactic*.56);
  vec3 bright = stars(chart*vec2(1.,1.001)+.31,144.,.045,.855);
  colour += pinpoints+bright*1.4;
  // A meteor occasionally crosses a sector of the vault.
  float moment = uTime*.094+.036;
  vec3 seed = cellNoise(vec2(floor(moment),.58));
  vec2 off = (fract(polar - vec2(seed.x,.057+seed.y*.079)+.5)-.5)*tau;
  vec2 dir = normalize(vec2(seed.z*2.-1.,-.68));
  float t = fract(moment);
  float along = t*7.1 - dot(off,dir);
  float distanceToPath = abs(dot(off,vec2(-dir.y,dir.x)));
  float streak = smoothstep(-.003,.001,along)*exp(-abs(along)*9.)*exp(-distanceToPath*690.);
  colour += vec3(.72,.874,1.)*streak*smoothstep(.001,.012,t)*(1.-smoothstep(.046,.112,t));
  if (uMagic > .005) colour += uMagic * aurora(polar,ray);
  return colour*smoothstep(.015,.29,ray.y)*uNight*(1.-uStorm);
}

vec3 disk(vec3 sky, vec3 ray) {
  float r = length(ray-sunlightDir);
  float moonR = length(ray-moonDir);
  float radiance = smoothstep(-.114,.058,sunlightDir.y);
  float gold = duskLight();
  float sunSize = mix(.022,.031,gold);
  vec3 warm = mix(vec3(1.,.939,.81),vec3(1.,.651,.275),gold);
  vec3 result = sky + warm*(.397*exp(-r*14.)+.125*exp(-r*3.6))*radiance;
  vec3 axis = normalize(cross(vec3(0.,1.,0.),sunlightDir));
  vec2 disc = vec2(dot(axis,ray),dot(cross(axis,sunlightDir),ray));
  float azimuth = atan(disc.y,disc.x);
  float ring = textureLod(uBreeze,vec2(azimuth*rad*3.-.029*uWind,.67),.64).b;
  float spokes = pow(abs(sin(azimuth*7.)),9.);
  float beams = .58*spokes+.74*ring*ring;
  result += warm*beams*.112*exp(-r*7.)*radiance;
  float body = 1.-smoothstep(sunSize-.001,sunSize+.001,r);
  result = mix(result,vec3(1.36,1.26,1.021),body * smoothstep(-.037,.01,sunlightDir.y));
  vec3 moonTint = vec3(.63,.83,1.);
  result += moonTint*(.23*exp(-moonR*8.)+.334*exp(-moonR*22.))*uNight;
  if (moonR < .048 && uNight > .001) {
    vec3 east=normalize(cross(moonDir,vec3(0.,1.,0.)));
    vec2 p=vec2(dot(ray,east),dot(ray,cross(east,moonDir)));
    float albedo=texture2D(uMoon,.5+p*12.5).r;
    vec3 highlands=vec3(.946,.976,1.02)*albedo;
    highlands+=vec3(.0,.035,.093)*(1.-albedo);
    result=mix(result,highlands,uNight*(1.-smoothstep(.0391,.0409,moonR)));
  }
  return mix(result,sky,smoothstep(.04,.98,uStorm));
}

vec3 cloudscape(vec3 sky, vec3 ray, vec2 polar) {
  vec2 sheet=ray.xz/(max(.015,ray.y)+.085);
  vec2 gust=vec2(-.005,.003)*uWind;
  vec2 silk=mat2(.869,.495,-.495,.869)*sheet;
  vec2 wavelets=texture2D(uBreeze,sheet*.113+gust*.149).rg-.5;
  vec2 stretch=silk*vec2(.051,.183)+gust*.17+.043*wavelets;
  float high=texture2D(uBreeze,stretch).z;
  float fibres=texture2D(uBreeze,stretch*vec2(2.17,3.45)+gust*.214+.141*high).z;
  float scud = smoothstep(.374,.762,.657*high+.343*fibres);
  float gossamer=0.;
  if (uDetail>.1) {
    vec2 line=stretch*vec2(1.93,6.4)+gust*.43+vec2(high*.23,.13*fibres);
    float shafts=texture2D(uBreeze,line).b;
    gossamer=smoothstep(.33,.76,shafts)*smoothstep(.37,.71,high);
  }
  float alignment = max(0.,dot(sunlightDir,ray));
  vec3 tint=cloudLit(pow(alignment,8.));
  vec3 shade=cloudBase(pow(alignment,5.));
  vec3 overcast = mix(shade,tint,.18+high*.64);
  sky = mix(sky,overcast,uStorm*smoothstep(-.01,.21,ray.y));
  vec3 silkTint=mix(tint,vec3(1.,.702,.496),duskLight()*.36);
  sky = mix(sky,silkTint, ((.224+.053*uStorm)*scud+.149*gossamer)*smoothstep(.068,.31,ray.y)*(1.-.597*uNight));
  if (ray.y>.754 || ray.y < -.025) return sky;
  vec2 uv=drift(polar);
  vec2 warpUv = vec2(uv.x*7.,uv.y) + gust*.033;
  vec2 warp=vec2(textureLod(uBreeze,warpUv,0.).z,textureLod(uBreeze,warpUv+.347,0.).z)-.5;
  vec2 fine=vec2(textureLod(uBreeze,warpUv*4.+.21,.81).z,textureLod(uBreeze,warpUv*4.-.4,.81).z)-.5;
  uv+=(warp*.0066 + fine*.0023)*vec2(1.,5.77);
  vec4 cloud = cloudsAt(uv);
  vec4 baffle=cloudLayer(uScatter,uv+vec2(.000219,.00152));
  vec2 normal=2.*cloud.xy-1.;
  vec3 sunOrMoon = mix(sunlightDir,moonDir,uNight);
  float lateral = dot(sunOrMoon,normalize(vec3(-ray.z,0.,ray.x)));
  float above=sat(sunOrMoon.y);
  float selfShadow=mix(baffle.r,baffle.g,.5+.5*lateral);
  selfShadow=mix(selfShadow,baffle.b,.443+.46*above);
  float edge = cloudsAt(uv+vec2(.00212*lateral,.00561+.00366*above)).w;
  float rim = sat(cloud.w-edge);
  float back=pow(alignment,6.)*(1.-uNight);
  float thin=1.-baffle.a;
  float key=.41*normal.x*lateral+(.24+.17*above)*normal.y;
  float light=key + .47*cloud.b + .218 + .091*fine.x - .326*selfShadow;
  float fill=.222*smoothstep(.076,.137,light)+.261*smoothstep(.283,.356,light);
  fill+=.517*smoothstep(.131,.828,light)+.18*thin;
  float sunset=duskLight();
  vec3 colour=mix(shade,tint,sat(fill));
  vec3 rose=mix(vec3(.859,.422,.39),vec3(.999,.69,.49),fill);
  colour=mix(colour,rose, (.236+.35*back)*sunset*(1.-uStorm));
  float glow=pow(alignment,20.)*(1.-uNight);
  vec3 silver=mix(vec3(1.,.965,.793),vec3(.65,.821,1.),uNight);
  float rimLight=glow*(.165+.68*rim+.37*thin)+.138*rim+.192*back*thin;
  colour=mix(colour,silver,sat(rimLight)*(1.-uStorm));
  colour+=silver*rim*(.091+.11*glow)*(1.-.77*uStorm);
  float amount=smoothstep(.061,.938,cloud.w)*smoothstep(-.041,.108,ray.y);
  amount*=(1.-.377*uNight)*(1.-.25*uStorm);
  return mix(sky,colour,amount);
}

// Forward scattering in thin humid air between sunlit cloud banks. A sample
// towards the light attenuates each shaft when a dense lobe passes in front.
vec3 shafts(vec3 sky,vec3 ray) {
  vec3 axis=normalize(cross(sunlightDir,vec3(0.,1.,0.)));
  vec3 up=cross(axis,sunlightDir);
  vec2 disc=vec2(dot(axis,ray),dot(up,ray));
  float angle=atan(disc.y,disc.x+1e-6)*rad;
  float radius=length(ray-sunlightDir);
  float wind=uWind*.0016;
  float first=textureLod(uBreeze,vec2(angle*3.+wind,.452),.54).b;
  float fine=textureLod(uBreeze,vec2(angle*13.-wind*.41,.713),1.).b;
  float lobe=smoothstep(.283,.756,first*.63+fine*.37);
  vec3 probe=normalize(mix(ray,sunlightDir,.522));
  float blocker=textureLod(uClouds,drift(angular(probe)),1.63).w;
  float falloff=exp(-1.71*radius)*smoothstep(.034,.093,radius);
  float visible=smoothstep(-.032,.11,sunlightDir.y)*(1.-smoothstep(.35,.93,sunlightDir.y));
  float scatter=(.145+.86*duskLight())*(1.-uStorm)*visible*(1.-.64*blocker);
  float broad=pow(abs(sin(angle*tau*6.5+.19)),8.);
  float under=1.-smoothstep(-.17,.118,disc.y);
  vec3 coating=vec3(1.,.796,.484)*(.128*lobe+.057*broad)*(.61+.67*under);
  return sky+coating*scatter*falloff;
}

vec3 islandsInMist(vec3 sky, vec3 ray, vec2 polar) {
  if (ray.y > .184 || ray.y < -.002) return sky;
  vec4 ranges = texture2D(uRidges, vec2(polar.x,.5));
  vec4 ceiling=vec4(.171,.149,.113,.081);
  vec4 contour = ranges*ceiling;
  float sun = pow(max(0.,dot(sunlightDir,ray)),12.)*(1.-uNight);
  float temp = .646*sun*duskLight();
  vec3 mountain = mix(vec3(.137,.342,.486),vec3(.024,.051,.149),uNight);
  mountain = mix(mountain,vec3(.548,.225,.294),temp);
  vec3 bank = haze(ray);
  float fade = (1.-.72*uStorm)*(1.-sun*.18)*smoothstep(.0,.0087,ray.y);
  float wisps=textureLod(uBreeze,vec2(polar.x*7.-uWind*.00094,ray.y*6.7),.51).b;
  float cloudFog=smoothstep(.344,.781,wisps)*exp(-ray.y*25.);
  vec3 key=mix(sunlightDir,moonDir,uNight);
  float lateral=dot(key,normalize(vec3(-ray.z,0.,ray.x)));
  float offset=lateral*(.0043+.00256*wisps+.013*ray.y);
  vec4 trail=texture2D(uRidges,vec2(polar.x+offset+.016*ray.y,.5));
  vec4 faces=smoothstep(vec4(-.061),vec4(.099),ranges-trail);
  vec4 layers=(1.-smoothstep(contour-.00078,contour+.00078,vec4(ray.y)))*smoothstep(vec4(.0),vec4(.026),ranges);
  vec4 slope=smoothstep(vec4(.0),max(contour,vec4(.013)),vec4(ray.y));
  vec4 base=vec4(.255,.404,.573,.684)*(.61+.39*slope);
  vec4 depth=base*(1.-.396*cloudFog)*(1.-.205*faces);
  float strength=.0;
  for (int i=0;i<4;i++) strength=mix(strength,max(depth[i],strength),layers[i]);
  vec3 hills=mix(bank,mountain,strength);
  vec3 veil=mix(vec3(.776,.809,.843),vec3(.201,.297,.437),uNight);
  hills=mix(hills,veil,.052*wisps);
  float silhouette=sat(dot(layers,vec4(1.)))*fade;
  return mix(sky,hills,silhouette);
}

// Distant curtains of rain descend from the bank and dissolve into sea mist.
vec3 squalls(vec3 sky,vec3 ray,vec2 polar) {
  float bearing=polar.x-uWind*.000336;
  float drift=ray.y*dot(vec2(-ray.z,ray.x),vec2(.078,.021));
  vec2 grid=vec2((bearing+drift)*4.,ray.y*.481);
  float weather=textureLod(uBreeze,grid,1.15).b;
  float veils=textureLod(uBreeze,grid*vec2(4.,1.46)+vec2(.0,uWind*.015),1.).b;
  float rain=(.64*weather+.36*veils);
  float cloud=textureLod(uClouds,vec2(polar.x-uWind*.00014,.188),2.6).w;
  float hanging=smoothstep(.27,.72,rain)*(.31+.69*cloud);
  float strength=smoothstep(.24,.95,uStorm)*(1.-smoothstep(.065,.248,ray.y));
  vec3 mist=mix(vec3(.681,.765,.771),vec3(.189,.266,.352),uNight);
  return mix(sky,mist,hanging*strength*.421);
}

void main() {
  vec3 ray = normalize(vRay);
  vec2 polar = angular(ray);
  vec3 sky = skyGradient(ray);
  if (uNight > .003 && ray.y>.0) sky += starfield(ray,polar);
  sky = disk(sky,ray);
  sky = cloudscape(sky,ray,polar);
  if (uDetail>.12 && dot(ray,sunlightDir)>.24 && uNight<.956) sky=shafts(sky,ray);
  vec3 source=sunlightDir.y>=.0 ? sunlightDir : moonDir;
  if (uRare.x>.001) sky=bow(sky,ray,source);
  if (uRare.z>.001) sky=iceCrystals(sky,ray,source);
  sky = islandsInMist(sky,ray,polar);
  if (uStorm>.24 && ray.y<.25) sky=squalls(sky,ray,polar);
  if (ray.y<.0) {
    vec3 sea=mix(vec3(.028,.307,.49),vec3(.014,.332,.613),dayLight());
    vec3 blue=mix(sea,vec3(.018,.082,.201),uNight);
    sky=marineHaze(ray,blue);
  }
  gl_FragColor=outputColor(sky);
}
`

export function makeSky(uniforms: Record<string, THREE.IUniform>) {
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute([-1,-1,0, 3,-1,0, -1,3,0],3))
  const material = new THREE.ShaderMaterial({
    name: 'Tidepost · sky vault', vertexShader: vertex, fragmentShader: fragment,
    uniforms, depthWrite: false, toneMapped: false
  })
  const mesh = new THREE.Mesh(geometry,material)
  mesh.name = 'Tidepost · vault of weather'
  mesh.renderOrder = 999
  mesh.frustumCulled = false
  return mesh
}
