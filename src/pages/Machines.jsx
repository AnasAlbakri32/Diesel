import { useState } from 'react';
import { Plus, Truck, Pencil, Trash2, Wrench, History, LayoutGrid, List, ImagePlus, ReceiptText, ChevronDown, Printer, Undo2, FileDown } from 'lucide-react';
import { Page, SearchBox, Select, Modal, Field, Input, Empty, Tabs, useLoad, useUI } from '../components/ui.jsx';
import { Art } from '../components/Invoice.jsx';
import { printDoc, Doc, Grid } from '../components/Print.jsx';
import { readImage } from '../lib/image.js';
import { WarrantyTag } from '../components/Warranty.jsx';
import { call } from '../lib/api.js';
import { money, qty, dmy, daysTo } from '../lib/fmt.js';
import { useData } from '../App.jsx';

const artFor = (t = '') => (t.includes('حفار') ? 'excavator' : t.includes('شفل') || t.includes('لودر') ? 'loader' : 'truck');

/** صورة الآلية أو رسم يناسب نوعها إن لم تُرفع صورة */
export function MachineThumb({ m, h = 'h-36' }) {
  return (
    <div className={`${h} rounded-ctl overflow-hidden bg-soft/70 grid place-items-center`}>
      {m.image ? <img src={m.image} alt="" className="w-full h-full object-cover" /> : <div className="opacity-60"><Art kind={artFor(m.type_name)} c="var(--accent)" w={130} /></div>}
    </div>
  );
}

export default function Machines({ arg }) {
  const { types, customers, refresh } = useData();
  const { say, confirm } = useUI();
  const [f, setF] = useState({ q: '', type_id: '', customer_id: '' });
  const [mode, setMode] = useState('cards');
  const [list, reload] = useLoad(() => call('machines_list', { f: { q: f.q, type_id: +f.type_id || 0, customer_id: +f.customer_id || 0 } }), [f.q, f.type_id, f.customer_id]);
  const [edit, setEdit] = useState(null);
  const [view, setView] = useState(arg?.open ?? null);

  const del = async (m) => {
    if (!(await confirm(`حذف الآلية «${m.name}»؟ ستبقى أوامر الصيانة والفواتير السابقة محفوظة بدون ربط.`))) return;
    call('machine_delete', { id: m.id }).then(() => { say('حُذفت الآلية'); reload(); }).catch((e) => say(e, true));
  };
  const groups = Object.entries((list ?? []).reduce((a, m) => ((a[m.customer || 'بدون عائدية'] ??= []).push(m), a), {}));

  return (
    <Page title="الآليات والمعدات" sub="آليات كل زبون ومالك مع صورها وبياناتها وسجلها الكامل"
      actions={<button className="can-edit btn btn-main" onClick={() => setEdit({})}><Plus size={17} />آلية جديدة</button>}>
      <div className="flex gap-3 items-center">
        <SearchBox value={f.q} onChange={(q) => setF({ ...f, q })} placeholder="الاسم، الرقم، الشاصي، اللوحة" />
        <div className="w-52"><Select items={customers} empty="كل الزبائن والمالكين" value={f.customer_id} onChange={(e) => setF({ ...f, customer_id: e.target.value })} /></div>
        <div className="w-44"><Select items={types} empty="كل الأنواع" value={f.type_id} onChange={(e) => setF({ ...f, type_id: e.target.value })} /></div>
        <div className="mr-auto inline-flex p-1 gap-1 rounded-ctl bg-card border border-line">
          {[['cards', LayoutGrid, 'بطاقات'], ['table', List, 'جدول']].map(([k, I, l]) => (
            <button key={k} title={l} onClick={() => setMode(k)} className={`h-8 px-2.5 rounded-[calc(var(--r-ctl)-3px)] ${mode === k ? 'bg-raise shadow-sm text-accent' : 'text-muted'}`}><I size={17} /></button>
          ))}
        </div>
      </div>

      <div className={`flex-1 min-h-0 overflow-auto ${mode === 'table' ? 'box' : '-mx-2 px-2'}`}>
        {list?.length === 0 && <div className="box"><Empty icon={Truck} text="لا توجد آليات مطابقة" action={<button className="btn" onClick={() => setEdit({})}>تسجيل آلية</button>} /></div>}
        {mode === 'cards' && groups.map(([owner, ms]) => (
          <section key={owner} className="mb-4">
            <h3 className="font-bold mb-3 flex items-center gap-2">{owner}<span className="tag bg-soft text-accent">{ms.length} آلية</span></h3>
            <div className="grid grid-cols-[repeat(auto-fill,minmax(250px,1fr))] gap-3">
              {ms.map((m) => {
                const n = daysTo(m.next_service);
                return (
                  <article key={m.id} className="box p-3 flex flex-col gap-3 group transition hover:-translate-y-0.5">
                    <button onClick={() => setView(m.id)} className="text-right"><MachineThumb m={m} /></button>
                    <div className="px-1">
                      <div className="flex items-start justify-between gap-2">
                        <button onClick={() => setView(m.id)} className="font-bold text-right leading-snug hover:text-accent">{m.name}</button>
                        {m.code && <span className="tag bg-raise border border-line num shrink-0">{m.code}</span>}
                      </div>
                      <div className="text-[12.5px] text-muted mt-0.5">{[m.type_name, m.brand, [m.model, m.year].filter(Boolean).join(' / ')].filter(Boolean).join(' · ')}</div>
                      <dl className="grid grid-cols-2 gap-x-3 gap-y-1 mt-2 text-[12.5px]">
                        {[['الشاصي', m.serial], ['اللوحة', m.plate], ['آخر صيانة', dmy(m.last_service)], ['أوامر الصيانة', m.jobs_count], ['مجموع كلف الصيانة', money(m.jobs_total), 1]].map(([k, v, wide]) => (
                          <div key={k} className={`min-w-0 truncate ${wide ? 'col-span-2' : ''}`}><dt className="text-muted inline">{k}: </dt><dd className="inline font-medium num">{v || '—'}</dd></div>
                        ))}
                      </dl>
                      {m.next_service && <div className={`tag mt-2 ${n < 0 ? 'bg-bad/12 text-bad' : n <= 7 ? 'bg-warn/15 text-warn' : 'bg-good/12 text-good'}`}>الصيانة القادمة {dmy(m.next_service)}</div>}
                    </div>
                    <div className="flex gap-1 border-t border-line pt-2 mt-auto">
                      <button className="btn btn-ghost btn-sm flex-1 justify-center" onClick={() => setView(m.id)}><History size={15} />السجل</button>
                      <button className="can-edit btn btn-ghost btn-sm" title="تعديل" onClick={() => setEdit(m)}><Pencil size={15} /></button>
                      <button className="can-del btn btn-ghost btn-sm text-bad" title="حذف" onClick={() => del(m)}><Trash2 size={15} /></button>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        ))}
        {mode === 'table' && list?.length > 0 && (
          <table className="grid-t">
            <thead><tr><th>رقم الآلية</th><th>الآلية</th><th>النوع</th><th>العائدية</th><th>الموديل</th><th>الصيانة القادمة</th><th>أوامر الصيانة</th><th /></tr></thead>
            <tbody>{list.map((m) => (
              <tr key={m.id} className="cursor-pointer" onDoubleClick={() => setView(m.id)}>
                <td className="num text-muted">{m.code}</td>
                <td className="font-medium" onClick={() => setView(m.id)}>{m.name}</td>
                <td>{m.type_name}</td><td>{m.customer}</td>
                <td className="num">{[m.model, m.year].filter(Boolean).join(' / ')}</td>
                <td className="num">{dmy(m.next_service)}</td>
                <td className="num">{m.jobs_count} <span className="text-muted">· {money(m.jobs_total)}</span></td>
                <td className="text-left whitespace-nowrap">
                  <button className="can-edit btn btn-ghost btn-sm" onClick={() => setEdit(m)}><Pencil size={15} /></button>
                  <button className="can-del btn btn-ghost btn-sm text-bad" onClick={() => del(m)}><Trash2 size={15} /></button>
                </td>
              </tr>))}</tbody>
          </table>
        )}
      </div>
      {edit && <MachineForm item={edit} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); reload(); refresh(); }} />}
      {view && <MachineHistory id={view} onClose={() => setView(null)} />}
    </Page>
  );
}

export function MachineForm({ item, onClose, onSaved }) {
  const { types, customers } = useData();
  const { say } = useUI();
  const [m, setM] = useState({ ...item });
  const [more, setMore] = useState(false);
  const set = (k) => (e) => setM({ ...m, [k]: e.target.value });
  const save = () => {
    if (!m.name?.trim()) return say('اكتب اسم الآلية', true);
    if (!+m.type_id) return say('اختر نوع الآلية', true);
    if (!+m.customer_id) return say('اختر عائدية الآلية', true);
    const { type_name, customer, jobs_count, jobs_total, ...clean } = m;
    call('machine_save', { item: { ...clean, type_id: +m.type_id, customer_id: +m.customer_id, year: +m.year || null, hours: +m.hours || 0, interval_days: +m.interval_days || 0 } })
      .then((id) => { say('حُفظت بيانات الآلية'); onSaved(id); }).catch((e) => say(e, true));
  };
  return (
    <Modal title={item.id ? 'تعديل بيانات الآلية' : 'إضافة آلية'} onClose={onClose} wide
      footer={<><button className="can-edit btn btn-main" onClick={save}>حفظ</button><button className="btn btn-x" onClick={onClose}>إلغاء</button></>}>
      <div className="flex gap-3">
        <label className="w-56 shrink-0 h-44 rounded-box border border-dashed border-line grid place-items-center cursor-pointer overflow-hidden bg-raise hover:border-accent relative">
          {m.image ? <img src={m.image} alt="" className="w-full h-full object-cover" /> : <span className="flex flex-col items-center gap-1.5 text-muted text-[13px]"><ImagePlus size={24} />صورة الآلية</span>}
          {m.image && <button type="button" className="absolute top-2 left-2 tag bg-raise border border-line text-bad" onClick={(e) => { e.preventDefault(); setM({ ...m, image: '' }); }}>إزالة</button>}
          <input type="file" accept="image/*" hidden onChange={(e) => readImage(e.target.files[0], 900).then((image) => setM((o) => ({ ...o, image }))).catch(() => {})} />
        </label>
        <div className="flex-1 grid grid-cols-2 gap-3 content-start">
          <Field label="اسم الآلية *"><Input autoFocus value={m.name} onChange={set('name')} placeholder="مثال: شفل كوماتسو WA470" /></Field>
          <Field label="نوع الآلية *"><Select items={types} empty="— اختر —" value={m.type_id} onChange={set('type_id')} /></Field>
          <Field label="رقم الآلية"><Input value={m.code} onChange={set('code')} /></Field>
          <Field label="عائدية الآلية *"><Select items={customers} empty="— اختر الزبون أو المالك —" value={m.customer_id} onChange={set('customer_id')} /></Field>
        </div>
      </div>
      <button className="text-accent text-[13.5px] mt-4" onClick={() => setMore(!more)}>{more ? 'إخفاء البيانات الإضافية' : 'بيانات إضافية (اختيارية)'}</button>
      {more && (
        <div className="grid grid-cols-3 gap-3 mt-3">
          <Field label="الشركة المصنعة"><Input value={m.brand} onChange={set('brand')} /></Field>
          <Field label="الموديل"><Input value={m.model} onChange={set('model')} /></Field>
          <Field label="سنة الصنع"><Input type="number" value={m.year} onChange={set('year')} /></Field>
          <Field label="رقم الشاصي / المحرك"><Input value={m.serial} onChange={set('serial')} /></Field>
          <Field label="رقم اللوحة"><Input value={m.plate} onChange={set('plate')} /></Field>
          <Field label="الصيانة الدورية كل (يوم)"><Input type="number" value={m.interval_days} onChange={set('interval_days')} /></Field>
          <Field label="الصيانة القادمة"><Input type="date" value={m.next_service} onChange={set('next_service')} /></Field>
          <Field label="ملاحظات" className="col-span-2"><Input value={m.notes} onChange={set('notes')} /></Field>
        </div>
      )}
    </Modal>
  );
}

/* ---------- السجل التاريخي للآلية ---------- */

function MachineHistory({ id, onClose }) {
  const { go, settings, workshops } = useData();
  const [d] = useLoad(() => call('machine_get', { id }), [id]);
  const [tab, setTab] = useState('log');
  const [open, setOpen] = useState({});
  if (!d) return null;
  const m = d.machine;
  const events = [
    ...d.jobs.map((j) => ({ k: `j${j.id}`, type: 'job', date: j.date_in, no: j.no, total: j.total, profit: j.profit, paid: j.paid, title: j.complaint || 'أمر صيانة', x: j })),
    ...d.invoices.map((v) => ({ k: `v${v.id}`, type: v.kind, date: v.date, no: v.no, total: v.total, profit: v.profit, paid: v.paid, title: v.kind === 'quote' ? 'عرض أسعار' : v.kind === 'return' ? `راجع ${v.ref_kind === 'job' ? 'صيانة' : 'مواد'}${v.reason ? ' — ' + v.reason : ''}` : 'فاتورة بيع', x: v })),
  ].sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  const sum = (arr, k) => arr.reduce((a, x) => a + (+x[k] || 0), 0);
  const sales = d.invoices.filter((v) => v.kind === 'sale');
  const rets = d.invoices.filter((v) => v.kind === 'return');
  const stats = [['أوامر الصيانة', d.jobs.length], ['كلف الصيانة', money(sum(d.jobs, 'total') - sum(rets.filter((r) => r.ref_kind === 'job'), 'total'))],
    ['فواتير البيع', money(sum(sales, 'total') - sum(rets.filter((r) => r.ref_kind !== 'job'), 'total'))],
    ['صافي الربح', money(sum(d.jobs, 'profit') + sum(sales, 'profit') - sum(rets, 'profit'))],
    ['غير المسدد', money(sum(d.jobs, 'total') + sum(sales, 'total') - sum(d.jobs, 'paid') - sum(sales, 'paid') - sum(rets, 'total') + sum(rets, 'paid'))]];
  const info = [['النوع', m.type_name], ['العائدية', m.customer], ['رقم الآلية', m.code], ['الشركة المصنعة', m.brand], ['الموديل / السنة', [m.model, m.year].filter(Boolean).join(' / ')],
    ['الشاصي', m.serial], ['اللوحة', m.plate], ['آخر صيانة', dmy(m.last_service)], ['الصيانة القادمة', dmy(m.next_service)]];

  const wl = (w, date, ret) => (!ret && w ? <WarrantyTag w={w} from={date} /> : null);
  const lines = (e) => e.type === 'job'
    ? [...e.x.parts.map((p) => ({ d: p.name, q: qty(p.qty), p: money(p.price), a: money(p.qty * p.price), w: wl(p.warranty, e.date) })),
      ...e.x.labor.map((l) => ({ d: l.work || 'أجور عمل', q: '', p: '', a: money(l.amount), w: wl(l.warranty, e.date) }))]
    : e.x.items.map((i) => ({ d: [i.name, i.origin].filter(Boolean).join(' — '), q: `${qty(i.qty)} ${i.unit || ''}`, p: money(i.price), a: money(i.qty * i.price), w: wl(i.warranty, e.date, e.type !== 'sale') }));

  const print = (pdf) => printDoc(
    <Doc s={settings} title="السجل التاريخي للآلية" date={dmy(new Date().toLocaleDateString('en-CA'))} sign={['المدقق', 'المدير المفوض']} meta={info}
      totals={stats.slice(1).map(([k, v]) => [k, v])}>
      {events.map((e) => (
        <div key={e.k} style={{ marginTop: 12, breakInside: 'avoid' }}>
          <div style={{ fontWeight: 700, borderBottom: '1px solid #ccc', paddingBottom: 3 }}>{dmy(e.date)} — {e.title} — {e.no} — المجموع {money(e.total)}</div>
          {e.type === 'job' && e.x.diagnosis && <div style={{ fontSize: 11.5 }}>التشخيص: {e.x.diagnosis}</div>}
          <Grid cols={[['d', 'التفاصيل'], ['q', 'العدد'], ['p', 'السعر'], ['a', 'المبلغ']]} rows={lines(e).map(({ w, ...r }) => r)} />
        </div>
      ))}
    </Doc>, { pdf: pdf === true, name: `سجل الآلية ${m.code || m.name}` },
  );

  return (
    <Modal onPrint={() => print()} title={`${m.name}${m.code ? ' · ' + m.code : ''}`} onClose={onClose} wide
      footer={<>
        <button className="btn btn-main" onClick={() => go('jobs', { k: Date.now(), new: true, machine_id: m.id, customer_id: m.customer_id })}><Wrench size={16} />أمر صيانة لهذه الآلية</button>
        <button className="btn mr-auto" onClick={() => print()}><Printer size={16} />طباعة السجل</button>
        <button className="btn" onClick={() => print(true)}><FileDown size={16} />PDF</button>
      </>}>
      <div className="flex gap-3 mb-5">
        <div className="w-60 shrink-0"><MachineThumb m={m} h="h-40" /></div>
        <div className="flex-1 grid grid-cols-3 gap-x-6 gap-y-2.5 content-start">
          {info.map(([k, v]) => <div key={k}><div className="lbl !mb-0">{k}</div><div className="font-medium">{v || '—'}</div></div>)}
        </div>
      </div>
      <div className="grid grid-cols-5 gap-3 mb-4">
        {stats.map(([k, v]) => <div key={k} className={`box !shadow-none px-3 py-2 ${k === 'صافي الربح' ? 'can-profit' : ''}`}><div className="lbl !mb-0">{k}</div><div className="font-bold num head">{v}</div></div>)}
      </div>
      <div className="mb-3"><Tabs value={tab} onChange={setTab} items={[['log', `السجل التاريخي (${events.length})`], ['fits', `قطع هذا النوع (${d.fits.length})`]]} /></div>

      {tab === 'log' && (
        <div className="relative pr-5">
          <span className="absolute right-[7px] top-2 bottom-2 w-px bg-line" />
          {events.length === 0 && <p className="text-muted text-center py-8">لا توجد عمليات مسجلة على هذه الآلية بعد</p>}
          {events.map((e) => {
            const on = open[e.k];
            const I = e.type === 'job' ? Wrench : e.type === 'return' ? Undo2 : ReceiptText;
            return (
              <div key={e.k} className="relative mb-3">
                <span className={`absolute -right-5 top-3 w-[15px] h-[15px] rounded-full border-[3px] border-bg ${e.type === 'job' ? 'bg-accent' : e.type === 'return' ? 'bg-bad' : 'bg-good'}`} />
                <div className="box !shadow-none">
                  <button className="w-full flex items-center gap-3 px-4 py-2.5 text-right" onClick={() => setOpen({ ...open, [e.k]: !on })}>
                    <I size={17} className={e.type === 'job' ? 'text-accent' : e.type === 'return' ? 'text-bad' : 'text-good'} />
                    <span className="num text-muted w-24">{dmy(e.date)}</span>
                    <span className="font-semibold flex-1 truncate">{e.title}</span>
                    {workshops.length > 1 && e.x.wsn && <span className="tag bg-raise border border-line text-muted !text-[11.5px]">{e.x.wsn}</span>}
                    <span className="num text-muted text-[12.5px]">{e.no}</span>
                    <span className={`num font-bold w-28 text-left ${e.type === 'return' ? 'text-bad' : ''}`}>{e.type === 'return' ? '−' : ''}{money(e.total)}</span>
                    <ChevronDown size={16} className={`text-muted transition ${on ? 'rotate-180' : ''}`} />
                  </button>
                  {on && (
                    <div className="px-4 pb-3 border-t border-line pt-3 text-[13.5px]">
                      {e.type === 'job' && (e.x.diagnosis || e.x.work_done) && (
                        <div className="grid grid-cols-2 gap-3 mb-3">
                          {e.x.diagnosis && <div><span className="lbl !mb-0">التشخيص</span>{e.x.diagnosis}</div>}
                          {e.x.work_done && <div><span className="lbl !mb-0">الأعمال المنجزة</span>{e.x.work_done}</div>}
                        </div>
                      )}
                      <table className="grid-t">
                        <thead><tr><th>التفاصيل</th><th>العدد</th><th>السعر</th><th>المبلغ</th><th>الضمان</th></tr></thead>
                        <tbody>{lines(e).map((l, i) => <tr key={i}><td>{l.d}</td><td className="num">{l.q}</td><td className="num">{l.p}</td><td className="num font-medium">{l.a}</td><td>{l.w}</td></tr>)}</tbody>
                      </table>
                      <div className="flex gap-6 mt-2 text-muted">
                        <span>المدفوع <b className="text-ink num">{money(e.paid)}</b></span>
                        {e.type === 'sale' || e.type === 'job' ? <span className="can-profit">صافي الربح <b className="text-good num">{money(e.profit)}</b></span> : null}
                        <button className="mr-auto text-accent" onClick={() => go(e.type === 'job' ? 'jobs' : 'sales', { k: Date.now(), open: e.x.id, kind: e.type })}>فتح المستند</button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
      {tab === 'fits' && (
        <div className="box !shadow-none max-h-80 overflow-auto">
          <table className="grid-t">
            <thead><tr><th>الرمز</th><th>القطعة</th><th>سعر البيع</th><th>الرصيد</th></tr></thead>
            <tbody>{d.fits.map((p) => <tr key={p.id}><td className="num text-muted">{p.code}</td><td>{p.name}</td><td className="num">{money(p.price)}</td><td className="num">{qty(p.qty)}</td></tr>)}</tbody>
          </table>
        </div>
      )}
    </Modal>
  );
}
