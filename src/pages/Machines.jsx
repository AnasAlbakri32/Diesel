import { useState } from 'react';
import { Plus, Truck, Pencil, Trash2, Wrench } from 'lucide-react';
import { Page, SearchBox, Select, Modal, Field, Input, Area, Empty, Tabs, useLoad, useUI } from '../components/ui.jsx';
import { call } from '../lib/api.js';
import { money, qty, dmy, daysTo } from '../lib/fmt.js';
import { useData } from '../App.jsx';

export default function Machines({ arg }) {
  const { types, refresh } = useData();
  const { say, confirm } = useUI();
  const [f, setF] = useState({ q: '', type_id: '' });
  const [list, reload] = useLoad(() => call('machines_list', { f: { ...f, type_id: +f.type_id || 0 } }), [f.q, f.type_id]);
  const [edit, setEdit] = useState(null);
  const [view, setView] = useState(arg?.open ?? null);

  const del = async (m) => {
    if (!(await confirm(`حذف الآلية «${m.name}»؟ ستبقى أوامر الصيانة السابقة محفوظة بدون ربط.`))) return;
    await call('machine_delete', { id: m.id }).then(() => { say('حُذفت الآلية'); reload(); }).catch((e) => say(e, true));
  };

  return (
    <Page title="الآليات والمعدات" sub="سجل كل آلية مع نوعها ورقمها وعائديتها"
      actions={<button className="btn btn-main" onClick={() => setEdit({})}><Plus size={17} />آلية جديدة</button>}>
      <div className="flex gap-3">
        <SearchBox value={f.q} onChange={(q) => setF({ ...f, q })} placeholder="الاسم، الرقم، الشاصي، اللوحة، العائدية" />
        <div className="w-52"><Select items={types} empty="كل الأنواع" value={f.type_id} onChange={(e) => setF({ ...f, type_id: e.target.value })} /></div>
      </div>
      <div className="box flex-1 min-h-0 overflow-auto">
        {list?.length === 0 ? <Empty icon={Truck} text="لا توجد آليات مطابقة" action={<button className="btn" onClick={() => setEdit({})}>تسجيل آلية</button>} /> : (
          <table className="grid-t">
            <thead><tr><th>رقم الآلية</th><th>الآلية</th><th>النوع</th><th>العائدية</th><th>الموديل</th><th>الصيانة القادمة</th><th>أوامر الصيانة</th><th /></tr></thead>
            <tbody>
              {list?.map((m) => {
                const n = daysTo(m.next_service);
                return (
                  <tr key={m.id} className="cursor-pointer" onDoubleClick={() => setView(m.id)}>
                    <td className="num text-muted">{m.code}</td>
                    <td className="font-medium" onClick={() => setView(m.id)}>{m.name}<div className="text-[12px] text-muted font-normal">{[m.brand, m.serial].filter(Boolean).join(' · ')}</div></td>
                    <td>{m.type_name || <span className="text-muted">غير مصنف</span>}</td>
                    <td>{m.customer || <span className="text-muted">—</span>}</td>
                    <td className="num">{[m.model, m.year].filter(Boolean).join(' / ')}</td>
                    <td>{m.next_service && <span className={`tag ${n < 0 ? 'bg-bad/12 text-bad' : n <= 7 ? 'bg-warn/15 text-warn' : 'bg-card text-muted'}`}>{dmy(m.next_service)}</span>}</td>
                    <td className="num">{m.jobs_count} <span className="text-muted">· {money(m.jobs_total)}</span></td>
                    <td className="text-left whitespace-nowrap">
                      <button className="btn btn-ghost btn-sm" title="تعديل" onClick={() => setEdit(m)}><Pencil size={15} /></button>
                      <button className="btn btn-ghost btn-sm text-bad" title="حذف" onClick={() => del(m)}><Trash2 size={15} /></button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
      {edit && <MachineForm item={edit} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); reload(); refresh(); }} />}
      {view && <MachineCard id={view} onClose={() => setView(null)} />}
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
    call('machine_save', { item: { ...m, type_id: +m.type_id, customer_id: +m.customer_id, year: +m.year || null, hours: +m.hours || 0, interval_days: +m.interval_days || 0 } })
      .then((id) => { say('حُفظت بيانات الآلية'); onSaved(id); }).catch((e) => say(e, true));
  };
  return (
    <Modal title={item.id ? 'تعديل بيانات الآلية' : 'إضافة آلية'} onClose={onClose} wide
      footer={<><button className="btn btn-main" onClick={save}>حفظ</button><button className="btn" onClick={onClose}>إلغاء</button></>}>
      <div className="grid grid-cols-2 gap-4">
        <Field label="اسم الآلية *"><Input autoFocus value={m.name} onChange={set('name')} placeholder="مثال: شفل كوماتسو WA470" /></Field>
        <Field label="نوع الآلية *"><Select items={types} empty="— اختر —" value={m.type_id} onChange={set('type_id')} /></Field>
        <Field label="رقم الآلية"><Input value={m.code} onChange={set('code')} /></Field>
        <Field label="عائدية الآلية *"><Select items={customers} empty="— اختر الزبون أو المالك —" value={m.customer_id} onChange={set('customer_id')} /></Field>
      </div>
      <button className="text-accent text-[13.5px] mt-4" onClick={() => setMore(!more)}>{more ? 'إخفاء البيانات الإضافية' : 'بيانات إضافية (اختيارية)'}</button>
      {more && (
        <div className="grid grid-cols-3 gap-4 mt-3">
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

function MachineCard({ id, onClose }) {
  const { go } = useData();
  const [d] = useLoad(() => call('machine_get', { id }), [id]);
  const [tab, setTab] = useState('jobs');
  if (!d) return null;
  const m = d.machine;
  const info = [['النوع', m.type_name], ['العائدية', m.customer], ['الشركة / الموديل', [m.brand, m.model, m.year].filter(Boolean).join(' ')],
    ['الشاصي', m.serial], ['اللوحة', m.plate], ['آخر صيانة', dmy(m.last_service)], ['الصيانة القادمة', dmy(m.next_service)]];
  return (
    <Modal title={`${m.name}${m.code ? ' · ' + m.code : ''}`} onClose={onClose} wide
      footer={<button className="btn btn-main" onClick={() => go('jobs', { k: Date.now(), new: true, machine_id: m.id, customer_id: m.customer_id })}><Wrench size={16} />أمر صيانة لهذه الآلية</button>}>
      <div className="grid grid-cols-4 gap-x-6 gap-y-3 mb-5">
        {info.map(([k, v]) => <div key={k}><div className="lbl !mb-0">{k}</div><div className="font-medium">{v || '—'}</div></div>)}
      </div>
      <div className="flex items-center justify-between mb-3">
        <Tabs value={tab} onChange={setTab} items={[['jobs', `سجل الصيانة (${d.jobs.length})`], ['parts', 'القطع المصروفة'], ['fits', `قطع هذا النوع (${d.fits.length})`]]} />
        <span className="text-muted">مجموع كلف الصيانة <b className="text-ink num">{money(m.jobs_total)}</b></span>
      </div>
      <div className="box !shadow-none max-h-80 overflow-auto">
        <table className="grid-t">
          {tab === 'jobs' && <>
            <thead><tr><th>الأمر</th><th>تاريخ التصليح</th><th>العطل</th><th>القطع</th><th>كلفة التصليح</th><th>الإجمالي</th></tr></thead>
            <tbody>{d.jobs.map((j) => (
              <tr key={j.id} className="cursor-pointer" onClick={() => go('jobs', { k: Date.now(), open: j.id })}>
                <td className="num">{j.no}</td><td className="num">{dmy(j.date_in)}</td><td>{j.complaint}</td>
                <td className="num">{money(j.parts_total)}</td><td className="num">{money(j.labor_total)}</td><td className="num font-semibold">{money(j.total)}</td>
              </tr>))}</tbody></>}
          {tab === 'parts' && <>
            <thead><tr><th>الرمز</th><th>القطعة</th><th>الكمية</th><th>المبلغ</th><th>آخر صرف</th></tr></thead>
            <tbody>{d.parts.map((p, i) => (
              <tr key={i}><td className="num text-muted">{p.code}</td><td>{p.name}</td><td className="num">{qty(p.qty)}</td><td className="num">{money(p.amount)}</td><td className="num">{dmy(p.last)}</td></tr>))}</tbody></>}
          {tab === 'fits' && <>
            <thead><tr><th>الرمز</th><th>القطعة</th><th>سعر البيع</th><th>الرصيد</th></tr></thead>
            <tbody>{d.fits.map((p) => (
              <tr key={p.id}><td className="num text-muted">{p.code}</td><td>{p.name}</td><td className="num">{money(p.price)}</td><td className="num">{qty(p.qty)}</td></tr>))}</tbody></>}
        </table>
      </div>
    </Modal>
  );
}
