import {Mp3Encoder} from '@breezystack/lamejs';

export const mp3SampleRate=44100;

export function encodeMonoMp3(samples:Float32Array){
  const encoder=new Mp3Encoder(1,mp3SampleRate,128);
  const parts:BlobPart[]=[];
  const block=new Int16Array(1152);
  for(let offset=0;offset<samples.length;offset+=block.length){
    const length=Math.min(block.length,samples.length-offset);
    for(let i=0;i<length;i++){
      const value=Math.max(-1,Math.min(1,samples[offset+i]));
      block[i]=Math.round(value*(value<0?32768:32767));
    }
    const bytes=encoder.encodeBuffer(block.subarray(0,length));
    if(bytes.length)parts.push(new Uint8Array(bytes));
  }
  const final=encoder.flush();
  if(final.length)parts.push(new Uint8Array(final));
  return new Blob(parts,{type:'audio/mpeg'});
}
