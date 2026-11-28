import {test} from 'node:test';
import assert from 'node:assert/strict';
import {recordTabAudio,youtubeVideo} from '../src/tab-audio.ts';
import {encodeMonoMp3,mp3SampleRate} from '../src/mp3.ts';

test('nhận dạng link YouTube chính thức và giữ thời điểm bắt đầu',()=>{
  const id='qbek-A-CJJU';
  for(const url of [
    'https://www.youtube.com/watch?v='+id,
    'https://music.youtube.com/watch?v='+id,
    'https://www.youtube.com/shorts/'+id,
    'https://www.youtube.com/live/'+id,
    'https://youtu.be/'+id,
  ])assert.equal(youtubeVideo(url)?.href,'https://www.youtube.com/watch?v='+id);
  assert.equal(youtubeVideo('https://youtu.be/'+id+'?t=1m12s&si=tracking')?.href,'https://www.youtube.com/watch?v='+id+'&t=1m12s');
  for(const url of [
    'https://www.youtube.com.evil.test/watch?v='+id,
    'https://youtu.be@files.test/'+id,
    'https://youtube.com/playlist?list=123',
    'https://www.youtube.com/watch?v=wrong',
    'http://youtu.be/'+id,
  ])assert.equal(youtubeVideo(url),undefined);
});

class Track extends EventTarget {
  readyState='live';
  stopped=false;
  constructor(surface){super();this.surface=surface;}
  getSettings(){return {displaySurface:this.surface};}
  stop(){this.stopped=true;this.readyState='ended';}
}
function mockMedia(t,video,audio) {
  const properties=new Map(['navigator','MediaRecorder','MediaStream'].map(key=>[key,Object.getOwnPropertyDescriptor(globalThis,key)]));
  t.after(()=>{
    for(const [key,descriptor] of properties){
      if(descriptor)Object.defineProperty(globalThis,key,descriptor);
      else delete globalThis[key];
    }
  });
  const shared={
    getVideoTracks:()=>[video],
    getAudioTracks:()=>audio?[audio]:[],
    getTracks:()=>audio?[video,audio]:[video],
  };
  const selection={async open(opts){
    assert.equal(opts.audio,true);
    assert.equal(opts.video.displaySurface,'browser');
    return shared;
  }};
  Object.defineProperty(globalThis,'navigator',{configurable:true,value:{mediaDevices:{getDisplayMedia:opts=>selection.open(opts)}}});
  Object.defineProperty(globalThis,'MediaStream',{configurable:true,value:class{
    constructor(tracks){this.tracks=tracks;assert.deepEqual(tracks,[audio]);}
  }});
  Object.defineProperty(globalThis,'MediaRecorder',{configurable:true,value:class{
    static isTypeSupported(type){return type.startsWith('audio/webm');}
    state='inactive';
    mimeType='audio/webm';
    start(){this.state='recording';}
    stop(){
      this.state='inactive';
      queueMicrotask(()=>{
        this.ondataavailable({data:new Blob([new Uint8Array([1,2,3])])});
        this.onstop();
      });
    }
  }});
  return {selection,shared};
}

test('ghi track âm thanh đã chọn, dừng cách thủ công và giải phóng tất cả track', async t=>{
  const video=new Track('browser'),audio=new Track();
  mockMedia(t,video,audio);
  const blob=await recordTabAudio(new AbortController().signal,stop=>stop());
  assert.equal(blob.type,'audio/webm');
  assert.equal(blob.size,3);
  assert.equal(video.stopped,true);
  assert.equal(audio.stopped,true);
});

test('hiện lỗi audio tab hoặc cửa sổ chia sẻ và giải phóng track', async t=>{
  const video=new Track('browser');
  mockMedia(t,video);
  await assert.rejects(recordTabAudio(new AbortController().signal,()=>assert.fail()),/Chưa có âm thanh/);
  assert.equal(video.stopped,true);
  video.surface='window';
  await assert.rejects(recordTabAudio(new AbortController().signal,()=>assert.fail()),/chọn một Tab/);
});

test('hủy khi hộp chọn tab chưa đóng và đóng luồng đến muộn',async t=>{
  const video=new Track('browser'),audio=new Track();
  const {selection,shared}=mockMedia(t,video,audio);
  const {promise,resolve}=Promise.withResolvers();
  selection.open=()=>promise;
  const ctl=new AbortController();
  const waiting=recordTabAudio(ctl.signal,()=>assert.fail());
  ctl.abort();
  resolve(shared);
  await assert.rejects(waiting,{name:'AbortError'});
  assert.equal(audio.stopped,true);
  assert.equal(video.stopped,true);
});

test('kết thúc chia sẻ trong trình duyệt cũng hoàn tất bản ghi',async t=>{
  const video=new Track('browser'),audio=new Track();
  mockMedia(t,video,audio);
  const blob=await recordTabAudio(new AbortController().signal,()=>video.dispatchEvent(new Event('ended')));
  assert.equal(blob.size,3);
  assert.equal(audio.stopped,true);
});

test('mã hóa tín hiệu thành MP3 Layer III 44,1 kHz',async()=>{
  const samples=Float32Array.from({length:mp3SampleRate},(_,i)=>.4*Math.sin(2*Math.PI*440*i/mp3SampleRate));
  const file=encodeMonoMp3(samples);
  const bytes=new Uint8Array(await file.arrayBuffer());
  assert.equal(file.type,'audio/mpeg');
  assert.ok(bytes.length>15000&&bytes.length<18000);
  assert.equal(bytes[0],255);
  assert.equal(bytes[1]&0xfe,0xfa);
  assert.equal((bytes[2]>>2)&3,0);
});
