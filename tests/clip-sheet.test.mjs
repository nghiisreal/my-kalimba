import {test} from 'node:test';
import assert from 'node:assert/strict';
import {audioRange,ClipPlayer,formatAudioTime,readAudioTime} from '../src/audio-clip.ts';
import {renderMono} from '../src/export-mp3.ts';
import {newScore} from '../src/exchange.ts';
import {factory,parseTab} from '../src/music.ts';
import {kalimbaNumber,keyDirection,keyPlan,pageForEvent,scoreAttacks,sheetBars,sheetMarkup} from '../src/score-sheet.ts';

test('mốc thời gian dạng giây hoặc phút:giây và kiểm tra phạm vi',()=>{
  assert.equal(readAudioTime('1:02,25'),62.25);
  assert.equal(readAudioTime('35.20'),35.2);
  assert.equal(formatAudioTime(35.2,2),'0:35.20');
  assert.deepEqual(audioRange('0:20','0:35.230',35.2306),{start:20,end:35.2306});
  assert.throws(()=>audioRange('0:35','0:20',80),/Mốc cuối/);
  assert.throws(()=>audioRange('0:35','0:96',80),/Nhập thời gian/);
  assert.throws(()=>audioRange('0:10','120',80),/thời lượng/);
});
test('vị trí phát chạy theo đồng hồ AudioContext, dừng chính xác ở cuối đoạn',()=>{
  let source;
  const makeNode=()=>({connect(target){return target;},disconnect(){},gain:{value:1}});
  const ctx={currentTime:7,destination:{},createGain:makeNode,createBufferSource(){
    source={...makeNode(),start(...args){this.args=args;},stop(){}};return source;
  }};
  const player=new ClipPlayer(ctx,{duration:90},()=>{});
  player.play();
  ctx.currentTime=42;
  assert.equal(player.position,35);
  assert.equal(player.position/player.duration,35/90);
  player.pause();
  player.seek(22);
  player.play(22,31.5);
  assert.deepEqual(source.args,[42,22,9.5]);
  ctx.currentTime=52;
  assert.equal(player.position,31.5);
  source.onended();
  assert.equal(player.playing,false);
  assert.equal(player.position,31.5);
});
test('chỉ render đúng số mẫu của đoạn được chọn cho phân tích và MP3',async t=>{
  const sample={duration:180};
  let args,settings;
  const old=globalThis.OfflineAudioContext;
  t.after(()=>{if(old)globalThis.OfflineAudioContext=old;else delete globalThis.OfflineAudioContext;});
  globalThis.OfflineAudioContext=class{
    constructor(...opts){settings=opts;}
    createBufferSource(){return {connect(){},start(...v){args=v;}};}
    startRendering(){return Promise.resolve({ok:true});}
  };
  await renderMono(sample,22050,{start:20,end:35.25});
  assert.deepEqual(settings,[1,336263,22050]);
  assert.deepEqual(args,[0,20,15.25]);
  await renderMono(sample,44100,{start:20,end:35.25});
  assert.deepEqual(settings,[1,672525,44100]);
  assert.deepEqual(args,[0,20,15.25]);
});
test('khuông giữ thứ tự ô và nốt ngân qua vạch nhịp',()=>{
  const score=newScore('Dòng test',parseTab('C4:3 C5:2 A#5:1 0:1'));
  const bars=sheetBars(score);
  assert.deepEqual(bars.map(b=>b.n),[0,1]);
  assert.deepEqual(bars[0].entries.map(e=>[e.at,e.length,e.tie]),[[0,48,false],[48,16,true]]);
  assert.deepEqual(bars[1].entries.map(e=>[e.at,e.length,e.attack]),[[0,16,false],[16,16,true],[32,16,true]]);
  const html=sheetMarkup(bars,0,factory(),'seek','practice');
  assert.match(html,/>1′</);
  assert.match(html,/>×</);
  assert.match(html,/>A♯5</);
  assert.match(html,/>0</);
});
test('chỉ chỉ số và vị trí phím có thật trên cấu hình đàn',()=>{
  const inst=factory();
  assert.equal(kalimbaNumber(82,inst),'×');
  assert.equal(keyDirection(82,inst),'A♯5 · Thiếu phím');
  assert.equal(kalimbaNumber(72,inst),'1′');
  assert.match(keyDirection(72,inst),/C5 · Phím 1′ · Ngón cái trái · Thứ 5 từ trái/);
  assert.equal(kalimbaNumber(53,inst),'×');
  assert.equal(kalimbaNumber(53,factory(21)),'4̣');
  const score=newScore('Nhiều ô',parseTab(Array.from({length:16},()=> 'C4:4').join(' ')));
  assert.equal(pageForEvent(sheetBars(score),12),1);
});

test('các nốt cùng thời điểm được chỉ rõ số phím phải gảy cùng lúc',()=>{
  const events=[{notes:[60],beats:1,offset:0},{notes:[64,67],beats:.5,offset:0},{notes:[82,72],beats:1,offset:1}];
  const attacks=scoreAttacks(events),inst=factory();
  assert.deepEqual(attacks[0].notes,[60,64,67]);
  assert.equal(keyPlan(attacks[0].notes,inst).cue,'Gảy đồng thời 3 phím 1 + 3 + 5');
  assert.equal(keyPlan(attacks[1].notes,inst).cue,'Cần 2 nốt · Đàn có 1/2 phím phù hợp · Thiếu A♯5');
  assert.deepEqual(keyPlan(attacks[1].notes,inst).playable,[72]);
});
