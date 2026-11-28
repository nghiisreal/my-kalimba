import {BasicPitch,noteFramesToTime,outputToNotesPoly,type NoteEventTime} from '@spotify/basic-pitch';
import * as tf from '@tensorflow/tfjs';
import {bpmOf,within,type EventNote} from './music.ts';

const rate=22050;
export async function polyphony(samples:Float32Array,model:tf.GraphModel,progress:(portion:number)=>void) {
  const pitch=new BasicPitch(Promise.resolve(model));
  const step=12*rate,padding=rate;
  const detected:NoteEventTime[]=[];
  for(let start=0;start<samples.length;start+=step){
    const from=Math.max(0,start-padding);
    const until=Math.min(samples.length,start+step+padding);
    const frames:number[][]=[],onsets:number[][]=[];
    tf.engine().startScope();
    try {
      await pitch.evaluateModel(samples.subarray(from,until),(f,o)=>{
        frames.push(...f);onsets.push(...o);
      },value=>progress(Math.min(.99,(start+Math.min(step,samples.length-start)*value)/samples.length)));
      const notes=noteFramesToTime(outputToNotesPoly(frames,onsets,.36,.31,7,true,2200,65));
      for(const note of notes){
        const time=from/rate+note.startTimeSeconds;
        if((time>=start/rate-.018||!start)&&time<Math.min(samples.length,start+step)/rate-.018){
          const existing=detected.find(n=>n.pitchMidi===note.pitchMidi&&Math.abs(n.startTimeSeconds-time)<.095);
          if(!existing)detected.push({...note,startTimeSeconds:Math.max(0,time)});
          else if(existing.durationSeconds<note.durationSeconds)existing.durationSeconds=note.durationSeconds;
        }
      }
    }finally{tf.engine().endScope();}
  }
  if(!detected.length)throw Error('Mô hình chưa tìm được nốt đủ rõ. Thử nguồn đơn âm, tệp ít tiếng nền hoặc nhập tab.');
  const smooth:NoteEventTime[]=[];
  const mostRecent=new Map<number,NoteEventTime>();
  const rms=(begin:number,end:number)=>{
    let sum=0,count=0;
    for(let i=Math.max(0,Math.floor(begin*rate));i<Math.min(samples.length,Math.floor(end*rate));i++){
      sum+=samples[i]**2;count++;
    }
    return Math.sqrt(sum/Math.max(1,count));
  };
  for(const note of detected.sort((a,b)=>a.startTimeSeconds-b.startTimeSeconds)){
    const previous=mostRecent.get(note.pitchMidi);
    const at=note.startTimeSeconds;
    const gap=previous?at-previous.startTimeSeconds-previous.durationSeconds:Infinity;
    if(previous&&gap<.065&&rms(at,at+.028)<rms(at-.035,at)*1.25){
      previous.durationSeconds=Math.max(previous.durationSeconds,at+note.durationSeconds-previous.startTimeSeconds);
      continue;
    }
    smooth.push(note);mostRecent.set(note.pitchMidi,note);
  }
  const starts=[...new Set(smooth.map(n=>Math.round(n.startTimeSeconds*16)/16))].sort((a,b)=>a-b);
  const intervals=starts.slice(1).map((n,i)=>n-starts[i]).filter(x=>x>.24&&x<1.3).sort((a,b)=>a-b);
  const bpm=intervals.length>2?bpmOf(60/intervals[Math.floor(intervals.length/2)]):72;
  const beat=60/bpm;
  const quantize=(seconds:number)=>Math.round(seconds/beat*16)/16;
  const events=smooth.map(n=>({
    notes:[n.pitchMidi],offset:quantize(n.startTimeSeconds),
    beats:within(quantize(n.durationSeconds),.0625,32),
    velocity:within(n.amplitude,.19,.95),uncertain:n.amplitude<.44
  })).sort((a,b)=>a.offset-b.offset||a.notes[0]-b.notes[0]);
  const grouped:EventNote[]=[];
  for(const e of events){
    const same=grouped.find(g=>g.offset===e.offset&&Math.abs(g.beats-e.beats)<.06&&g.notes.length<12);
    if(same){if(!same.notes.includes(e.notes[0]))same.notes.push(e.notes[0]);same.uncertain||=e.uncertain;}
    else grouped.push(e);
  }
  return {bpm,events:grouped.slice(0,6000)};
}
