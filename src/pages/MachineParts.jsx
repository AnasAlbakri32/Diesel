import { useState } from 'react';
import { Columns3, Printer, FileDown, Boxes } from 'lucide-react';
import { Page, SearchBox, Empty, useLoad } from '../components/ui.jsx';
import { printDoc, Doc, Grid } from '../components/Print.jsx';
import { call } from '../lib/api.js';
import { money, qty } from '../lib/fmt.js';
import { useData } from '../App.jsx';

// الأعمدة الأساسية ثابتة، والإضافية يختارها المستخدم وتُحفظ له
const COLS = [
  ['type_name', 'نوع الآلية', true], ['machine', 'اسم الآلية', true], ['part', 'اسم قطعة الغيار', true], ['price', 'السعر', true],
  ['machine_code', 'رقم الآلية'], ['serial', 'رقم الشاصي'], ['model', 'الموديل'], ['year', 'سنة الصنع'], ['plate', 'رقم اللوحة'], ['customer', 'المالك'],
  ['part_code', 'رمز القطعة'], ['category', 'الصنف'], ['brand', 'المنشأ / الماركة'], ['unit', 'الوحدة'], ['cost', 'سعر الشراء', false, 'profit'],
  ['qty', 'الرصيد في المخزن'], ['location', 'موقع الخزن'],
];
const fmt = (k, v) => (k === 'price' || k === 'cost' ? money(v) : k === 'qty' ? qty(v) : v ?? '');
const saved = () => { try { return JSON.parse(localStorage.getItem('mp-cols')) || []; } catch { return []; } };

export default function MachineParts() {
  const { types, settings, can } = useData();
  const [f, setF] = useState({ q: '', type_id: 0, machine_id: 0 });
  const [rows] = useLoad(() => call('machine_parts', { f }), [f.q, f.type_id, f.machine_id]);
  const [extra, setExtra] = useState(saved);
  const [menu, setMenu] = useState(false);
  const avail = COLS.filter(([, , , perm]) => !perm || can(perm));
  const cols = avail.filter(([k, , base]) => base || extra.includes(k));
  // الأعمدة الإضافية تُعرض بعد الأساسية بترتيب اختيارها
  const ordered = [...cols.filter((c) => c[2]), ...extra.map((k) => cols.find((c) => c[0] === k)).filter(Boolean)];
  const toggle = (k) => {
    const n = extra.includes(k) ? extra.filter((x) => x !== k) : [...extra, k];
    setExtra(n);
    try { localStorage.setItem('mp-cols', JSON.stringify(n)); } catch {}
  };
  const machines = [...new Map((rows ?? []).map((r) => [r.machine_id, r])).values()];

  const print = (pdf) => printDoc(
    <Doc s={settings} title="قطع غيار الآليات وأسعارها" meta={[['عدد الآليات', machines.length], ['عدد السطور', rows.length]]} sign={[]}>
      <Grid cols={[['i', 'ت'], ...ordered.map(([k, l]) => [k, l])]} rows={rows.map((r, i) => ({ i: i + 1, ...Object.fromEntries(ordered.map(([k]) => [k, fmt(k, r[k])])) }))} />
    </Doc>, { pdf: pdf === true, name: 'قطع غيار الآليات' },
  );

  return (
    <Page title="قطع الآليات" sub="كل آلية ومعدة مع قطع الغيار المرتبطة بها أو بنوعها وأسعارها"
      actions={<>
        <button className="btn" data-print disabled={!rows?.length} onClick={() => print()}><Printer size={16} />طباعة</button>
        <button className="btn" disabled={!rows?.length} onClick={() => print(true)}><FileDown size={16} />PDF</button>
      </>}>
      <div className="flex gap-2 items-center">
        <div className="flex-1"><SearchBox value={f.q} onChange={(q) => setF({ ...f, q })} placeholder="اسم الآلية أو رقمها، اسم القطعة أو رمزها، المالك" /></div>
        <select className="ctl !w-44" value={f.type_id} onChange={(e) => setF({ ...f, type_id: +e.target.value, machine_id: 0 })}>
          <option value={0}>كل الأنواع</option>{types.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
        </select>
        <select className="ctl !w-52" value={f.machine_id} onChange={(e) => setF({ ...f, machine_id: +e.target.value })}>
          <option value={0}>كل الآليات</option>{machines.map((m) => <option key={m.machine_id} value={m.machine_id}>{m.machine}{m.machine_code ? ` — ${m.machine_code}` : ''}</option>)}
        </select>
        <div className="relative">
          <button className={`btn ${menu ? '!border-accent text-accent' : ''}`} onClick={() => setMenu(!menu)}><Columns3 size={16} />الأعمدة ({ordered.length})</button>
          {menu && (
            <div className="absolute z-30 top-full left-0 mt-1 box !bg-raise p-2 w-60 pop" onMouseLeave={() => setMenu(false)}>
              <div className="lbl px-1">أعمدة إضافية</div>
              {avail.filter((c) => !c[2]).map(([k, l]) => (
                <label key={k} className="flex items-center gap-2 px-2 h-8 rounded-ctl hover:bg-soft cursor-pointer text-[13px]">
                  <input type="checkbox" className="w-4 h-4 accent-[var(--accent)]" checked={extra.includes(k)} onChange={() => toggle(k)} />{l}
                </label>
              ))}
            </div>
          )}
        </div>
      </div>
      <div className="box flex-1 min-h-0 overflow-auto">
        {rows?.length === 0 ? <Empty icon={Boxes} text="لا توجد قطع مرتبطة بالآليات. اربط القطع بالآليات والمعدات أو بأنواعها من صفحة قطع الغيار" /> : (
          <table className="grid-t">
            <thead className="sticky top-0 z-10"><tr><th className="w-12">ت</th>{ordered.map(([k, l]) => <th key={k}>{l}</th>)}</tr></thead>
            <tbody>{rows?.map((r, i) => {
              // أول سطر لكل آلية يفصل بخط أوضح
              const first = i === 0 || rows[i - 1].machine_id !== r.machine_id;
              return (
                <tr key={`${r.machine_id}-${r.part_id}`} className={first && i ? 'border-t-2 border-line' : ''}>
                  <td className="num text-muted">{i + 1}</td>
                  {ordered.map(([k]) => <td key={k} className={k === 'price' ? 'num font-semibold' : k === 'machine' ? 'font-medium' : ['type_name', 'machine'].includes(k) && !first ? 'text-muted' : ''}>{fmt(k, r[k])}</td>)}
                </tr>
              );
            })}</tbody>
          </table>
        )}
      </div>
    </Page>
  );
}
