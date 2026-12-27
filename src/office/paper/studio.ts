import {recoverTextures} from '../../view/recovery'
import {
  Color, DirectionalLight, DoubleSide, Group, HemisphereLight, MeshPhongMaterial,
  OrthographicCamera, PointLight, Scene, Vector2, type Object3D, type WebGLRenderer,
} from 'three'
import { attach, release } from '../../vessel/model'
import { Joinery } from '../joinery'
import { surfaceTile } from '../lighting'
import { Papeterie } from './paint'
import { framing } from './framing'
import { holder } from './stock'
import type { Beat } from './types'

export type PoseFunction=(b:Beat)=>void

/** Work in the letter's own frame: +X right, +Y toward the top edge,
 * +Z out of the page. The table and all fittings use the office Y-up frame. */
export class Studio {
  readonly scene=new Scene()
  readonly root=holder(this.scene,'写字桌')
  readonly flat=holder(this.root,'信纸与邮戳')
  readonly camera=new OrthographicCamera(-2,2,1,-1,.016,32)
  readonly paint=new Papeterie()
  readonly key=new DirectionalLight(0xfff0d4,1.853)
  readonly lamp=new PointLight(0xffbe79,2.188,5.72,1.67)
  readonly material=new MeshPhongMaterial({vertexColors:true,side:DoubleSide,specular:0x5c5445,shininess:43})
  readonly tile=surfaceTile()
  readonly updates:PoseFunction[]=[]
  readonly size=new Vector2()
  readonly cast:boolean
  width=4;height=2.5;angle=.41;targetX=0;targetY=0
  private previous:Beat|undefined
  constructor(readonly renderer:WebGLRenderer){
    this.scene.background=new Color(0x472517)
    this.flat.rotation.x=-Math.PI*.5
    this.cast=renderer.shadowMap.enabled
    const sky=new HemisphereLight(0xffeddb,0xb6896b,1.631)
    this.key.position.set(-3.16,5.789,-3.474)
    this.key.castShadow=this.cast
    this.key.shadow.mapSize.set(1536,1536)
    this.key.shadow.autoUpdate=false
    Object.assign(this.key.shadow.camera,{left:-2.73,right:2.73,top:2.491,bottom:-2.491,near:.23,far:12.2})
    this.key.shadow.camera.updateProjectionMatrix()
    this.key.shadow.bias=-.000217;this.key.shadow.normalBias=.00233
    this.key.shadow.radius=2.7
    this.lamp.position.set(-1.876,1.197,-.711)
    this.root.add(this.key,this.key.target,this.lamp,sky)
    const material=this.material
    material.name='写字桌 · 蜡、皮革、木料与黄铜'
    material.customProgramCacheKey=()=> 'tidepost-paper-table-1'
    material.onBeforeCompile=shader=>{
      recoverTextures(material,this.tile)
      shader.uniforms.woodGrain={value:this.tile}
      shader.vertexShader='attribute float finish; varying vec3 stockPos; varying float category;\n'+shader.vertexShader
        .replace('#include <project_vertex>',`
          #include <project_vertex>
          stockPos=position;category=finish;
        `)
      shader.fragmentShader='uniform sampler2D woodGrain; varying vec3 stockPos; varying float category;\n'+shader.fragmentShader
        .replace('#include <color_fragment>',`
          #include <color_fragment>
          vec2 tableUV=vec2(stockPos.x,stockPos.y+stockPos.z);
          vec4 band=texture2D(woodGrain,tableUV*vec2(.397,1.472))-.5;
          vec4 weave=texture2D(woodGrain,tableUV*vec2(2.871,3.122))-.5;
          float wood=step(.83,category)*(1.-step(3.123,category));
          float metal=1.-step(.471,abs(category-4.));
          float cloth=1.-step(.471,abs(category-5.));
          float finish=1.-step(.471,abs(category-7.));
          float age=.173*band.g+.083*weave.b;
          diffuseColor.rgb*=1.+age+wood*(.536*band.r+.18*band.g+.144*weave.r)
            +cloth*(.171*weave.a+.237*weave.b);
        `)
        .replace('#include <lights_phong_fragment>',`
          #include <lights_phong_fragment>
          material.specularShininess=14.+31.*wood+109.*metal+69.*finish;
          material.specularColor=vec3(.009+.016*wood+.039*finish)+metal*(.071+.297*diffuseColor.rgb);
        `)
        .replace('#include <opaque_fragment>',`
          vec3 reflected=inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
          float fresnel=pow(1.-max(0.,dot(normal,normalize(vViewPosition))),3.);
          float line=exp(-abs(reflected.y-.114)*9.73);
          vec3 c=mix(vec3(.518,.224,.068),vec3(1.,.839,.564),smoothstep(-.1,.29,reflected.y));
          outgoingLight+=c*(.143+.479*line+.483*fresnel)*(metal*(diffuseColor.rgb+.092)+finish*.148);
          vec3 hot=max(outgoingLight-.757,vec3(0.));
          outgoingLight=min(vec3(.757),outgoingLight)+.243*(1.-exp(-hot*4.1));
          #include <opaque_fragment>
        `)
    }
  }
  parts(){return new Joinery(this.cast?'high':'medium')}
  seal(name:string,m:Joinery,parent:Object3D=this.root,casts=true) {
    const mesh=attach(parent,m,this.material,name,casts).mesh
    mesh.receiveShadow=true
    return mesh
  }
  /** Place a Y-up model in letter coordinates, leaving the holder free to tilt. */
  fitting(parent:Group,name:string,m:Joinery) {
    const pivot=holder(parent,name)
    const mesh=this.seal(name,m,pivot)
    mesh.rotation.x=Math.PI*.5
    return pivot
  }
  private frame(b:Beat) {
    this.renderer.getSize(this.size)
    const frame=framing(this.size.x,this.size.y,b)
    this.angle=frame.angle
    this.height=frame.spanY;this.width=frame.spanX
    this.targetX=frame.targetX;this.targetY=frame.targetY
    const camera=this.camera
    camera.left=-.5*this.width;camera.right=.5*this.width
    camera.bottom=-.5*this.height;camera.top=.5*this.height
    camera.updateProjectionMatrix()
    const z=-this.targetY/Math.cos(this.angle)
    camera.position.set(this.targetX,8*Math.cos(this.angle),z+8*Math.sin(this.angle))
    camera.lookAt(this.targetX,0,z)
    camera.updateMatrixWorld()
  }
  render(b:Beat) {
    this.frame(b)
    this.paint.update(b)
    for(const fn of this.updates)fn(b)
    // While someone writes, a change in transparent ink, paper colour or
    // floating dust needs no new shadow pass. The sailing boat still bobs.
    const last=this.previous
    const resting=b.t===1&&b.pose!=='sail'
    const cast=this.key.shadow
    cast.needsUpdate=!cast.map||!last||last.pose!==b.pose||last.t!==b.t||
      last.still!==b.still||(!resting&&last.time!==b.time)
    this.previous=b
    if(!this.renderer.info.autoReset)this.renderer.info.reset()
    this.renderer.render(this.scene,this.camera)
  }
  dispose() {
    this.key.shadow.dispose()
    this.paint.dispose();this.tile.dispose()
    release(this.root);this.scene.clear();this.updates.length=0
  }
}
