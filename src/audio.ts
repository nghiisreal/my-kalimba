import {hz,midiOf,pitch,within} from './music.ts';

type Sample = {midi:number; frequency:number; file:string; buffer:AudioBuffer};
type Tick = {beat:number; signal:boolean; action:(at:number)=>void};
export class AudioEngine {
  private audio?:AudioContext;
  private bank?:Promise<Sample[]>;
  private master?:GainNode;
  private wet?:GainNode;
  private reverb?:ConvolverNode;
  private volume=.72;
  private ambience=.12;
  private pending = new Set<AudioScheduledSourceNode>();
  private clock?:number;
  private ends = new Set<number>();
  get context() {
    if (!this.audio) {
      const ctx=this.audio=new AudioContext();
      this.master=ctx.createGain();
      this.master.gain.value=this.volume;
      const limiter=ctx.createDynamicsCompressor();
      limiter.threshold.value=-12;
      limiter.ratio.value=5;
      this.master.connect(limiter).connect(ctx.destination);
      this.wet=ctx.createGain();
      this.wet.gain.value=this.ambience;
      this.reverb=ctx.createConvolver();
      const response=ctx.createBuffer(2,Math.round(ctx.sampleRate*.55),ctx.sampleRate);
      for(let channel=0;channel<2;channel++){
        const data=response.getChannelData(channel);
        for(let i=0;i<data.length;i++) data[i]=(Math.random()*2-1)*.45*(1-i/data.length)**3;
      }
      this.reverb.buffer=response;
      this.reverb.connect(this.wet).connect(this.master);
    }
    return this.audio;
  }
  async ready(samples=true) {
    const ctx=this.context;
    if(ctx.state==='suspended') await ctx.resume();
    if(samples) {
      this.bank??=fetch('/samples/manifest.json').then(async response=>{
        if(!response.ok) throw Error('Không tải được bộ âm Kalimba.');
        const list=await response.json() as Omit<Sample,'buffer'>[];
        return Promise.all(list.map(async entry=>{
          const file=await fetch('/samples/'+entry.file);
          if(!file.ok) throw Error('Không tải được âm Kalimba.');
          return {...entry,buffer:await ctx.decodeAudioData(await file.arrayBuffer())};
        }));
      });
      try {await this.bank;} catch(error){this.bank=undefined; throw error;}
    }
    return ctx;
  }
  setLevels(volume:number,reverb:number) {
    this.volume=volume;
    this.ambience=reverb;
    if(this.audio&&this.master&&this.wet) {
      this.master.gain.setTargetAtTime(volume,this.audio.currentTime,.025);
      this.wet.gain.setTargetAtTime(reverb,this.audio.currentTime,.025);
    }
  }
  private voice(source:AudioScheduledSourceNode,gain:GainNode,at:number,reverb:boolean) {
    this.pending.add(source);
    source.onended=()=>{this.pending.delete(source);source.disconnect();gain.disconnect();};
    source.connect(gain).connect(this.master!);
    if(reverb) gain.connect(this.reverb!);
    source.start(at);
  }
  async note(midi:number,at=this.context.currentTime+.01,velocity=.66) {
    const ctx=this.context;
    const bank=await this.bank;
    if(!bank) throw Error('Bộ âm Kalimba chưa được tải.');
    const sample=bank.reduce((closest,x)=>Math.abs(x.midi-midi)<Math.abs(closest.midi-midi)?x:closest);
    at=Math.max(at,ctx.currentTime);
    const source=ctx.createBufferSource(), gain=ctx.createGain();
    source.buffer=sample.buffer;
    source.playbackRate.value=hz(midi)/sample.frequency;
    gain.gain.value=within(velocity,0,1)*.67;
    this.voice(source,gain,at,true);
  }
  click(at:number,accent=0,kind='digital') {
    const ctx=this.context;
    if(kind==='silent') return;
    const osc=ctx.createOscillator(),gain=ctx.createGain();
    osc.type=kind==='wood'?'triangle':'sine';
    osc.frequency.setValueAtTime((kind==='wood'?620:930)*(accent===2?1.46:accent===1?1.17:1),at);
    gain.gain.setValueAtTime(accent===2?.25:accent===1?.16:.095,at);
    gain.gain.exponentialRampToValueAtTime(.001,at+.055);
    this.voice(osc,gain,at,false);
    osc.stop(at+.057);
  }
  say(word:string,at:number) {
    if(!('speechSynthesis' in window)) return;
    this.notify(at,()=>{
      const speech=new SpeechSynthesisUtterance(word);
      speech.lang='vi-VN';
      speech.rate=1.25;
      const voice=speechSynthesis.getVoices().find(v=>v.lang.toLowerCase().startsWith('vi'));
      if(voice) speech.voice=voice;
      speechSynthesis.cancel();
      speechSynthesis.speak(speech);
    });
  }
  notify(at:number,fn:()=>void) {
    const timer=window.setTimeout(()=>{this.ends.delete(timer);fn();},Math.max(0,(at-this.context.currentTime)*1000));
    this.ends.add(timer);
  }
  stop() {
    window.clearInterval(this.clock);
    this.clock=undefined;
    for(const timer of this.ends) window.clearTimeout(timer);
    this.ends.clear();
    for(const voice of this.pending) try{voice.stop();}catch{/* ended */}
    this.pending.clear();
    if('speechSynthesis' in window) speechSynthesis.cancel();
  }
  schedule(get:(cycle:number)=>{ticks:Tick[]; beats:number;bpm:number}|undefined, onEnd:()=>void) {
    this.stop();
    const ctx=this.context;
    let cycle=0,index=0,next=ctx.currentTime+.18;
    let plan=get(cycle);
    const pump=()=>{
      while(plan&&next+((plan.ticks[index]?.beat??plan.beats)*60/plan.bpm)<ctx.currentTime+.13){
        const tick=plan.ticks[index++];
        if(!tick) {
          next+=plan.beats*60/plan.bpm;
          plan=get(++cycle);
          index=0;
          continue;
        }
        tick.action(Math.max(ctx.currentTime,next+tick.beat*60/plan.bpm));
      }
      if(!plan){ window.clearInterval(this.clock);this.clock=undefined;this.notify(next,onEnd); }
    };
    this.clock=window.setInterval(pump,24);
    pump();
  }
}
export const audio=new AudioEngine();
export type Capture={midi:number; hz:number; cents:number; time:number; rms:number; confidence:number; onset:boolean};
export class Microphone {
  stream?:MediaStream;
  private node?:MediaStreamAudioSourceNode;
  private frame=0;
  private generation=0;
  private noise=.0015;
  private last=.0;
  private floor=.0015;
  private lastAttack=-1;
  private nextAttack?:number;
  private endCalibration=0;
  latency=0;
  threshold=1;
  onLevel?:(rms:number,noise:number)=>void;
  onCapture?:(capture:Capture)=>void;
  async start(device='') {
    this.stop();
    const generation=this.generation;
    if(!navigator.mediaDevices?.getUserMedia) throw Error('Micro cần HTTPS hoặc localhost và trình duyệt hỗ trợ.');
    const ctx=await audio.ready(false);
    const stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:false,autoGainControl:false,noiseSuppression:false,...(device?{deviceId:{exact:device}}:{})}});
    if(generation!==this.generation){stream.getTracks().forEach(t=>t.stop());return;}
    this.stream=stream;
    this.node=ctx.createMediaStreamSource(stream);
    const analyser=ctx.createAnalyser();
    analyser.fftSize=2048;
    this.node.connect(analyser);
    const data=new Float32Array(analyser.fftSize);
    this.noise=.0015;this.last=0;this.floor=.0015;this.lastAttack=-1;this.nextAttack=undefined;
    this.endCalibration=ctx.currentTime+1.25;
    let lastRead=0;
    const monitor=()=>{
      this.frame=requestAnimationFrame(monitor);
      const now=ctx.currentTime;
      if(now-lastRead<.027) return;
      lastRead=now;
      analyser.getFloatTimeDomainData(data);
      const {frequency,confidence,rms}=pitch(data,ctx.sampleRate,60,2250);
      this.onLevel?.(rms,this.noise);
      if(now<this.endCalibration){ this.noise=this.noise*.85+rms*.15;return; }
      this.floor=Math.max(this.noise,rms>this.floor?this.floor*.98+rms*.02:this.floor*.8+rms*.2);
      const threshold=Math.max(.002,this.noise*2.6)*this.threshold;
      if(rms>threshold && now-this.lastAttack>.105 && rms>this.last*1.34 && rms>this.floor*1.24){
        this.lastAttack=now;
        this.nextAttack=now;
      }
      this.last=rms;
      if(this.nextAttack!==undefined&&now-this.nextAttack>.14) this.nextAttack=undefined;
      if(confidence<.78||frequency<=0||rms<threshold) return;
      const exact=midiOf(frequency), midi=Math.round(exact);
      const onset=this.nextAttack!==undefined;
      const time=(this.nextAttack??now)-data.length/(2*ctx.sampleRate)-this.latency/1000;
      this.nextAttack=undefined;
      this.onCapture?.({midi,hz:frequency,cents:(exact-midi)*100,time,rms,confidence,onset});
    };
    monitor();
  }
  stop(){
    this.generation++;
    cancelAnimationFrame(this.frame);
    this.node?.disconnect();this.node=undefined;
    this.stream?.getTracks().forEach(track=>track.stop());this.stream=undefined;
  }
}
export const mic=new Microphone();
