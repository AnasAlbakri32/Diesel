import { useState } from 'react';
import { Plus, Wrench, Printer, Trash2 } from 'lucide-react';
import { Page, SearchBox, Modal, Field, Input, Area, Empty, Tabs, useLoad, useUI } from '../components/ui.jsx';
import Items from '../components/Items.jsx';
import { printDoc, Doc, Grid } from '../components/Print.jsx';
import { call } from '../lib/api.js';
import { money, qty, dmy, today, STATUS } from '../lib/fmt.js';
import { useData } from '../App.jsx';

export default function Jobs({ arg }) {
  const [f, setF] = useState({ q: '', status: '' });
  const [list, reload] = useLoad(() => call('jobs_list', { f }), [f.q, f.status]);
  const [open, setOpen] = useState(arg?.open ? { id: arg.open } : arg?.new ? { machine_id: arg.machine_id } : null);

  return (
    <Page title="أوامر الصيانة" sub="استلام الآلية، تشخيص العطل، القطع المصروفة وأجور العمل"
      actions={<button className="btn btn-main" onClick={() => setOpen({})}><Plus size={17} />أمر صيانة جديد</button>}>
      <div className="flex gap-3 items-center">
        <SearchBox value={f.q} onChange={(q) => setF({ ...f, q })} placeholder="رقم الأمر، الآلية، المالك، العطل" />
        <Tabs value={f.status} onChange={(status) => setF({ ...f, status })} items={[['', 'الكل'], ['open', 'مفتوحة'], ['work', 'قيد العمل'], ['done', 'منجزة']]} />
      </div>
      <div className="box flex-1 min-h-0 overflow-auto">
        {list?.length === 0 ? <Empty icon={Wrench} text="لا توجد أوامر صيانة" action={<button className="btn" onClick={() => setOpen({})}>فتح أمر صيانة</button>} /> : (
          <table className="grid-t">
            <thead><tr><th>الرقم</th><th>تاريخ الدخول</th><th>الآلية</th><th>النوع</th><th>المالك</th><th>العطل</th><th>الحالة</th><th>الإجمالي</th><th>المتبقي</th></tr></thead>
            <tbody>
              {list?.map((j) => (
                <tr key={j.id} className="cursor-pointer" onClick={() => setOpen({ id: j.id })}>
                  <td className="num font-medium">{j.no}</td>
                  <td className="num">{dmy(j.date_in)}</td>
                  <td>{j.machine || '—'}<span className="text-muted text-[12px] mr-1">{j.machine_code}</span></td>
                  <td className="text-muted">{j.type_name}</td>
                  <td>{j.customer || <span className="text-muted">الورشة</span>}</td>
                  <td className="max-w-64 truncate">{j.complaint}</td>
                  <td><span className={`tag ${STATUS[j.status]?.cls}`}>{STATUS[j.status]?.label}</span></td>
                  <td className="num font-semibold">{money(j.total)}</td>
                  <td className={`num ${j.total - j.paid > 0 ? 'text-bad' : 'text-muted'}`}>{money(j.total - j.paid)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
      {open && <JobEditor init={open} onClose={() => setOpen(null)} onSaved={() => { setOpen(null); reload(); }} />}
    </Page>
  );
}

const blankLabor = () => ({ work: '', technician: '', hours: '', amount: '' });

function JobEditor({ init, onClose, onSaved }) {
  const { settings } = useData();
  const { say, confirm } = useUI();
  const [machines] = useLoad(() => call('machines_list', { f: {} }), []);
  const [j, setJ] = useState(null);
  const [parts, setParts] = useState([]);
  const [labor, setLabor] = useState([blankLabor()]);

  useLoad(async () => {
    if (!init.id) return setJ({ date_in: today(), status: 'open', machine_id: init.machine_id ?? '', discount: 0, paid: 0 });
    const d = await call('job_get', { id: init.id });
    setJ(d.job); setParts(d.parts); setLabor(d.labor.length ? d.labor : [blankLabor()]);
  }, [init.id]);
  if (!j || !machines) return null;

  const set = (k) => (e) => setJ({ ...j, [k]: e.target.value });
  const mach = machines.find((m) => m.id === +j.machine_id);
  const pt = parts.reduce((s, x) => s + x.qty * x.price, 0);
  const lt = labor.reduce((s, x) => s + (+x.amount || 0), 0);
  const total = pt + lt - (+j.discount || 0);
  const updL = (i, k, v) => setLabor(labor.map((x, n) => (n === i ? { ...x, [k]: v } : x)));

  const save = () => {
    if (!j.machine_id) return say('اختر الآلية', true);
    const job = { ...j, machine_id: +j.machine_id, discount: +j.discount || 0, paid: +j.paid || 0, hours: +j.hours || null,
      date_out: j.status === 'done' && !j.date_out ? today() : j.date_out };
    call('job_save', { job, parts, labor: labor.map((l) => ({ ...l, hours: +l.hours || 0, amount: +l.amount || 0 })) })
      .then(() => { say(j.id ? 'حُفظت التعديلات' : 'سُجّل أمر الصيانة'); onSaved(); }).catch((e) => say(e, true));
  };
  const del = async () => {
    if (!(await confirm(`حذف أمر الصيانة ${j.no}؟ ستُعاد القطع المصروفة إلى المخزون.`))) return;
    call('job_delete', { id: j.id }).then(() => { say('حُذف أمر الصيانة'); onSaved(); }).catch((e) => say(e, true));
  };
  const print = () => printDoc(
    <Doc s={settings} title="بطاقة صيانة" no={j.no} date={dmy(j.date_in)} sign={['الفني المسؤول', 'المستلم', 'مدير الورشة']}
      meta={[['الآلية', mach?.name], ['النوع', mach?.type_name], ['الرمز', mach?.code], ['المالك', mach?.customer], ['الشاصي', mach?.serial], ['ساعات التشغيل', j.hours],
        ['الحالة', STATUS[j.status]?.label], ['تاريخ الإنجاز', dmy(j.date_out)], ['العطل', j.complaint]]}
      totals={[['القطع', money(pt)], ['الأجور', money(lt)], ...(+j.discount ? [['الخصم', money(j.discount)]] : []), ['الإجمالي', money(total), 1], ['المدفوع', money(j.paid)], ['المتبقي', money(total - j.paid)]]}>
      {j.diagnosis && <p><b>التشخيص: </b>{j.diagnosis}</p>}
      {j.work_done && <p><b>الأعمال المنجزة: </b>{j.work_done}</p>}
      {parts.length > 0 && <><h4 style={{ margin: '10px 0 6px' }}>قطع الغيار</h4>
        <Grid cols={[['i', 'ت'], ['code', 'الرمز'], ['name', 'القطعة'], ['q', 'الكمية'], ['p', 'السعر'], ['a', 'المبلغ']]}
          rows={parts.map((x, i) => ({ ...x, i: i + 1, q: qty(x.qty), p: money(x.price), a: money(x.qty * x.price) }))} /></>}
      {lt > 0 && <><h4 style={{ margin: '12px 0 6px' }}>أجور العمل</h4>
        <Grid cols={[['i', 'ت'], ['work', 'العمل'], ['technician', 'الفني'], ['hours', 'الساعات'], ['a', 'الأجر']]}
          rows={labor.filter((l) => +l.amount).map((l, i) => ({ ...l, i: i + 1, a: money(l.amount) }))} /></>}
    </Doc>,
  );

  return (
    <Modal title={j.id ? `أمر الصيانة ${j.no}` : 'أمر صيانة جديد'} onClose={onClose} wide
      footer={<>
        <button className="btn btn-main" onClick={save}>حفظ</button>
        <button className="btn" onClick={onClose}>إغلاق</button>
        {j.id && <><button className="btn mr-auto" onClick={print}><Printer size={16} />طباعة البطاقة</button>
          <button className="btn btn-ghost text-bad" onClick={del}><Trash2 size={16} />حذف</button></>}
      </>}>
      <div className="flex flex-col gap-5">
        <div className="grid grid-cols-4 gap-4">
          <Field label="الآلية *" className="col-span-2">
            <select className="ctl" value={j.machine_id ?? ''} onChange={set('machine_id')} autoFocus={!j.id}>
              <option value="">— اختر الآلية —</option>
              {machines.map((m) => <option key={m.id} value={m.id}>{[m.code, m.name, m.customer && `(${m.customer})`].filter(Boolean).join(' ')}</option>)}
            </select>
          </Field>
          <Field label="تاريخ الدخول"><Input type="date" value={j.date_in} onChange={set('date_in')} /></Field>
          <Field label="الحالة">
            <select className="ctl" value={j.status} onChange={set('status')}>
              {Object.entries(STATUS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
            </select>
          </Field>
          <Field label="العطل كما أفاد السائق / المالك" className="col-span-2"><Input value={j.complaint} onChange={set('complaint')} /></Field>
          <Field label="عداد الساعات عند الدخول"><Input type="number" value={j.hours} onChange={set('hours')} /></Field>
          <Field label="تاريخ الإنجاز"><Input type="date" value={j.date_out} onChange={set('date_out')} /></Field>
          <Field label="التشخيص الفني" className="col-span-2"><Area rows={2} value={j.diagnosis} onChange={set('diagnosis')} /></Field>
          <Field label="الأعمال المنجزة" className="col-span-2"><Area rows={2} value={j.work_done} onChange={set('work_done')} /></Field>
        </div>

        <section>
          <h3 className="font-bold mb-2">قطع الغيار المصروفة {mach?.type_name && <span className="text-muted font-normal text-[13px]">· تظهر قطع «{mach.type_name}» أولاً</span>}</h3>
          <Items items={parts} onChange={setParts} typeId={mach?.type_id} />
        </section>

        <section>
          <div className="flex items-center justify-between mb-2">
            <h3 className="font-bold">أجور العمل</h3>
            <button className="btn btn-sm" onClick={() => setLabor([...labor, blankLabor()])}><Plus size={15} />سطر أجور</button>
          </div>
          <div className="box !shadow-none overflow-hidden">
            <table className="grid-t">
              <thead><tr><th>وصف العمل</th><th className="w-48">الفني</th><th className="w-28">الساعات</th><th className="w-36">الأجر</th><th className="w-10" /></tr></thead>
              <tbody>{labor.map((l, i) => (
                <tr key={i}>
                  <td><input className="ctl !h-8" value={l.work ?? ''} onChange={(e) => updL(i, 'work', e.target.value)} placeholder="مثال: فتح وتنظيف البخاخات" /></td>
                  <td><input className="ctl !h-8" value={l.technician ?? ''} onChange={(e) => updL(i, 'technician', e.target.value)} /></td>
                  <td><input className="ctl !h-8 num" type="number" value={l.hours ?? ''} onChange={(e) => updL(i, 'hours', e.target.value)} /></td>
                  <td><input className="ctl !h-8 num" type="number" value={l.amount ?? ''} onChange={(e) => updL(i, 'amount', e.target.value)} /></td>
                  <td><button className="btn btn-ghost btn-sm !px-1.5 text-bad" onClick={() => setLabor(labor.filter((_, n) => n !== i))}><Trash2 size={15} /></button></td>
                </tr>))}</tbody>
            </table>
          </div>
        </section>

        <div className="flex items-end gap-4 justify-between box !shadow-none p-4">
          <div className="flex gap-4">
            <Field label="الخصم" className="w-36"><Input type="number" value={j.discount} onChange={set('discount')} /></Field>
            <Field label="المبلغ المدفوع" className="w-40"><Input type="number" value={j.paid} onChange={set('paid')} /></Field>
          </div>
          <div className="flex gap-8 text-left">
            {[['القطع', pt], ['الأجور', lt], ['المتبقي', total - (+j.paid || 0)]].map(([k, v]) => <div key={k}><div className="lbl !mb-0">{k}</div><div className="num font-semibold">{money(v)}</div></div>)}
            <div><div className="lbl !mb-0">الإجمالي</div><div className="num font-bold text-[20px] text-accent head">{money(total)}</div></div>
          </div>
        </div>
      </div>
    </Modal>
  );
}
