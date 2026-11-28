import {midiOf,pitch} from './music.ts';
import type {EventNote} from './music.ts';
self.onmessage=(message:MessageEvent<{samples:Float32Array;rate:number;light:boolean}>)=>{
  const {samples,rate,light}=message.data;
  const size=1024,hop=light?512:256;
  const segments:{start:number;end:number;n:number;quality:number;frames:number}[]=[];
  let last:{start:number;end:number;n:number;quality:number;frames:number}|undefined;
  for(let i=0;i+size<samples.length;i+=hop){
    const p=pitch(samples.subarray(i,i+size),rate,105,1700);
    if(p.confidence>.77&&p.rms>.0025) {
      const n=Math.round(midiOf(p.frequency));
      if(last?.n===n && i/rate-last.end<.1) {
        last.end=(i+hop)/rate;last.quality+=p.confidence;last.frames++;
      } else {
        if(last&&last.frames>=2) segments.push(last);
        last={start:(i+size*.32)/rate,end:(i+hop)/rate,n,quality:p.confidence,frames:1};
      }
    }
    if(i%(hop*64)===0) self.postMessage({progress:i/samples.length});
  }
  if(last&&last.frames>=2) segments.push(last);
  if(!segments.length){self.postMessage({error:'Không tìm thấy giai điệu đơn âm đủ rõ. Thử bản thu ít tiếng nền hoặc nhập MIDI, MusicXML hoặc tab.'});return;}
  const gaps=segments.slice(1).map((s,i)=>s.start-segments[i].start).filter(x=>x>=.28&&x<=1.1).sort((a,b)=>a-b);
  const bpm=gaps.length?Math.round(60/gaps[Math.floor(gaps.length/2)]):72;
  const beat=60/bpm;
  const events:EventNote[]=[];
  const q=(time:number)=>Math.max(.125,Math.round(time/beat*8)/8);
  for(let i=0;i<segments.length;i++){
    const s=segments[i], duration=Math.min(32,q(Math.max(.08,s.end-s.start)));
    events.push({notes:[s.n],beats:duration,uncertain:s.quality/s.frames<.89});
    const gap=segments[i+1]?.start-s.start-duration*beat;
    if(gap>.105) events.push({notes:[],beats:Math.min(32,q(gap))});
  }
  self.postMessage({bpm,events});
};
