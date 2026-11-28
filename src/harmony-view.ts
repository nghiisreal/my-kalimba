import {escape} from './exchange.ts';
import type {Harmonization} from './harmonize.ts';
import {fits,letter,names,type Instrument,type Score} from './music.ts';
import {kalimbaNumber} from './score-sheet.ts';
import {button} from './ui.ts';

export function harmonyDialog(source:Score,model:Harmonization,inst:Instrument){
  const missing=fits(model.melody,inst.notes);
  const key=names[model.key.root]+' '+(model.key.minor?'thứ':'trưởng');
  const rows=model.measures.map(({index,name,notes})=>`<tr>
    <td>${index+1}</td>
    <td><strong>${name}</strong></td>
    <td>${notes.length?`<strong class="fit-key-number">${escape(notes.map(n=>kalimbaNumber(n,inst)).join(' · '))}</strong><br><small>${escape(notes.map(letter).join(' · '))}</small>`:'Nghỉ phần đệm'}</td>
  </tr>`).join('');
  return `<dialog class="fit-dialog" id="harmony-review" aria-labelledby="harmony-title">
    <div class="fit-dialog-content">
      <div class="section-head"><div><h2 id="harmony-title">Hợp âm đệm gợi ý</h2><p>${escape(source.title)} · ${escape(inst.name)}</p></div>${button('harmony-close','Đóng','close')}</div>
      <p class="notice"><strong>Tông gợi ý ${key}</strong> · ${model.measures.length} ô có giai điệu<br>Hợp âm được chọn theo nốt và phách của giai điệu. Mỗi ô có phần đệm rải nhẹ, dùng các phím sẵn có trên đàn.</p>
      ${missing.length?`<p class="guide">Giai điệu còn ${missing.length} cao độ thiếu phím. Dùng <strong>Tạo bản chơi được</strong> nếu muốn luyện cả phần giai điệu trên đàn này.</p>`:''}
      <div class="table-scroll fit-review-table" tabindex="0" aria-label="Hợp âm và phím đệm theo ô nhịp"><table>
        <thead><tr><th>Ô nhịp</th><th>Hợp âm</th><th>Phím đệm theo thứ tự</th></tr></thead><tbody>${rows}</tbody>
      </table></div>
      <div class="actions">
        ${button('harmony-listen','Nghe giai điệu','play','btn','melody')}
        ${button('harmony-listen','Nghe có đệm','head','btn','combined')}
        ${button('harmony-stop','Dừng nghe','stop')}
        ${button('harmony-apply','Lưu bản có đệm và luyện','check','btn primary')}
      </div>
    </div>
  </dialog>`;
}
