import { useMemo, useState } from 'react';
import { Trash2, Search, Plus } from 'lucide-react';
import { useLoad } from './ui.jsx';
import { call } from '../lib/api.js';
import { money, qty } from '../lib/fmt.js';
import { WarrantyInput } from './Warranty.jsx';

/**
 * جدول بنود المواد. القطع المناسبة لنوع الآلية تظهر أولاً.
 * في فواتير التجهيز (free) يمكن كتابة مادة غير موجودة في المخزن مع منشئها ووحدة قياسها.
 */
export default function Items({ items, onChange, typeId, machineId, free }) {
  const fitsP = (p) => (typeId && JSON.parse(p.type_ids || '[]').includes(+typeId)) || (machineId && JSON.parse(p.machine_ids || '[]').includes(+machineId));
  const [parts] = useLoad(() => call('parts_list', { f: {} }), []);
  const [q, setQ] = useState('');
  const [hi, setHi] = useState(0);

  const found = useMemo(() => {
    if (!parts || !q.trim()) return [];
    const s = q.trim().toLowerCase();
    const fit = (p) => (fitsP(p) ? 0 : 1);
    return parts.filter((p) => p.name.toLowerCase().includes(s) || (p.code || '').toLowerCase().includes(s))
      .sort((a, b) => fit(a) - fit(b)).slice(0, 8);
  }, [parts, q, typeId, machineId]);

  const add = (p) => {
    const i = items.findIndex((x) => x.part_id === p.id);
    if (i >= 0) onChange(items.map((x, j) => (j === i ? { ...x, qty: +x.qty + 1 } : x)));
    else onChange([...items, { part_id: p.id, code: p.code, name: p.name, origin: p.brand, unit: p.unit, qty: 1, price: p.price, cost: p.cost, warranty: p.warranty }]);
    setQ(''); setHi(0);
  };
  const addFree = () => { if (q.trim()) { onChange([...items, { name: q.trim(), origin: '', unit: 'قطعة', qty: 1, price: 0, cost: 0 }]); setQ(''); } };
  const upd = (i, k, v) => onChange(items.map((x, j) => (j === i ? { ...x, [k]: v } : x)));
  const key = (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setHi(Math.min(hi + 1, found.length - 1)); }
    if (e.key === 'ArrowUp') { e.preventDefault(); setHi(Math.max(hi - 1, 0)); }
    if (e.key === 'Enter') { e.preventDefault(); found[hi] ? add(found[hi]) : free && addFree(); }
  };
  const total = items.reduce((s, x) => s + x.qty * x.price, 0);
  const cell = 'ctl !h-8';

  return (
    <div className="flex flex-col gap-3">
      <div className="relative">
        <Search size={16} className="absolute top-1/2 -translate-y-1/2 right-3 text-muted" />
        <input className="ctl pr-9" value={q} onChange={(e) => { setQ(e.target.value); setHi(0); }} onKeyDown={key}
          placeholder={free ? 'اكتب اسم المادة؛ اختر من القائمة أو اضغط Enter لإضافتها كمادة جديدة' : 'ابحث عن قطعة بالاسم أو الرمز ثم اضغط Enter'} />
        {(found.length > 0 || (free && q.trim())) && (
          <ul className="absolute z-20 top-full mt-1 inset-x-0 box !bg-raise py-1 max-h-72 overflow-auto">
            {found.map((p, i) => {
              const fits = fitsP(p);
              return (
                <li key={p.id} onMouseDown={() => add(p)} onMouseEnter={() => setHi(i)}
                  className={`px-4 py-2 flex items-center gap-3 cursor-pointer ${i === hi ? 'bg-soft' : ''}`}>
                  <span className="num text-muted w-24 truncate">{p.code}</span>
                  <span className="flex-1">{p.name}{fits && <span className="tag bg-good/15 text-good mr-2 !text-[11px]">مناسبة</span>}</span>
                  <span className="text-muted text-[12.5px]">{p.brand}</span>
                  {!free && <span className={`num text-[12.5px] ${p.qty <= 0 ? 'text-bad' : 'text-muted'}`}>رصيد {qty(p.qty)}</span>}
                  <span className="num font-semibold w-24 text-left">{money(p.price)}</span>
                </li>
              );
            })}
            {free && q.trim() && (
              <li onMouseDown={addFree} className="px-4 py-2 flex items-center gap-2 cursor-pointer text-accent border-t border-line">
                <Plus size={15} />إضافة «{q.trim()}» كمادة جديدة
              </li>
            )}
          </ul>
        )}
      </div>
      <div className="box !shadow-none overflow-hidden">
        <table className={`grid-t ${free ? 'table-fixed [&_td]:!px-1.5 [&_th]:!px-1.5' : ''}`}>
          <thead><tr>
            {!free && <th className="w-32">الرمز</th>}
            <th>{free ? 'اسم المادة' : 'القطعة'}</th>
            {free && <><th className="w-[11%]">المنشأ</th><th className="w-[8%]">الوحدة</th></>}
            <th className={free ? 'w-[7%]' : 'w-24'}>الكمية</th>{free && <th className="can-profit w-[11%]" title="لا يظهر في الفاتورة المطبوعة">سعر الشراء</th>}<th className={free ? 'w-[11%]' : 'w-32'}>{free ? 'سعر البيع' : 'السعر'}</th>{free && <th className="w-[14%]">الضمان</th>}
            <th className={free ? 'w-[12%]' : 'w-36'}>{free ? 'الإجمالي' : 'المبلغ'}</th><th className="w-10" />
          </tr></thead>
          <tbody>
            {items.length === 0 && <tr><td colSpan={9} className="text-center text-muted py-6">لم تُضف مواد بعد</td></tr>}
            {items.map((x, i) => (
              <tr key={i}>
                {!free && <td className="num text-muted">{x.code}</td>}
                <td>{free ? <input className={cell} value={x.name ?? ''} onChange={(e) => upd(i, 'name', e.target.value)} /> : x.name}</td>
                {free && <>
                  <td><input className={cell} value={x.origin ?? ''} onChange={(e) => upd(i, 'origin', e.target.value)} /></td>
                  <td><input className={cell} value={x.unit ?? ''} onChange={(e) => upd(i, 'unit', e.target.value)} /></td>
                </>}
                <td><input className={`${cell} num`} type="number" min="0" value={x.qty} onChange={(e) => upd(i, 'qty', +e.target.value)} /></td>
                {free && <td className="can-profit"><input className={`${cell} num !bg-card`} type="number" min="0" value={x.cost ?? 0} onChange={(e) => upd(i, 'cost', +e.target.value)} /></td>}
                <td><input className={`${cell} num`} type="number" min="0" value={x.price} onChange={(e) => upd(i, 'price', +e.target.value)} /></td>
                {free && <td><WarrantyInput small value={x.warranty} onChange={(v) => upd(i, 'warranty', v)} /></td>}
                <td className="num font-semibold">{money(x.qty * x.price)}</td>
                <td><button className="can-del btn btn-ghost btn-sm !px-1.5 text-bad" onClick={() => onChange(items.filter((_, j) => j !== i))}><Trash2 size={15} /></button></td>
              </tr>
            ))}
          </tbody>
          {items.length > 0 && <tfoot><tr><td colSpan={free ? 5 : 4} className="px-3 py-2 text-muted">المجموع</td>{free && <td className="can-profit" />}{free && <td />}<td className="px-3 num font-bold">{money(total)}</td><td /></tr></tfoot>}
        </table>
      </div>
    </div>
  );
}
