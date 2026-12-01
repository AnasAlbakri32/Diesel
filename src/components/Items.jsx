import { useMemo, useState } from 'react';
import { Trash2, Search } from 'lucide-react';
import { useLoad } from './ui.jsx';
import { call } from '../lib/api.js';
import { money, qty } from '../lib/fmt.js';

/** جدول بنود قطع الغيار مع بحث سريع؛ القطع المناسبة لنوع الآلية تظهر أولاً */
export default function Items({ items, onChange, typeId, priceKey = 'price' }) {
  const [parts] = useLoad(() => call('parts_list', { f: {} }), []);
  const [q, setQ] = useState('');
  const [hi, setHi] = useState(0);

  const found = useMemo(() => {
    if (!parts || !q.trim()) return [];
    const s = q.trim().toLowerCase();
    const fit = (p) => (typeId && JSON.parse(p.type_ids || '[]').includes(+typeId) ? 0 : 1);
    return parts.filter((p) => p.name.toLowerCase().includes(s) || (p.code || '').toLowerCase().includes(s))
      .sort((a, b) => fit(a) - fit(b)).slice(0, 8);
  }, [parts, q, typeId]);

  const add = (p) => {
    const i = items.findIndex((x) => x.part_id === p.id);
    if (i >= 0) onChange(items.map((x, j) => (j === i ? { ...x, qty: +x.qty + 1 } : x)));
    else onChange([...items, { part_id: p.id, code: p.code, name: p.name, qty: 1, price: p[priceKey], stock: p.qty }]);
    setQ(''); setHi(0);
  };
  const upd = (i, k, v) => onChange(items.map((x, j) => (j === i ? { ...x, [k]: v } : x)));
  const key = (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setHi(Math.min(hi + 1, found.length - 1)); }
    if (e.key === 'ArrowUp') { e.preventDefault(); setHi(Math.max(hi - 1, 0)); }
    if (e.key === 'Enter' && found[hi]) { e.preventDefault(); add(found[hi]); }
  };
  const total = items.reduce((s, x) => s + x.qty * x.price, 0);

  return (
    <div className="flex flex-col gap-3">
      <div className="relative">
        <Search size={16} className="absolute top-1/2 -translate-y-1/2 right-3 text-muted" />
        <input className="ctl pr-9" placeholder="ابحث عن قطعة بالاسم أو الرمز ثم اضغط Enter" value={q} onChange={(e) => { setQ(e.target.value); setHi(0); }} onKeyDown={key} />
        {found.length > 0 && (
          <ul className="absolute z-20 top-full mt-1 inset-x-0 box !bg-raise py-1 max-h-72 overflow-auto">
            {found.map((p, i) => {
              const fits = typeId && JSON.parse(p.type_ids || '[]').includes(+typeId);
              return (
                <li key={p.id} onMouseDown={() => add(p)} onMouseEnter={() => setHi(i)}
                  className={`px-4 py-2 flex items-center gap-3 cursor-pointer ${i === hi ? 'bg-soft' : ''}`}>
                  <span className="num text-muted w-24 truncate">{p.code}</span>
                  <span className="flex-1">{p.name}{fits && <span className="tag bg-good/15 text-good mr-2 !text-[11px]">مناسبة</span>}</span>
                  <span className={`num text-[12.5px] ${p.qty <= 0 ? 'text-bad' : 'text-muted'}`}>رصيد {qty(p.qty)}</span>
                  <span className="num font-semibold w-24 text-left">{money(p[priceKey])}</span>
                </li>
              );
            })}
          </ul>
        )}
      </div>
      <div className="box !shadow-none overflow-hidden">
        <table className="grid-t">
          <thead><tr><th className="w-28">الرمز</th><th>القطعة</th><th className="w-28">الكمية</th><th className="w-36">السعر</th><th className="w-32">المبلغ</th><th className="w-10" /></tr></thead>
          <tbody>
            {items.length === 0 && <tr><td colSpan={6} className="text-center text-muted py-6">لم تُضف قطع بعد</td></tr>}
            {items.map((x, i) => (
              <tr key={i}>
                <td className="num text-muted">{x.code}</td>
                <td>{x.name}</td>
                <td><input className="ctl !h-8 num" type="number" min="0" value={x.qty} onChange={(e) => upd(i, 'qty', +e.target.value)} /></td>
                <td><input className="ctl !h-8 num" type="number" min="0" value={x.price} onChange={(e) => upd(i, 'price', +e.target.value)} /></td>
                <td className="num font-semibold">{money(x.qty * x.price)}</td>
                <td><button className="btn btn-ghost btn-sm !px-1.5 text-bad" onClick={() => onChange(items.filter((_, j) => j !== i))}><Trash2 size={15} /></button></td>
              </tr>
            ))}
          </tbody>
          {items.length > 0 && <tfoot><tr><td colSpan={4} className="px-3 py-2 text-muted">مجموع القطع</td><td className="px-3 num font-bold">{money(total)}</td><td /></tr></tfoot>}
        </table>
      </div>
    </div>
  );
}
