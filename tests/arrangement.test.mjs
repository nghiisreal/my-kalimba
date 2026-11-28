import {test} from 'node:test';
import assert from 'node:assert/strict';
import {adaptArrangement,arrangementScore,changeDescription,suggestedKeys} from '../src/arrangement.ts';
import {newScore,timeline} from '../src/exchange.ts';
import {factory,fits,parseTab,validateScore} from '../src/music.ts';
import {kalimbaNumber,scoreAttacks} from '../src/score-sheet.ts';

test('D♯5 gợi ý E5 phím 3′ và ghi rõ gần đúng một nửa cung',()=>{
  const inst=factory();
  const [option]=suggestedKeys([75],inst);
  assert.deepEqual(option,{original:75,key:76,offset:1,octaves:0});
  assert.equal(kalimbaNumber(option.key,inst),'3′');
  assert.equal(changeDescription(option,0),'Gần đúng +1 nửa cung');
});

test('ưu tiên phím cùng cao độ hoặc cùng tên nốt ở quãng khác',()=>{
  const original=newScore('Ô nhịp',parseTab('G3:2 C3 0:0.5'));
  const before=structuredClone(original);
  const result=adaptArrangement(original,factory(),'keep');
  assert.deepEqual(result.events.map(e=>e.notes),[[67],[60],[]]);
  assert.equal(result.substitutions,0);
  assert.equal(result.octaveMoves,2);
  assert.deepEqual(original,before);
  assert.deepEqual(timeline(result.events).map(e=>[e.start,e.beats]),timeline(original.events).map(e=>[e.start,e.beats]));
  const larger=adaptArrangement(original,factory(21),'keep');
  assert.deepEqual(larger.events[0].notes,[55]);
});

test('đổi tông nguyên bài khi có cách giữ tương quan cao độ',()=>{
  const original=newScore('Gam dịch',parseTab('C#4 D#4 F4 F#4 G#4 A#4 C5 C#5'));
  const result=adaptArrangement(original,factory(),'fit');
  assert.equal(result.shift,-1);
  assert.equal(result.substitutions,0);
  assert.equal(result.octaveMoves,0);
  assert.deepEqual(result.events.flatMap(e=>e.notes),[60,62,64,65,67,69,71,72]);
});

test('giữ phím hiện có trong hợp âm, tìm phím khác cho nốt thiếu cùng lúc',()=>{
  const score=newScore('Hợp âm',[
    {notes:[72,75],beats:1,offset:0,layer:'melody'},
    {notes:[76],beats:.5,offset:0,layer:'harmony'}
  ]);
  const model=adaptArrangement(score,factory(),'keep');
  assert.deepEqual(scoreAttacks(model.events)[0].notes,[72,74,76]);
  assert.equal(model.substitutions,1);
  assert.equal(model.merged,0);
  assert.deepEqual(fits(model.events,factory().notes),[]);
  const copy=validateScore(arrangementScore(score,model));
  assert.notEqual(copy.id,score.id);
  assert.equal(copy.title,'Hợp âm · Bản chơi được');
  assert.match(copy.source,/gần đúng/);
});

test('ghi rõ số nốt bị gộp khi hợp âm cần nhiều phím hơn cấu hình',()=>{
  const instrument={id:'test',name:'Đàn thử',key:0,notes:[60,64]};
  const score=newScore('Nốt cần gộp',parseTab('C4+D4+E4'));
  const model=adaptArrangement(score,instrument,'keep');
  assert.equal(model.merged,1);
  assert.deepEqual(fits(model.events,instrument.notes),[]);
  assert.deepEqual(model.events[0].notes,[60,64]);
});
