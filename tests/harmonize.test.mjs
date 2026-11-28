import {test} from 'node:test';
import assert from 'node:assert/strict';
import {harmonizeScore,harmonyCopy} from '../src/harmonize.ts';
import {newScore,timeline} from '../src/exchange.ts';
import {count,factory,fits,parseTab,validateScore} from '../src/music.ts';
import {scoreAttacks} from '../src/score-sheet.ts';

test('tạo vòng C – F – G7 – C, rải phím và giữ nguyên giai điệu',()=>{
  const source=newScore('Câu kết',parseTab('C4 E4 G4 C5 F4 A4 C5 A4 G4 B4 D5 F5 C5 G4 E4 C4'));
  const before=structuredClone(source);
  const inst=factory();
  const model=harmonizeScore(source,inst);
  assert.deepEqual(model.key,{root:0,minor:false});
  assert.deepEqual(model.measures.map(m=>m.name),['C','F','G7','C']);
  assert.deepEqual(source,before);
  const melody=e=>[e.start,e.beats,e.notes];
  assert.deepEqual(timeline(model.melody).map(melody),timeline(source.events).map(melody));
  assert.deepEqual(timeline(model.events).filter(e=>e.layer==='melody').map(melody),timeline(source.events).map(melody));
  const accompaniment=model.events.filter(e=>e.layer!=='melody');
  assert.deepEqual(fits(accompaniment,inst.notes),[]);
  assert.ok(accompaniment.some(e=>e.layer==='bass'));
  assert.ok(accompaniment.some(e=>e.layer==='accompaniment'));
  assert.ok(model.measures.every(m=>new Set(m.notes).size>=2));
  assert.ok(accompaniment.every(e=>e.velocity<.6));
  for(const {notes} of scoreAttacks(model.events)){
    assert.ok(notes.length<=2);
    if(notes.length===2){
      const hand=n=>Math.sign(inst.notes.indexOf(n)-(inst.notes.length-1)/2);
      assert.notEqual(hand(notes[0]),hand(notes[1]));
    }
  }
  const copy=validateScore(harmonyCopy(source,model));
  assert.notEqual(copy.id,source.id);
  assert.deepEqual(copy.chordLabels.map(c=>c.name),['C','F','G7','C']);
  assert.match(copy.source,/gợi ý/);
});

test('gợi ý tông La thứ khi giai điệu và nốt kết phù hợp',()=>{
  const source=newScore('Giọng thứ',parseTab('A4 C5 E5 A5 F4 A4 C5 A4 E4 G4 B4 E5 A4 E5 C5 A4'));
  const model=harmonizeScore(source,factory());
  assert.deepEqual(model.key,{root:9,minor:true});
  assert.equal(model.measures.at(-1).name,'Am');
});

test('nhịp 6/8 theo ô thật, giữ khoảng nghỉ dài và không vướng phím thiếu',()=>{
  const source=newScore('Nhịp kép',[
    {notes:[60],beats:1.5,offset:0},
    {notes:[64],beats:1.5,offset:1.5},
    {notes:[66],beats:1.5,offset:6},
    {notes:[60],beats:1.5,offset:7.5}
  ],72,'6/8');
  const inst=factory(21),model=harmonizeScore(source,inst);
  assert.deepEqual(model.measures.map(m=>m.index),[0,2]);
  const accompaniment=model.events.filter(e=>e.layer!=='melody');
  assert.deepEqual(fits(accompaniment,inst.notes),[]);
  assert.deepEqual(fits(model.melody,inst.notes),[66]);
  assert.ok(accompaniment.every(e=>e.offset<3||e.offset>=6));
  for(const e of accompaniment)assert.ok(e.offset+e.beats<=(Math.floor(e.offset/count('6/8').bar)+1)*3);
});

test('tạo bản đệm mới theo lớp giai điệu đã có và giữ bản cũ',()=>{
  const score=newScore('Có lớp',[
    {notes:[60],beats:2,offset:0,layer:'melody'},
    {notes:[69],beats:1,offset:0,layer:'harmony'},
    {notes:[67],beats:2,offset:2,layer:'melody'}
  ]);
  const model=harmonizeScore(score,factory());
  assert.deepEqual(model.melody.map(e=>e.notes),[[60],[67]]);
  assert.deepEqual(score.events[1].notes,[69]);
  assert.ok(model.events.every(e=>e.layer!=='harmony'));
  const next=harmonyCopy(score,model);
  const repeated=harmonizeScore(next,factory());
  assert.equal(repeated.events.length,model.events.length);
  assert.throws(()=>harmonizeScore(newScore('Nghỉ',parseTab('0:4')),factory()),/cần nốt/);
});
