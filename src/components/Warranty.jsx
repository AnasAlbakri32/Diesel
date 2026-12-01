import { ShieldCheck } from 'lucide-react';
import { UNITS, parseW, wState, wText, wDmy } from '../lib/warranty.js';

/** حقل الضمان: عدد ووحدة (بلا ضمان عند ترك العدد فارغاً) */
export function WarrantyInput({ value, onChange, small }) {
  const p = parseW(value) || { n: '', u: 'm' };
  const set = (n, u) => onChange(+n > 0 ? `${+n}|${u}` : '');
  const h = small ? '!h-8' : '';
  return (
    <div className="flex gap-1 min-w-0">
      <input className={`ctl ${h} num !px-1.5 w-14 shrink-0 text-center`} type="number" min="0" placeholder="—" value={p.n} onChange={(e) => set(e.target.value, p.u)} />
      <select className={`ctl ${h} !px-1 flex-1 min-w-0`} value={p.u} onChange={(e) => set(p.n || 1, e.target.value)}>
        {Object.entries(UNITS).map(([k, [one]]) => <option key={k} value={k}>{one}</option>)}
      </select>
    </div>
  );
}

/** شارة حالة الضمان: سارٍ حتى تاريخ أو منتهٍ */
export function WarrantyTag({ w, from }) {
  const s = wState(w, from);
  if (!s) return null;
  return (
    <span className={`tag !text-[11px] ${s.active ? 'bg-good/12 text-good' : 'bg-raise border border-line text-muted'}`} title={`ضمان ${wText(w)}`}>
      <ShieldCheck size={12} />{s.active ? `ضمان حتى ${wDmy(s.until)}` : 'انتهى الضمان'}
    </span>
  );
}
