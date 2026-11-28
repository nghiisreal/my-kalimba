import './style.css';
import {audio,mic} from './audio.ts';
import {categories,course,originalScores} from './content.ts';
import {bpmOf,count,factory,fits,hz,id,letter,meters,names,normalize,parseTab,validateScore,within,type EventNote,type Instrument,type Score} from './music.ts';
import {download,escape,newScore,timeline} from './exchange.ts';
import {isFileLink} from './remote-source.ts';
import {adaptArrangement,arrangementScore,type Arrangement,type ArrangementMode} from './arrangement.ts';
import {arrangementDialog} from './arrangement-view.ts';
import {harmonizeScore,harmonyCopy,type Harmonization} from './harmonize.ts';
import {harmonyDialog} from './harmony-view.ts';
import {drawStaff,loadPractice,pausePractice,practice,practiceChange,practicePitches,practiceSheetPage,practiceView,receivePractice,showPosition,startPractice,stopPractice,type Mode} from './practice.ts';
import {defaults,readProfile,writeProfile,type Recording,type Result} from './store.ts';
import {accompanimentPage,answerEar,beatExample,beatInput,beatReport,chordAt,chordPage,chordUI,ear,earPage,makeAccompaniment,met,nextEar,playEar,rhythmPage,showTuning,startMet,tapTempo,tunerPage,voiceChord} from './tools.ts';
import {addDraftNote,amend,analyzeAudio,cancelAnalysis,cancelMp3Export,captureYouTubeTab,changeEvent,changeInstrument,clearDraft,composePage,controlClip,downloadClipMp3,draft,draftSheetPage,drawDraftSheet,exportBackup,exportScore,finishYouTubeTab,getCatalog,importSourceLink,library,libraryPage,loadScoreFile,onlineSearch,pauseClipPlayback,pickDraftSheetNote,progressPage,refreshClipRange,resetInstrument,restoreBackup,seekClip,setAnalysisMethod,setAudioSource,setDraft,setDraftDetails,setKey,settingsPage,stageFileLink,switchUndo} from './workspace.ts';
import {brand,button,courseVisual,empty,field,heading,icon,iconButton,input,kalimba,link,noteSpeech,select,setTines} from './ui.ts';

const root=document.querySelector<HTMLDivElement>('#app')!;
const navGroups=[
  {name:'HỌC TẬP',items:[['home','Trang chủ','h'],['course','Lộ trình học','map'],['theory','Học nhạc lý','book'],['library','Thư viện nhạc Việt','lib'],['progress','Tiến trình học tập','chart']]},
  {name:'PHÒNG LUYỆN TẬP',items:[['rhythm','Nhịp & phách','timer'],['tuner','Chỉnh âm Kalimba','audio'],['chord','Thư viện hợp âm','layers'],['ear','Luyện cảm âm','head'],['compose','Soạn bản nhạc','pen'],['convert','Chuyển nhạc thành tab','list'],['record','Thu âm','mic']]},
  {name:'HỖ TRỢ',items:[['teacher','Giáo viên hướng dẫn','teacher'],['settings','Cài đặt đàn','gear']]}
];
const routes:Record<string,string>=Object.fromEntries([...navGroups.flatMap(g=>g.items),['level','Bài học'],['play','Phòng luyện'],['acoustic','Luyện kỹ thuật'],['reading','Học đọc nốt'],['melody','Học giai điệu'],['accompany','Phòng đệm nhạc'],['sing','Phòng đệm hát'],['expression','Luyện biểu cảm']].map(([r,label])=>[r,label]));
const resources=[['tuner','Chỉnh âm Kalimba','Kiểm tra cao độ qua micro','audio'],['rhythm','Metronome','Giữ nhịp và tập tiết tấu','timer'],['chord','Thư viện hợp âm','Tra nốt và xem thế ngón','layers'],['record','Thu âm','Nghe lại phần luyện của bạn','mic']];
let state=defaults(),page='home',param='',drawer=false,activeScore:Score|undefined,temporaryScore:Score|undefined,temporaryMode:Mode='listen',tunerIndex=8;
let calibrationAt=0,micPending=false,micRequest=0;
let lastRms=0,lastNoise=0;
let recorder:MediaRecorder|undefined,recStart=0,recPurpose='',recParts:Blob[]=[],recURLs:string[]=[];
let toastTimer=0,queryEpoch=0;
let fitReview:{source:Score;model:Arrangement;mode:ArrangementMode}|undefined;
let harmonyReview:{source:Score;model:Harmonization}|undefined;
let reviewEpoch=0;
let pickedLesson:typeof course[number]['lessons'][number]|undefined;
const quiz=new Map<string,{correct:boolean;text:string}>();
const tutor={query:'',response:''};

const inst=()=>state.instruments.find(i=>i.id===state.instrumentId)??state.instruments[0]??factory();
const target=()=>inst().notes[within(tunerIndex,0,inst().notes.length-1)]??60;
const allScores=()=>[...state.scores,...originalScores];
const findScore=(v:string)=>allScores().find(s=>s.id===v);
const value=(idValue:string)=>document.querySelector<HTMLInputElement|HTMLSelectElement|HTMLTextAreaElement>('#'+idValue)?.value||'';
const checked=(idValue:string)=>document.querySelector<HTMLInputElement>('#'+idValue)?.checked??false;
const go=(to:string)=>{if(location.hash==='#'+to)route();else location.hash=to;};
function persist(){void writeProfile(state).catch(()=>notify('Trình duyệt chưa lưu được dữ liệu. Hãy tải bản sao lưu khi có thể.'));}
function notify(message:string){
  const n=document.querySelector('#toast');
  if(n){n.textContent=message;n.classList.add('visible');window.clearTimeout(toastTimer);toastTimer=window.setTimeout(()=>n.classList.remove('visible'),4400);}
}
function updateTheme(){document.documentElement.dataset.theme=state.theme;}
function reportResult(r:Result){state.results=[...state.results,r].slice(-250);persist();}
function openScore(s:Score,mode:Mode='listen'){temporaryScore=s;temporaryMode=mode;go('play/session');}

function home(){
  const featured=[
    ['level/1','acoustic','leaf','CẤP ĐỘ 01','Làm quen với Kalimba','Khám phá cây đàn và tập những nốt đầu tiên.'],
    ['reading','reading','notes','CẤP ĐỘ 03–06','Đọc nốt nhạc','Đọc nốt chữ, tab số và khuông nhạc.'],
    ['rhythm','rhythm','timer','PHÒNG LUYỆN TẬP','Nhịp & phách','Tập đếm và giữ nhịp với metronome.']
  ];
  const current=course.find(l=>l.lessons.some(lesson=>lesson.id===state.recent));
  return `<section class="hero"><div class="hero-inner">
  <div class="hero-kicker">${icon('notes')} HỌC ĐÀN THẬT · THEO NHỊP CỦA BẠN</div>
  <h1>Bắt đầu hành trình<br><em>cùng Kalimba.</em></h1>
  <p>Từ những nốt đầu tiên đến bản nhạc yêu thích. Học, luyện tập và lắng nghe trên chính cây đàn của bạn.</p>
  <div class="hero-actions">${link(current?'level/'+current.level:'course',current?'Tiếp tục học':'Bắt đầu học','r','btn primary')}${link('tuner','Chỉnh âm đàn','audio')}</div>
  </div></section>
  <div class="home-grid"><section><div class="section-head"><div><h2>Khám phá lộ trình</h2><p>23 cấp độ, từ làm quen đến tự biểu diễn.</p></div><a href="#course" class="textlink">Xem lộ trình ${icon('r')}</a></div>
  <div class="course-cards">${featured.map(([href,kind,k,label,title,desc])=>`<a class="course-card" href="#${href}">${courseVisual(kind,k)}<div class="card-copy"><small>${label}</small><h3>${title}</h3><p>${desc}</p></div></a>`).join('')}</div>
  <div class="home-bottom"><span class="tool-icon">${icon('head')}</span><div><h3>Thử một giai điệu</h3><p>Nghe mẫu và xem vị trí từng nốt trên đàn.</p></div><a class="textlink" href="#play/som-trong-vuon">Luyện bài mẫu ${icon('r')}</a></div>
  </section>
  <section><div class="section-head"><div><h2>Công cụ luyện đàn</h2><p>Dùng cùng cây Kalimba của bạn.</p></div></div>
  <div class="panel tool-list">${resources.map(([href,title,desc,k])=>`<a class="tool-row" href="#${href}"><span class="tool-icon">${icon(k)}</span><div><h3>${title}</h3><p>${desc}</p></div><span class="chev">${icon('chev')}</span></a>`).join('')}</div></section></div>`;
}
const subjects=[['theory','Nhạc lý'],['reading','Đọc nốt'],['rhythm','Nhịp & phách'],['acoustic','Kỹ thuật'],['melody','Giai điệu'],['chord','Hợp âm'],['accompany','Đệm nhạc'],['sing','Đệm hát'],['ear','Cảm âm'],['expression','Biểu cảm']];
function coursePage(filter=''){
  const map:Record<string,number[]>={theory:[3,4,5,6,7,10,11,12,13,17],reading:[3,4,5,6],acoustic:[1,2,8,20],melody:[9,15,19,21,23]};
  const levels=filter?course.filter(c=>(map[filter]??[]).includes(c.level)):course;
  return heading('Giáo trình',filter?routes[filter]:'Lộ trình học',filter?'Đọc lý thuyết, nghe mẫu rồi thực hành trực tiếp trên đàn.':'Từ cách cầm đàn đến đệm hát, chuyển soạn và biểu diễn. Vào bất kỳ cấp độ nào bạn muốn luyện.')+
  `<div class="pill-list"><a class="pill ${filter?'':'chosen'}" href="#course">Tất cả</a>${subjects.map(([r,t])=>`<a class="pill ${filter===r?'chosen':''}" href="#${r}">${t}</a>`).join('')}</div>
  <div class="level-list">${levels.map(l=>{
    const done=l.lessons.filter(x=>state.done.includes(x.id)).length;
    return `<a class="panel level-item" href="#level/${l.level}"><span class="level-num">${String(l.level).padStart(2,'0')}</span><div><span class="eyebrow">${categories[l.topic]}</span><h3>${l.title}</h3><p>${l.lessons.map(x=>x.title).join(' · ')}</p></div><span class="level-status">${done}/${l.lessons.length} bài</span>${icon('chev')}</a>`;
  }).join('')}</div>`;
}
function lessonPage(){
  const [lv,part]=param.split('/');
  const level=course.find(x=>x.level===Number(lv));
  if(!level)return heading('Giáo trình','Không tìm thấy bài học','Mở lộ trình để chọn bài khác.',link('course','Lộ trình','map'));
  const lesson=level.lessons.find(l=>l.id===part)||level.lessons[0];pickedLesson=lesson;
  const result=quiz.get(lesson.id),done=state.done.includes(lesson.id);
  const shift=inst().key,notes=lesson.events.flatMap(e=>e.notes.map(n=>n+shift));
  const choices=[...lesson.options.entries()];
  const k=(level.level+Number(lesson.id.at(-1)))%choices.length;
  return heading('Cấp độ '+String(level.level).padStart(2,'0')+' · '+level.title,lesson.title,'Mục tiêu học tập · '+lesson.practice,link('course','Về lộ trình','l'))+
  `<div class="pill-list">${level.lessons.map(l=>link('level/'+level.level+'/'+l.id,escape(l.title)+(state.done.includes(l.id)?' ✓':''),undefined,'pill '+(l===lesson?'chosen':''))).join('')}</div>
  <div class="columns section-gap"><section class="panel panel-pad"><h2 class="section-title">Kiến thức cần nắm</h2><p class="guide">${lesson.theory}</p><h3>Thực hành có hướng dẫn</h3><ol class="steps"><li>Xem vị trí các nốt trên sơ đồ.</li><li>Nghe mẫu và đếm nhịp.</li><li>${lesson.practice}</li><li>Đánh lại trên đàn với micro hoặc tự đối chiếu.</li></ol><div class="actions">${button('lesson-listen','Nghe ví dụ','head')}${button('lesson-play','Mở để luyện','play','btn primary')}</div></section>
  <section class="panel panel-pad"><h2 class="section-title">Sơ đồ minh họa</h2><p class="guide">${escape(inst().name)} · ${[...new Set(notes)].map(letter).join(' · ')}</p>${kalimba(inst(),notes.slice(0,1),notes.slice(1,2),state.readMode)}</section></div>
  <section class="panel panel-pad section-gap"><h2 class="section-title">Luyện độc lập</h2><p class="guide">${level.lessons[1].practice}</p></section>
  <section class="panel panel-pad section-gap"><h2 class="section-title">Kiểm tra nhanh</h2><p class="guide">${lesson.question}</p><div class="pill-list">${[...choices.slice(k),...choices.slice(0,k)].map(([i,v])=>button('quiz',escape(v),undefined,'pill',String(i))).join('')}</div>
  ${result?`<p class="notice ${result.correct?'':'warn'}" role="status">${result.text}</p>`:''}
  <div class="actions">${done?'<span class="pill chosen">✓ Đã hoàn thành</span>':button('lesson-done','Đánh dấu hoàn thành','check','btn primary')}${level.level<23?link('level/'+(level.level+1),'Sang cấp độ tiếp','r'):link('progress','Xem tiến trình','chart')}</div></section>`;
}
function expressionPage(){
  return heading('Kỹ thuật biểu diễn','Luyện biểu cảm','Nghe cùng một giai điệu ở hai cách gảy. Sau đó thu lại để nghe cách bạn tạo câu.')+`
  <section class="panel panel-pad"><h2 class="section-title">Cùng câu nhạc, khác sắc thái</h2><p class="guide">Bản đều giữ cường độ và tốc độ ổn định. Các biến thể giữ nguyên cao độ, xử lý lực gảy và điểm nghỉ cuối câu theo một đường nét định trước.</p>
  <div class="actions">${button('expression-play','Nghe bản đều','play','btn','0')}${['Êm dịu','Lãng mạn','Trầm buồn','Sâu lắng','Hoài niệm','Vui tươi','Ballad','Healing','Cinematic'].map((s,i)=>button('expression-play',s,'play','btn',String(i+1))).join('')}</div>
  <ol class="steps"><li>Chọn một nốt đỉnh câu và thử rõ nét hơn các nốt trước.</li><li>Giảm lực ở cuối câu và nghe phần ngân còn lại.</li><li>Thu riêng một lượt gảy đều và một lượt có sắc thái để đối chiếu.</li></ol>${link('record','Đến phòng thu','mic','btn primary')}</section>`;
}
function pickTeacher(question:string){
  const q=normalize(question),r=state.results.at(-1);
  if(/ket qua|loi cua|minh yeu|tien trinh|bpm cua/.test(q)){
    if(!r)return 'Chưa có lượt luyện được lưu. Hãy bật micro, chọn Chờ đúng nốt hoặc Luyện đúng nhịp, rồi kết thúc một lượt để mình đọc kết quả.';
    const bad=r.errors[0];
    return `Lượt “${r.title}” ở ${r.bpm} BPM: ${r.correct} đúng, ${r.wrong} sai, ${r.early} sớm, ${r.late} trễ, ${r.unobserved||0} vị trí chưa có tín hiệu rõ. ${bad?'Luyện riêng ô '+bad.bar+', đối chiếu '+bad.expected+' và '+bad.actual+'. ':''}${r.wrong+r.early+r.late?'Thử ở '+Math.max(25,Math.round(r.bpm*.82))+' BPM rồi quay lại tốc độ cũ.':'Lặp một lượt ở cùng BPM. Tăng 4 BPM sau khi ổn định.'}`;
  }
  if(/6\/8|dem nhip|nhip|phach|tiet tau/.test(q))return 'Nhịp 4/4 có bốn phách đen, nhấn phách 1 và nhẹ hơn ở 3. Nhịp 6/8 gồm sáu móc đơn chia hai nhóm: MỘT hai ba, BỐN năm sáu. Dùng metronome ở 60 BPM và vỗ vào phách nhấn trước khi gảy.';
  if(/hop am|hoa am|vong/.test(q))return 'Ví dụ trong C trưởng, C là C–E–G, G là G–B–D, Am là A–C–E, F là F–A–C. Hãy luyện C–G–Am–F mỗi hợp âm một ô. Tìm nốt chung và dùng thế đảo để giảm bước nhảy giữa hai hợp âm.';
  if(/dem hat|hat|dem nhac|bass/.test(q))return 'Hát hoặc ngân giai điệu với một nhịp gõ đều. Khi ổn, thay nhịp gõ bằng một nốt bass ở phách đầu mỗi ô. Thêm hợp âm vào các phách còn trống sau khi giữ được lời và nhịp cùng lúc.';
  if(/chinh am|tuner|cao do|tan so/.test(q))return 'Chọn nốt mục tiêu, gảy ngắn một lần và chờ tần số ổn định. Khi thấp hơn chuẩn, dịch phím để thu ngắn phần tự do. Khi cao hơn, làm phần tự do dài hơn. Kiểm tra từng phím sau mỗi lần dịch.';
  if(/doc|tab|khuong|not so/.test(q))return 'Trong C trưởng, các số 1–7 là C, D, E, F, G, A, B. 1′ cao hơn 1 một quãng tám. Ở khuông khóa Sol, G4 nằm trên dòng thứ hai tính từ dưới, C4 nằm trên dòng phụ dưới khuông.';
  if(/gam|quang|cung|cam am/.test(q))return 'Một quãng tám bằng 12 nửa cung, tần số nốt trên gấp hai. Gam C trưởng là C–D–E–F–G–A–B–C, với nửa cung E–F và B–C. Nghe C4 làm mốc trước khi so sánh nốt khác.';
  if(/cam dan|gay|ky thuat|sac thai/.test(q))return 'Tựa thân đàn trên các ngón sau, thả vai, gảy bằng mép móng rồi nhấc ngón để phím ngân. Giảm lực ở nốt đệm, nhấn rõ nốt đỉnh câu và thu âm để nghe độ tương phản.';
  return 'Mình tra cứu giáo trình theo các nhóm nhạc lý, đếm nhịp, đọc tab, hợp âm, đệm hát, chỉnh âm và kết quả lượt luyện. Hãy chọn một câu gợi ý hoặc nêu rõ nhóm bạn muốn hỏi.';
}
function teacherPage(){
  return heading('Hướng dẫn học','Giáo viên Kalimba','Tra cứu kiến thức trong giáo trình và nhận gợi ý từ kết quả luyện của bạn.')+
  `<div class="columns"><section class="panel panel-pad"><h2 class="section-title">Bạn đang muốn luyện gì?</h2>
  <form id="tutor-form" class="search-row">${field('Câu hỏi',input('tutor-query',tutor.query,'text','maxlength="320" placeholder="Ví dụ: Đếm nhịp 6/8 như thế nào?"'))}<button class="btn primary" type="submit">${icon('teacher')} Hỏi</button></form>
  <div class="pill-list">${['Cách đếm nhịp 6/8','Đọc tab số','Chuyển hợp âm','Luyện đệm hát','Xem kết quả của mình'].map(q=>button('tutor-ask',q,undefined,'pill',q)).join('')}</div>
  <p class="notice" role="status">${escape(tutor.response||'Chọn câu hỏi gợi ý hoặc nhập câu hỏi của bạn.')}</p></section>
  <section class="panel panel-pad"><h2 class="section-title">Tài liệu liên quan</h2><p class="guide">Mở bài học chi tiết và nghe ví dụ trên đàn.</p><div class="pill-list">${link('theory','Nhạc lý','book','pill')}${link('rhythm','Nhịp & phách','timer','pill')}${link('chord','Hợp âm','layers','pill')}${link('sing','Đệm hát','mic','pill')}${link('progress','Tiến trình','chart','pill')}</div></section></div>`;
}
function recordPage(){
  return heading('Phòng luyện tập','Thu âm','Thu phần gảy hoặc phần vừa hát vừa đệm, rồi nghe lại ngay trên thiết bị.')+
  `<div class="panel panel-pad"><div class="section-head"><div><h2>Bản thu mới</h2><p>Thu âm cần quyền micro. Bản thu được lưu trong trình duyệt.</p></div></div><div class="actions">${button('record',recorder?.state==='recording'?'Dừng thu':'Bắt đầu thu âm','mic','btn primary','record')}<span id="record-status" role="status">${recorder?.state==='recording'?'Đang thu âm…':''}</span></div></div><div class="section-head section-gap"><div><h2>Bản thu của bạn</h2><p>${state.recordings.length} bản ghi</p></div></div>`+
  (state.recordings.length?`<div class="song-grid">${[...state.recordings].reverse().map(r=>{
    const url=URL.createObjectURL(r.blob);recURLs.push(url);
    return `<article class="panel panel-pad song"><h3>${escape(r.name)}</h3><p>${new Date(r.date).toLocaleString('vi-VN')}</p><audio controls preload="metadata" src="${url}"></audio><div class="actions">${button('record-download','Tải xuống','down','btn',r.id)}${button('record-convert','Tạo tab','audio','btn',r.id)}${button('record-delete','Xóa','close','btn',r.id)}</div></article>`;
  }).join('')}</div>`:empty('mic','Chưa có bản thu','Bắt đầu một bản thu khi đã sẵn sàng.'));
}
function pageContent(){
  switch(page){
    case 'home':return home();
    case 'course':case 'theory':case 'reading':case 'acoustic':case 'melody':return coursePage(page==='course'?'':page);
    case 'level':return lessonPage();
    case 'library':return libraryPage(state,inst());
    case 'play':return activeScore?heading(escape(activeScore.artist),escape(activeScore.title),[inst().name,(activeScore.key?'Tông '+activeScore.key:''),activeScore.bpm+' BPM',activeScore.meter,activeScore.grade,activeScore.version].filter(Boolean).map(escape).join(' · '),link('library','Thư viện','l'))+practiceView():heading('Phòng luyện','Chọn một bài để luyện','Mở bản nhạc từ thư viện hoặc từ phòng soạn.',link('library','Mở thư viện','lib'));
    case 'rhythm':return rhythmPage();
    case 'tuner':return tunerPage(inst(),target(),state.micDevice||'',state.latency,state.threshold);
    case 'chord':return chordPage(inst());
    case 'accompany':case 'sing':return accompanimentPage(page==='sing');
    case 'ear':return earPage();
    case 'expression':return expressionPage();
    case 'compose':case 'convert':return composePage(inst(),page==='convert');
    case 'progress':return progressPage(state);
    case 'settings':return settingsPage(state,inst());
    case 'teacher':return teacherPage();
    case 'record':return recordPage();
    default:return home();
  }
}
function render(){
  recURLs.forEach(x=>URL.revokeObjectURL(x));recURLs=[];
  updateTheme();
  const current=page==='level'?'course':page==='play'?'library':page;
  const nav=navGroups.map(g=>`<div class="nav-group"><span class="nav-label">${g.name}</span>${g.items.map(([r,t,k])=>`<a href="#${r}" class="nav-item ${r===current?'current':''}" ${r===current?'aria-current="page"':''}>${icon(k)}<span>${t}</span></a>`).join('')}</div>`).join('');
  root.innerHTML=`<div class="shell ${drawer?'drawer-open':''}"><button class="drawer-mask" type="button" data-act="drawer" aria-label="Đóng menu"></button><aside class="side"><a href="#home" class="brand" aria-label="Kalimba Academy, trang chủ">${brand}</a><nav aria-label="Menu chính">${nav}</nav><div class="side-bottom"><a class="instrument-side" href="#settings"><span class="tool-icon">${icon('notes')}</span><span><strong>Đàn đang dùng</strong><small>${escape(inst().name)} · ${names[inst().key]}</small></span><span class="part">${icon('chev')}</span></a></div></aside>
  <div class="workspace"><header class="topbar"><div class="crumb"><span class="drawer-toggle">${iconButton('drawer','Mở menu','menu')}</span><a href="#home" aria-label="Trang chủ">${icon('h')}</a>${icon('chev')}<strong>${routes[page]||'Trang chủ'}</strong></div><div class="top-actions">${iconButton('theme',state.theme==='dark'?'Chế độ sáng':'Chế độ tối',state.theme==='dark'?'sun':'moon')}<a href="#progress" class="avatar" aria-label="Tiến trình học tập">${icon('chart')}</a></div></header>
  <main class="layout-content" id="content" tabindex="-1">${pageContent()}<footer class="site-foot"><span>Kalimba Academy · Học viện Kalimba</span><a href="#settings">Cài đặt và dữ liệu cá nhân</a></footer></main></div></div>${fitReview?arrangementDialog(fitReview.source,fitReview.model,fitReview.mode,inst()):harmonyReview?harmonyDialog(harmonyReview.source,harmonyReview.model,inst()):''}<div id="toast" class="toast" role="status"></div>`;
  const dialog=document.querySelector<HTMLDialogElement>('#fit-review,#harmony-review');
  if(dialog){
    if(typeof dialog.showModal==='function')dialog.showModal();
    else dialog.open=true;
    dialog.addEventListener('cancel',event=>{event.preventDefault();closeScoreReview();});
  }
  if(page==='play'&&activeScore){showPosition(practice.current);void drawStaff();}
  if(recorder?.state==='recording'&&page!=='record'){const b=document.querySelector<HTMLButtonElement>('[data-act=record]');if(b)b.innerHTML=icon('stop')+'Dừng thu';}
  if(page==='tuner')void refreshDevices();
  if(page==='compose'||page==='convert')void drawDraftSheet(inst());
  updateMicUI();
}
function renderComposer(){if(page==='compose'||page==='convert')render();}
function route(){
  const hash=location.hash.slice(1)||'home';
  if(hash==='content')return;
  let requested=hash.split('/')[0],args=hash.slice(requested.length+1);
  try{args=decodeURIComponent(args);}catch{args='';}
  if(!routes[requested])requested='home';
  if(page!==requested||args!==param){
    if(fitReview||harmonyReview){fitReview=undefined;harmonyReview=undefined;reviewEpoch++;}
    if(page==='play')stopPractice();
    else audio.stop();
    met.running=false;met.tapMode=false;
    if(recorder?.state==='recording')recorder.stop();
    micRequest++;micPending=false;mic.stop();
    if(page==='compose'||page==='convert'){cancelAnalysis();cancelMp3Export();pauseClipPlayback();}
  }
  page=requested;param=args;drawer=false;
  if(page==='play'){
    activeScore=args==='session'?temporaryScore:findScore(args);
    if(activeScore)loadPractice(activeScore,inst(),state.readMode,reportResult,args==='session'?temporaryMode:'listen');
  }
  if(page==='ear'&&!ear.answer)nextEar(inst());
  if(page==='level'){
    const [lv,ls]=param.split('/'),lvl=course.find(l=>l.level===Number(lv));
    if(lvl){state.recent=lvl.lessons.find(l=>l.id===ls)?.id??lvl.lessons[0].id;persist();}
  }
  render();window.scrollTo({top:0,behavior:'instant'});
  document.title=(page==='home'?'Kalimba Academy — Học viện Kalimba':routes[page]+' — Kalimba Academy');
}
function updateMicUI(){
  const active=!!mic.stream;
  const msg=document.querySelector('#mic-state');
  if(msg){
    const text=active?(Date.now()<calibrationAt?'Đang đo tiếng ồn nền; giữ yên trong giây lát.':'Micro đang bật · tiếng nền '+Math.round(20*Math.log10(Math.max(lastNoise,1e-7)))+' dBFS'):'';
    if(msg.textContent!==text)msg.textContent=text;
  }
  const meter=document.querySelector<HTMLProgressElement>('#mic-level');
  if(meter)meter.value=active?Math.min(1,lastRms*8):0;
  document.querySelectorAll<HTMLButtonElement>('[data-act=mic]').forEach(b=>{
    const label=micPending?'Đang xin quyền':active?'Tắt micro':'Bật micro';
    if(!b.textContent?.includes(label))b.innerHTML=icon('mic')+label;
    b.disabled=micPending;
    b.classList.toggle('live',active);
  });
  const record=document.querySelector('#record-status');
  if(record&&recorder?.state==='recording')record.textContent='Đang thu âm… '+Math.floor((Date.now()-recStart)/1000)+' giây';
}
async function refreshDevices(){
  const field=document.querySelector<HTMLSelectElement>('#mic-device');
  if(!field||!navigator.mediaDevices?.enumerateDevices)return;
  try {
    const devices=await navigator.mediaDevices.enumerateDevices();
    if(!field.isConnected)return;
    field.replaceChildren(new Option('Micro mặc định',''),...devices.filter(d=>d.kind==='audioinput'&&d.deviceId&&d.deviceId!=='default').map((d,i)=>new Option(d.label||'Micro '+(i+1),d.deviceId)));
    field.value=state.micDevice||'';
  }catch{/* browser permission unavailable */}
}
async function connectMic(){
  if(micPending)return;
  const request=++micRequest;micPending=true;updateMicUI();
  try{
    mic.latency=state.latency;mic.threshold=state.threshold;
    mic.onLevel=(rms,noise)=>{lastRms=rms;lastNoise=noise;updateMicUI();};
    mic.onCapture=c=>{
      if(page==='tuner')showTuning(c,target());
      if(page==='play')receivePractice(c);
      if(page==='rhythm'&&c.onset)beatInput(c.time);
    };
    await mic.start(state.micDevice||'');
    if(request===micRequest){calibrationAt=Date.now()+1250;void refreshDevices();}
  }catch(error){
    const name=(error as DOMException).name;
    throw Error(name==='NotAllowedError'?'Trình duyệt chưa cấp quyền micro. Kiểm tra biểu tượng quyền truy cập trên thanh địa chỉ.':name==='NotFoundError'?'Không tìm thấy thiết bị micro.':name==='OverconstrainedError'?'Micro đã chọn không còn khả dụng. Hãy đổi về mặc định.':error instanceof Error?error.message:'Không kết nối được micro.');
  }finally{
    if(request===micRequest){micPending=false;updateMicUI();}
  }
}
async function toggleRecording(purpose:string){
  if(recorder?.state==='recording'){recorder.stop();return;}
  if(!window.MediaRecorder)throw Error('Trình duyệt này chưa hỗ trợ thu âm.');
  if(!mic.stream)await connectMic();
  if(!mic.stream)return;
  recPurpose=purpose;recStart=Date.now();recParts=[];
  const supported=['audio/webm;codecs=opus','audio/mp4','audio/ogg;codecs=opus'].find(t=>MediaRecorder.isTypeSupported(t));
  const r=new MediaRecorder(mic.stream,supported?{mimeType:supported}:undefined);recorder=r;
  const name=purpose==='practice'&&activeScore?activeScore.title:'Bản thu '+new Date().toLocaleString('vi-VN');
  const timer=window.setTimeout(()=>{if(r.state==='recording')r.stop();},360000);
  r.ondataavailable=e=>{if(e.data.size)recParts.push(e.data);};
  r.onerror=()=>notify('Thu âm bị gián đoạn.');
  r.onstop=()=>{
    window.clearTimeout(timer);
    const blob=new Blob(recParts,{type:r.mimeType||recParts[0]?.type||'audio/webm'});
    recParts=[];recorder=undefined;
    if(blob.size){
      const record={id:id(),name,date:Date.now(),blob};state.recordings=[...state.recordings,record].slice(-50);persist();
      if(recPurpose==='convert'){try{setAudioSource(blob,renderComposer);}catch(error){notify(String(error));}}
    }
    if(page==='record'||page==='compose'||page==='convert'||page==='play')render();
    if(page!=='play'&&page!=='tuner'&&page!=='rhythm')mic.stop();
    updateMicUI();notify(blob.size?'Đã lưu bản thu.':'Bản thu không có dữ liệu.');
  };
  if(purpose==='practice'||purpose==='convert'){
    const b=document.querySelector<HTMLButtonElement>('[data-act=record]');if(b)b.innerHTML=icon('stop')+'Dừng thu';
  }
  r.start(600);
  if(page==='record')render();
  updateMicUI();
}
async function note(n:number){
  await audio.ready();
  await audio.note(n);
}
async function playEvents(events:EventNote[],bpm:number,onNote?:(e:EventNote)=>void,active=()=>true){
  await audio.ready();
  if(!active())return;
  const timed=timeline(events);
  audio.schedule(cycle=>{
    if(cycle>0)return;
    return {bpm,beats:Math.max(1,...timed.map(e=>e.start+e.beats)),ticks:timed.slice().sort((a,b)=>a.start-b.start).map(e=>({beat:e.start,signal:false,action:(at:number)=>{
      e.notes.forEach(n=>void audio.note(n,at,e.velocity));
      if(onNote)audio.notify(at,()=>onNote(e));
    }}))};
  },()=>{});
}
function lessonScore(){
  if(!pickedLesson)throw Error('Chọn bài học trước.');
  const events=pickedLesson.events.map(e=>({...e,notes:e.notes.map(n=>n+inst().key)}));
  return {...newScore(pickedLesson.title,events,66,'4/4'),artist:'Giáo trình Kalimba Academy',key:names[inst().key],verified:true};
}
const errorMessage=(error:unknown)=>error instanceof Error?error.message:'Thao tác chưa thực hiện được.';
function scoreSave(){
  const score=validateScore(draft);
  const i=state.scores.findIndex(s=>score.id===s.id);
  if(i>=0)state.scores[i]=score;else state.scores.push(score);
  persist();notify('Đã lưu bản nhạc vào thư viện.');
}
async function deleteSavedScore(scoreId:string){
  const profile=state;
  const position=profile.scores.findIndex(score=>score.id===scoreId);
  if(position<0)return;
  const score=profile.scores[position];
  const details=[score.bpm+' BPM',score.meter,score.source].filter(Boolean).join(' · ');
  if(!confirm('Xóa bản nhạc “'+score.title+'”?\n'+details))return;

  const favorite=profile.favorites.includes(scoreId)
    &&!originalScores.some(sample=>sample.id===scoreId)
    &&!profile.catalog.some(song=>song.id===scoreId);
  profile.scores=profile.scores.filter(row=>row.id!==scoreId);
  if(favorite)profile.favorites=profile.favorites.filter(id=>id!==scoreId);
  if(page==='library')render();
  try{
    await writeProfile(profile);
  }catch{
    if(state===profile){
      if(!profile.scores.some(row=>row.id===scoreId))profile.scores.splice(position,0,score);
      if(favorite&&!profile.favorites.includes(scoreId))profile.favorites.push(scoreId);
      void writeProfile(profile).catch(()=>{});
      if(page==='library')render();
    }
    throw Error('Chưa lưu được thao tác xóa trên thiết bị này. Hãy thử lại.');
  }
  if(state!==profile)return;
  if(temporaryScore?.id===scoreId)temporaryScore=undefined;
  if(activeScore?.id===scoreId&&page!=='play')activeScore=undefined;
  if(page==='library')notify('Đã xóa bản nhạc khỏi thư viện.');
}

function exportRecording(r:Recording){
  const extension=r.blob.type.includes('mp4')?'m4a':r.blob.type.includes('ogg')?'ogg':'webm';
  download(r.blob,'kalimba-'+new Date(r.date).toISOString().slice(0,10)+'.'+extension);
}
function closeScoreReview(){
  reviewEpoch++;fitReview=undefined;harmonyReview=undefined;audio.stop();render();
}
async function act(action:string,arg:string){
  const active=inst();
  switch(action){
    case 'drawer':drawer=!drawer;render();break;
    case 'theme':state.theme=state.theme==='dark'?'light':'dark';persist();render();break;
    case 'lesson-listen':await playEvents(lessonScore().events,66,e=>setTines(e.notes));break;
    case 'lesson-play':openScore(lessonScore());break;
    case 'quiz':if(pickedLesson){
      const correct=arg==='0';quiz.set(pickedLesson.id,{correct,text:(correct?'Đúng. ':'Chưa đúng. ')+pickedLesson.explain});render();
    }break;
    case 'lesson-done':if(pickedLesson&&!state.done.includes(pickedLesson.id)){state.done.push(pickedLesson.id);persist();render();notify('Đã ghi nhận hoàn thành bài học.');}break;
    case 'mic':if(mic.stream){if(recorder?.state==='recording')recorder.stop();mic.stop();updateMicUI();}else await connectMic();break;
    case 'tone-ref':await note(target());break;
    case 'tuner-next':tunerIndex=(tunerIndex+1)%active.notes.length;render();break;
    case 'met-start':if(met.running){audio.stop();met.running=false;}else await startMet();render();break;
    case 'tap-tempo':{
      const n=tapTempo();state.metBpm=met.bpm;persist();
      const bpm=document.querySelector<HTMLInputElement>('#met-bpm');if(bpm)bpm.value=String(met.bpm);
      const summary=document.querySelector('#metro-tempo');if(summary)summary.innerHTML=met.bpm+'<small>BPM · nốt đen/phút</small>';
      const status=document.querySelector('#metro-status');if(status)status.textContent=n<2?'Gõ thêm một lần để đo BPM.':'Tap Tempo · '+met.bpm+' BPM';
      break;
    }
    case 'beat-example':await beatExample();render();break;
    case 'beat-start':if(met.tapMode){audio.stop();met.tapMode=false;render();beatReport();}else{
      await beatExample(true,()=>{render();beatReport();});render();
      const n=document.querySelector('#beat-result');if(n)n.textContent='Đếm chuẩn bị một ô, sau đó luyện bốn ô.';
    }break;
    case 'beat-press':beatInput();break;
    case 'chord-pick':chordUI.index=Number(arg);chordUI.inversion=0;render();break;
    case 'chord-play':case 'chord-arpeggio':{
      const c=chordAt(),{notes,missing}=voiceChord(c,active,chordUI.inversion,chordUI.shift);
      if(missing.length)throw Error('Cấu hình đàn chưa có đủ nốt cho thế hợp âm này.');
      const ctx=await audio.ready();
      notes.forEach((n,i)=>void audio.note(n,ctx.currentTime+.04+(action==='chord-arpeggio'?i*.27:0)));
      break;
    }
    case 'acc-style':chordUI.style=Number(arg);render();break;
    case 'acc-open':case 'sing-open':openScore(makeAccompaniment(active,action==='sing-open'),'listen');break;
    case 'ear-next':nextEar(active);render();break;
    case 'ear-reference':case 'ear-listen':await playEar(action==='ear-reference');break;
    case 'ear-answer':case 'ear-check':answerEar(action==='ear-check'?value('ear-notes').trim().replace(/\s+/g,' '):arg);render();break;
    case 'expression-play':{
      const i=Number(arg),sets=[[],[.28,.34,.4,.49,.56,.42,.34,.26],[.35,.51,.44,.61,.8,.56,.42,.29],[.26,.31,.35,.48,.53,.42,.33,.25],[.35,.39,.46,.58,.83,.45,.34,.22],[.34,.44,.44,.63,.7,.47,.4,.27],[.53,.58,.66,.8,.87,.67,.57,.42],[.39,.45,.5,.63,.76,.53,.42,.33],[.25,.32,.37,.43,.49,.4,.36,.29],[.32,.4,.48,.65,.95,.61,.46,.29]];
      const events=originalScores[0].events.map((e,j)=>({...e,notes:e.notes.map(n=>n+active.key),velocity:i?sets[i][j%sets[i].length]:.55,beats:e.beats*(i&&j===originalScores[0].events.length-1?1.33:1)}));
      await playEvents(events,[72,64,67,56,60,63,92,69,58,65][i]);break;
    }
    case 'harmony-open':case 'fit-arrange':{
      const selected=arg==='active'?activeScore:draft;
      if(!selected)return;
      const source=validateScore(selected);
      if(page==='play')stopPractice();
      else pauseClipPlayback();
      audio.stop();reviewEpoch++;
      if(action==='fit-arrange')fitReview={source,mode:'keep',model:adaptArrangement(source,active,'keep')};
      else harmonyReview={source,model:harmonizeScore(source,active)};
      render();
      break;
    }
    case 'fit-close':case 'harmony-close':closeScoreReview();break;
    case 'fit-listen':if(fitReview){
      const review=fitReview,token=++reviewEpoch;
      audio.stop();
      await playEvents(arg==='source'?review.source.events:review.model.events,review.source.bpm,undefined,()=>reviewEpoch===token&&fitReview===review);
    }break;
    case 'harmony-listen':if(harmonyReview){
      const review=harmonyReview,token=++reviewEpoch;
      audio.stop();
      await playEvents(arg==='melody'?review.model.melody:review.model.events,review.source.bpm,undefined,()=>reviewEpoch===token&&harmonyReview===review);
    }break;
    case 'fit-stop':case 'harmony-stop':reviewEpoch++;audio.stop();break;
    case 'harmony-apply':if(harmonyReview){
      const score=validateScore(harmonyCopy(harmonyReview.source,harmonyReview.model));
      reviewEpoch++;harmonyReview=undefined;audio.stop();
      state.scores.push(score);persist();openScore(score);
    }break;
    case 'fit-apply':if(fitReview){
      const score=validateScore(arrangementScore(fitReview.source,fitReview.model));
      reviewEpoch++;fitReview=undefined;audio.stop();
      state.scores.push(score);persist();
      openScore(score);
    }break;
    case 'practice-edit':if(activeScore){
      const s=activeScore;
      setDraft(originalScores.includes(s)?{...s,id:id(),title:s.title+' · bản của tôi'}:s);
      go('compose');
    }break;
    case 'draft-sheet-note':{
      const pitches=pickDraftSheetNote(Number(arg),inst());
      if(pitches.length){const ctx=await audio.ready();const at=ctx.currentTime+.012;for(const n of pitches)void audio.note(n,at);}
      break;
    }
    case 'sheet-page':{
      const [section,p]=arg.split(':');
      if(section==='draft'){draftSheetPage(Number(p));render();}
      else practiceSheetPage(Number(p));
      break;
    }
    case 'practice-start':await startPractice(!!mic.stream && Date.now()>=calibrationAt);break;
    case 'practice-stop':stopPractice();break;
    case 'practice-pause':pausePractice();break;
    case 'seek':{if(practice.playing)stopPractice();const idx=Number(arg);showPosition(idx);const pitches=practicePitches(idx);if(pitches.length){const ctx=await audio.ready();const at=ctx.currentTime+.012;for(const n of pitches)void audio.note(n,at);}break;}
    case 'fullscreen':if(document.fullscreenElement)await document.exitFullscreen();else{const zone=document.querySelector('#practice-zone');if(!zone?.requestFullscreen)throw Error('Thiết bị chưa hỗ trợ chế độ toàn màn hình cho phòng luyện.');await zone.requestFullscreen();}break;
    case 'record':await toggleRecording(arg);break;
    case 'record-download':{const r=state.recordings.find(x=>x.id===arg);if(r)exportRecording(r);break;}
    case 'record-delete':if(confirm('Xóa bản thu này khỏi thiết bị?')){state.recordings=state.recordings.filter(r=>r.id!==arg);persist();render();}break;
    case 'record-convert':{const r=state.recordings.find(x=>x.id===arg);if(r){setAudioSource(r.blob,renderComposer);clearDraft();amend(s=>s.title=r.name);go('convert');}break;}
    case 'library-clear':queryEpoch++;Object.assign(library,{query:'',filter:'all',online:[],message:'',loading:false});render();break;
    case 'library-filter':library.filter=arg;render();break;
    case 'favorite':state.favorites=state.favorites.includes(arg)?state.favorites.filter(x=>x!==arg):[...state.favorites,arg];persist();render();break;
    case 'catalog-save':{const c=getCatalog(state,arg);if(c){state.catalog=state.catalog.some(x=>x.id===arg)?state.catalog.filter(x=>x.id!==arg):[...state.catalog,c];persist();render();}break;}
    case 'catalog-import':{const c=getCatalog(state,arg);if(c){setDraft({...newScore(c.name,[]),artist:c.artist||'Bản nhạc cá nhân',genre:c.genre,source:c.url});go('compose');}break;}
    case 'score-delete':await deleteSavedScore(arg);break;
    case 'edit-score':{const s=findScore(arg);if(s){setDraft(originalScores.includes(s)?{...s,id:id(),title:s.title+' · bản của tôi'}:s);go('compose');}break;}
    case 'draft-new':clearDraft();render();break;
    case 'draft-save':scoreSave();break;
    case 'draft-practice':openScore(validateScore(draft));break;
    case 'draft-preview':{const s=validateScore(draft);await playEvents(s.events,s.bpm);break;}
    case 'undo':switchUndo();render();break;
    case 'redo':switchUndo(true);render();break;
    case 'tab-import':{const notes=parseTab(value('tab-source'),active.key);if(!notes.length)throw Error('Nhập ít nhất một nốt hoặc dấu lặng.');amend(s=>{s.events=notes;s.verified=false;});render();break;}
    case 'event-add':case 'rest-add':case 'bar-add':addDraftNote(action!=='event-add',action==='bar-add'?count(draft.meter).bar:1);render();break;
    case 'event-delete':amend(s=>s.events.splice(Number(arg),1));render();break;
    case 'event-copy':amend(s=>s.events.splice(Number(arg)+1,0,structuredClone(s.events[Number(arg)])));render();break;
    case 'draft-transpose':{
      const shift=within(Math.round(Number(value('draft-shift'))||0),-24,24);
      const missing=fits(draft.events.map(e=>({...e,notes:e.notes.map(n=>n+shift)})),active.notes);
      if(shift&&confirm('Dịch toàn bộ nốt '+shift+' nửa cung. '+(missing.length?'Thiếu phím cho '+missing.map(letter).join(', ')+'.':'Mọi nốt chuyển đều có phím tương ứng.')+' Áp dụng?')){
        amend(s=>{s.events=s.events.map(e=>({...e,notes:e.notes.map(n=>n+shift)}));s.chordLabels=undefined;if(s.events.some(e=>e.notes.some(n=>n<0||n>127)))throw Error('Bản chuyển vượt giới hạn MIDI.');const key=names.indexOf(s.key||'');s.key=key<0?undefined:names[(key+shift+24)%12];s.verified=false;});render();
      }break;
    }
    case 'draft-octave':{
      const changes=new Map<number,number>();
      for(const n of fits(draft.events,active.notes)){
        const p=active.notes.filter(p=>(p-n)%12===0).sort((a,b)=>Math.abs(a-n)-Math.abs(b-n))[0];
        if(p!==undefined)changes.set(n,p);
      }
      if(!changes.size)throw Error('Không có nốt thiếu nào có thể sửa chỉ bằng đổi quãng tám.');
      if(confirm('Đổi '+[...changes].map(([n,p])=>letter(n)+' → '+letter(p)).join(', ')+'?')){amend(s=>{s.events=s.events.map(e=>({...e,notes:e.notes.map(n=>changes.get(n)??n)}));s.verified=false;});render();}break;
    }
    case 'audio-convert':await analyzeAudio(renderComposer);break;
    case 'audio-cancel':cancelAnalysis();cancelMp3Export();render();break;
    case 'tab-record':await captureYouTubeTab(render);break;
    case 'tab-finish':finishYouTubeTab(render);break;
    case 'tab-mp3':await downloadClipMp3(renderComposer);break;
    case 'clip-play':case 'clip-listen':case 'clip-mute':case 'clip-mark':case 'clip-reset':await controlClip(action,arg);break;
    case 'instrument-add':{const next={...structuredClone(active),id:id(),name:active.name+' · bản sao'};state.instruments.push(next);state.instrumentId=next.id;persist();render();break;}
    case 'instrument-reset':resetInstrument(active);persist();render();break;
    case 'instrument-remove':if(!['17','21'].includes(active.id)&&confirm('Xóa cấu hình này?')){state.instruments=state.instruments.filter(i=>i!==active);state.instrumentId='17';persist();render();}break;
    case 'key-move':{const [i,shift]=arg.split(':').map(Number),j=i+shift;[active.notes[i],active.notes[j]]=[active.notes[j],active.notes[i]];persist();render();break;}
    case 'backup':await exportBackup(state);break;
    case 'tutor-ask':tutor.query=arg;tutor.response=pickTeacher(arg);render();break;
  }
}
root.addEventListener('toggle',event=>{
  const details=event.target as HTMLDetailsElement;
  if(details.id==='draft-note-detail'&&details.isConnected)setDraftDetails(details.open);
},true);
root.addEventListener('keydown',event=>{
  const control=(event.target as Element).closest<HTMLElement>('svg [role=button][data-act]');
  if(control&&['Enter',' '].includes(event.key)){
    event.preventDefault();
    void act(control.dataset.act||'',control.dataset.value||'').catch(e=>notify(errorMessage(e)));
  }
});
root.addEventListener('click',event=>{
  const target=(event.target as Element).closest<HTMLElement>('[data-act],[data-note]');
  if(!target)return;
  if(target.dataset.note){
    const n=Number(target.dataset.note);
    if(page==='tuner'){tunerIndex=Number(target.dataset.index);render();}
    else setTines([n]);
    void note(n).catch(e=>notify(errorMessage(e)));return;
  }
  void act(target.dataset.act||'',target.dataset.value||'').catch(e=>notify(errorMessage(e)));
});
root.addEventListener('submit',event=>{
  const form=event.target as HTMLFormElement;
  if(!['remote-source-form','music-search','tutor-form'].includes(form.id))return;
  event.preventDefault();
  if(form.id==='remote-source-form'){
    void importSourceLink(value('remote-source-url').trim(),inst().key,render);
    return;
  }
  if(form.id==='tutor-form'){
    tutor.query=value('tutor-query').trim();if(tutor.query)tutor.response=pickTeacher(tutor.query);render();return;
  }
  const q=value('library-query').trim(),epoch=++queryEpoch;
  if(isFileLink(q)){
    stageFileLink(q);
    library.loading=false;
    go('convert');
    return;
  }
  library.query=q;library.online=[];library.message='';
  if(!q){library.loading=false;render();return;}
  library.loading=true;render();
  void onlineSearch(q,state).then(rows=>{
    if(epoch!==queryEpoch)return;
    library.online=rows;library.message=rows.length?'Đã tìm thấy '+rows.length+' mục thông tin.':'Chưa tìm được mục nào. Thử đổi tên, nghệ sĩ hoặc nhập bản nhạc có sẵn.';persist();
  }).catch(error=>{if(epoch===queryEpoch)library.message=errorMessage(error);}).finally(()=>{
    if(epoch===queryEpoch){library.loading=false;if(page==='library')render();}
  });
});
root.addEventListener('input',event=>{
  const input=event.target as HTMLInputElement;
  if(input.id==='clip-position')seekClip(Number(input.value));
});
root.addEventListener('change',event=>{
  const el=event.target as HTMLInputElement|HTMLSelectElement;
  void (async ()=>{
    const key=el.id,v=el.value,active=inst();
    if(key.startsWith('p-')||key.startsWith('layer-')){
      if(practiceChange(el))render();return;
    }
    if(key.startsWith('event-')){changeEvent(key,v);render();return;}
    if(key.startsWith('key-')){setKey(active,Number(key.slice(4)),v);persist();render();return;}
    if(key.startsWith('met-')){
      switch(key){
        case 'met-bpm':met.bpm=bpmOf(Number(v));state.metBpm=met.bpm;break;
        case 'met-meter':met.meter=v;state.metMeter=v;break;
        case 'met-division':met.division=Number(v);break;
        case 'met-sound':met.sound=v;break;
        case 'met-ramp':met.ramp=within(Number(v)||0,0,10);break;
        case 'met-voice':met.voice=checked(key);break;
        case 'met-accent':met.accent=checked(key);break;
        case 'met-prep':met.prep=checked(key);break;
        case 'met-pattern':met.pattern=Number(v);break;
      }
      persist();render();return;
    }
    switch(key){
      case 'instrument':state.instrumentId=v;tunerIndex=inst().notes.indexOf(60);nextEar(inst());break;
      case 'instrument-name':if(!v.trim())throw Error('Nhập tên cấu hình.');active.name=v.trim().slice(0,70);break;
      case 'instrument-key':changeInstrument(active,Number(v));break;
      case 'settings-read':state.readMode=v;break;
      case 'settings-volume':state.volume=Number(v);audio.setLevels(state.volume,state.reverb);persist();return;
      case 'settings-reverb':state.reverb=Number(v);audio.setLevels(state.volume,state.reverb);persist();return;
      case 'mic-device':state.micDevice=v;if(mic.stream)await connectMic();break;
      case 'mic-latency':state.latency=within(Number(v)||0,0,700);mic.latency=state.latency;break;
      case 'mic-threshold':state.threshold=within(Number(v)||1,.5,3);mic.threshold=state.threshold;break;
      case 'tuner-target':tunerIndex=Number(v);break;
      case 'chord-inversion':chordUI.inversion=Number(v);break;
      case 'chord-shift':chordUI.shift=within(Math.round(Number(v)||0),-12,12);break;
      case 'acc-progression':chordUI.progression=Number(v);break;
      case 'acc-style':chordUI.style=Number(v);break;
      case 'ear-type':ear.type=v;nextEar(active);break;
      case 'score-title':amend(s=>s.title=v.trim());return;
      case 'score-artist':amend(s=>s.artist=v.trim());return;
      case 'score-bpm':amend(s=>s.bpm=bpmOf(Number(v)));el.value=String(draft.bpm);return;
      case 'score-meter':amend(s=>s.meter=v);render();return;
      case 'score-version':amend(s=>s.version=v||undefined);return;
      case 'score-verified':amend(s=>s.verified=checked(key));return;
      case 'score-export':if(v)exportScore(validateScore(draft),v);el.value='';return;
      case 'score-file':{const f=(el as HTMLInputElement).files?.[0];if(f){cancelAnalysis();setDraft(await loadScoreFile(f,active.key));render();notify('Đã đọc bản nhạc. Kiểm tra trước khi luyện.');}return;}
      case 'clip-start':case 'clip-end':refreshClipRange();return;
      case 'fit-mode':if(fitReview){
        const mode:ArrangementMode=v==='fit'?'fit':'keep';
        reviewEpoch++;audio.stop();
        fitReview={source:fitReview.source,mode,model:adaptArrangement(fitReview.source,active,mode)};
        render();
      }return;
      case 'analysis-method':setAnalysisMethod(v);return;
      case 'audio-file':{const f=(el as HTMLInputElement).files?.[0];if(f){cancelAnalysis();setAudioSource(f,renderComposer);}return;}
      case 'backup-file':{const f=(el as HTMLInputElement).files?.[0];if(f&&confirm('Thay dữ liệu cá nhân hiện có bằng bản sao lưu này?')){const restored=await restoreBackup(f);await writeProfile(restored);state=restored;render();notify('Đã khôi phục dữ liệu.');}return;}
      default:return;
    }
    persist();render();
  })().catch(error=>{render();notify(errorMessage(error));});
});
window.addEventListener('keydown',event=>{
  const tag=(event.target as Element)?.tagName;
  if(event.code==='Space'&&page==='rhythm'&&met.tapMode&&!['BUTTON','INPUT','SELECT','TEXTAREA'].includes(tag)){
    event.preventDefault();beatInput();
  }
});
window.addEventListener('hashchange',route);
window.addEventListener('pagehide',()=>{if(recorder?.state==='recording')recorder.stop();cancelAnalysis();cancelMp3Export();pauseClipPlayback();mic.stop();audio.stop();});
window.addEventListener('pageshow',event=>{if(event.persisted)route();});

render();
void readProfile().then(saved=>{
  state=saved;
  met.bpm=state.metBpm;met.meter=state.metMeter;
  audio.setLevels(state.volume,state.reverb);
  tunerIndex=Math.max(0,inst().notes.indexOf(60));
  route();
});
if(import.meta.env.PROD&&'serviceWorker' in navigator)window.addEventListener('load',()=>void navigator.serviceWorker.register('/sw.js').catch(()=>{}));
