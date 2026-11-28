import {test} from 'node:test';
import assert from 'node:assert/strict';
import {base17,base21,count,factory,fits,hz,letter,noteNum,normalize,parseNote,parseTab,pitch,transpositions,validateScore} from '../src/music.ts';
import {course,originalScores,chords,styles} from '../src/content.ts';
import {timeline,escape,safeURL,newScore,writeMidi,readMIDI,writeXML} from '../src/exchange.ts';

test('bố cục Kalimba 17 phím và bốn nốt trầm bổ sung trên 21 phím',()=>{
  assert.deepEqual(base17.map(letter),['D6','B5','G5','E5','C5','A4','F4','D4','C4','E4','G4','B4','D5','F5','A5','C6','E6']);
  assert.deepEqual(base21.filter(n=>!base17.includes(n)).sort((a,b)=>a-b),[53,55,57,59]);
  assert.equal(factory(21,2).notes.length,21);
  assert.equal(Math.min(...factory(21,2).notes),55);
});
test('đọc nốt chữ, dấu hóa, tab số, hợp âm và dấu lặng',()=>{
  assert.equal(parseNote('Db4'),61);
  assert.equal(parseNote('1′',2),74);
  assert.equal(parseNote('7̣'),59);
  assert.equal(noteNum(59),'7̣');
  assert.equal(parseNote(noteNum(66)),66);
  assert.deepEqual(parseTab('1 | C4+E4:2 0:0.5 F#4:1:bass'),[{notes:[60],beats:1},{notes:[60,64],beats:2},{notes:[],beats:.5},{notes:[66],beats:1,layer:'bass'}]);
  for(const input of ['Q4','C4:0','4:NaN','C4:33','C4:1:xyz','C4+'])assert.throws(()=>parseTab(input));
});
test('cảnh báo nốt thăng giáng và nốt ngoài cấu hình khi đổi đàn',()=>{
  const input=parseTab('F3 C4 F#4');
  assert.deepEqual(fits(input,base17),[53,66]);
  assert.deepEqual(fits(input,base21),[66]);
  assert.equal(transpositions(parseTab('C#4 F4 G#4'),base17)[0].missing,0);
});
test('độ dài 6/8 và mốc các lớp đệm',()=>{
  assert.deepEqual(count('6/8'),{num:6,den:8,unit:.5,bar:3});
  const list=timeline([{notes:[60],beats:1},{notes:[64],beats:1,offset:0,layer:'harmony'},{notes:[62],beats:.5}]);
  assert.deepEqual(list.map(x=>x.start),[0,0,1]);
});
test('23 cấp độ, 46 bài và bài mẫu đều chứa dữ liệu hợp lệ',()=>{
  assert.deepEqual(course.map(c=>c.level),Array.from({length:23},(_,i)=>i+1));
  assert.equal(course.flatMap(c=>c.lessons).length,46);
  for(const level of course)for(const lesson of level.lessons)assert.ok(lesson.events.length&&lesson.explain.length&&lesson.options.length===3);
  for(const s of originalScores)assert.deepEqual(fits(validateScore(s).events,base17),[]);
  assert.equal(styles.length,12);assert.deepEqual(chords.find(c=>c.name==='G7').intervals,[0,4,7,10]);
});
test('phát hiện cao độ và quãng tám, bỏ qua im lặng',()=>{
  const sr=48000;
  for(const n of [53,60,64,69,72,88,96]){
    const expected=hz(n);
    const signals=Float32Array.from({length:2048},(_,i)=>.18*Math.sin(2*Math.PI*expected*i/sr)+.04*Math.sin(4*Math.PI*expected*i/sr));
    const r=pitch(signals,sr,60,2250);
    assert.ok(r.confidence>.85);
    assert.ok(Math.abs(1200*Math.log2(r.frequency/expected))<8,{n,r});
  }
  assert.equal(pitch(new Float32Array(2048),sr).confidence,0);
});
test('cao độ mẫu đo được được đưa về A440',async()=>{
  const manifest=await import('../public/samples/manifest.json',{with:{type:'json'}});
  assert.equal(manifest.default.length,8);
  for(const sample of manifest.default)assert.ok(Math.abs(1200*Math.log2(hz(sample.midi)/sample.frequency))<100);
});
test('chuyển MIDI khứ hồi giữ cao độ, nhịp và vị trí hợp âm',async()=>{
  const s=newScore('Mẫu kiểm thử',parseTab('C4+E4:2 0:0.5 G4:0.5'),75,'3/4');
  const f=await writeMidi(s).arrayBuffer();
  const back=readMIDI(f,s.title);
  assert.equal(back.bpm,75);
  assert.equal(back.meter,'3/4');
  assert.deepEqual(back.events.map(e=>e.notes),[[60,64],[67]]);
  assert.deepEqual(back.events.map(e=>e.offset),[0,2.5]);
});
test('xuất XML có ô nhịp, hợp âm và nội dung đã escape',()=>{
  const s=newScore('A & B < C',parseTab('C4+E4:6'),75,'4/4');
  const xml=writeXML(s);
  assert.match(xml,/<work-title>A &amp; B &lt; C<\/work-title>/);
  assert.match(xml,/<measure number="2">/);
  assert.match(xml,/<chord\/>/);
  assert.match(xml,/<tie type="stop"\/>/);
});
test('kiểm tra JSON, nguồn URL và tìm kiếm tiếng Việt không dấu',()=>{
  assert.throws(()=>validateScore({...originalScores[0],meter:'0/0'}));
  assert.throws(()=>validateScore({...originalScores[0],events:[{notes:[200],beats:1}]}));
  assert.equal(escape('<script>'), '&lt;script&gt;');
  assert.equal(safeURL('javascript:alert(1)'),'');
  assert.equal(normalize('Đệm hát với Đàn'),'dem hat voi dan');
});
