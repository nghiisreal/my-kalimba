import {audio,type Capture} from './audio.ts';
import {count,within,letter,solfege,mod,noteNum,fits,type Score,type Instrument,type Layer} from './music.ts';
import {timeline,escape} from './exchange.ts';
import {button,checkField,field,iconButton,input,kalimba,select,setTines} from './ui.ts';
import type {Result} from './store.ts';
import {alternativeKeys} from './arrangement-view.ts';
import {suggestedKeys} from './arrangement.ts';
import {currentSheetPage,kalimbaNumber,keyDirection,keyPlan,markSheetEvent,pageForEvent,paintSheet,scoreAttacks,sheetBars,sheetMarkup} from './score-sheet.ts';

type Timed=ReturnType<typeof timeline>[number];
export type Mode='listen'|'wait'|'timed'|'left'|'right'|'concert'|'self';
export const modes:[Mode,string][]=[['listen','Nghe & xem mẫu'],['wait','Chờ đúng nốt'],['timed','Luyện đúng nhịp'],['left','Tay trái'],['right','Tay phải'],['concert','Biểu diễn'],['self','Tự đối chiếu hợp âm']];
const representation=[['dual','Tab số & nốt chữ'],['number','Tab số'],['letter','Nốt chữ'],['staff','Khuông nhạc + số Kalimba'],['solfege','Tên tiếng Việt']] as [string,string][];
const words=['Một','Hai','Ba','Bốn','Năm','Sáu','Bảy','Tám','Chín','Mười','Mười một','Mười hai'];
export let practice={mode:'listen' as Mode, rep:'dual', speed:100,bpm:72,from:1,to:1,current:0,loop:false,met:false,voice:false,prep:true,ramp:0,zoom:100,scale:100,playing:false,paused:false,live:false,layer:{melody:100,bass:65,harmony:60,accompaniment:70} as Record<Layer,number>};
let song:Score;
let instrument:Instrument;
let labels='dual';
let sheetPage=0;
let printBars:ReturnType<typeof sheetBars>=[];
let attacks:ReturnType<typeof scoreAttacks>=[];
let attackByIndex=new Map<number,number>();
let submitted=false,pausedTo=0;
let attempt:Result|undefined;
let startTime=0,assessAfter=0;
let previousErrorDeltas:number[]=[];
let expected:{time:number;n:number;bar:number;hit:boolean}[]=[];
let ungraded:number[]=[];
let onResult:(r:Result)=>void;
let generation=0;

export function loadPractice(s:Score,inst:Instrument,rep:string,save:(r:Result)=>void,mode:Mode='listen'){
  stopPractice(false);
  song=s;instrument=inst;labels=rep;onResult=save;
  sheetPage=0;printBars=sheetBars(s);attacks=scoreAttacks(s.events);
  attackByIndex=new Map(attacks.flatMap((attack,position)=>attack.indexes.map(index=>[index,position])));
  practice={...practice,mode,rep:'staff',speed:100,bpm:s.bpm,from:1,to:bars(timeline(s.events),s.meter),current:0,playing:false,paused:false,live:false};
}
function bars(timed:Timed[],meter:string){
  return Math.max(1,Math.ceil(Math.max(0,...timed.map(e=>e.start+e.beats))/count(meter).bar));
}
const currentEvents=()=>timeline(song.events).map((e,i)=>({...e,index:i})).sort((a,b)=>a.start-b.start);
function range(){
  const {bar}=count(song.meter);
  return {start:(practice.from-1)*bar,end:practice.to*bar};
}
function keep(n:number) {
  const i=instrument.notes.indexOf(n), center=(instrument.notes.length-1)/2;
  return practice.mode==='left'?i>=0&&i<=center:practice.mode==='right'?i>=center:true;
}
export function practiceView(){
  const missing=fits(song.events,instrument.notes);
  const max=bars(currentEvents(),song.meter);
  const grid=practice.mode!=='concert';
  return `<section id="practice-zone">
  <div class="panel panel-pad practice-control">
  <div class="actions controls">
  ${button('practice-start',practice.mode==='listen'?'Phát mẫu':'Bắt đầu', 'play','btn primary')}${iconButton('practice-pause','Tạm dừng','pause')}${iconButton('practice-stop','Dừng','stop')}
  ${button('mic','Bật micro','mic','btn','practice')}${button('record','Thu âm','circle','btn','practice')}${iconButton('fullscreen','Toàn màn hình','expand')}
  <span class="status" id="play-status" role="status"></span>
  </div>
  <div class="control-grid">
  ${field('Chế độ',select('p-mode',modes,practice.mode))}
  ${field('Tốc độ',select('p-speed',[25,40,50,60,70,80,90,100].map(n=>[n,n+'%']),practice.speed))}
  ${field('BPM',input('p-bpm',practice.bpm,'number','min="25" max="300"'))}
  ${field('Từ ô',input('p-from',practice.from,'number','min="1" max="'+max+'"'))}
  ${field('Đến ô',input('p-to',practice.to,'number','min="1" max="'+max+'"'))}
  ${field('Hiển thị',select('p-rep',representation,practice.rep))}
  </div>
  <div class="actions option-row">${checkField('p-loop','Lặp đoạn',practice.loop)}${checkField('p-met','Metronome',practice.met)}${checkField('p-prep','Đếm vào',practice.prep)}${checkField('p-voice','Giọng đếm',practice.voice)}${field('Tăng BPM mỗi vòng',input('p-ramp',practice.ramp,'number','min="0" max="20"'))}${field('Cỡ bản nhạc',input('p-zoom',practice.zoom,'range','min="75" max="150"'))}${field('Cỡ sơ đồ',input('p-scale',practice.scale,'range','min="60" max="120"'))}</div>
  <div class="micro-line" id="mic-state" aria-live="polite"></div>
  </div>
  ${missing.length?`<p class="notice warn">Cấu hình hiện tại thiếu ${missing.map(letter).join(', ')}. Xem phím gợi ý khi chọn nốt có dấu ×. ${button('fit-arrange','Tạo bản chơi được','notes','btn primary','active')} ${button('practice-edit','Chỉnh bản này','pen')}</p>`:''}
  ${attacks.some(e=>e.notes.length>1)?'<p class="notice">Micro nhận diện đơn âm. Đoạn có hợp âm đồng thời được giữ để nghe và tự đối chiếu.</p>':''}
  <div class="panel panel-pad score-section ${grid?'':'concealed'}">
    <div class="section-head"><div><h2>Bản nhạc</h2><p>${song.meter} · ${max} ô nhịp</p></div><div class="actions"><span id="where">Ô 1</span>${song.events.some(e=>e.notes.length&&(!e.layer||e.layer==='melody'))?button('harmony-open','Tạo hợp âm đệm','layers','btn','active'):''}</div></div>
    <div id="score-body" style="--score-scale:${practice.zoom/100}">${scoreMarkup()}</div>
    <p class="guide">0 là nghỉ · × là thiếu phím · 1′ cao hơn 1 một quãng tám</p>
  </div>
  <div class="practice-grid">
  <div class="panel panel-pad ${grid?'':'concealed'}"><div class="section-head"><div><h2>Sơ đồ thế tay</h2><p>${instrument.notes.length} phím · chạm phím để nghe mẫu</p></div></div><div id="kal-scale" style="--kal-scale:${practice.scale/100}">${kalimba(instrument,[],[],labels==='none'?'none':practice.rep==='staff'||practice.rep==='solfege'?labels:practice.rep)}</div></div>
  <div class="panel panel-pad"><h2 class="section-title">Hướng dẫn</h2><p id="p-guide" class="guide">${grid?'Chọn nốt trên bản nhạc hoặc phát mẫu.':'Hướng dẫn trực quan được ẩn trong chế độ biểu diễn.'}</p><div id="p-signal"></div><p id="p-chord" class="guide"></p>
  ${song.events.some(e=>e.layer)?`<div class="layer-box"><h3>Lớp âm thanh</h3>${([['melody','Giai điệu'],['bass','Bass'],['harmony','Hòa âm'],['accompaniment','Phần đệm']] as [Layer,string][]).map(([key,label])=>field(label,input('layer-'+key,practice.layer[key],'range','min="0" max="100"'))).join('')}<p class="muted">0% tắt lớp. Dùng metronome ở phần điều khiển. Bản luyện này dùng giai điệu hướng dẫn.</p></div>`:''}
  </div></div>
  <div id="practice-result"></div>
  </section>`;
}
function scoreMarkup(){
  const timed=currentEvents(),{bar,unit}=count(song.meter);
  const output=new Map<number,typeof timed>();
  timed.forEach(e=>{const measure=Math.floor(e.start/bar);const list=output.get(measure)??[];list.push(e);output.set(measure,list);});
  if(practice.rep==='staff')return sheetMarkup(printBars,sheetPage,instrument,'seek','practice',song.chordLabels,song.meter);
  return '<div class="measure-list">'+[...output].map(([i,es])=>measureMarkup(i,es,unit)).join('')+'</div>';
}
function measureMarkup(index:number, events:(Timed & {index:number})[],unit:number){
  return `<div class="measure"><span class="measure-label">Ô ${index+1}</span><div>${events.map(e=>{
    const css=e.notes.some(n=>!instrument.notes.includes(n))?' missing':'';
    const nums=e.notes.map(n=>kalimbaNumber(n,instrument)).join(' + ');
    const chars=e.notes.map(letter).join(' + ');
    const labels=practice.rep==='solfege'?e.notes.map(n=>solfege[mod(n)]+(Math.floor(n/12)-1)).join(' + '):practice.rep==='number'?nums:chars;
    const show=practice.rep==='dual'||practice.rep==='staff';
    return `<button class="score-note${css}${e.uncertain?' uncertain':''}" type="button" data-act="seek" data-value="${e.index}"><strong>${e.notes.length?(show?nums:labels):'𝄽'}</strong><span>${show&&chars?chars+' · ':''}${Number((e.beats/unit).toFixed(2))} phách</span></button>`;
  }).join('')}</div></div>`;
}
export async function drawStaff(){
  const target=document.querySelector<HTMLElement>('[data-sheet-id=practice]');
  if(!target)return;
  await paintSheet(target,printBars,instrument,song.meter,'seek',practice.zoom,song.chordLabels);
  if(target.isConnected)markSheetEvent(target,practice.current);
}
export function practiceSheetPage(page:number){
  sheetPage=currentSheetPage(printBars,page);
  const body=document.getElementById('score-body');
  if(practice.rep!=='staff'||!body)return;
  body.innerHTML=scoreMarkup();
  const target=body.querySelector<HTMLElement>('[data-sheet-id=practice]');
  if(target)markSheetEvent(target,practice.current);
  void drawStaff();
}
export function practicePitches(index:number){
  return attacks[attackByIndex.get(index)??-1]?.notes.filter(keep)??[];
}
export function showPosition(index:number,played?:number,wrong=false){
  practice.current=index;
  const e=currentEvents().find(n=>n.index===index);
  if(!e)return;
  const position=attackByIndex.get(index)??-1;
  const notes=practicePitches(index);
  const plan=keyPlan(notes,instrument);
  const alternatives=plan.missing.length?suggestedKeys(notes,instrument):[];
  const upcoming=attacks[position+1]?.notes.filter(keep)??[];
  const {bar,unit}=count(song.meter);
  const guide=document.querySelector('#p-guide');
  const pos=Math.floor(e.start/bar)+1;
  const beat=Number((1+(e.start%bar)/unit).toFixed(2));
  if(guide&&practice.mode!=='concert'){
    const {cue,playable}=plan;
    const next=upcoming.map(n=>letter(n)+' · '+(instrument.notes.includes(n)?'phím '+kalimbaNumber(n,instrument):'thiếu phím')).join(', ');
    const lines=notes.map(n=>keyDirection(n,instrument)).join('<br>');
    guide.innerHTML=`<strong>${cue}</strong><br>Ô ${pos} · Phách ${beat}${lines?'<br>'+lines:''}${playable.length?'<br>Phím gảy được sáng trên sơ đồ.':''}${next?'<br>Tiếp theo '+next+'.':''}${alternativeKeys(alternatives,instrument,'active')}`;
  }
  if(practice.rep==='staff'){
    const page=pageForEvent(printBars,index);
    if(practice.playing&&page!==sheetPage)practiceSheetPage(page);
    const paper=document.querySelector<HTMLElement>('[data-sheet-id=practice]');
    if(paper)markSheetEvent(paper,index);
  }
  const where=document.querySelector('#where');if(where)where.textContent='Ô '+pos+' · Phách '+beat;
  const chord=document.querySelector('#p-chord');
  if(chord&&song.chordLabels?.length){
    const harmony=song.chordLabels.findLast(c=>c.at<=e.start);
    const following=song.chordLabels.find(c=>c.at>e.start);
    chord.textContent=harmony?'Hợp âm '+harmony.name+(following?' · Tiếp theo '+following.name+' sau '+Number(((following.at-e.start)/unit).toFixed(2))+' phách.':' · Ô cuối.'):'';
  }
  document.querySelectorAll<HTMLElement>('.score-note').forEach(b=>{
    const active=attackByIndex.get(Number(b.dataset.value))===position;
    b.classList.toggle('active',active);
    if(active&&practice.playing) {
      const container=b.closest<HTMLElement>('.measure-list');
      if(container&&b.offsetTop+b.offsetHeight>container.clientHeight+container.scrollTop) container.scrollTop=b.offsetTop-container.offsetTop-20;
    }
  });
  setTines(notes,upcoming,played,wrong,alternatives.map(change=>change.key));
}
function status(text:string) {const n=document.querySelector('#play-status');if(n)n.textContent=text;}
export function stopPractice(report=true){
  generation++;
  audio.stop();practice.playing=false;practice.live=false;practice.paused=false;pausedTo=0;
  if(report) finish();
}
export function pausePractice(){
  if(!practice.playing)return;
  pausedTo=currentEvents().find(e=>e.index===practice.current)?.start??0;
  generation++;
  audio.stop();practice.playing=false;practice.paused=true;
  if(practice.live){practice.live=false;finish();}
  status('Đã tạm dừng');
}
function startResult(bpm:number){
  attempt={title:song.title,date:Date.now(),seconds:0,bpm,correct:0,wrong:0,early:0,late:0,missed:0,extra:0,unobserved:0,total:0,errors:[]};
  previousErrorDeltas=[];
  startTime=performance.now();
  submitted=false;
}
function finish(){
  status('Đã dừng');
  if(!attempt||submitted)return;
  submitted=true;
  attempt.seconds=Math.round((performance.now()-startTime)/1000);
  const total=previousErrorDeltas.length;
  if(total>2){const mean=previousErrorDeltas.reduce((a,b)=>a+b,0)/total;attempt.steady=Math.round(Math.sqrt(previousErrorDeltas.reduce((sum,n)=>sum+(n-mean)**2,0)/total)*1000);}
  const r=attempt;
  if(r.total||r.extra||r.wrong||r.correct)onResult(r);
  const msg=document.querySelector('#practice-result');
  if(msg)msg.innerHTML=resultMarkup(r);
  attempt=undefined;
}
export function resultMarkup(r:Result){
  const seen=r.correct+r.wrong+(r.missed||0);
  const success=seen?Math.round(r.correct/seen*100)+'%':'Chưa đủ dữ liệu';
  const precise=r.correct?Math.round((r.correct-r.late-r.early)/r.correct*100)+'%':'Chưa đủ dữ liệu';
  const advice=r.late+r.early>r.wrong?'Hạ tốc độ, gõ phách trước và lặp ô có độ lệch lớn.':r.wrong?'Tách ô có nốt sai và dùng chế độ Chờ đúng nốt.':'Luyện lại ở cùng tốc độ để kiểm tra mức ổn định.';
  return `<div class="panel panel-pad result"><h2 class="section-title">Kết quả lượt luyện</h2><div class="result-stats"><div><strong>${success}</strong><span>Đúng nốt · dữ liệu đọc được</span></div><div><strong>${precise}</strong><span>Đúng nhịp · nốt đúng</span></div><div><strong>${r.extra}</strong><span>Nốt thừa nhận diện</span></div><div><strong>${r.unobserved||0}</strong><span>Chưa có tín hiệu tin cậy</span></div></div><p>${r.early} sớm · ${r.late} trễ · ${r.missed} bỏ qua · ${r.wrong} sai${r.steady!==undefined?' · Độ lệch chuẩn '+r.steady+' ms':''}</p><p>${advice}</p>${r.errors.length?`<ul>${r.errors.slice(0,18).map(e=>`<li>Ô ${e.bar} · cần ${escape(e.expected)} · nghe ${escape(e.actual)}${e.delta!==undefined?' · '+Math.round(e.delta*1000)+' ms':''}</li>`).join('')}</ul>`:''}</div>`;
}
export async function startPractice(micActive:boolean){
  const mode=practice.mode;
  const live=mode==='timed'||mode==='wait'||mode==='concert';
  if(live&&!micActive)throw Error('Bật micro, để phòng yên trong lúc đo nền, rồi bắt đầu.');
  const paused=practice.paused, resume=paused?pausedTo:0;
  stopPractice(false);
  const token=generation;
  attempt=undefined;
  const ctx=await audio.ready(!live);
  if(generation!==token)return;
  const {start,end}=range(),{bar,num,unit}=count(song.meter);
  const from=Math.max(start,resume);
  const events=currentEvents().filter(e=>e.start>=from && e.start<end)
    .map(e=>({...e,notes:e.notes.filter(keep)}));
  if(!events.length)throw Error('Đoạn đã chọn không có nốt.');
  const bpm=within(practice.bpm*practice.speed/100,15,300);
  const isAssessable=(e:typeof events[number])=>{
    const attack=attacks[attackByIndex.get(e.index)??-1];
    return attack?.indexes[0]===e.index&&attack.notes.length===1&&instrument.notes.includes(attack.notes[0]);
  };
  const assessable=events.filter(isAssessable).map(e=>({...e,notes:practicePitches(e.index)}));
  if(live&&!assessable.length)throw Error('Đoạn đã chọn thiếu nốt đơn có thể chấm trên cấu hình đàn này. Bạn có thể tự đối chiếu với bản mẫu.');
  practice.playing=true; practice.live=live;
  showPosition((mode==='wait'?assessable:events)[0].index);
  status(mode==='wait'?'Đang chờ nốt đúng':practice.prep&&!paused?'Đếm chuẩn bị':'Đang chạy');
  if(live)startResult(Math.round(bpm));
  expected=[];ungraded=[];
  if(mode==='wait'){
    expected=assessable.map(e=>({time:e.index,n:e.notes[0],bar:Math.floor(e.start/bar)+1,hit:false}));
    return;
  }
  const prep=practice.prep&&!paused ? bar:0;
  assessAfter=ctx.currentTime+.18+prep*60/bpm-.22;
  const accent=(i:number)=>i===0?2:(song.meter==='6/8'&&i===3)||(song.meter==='4/4'&&i===2)?1:0;
  audio.schedule(cycle=>{
    if(cycle>0&&!practice.loop)return;
    const lead=cycle===0?prep:0;
    const cycleFrom=cycle===0?from:start;
    const cycleBpm=within(bpm+cycle*practice.ramp,15,300);
    const duration=end-cycleFrom+lead;
    const ticks:{beat:number; signal:boolean; action:(at:number)=>void}[]=[];
    for(let i=0;i*unit<duration-.001;i++){
      if(i*unit>=lead&&!practice.met&&!practice.voice)continue;
      ticks.push({beat:i*unit,signal:true,action:(at)=>{
        if(practice.met||i*unit<lead) audio.click(at,accent(i%num));
        if(practice.voice) audio.say(words[i%num],at);
      }});
    }
    const cycleEvents=cycle===0?events:currentEvents().filter(e=>e.start>=start&&e.start<end).map(e=>({...e,notes:e.notes.filter(keep)}));
    for(const e of cycleEvents) {
      ticks.push({beat:e.start-cycleFrom+lead,signal:false,action:(at)=>{
        if(live){
          if(isAssessable(e))expected.push({time:at,n:practicePitches(e.index)[0],bar:Math.floor(e.start/bar)+1,hit:false});
          else if(attacks[attackByIndex.get(e.index)??-1]?.indexes[0]===e.index&&practicePitches(e.index).length)ungraded.push(at);
        }
        if(!live) {
          const layer=practice.layer[e.layer||'melody']/100;
          if(layer) for(const n of e.notes)void audio.note(n,at,(e.velocity??.68)*layer);
        }
        audio.notify(at,()=>{status('Đang chạy');showPosition(e.index);});
      }});
    }
    return {ticks:ticks.sort((a,b)=>a.beat-b.beat),beats:duration,bpm:cycleBpm};
  },()=>{
    practice.playing=false;practice.live=false;
    if(attempt){attempt.total=expected.length;attempt.unobserved=expected.filter(e=>!e.hit).length;}
    finish();
  });

}
export function receivePractice(c:Capture){
  const signal=document.querySelector('#p-signal');
  if(signal)signal.textContent=`Nghe được ${letter(c.midi)} · ${c.hz.toFixed(1)} Hz`;
  if(!practice.live||!c.onset||!attempt)return;
  if(practice.mode==='wait'){
    const next=expected.find(e=>!e.hit);
    if(!next)return;
    if(c.midi===next.n){
      next.hit=true;attempt.correct++;attempt.total++;
      const following=expected.find(e=>!e.hit);
      showPosition(following?.time??next.time,c.midi);
      if(!following){practice.playing=false;practice.live=false;finish();}
    }else{
      attempt.wrong++;attempt.total++;
      attempt.errors.push({expected:letter(next.n),actual:letter(c.midi),bar:next.bar});
      setTines([next.n],[],c.midi,true);
    }
    return;
  }
  if(c.time<assessAfter)return;
  const closest=expected.filter(e=>!e.hit&&Math.abs(e.time-c.time)<.31).sort((a,b)=>Math.abs(a.time-c.time)-Math.abs(b.time-c.time))[0];
  const distance=closest?Math.abs(closest.time-c.time):.31;
  if(ungraded.some(time=>Math.abs(time-c.time)<distance))return;
  attempt.total++;
  if(!closest){attempt.extra++;return;}
  closest.hit=true;
  const delta=c.time-closest.time;
  if(c.midi===closest.n){attempt.correct++;previousErrorDeltas.push(delta);if(delta<-.11)attempt.early++;if(delta>.11)attempt.late++;}
  else attempt.wrong++;
  if(c.midi!==closest.n||Math.abs(delta)>.11)attempt.errors.push({expected:letter(closest.n),actual:letter(c.midi),bar:closest.bar,delta});
  setTines([closest.n],[],c.midi,c.midi!==closest.n);
}
export function practiceChange(el:HTMLInputElement|HTMLSelectElement) {
  const v=el.value, checked=(el as HTMLInputElement).checked;
  const min=practice.playing;
  if(min&&['p-mode','p-from','p-to','p-bpm','p-speed'].includes(el.id))stopPractice();
  switch(el.id){
    case 'p-mode':practice.mode=v as Mode; return true;
    case 'p-rep':practice.rep=v;if(v==='staff')sheetPage=pageForEvent(printBars,practice.current);return true;
    case 'p-bpm':practice.bpm=within(Number(v)||song.bpm,25,300);el.value=String(practice.bpm);break;
    case 'p-speed':practice.speed=Number(v);break;
    case 'p-from':practice.from=within(Number(v)||1,1,practice.to);el.value=String(practice.from);break;
    case 'p-to':practice.to=within(Number(v)||practice.from,practice.from,bars(currentEvents(),song.meter));el.value=String(practice.to);break;
    case 'p-loop':practice.loop=checked;break;
    case 'p-met':practice.met=checked;break;
    case 'p-prep':practice.prep=checked;break;
    case 'p-voice':practice.voice=checked;break;
    case 'p-ramp':practice.ramp=within(Number(v)||0,0,20);break;
    case 'p-zoom':practice.zoom=Number(v);return true;
    case 'p-scale':practice.scale=Number(v);document.querySelector<HTMLElement>('#kal-scale')?.style.setProperty('--kal-scale',String(practice.scale/100));break;
    default:if(el.id.startsWith('layer-'))practice.layer[el.id.slice(6) as Layer]=Number(v);
  }
  return false;
}
