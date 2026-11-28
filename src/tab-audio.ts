export function youtubeVideo(raw:string){
  let url:URL;
  try{url=new URL(raw.trim());}catch{return;}
  if(url.protocol!=='https:'||url.username||url.password)return;
  const host=url.hostname;
  const parts=url.pathname.split('/').filter(Boolean);
  const id=host==='youtu.be'&&parts.length===1?parts[0]
    : ['youtube.com','www.youtube.com','m.youtube.com','music.youtube.com'].includes(host)
      ? url.pathname==='/watch'?url.searchParams.get('v')
        : parts.length===2&&['shorts','live','embed'].includes(parts[0])?parts[1]:null
      :null;
  if(!id||!/^[\w-]{11}$/.test(id))return;
  const target=new URL('https://www.youtube.com/watch');
  target.searchParams.set('v',id);
  const start=url.searchParams.get('t')||url.searchParams.get('start');
  if(start&&/^(?:\d{1,8}|(?=\d)(?:\d{1,5}h)?(?:\d{1,5}m)?(?:\d{1,5}s)?)$/.test(start))target.searchParams.set('t',start);
  return {id,href:target.href};
}

export async function recordTabAudio(signal:AbortSignal,onRecording:(stop:()=>void)=>void):Promise<Blob>{
  signal.throwIfAborted();
  if(!navigator.mediaDevices?.getDisplayMedia||typeof MediaRecorder==='undefined'){
    throw Error('Ghi âm tab cần Chrome hoặc Edge trên máy tính, mở Kalimba Academy trong tab của trình duyệt.');
  }
  let display:MediaStream;
  try{
    const options={
      video:{displaySurface:'browser'},audio:true,
      selfBrowserSurface:'exclude',systemAudio:'exclude',
      surfaceSwitching:'exclude',monitorTypeSurfaces:'exclude'
    } as const;
    display=await navigator.mediaDevices.getDisplayMedia(options);
  }catch(error){
    signal.throwIfAborted();
    const name=(error as DOMException).name;
    if(name==='NotAllowedError')throw Error('Bạn đã hủy hoặc trình duyệt từ chối chia sẻ. Bấm Ghi âm tab để thử lại.');
    if(name==='InvalidStateError')throw Error('Mở Kalimba Academy trong tab riêng rồi bấm Ghi âm tab.');
    throw Error('Trình duyệt chưa bắt đầu chia sẻ được. Thử Chrome hoặc Edge trên máy tính.');
  }
  let timeout:ReturnType<typeof setTimeout>|undefined;
  let removeListeners=()=>{};
  try{
    signal.throwIfAborted();
    const video=display.getVideoTracks()[0];
    const surface=video?.getSettings().displaySurface;
    if(surface&&surface!=='browser')throw Error('Hãy chọn một Tab trình duyệt và bật Chia sẻ âm thanh của tab.');
    const tracks=display.getAudioTracks().filter(track=>track.readyState==='live');
    if(!tracks.length)throw Error('Chưa có âm thanh được chia sẻ. Chọn tab video và bật Chia sẻ âm thanh của tab.');
    const mime=['audio/webm;codecs=opus','audio/ogg;codecs=opus','audio/mp4'].find(type=>MediaRecorder.isTypeSupported(type));
    const recorder=new MediaRecorder(new MediaStream(tracks),{audioBitsPerSecond:128000,...(mime?{mimeType:mime}:{})});
    const parts:Blob[]=[];
    const stop=()=>{if(recorder.state!=='inactive')recorder.stop();};
    return await new Promise<Blob>((resolve,reject)=>{
      const abort=()=>{stop();reject(signal.reason);};
      const watched=display.getTracks();
      watched.forEach(track=>track.addEventListener('ended',stop));
      signal.addEventListener('abort',abort,{once:true});
      removeListeners=()=>{
        watched.forEach(track=>track.removeEventListener('ended',stop));
        signal.removeEventListener('abort',abort);
      };
      recorder.ondataavailable=event=>{if(event.data.size)parts.push(event.data);};
      recorder.onerror=()=>reject(Error('Ghi âm bị gián đoạn. Hãy chia sẻ lại tab.'));
      recorder.onstop=()=>{
        const blob=new Blob(parts,{type:recorder.mimeType||parts[0]?.type||'audio/webm'});
        if(blob.size)resolve(blob);
        else reject(Error('Đoạn ghi đang rỗng. Phát video trong vài giây trước khi dừng.'));
      };
      recorder.start(500);
      timeout=setTimeout(stop,359000);
      onRecording(stop);
    });
  }finally{
    clearTimeout(timeout);
    removeListeners();
    display.getTracks().forEach(track=>track.stop());
  }
}
