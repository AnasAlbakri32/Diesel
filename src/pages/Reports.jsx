import { useEffect, useState } from 'react';
import ExecView, { PRINT_VARS } from './ExecReport.jsx';
import { FileSpreadsheet, Printer, ReceiptText, Wrench, Cog, HardHat, Tags, TrendingUp, Users, ShoppingCart, ListTree, Rows3, Wallet, Scale, FileDown } from 'lucide-react';
import { Page, Field, Input, Empty, Tabs, useUI } from '../components/ui.jsx';
import { printDoc, Doc } from '../components/Print.jsx';
import { call, pickSave } from '../lib/api.js';
import { money, qty, dmy, today } from '../lib/fmt.js';
import { useData } from '../App.jsx';

const G = { month: 'حسب الشهر', machine: 'حسب الآلية', machine_type: 'حسب نوع الآلية', customer: 'حسب الزبون', part: 'حسب المادة', part_category: 'حسب صنف المادة',
  source: 'حسب المصدر', worker: 'حسب العامل', workshop: 'حسب الورشة', category: 'حسب الصنف', none: 'بدون تجميع' };
const MONEY_GROUPS = ['month', 'customer', 'machine', 'machine_type', 'part', 'part_category', 'workshop', 'none'];
const KINDS = [
  { id: 'sales', label: 'المبيعات', icon: ReceiptText, groups: MONEY_GROUPS, note: 'كل مادة بيعت مع سعر بيعها وشرائها وربحها' },
  { id: 'purchases', label: 'المشتريات', icon: ShoppingCart, groups: ['month', 'part', 'part_category', 'source', 'customer', 'machine', 'workshop', 'none'], note: 'كلفة شراء المواد المصروفة في البيع والصيانة', profit: 1 },
  { id: 'profit', label: 'الأرباح', icon: TrendingUp, groups: ['month', 'source', 'customer', 'machine', 'machine_type', 'part_category', 'workshop', 'none'], note: 'الإيراد والشراء وصافي الربح لكل سطر بيع وصيانة', profit: 1 },
  { id: 'expenses', label: 'المصاريف', icon: Wallet, groups: ['category', 'month', 'workshop', 'none'], note: 'مصاريف الورشة وأجور العمال' },
  { id: 'net', label: 'الصافي', icon: Scale, groups: ['month', 'source', 'workshop', 'none'], note: 'الإيراد ناقص الشراء والمصاريف والأجور', profit: 1 },
  { id: 'jobs', label: 'قائمة الصيانة', icon: Wrench, groups: ['machine', 'machine_type', 'customer', 'month', 'workshop', 'none'] },
  { id: 'maint_parts', label: 'قطع الصيانة', icon: Cog, groups: ['machine', 'machine_type', 'part', 'part_category', 'month', 'none'] },
  { id: 'labor', label: 'أجور التصليح', icon: HardHat, groups: ['machine', 'machine_type', 'customer', 'month', 'none'] },
  { id: 'wages', label: 'أجور العمال', icon: Users, groups: ['worker', 'month', 'none'] },
  { id: 'prices', label: 'أسعار القطع', icon: Tags, groups: ['part_category', 'machine_type', 'none'], noDate: true },
];

const cell = (c, v) => (c.type === 't' ? (c.key === 'date' ? dmy(v) : v) : c.type === 'm' ? money(v) : v == null ? '' : qty(v));
const d0 = (y, m, d) => new Date(y, m, d).toLocaleDateString('en-CA');
const PERIODS = (() => {
  const n = new Date(), y = n.getFullYear(), m = n.getMonth();
  return [['هذا الشهر', d0(y, m, 1), today()], ['الشهر الماضي', d0(y, m - 1, 1), d0(y, m, 0)], ['آخر 3 أشهر', d0(y, m - 2, 1), today()], ['هذه السنة', d0(y, 0, 1), today()], ['السنة الماضية', d0(y - 1, 0, 1), d0(y - 1, 11, 31)]];
})();

/** ملخص: سطر واحد لكل مجموعة بعدد السطور ومجاميع المبالغ ونسبة الربح */
function summarize(r, groupLabel) {
  const m = r.columns.filter((c) => c.type === 'm');
  const margin = m.some((c) => c.key === 'profit') && m.some((c) => c.key === 'revenue');
  const columns = [{ key: 'key', label: groupLabel, type: 't' }, { key: 'count', label: 'عدد السطور', type: 'n' }, ...m,
    ...(margin ? [{ key: 'margin', label: 'نسبة الربح %', type: 'n' }] : [])];
  const rows = r.groups.map((g) => ({ key: g.key, count: g.rows.length, ...g.totals, margin: margin && g.totals.revenue ? Math.round((g.totals.profit / g.totals.revenue) * 1000) / 10 : null }));
  return { title: r.title, columns, groups: [{ key: 'الكل', rows, totals: r.totals }], totals: r.totals, summary: true,
    margin: margin && r.totals.revenue ? Math.round((r.totals.profit / r.totals.revenue) * 1000) / 10 : null };
}

export default function Reports() {
  const { settings, workshops, ws, can } = useData();
  const kinds = KINDS.filter((x) => !x.profit || can('profit'));
  const { say } = useUI();
  const [f, setF] = useState({ kind: 'sales', group: 'month', from: PERIODS[0][1], to: PERIODS[0][2], all: false });
  const [view, setView] = useState('detail');
  const [raw, setR] = useState(null);
  const { user } = useData();
  const [mode, setMode] = useState(can('profit') ? 'exec' : 'detail');
  const [ex, setEx] = useState(null);
  useEffect(() => {
    if (mode !== 'exec') return;
    setEx(null);
    call('exec_report', { f: { from: f.from, to: f.to, all: f.all } }).then(setEx).catch((e) => say(e, true));
  }, [mode, f.from, f.to, f.all]); // eslint-disable-line
  const k = KINDS.find((x) => x.id === f.kind);
  const grouped = f.group !== 'none';
  // من لا يملك صلاحية الأرباح لا يرى أعمدة الشراء والربح
  const visible = raw && (can('profit') ? raw : { ...raw, columns: raw.columns.filter((c) => !['cost', 'profit', 'unit_cost'].includes(c.key)) });
  const r = visible && (view === 'summary' && grouped ? summarize(visible, G[f.group].replace('حسب ', '')) : visible);
  const scope = f.all ? 'كل الورش' : ws.name;
  const period = k.noDate ? `حتى ${dmy(today())}` : `من ${dmy(f.from)} إلى ${dmy(f.to)}`;
  const title = r && `${r.title}${grouped ? ' ' + G[f.group] : ''}${r.summary ? ' (ملخص)' : ''}`;
  const showGroups = grouped && !r?.summary;

  const run = () => call('report_run', { f }).then(setR).catch((e) => say(e, true));
  const pick = (patch) => { setF({ ...f, ...patch }); setR(null); };

  const xlsx = async () => {
    const path = await pickSave(`${title} ${f.to}.xlsx`, 'xlsx');
    if (!path) return;
    call('export_xlsx', { path, data: { ...r, title, subtitle: `${scope} — ${period}`, grouped: showGroups } })
      .then(() => say('حُفظ ملف Excel')).catch((e) => say(e, true));
  };
  const print = (pdf) => printDoc(
    <Doc s={settings} title={title} date={`${scope} — ${period}`} sign={['المحاسب', 'المدير المفوض']}>
      <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 10.5 }}>
        <thead><tr>{r.columns.map((c) => <th key={c.key} style={{ background: '#f4f1ec', border: '1px solid #d9d4cc', padding: '5px 4px', textAlign: 'right' }}>{c.label}</th>)}</tr></thead>
        {r.groups.map((g) => (
          <tbody key={g.key}>
            {showGroups && <tr><td colSpan={r.columns.length} style={{ padding: '8px 6px 4px', fontWeight: 700, fontSize: 12 }}>{g.key}</td></tr>}
            {g.rows.map((row, i) => <tr key={i}>{r.columns.map((c) => <td key={c.key} style={{ border: '1px solid #d9d4cc', padding: '3px 4px' }}>{cell(c, row[c.key])}</td>)}</tr>)}
            {showGroups && <Totals cols={r.columns} t={g.totals} label={`مجموع ${g.key}`} print />}
          </tbody>
        ))}
        <tfoot><Totals cols={r.columns} t={{ ...r.totals, margin: r.margin }} label="الإجمالي العام" print /></tfoot>
      </table>
    </Doc>, { pdf: pdf === true, name: `${title} ${f.to}` },
  );
  const count = raw?.groups.reduce((s, g) => s + g.rows.length, 0) ?? 0;
  const tot = raw?.totals ?? {};
  const execPeriod = `من ${dmy(f.from)} إلى ${dmy(f.to)}`;
  const execPrint = (pdf) => printDoc(
    <div style={{ ...PRINT_VARS, fontFamily: 'var(--f-body)', color: '#1C1917' }}>
      <style>{'@page { size: A4 landscape; margin: 10mm; } .grid-t td, .grid-t th { padding: 4px 8px !important; }'}</style>
      <ExecView r={ex} scope={scope} period={execPeriod} user={user.name} logo={f.all ? null : settings.logo} print />
    </div>, { pdf: pdf === true, name: `تقرير الإدارة ${f.from} - ${f.to}`, landscape: true, margin: 10 },
  );

  const top = (
    <div className="flex items-center gap-2 flex-wrap">
      <Tabs value={mode} onChange={setMode} items={[...(can('profit') ? [['exec', 'تقرير الإدارة']] : []), ['detail', 'التقارير التفصيلية']]} />
      <span className="w-px h-6 bg-line mx-1" />
      <Tabs value={f.all ? 'all' : 'one'} onChange={(v) => pick({ all: v === 'all', group: v === 'one' && f.group === 'workshop' ? k.groups[0] : f.group })}
        items={[['one', ws.name], ...(workshops.length > 1 ? [['all', `جميع الورش (${workshops.length})`]] : [])]} />
      {mode === 'exec' && <>
        <span className="w-px h-6 bg-line mx-1" />
        {PERIODS.map(([l, a, b]) => (
          <button key={l} onClick={() => pick({ from: a, to: b })} className={`tag h-7 !px-2.5 border ${f.from === a && f.to === b ? 'border-accent text-accent bg-soft' : 'border-line text-muted hover:text-ink'}`}>{l}</button>
        ))}
        <div className="w-36"><Input type="date" value={f.from} onChange={(e) => pick({ from: e.target.value })} /></div>
        <span className="text-muted">—</span>
        <div className="w-36"><Input type="date" value={f.to} onChange={(e) => pick({ to: e.target.value })} /></div>
      </>}
    </div>
  );

  if (mode === 'exec') return (
    <Page title="التقارير" sub="تقرير إداري شامل يُقدَّم إلى الإدارة العليا مباشرة: المؤشرات والمقارنة والاتجاه وأعلى البنود"
      actions={ex && <>
        <button className="btn" onClick={() => execPrint(true)}><FileDown size={16} />حفظ PDF</button>
        <button className="btn btn-main" data-print onClick={() => execPrint()}><Printer size={16} />طباعة التقرير</button>
      </>}>
      {top}
      <div className="flex-1 min-h-0 overflow-auto -mx-1 px-1">
        {ex ? <ExecView r={ex} scope={scope} period={execPeriod} user={user.name} logo={f.all ? null : settings.logo} /> : <div className="box"><Empty icon={Rows3} text="جارٍ إعداد التقرير…" /></div>}
      </div>
    </Page>
  );

  return (
    <Page title="التقارير" sub="تقارير البيع والشراء والأرباح بالتفصيل أو كملخص، مع الصيانة والأجور والأسعار"
      actions={r && count > 0 && <>
        <button className="btn" data-print onClick={() => print()}><Printer size={17} />طباعة</button>
        <button className="btn" onClick={() => print(true)}><FileDown size={17} />PDF</button>
        <button className="btn btn-main" onClick={xlsx}><FileSpreadsheet size={17} />تصدير Excel</button>
      </>}>
      {top}
      <div className="grid grid-cols-10 gap-2">
        {kinds.map((x) => (
          <button key={x.id} onClick={() => pick({ kind: x.id, group: x.groups[0] })} title={x.note}
            className={`box !shadow-none px-3 py-3 flex flex-col items-start gap-1.5 text-right text-[13.5px] transition ${f.kind === x.id ? '!border-accent !bg-soft' : 'hover:!border-accent/50'}`}>
            <x.icon size={19} className={f.kind === x.id ? 'text-accent' : 'text-muted'} /><span className="font-semibold">{x.label}</span>
          </button>
        ))}
      </div>

      <div className="box !shadow-none p-4 flex flex-col gap-3">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="lbl !mb-0 w-16">التجميع</span>
          {k.groups.filter((g) => g !== 'workshop' || f.all).map((g) => (
            <button key={g} onClick={() => pick({ group: g })}
              className={`tag h-8 !px-3 border transition ${f.group === g ? 'bg-accent text-accent-ink border-transparent' : 'border-line text-muted hover:text-ink'}`}>{G[g]}</button>
          ))}
        </div>
        <div className="flex items-end gap-2 flex-wrap">
          {!k.noDate && <>
            <span className="lbl !mb-2.5 w-16">الفترة</span>
            {PERIODS.map(([l, a, b]) => (
              <button key={l} onClick={() => pick({ from: a, to: b })} className={`tag h-8 !px-3 border mb-1 ${f.from === a && f.to === b ? 'border-accent text-accent' : 'border-line text-muted hover:text-ink'}`}>{l}</button>
            ))}
            <Field label="من" className="w-40"><Input type="date" value={f.from} onChange={(e) => pick({ from: e.target.value })} /></Field>
            <Field label="إلى" className="w-40"><Input type="date" value={f.to} onChange={(e) => pick({ to: e.target.value })} /></Field>
          </>}
          <button className="btn btn-main mr-auto" onClick={run}>عرض التقرير</button>
        </div>
      </div>

      {raw && count > 0 && ['sales', 'profit', 'purchases', 'net', 'expenses'].includes(f.kind) && (
        <div className="grid grid-cols-5 gap-3">
          {[['الإيراد', tot.revenue], ['الشراء', can('profit') ? tot.cost : undefined], ['المصاريف', tot.expense ?? (f.kind === 'expenses' ? tot.amount : undefined)],
            ['صافي الربح', can('profit') ? tot.net ?? tot.profit : undefined], ['عدد السطور', count, 1]].filter(([, v]) => v !== undefined).map(([l, v, n]) => (
            <div key={l} className="box !shadow-none px-4 py-2.5"><div className="lbl !mb-0">{l}</div>
              <div className={`num font-bold text-[18px] head ${l === 'صافي الربح' ? (v < 0 ? 'text-bad' : 'text-good') : ''}`}>{n ? v : money(v)}
                {l === 'صافي الربح' && tot.revenue ? <span className="text-[12.5px] text-muted font-normal mr-2">{Math.round((v / tot.revenue) * 1000) / 10}%</span> : null}</div></div>
          ))}
        </div>
      )}

      {r && (
        <div className="flex items-center gap-3">
          {grouped && <Tabs value={view} onChange={setView} items={[['detail', 'التفاصيل'], ['summary', 'الملخص']]} />}
          <span className="text-muted text-[13px]">{scope} · {period}</span>
        </div>
      )}

      <div className="box flex-1 min-h-0 overflow-auto">
        {!r && <Empty icon={view === 'summary' ? ListTree : Rows3} text="اختر نوع التقرير والتجميع والفترة ثم اضغط «عرض التقرير»" />}
        {r && count === 0 && <Empty icon={FileSpreadsheet} text="لا توجد حركات ضمن الفترة المحددة" />}
        {r && count > 0 && (
          <table className="grid-t">
            <thead><tr>{r.columns.map((c) => <th key={c.key}>{c.label}</th>)}</tr></thead>
            {r.groups.map((g) => (
              <tbody key={g.key}>
                {showGroups && <tr><td colSpan={r.columns.length} className="!pt-4 font-bold text-accent head">{g.key} <span className="text-muted font-normal text-[12.5px]">· {g.rows.length} سطر</span></td></tr>}
                {g.rows.map((row, i) => <tr key={i}>{r.columns.map((c) => (
                  <td key={c.key} className={`${c.type !== 't' ? 'num' : ''} ${c.key === 'profit' && row[c.key] < 0 ? 'text-bad' : ''} ${r.summary && c.key === 'key' ? 'font-semibold' : ''}`}>{cell(c, row[c.key])}</td>
                ))}</tr>)}
                {showGroups && <Totals cols={r.columns} t={g.totals} label={`مجموع ${g.key}`} />}
              </tbody>
            ))}
            <tfoot><Totals cols={r.columns} t={{ ...r.totals, margin: r.margin }} label="الإجمالي العام" big /></tfoot>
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
        <td key={c.key} style={st} className={cls}>{i === 0 ? label : c.type === 'm' ? money(t[c.key]) : c.key === 'margin' && t.margin != null ? t.margin : ''}</td>
      ))}
    </tr>
  );
}
