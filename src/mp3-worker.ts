import {encodeMonoMp3} from './mp3.ts';

self.onmessage=(event:MessageEvent<Float32Array>)=>{
  try{self.postMessage({file:encodeMonoMp3(event.data)});}
  catch{self.postMessage({error:'Chưa mã hóa được bản ghi thành MP3.'});}
};
