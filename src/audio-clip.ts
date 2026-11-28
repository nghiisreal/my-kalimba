export type AudioRange={start:number;end:number};

export function readAudioTime(input:string){
  const text=input.trim().replace(',','.');
  if(/^\d+(?:\.\d+)?$/.test(text))return Number(text);
  const stamp=/^(\d+):([0-5]?\d(?:\.\d+)?)$/.exec(text);
  if(stamp)return Number(stamp[1])*60+Number(stamp[2]);
  return NaN;
}
export function formatAudioTime(seconds:number,decimals=0){
  const base=10**decimals;
  const units=Math.floor(Math.max(0,seconds)*base+1e-8);
  const minutes=Math.floor(units/(60*base));
  const remainder=((units%(60*base))/base).toFixed(decimals).padStart(decimals?3+decimals:2,'0');
  return minutes+':'+remainder;
}
export function audioRange(startValue:string,endValue:string,duration:number):AudioRange {
  const start=readAudioTime(startValue),end=readAudioTime(endValue);
  if(!Number.isFinite(start)||!Number.isFinite(end))throw Error('Nhập thời gian dạng 0:35.20 hoặc số giây.');
  if(start>=duration||end>duration+.001)throw Error('Mốc phải nằm trong thời lượng bản ghi.');
  if(end<=start)throw Error('Mốc cuối phải sau mốc đầu.');
  return {start,end:duration-end<.001?duration:end};
}

export class ClipPlayer {
  private node?:AudioBufferSourceNode;
  private gain?:GainNode;
  private clock=0;
  private offset=0;
  private limit:number;
  muted=false;
  private ctx:AudioContext;
  readonly buffer:AudioBuffer;
  private onChange:()=>void;
  constructor(ctx:AudioContext,buffer:AudioBuffer,onChange:()=>void){
    this.ctx=ctx;this.buffer=buffer;this.onChange=onChange;this.limit=buffer.duration;
  }
  get duration(){return this.buffer.duration;}
  get playing(){return !!this.node;}
  get position(){return this.node?Math.min(this.limit,this.offset+Math.max(0,this.ctx.currentTime-this.clock)):this.offset;}
  play(start=this.position,end=this.duration){
    this.pause(false);
    if(start>=end)return;
    const node=this.ctx.createBufferSource();
    const gain=this.ctx.createGain();
    gain.gain.value=this.muted?0:1;
    node.buffer=this.buffer;node.connect(gain).connect(this.ctx.destination);
    this.node=node;this.gain=gain;this.offset=start;this.limit=end;this.clock=this.ctx.currentTime;
    node.onended=()=>{
      if(this.node!==node)return;
      this.node=undefined;this.gain=undefined;this.offset=end;
      node.disconnect();gain.disconnect();this.onChange();
    };
    try{node.start(this.clock,start,end-start);}
    catch(error){this.pause(false);throw error;}
    this.onChange();
  }
  pause(notify=true){
    const node=this.node,gain=this.gain;
    if(!node)return;
    this.offset=this.position;this.node=undefined;this.gain=undefined;
    node.onended=null;
    try{node.stop();}catch{/* Source already ended. */}
    node.disconnect();gain?.disconnect();
    if(notify)this.onChange();
  }
  seek(seconds:number){
    const position=Math.max(0,Math.min(this.duration,seconds));
    if(this.playing&&position<this.duration){this.play(position);return;}
    this.pause(false);this.offset=position;this.onChange();
  }
  toggleMute(){
    this.muted=!this.muted;
    if(this.gain)this.gain.gain.setTargetAtTime(this.muted?0:1,this.ctx.currentTime,.012);
    this.onChange();
  }
}
