import { useMemo, useState } from 'react';
import { Plus, ScrollText, Printer, FileDown, Trash2, RefreshCw, Cog, Hammer, ChevronLeft, ChevronRight, Type, UserRound, Truck } from 'lucide-react';
import { MachineThumb } from './Machines.jsx';
import { PickCustomer } from './Jobs.jsx';
import FontPick from '../components/FontPick.jsx';
import { wText } from '../lib/warranty.js';
import { Page, SearchBox, Modal, Field, Input, Area, Empty, useLoad, useUI } from '../components/ui.jsx';
import { StatementSheet, LETTER, sums } from '../components/Statement.jsx';
import { printDoc } from '../components/Print.jsx';
import { activeDesign } from '../lib/designs.js';
import { loadFont } from '../lib/theme.js';
import { warm, printSettings } from '../lib/flat.js';
import { call } from '../lib/api.js';
import { money, qty as fq, dmy, today, machineLine } from '../lib/fmt.js';
import { useData } from '../App.jsx';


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

const parse = (v, d) => { try { return JSON.parse(v) ?? d; } catch { return d; } };
const STEPS = [['scope', 'نوع الكشف'], ['target', 'الزبون / الآلية'], ['docs', 'الفترة والمستندات'], ['parts', 'الأدوات الاحتياطية'], ['labor', 'أجور العمل'], ['preview', 'المعاينة والطباعة']];
let mid = 0;

/** معلومات الآليات الواردة في الكشف لذكرها كاملة ضمن نص الكليشة */
function machinesOf(lines, chosen) {
  if (chosen) return [chosen];
  const m = new Map();
  lines.forEach((x) => x.machine && !m.has(x.machine_id ?? x.machine) && m.set(x.machine_id ?? x.machine, {
    type_name: x.type_name, name: x.machine, code: x.machine_code, serial: x.machine_serial, brand: x.machine_brand, model: x.machine_model, year: x.machine_year, plate: x.machine_plate }));
  return [...m.values()];
}
const mInfo = (m) => m && { type_name: m.type_name, name: m.name, code: m.code, serial: m.serial, brand: m.brand, model: m.model, year: m.year, plate: m.plate };

/**
 * إعداد الكشف بخطوات: نوعه (زبون أو آلية) ← الزبون أو الآلية ← الفترة والفواتير والأوامر المطلوبة
 * ← الأدوات الاحتياطية ← أجور العمل (مع سطور تُضاف يدوياً) ← المعاينة والطباعة والحفظ.
 * الفواتير والأوامر المسددة بالكامل لا تدخل في الكشوفات.
 */
function Editor({ init, onClose, onSaved }) {
  const { settings, customers } = useData();
  const { say, confirm } = useUI();
  const [st, setSt] = useState(null);
  const [pool, setPool] = useState(null);
  const [step, setStep] = useState(init.id ? 'preview' : 'scope');
  const [mach, setMach] = useState(null);

  useLoad(async () => {
    if (init.id) {
      const x = await call('statement_get', { id: init.id });
      const data = parse(x.data, { parts: [], labor: [] });
      const opts = parse(x.opts, {});
      setSt({ ...x, data, opts, scope: opts.scope || (x.machine_id ? 'machine' : 'customer') });
      const keep = (r) => ({ ...r, on: true });
      setPool({ parts: data.parts.map(keep), labor: data.labor.map(keep), docs: (data.docs || []).map(keep) });
      if (x.machine_id) setMach((await call('machines_list', { f: {} })).find((m) => m.id === x.machine_id) || null);
      return;
    }
    setSt({ date: today(), date_from: `${today().slice(0, 4)}-01-01`, date_to: today(), subject: LETTER.subject, intro: LETTER.intro, outro: LETTER.outro, sign_title: LETTER.sign_title,
      sign_name: settings.manager || '', copies: '', opts: { doc: true, stamp: true, machines: true }, data: { parts: [], labor: [] } });
  }, [init.id]);

  const data = useMemo(() => {
    if (!pool) return { parts: [], labor: [] };
    const docs = pool.docs.filter((x) => x.on);
    const dk = new Set(docs.map((x) => x.dk));
    const inDoc = (r) => r.on && (!r.dk || r.dk === 'manual' || dk.has(r.dk));
    const parts = pool.parts.filter(inDoc), labor = pool.labor.filter(inDoc);
    const sum = (k, f) => docs.filter(f).reduce((a, x) => a + (+x[k] || 0), 0);
    return {
      parts, labor, docs,
      discount: { parts: sum('discount', (x) => x.kind === 'sale'), labor: sum('discount', (x) => x.kind === 'job') },
      settled: sum('settled', () => true),
      machines: machinesOf([...parts, ...labor], mInfo(mach)),
    };
  }, [pool, mach]);
  if (!st) return null;
  const cust = customers.find((c) => c.id === +st.customer_id);
  const full = { ...st, data, customer: cust?.name || st.customer };
  const t = sums(data);
  const set = (k) => (e) => setSt({ ...st, [k]: e.target.value });
  const opt = (k, v) => setSt({ ...st, opts: { ...st.opts, [k]: v } });
  const autoMach = new Set([...data.parts, ...data.labor].map((x) => x.machine).filter(Boolean)).size > 1;

  // جلب الفواتير والأوامر المطلوبة وسطورها؛ ما كان محدداً يبقى محدداً، والسطور اليدوية تبقى كما هي
  const fetchDocs = async () => {
    const x = await call('statement_source', { f: { customer_id: st.scope === 'machine' ? 0 : +st.customer_id || 0, machine_id: mach?.id || 0, from: st.date_from, to: st.date_to } });
    const was = pool && new Set([...pool.parts, ...pool.labor, ...pool.docs].filter((r) => r.on).map((r) => r.src || r.dk));
    const on = (k) => !was || was.has(k);
    const manual = (k) => (pool?.[k] || []).filter((r) => r.dk === 'manual');
    setPool({ docs: x.docs.map((r) => ({ ...r, on: on(r.dk) })), parts: [...x.parts.map((r) => ({ ...r, on: on(r.src) })), ...manual('parts')], labor: [...x.labor.map((r) => ({ ...r, on: on(r.src) })), ...manual('labor')] });
    if (!x.docs.length) say('لا توجد فواتير أو أوامر صيانة مطلوبة (غير مسددة) خلال الفترة المحددة، ويمكنك إضافة سطور يدوية', true);
  };
  const upd = (k, src, patch) => setPool({ ...pool, [k]: pool[k].map((r) => ((r.src || r.dk) === src ? { ...r, ...patch } : r)) });
  const toggle = (k, src) => { const r = pool[k].find((x) => (x.src || x.dk) === src); upd(k, src, { on: !r.on }); };
  const all = (k, on, list) => { const ids = new Set(list.map((r) => r.src || r.dk)); setPool({ ...pool, [k]: pool[k].map((r) => (ids.has(r.src || r.dk) ? { ...r, on } : r)) }); };
  const addManual = (k) => {
    const base = { src: `m:${Date.now()}${mid++}`, dk: 'manual', doc: 'يدوي', date: st.date, on: true, ...mInfoLine(mach) };
    setPool({ ...pool, [k]: [...pool[k], k === 'parts' ? { ...base, name: '', origin: '', unit: 'قطعة', qty: 1, price: 0 } : { ...base, name: '', price: 0 }] });
  };
  const delManual = (k, src) => setPool({ ...pool, [k]: pool[k].filter((r) => r.src !== src) });

  const save = async () => {
    if (!data.parts.length && !data.labor.length) { say('حدد مادة أو أجر عمل واحداً على الأقل', true); return null; }
    const { customer, scope, ...clean } = st;
    const item = { ...clean, customer_id: +st.customer_id || mach?.customer_id || null, data: JSON.stringify(data), opts: JSON.stringify({ ...st.opts, scope: st.scope }), total: t.due, machine_id: mach?.id || null };
    const id = await call('statement_save', { item }).catch((e) => say(e, true));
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
  const target = st.scope === 'machine' ? mach : st.customer_id;
  const can = (k) => k === 'scope' || (k === 'target' && st.scope) || (k === 'docs' && target) || (['parts', 'labor', 'preview'].includes(k) && pool);
  const go = (k) => can(k) && setStep(k);
  const next = async () => {
    if (step === 'target' && !target) return;
    if (step === 'target') { setStep('docs'); if (!pool) await fetchDocs(); return; }
    setStep(STEPS[idx + 1][0]);
  };
  const chooseScope = (scope) => { setSt({ ...st, scope }); if (scope !== st.scope) { setPool(null); setMach(null); } setStep('target'); };

  const footer = step === 'preview' ? <>
    <button className="can-edit btn btn-main" onClick={() => save().then((x) => x && onSaved())}>حفظ</button>
    <button className="btn" onClick={() => out(false)}><Printer size={16} />طباعة</button>
    <button className="btn" onClick={() => out(true)}><FileDown size={16} />حفظ PDF</button>
    <button className="btn" onClick={() => setStep('labor')}><ChevronRight size={16} />السابق</button>
    {st.id && <button className="can-del btn btn-ghost text-bad" onClick={del}><Trash2 size={16} />حذف</button>}
    <button className="btn btn-x" onClick={onClose}>إغلاق</button>
  </> : step === 'scope' || (step === 'target' && !target) ? <>
    {step === 'target' && <button className="btn" onClick={() => setStep('scope')}><ChevronRight size={16} />السابق</button>}
    <button className="btn btn-x" onClick={onClose}>إغلاق</button>
  </> : <>
    <button className="btn btn-main" onClick={next}>التالي<ChevronLeft size={16} /></button>
    <button className="btn" onClick={() => setStep(STEPS[idx - 1][0])}><ChevronRight size={16} />السابق</button>
    {['parts', 'labor', 'docs'].includes(step) && <span className="text-[13px] text-muted mr-3">المحدد: {data.docs?.length || 0} مستند · {data.parts.length} مادة · {data.labor.length} عمل · المطلوب <b className="num text-ink">{money(t.due)}</b></span>}
    <button className="btn btn-x" onClick={onClose}>إغلاق</button>
  </>;

  return (
    <Modal xl title={st.id ? `الكشف ${st.no}` : 'كشف جديد'} onClose={onClose} footer={footer} onPrint={step === 'preview' ? () => out(false) : undefined}
      onSave={step === 'preview' ? () => save().then((x) => x && onSaved()) : ['scope'].includes(step) ? () => {} : next}>
      <div className="flex items-center gap-1 mb-3 shrink-0 flex-wrap">
        {STEPS.map(([k, l], i) => (
          <button key={k} onClick={() => go(k)} disabled={!can(k)}
            className={`flex items-center gap-2 h-9 px-3 rounded-ctl text-[13px] transition ${k === step ? 'bg-accent text-accent-ink font-semibold' : can(k) ? 'text-ink hover:bg-raise' : 'text-muted'} disabled:opacity-50`}>
            <span className={`w-6 h-6 rounded-full grid place-items-center text-[12px] num ${k === step ? 'bg-white/25' : 'bg-raise border border-line'}`}>{i + 1}</span>
            {k === 'target' && st.scope ? (st.scope === 'machine' ? 'الآلية' : 'الزبون') : l}
          </button>
        ))}
      </div>

      {step === 'scope' && <div className="flex-1 grid grid-cols-2 gap-4 content-start max-w-3xl mx-auto w-full pt-6">
        {[['customer', UserRound, 'كشف على مستوى زبون', 'يجمع الفواتير وأوامر الصيانة المطلوبة لجهة أو زبون لكل آلياته خلال فترة'],
          ['machine', Truck, 'كشف على مستوى آلية', 'يجمع الفواتير وأوامر الصيانة المطلوبة لآلية واحدة بعينها خلال فترة']].map(([k, I, l, n]) => (
          <button key={k} onClick={() => chooseScope(k)} className={`box !shadow-none p-6 text-right flex flex-col gap-3 transition hover:!border-accent hover:!bg-soft ${st.scope === k ? '!border-accent !bg-soft' : ''}`}>
            <span className="w-14 h-14 rounded-box bg-soft text-accent grid place-items-center"><I size={28} /></span>
            <span className="font-bold text-[17px]">{l}</span><span className="text-muted text-[13px] leading-6">{n}</span>
          </button>
        ))}
      </div>}

      {step === 'target' && <div className="flex-1 min-h-0 overflow-auto">
        {st.scope === 'customer'
          ? <PickCustomer onPick={(c) => { setSt({ ...st, customer_id: c.id, addressee: c.name }); setMach(null); setPool(null); setStep('docs'); setTimeout(() => {}, 0); }} />
          : <AllMachines onPick={(m) => { setMach(m); setSt({ ...st, customer_id: m.customer_id || null, addressee: m.customer || st.addressee }); setPool(null); setStep('docs'); }} />}
      </div>}

      {step === 'docs' && <Docs st={st} set={set} pool={pool} fetch={fetchDocs} toggle={(dk) => toggle('docs', dk)} all={(on) => all('docs', on, pool?.docs || [])} who={st.scope === 'machine' ? mach && machineLine(mach) : cust?.name} />}

      {step === 'parts' && pool && <Choose kind="parts" rows={pool.parts.filter((r) => !r.dk || r.dk === 'manual' || data.docs.some((x) => x.dk === r.dk))} toggle={toggle} all={all} upd={upd} add={() => addManual('parts')} del={(src) => delManual('parts', src)}
        title="أولاً: الأدوات الاحتياطية" icon={Cog} sum={t.parts} head={['المادة', 'المنشأ', 'الوحدة', 'العدد', 'السعر', 'المبلغ']}
        cells={(r) => [r.name, r.origin, r.unit, fq(r.qty), money(r.price), money(r.qty * r.price)]}
        edit={[['name', 'اسم المادة'], ['origin', 'المنشأ', 'w-28'], ['unit', 'الوحدة', 'w-20'], ['qty', 'العدد', 'w-20', 1], ['price', 'السعر', 'w-28', 1]]} />}
      {step === 'labor' && pool && <Choose kind="labor" rows={pool.labor.filter((r) => !r.dk || r.dk === 'manual' || data.docs.some((x) => x.dk === r.dk))} toggle={toggle} all={all} upd={upd} add={() => addManual('labor')} del={(src) => delManual('labor', src)}
        title="ثانياً: أجور العمل" icon={Hammer} sum={t.labor} head={['وصف العمل', 'الضمان', 'المبلغ']} cells={(r) => [r.name, wText(r.warranty) || '—', money(r.price)]}
        edit={[['name', 'وصف العمل'], ['price', 'المبلغ', 'w-32', 1]]} />}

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
            <p className="text-[11.5px] text-muted -mt-1 leading-5">يُملأ تلقائياً: {'{machines}'} بيانات الآلية كاملة، {'{from}'} و{'{to}'} الفترة، {'{total}'} المبلغ المطلوب، {'{words}'} كتابةً، {'{customer}'} اسم الجهة.</p>
            <Field label="الخاتمة"><Input value={st.outro} onChange={set('outro')} /></Field>
            <div className="grid grid-cols-2 gap-2">
              <Field label="اسم الموقّع"><Input value={st.sign_name} onChange={set('sign_name')} /></Field>
              <Field label="صفة الموقّع"><Input value={st.sign_title} onChange={set('sign_title')} /></Field>
            </div>
            <Field label="نسخة منه إلى (سطر لكل جهة)"><Area rows={3} value={st.copies} onChange={set('copies')} placeholder={'القسم المالي\nالإضبارة'} /></Field>
          </section>
          <section className="box !shadow-none p-3 flex flex-col gap-2 text-[13px]">
            <h3 className="font-bold text-[14px]">أعمدة وخيارات</h3>
            {[['machines', 'بيانات الآلية كاملة ضمن نص الكشف'], ['machine', 'عمود الآلية في الجداول'], ['doc', 'عمود رقم المستند وتاريخه'], ['warranty', 'عمود الضمان لأجور العمل'], ['stamp', 'الختم الإلكتروني فوق التوقيع']].map(([k, l]) => (
              <label key={k} className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" className="w-4 h-4 accent-[var(--accent)]" checked={k === 'machine' ? st.opts.machine ?? autoMach : k === 'warranty' ? !!st.opts.warranty : st.opts[k] !== false}
                  onChange={(e) => opt(k, e.target.checked)} />{l}
              </label>
            ))}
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

/** الآلية بكل بياناتها في سطر واحد للنص */
const mInfoLine = (m) => (m ? { machine_id: m.id, type_name: m.type_name, machine: m.name, machine_code: m.code, machine_serial: m.serial, machine_brand: m.brand, machine_model: m.model, machine_year: m.year, machine_plate: m.plate } : {});

/** اختيار آلية من كل الآليات لكشف على مستوى آلية */
function AllMachines({ onPick }) {
  const [q, setQ] = useState('');
  const [list] = useLoad(() => call('machines_list', { f: { q } }), [q]);
  return (
    <div className="flex flex-col gap-3">
      <div className="w-96"><SearchBox value={q} onChange={setQ} placeholder="اسم الآلية، رقمها، الشاصي، اللوحة، المالك" /></div>
      {list?.length === 0 && <Empty icon={Truck} text="لا توجد آليات مطابقة" />}
      <div className="grid grid-cols-4 gap-3">
        {list?.map((m) => (
          <button key={m.id} onClick={() => onPick(m)} className="box !shadow-none p-3 text-right flex flex-col gap-2 transition hover:!border-accent hover:!bg-soft">
            <MachineThumb m={m} h="h-24" />
            <span className="px-1 min-w-0">
              <span className="block font-semibold truncate">{m.name}</span>
              <span className="block text-[12.5px] text-muted truncate">{[m.type_name, m.code && `رقم ${m.code}`].filter(Boolean).join(' · ')}</span>
              <span className="block text-[12px] text-muted truncate">{m.customer || 'بدون مالك'}</span>
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}

/** الفترة والفواتير وأوامر الصيانة المطلوبة (غير المسددة) التي يُبنى منها الكشف */
function Docs({ st, set, pool, fetch, toggle, all, who }) {
  const docs = pool?.docs || [];
  const on = docs.filter((x) => x.on).length;
  return (
    <div className="flex-1 min-h-0 flex flex-col gap-3">
      <div className="box !shadow-none p-3 flex items-end gap-3 flex-wrap">
        <div className="min-w-0 flex-1"><div className="lbl !mb-0">الكشف لـ</div><div className="font-semibold truncate">{who}</div></div>
        <Field label="من تاريخ" className="w-44"><Input type="date" value={st.date_from} onChange={set('date_from')} /></Field>
        <Field label="إلى تاريخ" className="w-44"><Input type="date" value={st.date_to} onChange={set('date_to')} /></Field>
        <button className="btn btn-main" onClick={fetch}><RefreshCw size={15} />عرض المستندات المطلوبة</button>
      </div>
      <div className="flex items-center gap-3">
        <h3 className="font-bold text-[16px]">الفواتير وأوامر الصيانة المطلوبة</h3>
        <span className="text-muted text-[13px]">{on} من {docs.length} · المسددة بالكامل لا تظهر هنا</span>
        <button className="btn btn-sm mr-auto" onClick={() => all(true)}>تحديد الكل</button>
        <button className="btn btn-sm" onClick={() => all(false)}>إلغاء الكل</button>
      </div>
      <div className="box !shadow-none flex-1 min-h-0 overflow-auto">
        {!docs.length ? <Empty icon={ScrollText} text={pool ? 'لا توجد مستندات مطلوبة خلال الفترة. يمكنك المتابعة وإضافة سطور يدوية' : 'حدد الفترة ثم اعرض المستندات المطلوبة'} /> : (
          <table className="grid-t">
            <thead><tr><th className="w-10" /><th>المستند</th><th>الرقم</th><th>التاريخ</th><th>الآلية</th><th>المبلغ</th><th>المسدد</th><th>المتبقي المطلوب</th></tr></thead>
            <tbody>{docs.map((x) => (
              <tr key={x.dk} className={`cursor-pointer ${x.on ? '' : 'opacity-45'}`} onClick={() => toggle(x.dk)}>
                <td><input type="checkbox" className="w-4 h-4 accent-[var(--accent)]" checked={x.on} readOnly /></td>
                <td><span className="tag bg-raise border border-line">{x.kind === 'job' ? 'أمر صيانة' : 'فاتورة بيع'}</span></td>
                <td className="num font-medium">{x.doc}</td><td className="num">{dmy(x.date)}</td>
                <td className="text-muted text-[12.5px]">{[x.type_name, x.machine, x.machine_code].filter(Boolean).join(' - ')}</td>
                <td className="num">{money(x.total)}</td><td className="num text-good">{money(x.settled)}</td><td className="num font-semibold text-bad">{money(x.due)}</td>
              </tr>))}</tbody>
          </table>
        )}
      </div>
    </div>
  );
}

/** شاشة اختيار السطور من المستندات المحددة، مع إضافة سطور جديدة يدوياً */
function Choose({ kind, rows, toggle, all, upd, add, del, title, icon: I, sum, head, cells, edit }) {
  const [q, setQ] = useState('');
  const shown = rows.filter((r) => !q || [r.name, r.doc, r.machine, r.origin].some((x) => String(x || '').includes(q)));
  const on = rows.filter((r) => r.on).length;
  return (
    <div className="flex-1 min-h-0 flex flex-col gap-3">
      <div className="flex items-center gap-3">
        <I size={20} className="text-accent" /><h3 className="font-bold text-[16px]">{title}</h3>
        <span className="text-muted text-[13px]">{on} من {rows.length}</span>
        <div className="w-72 mr-auto"><SearchBox value={q} onChange={setQ} placeholder="بحث في السطور" /></div>
        <button className="btn btn-sm" onClick={() => all(kind, true, shown)}>تحديد الكل</button>
        <button className="btn btn-sm" onClick={() => all(kind, false, shown)}>إلغاء الكل</button>
        <button className="can-edit btn btn-sm btn-main" onClick={add}><Plus size={14} />سطر جديد</button>
      </div>
      <div className="box !shadow-none flex-1 min-h-0 overflow-auto">
        {rows.length === 0 ? <Empty icon={I} text="لا توجد سطور في المستندات المحددة. أضف سطراً جديداً عند الحاجة" /> : (
          <table className="grid-t">
            <thead><tr><th className="w-10" />{head.map((h) => <th key={h}>{h}</th>)}<th>الآلية</th><th>المستند</th><th>التاريخ</th><th className="w-10" /></tr></thead>
            <tbody>{shown.map((r) => r.dk === 'manual' ? (
              <tr key={r.src} className="bg-soft/40">
                <td><input type="checkbox" className="w-4 h-4 accent-[var(--accent)]" checked={r.on} onChange={() => toggle(kind, r.src)} /></td>
                <td colSpan={head.length}>
                  <div className="flex gap-1.5">{edit.map(([k, ph, w, n]) => (
                    <input key={k} className={`ctl !h-8 ${w || 'flex-1'} ${n ? 'num' : ''}`} placeholder={ph} type={n ? 'number' : 'text'} value={r[k] ?? ''}
                      onChange={(e) => upd(kind, r.src, { [k]: n ? +e.target.value : e.target.value })} />))}</div>
                </td>
                <td className="text-muted text-[12.5px]">{[r.type_name, r.machine].filter(Boolean).join(' - ')}</td>
                <td><span className="tag bg-accent/15 text-accent">سطر يدوي</span></td><td className="num">{dmy(r.date)}</td>
                <td><button className="btn btn-ghost btn-sm !px-1.5 text-bad" onClick={() => del(r.src)}><Trash2 size={14} /></button></td>
              </tr>
            ) : (
              <tr key={r.src} className={`cursor-pointer ${r.on ? '' : 'opacity-45'}`} onClick={() => toggle(kind, r.src)}>
                <td><input type="checkbox" className="w-4 h-4 accent-[var(--accent)]" checked={r.on} readOnly /></td>
                {cells(r).map((c, i) => <td key={i} className={i ? 'num' : 'font-medium'}>{c}</td>)}
                <td className="text-muted text-[12.5px]">{[r.type_name, r.machine, r.machine_code].filter(Boolean).join(' - ')}</td>
                <td className="num">{r.doc}</td><td className="num">{dmy(r.date)}</td><td />
              </tr>))}</tbody>
          </table>
        )}
      </div>
      <div className="flex justify-end gap-2 text-[14px]"><span className="text-muted">مجموع المحدد</span><b className="num">{money(sum)}</b></div>
    </div>
  );
}
