import ambience from '../../public/sound/harbour.mp3'
import desk from '../../public/sound/desk.mp3'
import cuts from './desk.json'
import breach from '../../public/sound/breach.mp3'
import {bellPhrase} from '../puzzles/logic'
import nocturne from '../../public/sound/nocturne.mp3'
import homecoming from '../../public/sound/homecoming.mp3'
import dance from '../../public/sound/mill.mp3'
import signals from '../../public/sound/signals.mp3'
import express from '../../public/sound/express.mp3'
import festival from '../../public/sound/festival.mp3'
import type {BoatState} from '../core/navigation'
import {type Settings} from '../core/archive'
import {clamp, mix,wrap} from '../core/math'
import type {Voyage} from '../core/voyage'

const library={ambience,nocturne,homecoming,dance,signals,festival,express,desk,breach}
type Clip=keyof typeof library
export type Song=Exclude<Clip,'ambience'|'signals'|'desk'|'breach'>
type Playing={name:Clip;gain:GainNode;node:AudioBufferSourceNode;start:number;length:number}

function noise(ctx:AudioContext,length:number) {
  const b=ctx.createBuffer(2,Math.floor(ctx.sampleRate*length),ctx.sampleRate)
  for(let side=0;side<2;side++){
    const data=b.getChannelData(side)
    let low=0
    for(let i=0;i<data.length;i++){
      const white=Math.random()*2-1
      low=.92*low+.08*white
      data[i]=low*1.8+.04*white
    }
  }
  return b
}

/** Audio graph is dormant until an intentional gesture. In-flight fetches only
 * reference the local MP3 data in the single file version. */
export class Mixer {
  context?:AudioContext
  private master?:GainNode
  private music?:GainNode
  private sound?:GainNode
  private quiet=false
  private sleeping=false
  private cache=new Map<Clip,AudioBuffer>()
  private hiss?:AudioBuffer
  private score?:Playing
  private ground?:Playing
  private motor?:{gain:GainNode;pitch:OscillatorNode;filter:BiquadFilterNode;pulse:OscillatorNode}
  private wind?:{gain:GainNode;filter:BiquadFilterNode}
  private lastTrack=-1000
  private lastFx=-1000
  private petIndex=0
  private cat?:Playing
  private oceanVoice?:Playing
  private lightElapsed=-1
  private previousVideoTime=0
  private frameNext=0
  private settings:Settings
  private mood:Song|null=null
  private moodTime=0
  private decoding=new Set<Clip>()
  private skipped=new Set<Clip>()
  private requesting=false
  private wasSailing=false
  private instant=false
  private still=true
  ready=false
  constructor(s:Settings){this.settings=s}
  get failed(){return this.context?.state==='closed'}
  wake(){
    if(this.settings.muted)return
    try{
      if(!this.context)this.boot()
      if(this.context&&this.context.state!=='running')void this.context.resume().catch(()=>{})
      if(this.sleeping){this.sleeping=false;this.set(this.settings)}
    }catch(e){console.warn('Audio unavailable',e)}
  }
  sleep(){
    this.sleeping=true
    if(!this.context)return
    this.fade(this.master!,0,.027)
    void this.context.suspend().catch(()=>{})
  }
  private boot(){
    const ctx=this.context=new AudioContext()
    const make=(target:AudioNode,vol=1)=>{const gain=ctx.createGain();gain.gain.value=vol;gain.connect(target);return gain}
    const limit=ctx.createDynamicsCompressor()
    limit.threshold.value=-9
    limit.knee.value=10
    limit.ratio.value=5
    limit.attack.value=.008
    limit.release.value=.21
    limit.connect(ctx.destination)
    this.master=make(limit,0)
    this.music=make(this.master,0)
    this.sound=make(this.master,0)
    this.hiss=noise(ctx,4.2)
    const seaNoise=ctx.createBufferSource()
    seaNoise.buffer=this.hiss
    seaNoise.loop=true
    const gust=ctx.createBiquadFilter()
    gust.type='lowpass'
    gust.frequency.value=480
    gust.Q.value=-1
    const ocean=make(this.sound,0)
    seaNoise.connect(gust);gust.connect(ocean);seaNoise.start()
    this.wind={gain:ocean,filter:gust}
    // The engine is a throttle-controlled pulse train, with a low-pass that
    // opens under load. It is silent at rest and while reading mail.
    const rotor=ctx.createOscillator(),pulse=ctx.createOscillator()
    const g=make(this.sound,0)
    const bp=ctx.createBiquadFilter()
    bp.type='lowpass';bp.frequency.value=170
    rotor.type='sawtooth';rotor.frequency.value=49
    pulse.type='sine';pulse.frequency.value=7
    const mod=ctx.createGain();mod.gain.value=2.5
    pulse.connect(mod);mod.connect(rotor.frequency)
    rotor.connect(bp);bp.connect(g);rotor.start();pulse.start()
    this.motor={gain:g,filter:bp,pitch:rotor,pulse}
    this.set(this.settings)
    void this.decode('signals')
    void this.decode('desk')
    void this.decode('breach')
    void this.decode('ambience')
  }
  private async decode(name:Clip){
    const ctx=this.context
    if(!ctx||this.skipped.has(name)||this.cache.has(name)||this.decoding.has(name))return
    const song=name!=='signals'&&name!=='ambience'&&name!=='desk'&&name!=='breach'
    if(song&&this.requesting)return
    if(song)this.requesting=true
    this.decoding.add(name)
    try{
      const res=await fetch(library[name])
      if(!res.ok)throw Error('Sound asset missing')
      const data=await res.arrayBuffer()
      if(song&&this.mood!==name)return
      const b=await ctx.decodeAudioData(data)
      if(song&&this.mood!==name)return
      if(ctx===this.context&&ctx.state!=='closed'){
        this.cache.set(name,b)
        if(name==='ambience')this.ready=true
        this.frameNext=0
      }
    }catch{
      this.skipped.add(name)
      console.warn('Audio skipped',name)
    }finally{
      this.decoding.delete(name)
      if(song)this.requesting=false
    }
  }
  private fade(g:GainNode,value:number,tc=.09){
    const t=this.context!.currentTime
    g.gain.setTargetAtTime(value,t,tc)
  }
  set(s:Settings){
    this.settings=s
    if(!this.context||!this.master||!this.music||!this.sound)return
    this.fade(this.master,s.muted||this.sleeping?0:s.volume**1.32)
    this.fade(this.music,s.music**1.32*(this.quiet?.64:1),.32)
    this.fade(this.sound,s.effects**1.24*(this.quiet?.67:1),.28)
  }
  soften(quiet:boolean){
    if(quiet===this.quiet)return
    this.quiet=quiet;this.set(this.settings)
  }
  private sample(name:Clip,vol:number,dest:AudioNode,at=0,duration=Infinity,attack=.03,release=.18,delay=0,pitch=1):Playing|undefined{
    const b=this.cache.get(name),c=this.context
    if(!b||!c)return
    const n=c.createBufferSource(),g=c.createGain(),time=c.currentTime+delay
    const len=Math.min(b.duration-at,duration)
    if(len<=0)return
    const heard=len/pitch
    n.buffer=b;n.playbackRate.value=pitch;n.connect(g);g.connect(dest)
    g.gain.setValueAtTime(.00001,time)
    g.gain.linearRampToValueAtTime(vol,time+Math.min(attack,heard*.37))
    g.gain.setValueAtTime(vol,time+heard-Math.min(release,heard*.55))
    g.gain.linearRampToValueAtTime(0,time+heard)
    n.start(time,at,len)
    n.onended=()=>{n.disconnect();g.disconnect();n.onended=null}
    return {name,gain:g,node:n,start:time,length:heard}
  }
  private stop(p:Playing|undefined,when:number){
    if(!p||!this.context)return
    const now=this.context.currentTime,g=p.gain.gain
    const v=g.value
    g.cancelScheduledValues(now);g.setValueAtTime(v,now)
    g.linearRampToValueAtTime(0,now+when)
    try{p.node.stop(now+when+.02)}catch{/* finite clip already ended */}
  }
  private burst(frequency:number,to:number,peak:number,duration:number,delay=0,q=.62,kind:'skin'|'click'|'metal'='skin'){
    const c=this.context
    if(!c||!this.hiss||!this.sound)return
    const f=c.createBiquadFilter(),g=c.createGain(),t=c.currentTime+delay
    f.type=kind==='metal'?'bandpass':'lowpass';f.frequency.setValueAtTime(frequency,t)
    f.frequency.exponentialRampToValueAtTime(to,t+duration*.84)
    f.Q.value=q
    const source=c.createBufferSource()
    source.buffer=this.hiss
    g.gain.setValueAtTime(0,t)
    g.gain.linearRampToValueAtTime(peak,t+(kind==='click'?.002:duration*.069))
    g.gain.exponentialRampToValueAtTime(.0001,t+duration)
    source.connect(f);f.connect(g);g.connect(this.sound)
    source.start(t,Math.random()*.41,duration)
    source.onended=()=>{source.disconnect();f.disconnect();g.disconnect()}
  }
  private resonator(base:number,vol:number,len:number,delay=0,ratio=1,pan=0){
    const c=this.context
    if(!c||!this.sound)return
    const o=c.createOscillator(),g=c.createGain(),t=c.currentTime+delay
    o.type='sine'
    o.frequency.setValueAtTime(base,t)
    o.frequency.exponentialRampToValueAtTime(base*ratio,t+len*.61)
    g.gain.setValueAtTime(.00001,t)
    g.gain.linearRampToValueAtTime(vol,t+.004)
    g.gain.exponentialRampToValueAtTime(.00001,t+len)
    o.connect(g)
    const stereo=pan&&c.createStereoPanner?c.createStereoPanner():null
    if(stereo){stereo.pan.value=clamp(pan,-1,1);g.connect(stereo);stereo.connect(this.sound)}
    else g.connect(this.sound)
    o.start(t);o.stop(t+len+.05)
    o.onended=()=>{o.disconnect();g.disconnect();stereo?.disconnect()}
  }
  echo(pan:number,start:number,arrival:number){
    if(!this.context||!this.sound||this.settings.muted)return
    // Sound comes from the object's bearing and returns to the centre at the hull.
    this.resonator(773,.071,1.45,start,1.005,pan*.9)
    this.resonator(2072,.025,.88,start+.008,1.006,pan*.9)
    this.resonator(754,.029,1.06,arrival,.99,pan*.23)
    this.burst(2120,861,.12,.43,arrival,.79,'metal')
  }
  bell(n=0,volume=1){
    const fundamental=[512,387,684,260][n%4]
    for(const [multiple,fraction,span] of [[1,1,2.34],[2.014,.43,1.3],[2.58,.16,1.17],[4.176,.14,.63],[6.01,.05,.23]])
      this.resonator(fundamental*multiple,.069*fraction*volume,span)
    this.burst(3142,1178,.05*volume,.084,0,1.6,'click')
  }
  foley(id:keyof typeof cuts,volume=.39,delay=0,pitch=1){
    if(!this.context||!this.sound||this.settings.muted)return
    const [start,span]=cuts[id]
    return this.sample('desk',volume,this.sound,start,span,.014,id==='purr'?.73:.055,delay,pitch)
  }
  pet(quiet=false){
    if(!this.context||!this.sound||this.settings.muted)return
    const now=this.context.currentTime
    if(now-this.lastFx<.46)return
    this.stop(this.cat,.14)
    const k=this.petIndex++
    this.lastFx=now
    const sequence=['hello','ask','sleepy','purr','more','ask','purr'] as const
    const which=quiet&&k%2===0?'purr':sequence[k%sequence.length]
    this.cat=this.foley(which,which==='purr'?.385:.413,.079,.973+.016*(k%4))
    // A tiny click of the brass bell as the collar moves.
    this.resonator(1922,.014,.51,.049,1.003)
    this.resonator(4076,.006,.21,.081,.996)
  }
  fx(name:'click'|'paper'|'postmark'|'gate'|'boom'|'glint'|'fail'|'horn'|'dock'|'pet'|'whale'|'tick'|'shutter'|'splash'){
    if(!this.context||!this.sound||this.settings.muted)return
    switch(name){
      case 'click':this.burst(2178,820,.13,.065,0,2,'click');this.resonator(670,.018,.076);break
      case 'paper':this.foley('unfold',.45);this.burst(2570,873,.061,.412);break
      case 'postmark':this.foley('press',.61,.044);this.resonator(116,.132,.27,.092,.57);this.burst(2611,615,.137,.12,.12,.6,'click');break
      case 'gate':this.bell(3,1.23);this.burst(479,769,.32,1.4,.06,1.9);break
      case 'boom':this.resonator(98,.15,.43,0,.49);this.burst(618,138,.3,.33,0,2.2,'click');break
      case 'glint':this.resonator(1512,.028,1.18);this.resonator(3771,.014,.64,.006);break
      case 'fail':this.resonator(182,.06,.215,.01,.69);this.burst(1100,260,.18,.12);break
      case 'horn':this.sample('signals',.44,this.sound,.08,1.62,.03,.18);break
      case 'dock':this.sample('signals',.25,this.sound,4.7,3.6,.05,.49,0,.92);break
      case 'pet':this.pet();break
      case 'whale':{
        this.stop(this.oceanVoice,.1)
        const f=this.oceanVoice=this.sample('breach',2.46,this.sound,0,8.492,.58,.95)
        if(f){
          // The exhalation is delicate. Leave headroom for the impact.
          const env=f.gain.gain
          env.setValueAtTime(2.46,f.start+4.12)
          env.linearRampToValueAtTime(.78,f.start+4.51)
          env.setValueAtTime(.78,f.start+5.22)
          env.linearRampToValueAtTime(1.62,f.start+6.84)
        }
        this.burst(331,1400,.164,3.16,4.458,1.5)
        break
      }
      case 'tick':this.burst(2478,923,.23,.095,0,2,'click');this.burst(1463,820,.15,.084,.066,.62,'click');break
      case 'shutter':this.burst(4799,958,.32,.13,.035,2,'click');this.burst(3292,1758,.32,.16,.125,2,'click');break
      case 'splash':this.burst(612,1543,.38,1.42,.05,1.6);break
    }
  }
  fm:Song|'auto'|'off'='auto'
  private lastSpark=-1
  get currentSong(){return this.mood}
  get length(){return this.score?.length??0}
  get position(){return this.context&&this.score?clamp(this.context.currentTime-this.score.start,0,this.length):0}
  tune(name:Song|'auto'|'off'){
    if(name===this.fm&&this.score)this.stop(this.score,.28)
    this.fm=name;this.stop(this.score,.35);this.score=undefined;this.mood=null;this.frameNext=0
  }
  fireworks(size:number){
    const v=clamp(size/18,.35,1)
    this.burst(214,84,.26*v,.89,.08,1.9,'click')
    this.burst(1723,536,.146*v,1.21,.159,1.01,'skin')
    this.resonator(78,.092*v,.66,.082,.46)
    for(let j=0;j<12;j++)this.burst(1107+Math.random()*3506,630,.04*v,.08+.1*Math.random(),.19+Math.random()*.774,1.24,'click')
  }
  update(v:Voyage|null,dt:number,special?:'festival'|'regatta'|'office'|'calm'|'mail',raceBoat?:BoatState|null){

    const c=this.context
    if(!c||!this.sound||!this.music||this.sleeping||c.currentTime<this.frameNext)return
    const now=c.currentTime
    this.frameNext=now+.06
    if(this.oceanVoice&&v?.phase!=='whale'){
      this.stop(this.oceanVoice,.34);this.oceanVoice=undefined
    }
    if(v?.phase==='kindle'&&!special){
      const a=this.lightElapsed,b=v.phaseTime
      const bell=(b0:number)=>b0>a&&b0<=b
      if(v.docked?.id==='bell')bellPhrase.forEach((n,i)=>{if(bell(.245+i*.472))this.bell(n,.79)})
      if(v.docked?.id==='dawn')for(const t of [.876,1.431,2.505])if(bell(t))this.fx('tick')
      if(v.docked?.id==='garden'&&bell(.72))this.burst(1250,4327,.062,1.72)
      if(v.docked?.id==='home'&&bell(.82))this.foley('unfold',.47)
      this.lightElapsed=b
    }else this.lightElapsed=-1
    const moving=v?.phase==='sail'
    const speed=special==='regatta'?clamp(Math.abs(raceBoat?.speed??0)/18):moving?clamp(Math.abs(v.boat.speed)/18):0
    const storm=v?.wind??0
    if(this.motor){
      const m=this.motor
      this.fade(m.gain,speed*(.092+.008*Math.sin(3.1*now)),.24)
      m.filter.frequency.setTargetAtTime(120+speed*195,now,.25)
      m.pitch.frequency.setTargetAtTime(37+speed*49,now,.25)
      m.pulse.frequency.setTargetAtTime(6+speed*8,now,.25)
    }
    if(this.wind){
      this.fade(this.wind.gain,.024+.008*Math.sin(.82*now)+speed*.126+storm*.19,.21)
      this.wind.filter.frequency.setTargetAtTime(490+speed*1420+storm*1230+74*Math.sin(1.1*now),now,.21)
    }
    if(!this.ground||now>this.ground.start+this.ground.length-2.18)
      this.ground=this.sample('ambience',12,this.sound,0,32,2.21,2.21)
    const wanted:Song|null=special==='festival'?'festival':special==='regatta'?(raceBoat?'express':null):
      this.fm==='off'?null:this.fm!=='auto'?this.fm:special==='office'?'homecoming':special==='mail'?(v&&v.day>.78?'nocturne':'homecoming'):special==='calm'?null:
      !v?null:v.phase==='ending'||v.data.leg===6?'homecoming':
      v.day>.78||v.day<.237?'nocturne':v.data.leg===0||v.docked?.id==='mill'?'dance':null
    if(wanted!==this.mood){
      this.stop(this.score,1.9)
      this.mood=wanted;this.score=undefined;this.moodTime=now;this.lastTrack=-1000
      // Crossfading sources keep their own buffers alive through release.
      // Retain only the current score in PCM, not the entire radio library.
      for(const name of this.cache.keys()){
        if(name!=='signals'&&name!=='ambience'&&name!=='desk'&&name!=='breach'&&name!==wanted)this.cache.delete(name)
      }
    }
    if(wanted&&(!this.score||now>this.score.start+this.score.length+8)){
      if(!this.cache.has(wanted)){
        if(!this.requesting&&!this.skipped.has(wanted))void this.decode(wanted)
        return
      }
      const vol={dance:.52,nocturne:2.95,homecoming:1.53,express:.39,festival:.98}[wanted]
      this.score=this.sample(wanted,vol,this.music,0,Infinity,wanted==='dance'?.32:1.1,wanted==='dance'?.45:3.12)
    }
  }
}
