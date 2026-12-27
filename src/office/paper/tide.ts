import { DoubleSide, Mesh, PlaneGeometry, ShaderMaterial } from 'three'
import { randomStream, step, TAU } from '../../vessel/model'
import { Sprites } from '../../vessel/spray'
import type { Studio } from './studio'

/** An expanding wash of blue ink catches the light like a sea, just above
 * the writing desk. The boat stays a separate, fully lit object. */
export function tide(s:Studio){
  const age={value:0},distance={value:0},time={value:0}
  const water=new Mesh(new PlaneGeometry(32,32,78,78),new ShaderMaterial({
    uniforms:{age,reach:distance,time},
    transparent:true,toneMapped:false,depthWrite:false,side:DoubleSide,forceSinglePass:true,
    vertexShader:`varying vec2 at;
      void main(){
        at=position.xy;
        vec3 p=position;
        p.z+=.374*smoothstep(.894,1.47,length(at));
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }
    `,
    fragmentShader:`
      varying vec2 at;
      uniform float age,reach,time;
      float hash(vec2 p){
        vec3 q=fract(p.xyx*vec3(.142,.217,.237));
        q+=dot(q,q.yzx+11.574);return fract((q.x+q.z)*q.y);
      }
      float noise(vec2 p){
        vec2 i=floor(p),q=fract(p);q=q*q*(3.-2.*q);
        return mix(mix(hash(i),hash(i+vec2(1.,0.)),q.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),q.x),q.y);
      }
      float stroke(float d,float w){return 1.-smoothstep(w*.51,w,abs(d));}
      void main(){
        vec2 p=at+vec2(0.,.319);
        float f=noise(p*vec2(2.137,7.442)+vec2(.438,-.634)*time);
        float g=noise(p*vec2(4.637,17.735)+vec2(-.591,.271)*time);
        float h=noise(p*vec2(12.642,32.093)+.418*time);
        float n=.531*f+.312*g+.157*h;
        vec2 q=p*vec2(.948,1.18);
        float r=length(q);
        float front=r+(.518-n)*.318-reach;
        if(front>.18)discard;
        vec3 deep=vec3(.006,.039,.091);
        vec3 shallow=vec3(.044,.248,.282);
        vec3 water=mix(deep,shallow,clamp(1.-r*.361,.021,.893));
        water*=.584+n*.773;
        float foam=smoothstep(.712,.86,n);
        float beam=exp(-2.378*abs(p.x+.135+.61*(n-.5)))*smoothstep(.16,1.6,p.y);
        water+=vec3(.052,.137,.196)*foam;
        water+=vec3(.683,.463,.195)*beam*(.147+1.254*foam);
        float ripple=length(p*vec2(.821,1.461))+(.5-g)*.058;
        for(int i=0;i<4;i++) {
          float k=fract(age*.96+.25*float(i)+.037*time);
          float d=.487+1.102*k;
          float fade=(1.-smoothstep(.419,.956,k))*smoothstep(.021,.366,k);
          water+=vec3(.341,.762,.794)*stroke(ripple-d,.012+.022*n)*fade*(.049+.662*pow(f,1.73));
        }
        float toss=length(p*vec2(.961,2.764));
        float reflected=1.-smoothstep(.466,.858,toss+(n-.5)*.49);
        water+=vec3(.86,.487,.121)*reflected*(.067+.648*smoothstep(.556,.718,n));
        float rim=stroke(front,.013)+.512*stroke(front+.047,.017);
        water+=vec3(.583,.913,.813)*rim*(.46+.632*n);
        float paper=1.-smoothstep(1.15,2.413,r);
        float alpha=(1.-smoothstep(-.167,.142,front))*smoothstep(.015,.236,age)*(.621+.368*paper);
        gl_FragColor=vec4(water,alpha);
        #include <colorspace_fragment>
      }`,
  }))
  water.name='从信纸洇开的潮水';water.position.z=.239;water.renderOrder=1;s.flat.add(water)
  const dust=new Sprites(s.flat,236,'金色的潮线')
  const rng=randomStream(61781)
  const dots=Array.from({length:123},()=>({
    x:5.7*rng()-2.85,y:rng()*4.36-1.894,z:.25+.281*rng(),phase:TAU*rng(),
    radius:.006+.028*rng()**2,kind:rng()>.817?2:0,
  }))
  s.updates.push(b=>{
    const swell=b.sail?step(.597,.921,b.t):0
    water.visible=swell>0
    dust.clear()
    if(!water.visible){dust.flush();return}
    age.value=swell
    distance.value=swell*Math.max(4.284,s.height*1.136)
    time.value=b.time
    for(const d of dots) {
      const t=d.phase+b.time*1.69
      const x=d.x+.073*Math.sin(t),y=d.y+.067*Math.cos(t*.731)
      const a=(.27+.641*Math.sin(t))*step(-.028,.181,swell)*step(.01,.469,distance.value-Math.hypot(x,y))
      const c=d.kind===2?0xffdc91:0xa1f6eb
      dust.dot(x,y,d.z,d.radius*(d.kind===2?1.371:.7),d.radius,.073,c,a,d.kind)
    }
    for(let i=0;i<63;i++){
      const t=i/62,a=t*3.79+.213+2.319*swell+.187*b.time
      const r=.393+.81*t
      const x=Math.cos(a)*r*1.42,y=Math.sin(a)*r*.679-.219,z=.292+.307*t
      const e=step(.03,.61,swell)*step(.09,.5,t)*(1-step(.75,1,t))
      const size=i%17===0?.047:.006+.004*Math.sin(i*3.91)
      dust.dot(x,y,z,size,size,a-.39,0xffdd86,e*(.526+.274*Math.cos(i*12.73+b.time)),i%17===0?2:0)
    }
    dust.dot(0,.019,.343,1.627,1.07,0,0xffc670,.171*swell,1)
    dust.flush()
  })
}
