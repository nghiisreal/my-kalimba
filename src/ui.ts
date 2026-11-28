import {escape} from './exchange.ts';
import {letter,noteNum,solfege,mod,base17,type Instrument} from './music.ts';
import a from 'lucide/icons/arrow-up-right.svg?raw';
import r from 'lucide/icons/arrow-right.svg?raw';
import l from 'lucide/icons/arrow-left.svg?raw';
import h from 'lucide/icons/house.svg?raw';
import map from 'lucide/icons/map.svg?raw';
import book from 'lucide/icons/book-open.svg?raw';
import lib from 'lucide/icons/library-big.svg?raw';
import chart from 'lucide/icons/chart-no-axes-column-increasing.svg?raw';
import timer from 'lucide/icons/timer.svg?raw';
import audio from 'lucide/icons/audio-lines.svg?raw';
import mic from 'lucide/icons/mic.svg?raw';
import moon from 'lucide/icons/moon.svg?raw';
import sun from 'lucide/icons/sun.svg?raw';
import gear from 'lucide/icons/settings.svg?raw';
import notes from 'lucide/icons/music-2.svg?raw';
import list from 'lucide/icons/list-music.svg?raw';
import play from 'lucide/icons/play.svg?raw';
import pause from 'lucide/icons/pause.svg?raw';
import stop from 'lucide/icons/square.svg?raw';
import menu from 'lucide/icons/menu.svg?raw';
import layers from 'lucide/icons/layers.svg?raw';
import head from 'lucide/icons/headphones.svg?raw';
import heart from 'lucide/icons/heart.svg?raw';
import pen from 'lucide/icons/pencil-line.svg?raw';
import plus from 'lucide/icons/plus.svg?raw';
import close from 'lucide/icons/x.svg?raw';
import trash from 'lucide/icons/trash-2.svg?raw';
import teacher from 'lucide/icons/message-circle.svg?raw';
import expand from 'lucide/icons/maximize.svg?raw';
import upload from 'lucide/icons/upload.svg?raw';
import down from 'lucide/icons/download.svg?raw';
import check from 'lucide/icons/check.svg?raw';
import search from 'lucide/icons/search.svg?raw';
import circle from 'lucide/icons/circle.svg?raw';
import repeat from 'lucide/icons/repeat.svg?raw';
import spark from 'lucide/icons/sparkles.svg?raw';
import leaf from 'lucide/icons/leaf.svg?raw';
import chev from 'lucide/icons/chevron-right.svg?raw';
import info from 'lucide/icons/info.svg?raw';

const icons:Record<string,string>={a,r,l,h,map,book,lib,chart,timer,audio,mic,moon,sun,gear,notes,list,play,pause,stop,menu,layers,head,heart,pen,plus,close,trash,teacher,expand,upload,down,check,search,circle,repeat,spark,leaf,chev,info};
export const icon=(k:string)=>icons[k]||notes;
export const brand='<img src="/icon.svg" alt="" width="40" height="40"><span><strong>Kalimba Academy</strong><small>HỌC VIỆN KALIMBA</small></span>';
export const link=(to:string,label:string,k?:string,style='btn')=>`<a class="${style}" href="#${to}">${k?icon(k):''}${label}</a>`;
export const button=(action:string,label:string,k?:string,style='btn',value?:string)=>`<button type="button" class="${style}" data-act="${action}"${value!==undefined?' data-value="'+escape(value)+'"':''}>${k?icon(k):''}${label}</button>`;
export const iconButton=(action:string,label:string,k:string,value?:string)=>`<button type="button" class="icon-btn" aria-label="${escape(label)}" title="${escape(label)}" data-act="${action}"${value!==undefined?' data-value="'+escape(value)+'"':''}>${icon(k)}</button>`;
export const field=(label:string,html:string)=>`<label class="field"><span>${label}</span>${html}</label>`;
export const input=(id:string,value:unknown,type='text',extra='')=>`<input id="${id}" type="${type}" value="${escape(value)}" ${extra}>`;
export const select=(id:string,entries:(string|number|[string|number,string])[],value:unknown,extra='')=>`<select id="${id}" ${extra}>${entries.map(e=>{const [v,l]=Array.isArray(e)?e:[e,e];return '<option value="'+escape(v)+'"'+(String(v)===String(value)?' selected':'')+'>'+escape(l)+'</option>';}).join('')}</select>`;
export const checkField=(id:string,label:string,checked=false)=>`<label class="toggle"><input id="${id}" type="checkbox" ${checked?'checked':''}>${label}</label>`;
export const heading=(eyebrow:string,title:string,copy:string,aside='')=>`<div class="page-intro"><div><div class="eyebrow">${eyebrow}</div><h1>${title}</h1><p>${copy}</p></div>${aside}</div>`;
export const empty=(k:string,title:string,copy:string)=>`<div class="empty"><span>${icon(k)}</span><h3>${title}</h3><p>${copy}</p></div>`;
export function kalimba(inst:Instrument,active:number[]=[],next:number[]=[], mode='dual',suggested:number[]=[]) {
  const n=inst.notes;
  const low=Math.min(...n),high=Math.max(...n);
  const pins=n.map((m,i)=>{
    const height=89-((m-low)/(high-low||1))*42;
    const side=i<(n.length-1)/2?'Trái':i>(n.length-1)/2?'Phải':'Ngón thuận';
    return `<button type="button" style="--height:${height}%" class="tine ${active.includes(m)?'on':''} ${next.includes(m)?'next':''} ${suggested.includes(m)?'tine-suggested':''}" data-note="${m}" data-index="${i}" title="${letter(m)} · ${side}" aria-label="${letter(m)} · ${side}"><span>${mode!=='none'&&mode!=='number'?letter(m):''}</span><small>${mode!=='none'&&mode!=='letter'?noteNum(m,inst.key):''}</small></button>`;
  });
  return `<div class="kalimba-wrap"><div class="kalimba" role="group" aria-label="Sơ đồ Kalimba ${n.length} phím"><div class="sound-hole"></div><div class="bridge"></div><div class="tines" style="--keys:${n.length}">${pins.join('')}</div><div class="hands"><span>Ngón cái trái</span><span>Ngón cái phải</span></div></div></div>`;
}
export function setTines(active:number[],next:number[]=[],played?:number,wrong=false,suggested:number[]=[]) {
  document.querySelectorAll<HTMLButtonElement>('.tine').forEach(b=>{
    const n=Number(b.dataset.note);
    b.classList.toggle('on',active.includes(n));
    b.classList.toggle('next',next.includes(n));
    b.classList.toggle('hit',n===played&&!wrong);
    b.classList.toggle('wrong',n===played&&wrong);
    b.classList.toggle('tine-suggested',suggested.includes(n));
  });
}
export function noteSpeech(n:number){
  return `${solfege[mod(n)]} · ${letter(n)}`;
}
export const courseVisual=(kind:string,k:string)=>`<div class="course-visual ${kind}"><div class="art-ring ring1"></div><div class="art-ring ring2"></div><div class="art-staff"><i></i><i></i><i></i><i></i><i></i></div><span>${icon(k)}</span><b>♪</b><em>✧</em></div>`;
export const miniDefaults={id:'17',name:'Kalimba 17 phím',key:0,notes:base17};
