import { useMemo, useState } from 'react';
import { Plus, ScrollText, Printer, FileDown, Trash2, RefreshCw, Cog, Hammer, ChevronLeft, ChevronRight, Type } from 'lucide-react';
import { PickCustomer, PickMachine } from './Jobs.jsx';
import FontPick from '../components/FontPick.jsx';
import { wText } from '../lib/warranty.js';
import { Page, SearchBox, Modal, Field, Input, Area, Empty, useLoad, useUI } from '../components/ui.jsx';
import { StatementSheet, LETTER, sums } from '../components/Statement.jsx';
import { printDoc } from '../components/Print.jsx';
import { activeDesign } from '../lib/designs.js';
import { loadFont } from '../lib/theme.js';
import { warm, printSettings } from '../lib/flat.js';
import { call } from '../lib/api.js';
import { money, qty as fq, dmy, today } from '../lib/fmt.js';
import { useData } from '../App.jsx';

const monthStart = () => `${today().slice(0, 8)}01`;

export default function Statements({ arg }) {
  const [q, setQ] = useState('');
  const [list, reload] = useLoad(() => call('statements_list', { q }), [q]);
  const [open, setOpen] = useState(arg?.open ? { id: arg.open } : null);
  return (
    <Page title="الكشوفات" sub="كشوفات رسمية بهيئة خطاب تُقدَّم إلى الجهات الحكومية والشركات: أولاً الأدوات الاحتياطية، ثانياً أجور العمل"
      actions={<button className="can-edit btn btn-main" onClick={() => setOpen({})}><Plus size={17} />كشف جديد</button>}>
      <SearchBox value={q} onChange={setQ} placeholder="رقم الكشف، الجهة، الموضوع" />
      <div className="box flex-1 min-h-0 overflow-auto">
        {list?.length === 0 ? <Empty icon={ScrollText} text="لا توجد كشوفات بعد" action={<button className="btn" onClick={() => setOpen({})}>إعداد كشف</button>} /> : (
          <table className="grid-t">
            <thead><tr><th>العدد</th><th>التاريخ</th><th>الجهة / الزبون</th><th>الآلية</th><th>الفترة</th><th>الموضوع</th><th>المجموع</th></tr></thead>
            <tbody>{list?.map((x) => (
              <tr key={x.id} className="cursor-pointer" onClick={() => setOpen({ id: x.id })}>
                <td className="num font-medium">{x.no}</td>
                <td className="num">{dmy(x.date)}</td>
                <td>{x.customer}</td>
                <td className="text-muted">{x.machine || 'كل الآليات'}</td>
                <td className="num text-[12.5px]">{dmy(x.date_from)} — {dmy(x.date_to)}</td>
                <td className="max-w-72 truncate">{x.subject}</td>
                <td className="num font-semibold">{money(x.total)}</td>
              </tr>))}</tbody>
          </table>
        )}
      </div>
      {open && <Editor init={open} onClose={() => setOpen(null)} onSaved={() => { setOpen(null); reload(); }} />}
    </Page>
  );
}

const STEPS = [['customer', 'الجهة / الزبون'], ['machine', 'الآلية والفترة'], ['parts', 'الأدوات الاحتياطية'], ['labor', 'أجور العمل'], ['preview', 'المعاينة والطباعة']];
const parse = (v, d) => { try { return JSON.parse(v) ?? d; } catch { return d; } };

/** معلومات الآليات الواردة في الكشف لعرضها كاملة ضمن الكليشة */
function machinesOf(lines, chosen) {
  if (chosen) return [chosen];
  const m = new Map();
  lines.forEach((x) => x.machine && !m.has(x.machine_id ?? x.machine) && m.set(x.machine_id ?? x.machine, {
    type_name: x.type_name, name: x.machine, code: x.machine_code, serial: x.machine_serial, brand: x.machine_brand, model: x.machine_model, year: x.machine_year, plate: x.machine_plate }));
  return [...m.values()];
}

/** إعداد الكشف بخطوات: الزبون ← الآلية والفترة ← المواد ← أجور العمل ← المعاينة والطباعة والحفظ */
function Editor({ init, onClose, onSaved }) {
  const { settings, customers } = useData();
  const { say, confirm } = useUI();
  const [st, setSt] = useState(null);
  const [pool, setPool] = useState(null);
  const [step, setStep] = useState(init.id ? 'preview' : 'customer');
  const [mach, setMach] = useState(null);

  useLoad(async () => {
    if (init.id) {
      const x = await call('statement_get', { id: init.id });
      const data = parse(x.data, { parts: [], labor: [] });
      setSt({ ...x, data, opts: parse(x.opts, {}) });
      setPool({ parts: data.parts.map((r) => ({ ...r, on: true })), labor: data.labor.map((r) => ({ ...r, on: true })), discount: data.discount || {}, useDisc: !!(data.discount?.parts || data.discount?.labor) });
      if (x.machine_id) setMach((await call('machines_list', { f: { customer_id: x.customer_id } })).find((m) => m.id === x.machine_id) || null);
      return;
    }
    setSt({ date: today(), date_from: monthStart(), date_to: today(), subject: LETTER.subject, intro: LETTER.intro, outro: LETTER.outro, sign_title: LETTER.sign_title, sign_name: settings.manager || '', copies: '', opts: { doc: true, stamp: true, machines: true }, data: { parts: [], labor: [] } });
  }, [init.id]);

  const data = useMemo(() => {
    if (!pool) return { parts: [], labor: [] };
    const parts = pool.parts.filter((r) => r.on), labor = pool.labor.filter((r) => r.on);
    const m = mach && { type_name: mach.type_name, name: mach.name, code: mach.code, serial: mach.serial, brand: mach.brand, model: mach.model, year: mach.year, plate: mach.plate };
    return { parts, labor, discount: pool.useDisc ? pool.discount : {}, machines: machinesOf([...parts, ...labor], m) };
  }, [pool, mach]);
  if (!st) return null;
  const cust = customers.find((c) => c.id === +st.customer_id);
  const full = { ...st, data, customer: cust?.name || st.customer };
  const t = sums(data);
  const set = (k) => (e) => setSt({ ...st, [k]: e.target.value });
  const opt = (k, v) => setSt({ ...st, opts: { ...st.opts, [k]: v } });
  const autoMach = new Set([...data.parts, ...data.labor].map((x) => x.machine).filter(Boolean)).size > 1;

  // جلب السطور: ما كان محفوظاً في الكشف يبقى محدداً، والجديد يُحدَّد تلقائياً عند الإعداد لأول مرة
  const fetchLines = async (m = mach, reset = false) => {
    const x = await call('statement_source', { f: { customer_id: +st.customer_id, machine_id: m?.id || 0, from: st.date_from, to: st.date_to } });
    const keep = new Set([...(pool?.parts || []), ...(pool?.labor || [])].filter((r) => r.on).map((r) => r.src));
    const fresh = reset || !pool;
    setPool({ parts: x.parts.map((r) => ({ ...r, on: fresh || keep.has(r.src) })), labor: x.labor.map((r) => ({ ...r, on: fresh || keep.has(r.src) })), discount: x.discount || {}, useDisc: true });
    if (!x.parts.length && !x.labor.length) say('لا توجد مواد أو أجور عمل لهذه الجهة خلال الفترة المحددة', true);
    return x;
  };
  const toggle = (k, src) => setPool({ ...pool, [k]: pool[k].map((r) => (r.src === src ? { ...r, on: !r.on } : r)) });
  const all = (k, on, list) => { const ids = new Set(list.map((r) => r.src)); setPool({ ...pool, [k]: pool[k].map((r) => (ids.has(r.src) ? { ...r, on } : r)) }); };

  const save = async () => {
    if (!data.parts.length && !data.labor.length) { say('حدد مادة أو أجر عمل واحداً على الأقل', true); return null; }
    const { customer, ...clean } = st;
    const id = await call('statement_save', { item: { ...clean, data: JSON.stringify(data), opts: JSON.stringify(st.opts), total: t.total, machine_id: mach?.id || null } }).catch((e) => say(e, true));
    if (!id) return null;
    const x = await call('statement_get', { id });
    setSt((o) => ({ ...o, id, no: x.no }));
    say('حُفظ الكشف');
    return { ...full, id, no: x.no };
  };
  const out = async (pdf) => {
    const doc = await save();
    if (!doc) return;
    const d = activeDesign(settings);
    await Promise.all([loadFont(st.opts.font || d.font), loadFont(d.font), warm(settings, d)]);
    printDoc(<>
      <style>{'@page { size: A4; margin: 0; }'}</style>
      <StatementSheet d={d} s={printSettings(settings)} st={doc} print />
    </>, { pdf, name: `كشف ${doc.no} ${doc.customer || ''}`, margin: 0 });
  };
  const del = async () => {
    if (!(await confirm(`حذف الكشف ${st.no}؟`))) return;
    call('statement_delete', { id: st.id }).then(() => { say('حُذف الكشف'); onSaved(); }).catch((e) => say(e, true));
  };
  const d = activeDesign(settings);
  const idx = STEPS.findIndex(([k]) => k === step);
  const can = (k) => k === 'customer' || (k === 'machine' && st.customer_id) || (['parts', 'labor', 'preview'].includes(k) && pool);
  const go = (k) => can(k) && setStep(k);
  const next = async () => {
    if (step === 'machine') { await fetchLines(); setStep('parts'); return; }
    setStep(STEPS[idx + 1][0]);
  };

  const footer = step === 'preview' ? <>
    <button className="can-edit btn btn-main" onClick={() => save().then((x) => x && onSaved())}>حفظ</button>
    <button className="btn" onClick={() => out(false)}><Printer size={16} />طباعة</button>
    <button className="btn" onClick={() => out(true)}><FileDown size={16} />حفظ PDF</button>
    <button className="btn" onClick={() => setStep('labor')}><ChevronRight size={16} />السابق</button>
    {st.id && <button className="can-del btn btn-ghost text-bad" onClick={del}><Trash2 size={16} />حذف</button>}
    <button className="btn btn-x" onClick={onClose}>إغلاق</button>
  </> : step === 'customer' ? <button className="btn btn-x" onClick={onClose}>إغلاق</button> : <>
    <button className="btn btn-main" onClick={next}>{step === 'machine' ? 'جلب المواد والأجور' : 'التالي'}<ChevronLeft size={16} /></button>
    <button className="btn" onClick={() => setStep(STEPS[idx - 1][0])}><ChevronRight size={16} />السابق</button>
    {step !== 'machine' && <span className="text-[13px] text-muted mr-3">المحدد: {data.parts.length} مادة · {data.labor.length} عمل · المجموع <b className="num text-ink">{money(t.total)}</b></span>}
    <button className="btn btn-x" onClick={onClose}>إغلاق</button>
  </>;

  return (
    <Modal xl title={st.id ? `الكشف ${st.no}` : 'كشف جديد'} onClose={onClose} footer={footer} onPrint={step === 'preview' ? () => out(false) : undefined}
      onSave={step === 'preview' ? () => save().then((x) => x && onSaved()) : step === 'customer' ? () => {} : next}>
      <div className="flex items-center gap-1 mb-3 shrink-0">
        {STEPS.map(([k, l], i) => (
          <button key={k} onClick={() => go(k)} disabled={!can(k)}
            className={`flex items-center gap-2 h-9 px-3 rounded-ctl text-[13px] transition ${k === step ? 'bg-accent text-accent-ink font-semibold' : i < idx || (st.id && can(k)) ? 'text-ink hover:bg-raise' : 'text-muted'} disabled:opacity-50`}>
            <span className={`w-6 h-6 rounded-full grid place-items-center text-[12px] num ${k === step ? 'bg-white/25' : 'bg-raise border border-line'}`}>{i + 1}</span>{l}
          </button>
        ))}
      </div>

      {step === 'customer' && <div className="flex-1 min-h-0 overflow-auto">
        <PickCustomer onPick={(c) => { setSt({ ...st, customer_id: c.id, addressee: st.addressee || c.name }); setMach(null); setPool(null); setStep('machine'); }} />
      </div>}

      {step === 'machine' && <div className="flex-1 min-h-0 overflow-auto flex flex-col gap-3">
        <div className="box !shadow-none p-3 flex items-end gap-3">
          <Field label="من تاريخ" className="w-48"><Input type="date" value={st.date_from} onChange={set('date_from')} /></Field>
          <Field label="إلى تاريخ" className="w-48"><Input type="date" value={st.date_to} onChange={set('date_to')} /></Field>
          <p className="text-[12.5px] text-muted pb-2">اختر الفترة ثم انقر على الآلية، أو «كل آليات الجهة».</p>
        </div>
        <PickMachine customer={cust || { id: st.customer_id, name: st.customer }} optional optTitle="كل آليات الجهة" optNote="كشف واحد يجمع كل آليات هذه الجهة"
          onBack={() => setStep('customer')} onPick={async (m) => { const mm = m.id ? m : null; setMach(mm); await fetchLines(mm, true); setStep('parts'); }} />
      </div>}

      {step === 'parts' && pool && <Choose kind="parts" rows={pool.parts} toggle={toggle} all={all} title="أولاً: اختر الأدوات الاحتياطية" icon={Cog} sum={t.parts}
        head={['المادة', 'المنشأ', 'الوحدة', 'العدد', 'السعر', 'المبلغ']} cells={(r) => [r.name, r.origin, r.unit, fq(r.qty), money(r.price), money(r.qty * r.price)]} refetch={() => fetchLines()} />}
      {step === 'labor' && pool && <Choose kind="labor" rows={pool.labor} toggle={toggle} all={all} title="ثانياً: اختر أجور العمل" icon={Hammer} sum={t.labor}
        head={['وصف العمل', 'الضمان', 'المبلغ']} cells={(r) => [r.name, wText(r.warranty) || '—', money(r.price)]} refetch={() => fetchLines()} />}

      {step === 'preview' && <div className="flex-1 min-h-0 flex gap-4">
        <aside className="w-[400px] shrink-0 overflow-auto pl-1 flex flex-col gap-3">
          <section className="box !shadow-none p-3 flex flex-col gap-2.5">
            <h3 className="font-bold text-[14px] flex items-center gap-2"><Type size={16} className="text-accent" />تنسيق الكشف</h3>
            <Field label="نوع الخط"><FontPick value={st.opts.font || d.font} onChange={(v) => opt('font', v)} /></Field>
            <SRange label="حجم خط النص" v={st.opts.size ?? 14} min={11} max={19} step={0.5} on={(v) => opt('size', v)} />
            <SRange label="حجم خط الجداول" v={st.opts.tsize ?? 12.5} min={9} max={16} step={0.5} on={(v) => opt('tsize', v)} />
            <SRange label="حجم العناوين" v={st.opts.hsize ?? 16} min={13} max={24} step={0.5} on={(v) => opt('hsize', v)} />
            <SRange label="تباعد الأسطر" v={st.opts.lh ?? 2} min={1.4} max={2.6} step={0.1} on={(v) => opt('lh', v)} />
            <div className="grid grid-cols-2 gap-2">
              {[['bold', 'نص عريض', true], ['justify', 'ضبط النص', true]].map(([k, l, def]) => (
                <label key={k} className="flex items-center gap-2 text-[13px] cursor-pointer">
                  <input type="checkbox" className="w-4 h-4 accent-[var(--accent)]" checked={st.opts[k] ?? def} onChange={(e) => opt(k, e.target.checked)} />{l}</label>
              ))}
            </div>
          </section>
          <section className="box !shadow-none p-3 flex flex-col gap-2.5">
            <h3 className="font-bold text-[14px]">نص الخطاب</h3>
            <div className="grid grid-cols-2 gap-2">
              <Field label="تاريخ الكشف"><Input type="date" value={st.date} onChange={set('date')} /></Field>
              <Field label="العدد"><Input value={st.no || 'يُرقّم عند الحفظ'} disabled /></Field>
            </div>
            <Field label="إلى /"><Input value={st.addressee} onChange={set('addressee')} placeholder="مثال: مديرية بلدية الكوت / القسم المالي" /></Field>
            <Field label="الموضوع (م /)"><Input value={st.subject} onChange={set('subject')} /></Field>
            <Field label="نص الخطاب"><Area rows={5} value={st.intro} onChange={set('intro')} /></Field>
            <p className="text-[11.5px] text-muted -mt-1 leading-5">يُملأ تلقائياً: {'{from}'} بداية الفترة، {'{to}'} نهايتها، {'{total}'} المجموع، {'{words}'} المجموع كتابةً، {'{customer}'} اسم الجهة.</p>
            <Field label="الخاتمة"><Input value={st.outro} onChange={set('outro')} /></Field>
            <div className="grid grid-cols-2 gap-2">
              <Field label="اسم الموقّع"><Input value={st.sign_name} onChange={set('sign_name')} /></Field>
              <Field label="صفة الموقّع"><Input value={st.sign_title} onChange={set('sign_title')} /></Field>
            </div>
            <Field label="نسخة منه إلى (سطر لكل جهة)"><Area rows={3} value={st.copies} onChange={set('copies')} placeholder={'القسم المالي\nالإضبارة'} /></Field>
          </section>
          <section className="box !shadow-none p-3 flex flex-col gap-2 text-[13px]">
            <h3 className="font-bold text-[14px]">أعمدة وخيارات</h3>
            {[['machines', 'بيانات الآلية كاملة في الكليشة'], ['machine', 'عمود الآلية في الجداول'], ['doc', 'عمود رقم المستند وتاريخه'], ['warranty', 'عمود الضمان لأجور العمل'], ['stamp', 'الختم الإلكتروني فوق التوقيع']].map(([k, l]) => (
              <label key={k} className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" className="w-4 h-4 accent-[var(--accent)]" checked={k === 'machine' ? st.opts.machine ?? autoMach : k === 'warranty' ? !!st.opts.warranty : st.opts[k] !== false}
                  onChange={(e) => opt(k, e.target.checked)} />{l}
              </label>
            ))}
            {(+pool?.discount?.parts > 0 || +pool?.discount?.labor > 0) && (
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" className="w-4 h-4 accent-[var(--accent)]" checked={!!pool.useDisc} onChange={(e) => setPool({ ...pool, useDisc: e.target.checked })} />
                إظهار خصومات المستندات ({money((+pool.discount.parts || 0) + (+pool.discount.labor || 0))})
              </label>
            )}
            <p className="text-[11.5px] text-muted">الكشف يأخذ ترويسة النموذج المعتمد في «تصميم الفواتير» وألوانه.</p>
          </section>
        </aside>
        <div className="flex-1 min-w-0 rounded-box border border-line overflow-auto p-4 flex justify-center" style={{ background: 'repeating-conic-gradient(var(--card) 0 25%, var(--bg) 0 50%) 0 0/22px 22px' }}>
          <div className="shadow-xl h-fit" style={{ zoom: 0.72 }}><StatementSheet d={d} s={settings} st={full} /></div>
        </div>
      </div>}
    </Modal>
  );
}

function SRange({ label, v, min, max, step, on }) {
  return (
    <label className="block text-[13px]">
      <span className="flex justify-between">{label}<span className="num text-muted">{v}</span></span>
      <input type="range" min={min} max={max} step={step} value={v} onChange={(e) => on(+e.target.value)} className="w-full accent-[var(--accent)]" />
    </label>
  );
}

/** شاشة اختيار السطور: بحث، تحديد الكل، وعرض المستند والآلية لكل سطر */
function Choose({ kind, rows, toggle, all, title, icon: I, sum, head, cells, refetch }) {
  const [q, setQ] = useState('');
  const shown = rows.filter((r) => !q || [r.name, r.doc, r.machine, r.origin].some((x) => (x || '').includes(q)));
  const on = rows.filter((r) => r.on).length;
  return (
    <div className="flex-1 min-h-0 flex flex-col gap-3">
      <div className="flex items-center gap-3">
        <I size={20} className="text-accent" /><h3 className="font-bold text-[16px]">{title}</h3>
        <span className="text-muted text-[13px]">{on} من {rows.length}</span>
        <div className="w-72 mr-auto"><SearchBox value={q} onChange={setQ} placeholder="بحث في السطور" /></div>
        <button className="btn btn-sm" onClick={() => all(kind, true, shown)}>تحديد الكل</button>
        <button className="btn btn-sm" onClick={() => all(kind, false, shown)}>إلغاء الكل</button>
        <button className="btn btn-sm" title="جلب السطور من السجلات مجدداً" onClick={refetch}><RefreshCw size={14} /></button>
      </div>
      <div className="box !shadow-none flex-1 min-h-0 overflow-auto">
        {rows.length === 0 ? <Empty icon={I} text={kind === 'parts' ? 'لا توجد أدوات احتياطية لهذه الجهة خلال الفترة' : 'لا توجد أجور عمل لهذه الجهة خلال الفترة'} /> : (
          <table className="grid-t">
            <thead><tr><th className="w-10" />{head.map((h) => <th key={h}>{h}</th>)}<th>الآلية</th><th>المستند</th><th>التاريخ</th></tr></thead>
            <tbody>{shown.map((r) => (
              <tr key={r.src} className={`cursor-pointer ${r.on ? '' : 'opacity-45'}`} onClick={() => toggle(kind, r.src)}>
                <td><input type="checkbox" className="w-4 h-4 accent-[var(--accent)]" checked={r.on} readOnly /></td>
                {cells(r).map((c, i) => <td key={i} className={i ? 'num' : 'font-medium'}>{c}</td>)}
                <td className="text-muted text-[12.5px]">{[r.type_name, r.machine, r.machine_code].filter(Boolean).join(' - ')}</td>
                <td className="num">{r.doc}</td><td className="num">{dmy(r.date)}</td>
              </tr>))}</tbody>
          </table>
        )}
      </div>
      <div className="flex justify-end gap-2 text-[14px]"><span className="text-muted">مجموع المحدد</span><b className="num">{money(sum)}</b></div>
    </div>
  );
}
