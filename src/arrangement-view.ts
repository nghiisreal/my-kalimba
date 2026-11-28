import {changeDescription,halfSteps,type suggestedKeys,type Arrangement,type ArrangementMode} from './arrangement.ts';
import {escape} from './exchange.ts';
import {letter,type Instrument,type Score} from './music.ts';
import {kalimbaNumber,keyDirection} from './score-sheet.ts';
import {button,field,select} from './ui.ts';

export function alternativeKeys(changes:ReturnType<typeof suggestedKeys>,inst:Instrument,origin:'active'|'draft'){
  if(!changes.length)return '';
  const labels=changes.map(change=>{
    return letter(change.original)+' → '+keyDirection(change.key,inst)+' ('+changeDescription(change,0)+')';
  });
  return `<span class="key-alternatives">Phím gợi ý có viền vàng<br>${labels.map(escape).join('<br>')}<br>${button('fit-arrange','Xem bản chơi được','r','btn',origin)}</span>`;
}

export function arrangementDialog(source:Score,model:Arrangement,mode:ArrangementMode,inst:Instrument){
  const shift=model.shift?'Dịch cả bài '+halfSteps(model.shift)+' nửa cung.':'Giữ tông hiện tại.';
  const details=model.changes.map(change=>`<tr>
  <td>${letter(change.original)}</td>
  <td><strong class="fit-key-number">${escape(kalimbaNumber(change.key,inst))}</strong><br><small>${escape(keyDirection(change.key,inst))}</small></td>
  <td>${escape(changeDescription(change,model.shift))}</td><td>${change.count}</td>
  </tr>`).join('');
  return `<dialog class="fit-dialog" id="fit-review" aria-labelledby="fit-title">
    <div class="fit-dialog-content">
      <div class="section-head"><div><h2 id="fit-title">Tạo bản chơi được</h2><p>${escape(source.title)} · ${escape(inst.name)}</p></div>${button('fit-close','Đóng','close')}</div>
      ${field('Cách chuyển',select('fit-mode',[['keep','Giữ tông, chọn phím gần nhất'],['fit','Ưu tiên tông vừa đàn hơn']],mode))}
      <p class="guide">${shift} Giữ thời điểm gảy và trường độ. Các số dưới đây dùng cấu hình đàn hiện tại.</p>
      <div class="notice ${model.substitutions||model.merged?'warn':''}">
        ${model.substitutions?`<strong>${model.substitutions} lượt nốt dùng phím gần đúng.</strong> Giai điệu hoặc hợp âm có thể nghe khác ở những chỗ này.`:'Giữ tương quan cao độ theo tông đã chọn.'}
        ${model.octaveMoves?' '+model.octaveMoves+' lượt nốt đổi quãng tám.':''}
        ${model.merged?' '+model.merged+' nốt trùng phím trong nhóm gảy cùng lúc.':''}
      </div>
      ${details?`<div class="table-scroll fit-review-table" tabindex="0" aria-label="Các nốt đổi sang phím có sẵn"><table>
        <thead><tr><th>Nốt gốc</th><th>Phím của bản luyện</th><th>Điều chỉnh</th><th>Số lần</th></tr></thead>
        <tbody>${details}</tbody>
      </table></div>`:'<p class="guide">Các nốt đều có phím tương ứng.</p>'}
      <div class="actions">
        ${button('fit-listen','Nghe bản gốc','play','btn','source')}
        ${button('fit-listen','Nghe bản chơi được','head','btn','fit')}
        ${button('fit-stop','Dừng nghe','stop')}
        ${button('fit-apply','Lưu bản riêng và luyện','check','btn primary')}
      </div>
    </div>
  </dialog>`;
}
