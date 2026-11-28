import {audio, type Capture} from './audio.ts';
import {bpmOf,count,fits,hz,id,letter,meters,mod,names,normalize,within,type EventNote,type Instrument,type Score} from './music.ts';
import {chords,progressions,styles} from './content.ts';
import {button,checkField,field,heading,icon,iconButton,input,kalimba,select,setTines} from './ui.ts';
import {escape,newScore} from './exchange.ts';

const words=['Một','Hai','Ba','Bốn','Năm','Sáu','Bảy','Tám','Chín','Mười','Mười một','Mười hai'];
const rit=[['Nốt đen đều',[1,1,1,1]],['Nốt móc đơn',[.5,.5,1,.5,.5,1]],['Nhịp có khoảng nghỉ',[1,2,1]],['Nhấn lệch phách',[1.5,.5,.5,1.5]],['Hai nhóm ba trong 6/8',[.5,.5,.5,.5,.5,.5]]] as const;
let tap:number[]=[];
export const met={bpm:72,meter:'4/4',sound:'wood',division:1,accent:true,voice:false,prep:false,ramp:0,running:false,pattern:0,tapMode:false,measure:0,expected:[] as number[],dt:[] as number[]};
export function rhythmPage(){
  const {num}=count(met.meter);
  return heading('Phòng luyện tập','Nhịp & phách','Giữ phách với máy đếm nhịp hoặc kiểm tra thời điểm gõ của bạn.')+`
  <div class="columns">
    <div class="panel panel-pad"><h2 class="section-title">Metronome</h2>
    <div id="metro-tempo" class="tempo">${met.bpm}<small>BPM · nốt đen/phút</small></div>
    <div id="met-lights" class="beat-lights">${Array.from({length:num},(_,i)=>'<span>'+Number(i+1)+'</span>').join('')}</div>
    <div class="control-grid narrow">${field('BPM',input('met-bpm',met.bpm,'number','min="25" max="300"'))}${field('Nhịp',select('met-meter',meters,met.meter))}${field('Âm phách',select('met-sound',[['wood','Gõ gỗ'],['digital','Điện tử'],['silent','Tắt tiếng']],met.sound))}${field('Chia phách',select('met-division',[[1,'Nguyên'],[2,'Đôi'],[3,'Ba'],[4,'Bốn']],met.division))}${field('Tăng BPM / ô',input('met-ramp',met.ramp,'number','min="0" max="10"'))}</div>
    <div class="options">${checkField('met-accent','Nhấn phách mạnh',met.accent)}${checkField('met-voice','Đếm bằng giọng Việt',met.voice)}${checkField('met-prep','Một ô chuẩn bị',met.prep)}</div>
    <div class="actions">${button('met-start',met.running?'Dừng metronome':'Chạy metronome',met.running?'stop':'play','btn primary')}${button('tap-tempo','Tap Tempo','timer')}</div>
    <p id="metro-status" class="guide" role="status">${met.meter==='6/8'?'Đếm sáu móc đơn, nhấn 1 và 4 để nghe hai phách lớn.':'Đếm to và nhấn nhẹ ở phách đầu mỗi ô.'}</p>
    </div>
    <div class="panel panel-pad">
    <h2 class="section-title">Thực hành tiết tấu</h2><p class="guide">Nghe mẫu, sau đó gõ hoặc gảy theo đèn. Metronome đi kèm trong lượt kiểm tra.</p>
    ${field('Mẫu luyện',select('met-pattern',rit.map((r,i)=>[i,r[0]]),met.pattern))}
    <p class="rhythm-line">${rit[met.pattern][1].map(b=>b===.5?'♪':b===2?'𝄽 + ♩':b===1.5?'♩.':'♩').join('  ')}</p>
    <div class="actions">${button('beat-example','Nghe tiết tấu','play')}${button('beat-start',met.tapMode?'Dừng kiểm tra':'Kiểm tra phách','check','btn primary')}${button('mic','Bật micro','mic','btn','rhythm')}</div>
    <button class="tap-pad" data-act="beat-press">Gõ tại đây hoặc nhấn Space</button>
    <div class="micro-line" id="mic-state" role="status"></div><p id="beat-result" class="guide" role="status">Kết quả sẽ hiển thị theo lượt gõ thực tế.</p>
    </div>
  </div>`;
}
export function tapTempo(){
  const now=performance.now();
  if(tap.length&&now-tap.at(-1)!>2300)tap=[];
  tap.push(now);tap=tap.slice(-7);
  if(tap.length>=2)met.bpm=bpmOf((60000*(tap.length-1))/(tap.at(-1)!-tap[0]));
  return tap.length;
}
export async function startMet(){
  await audio.ready(false);
  met.running=true;met.measure=0;met.tapMode=false;
  audio.schedule(cycle=>{
    const {num,unit,bar}=count(met.meter);
    const bpm=within(met.bpm+Math.max(0,cycle-Number(met.prep))*met.ramp,25,300);
    const ticks=Array.from({length:num*met.division},(_,i)=>({beat:i*unit/met.division,signal:true,action:(at:number)=>{
      const phase=Math.floor(i/met.division),main=i%met.division===0;
      const accent=met.accent&&main?(phase===0?2:((num===6&&phase===3)||(num===4&&phase===2))?1:0):0;
      audio.click(at,accent,met.sound);
      if(met.voice)audio.say(main?words[phase]:'và',at);
      if(main)audio.notify(at,()=>{
        const lights=document.querySelectorAll('#met-lights span');
        lights.forEach((e,j)=>e.classList.toggle('active',j===phase));
        const status=document.querySelector('#metro-status');
        if(status) status.textContent=met.prep&&cycle===0?'Ô chuẩn bị · Phách '+(phase+1):'Ô '+(cycle+1-Number(met.prep))+' · Phách '+(phase+1)+' · '+bpm+' BPM';
      });
    }}));
    return {ticks,beats:bar,bpm};
  },()=>{met.running=false;});
}
export async function beatExample(test=false,onDone=()=>{}){
  const ctx=await audio.ready(!test);
  met.running=false;met.tapMode=test;met.dt=[];met.expected=[];
  const pattern=rit[met.pattern][1];
  let at=0;
  const total=pattern.reduce<number>((s,b)=>s+b,0), meter=count(met.pattern===4?'6/8':'4/4');
  const targets=pattern.map((b,i)=>{const offset=at;at+=b;return {offset,rest:met.pattern===2&&i===1};});
  audio.schedule(cycle=>{
    if(cycle>=5||(!test&&cycle>0))return;
    const ticks:{beat:number;signal:boolean;action:(time:number)=>void}[]=[];
    if(test)for(let i=0;i<meter.num;i++)ticks.push({beat:i*meter.unit,signal:true,action:when=>{
      audio.click(when,i===0?2:0,met.sound);
      audio.notify(when,()=>document.querySelectorAll('#met-lights span').forEach((e,j)=>e.classList.toggle('active',i===j)));
    }});
    if(!test||cycle>0)for(const t of targets)if(!t.rest) ticks.push({beat:t.offset,signal:false,action:when=>{
      if(test)met.expected.push(when);
      else void audio.note(60,when);
    }});
    return {ticks:ticks.sort((a,b)=>a.beat-b.beat),bpm:met.bpm,beats:total};
  },()=>{met.tapMode=false;onDone();});
  if(test) {
    const target=document.querySelector('#beat-result');
    if(target)target.textContent='Đếm chuẩn bị một ô, sau đó gõ theo mẫu trong bốn ô.';
  }
  return ctx;
}
export function beatInput(when=audio.context.currentTime){
  if(!met.tapMode)return;
  const closest=met.expected.filter(n=>Math.abs(n-when)<.32).sort((a,b)=>Math.abs(a-when)-Math.abs(b-when))[0];
  if(closest!==undefined){
    met.expected.splice(met.expected.indexOf(closest),1);
    const ms=Math.round((when-closest)*1000);met.dt.push(ms);
    const n=document.querySelector('#beat-result');if(n)n.textContent=Math.abs(ms)<=100?'Vào phách · '+ms+' ms':(ms<0?'Sớm ':'Trễ ')+Math.abs(ms)+' ms';
  }
}
export function beatReport(){
  const result=document.querySelector('#beat-result');
  if(!result)return;
  result.textContent=met.dt.length?`${met.dt.length} lần gõ nhận diện · ${met.dt.filter(ms=>Math.abs(ms)<=100).length} trong ±100 ms · lệch trung bình ${Math.round(met.dt.reduce((s,n)=>s+Math.abs(n),0)/met.dt.length)} ms.`:'Chưa nhận được lần gõ gần phách nào.';
}
export function tunerPage(inst:Instrument,target:number,device:string,latency:number,threshold:number) {
  return heading('Phòng luyện tập','Chỉnh âm Kalimba','Gảy mỗi phím một lần để kiểm tra tần số trên đàn thật.')+`
  <div class="columns"><div class="panel panel-pad tuner">
  <div class="section-head"><div><h2>Cao độ trực tiếp</h2><p>Chuẩn A4 = 440 Hz</p></div><span class="pill">${escape(inst.name)}</span></div>
  <div class="tuner-note" id="tuner-note">—</div><p id="tuner-status">Bật micro và gảy một nốt.</p>
  <div class="tuner-meter"><div class="tuner-scale"><span>−50</span><span>0 cent</span><span>+50</span></div><div class="tuner-track"><span id="tuner-indicator"></span></div></div>
  <div class="tuner-values"><div><small>Âm chuẩn</small><strong id="tuner-reference">${hz(target).toFixed(2)} Hz</strong></div><div><small>Tần số đo</small><strong id="tuner-hz">—</strong></div><div><small>Sai lệch</small><strong id="tuner-cents">—</strong></div></div>
  <div class="control-grid narrow">
  ${field('Nốt mục tiêu',select('tuner-target',inst.notes.map((n,i)=>[i,(i+1)+' · '+letter(n)]),Math.max(0,inst.notes.indexOf(target))))}
  ${field('Thiết bị',select('mic-device',[[device,device?'Micro đã chọn':'Micro mặc định']],device))}
  ${field('Bù độ trễ (ms)',input('mic-latency',latency,'number','min="0" max="700"'))}
  ${field('Ngưỡng tín hiệu',input('mic-threshold',threshold,'number','min="0.5" max="3" step="0.1"'))}
  </div><div class="actions">${button('mic','Bật micro','mic','btn primary','tuner')}${button('tone-ref','Nghe âm chuẩn','play')}${button('tuner-next','Phím tiếp theo','r')}</div>
  <progress id="mic-level" max="1" value="0" aria-label="Mức micro"></progress><div class="micro-line" id="mic-state" aria-live="polite"></div>
  </div><div class="panel panel-pad"><h2 class="section-title">Vị trí phím đàn</h2><p class="guide">Chọn phím trên sơ đồ hoặc lần lượt kiểm tra từng phím.</p>${kalimba(inst,[target])}
  <h3>Cách điều chỉnh</h3><p class="guide">Nếu nốt thấp, làm ngắn phần phím tự do bằng cách dịch nhẹ lên phía ngàm. Nếu nốt cao, kéo dài phần tự do. Dùng búa chỉnh đàn gõ nhẹ rồi đo lại.</p></div></div>`;
}
export function showTuning(c:Capture,target:number){
  const cents=1200*Math.log2(c.hz/hz(target));
  const value=(selector:string,s:string)=>{const n=document.querySelector(selector);if(n)n.textContent=s;};
  value('#tuner-note',letter(c.midi));value('#tuner-hz',c.hz.toFixed(2)+' Hz');
  value('#tuner-cents',(cents>0?'+':'')+cents.toFixed(1)+' ¢');
  value('#tuner-status',Math.abs(cents)<=5?'Đúng cao độ':cents<0?'Thấp hơn '+letter(target):'Cao hơn '+letter(target));
  const point=document.querySelector<HTMLElement>('#tuner-indicator');
  if(point)point.style.left=(50+within(cents,-50,50))+'%';
  setTines([target],[],c.midi,Math.abs(cents)>5);
}
export const chordUI={index:0,inversion:0,progression:0,style:4,shift:0};
export const chordAt=()=>chords[chordUI.index];
export function voiceChord(chord:typeof chords[number],inst:Instrument,inversion=0,shift=0){
  const pitchClasses=chord.intervals.map(i=>mod(chord.root+inst.key+shift+i));
  const tones=[...pitchClasses.slice(inversion),...pitchClasses.slice(0,inversion)];
  const notes:number[]=[],missing:number[]=[];
  for(const pc of tones){
    const candidates=inst.notes.filter(n=>mod(n)===pc).sort((a,b)=>a-b);
    const next=candidates.find(n=>n>(notes.at(-1)??-1));
    if(next===undefined)missing.push(pc);
    else notes.push(next);
  }
  if(missing.length){
    const available=tones.map(pc=>inst.notes.filter(n=>mod(n)===pc).sort((a,b)=>a-b)[0]);
    if(available.every(n=>n!==undefined))return {tones,notes:available.sort((a,b)=>a-b),missing:[],alternate:true};
  }
  return {tones,notes,missing,alternate:false};
}
export function chordPage(inst:Instrument){
  const current=chordAt(),{notes,missing,tones,alternate}=voiceChord(current,inst,chordUI.inversion,chordUI.shift);
  return heading('Hòa âm','Thư viện hợp âm','Tra nốt, xem thế ngón và luyện chuyển hợp âm trên cấu hình đàn của bạn.')+
  `<div class="pill-list">${chords.map((c,i)=>button('chord-pick',c.name,undefined,'pill '+(i===chordUI.index?'chosen':''),String(i))).join('')}</div>
  <div class="columns"><div class="panel panel-pad">
  <div class="page-intro compact"><div><div class="eyebrow">${current.type}</div><h1>${names[mod(current.root+inst.key+chordUI.shift)]}${current.name.replace(/^[A-G]/,'')}</h1><p>${tones.map(n=>names[n]).join(' – ')} · ${current.intervals.join(' / ')} nửa cung tính từ gốc</p></div></div>
  ${missing.length?`<p class="notice warn">Thiếu ${missing.map(n=>names[n]).join(', ')}. Thử chuyển tông hoặc chọn thế khác trong cấu hình đàn.</p>`:alternate?'<p class="notice">Đã hiển thị thế gần nhất trong tầm đàn. Thế đảo được yêu cầu cần thêm phím.</p>':''}
  ${field('Thế đảo',select('chord-inversion',current.intervals.map((_,i)=>[i,i?'Đảo '+i:'Thế gốc']),chordUI.inversion))}
  ${field('Chuyển tông (nửa cung)',input('chord-shift',chordUI.shift,'number','min="-12" max="12"'))}
  <p class="guide">Gảy từng nốt khi ngón ở cùng phía. Nếu các phím sát nhau, thử vuốt nhẹ qua đầu phím. Hợp âm tiếp theo gợi ý <strong>${current.next}</strong> trong tông gốc.</p>
  <div class="actions">${button('chord-play','Nghe hợp âm','play','btn primary')}${button('chord-arpeggio','Nghe rải','notes')}</div>
  </div><div class="panel panel-pad"><h2 class="section-title">Vị trí phím</h2><p class="guide">${notes.map(letter).join(' · ')}</p>${kalimba(inst,notes)}</div></div>
  <div class="panel panel-pad section-gap"><h2 class="section-title">Vòng hòa âm</h2>
  <p class="guide">Giữ nốt chung khi đổi hợp âm. Luyện từng ô, đếm phách trước khi tăng tốc.</p><div class="actions">${field('Chọn vòng',select('acc-progression',progressions.map(([name,ch],i)=>[i,name+' · '+ch.join(' – ')]),chordUI.progression))}${button('acc-open','Mở vòng trong phòng luyện','r','btn primary')}</div>
  </div>`;
}
export function accompanimentPage(sing:boolean){
  const style=styles[chordUI.style], [label,prog]=progressions[chordUI.progression];
  return heading('Hòa âm',sing?'Phòng đệm hát':'Phòng đệm nhạc',sing?'Giữ phách dưới lời hát, đổi tông theo quãng giọng và luyện từng lớp âm thanh.':'Dùng bass, hợp âm và tiết tấu để hỗ trợ một giai điệu.')+
  `<div class="columns"><div class="panel panel-pad"><h2 class="section-title">Tạo bài thực hành</h2><div class="control-grid narrow">
  ${field('Kiểu đệm',select('acc-style',styles.map((s,i)=>[i,s[0]]),chordUI.style))}
  ${field('Vòng hòa âm',select('acc-progression',progressions.map(([n,c],i)=>[i,n+' · '+c.join(' – ')]),chordUI.progression))}
  ${field('Chuyển tông (nửa cung)',input('chord-shift',chordUI.shift,'number','min="-12" max="12"'))}
  </div><p class="guide">${style[1]}</p><p class="rhythm-line">${style[2]}</p>
  <p class="guide">${style[3]} · ${label} · ${prog.join(' → ')} theo bậc của tông đàn</p>
  <div class="actions">${button(sing?'sing-open':'acc-open','Mở bài luyện','play','btn primary')}</div></div>
  <div class="panel panel-pad"><h2 class="section-title">${sing?'Vừa hát vừa đệm':'Luyện từ chậm đến nhanh'}</h2><ol class="steps"><li>Đếm một ô chuẩn bị và hát hoặc ngân câu giai điệu.</li><li>Luyện bass từng ô trước khi thêm hợp âm.</li><li>Bật giai điệu mẫu, sau đó giảm dần âm lượng dẫn.</li><li>Thu lại và so sánh thời điểm chuyển hợp âm.</li></ol>${sing?'<p class="notice">Bài luyện có giai điệu mẫu từ sample Kalimba. Có thể tắt lớp này để tự hát.</p>':''}</div></div>
  <div class="panel panel-pad section-gap"><h2 class="section-title">Các kiểu đệm</h2><div class="style-table">${styles.map((s,i)=>`<button class="style-row ${chordUI.style===i?'selected':''}" data-act="acc-style" data-value="${i}"><strong>${s[0]}</strong><span>${s[1]}</span><span>${s[3]}</span></button>`).join('')}</div></div>`;
}
export function makeAccompaniment(inst:Instrument,sing=false):Score {
  const style=styles[chordUI.style],{bar}=count(style[3]);
  const prog=progressions[chordUI.progression][1];
  const events:EventNote[]=[];
  const chordLabels:{at:number;name:string}[]=[];
  for(const [i,name] of prog.entries()){
    const chord=chords.find(c=>c.name===name)!;
    const {notes,missing}=voiceChord(chord,inst,0,chordUI.shift);
    if(missing.length)throw Error('Hợp âm '+name+' thiếu '+missing.map(n=>names[n]).join(', ')+'. Chọn tông hoặc cấu hình khác.');
    const [bass,third,fifth]=notes;
    const t=i*bar;
    chordLabels.push({at:t,name:names[mod(chord.root+inst.key+chordUI.shift)]+chord.name.replace(/^[A-G]/,'')});
    const add=(n:number[],offset:number,layer:EventNote['layer'],beats=1,velocity=.68)=>events.push({notes:n,offset:t+offset,beats,layer,velocity});
    const layer=chordUI.style===10?'harmony':'accompaniment';
    if(chordUI.style===0)add(notes,0,layer,bar);
    else if(chordUI.style===9)add([bass],0,'bass',bar);
    else {
      add([bass],0,'bass');
      const patterns:Record<number,[number,number[],number?][]>={
        1:[[1,[third]],[2,[fifth]],[3,[third]]],
        2:[[1,[third,fifth]],[3,[third,fifth]]],
        3:[[.5,[third],.5],[1,[fifth],.5],[1.5,[third],.5],[2,[fifth],.5],[2.5,[third],.5],[3,[fifth],.5],[3.5,[third],.5]],
        4:[[1,[fifth]],[2,[inst.notes.includes(third+12)?third+12:third]],[3,[fifth]]],
        5:[[.5,[third],.5],[1,[fifth]],[2,[bass],.5],[2.5,[third],.5],[3,[fifth]]],
        6:[[1,[third,fifth]],[2,[third,fifth]]],
        7:[[.5,[third],.5],[1,[fifth],.5],[1.5,[bass],.5],[2,[third],.5],[2.5,[fifth],.5]],
        8:[[1.5,[third],.5],[2,[fifth]],[3,[third]]],
        10:[[1,[third]],[2,[fifth]],[3,[third]]],
        11:[[2,[third,fifth],1.5]]
      };
      for(const [beat,ns,duration] of patterns[chordUI.style]??[])add(ns,beat,layer,duration,chordUI.style===11?.44:.57);
    }
    if(sing||chordUI.style===10) {
      const high=inst.notes.includes(fifth+12)?fifth+12:fifth;
      add([high],0,'melody',bar/2,.77);add([third],bar/2,'melody',bar/2,.62);
    }
  }
  return {...newScore(style[0]+' · '+prog.join(' – '),events.sort((a,b)=>a.offset!-b.offset!),64,style[3]),id:id(),chordLabels,artist:sing?'Phòng đệm hát':'Bài tập đệm nhạc',grade:'Thực hành',version:sing?'Đệm hát':'Đệm nhạc',key:names[mod(inst.key+chordUI.shift)],source:'Bài tập tạo theo cấu hình đàn',verified:true};
}
export const ear={type:'direction',difficulty:1,attempts:0,right:0,left:[] as number[],rightNotes:[] as number[],answer:'',options:[] as string[],feedback:''};
const earTypes:[string,string][]=[['direction','Cao hơn hay thấp hơn'],['note','Tên nốt tương đối'],['interval','Quãng'],['chord','Hợp âm trưởng hoặc thứ'],['progression','Vòng hợp âm'],['rhythm','Tiết tấu'],['bass','Nhận biết nốt bass'],['key','Xác định nốt chủ'],['melody','Nghe và đánh lại']];
export function nextEar(inst:Instrument){
  const available=[...new Set(inst.notes)].sort((a,b)=>a-b);
  const reference=available.find(n=>n>=60)??available[0];
  const random=<T>(arr:T[])=>arr[Math.floor(Math.random()*arr.length)];
  ear.feedback='';ear.left=[reference];ear.rightNotes=[];
  if(ear.type==='direction'){const n=random(available.filter(n=>n!==reference));ear.rightNotes=[n];ear.options=['Cao hơn','Thấp hơn'];ear.answer=n>reference?'Cao hơn':'Thấp hơn';}
  else if(ear.type==='note'||ear.type==='bass'||ear.type==='key'){
    const candidates=available.filter(n=>n>=reference).slice(0,Math.min(available.length,3+ear.difficulty));
    const n=random(candidates);ear.options=candidates.map(letter);ear.answer=letter(n);
    ear.rightNotes=ear.type==='bass'?[n,n+7,n+12]:ear.type==='key'?[n+7,n+4,n]:[n];
  }else if(ear.type==='interval'){
    const labels:Record<number,string>={1:'Hai thứ',2:'Hai trưởng',3:'Ba thứ',4:'Ba trưởng',5:'Bốn đúng',7:'Năm đúng',9:'Sáu trưởng',12:'Tám đúng'};
    const chosen=(ear.difficulty===1?[2,4,7,12]:[1,2,3,4,5,7,9,12]);
    const n=random(chosen);ear.rightNotes=[reference+n];ear.options=chosen.map(x=>labels[x]);ear.answer=labels[n];
  }else if(ear.type==='chord'){
    const third=random([3,4]);ear.rightNotes=[reference,reference+third,reference+7];ear.options=['Trưởng','Thứ'];ear.answer=third===3?'Thứ':'Trưởng';
  }else if(ear.type==='progression'){
    const n=random([0,1,2]);ear.rightNotes=progressions[n][1].map(s=>reference+chords.find(c=>c.name===s)!.root);ear.options=progressions.slice(0,3).map(p=>p[0]);ear.answer=progressions[n][0];
  }else if(ear.type==='rhythm'){
    const option=random([0,1,2]);ear.options=['♩ ♩ ♩ ♩','♪ ♪ ♩ ♩','♩ — ♩'];ear.answer=ear.options[option];ear.rightNotes=[60,60,60,60];
  }else{ear.rightNotes=Array.from({length:3+ear.difficulty},()=>random(available.filter(n=>n>=reference).slice(0,6)));ear.answer=ear.rightNotes.map(letter).join(' ');ear.options=[];}
}
export function earPage(){
  return heading('Luyện nghe','Luyện cảm âm','Dùng một nốt tham chiếu, ghi nhớ hướng chuyển động rồi nhận diện đoạn mẫu.')+
  `<div class="columns"><div class="panel panel-pad"><h2 class="section-title">Bài nghe tương tác</h2>
  ${field('Dạng bài',select('ear-type',earTypes,ear.type))}
  <p class="guide">Mức ${ear.difficulty} · ${ear.right}/${ear.attempts} câu đúng</p>
  <div class="actions">${button('ear-reference','Nghe tham chiếu','notes')}${button('ear-listen','Nghe câu hỏi','head','btn primary')}</div>
  <div class="pill-list section-gap">${ear.options.length?ear.options.map(s=>button('ear-answer',escape(s),undefined,'pill',s)).join(''):field('Gảy lại rồi nhập chuỗi nốt',input('ear-notes','','text','placeholder="C4 D4 E4"'))+button('ear-check','Đối chiếu','check')}${button('ear-next','Câu tiếp theo','r')}</div>
  <p class="notice" role="status">${escape(ear.feedback||'Nghe câu hỏi và chọn đáp án.')}</p></div>
  <div class="panel panel-pad"><h2 class="section-title">Luyện nghe tương đối</h2><ol class="steps"><li>Nghe nốt tham chiếu và ngân lại.</li><li>Nghe mẫu, nhẩm hướng cao hoặc thấp.</li><li>Tìm nốt trên đàn rồi đối chiếu.</li><li>Lặp ở tốc độ chậm nếu bạn mất dấu nhịp.</li></ol></div></div>`;
}
export function answerEar(value:string){
  ear.attempts++;
  if(normalize(value)===normalize(ear.answer)){
    ear.right++;ear.feedback='Đúng. '+ear.answer+'.';
    if(ear.right>0&&ear.right%4===0)ear.difficulty=Math.min(4,ear.difficulty+1);
  }else ear.feedback='Đáp án là '+ear.answer+'. Nghe lại nốt tham chiếu rồi thử câu tiếp theo.';
}
export async function playEar(reference=false){
  const ctx=await audio.ready();
  audio.stop();
  const notes=reference?ear.left:ear.rightNotes;
  const start=ctx.currentTime+.075;
  if(!reference&&['chord','bass'].includes(ear.type)){for(const [i,n] of notes.entries())void audio.note(n,start,(i===0&&ear.type==='bass')?.95:.57);return;}
  if(!reference&&ear.type==='rhythm'){
    const rhythms:Record<string,number[]>={'♩ ♩ ♩ ♩':[0,1,2,3],'♪ ♪ ♩ ♩':[0,.5,1,2],'♩ — ♩':[0,2]};
    (rhythms[ear.answer]??[]).forEach(t=>void audio.note(60,start+t*.64));return;
  }
  notes.forEach((n,i)=>void audio.note(n,start+i*.56));
}
export function validateChordForInstrument(score:Score,inst:Instrument){
  return fits(score.events,inst.notes);
}
