import type {AudioRange} from './audio-clip.ts';

const sampleRate=44100;

export function renderMono(sample:AudioBuffer,rate:number,range:AudioRange={start:0,end:sample.duration}){
  const duration=range.end-range.start;
  const offline=new OfflineAudioContext(1,Math.max(1,Math.round(duration*rate)),rate);
  const source=offline.createBufferSource();
  source.buffer=sample;
  source.connect(offline.destination);
  source.start(0,range.start,duration);
  return offline.startRendering();
}

export async function makeMp3(sample:AudioBuffer,signal:AbortSignal,range?:AudioRange){
  signal.throwIfAborted();
  const wave=await renderMono(sample,sampleRate,range);
  signal.throwIfAborted();
  const data=wave.getChannelData(0);
  const worker=new Worker(new URL('./mp3-worker.ts',import.meta.url),{type:'module'});
  return new Promise<Blob>((resolve,reject)=>{
    const finish=()=>{
      signal.removeEventListener('abort',abort);
      worker.terminate();
    };
    const abort=()=>{finish();reject(signal.reason);};
    signal.addEventListener('abort',abort,{once:true});
    worker.onmessage=(event:MessageEvent<{file?:Blob;error?:string}>)=>{
      finish();
      const {file,error}=event.data;
      if(file?.size)resolve(file);
      else reject(Error(error||'Tệp MP3 đang rỗng.'));
    };
    worker.onerror=()=>{finish();reject(Error('Bộ mã hóa MP3 chưa chạy được trong trình duyệt này.'));};
    try{worker.postMessage(data,[data.buffer]);}
    catch(error){finish();reject(error);}
  });
}
