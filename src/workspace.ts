import {course,originalScores} from './content.ts';
import {bpmOf,factory,fits,id,letter,meters,names,normalize,parseNote,parseTab,toTab,transpositions,validateScore,within,type EventNote,type Instrument,type Layer,type Score} from './music.ts';
import {download,escape,newScore,readMIDI,readXML,safeURL,searchMusic,timeline,writeMidi,writeXML} from './exchange.ts';
import {audio} from './audio.ts';
import {button,checkField,empty,field,heading,icon,input,kalimba,link,select} from './ui.ts';
import {defaults,type Catalog,type Profile} from './store.ts';
import {resultMarkup} from './practice.ts';
import {alternativeKeys} from './arrangement-view.ts';
import {suggestedKeys} from './arrangement.ts';
import {audioLimit, fetchSourceFile, scoreLimit} from './remote-source.ts';
import {recordTabAudio,youtubeVideo} from './tab-audio.ts';
import {makeMp3,renderMono} from './export-mp3.ts';
import {audioRange,ClipPlayer,formatAudioTime,type AudioRange} from './audio-clip.ts';
import {currentSheetPage,keyDirection,keyPlan,kalimbaNumber,markSheetEvent,paintSheet,scoreAttacks,sheetBars,sheetMarkup} from './score-sheet.ts';

let analysisMethod='light';
export function setAnalysisMethod(value:string){analysisMethod=value==='model'?'model':'light';}
const trainerLabels:Record<string,string>={melody:'Giai điệu',harmony:'Hòa âm',bass:'Bass',accompaniment:'Phần đệm'};
export const versions=['Beginner','Easy','Normal','Advanced','Expert','Accompaniment','Singing'];
let undo:Score[]=[],redo:Score[]=[];
let draftPage=0,draftSelection=-1,detailOpen=false;
export let draft=newScore('Bản nhạc mới',parseTab('C4 E4 G4:2'));
type WorkspaceClip={area:'remote'|'audio';title?:string;player?:ClipPlayer;range?:AudioRange;error?:string};
let clip:WorkspaceClip|undefined;
let clipFrame=0;
let worker:Worker|undefined;
let operation=0;
let remoteUrl='';
let remoteRequest:AbortController|undefined;
let analysisStatus='';
let analysisArea:'remote'|'audio'='audio';
let analysisRunning=false;
let video:ReturnType<typeof youtubeVideo>;
let tabPhase:'idle'|'choosing'|'recording'|'finishing'='idle';
let stopTab: (()=>void)|undefined;
let mp3Job:AbortController|undefined;

export function cancelMp3Export(){
  mp3Job?.abort();
  mp3Job=undefined;
}
export function pauseClipPlayback(){
  clip?.player?.pause();
  cancelAnimationFrame(clipFrame);
}
function clearClip(){
  pauseClipPlayback();
  cancelMp3Export();
  clip=undefined;
}
export function stageFileLink(url:string){
  if(clip?.area==='remote')clearClip();
  video=undefined;remoteUrl=url;analysisStatus='';
}

export const setDraft=(s:Score)=>{draft=structuredClone(s);undo=[];redo=[];draftPage=0;draftSelection=-1;};
export const clearDraft=()=>setDraft(newScore('Bản nhạc mới',[]));
export function amend(change:(s:Score)=>void){
  const before=structuredClone(draft);
  try{change(draft);}catch(error){draft=before;throw error;}
  undo.push(before);undo=undo.slice(-50);redo=[];
}
export function switchUndo(reverse=false){
  const arr=reverse?redo:undo, other=reverse?undo:redo;
  const prior=arr.pop();
  if(prior){other.push(structuredClone(draft));draft=prior;}
}
function scoreRows(score:Score,inst:Instrument){
  return score.events.map((e,i)=>`<tr class="${e.uncertain?'uncertain':''}">
  <td>${i+1}${e.uncertain?' · cần kiểm tra':''}</td>
  <td>${input('event-note-'+i,e.notes.length?e.notes.map(letter).join('+'):'0','text','aria-label="Nốt dòng '+(i+1)+'"')}</td>
  <td>${escape(e.notes.length?e.notes.map(n=>kalimbaNumber(n,inst)).join(' + '):'0')}</td>
  <td>${input('event-beats-'+i,e.beats,'number','min="0.0625" max="32" step="0.0625" aria-label="Trường độ dòng '+(i+1)+'"')}</td>
  <td>${input('event-offset-'+i,e.offset??'','number','min="0" max="32000" step="0.0625" placeholder="Nối tiếp" aria-label="Phách bắt đầu dòng '+(i+1)+'"')}</td>
  <td>${select('event-layer-'+i,Object.entries(trainerLabels),e.layer||'melody','aria-label="Lớp dòng '+(i+1)+'"')}</td>
  <td>${button('event-copy','Sao chép',undefined,'btn compact-btn',String(i))}${button('event-delete','Xóa',undefined,'btn compact-btn',String(i))}</td></tr>`).join('');
}
export function composePage(inst:Instrument,onlyConvert=false){
  const missing=fits(draft.events,inst.notes),best=transpositions(draft.events,inst.notes)[0];
  return heading('Phòng soạn',onlyConvert?'Chuyển nhạc thành tab':'Soạn bản nhạc',onlyConvert?'Nhập dữ liệu bạn có quyền sử dụng, nghe kiểm tra rồi lưu thành bài luyện.':'Chỉnh nốt, trường độ và các lớp phối. Nghe thử và luyện trực tiếp từ bản đã soạn.')+`
  <section class="panel panel-pad section-gap">
    <h2 class="section-title">Lấy nốt từ liên kết</h2>
    <p class="guide">Dán link video YouTube để ghi âm tab hoặc dán link tệp MP3, WAV, MIDI hay MusicXML để nhập trực tiếp.</p>
    <form id="remote-source-form" class="search-row">
      ${field('URL YouTube hoặc tệp',input('remote-source-url',remoteUrl,'url','placeholder="https://www.youtube.com/watch?v=…" required maxlength="4096" autocomplete="off"'))}
      <button class="btn primary" type="submit">${icon('audio')} Mở liên kết</button>
      ${button('audio-cancel','Hủy','stop')}
    </form>
    ${video?tabAudioPanel():''}
    ${clip?.area==='remote'?clipPanel(clip):''}
    <p id="remote-analysis-status" class="guide" role="status">${analysisArea==='remote'?escape(analysisStatus):''}</p>
  </section>
  <div class="panel panel-pad section-gap">
  <div class="control-grid narrow">${field('Tên bản nhạc',input('score-title',draft.title,'text','maxlength="180"'))}${field('Ca sĩ / tác giả',input('score-artist',draft.artist,'text','maxlength="180"'))}${field('BPM',input('score-bpm',draft.bpm,'number','min="25" max="300"'))}${field('Nhịp',select('score-meter',meters,draft.meter))}${field('Phiên bản',select('score-version',['',...versions],draft.version||''))}</div>
  <div class="actions">${button('draft-save','Lưu bản nhạc','check','btn primary')}${button('draft-practice','Mở để luyện','play')}${button('draft-preview','Nghe thử','head')}${button('draft-new','Bản mới','plus')}${button('undo','Hoàn tác','l')}${button('redo','Làm lại','r')}</div>
  <div class="actions option-row">${checkField('score-verified','Đã nghe và kiểm tra bản nhạc',draft.verified)}${field('Xuất dữ liệu',select('score-export',[['','Chọn định dạng'],['json','JSON'],['mid','MIDI'],['musicxml','MusicXML'],['txt','Tab văn bản'],['print','Bản in']],''))}</div>
  </div>
  <div class="columns section-gap">
    <div class="panel panel-pad"><h2 class="section-title">Nhập nốt hoặc tệp</h2>
    ${field('Nốt chữ hoặc tab số',`<textarea id="tab-source" rows="4" placeholder="C4 D4 3 5′:0.5 C4+E4 0:2">${escape(draft.events.some(e=>e.offset!==undefined)?'':toTab(draft.events,'letter',inst.key))}</textarea>`)}
    <p class="guide">Dùng 1–7, dấu ′ cho quãng tám cao, C4+E4 cho hợp âm, 0 cho dấu lặng và :2 cho hai phách đen.</p>
    <div class="actions">${button('tab-import','Áp dụng tab','plus')}${field('MIDI, MusicXML, JSON hoặc TXT',input('score-file','','file','accept=".mid,.midi,.musicxml,.xml,.json,.txt"'))}</div>
    </div>
    <div class="panel panel-pad"><h2 class="section-title">Phân tích tệp âm thanh</h2>
    <p class="guide">Dùng bản thu hoặc giai điệu đơn âm rõ. Bản nhiều nhạc cụ có thể cho nốt thiếu hoặc lệch, hãy nghe đối chiếu.</p>
    ${field('MP3, WAV hoặc âm thanh trình duyệt đọc được',input('audio-file','','file','accept="audio/*,.mp3,.wav,.m4a,.ogg,.webm"'))}
    <div class="actions">${button('audio-cancel','Hủy','stop')}${button('record','Thu âm nguồn','mic','btn','convert')}${field('Bộ phân tích',select('analysis-method',[['light','Đơn âm · xử lý nhẹ'],['model','Basic Pitch · nhiều nốt']],analysisMethod))}</div>
    <div id="analysis-status" class="guide" role="status">${analysisArea==='audio'?escape(analysisStatus):''}</div>
    ${clip?.area==='audio'?clipPanel(clip):''}
    </div>
  </div>
  <div class="panel panel-pad section-gap"><div class="section-head"><div><h2>Bản nhạc và số phím Kalimba</h2><p>${draft.events.length} sự kiện · ${inst.notes.length} phím · ${escape(draft.meter)}</p></div>${draft.events.some(e=>e.notes.length&&(!e.layer||e.layer==='melody'))?button('harmony-open','Tạo hợp âm đệm','layers','btn','draft'):''}</div>
  ${missing.length?`<p class="notice warn">Ngoài cấu hình đàn: ${missing.map(letter).join(', ')}. Dịch ${best.shift>=0?'+':''}${best.shift} nửa cung sẽ còn ${best.missing} cao độ không có phím. ${button('fit-arrange','Tạo bản chơi được','notes','btn primary','draft')}</p>`:'<p class="notice">Các cao độ trong bản này đều có phím tương ứng trên cấu hình hiện tại.</p>'}
  <div class="actions">
  ${button('event-add','Thêm nốt','plus')}${button('rest-add','Thêm dấu lặng','plus')}${button('bar-add','Thêm ô nghỉ','plus')}${field('Nửa cung',input('draft-shift',missing.length?best.shift:0,'number','min="-24" max="24"'))}${button('draft-transpose','Chuyển tông','notes')}${button('draft-octave','Đưa nốt thiếu về quãng khả dụng','layers')}
  </div>
  <p class="guide">Đọc từ trái sang phải. <strong>1′</strong> cao hơn <strong>1</strong> một quãng tám, <strong>0</strong> là nghỉ và <strong>×</strong> là đàn đang chọn thiếu phím. Bấm số dưới khuông để xem phím cần gảy.</p>
  <div id="draft-sheet">${sheetMarkup(sheetBars(draft),draftPage,inst,'draft-sheet-note','draft',draft.chordLabels,draft.meter)}</div>
  <div id="draft-key-guide" class="sheet-key-guide" aria-live="polite">${draftKeyGuide(draftSelection,inst)}</div>
  <div class="draft-key-map" id="draft-key-map">${draftMap(draftSelection,inst)}</div>
  <details class="sheet-detail" id="draft-note-detail" ${detailOpen?'open':''}>
    <summary>Chỉnh sửa từng nốt</summary>
    <div class="table-scroll"><table><thead><tr><th>Hàng</th><th>Nốt</th><th>Số Kalimba</th><th>Phách</th><th>Bắt đầu</th><th>Lớp</th><th>Thao tác</th></tr></thead><tbody>${scoreRows(draft,inst)}</tbody></table></div>
  </details>
  </div>`;
}
function draftAttack(index:number){
  return scoreAttacks(draft.events).find(packet=>packet.indexes.includes(index));
}
function draftKeyGuide(index:number,inst:Instrument){
  const attack=draftAttack(index);
  if(!attack)return 'Chọn một nốt trên bản nhạc để xem vị trí phím.';
  const {cue,missing}=keyPlan(attack.notes,inst);
  return `<strong>${escape(cue)}</strong>${attack.notes.length?'<br>'+attack.notes.map(n=>escape(keyDirection(n,inst))).join(' / '):''}${missing.length?alternativeKeys(suggestedKeys(attack.notes,inst),inst,'draft'):''}`;
}
function draftMap(index:number,inst:Instrument){
  const attack=draftAttack(index);
  if(!attack?.notes.length)return '';
  const {playable,missing}=keyPlan(attack.notes,inst);
  const suggested=missing.length?suggestedKeys(attack.notes,inst).map(change=>change.key):[];
  return kalimba(inst,playable,[],'dual',suggested);
}
export function draftSheetPage(page:number){draftPage=currentSheetPage(sheetBars(draft),page);}
export function setDraftDetails(open:boolean){detailOpen=open;}
export function pickDraftSheetNote(index:number,inst:Instrument){
  const event=draftAttack(index);
  if(!event)return [];
  draftSelection=index;
  const guide=document.getElementById('draft-key-guide');
  if(guide)guide.innerHTML=draftKeyGuide(index,inst);
  const map=document.getElementById('draft-key-map');
  if(map)map.innerHTML=draftMap(index,inst);
  const sheet=document.getElementById('draft-sheet');
  if(sheet)markSheetEvent(sheet,index);
  return keyPlan(event.notes,inst).playable;
}
export async function drawDraftSheet(inst:Instrument){
  const target=document.querySelector<HTMLElement>('[data-sheet-id=draft]');
  if(!target)return;
  await paintSheet(target,sheetBars(draft),inst,draft.meter,'draft-sheet-note',100,draft.chordLabels);
  if(target.isConnected)markSheetEvent(target,draftSelection);
}

function tabAudioPanel(){
  return `<div class="section-gap">
    <h3>Ghi âm từ tab YouTube</h3>
    <ol class="steps">
      <li>Mở video và tạm dừng ở đoạn muốn luyện.</li>
      <li>Bấm <strong>Ghi âm tab</strong>, chọn tab YouTube và bật <strong>Chia sẻ âm thanh của tab</strong>.</li>
      <li>Phát đoạn nhạc. Quay lại đây rồi bấm <strong>Dừng ghi</strong>.</li>
    </ol>
    <p class="guide">Dùng Chrome hoặc Edge trên máy tính và ghi nội dung bạn được phép sử dụng. Âm thanh được xử lý trên thiết bị.</p>
    <div class="actions">
      <a class="btn" href="${escape(video!.href)}" target="_blank" rel="noopener noreferrer">${icon('a')} Mở video YouTube</a>
      ${tabPhase==='recording'?button('tab-finish','Dừng ghi','stop','btn primary')
        :tabPhase==='idle'?button('tab-record','Ghi âm tab','mic','btn primary')
        :`<button type="button" class="btn" disabled>${tabPhase==='choosing'?'Đang chọn tab…':'Đang dừng…'}</button>`}
    </div>
  </div>`;
}

function clipPanel(source:WorkspaceClip){
  const {player,range}=source;
  if(!player||!range)return `<p class="notice" role="status">${escape(source.error||'Đang đọc thời lượng âm thanh…')}</p>`;
  const percent=(n:number)=>n/player.duration*100;
  const controls=`${button('clip-play',player.playing?'Tạm dừng':'Phát',player.playing?'pause':'play','btn')}
  <output id="clip-time" class="clip-time">${formatAudioTime(player.position)} / ${formatAudioTime(player.duration)}</output>
  <div class="clip-timeline" style="--played:${percent(player.position)}%;--start:${percent(range.start)}%;--end:${percent(range.end)}%">
    <input id="clip-position" type="range" min="0" max="${player.duration}" step="any" value="${player.position}" aria-label="Vị trí phát âm thanh">
    <span class="clip-selection-line" aria-hidden="true"></span>
  </div>
  ${button('clip-mute',player.muted?'Bật tiếng':'Tắt tiếng',undefined,'btn')}`;
  return `<section class="clip-editor section-gap" aria-label="Chọn đoạn âm thanh">
    <h3>Chọn đoạn âm thanh</h3>
    <div class="clip-controls">${controls}</div>
    <div class="clip-boundaries">
      <div>${field('Từ',input('clip-start',formatAudioTime(range.start,3),'text','inputmode="decimal" maxlength="16"'))}${button('clip-mark','Lấy vị trí hiện tại',undefined,'btn compact-btn','start')}</div>
      <div>${field('Đến',input('clip-end',formatAudioTime(range.end,3),'text','inputmode="decimal" maxlength="16"'))}${button('clip-mark','Lấy vị trí hiện tại',undefined,'btn compact-btn','end')}</div>
      <span class="clip-length" id="clip-length">${formatAudioTime(range.end-range.start,2)}</span>
    </div>
    <div class="actions">
      ${button('clip-listen','Nghe đoạn chọn','play')}
      ${button('clip-reset','Chọn cả bản','repeat')}
      ${button('audio-convert','Lấy nốt đoạn chọn','audio','btn primary')}
      ${mp3Job?'<button type="button" class="btn" disabled>Đang tạo MP3…</button>':button('tab-mp3','Tải MP3 đoạn chọn','down')}
    </div>
    <p class="clip-feedback" id="clip-feedback" role="status"></p>
  </section>`;
}
function syncClipPlayback(){
  cancelAnimationFrame(clipFrame);
  const player=clip?.player;
  const position=document.querySelector<HTMLInputElement>('#clip-position');
  if(!player||!position)return;
  const seconds=player.position;
  position.value=String(seconds);
  position.setAttribute('aria-valuetext',formatAudioTime(seconds)+' trên '+formatAudioTime(player.duration));
  position.parentElement?.style.setProperty('--played',(seconds/player.duration*100)+'%');
  const time=document.getElementById('clip-time');
  if(time)time.textContent=formatAudioTime(seconds)+' / '+formatAudioTime(player.duration);
  const play=document.querySelector<HTMLButtonElement>('[data-act=clip-play]');
  const label=player.playing?'Tạm dừng':'Phát';
  if(play&&play.textContent?.trim()!==label)play.innerHTML=icon(player.playing?'pause':'play')+label;
  const mute=document.querySelector<HTMLButtonElement>('[data-act=clip-mute]');
  if(mute)mute.textContent=player.muted?'Bật tiếng':'Tắt tiếng';
  if(player.playing)clipFrame=requestAnimationFrame(syncClipPlayback);
}
function clipFeedback(message:string){
  const node=document.getElementById('clip-feedback');
  if(node)node.textContent=message;
}
function readClipRange(){
  const player=clip?.player;
  if(!player)throw Error('Chờ âm thanh tải xong để chọn đoạn.');
  const start=document.querySelector<HTMLInputElement>('#clip-start');
  const end=document.querySelector<HTMLInputElement>('#clip-end');
  return audioRange(start?.value||'0',end?.value||String(player.duration),player.duration);
}
export function refreshClipRange(){
  const player=clip?.player;
  if(!clip||!player)return;
  try{
    const range=clip.range=readClipRange();
    const timeline=document.querySelector<HTMLElement>('.clip-timeline');
    timeline?.style.setProperty('--start',(range.start/player.duration*100)+'%');
    timeline?.style.setProperty('--end',(range.end/player.duration*100)+'%');
    const length=document.getElementById('clip-length');
    if(length)length.textContent=formatAudioTime(range.end-range.start,2);
    clipFeedback('');
  }catch(error){clipFeedback(error instanceof Error?error.message:'Mốc thời gian không hợp lệ.');}
}
export function seekClip(seconds:number){
  if(Number.isFinite(seconds))clip?.player?.seek(seconds);
}
export async function controlClip(action:string,mark:string){
  const player=clip?.player;
  if(!player)return;
  if(action==='clip-mute'){player.toggleMute();return;}
  if(action==='clip-mark'||action==='clip-reset'){
    const start=document.querySelector<HTMLInputElement>('#clip-start');
    const end=document.querySelector<HTMLInputElement>('#clip-end');
    if(start&&end){
      if(action==='clip-reset'){start.value='0:00.000';end.value=formatAudioTime(player.duration,3);}
      else (mark==='start'?start:end).value=formatAudioTime(player.position,3);
      refreshClipRange();
    }
    return;
  }
  if(action==='clip-play'&&player.playing){player.pause();return;}
  const range=action==='clip-listen'?readClipRange():{start:player.position<player.duration?player.position:0,end:player.duration};
  await audio.ready(false);
  if(clip?.player===player)player.play(range.start,range.end);
}
export function setAudioSource(file:File|Blob,onRender:()=>void,area:WorkspaceClip['area']='audio',title?:string){
  if(file.size>audioLimit)throw Error('Tệp âm thanh quá lớn. Tối đa 36 MB.');
  if(!file.size)throw Error('Tệp âm thanh đang rỗng.');
  if(file.type&&!file.type.startsWith('audio/')&&!file.type.startsWith('video/ogg')&&!file.type.startsWith('video/webm')&&file.type!=='application/octet-stream')throw Error('Hãy chọn tệp âm thanh hợp lệ.');
  clearClip();
  const source:WorkspaceClip=clip={area,title};
  onRender();
  void decodeAudio(file).then(sample=>{
    if(clip!==source)return;
    source.player=new ClipPlayer(audio.context,sample,syncClipPlayback);
    source.range={start:0,end:sample.duration};
  }).catch(error=>{source.error=error instanceof Error?error.message:'Không đọc được âm thanh.';})
    .finally(()=>{if(clip===source)onRender();});
}
function stopAnalysis(){
  operation++;
  remoteRequest?.abort();
  remoteRequest=undefined;
  tabPhase='idle';stopTab=undefined;
  worker?.terminate();
  worker=undefined;
  analysisRunning=false;
}
function analysisMessage(message:string){
  analysisStatus=message;
  const target=document.getElementById(analysisArea==='remote'?'remote-analysis-status':'analysis-status');
  if(target)target.textContent=message;
}
export function cancelAnalysis(){
  if(!analysisRunning)return;
  stopAnalysis();
  analysisMessage('Đã hủy xử lý.');
}
function startAnalysis(area:typeof analysisArea){
  stopAnalysis();
  const prior=document.getElementById(analysisArea==='remote'?'remote-analysis-status':'analysis-status');
  if(prior)prior.textContent='';
  analysisArea=area;
  analysisRunning=true;
  return operation;
}
function failAnalysis(error:unknown,generation:number){
  if(generation!==operation)return;
  analysisRunning=false;
  analysisMessage(error instanceof Error?error.message:'Không xử lý được tệp.');
}
export async function importSourceLink(url:string,key:number,onComplete:()=>void){
  const selected=youtubeVideo(url);
  remoteUrl=url;
  const generation=startAnalysis('remote');
  if(selected){
    if(video?.id!==selected.id&&clip?.area==='remote')clearClip();
    video=selected;analysisRunning=false;
    analysisMessage('');
    onComplete();
    return;
  }
  if(video){
    video=undefined;
    if(clip?.area==='remote')clearClip();
    onComplete();
  }
  const request=remoteRequest=new AbortController();
  try {
    analysisMessage('Đang tải tệp từ liên kết…');
    const {kind,file}=await fetchSourceFile(url,request.signal);
    if(generation!==operation)return;
    remoteRequest=undefined;
    if(kind==='score'){
      const score=await loadScoreFile(file,key);
      if(generation!==operation)return;
      amend(()=>{draft=score;});
      clearClip();remoteUrl='';
      analysisRunning=false;
      analysisMessage('Đã nhập '+score.events.length+' sự kiện. Chọn Mở để luyện.');
      onComplete();
      return;
    }
    analysisRunning=false;
    analysisMessage('Đã tải âm thanh. Chọn đoạn muốn luyện.');
    setAudioSource(file,onComplete,'remote',file.name.replace(/\.[^.]+$/,''));

  }catch(error){failAnalysis(error,generation);}
}
export async function captureYouTubeTab(onRender:()=>void){
  const selected=video;
  if(!selected||tabPhase!=='idle')return;
  const generation=startAnalysis('remote');
  const request=remoteRequest=new AbortController();
  tabPhase='choosing';
  analysisMessage('Chọn tab video và bật chia sẻ âm thanh.');
  onRender();
  try{
    const blob=await recordTabAudio(request.signal,stop=>{
      tabPhase='recording';stopTab=stop;
      analysisMessage('Đang ghi âm. Phát đoạn muốn luyện rồi quay lại bấm Dừng ghi.');
      onRender();
    });
    if(generation!==operation)return;
    tabPhase='idle';stopTab=undefined;remoteRequest=undefined;
    analysisRunning=false;
    analysisMessage('Đã ghi âm. Chọn đoạn muốn luyện.');
    setAudioSource(blob,onRender,'remote','Đoạn thu YouTube '+selected.id);
  }catch(error){
    if(generation!==operation)return;
    tabPhase='idle';stopTab=undefined;remoteRequest=undefined;
    failAnalysis(error,generation);
    onRender();
  }
}
export function finishYouTubeTab(onRender:()=>void){
  if(!stopTab)return;
  tabPhase='finishing';
  stopTab();stopTab=undefined;
  analysisMessage('Đang hoàn tất bản ghi…');
  onRender();
}
export async function downloadClipMp3(onRender:()=>void){
  const source=clip;
  if(!source?.player||mp3Job)return;
  const range=readClipRange();
  const job=mp3Job=new AbortController();
  onRender();
  try{
    const mp3=await makeMp3(source.player.buffer,job.signal,range);
    job.signal.throwIfAborted();
    download(mp3,(source.title||draft.title||'Kalimba-đoạn-chọn')+'.mp3');
  }catch(error){
    if(!job.signal.aborted)throw error;
  }finally{
    if(mp3Job===job){mp3Job=undefined;onRender();}
  }
}

export async function analyzeAudio(onComplete:()=>void){
  const source=clip;
  if(!source?.player)throw Error('Chờ âm thanh tải xong để chọn đoạn.');
  const range=readClipRange();
  const generation=startAnalysis(source.area);
  try{await runAnalysis(source.area==='audio'&&analysisMethod==='light',generation,onComplete,source.player.buffer,range,source.title);}
  catch(error){failAnalysis(error,generation);}
}
async function decodeAudio(blob:Blob){
  let sample:AudioBuffer;
  try{sample=await audio.context.decodeAudioData(await blob.arrayBuffer());}
  catch{throw Error('Không giải mã được tệp. Hãy thử WAV, MP3 hoặc ghi âm trực tiếp.');}
  if(sample.duration>360)throw Error('Giới hạn mỗi đoạn là 6 phút. Hãy cắt thành các đoạn ngắn hơn.');
  return sample;
}
async function runAnalysis(light:boolean,generation:number,onComplete:()=>void,sample:AudioBuffer,range:AudioRange,remoteTitle?:string){
  const excerpt=formatAudioTime(range.start,2)+' – '+formatAudioTime(range.end,2);
  analysisMessage('Đang chuẩn bị đoạn '+excerpt+'…');
  const res=await renderMono(sample,22050,range);
  if(generation!==operation)return;
  const data=res.getChannelData(0);
  analysisMessage('Bắt đầu phân tích cao độ…');
  worker=light?new Worker(new URL('./pitch-worker.ts',import.meta.url),{type:'module'}):new Worker(new URL('./poly-worker.ts',import.meta.url),{type:'module'});
  const halt=(error:Error)=>{
    if(generation!==operation)return;
    worker?.terminate();worker=undefined;failAnalysis(error,generation);
  };
  worker.onerror=()=>halt(Error('Không chạy được bộ phân tích trên thiết bị này. Thử MIDI, MusicXML hoặc tab.'));
  worker.onmessage=(message:MessageEvent<{progress?:number;stage?:string;error?:string;events?:EventNote[];bpm?:number}>)=>{
    if(generation!==operation)return;
    const m=message.data;
    if(m.stage)analysisMessage(m.stage);
    if(m.progress!==undefined)analysisMessage('Đang tìm cao độ và điểm gảy · '+Math.round(m.progress*100)+'%');
    if(m.error){halt(Error(m.error));return;}
    if(m.events){
      const events=m.events.slice(0,6000);
      worker?.terminate();worker=undefined;analysisRunning=false;
      try{
        amend(s=>{
          if(remoteTitle!==undefined){s=newScore(remoteTitle||'Bản nhạc từ liên kết',[]);draft=s;}
          draftPage=0;draftSelection=-1;
          s.events=events;s.bpm=bpmOf(m.bpm||72);s.verified=false;
          s.source=light?'Phân tích đơn âm tại thiết bị':'Basic Pitch · phân tích tại thiết bị';
        });
        analysisMessage('Đoạn '+excerpt+' · '+events.length+' sự kiện. Nghe đối chiếu hoặc chọn Mở để luyện.');
        onComplete();
      }catch(error){failAnalysis(error,generation);}
    }
  };
  worker.postMessage({samples:data,rate:res.sampleRate,light},[data.buffer]);
}
export async function loadScoreFile(f:File,key:number){
  if(f.size>scoreLimit)throw Error('Tệp bản nhạc vượt quá 6 MB.');
  const name=f.name.replace(/\.[^.]+$/,'');
  const low=f.name.toLowerCase();
  if(low.endsWith('.mid')||low.endsWith('.midi'))return readMIDI(await f.arrayBuffer(),name);
  const text=await f.text();
  if(/\.(xml|musicxml)$/.test(low))return readXML(text,name);
  if(low.endsWith('.json'))return validateScore(JSON.parse(text));
  if(low.endsWith('.txt')){
    const lines=text.trim().split(/\r?\n/);
    if(lines[0]?.startsWith('Phách ')){
      const events=lines.map(line=>{
        const m=/^Phách ([0-9.]+)\t(.+)$/.exec(line);
        if(!m)throw Error('Dòng tab có vị trí phách không hợp lệ.');
        const part=parseTab(m[2],key);
        if(part.length!==1)throw Error('Mỗi dòng cần đúng một sự kiện.');
        return {...part[0],offset:Number(m[1])-1};
      });
      return validateScore(newScore(name,events));
    }
    return validateScore(newScore(name,parseTab(text,key)));
  }
  throw Error('Định dạng được hỗ trợ: MIDI, MusicXML, JSON và TXT.');
}
export function exportScore(s:Score,type:string){
  const name=s.title.replace(/[\\/:*?"<>|]/g,'-');
  if(type==='json')download(JSON.stringify(s,null,2),name+'.json','application/json');
  if(type==='mid')download(writeMidi(s),name+'.mid');
  if(type==='musicxml')download(writeXML(s),name+'.musicxml','application/xml');
  if(type==='txt'){
    const notes=s.events.some(e=>e.offset!==undefined)
      ? timeline(s.events).map(e=>`Phách ${Number((e.start+1).toFixed(3))}\t${toTab([e])}`).join('\n')
      :toTab(s.events);
    download(notes,name+'.txt');
  }
  if(type==='print'){
    const print=document.createElement('section');
    print.className='print-sheet';
    print.innerHTML=`<h1>${escape(s.title)}</h1><p>${escape(s.artist)} · ${s.bpm} BPM · ${escape(s.meter)}</p><p>${escape(toTab(s.events))}</p>`;
    document.body.append(print);window.print();print.remove();
  }
}

export const library={query:'',filter:'all',online:[] as Catalog[],message:'',loading:false};
export function libraryPage(state:Profile,inst:Instrument){
  const q=normalize(library.query);
  const match=(fields:(string|undefined)[])=>!q||fields.some(s=>s&&normalize(s).includes(q));
  const scores=[...state.scores,...originalScores].filter(s=>match([s.title,s.artist,s.genre,s.key])).filter(s=>library.filter==='saved'?state.scores.includes(s):library.filter==='favorite'?state.favorites.includes(s.id):true);
  const catalog=[...new Map([...state.catalog,...library.online].map(x=>[x.id,x])).values()].filter(c=>library.online.includes(c)||match([c.name,c.artist,c.album,c.year,c.genre,c.url])).filter(c=>library.filter==='saved'?state.catalog.some(saved=>saved.id===c.id):library.filter==='favorite'?state.favorites.includes(c.id):library.filter==='all'||library.filter==='meta');
  return heading('Bản nhạc','Thư viện nhạc Việt','Tìm thông tin bài hát, lưu bài yêu thích hoặc nhập bản phối của bạn.',link('convert','Nhập tệp hoặc URL','plus','btn primary'))+`
  <div class="panel panel-pad"><form id="music-search" class="search-row">${field('Tìm bài hát',input('library-query',library.query,'search','maxlength="4096" placeholder="Tên bài, nghệ sĩ, album, năm hoặc URL…"'))}<button class="btn primary" type="submit">${icon('search')}Tìm trực tuyến</button>${button('library-clear','Xóa tìm kiếm','close')}</form>
  <div class="pill-list">${[['all','Tất cả'],['score','Có bản luyện'],['meta','Thông tin bài hát'],['saved','Đã lưu'],['favorite','Yêu thích']].map(([key,t])=>button('library-filter',t,undefined,'pill '+(key===library.filter?'chosen':''),key)).join('')}</div>
  <p class="guide" role="status">${escape(library.loading?'Đang tìm trên danh mục âm nhạc…':library.message||'Tra theo tên có dấu hoặc không dấu. Thông tin bài hát và bản luyện được ghi rõ ở từng mục.')}</p></div>
  ${scores.length&&library.filter!=='meta'?`<div class="section-head section-gap"><div><h2>Bản nhạc luyện tập</h2><p>Bản có nốt và trường độ để mở trong phòng luyện.</p></div></div><div class="song-grid">${scores.map((s,i)=>{
    const missing=fits(s.events,inst.notes).length;
    return `<article class="panel panel-pad song"><span class="tool-icon song-color-${i%3}">${icon('notes')}</span><div><h3>${escape(s.title)}</h3><p>${escape(s.artist)} · ${s.bpm} BPM · ${s.meter}</p><p>${s.verified?'Đã kiểm tra':'Cần kiểm tra'} · ${missing?'Thiếu '+missing+' cao độ trên đàn':'Chơi được trên đàn '+inst.notes.length+' phím'}</p><p>${escape(s.source||'Bản nhạc cá nhân')}</p></div><div class="actions">${link('play/'+encodeURIComponent(s.id),'Luyện','play','btn primary')}${button('favorite',state.favorites.includes(s.id)?'Bỏ yêu thích':'Yêu thích','heart','btn',s.id)}${button('edit-score','Soạn','pen','btn',s.id)}${state.scores.includes(s)?button('score-delete','Xóa','trash','btn',s.id):''}</div></article>`;
  }).join('')}</div>`:''}
  ${catalog.length?`<div class="section-head section-gap"><div><h2>Thông tin bài hát</h2><p>Mục này cần bản nhạc hoặc tệp âm thanh hợp lệ để bắt đầu luyện.</p></div></div><div class="song-grid">${catalog.map(c=>`<article class="panel panel-pad song"><span class="tool-icon">${icon('list')}</span><div><h3>${escape(c.name)}</h3><p>${[c.artist,c.album,c.year,c.genre].filter(Boolean).map(escape).join(' · ')}</p><p>Cần cung cấp bản nhạc</p></div><div class="actions">${safeURL(c.url)?`<a class="btn" href="${escape(safeURL(c.url))}" target="_blank" rel="noopener noreferrer">Mở nguồn ${icon('a')}</a>`:''}${button('catalog-save',state.catalog.some(x=>x.id===c.id)?'Bỏ lưu':'Lưu thông tin','check','btn',c.id)}${button('favorite',state.favorites.includes(c.id)?'Bỏ yêu thích':'Yêu thích','heart','btn',c.id)}${button('catalog-import','Nhập bản nhạc','plus','btn',c.id)}</div></article>`).join('')}</div>`:''}
  ${(library.filter==='meta'?catalog.length:library.filter==='score'?scores.length:scores.length+catalog.length)?'':empty('lib','Chưa có bài trong danh sách','Thử một từ khóa khác hoặc nhập bản nhạc bạn muốn luyện.')}`;
}
export function getCatalog(state:Profile,value:string){return [...state.catalog,...library.online].find(c=>c.id===value);}
export async function onlineSearch(query:string,state:Profile){
  const q=normalize(query);
  const previous=state.cache?.[q];
  if(previous&&Date.now()-previous.date<24*3600000)return previous.rows;
  const rows=await searchMusic(query);
  state.cache={...Object.fromEntries(Object.entries(state.cache??{}).sort((a,b)=>b[1].date-a[1].date).slice(0,19)),[q]:{date:Date.now(),rows}};
  return rows;
}
export function settingsPage(state:Profile,inst:Instrument){
  return heading('Cài đặt','Đàn của bạn','Cấu hình quyết định sơ đồ phím, thế hợp âm và khả năng chơi mỗi bản nhạc.')+`
  <div class="columns"><div class="panel panel-pad">
  <h2 class="section-title">Cấu hình đàn</h2><div class="control-grid narrow">
  ${field('Đàn đang dùng',select('instrument',state.instruments.map(i=>[i.id,i.name]),inst.id))}
  ${field('Đặt tên',input('instrument-name',inst.name,'text','maxlength="70"'))}
  ${field('Tông mặc định',select('instrument-key',names.map((n,i)=>[i,n+' trưởng']),inst.key))}
  ${field('Ký hiệu trên phím',select('settings-read',[['dual','Chữ và số'],['letter','Chữ'],['number','Số'],['none','Ẩn ký hiệu']],state.readMode))}
  </div><p class="guide">Bố cục 21 phím có thể khác theo hãng. Sửa thứ tự từ trái sang phải theo cây đàn của bạn.</p>
  <div class="actions">${button('instrument-add','Lưu thành cấu hình mới','plus')}${button('instrument-reset','Khôi phục bố cục','repeat')}${inst.id==='17'||inst.id==='21'?'':button('instrument-remove','Xóa cấu hình','close')}</div>
  </div><div class="panel panel-pad"><h2 class="section-title">Xem trước</h2>${kalimba(inst,[],[],state.readMode)}
  ${field('Âm lượng',input('settings-volume',state.volume,'range','min="0" max="1" step="0.01"'))}${field('Độ vang',input('settings-reverb',state.reverb,'range','min="0" max="0.6" step="0.01"'))}
  </div></div>
  <div class="panel panel-pad section-gap"><h2 class="section-title">Cao độ và thứ tự phím</h2><div class="keys-grid">${inst.notes.map((n,i)=>`<div class="key-edit">${field('Phím '+(i+1),input('key-'+i,letter(n),'text','maxlength="5"'))}<div>${i>0?button('key-move','←',undefined,'pill',i+':-1'):''}${i<inst.notes.length-1?button('key-move','→',undefined,'pill',i+':1'):''}</div></div>`).join('')}</div></div>
  <div class="panel panel-pad section-gap"><h2 class="section-title">Dữ liệu cá nhân</h2><p class="guide">Xuất tiến độ, bản nhạc, cấu hình và các bản thu đã lưu.</p><div class="actions">${button('backup','Tải bản sao lưu','down','btn primary')}${field('Khôi phục JSON',input('backup-file','','file','accept=".json,application/json"'))}</div></div>`;
}
export function progressPage(state:Profile){
  const total=course.reduce((n,l)=>n+l.lessons.length,0), done=state.done.length;
  const time=state.results.reduce((sum,x)=>sum+x.seconds,0);
  const valid=state.results.filter(x=>x.correct+x.wrong>0);
  const summary=valid.map(r=>Math.round(r.correct/(r.correct+r.wrong)*100));
  const last=state.results.at(-1), lastLevel=course.find(x=>x.lessons.some(l=>!state.done.includes(l.id)));
  const high=Math.max(0,...valid.filter(x=>x.correct>=3&&x.correct/(x.correct+x.wrong)>=.8).map(x=>x.bpm));
  return heading('Hồ sơ học tập','Tiến trình của bạn','Xem các bài đã học và theo dõi kết quả từ những lượt luyện có dữ liệu.',button('backup','Sao lưu','down'))+`
  <div class="metrics"><article class="panel"><span>Bài hoàn thành</span><strong>${done}<small> / ${total}</small></strong><progress max="${total}" value="${done}"></progress></article>
  <article class="panel"><span>Thời gian ở lượt có dữ liệu</span><strong>${Math.round(time/60)}<small> phút</small></strong></article>
  <article class="panel"><span>BPM đạt ≥ 80% đúng nốt</span><strong>${high||'—'}</strong></article>
  <article class="panel"><span>Bản nhạc cá nhân</span><strong>${state.scores.length}</strong></article></div>
  <div class="columns section-gap"><div class="panel panel-pad"><h2 class="section-title">Tỷ lệ đúng nốt theo lượt</h2>
  ${summary.length?`<div class="chart">${summary.slice(-12).map((s,i)=>`<div title="${s}%"><span style="--bar:${s}%"></span><small>${Math.max(1,summary.length-11)+i}</small></div>`).join('')}</div>`:empty('chart','Chưa có điểm số','Bật micro trong phòng luyện để ghi nhận kết quả.')}</div>
  <div class="panel panel-pad"><h2 class="section-title">Bài học tiếp theo</h2><p class="guide">${lastLevel?'Cấp độ '+lastLevel.level+' · '+lastLevel.title:'Bạn đã hoàn thành toàn bộ lộ trình.'}</p>${lastLevel?link('level/'+lastLevel.level,'Tiếp tục','r','btn primary'):link('course','Xem lộ trình','map')}</div></div>
  ${last?resultMarkup(last):''}
  ${state.results.length?`<div class="panel panel-pad section-gap"><h2 class="section-title">Lịch sử luyện tập</h2><div class="table-scroll"><table><thead><tr><th>Bản nhạc</th><th>Ngày</th><th>BPM</th><th>Đúng</th><th>Sai</th><th>Chưa đọc được</th></tr></thead><tbody>${[...state.results].reverse().slice(0,35).map(x=>`<tr><td>${escape(x.title)}</td><td>${new Date(x.date).toLocaleDateString('vi-VN')}</td><td>${x.bpm}</td><td>${x.correct}</td><td>${x.wrong}</td><td>${x.unobserved||0}</td></tr>`).join('')}</tbody></table></div></div>`:''}`;
}
export async function exportBackup(p:Profile){
  const recordings=await Promise.all(p.recordings.map(async r=>{
    const data=await new Promise<string>((resolve,reject)=>{const fr=new FileReader();fr.onload=()=>resolve(String(fr.result));fr.onerror=reject;fr.readAsDataURL(r.blob);});
    return {id:r.id,name:r.name,date:r.date,data};
  }));
  download(JSON.stringify({version:1,...p,recordings}), 'kalimba-sao-luu.json','application/json');
}
export async function restoreBackup(file:File):Promise<Profile>{
  if(file.size>100*1024*1024)throw Error('Bản sao lưu vượt quá 100 MB.');
  const p=JSON.parse(await file.text());
  if(p?.version!==1||!Array.isArray(p.instruments)||!Array.isArray(p.scores)||!Array.isArray(p.done)||!Array.isArray(p.recordings))throw Error('Không nhận ra cấu trúc bản sao lưu Kalimba.');
  const clean=defaults();
  const instruments=p.instruments.filter((i:Instrument)=>i&&typeof i.id==='string'&&typeof i.name==='string'&&Number.isInteger(i.key)&&i.key>=0&&i.key<=11&&Array.isArray(i.notes)&&[17,21].includes(i.notes.length)&&i.notes.every(n=>Number.isInteger(n)&&n>=36&&n<=96));
  const scores=p.scores.map(validateScore);
  const list=(v:unknown)=>Array.isArray(v)?v.filter((s):s is string=>typeof s==='string'):[];
  const results=Array.isArray(p.results)?p.results.filter((r:Profile['results'][number])=>r&&typeof r.title==='string'&&['date','seconds','bpm','correct','wrong','late','early','missed','extra','total'].every(k=>Number.isFinite(r[k as keyof typeof r]))&&Array.isArray(r.errors)):[];
  const validIDs=new Set(course.flatMap(l=>l.lessons.map(lesson=>lesson.id)));
  const recordings=[];
  for(const r of p.recordings.slice(0,50)) {
    if(r&&typeof r.data==='string'&&/^data:(audio\/|video\/webm|application\/octet-stream)/.test(r.data))recordings.push({id:String(r.id),name:String(r.name),date:Number(r.date)||Date.now(),blob:await (await fetch(r.data)).blob()});
  }
  const catalog=(Array.isArray(p.catalog)?p.catalog:[]).filter((r:Catalog)=>r&&typeof r.id==='string'&&typeof r.name==='string'&&typeof r.artist==='string');
  return {...clean,instruments:instruments.length?instruments:clean.instruments,instrumentId:instruments.some((i:Instrument)=>i.id===p.instrumentId)?p.instrumentId:'17',done:[...new Set(list(p.done).filter(l=>validIDs.has(l)))],recent:typeof p.recent==='string'&&validIDs.has(p.recent)?p.recent:undefined,favorites:list(p.favorites),scores,results,recordings,catalog,theme:p.theme==='dark'?'dark':'light',readMode:['dual','letter','number','none'].includes(p.readMode)?p.readMode:'dual',volume:Number.isFinite(p.volume)?within(p.volume,0,1):.72,reverb:within(Number(p.reverb)||0,0,.6),latency:within(Number(p.latency)||0,0,700),threshold:within(Number(p.threshold)||1,.5,3),metBpm:bpmOf(Number(p.metBpm)),metMeter:meters.includes(p.metMeter)?p.metMeter:'4/4'};
}
export function changeInstrument(inst:Instrument,key:number){
  const notes=inst.notes.map(n=>n+key-inst.key);
  if(notes.some(n=>n<36||n>96))throw Error('Tông mới làm cao độ phím vượt phạm vi cấu hình.');
  inst.key=key;inst.notes=notes;
}
export function resetInstrument(inst:Instrument){
  inst.notes=factory(inst.notes.length,inst.key).notes;
}
export function setKey(inst:Instrument,i:number,token:string){
  const midi=parseNote(token);
  if(!Number.isInteger(midi)||midi<36||midi>96)throw Error('Nhập nốt có quãng tám trong khoảng C2–C7, ví dụ C4 hoặc F♯4.');
  inst.notes[i]=midi;
}
export function addDraftNote(rest=false,beats=1){
  amend(s=>s.events.push({notes:rest?[]:[60],beats,...(s.events.some(e=>e.offset!==undefined)?{offset:Math.max(...timeline(s.events).map(e=>e.start+e.beats))}:{})}));
}
export function changeEvent(idValue:string,value:string){
  const m=/^event-(note|beats|offset|layer)-(\d+)$/.exec(idValue);
  if(!m)return;
  const [,type,index]=m;
  amend(s=>{
    const e=s.events[Number(index)];
    if(type==='note'){const next=parseTab(value);if(next.length!==1)throw Error('Mỗi hàng chỉ có một nốt, hợp âm hoặc dấu lặng.');e.notes=next[0].notes;e.uncertain=false;}
    else if(type==='beats'){const d=Number(value);if(d<.0625||d>32||!Number.isFinite(d))throw Error('Trường độ hợp lệ từ 0,0625 đến 32 phách.');e.beats=d;}
    else if(type==='offset'){const d=Number(value);if(value&&(!Number.isFinite(d)||d<0||d>32000))throw Error('Vị trí phách không hợp lệ.');e.offset=value?d:undefined;}
    else e.layer=value as Layer;
  });
}
