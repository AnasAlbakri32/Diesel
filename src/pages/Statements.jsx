import { useMemo, useState } from 'react';
import { Plus, ScrollText, Printer, FileDown, Trash2, RefreshCw, Cog, Hammer } from 'lucide-react';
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

function Editor({ init, onClose, onSaved }) {
  const { settings, customers } = useData();
  const { say, confirm } = useUI();
  const [st, setSt] = useState(null);
  const [pool, setPool] = useState(null);
  const [machines, setMachines] = useState([]);

  useLoad(async () => {
    if (init.id) {
      const x = await call('statement_get', { id: init.id });
      const parse = (v, d) => { try { return JSON.parse(v) ?? d; } catch { return d; } };
      const data = parse(x.data, { parts: [], labor: [] });
      setSt({ ...x, data, opts: parse(x.opts, {}) });
      // السطور المحفوظة تُعرض محددة؛ ويمكن إعادة الجلب لإضافة غيرها
      setPool({ parts: data.parts.map((r) => ({ ...r, on: true })), labor: data.labor.map((r) => ({ ...r, on: true })), discount: data.discount || {} });
      if (x.customer_id) setMachines(await call('machines_list', { f: { customer_id: x.customer_id } }));
      return;
    }
    setSt({ date: today(), date_from: monthStart(), date_to: today(), subject: LETTER.subject, intro: LETTER.intro, outro: LETTER.outro, sign_title: LETTER.sign_title, sign_name: settings.manager || '', copies: '', opts: { doc: true, stamp: true }, data: { parts: [], labor: [] } });
  }, [init.id]);

  const data = useMemo(() => (pool ? { parts: pool.parts.filter((r) => r.on), labor: pool.labor.filter((r) => r.on), discount: pool.useDisc ? pool.discount : {} } : { parts: [], labor: [] }), [pool]);
  if (!st) return null;
  const cust = customers.find((c) => c.id === +st.customer_id);
  const full = { ...st, data, customer: cust?.name || st.customer };
  const t = sums(data);
  const autoMach = new Set([...data.parts, ...data.labor].map((x) => x.machine).filter(Boolean)).size > 1;
  const set = (k) => (e) => setSt({ ...st, [k]: e.target.value });
  const opt = (k, v) => setSt({ ...st, opts: { ...st.opts, [k]: v } });

  const pickCustomer = async (id) => {
    const c = customers.find((x) => x.id === +id);
    setSt({ ...st, customer_id: +id || null, machine_id: null, addressee: c ? c.name : '' });
    setPool(null);
    setMachines(id ? await call('machines_list', { f: { customer_id: +id } }) : []);
  };
  const fetchLines = async () => {
    if (!st.customer_id) return say('اختر الجهة أو الزبون أولاً', true);
    const x = await call('statement_source', { f: { customer_id: +st.customer_id, machine_id: +st.machine_id || 0, from: st.date_from, to: st.date_to } });
    setPool({ parts: x.parts.map((r) => ({ ...r, on: true })), labor: x.labor.map((r) => ({ ...r, on: true })), discount: x.discount || {}, useDisc: true });
    if (!x.parts.length && !x.labor.length) say('لا توجد مواد أو أجور عمل لهذه الجهة خلال الفترة المحددة', true);
  };
  const toggle = (k, i) => setPool({ ...pool, [k]: pool[k].map((r, j) => (j === i ? { ...r, on: !r.on } : r)) });
  const all = (k, on) => setPool({ ...pool, [k]: pool[k].map((r) => ({ ...r, on })) });

  const save = async () => {
    if (!st.customer_id) return say('اختر الجهة أو الزبون', true);
    if (!data.parts.length && !data.labor.length) return say('اجلب المواد والأجور وحدد ما يدخل في الكشف', true);
    const { customer, ...clean } = st;
    const id = await call('statement_save', { item: { ...clean, data: JSON.stringify(data), opts: JSON.stringify(st.opts), total: t.total, machine_id: +st.machine_id || null } }).catch((e) => say(e, true));
    if (!id) return null;
    const x = await call('statement_get', { id });
    setSt((o) => ({ ...o, id, no: x.no }));
    say('حُفظ الكشف');
    return { ...full, id, no: x.no };
  };
  const out = async (pdf) => {
    const doc = st.id ? full : await save();
    if (!doc) return;
    const d = activeDesign(settings);
    await Promise.all([loadFont(d.font), warm(settings, d)]);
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

  return (
    <Modal xl title={st.id ? `الكشف ${st.no}` : 'كشف جديد'} onClose={onClose} onSave={() => save().then((x) => x && onSaved())} onPrint={() => out(false)}
      footer={<>
        <button className="can-edit btn btn-main" onClick={() => save().then((x) => x && onSaved())}>حفظ</button>
        <button className="btn" onClick={() => out(false)}><Printer size={16} />طباعة</button>
        <button className="btn" onClick={() => out(true)}><FileDown size={16} />حفظ PDF</button>
        {st.id && <button className="can-del btn btn-ghost text-bad" onClick={del}><Trash2 size={16} />حذف</button>}
        <button className="btn btn-x" onClick={onClose}>إغلاق</button>
      </>}>
      <div className="flex-1 min-h-0 flex gap-4">
        <aside className="w-[430px] shrink-0 overflow-auto pl-1 flex flex-col gap-3">
          <section className="box !shadow-none p-3 flex flex-col gap-2.5">
            <h3 className="font-bold text-[14px]">مصدر الكشف</h3>
            <Field label="الجهة / الزبون">
              <select className="ctl" value={st.customer_id || ''} onChange={(e) => pickCustomer(e.target.value)}>
                <option value="">— اختر —</option>{customers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </Field>
            <Field label="الآلية">
              <select className="ctl" value={st.machine_id || ''} onChange={(e) => { setSt({ ...st, machine_id: +e.target.value || null }); setPool(null); }}>
                <option value="">كل آليات الجهة</option>{machines.map((m) => <option key={m.id} value={m.id}>{[m.type_name, m.name, m.code].filter(Boolean).join(' - ')}</option>)}
              </select>
            </Field>
            <div className="grid grid-cols-2 gap-2">
              <Field label="من تاريخ"><Input type="date" value={st.date_from} onChange={(e) => { setSt({ ...st, date_from: e.target.value }); }} /></Field>
              <Field label="إلى تاريخ"><Input type="date" value={st.date_to} onChange={(e) => { setSt({ ...st, date_to: e.target.value }); }} /></Field>
            </div>
            <button className="btn btn-main self-start" onClick={fetchLines}><RefreshCw size={15} />جلب المواد وأجور العمل</button>
          </section>

          {pool && <>
            <Pick title="أولاً: الأدوات الاحتياطية" icon={Cog} rows={pool.parts} onToggle={(i) => toggle('parts', i)} onAll={(v) => all('parts', v)}
              line={(r) => <><span className="flex-1 truncate">{r.name}</span><span className="num text-muted">{fq(r.qty)} × {money(r.price)}</span></>} sum={t.parts} />
            <Pick title="ثانياً: أجور العمل" icon={Hammer} rows={pool.labor} onToggle={(i) => toggle('labor', i)} onAll={(v) => all('labor', v)}
              line={(r) => <><span className="flex-1 truncate">{r.name}</span><span className="num text-muted">{money(r.price)}</span></>} sum={t.labor} />
            {(+pool.discount?.parts > 0 || +pool.discount?.labor > 0) && (
              <label className="flex items-center gap-2 text-[13px] cursor-pointer px-1">
                <input type="checkbox" className="w-4 h-4 accent-[var(--accent)]" checked={!!pool.useDisc} onChange={(e) => setPool({ ...pool, useDisc: e.target.checked })} />
                إظهار خصومات المستندات ({money((+pool.discount.parts || 0) + (+pool.discount.labor || 0))})
              </label>
            )}
          </>}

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
            {[['machine', 'عمود الآلية (تلقائي عند تعدد الآليات)'], ['doc', 'عمود رقم المستند وتاريخه'], ['warranty', 'عمود الضمان لأجور العمل'], ['stamp', 'الختم الإلكتروني فوق التوقيع']].map(([k, l]) => (
              <label key={k} className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" className="w-4 h-4 accent-[var(--accent)]" checked={k === 'machine' ? st.opts.machine ?? autoMach : k === 'warranty' ? !!st.opts.warranty : st.opts[k] !== false}
                  onChange={(e) => opt(k, e.target.checked)} />{l}
              </label>
            ))}
            <p className="text-[11.5px] text-muted">الكشف يأخذ ترويسة النموذج المعتمد في «تصميم الفواتير» وألوانه وخطه.</p>
          </section>
        </aside>

        <div className="flex-1 min-w-0 rounded-box border border-line overflow-auto p-4 flex justify-center" style={{ background: 'repeating-conic-gradient(var(--card) 0 25%, var(--bg) 0 50%) 0 0/22px 22px' }}>
          <div className="shadow-xl h-fit" style={{ zoom: 0.72 }}><StatementSheet d={d} s={settings} st={full} /></div>
        </div>
      </div>
    </Modal>
  );
}

function Pick({ title, icon: I, rows, onToggle, onAll, line, sum }) {
  const on = rows.filter((r) => r.on).length;
  return (
    <section className="box !shadow-none p-3">
      <div className="flex items-center gap-2 mb-2">
        <I size={16} className="text-accent" /><h3 className="font-bold text-[14px] flex-1">{title}</h3>
        <span className="text-[12px] text-muted">{on} من {rows.length}</span>
        <button className="tag h-6 border border-line text-muted hover:text-ink" onClick={() => onAll(on < rows.length)}>{on < rows.length ? 'الكل' : 'لا شيء'}</button>
      </div>
      {rows.length === 0 ? <p className="text-[12.5px] text-muted">لا توجد سطور</p> : (
        <div className="max-h-48 overflow-auto flex flex-col gap-0.5">
          {rows.map((r, i) => (
            <label key={r.src || i} className={`flex items-center gap-2 px-2 h-8 rounded-ctl text-[12.5px] cursor-pointer hover:bg-raise ${r.on ? '' : 'opacity-50'}`}>
              <input type="checkbox" className="w-4 h-4 accent-[var(--accent)] shrink-0" checked={r.on} onChange={() => onToggle(i)} />
              <span className="num text-muted w-[70px] shrink-0 truncate">{r.doc}</span>{line(r)}
            </label>
          ))}
        </div>
      )}
      <div className="flex justify-between mt-2 pt-2 border-t border-line text-[13px]"><span className="text-muted">المجموع</span><b className="num">{money(sum)}</b></div>
    </section>
  );
}
