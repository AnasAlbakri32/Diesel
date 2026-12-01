import { useState } from 'react';
import { FileSpreadsheet, Printer, ReceiptText, Wrench, Cog, HardHat, Tags, TrendingUp, Users } from 'lucide-react';
import { Page, Field, Input, Empty, useUI } from '../components/ui.jsx';
import { printDoc, Doc } from '../components/Print.jsx';
import { call, pickSave } from '../lib/api.js';
import { money, qty, dmy, monthStart, today } from '../lib/fmt.js';
import { useData } from '../App.jsx';

const G = { none: 'بدون تجميع', machine: 'حسب الآلية', machine_type: 'حسب نوع الآلية', part: 'حسب القطعة', part_category: 'حسب صنف القطعة', customer: 'حسب الزبون', source: 'حسب المصدر', worker: 'حسب العامل' };
const KINDS = [
  { id: 'sales', label: 'قائمة المبيعات', icon: ReceiptText, groups: ['machine', 'machine_type', 'part', 'part_category', 'customer', 'none'] },
  { id: 'jobs', label: 'قائمة الصيانة', icon: Wrench, groups: ['machine', 'machine_type', 'customer', 'none'] },
  { id: 'maint_parts', label: 'قطع الصيانة', icon: Cog, groups: ['machine', 'machine_type', 'part', 'part_category', 'none'] },
  { id: 'labor', label: 'أجور التصليح', icon: HardHat, groups: ['machine', 'machine_type', 'customer', 'none'] },
  { id: 'profit', label: 'صافي الأرباح', icon: TrendingUp, groups: ['machine', 'customer', 'machine_type', 'source', 'none'] },
  { id: 'wages', label: 'أجور العمال', icon: Users, groups: ['worker', 'none'] },
  { id: 'prices', label: 'أسعار القطع', icon: Tags, groups: ['part_category', 'machine_type', 'none'], noDate: true },
];

const cell = (c, v) => (c.type === 't' ? (c.key === 'date' ? dmy(v) : v) : c.type === 'm' ? money(v) : qty(v));

export default function Reports() {
  const { settings } = useData();
  const { say } = useUI();
  const [f, setF] = useState({ kind: 'sales', group: 'machine', from: monthStart(), to: today() });
  const [r, setR] = useState(null);
  const k = KINDS.find((x) => x.id === f.kind);
  const period = k.noDate ? `حتى ${dmy(today())}` : `للمدة من ${dmy(f.from)} إلى ${dmy(f.to)}`;
  const title = r && `${r.title}${f.group !== 'none' ? ' ' + G[f.group] : ''}`;

  const run = (nf = f) => call('report_run', { f: nf }).then(setR).catch((e) => say(e, true));
  const pick = (patch) => { const nf = { ...f, ...patch }; setF(nf); setR(null); };

  const xlsx = async () => {
    const path = await pickSave(`${title} ${f.to}.xlsx`, 'xlsx');
    if (!path) return;
    call('export_xlsx', { path, data: { ...r, title, subtitle: period, grouped: f.group !== 'none' } })
      .then(() => say('حُفظ ملف Excel')).catch((e) => say(e, true));
  };
  const print = () => printDoc(
    <Doc s={settings} title={title} date={period} sign={['المحاسب', 'المدير']}>
      <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 11 }}>
        <thead><tr>{r.columns.map((c) => <th key={c.key} style={{ background: '#f4f1ec', border: '1px solid #d9d4cc', padding: '5px 6px', textAlign: 'right' }}>{c.label}</th>)}</tr></thead>
        {r.groups.map((g) => (
          <tbody key={g.key}>
            {f.group !== 'none' && <tr><td colSpan={r.columns.length} style={{ padding: '8px 6px 4px', fontWeight: 700, fontSize: 12.5 }}>{g.key}</td></tr>}
            {g.rows.map((row, i) => <tr key={i}>{r.columns.map((c) => <td key={c.key} style={{ border: '1px solid #d9d4cc', padding: '4px 6px' }}>{cell(c, row[c.key])}</td>)}</tr>)}
            {f.group !== 'none' && <Totals cols={r.columns} t={g.totals} label={`مجموع ${g.key}`} print />}
          </tbody>
        ))}
        <tfoot><Totals cols={r.columns} t={r.totals} label="الإجمالي العام" print /></tfoot>
      </table>
    </Doc>,
  );
  const count = r?.groups.reduce((s, g) => s + g.rows.length, 0) ?? 0;

  return (
    <Page title="التقارير والقوائم" sub="قوائم البيع والصيانة وأجور العمل مفهرسة حسب الآلية ونوعها أو القطعة وصنفها، قابلة للتصدير إلى Excel"
      actions={r && count > 0 && <>
        <button className="btn" onClick={print}><Printer size={17} />طباعة</button>
        <button className="btn btn-main" onClick={xlsx}><FileSpreadsheet size={17} />تصدير Excel</button>
      </>}>
      <div className="grid grid-cols-7 gap-2">
        {KINDS.map((x) => (
          <button key={x.id} onClick={() => pick({ kind: x.id, group: x.groups[0] })}
            className={`box !shadow-none px-3 py-3 flex items-center gap-2 text-right text-[13.5px] transition ${f.kind === x.id ? '!border-accent !bg-soft' : 'hover:!border-accent/50'}`}>
            <x.icon size={20} className={f.kind === x.id ? 'text-accent' : 'text-muted'} /><span className="font-semibold">{x.label}</span>
          </button>
        ))}
      </div>
      <div className="flex items-end gap-3">
        <div>
          <span className="lbl">الفهرسة</span>
          <div className="flex flex-wrap gap-1.5">
            {k.groups.map((g) => (
              <button key={g} onClick={() => pick({ group: g })}
                className={`tag h-9 !px-3.5 border transition ${f.group === g ? 'bg-accent text-accent-ink border-transparent' : 'border-line text-muted hover:text-ink'}`}>{G[g]}</button>
            ))}
          </div>
        </div>
        {!k.noDate && <>
          <Field label="من تاريخ" className="w-40 mr-auto"><Input type="date" value={f.from} onChange={(e) => pick({ from: e.target.value })} /></Field>
          <Field label="إلى تاريخ" className="w-40"><Input type="date" value={f.to} onChange={(e) => pick({ to: e.target.value })} /></Field>
        </>}
        <button className={`btn btn-main ${k.noDate ? 'mr-auto' : ''}`} onClick={() => run()}>عرض التقرير</button>
      </div>

      <div className="box flex-1 min-h-0 overflow-auto">
        {!r && <Empty icon={FileSpreadsheet} text="اختر نوع القائمة وطريقة الفهرسة ثم اضغط «عرض التقرير»" />}
        {r && count === 0 && <Empty icon={FileSpreadsheet} text="لا توجد حركات ضمن الفترة المحددة" />}
        {r && count > 0 && (
          <table className="grid-t">
            <thead><tr>{r.columns.map((c) => <th key={c.key}>{c.label}</th>)}</tr></thead>
            {r.groups.map((g) => (
              <tbody key={g.key}>
                {f.group !== 'none' && <tr><td colSpan={r.columns.length} className="!pt-4 font-bold text-accent head">{g.key} <span className="text-muted font-normal text-[12.5px]">· {g.rows.length} سطر</span></td></tr>}
                {g.rows.map((row, i) => <tr key={i}>{r.columns.map((c) => <td key={c.key} className={c.type !== 't' ? 'num' : ''}>{cell(c, row[c.key])}</td>)}</tr>)}
                {f.group !== 'none' && <Totals cols={r.columns} t={g.totals} label={`مجموع ${g.key}`} />}
              </tbody>
            ))}
            <tfoot><Totals cols={r.columns} t={r.totals} label="الإجمالي العام" big /></tfoot>
          </table>
        )}
      </div>
    </Page>
  );
}

function Totals({ cols, t, label, big, print }) {
  const st = print ? { border: '1px solid #d9d4cc', padding: '4px 6px', fontWeight: 700, background: '#faf9f6' } : undefined;
  const cls = print ? '' : `bg-card font-bold num ${big ? 'text-[15px] sticky bottom-0' : ''}`;
  return (
    <tr>
      {cols.map((c, i) => (
        <td key={c.key} style={st} className={cls}>{i === 0 ? label : c.type === 'm' ? money(t[c.key]) : ''}</td>
      ))}
    </tr>
  );
}
