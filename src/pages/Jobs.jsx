import { useState } from 'react';
import { Plus, Wrench, Printer, Trash2, UserRound, Truck, ChevronRight, Phone, Undo2, Search, X, Hammer, ShieldCheck, FileDown } from 'lucide-react';
import { Page, SearchBox, Modal, Field, Input, Area, Empty, Tabs, Phones, phonesOf, phonesText, useLoad, useUI } from '../components/ui.jsx';
import { WarrantyInput } from '../components/Warranty.jsx';
import { ReturnEditor } from '../components/Returns.jsx';
import { wText } from '../lib/warranty.js';
import { MachineForm, MachineThumb } from './Machines.jsx';
import { printInvoice } from '../components/Print.jsx';
import { call } from '../lib/api.js';
import { money, dmy, today, machineLine } from '../lib/fmt.js';
import { useData } from '../App.jsx';

export default function Jobs({ arg }) {
  const [q, setQ] = useState('');
  const [pay, setPay] = useState('all');
  const [all, reload] = useLoad(() => call('jobs_list', { f: { q } }), [q]);
  // المسددة بالكامل: لا متبقٍ عليها بعد المدفوع والراجع؛ وغيرها مطلوبة
  const list = all?.filter((j) => pay === 'all' || (pay === 'due' ? j.due > 0.005 : j.due <= 0.005));
  const [open, setOpen] = useState(arg?.open ? { id: arg.open } : arg?.new ? { customer_id: arg.customer_id, machine_id: arg.machine_id } : null);

  return (
    <Page title="أوامر الصيانة" sub="اختر الزبون ثم آليته، وسجّل العطل وأعمال التصليح وضمانها"
      actions={<button className="can-edit btn btn-main" onClick={() => setOpen({})}><Plus size={17} />أمر صيانة جديد</button>}>
      <div className="flex gap-3 items-center">
        <Tabs value={pay} onChange={setPay} items={[['all', `الكل (${all?.length ?? 0})`], ['due', `المطلوبة (${all?.filter((j) => j.due > 0.005).length ?? 0})`], ['paid', `المسددة (${all?.filter((j) => j.due <= 0.005).length ?? 0})`]]} />
        <SearchBox value={q} onChange={setQ} placeholder="رقم الأمر، الزبون، الآلية، العطل" />
      </div>
      <div className="box flex-1 min-h-0 overflow-auto">
        {list?.length === 0 ? <Empty icon={Wrench} text="لا توجد أوامر صيانة" action={<button className="btn" onClick={() => setOpen({})}>فتح أمر صيانة</button>} /> : (
          <table className="grid-t">
            <thead><tr><th>رقم الأمر</th><th>تاريخ التصليح</th><th>الزبون / المالك</th><th>الآلية</th><th>النوع</th><th>العطل</th><th>الإجمالي</th><th className="can-profit">صافي الربح</th><th>المتبقي</th></tr></thead>
            <tbody>
              {list?.map((j) => (
                <tr key={j.id} className="cursor-pointer" onClick={() => setOpen({ id: j.id })}>
                  <td className="num font-medium">{j.no}</td>
                  <td className="num">{dmy(j.date_in)}</td>
                  <td>{j.customer || '—'}</td>
                  <td>{j.machine || '—'}<span className="text-muted text-[12px] mr-1">{j.machine_code}</span></td>
                  <td className="text-muted">{j.type_name}</td>
                  <td className="max-w-64 truncate">{j.complaint}</td>
                  <td className="num font-semibold">{money(j.total)}</td>
                  <td className={`can-profit num ${j.profit < 0 ? 'text-bad' : 'text-good'}`}>{money(j.profit)}</td>
                  <td className="num">{j.due > 0.005 ? <span className="text-bad font-semibold">{money(j.due)}</span> : <span className="tag bg-good/12 text-good">مسددة</span>}</td>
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

/* ---------- اختيار الزبون ثم الآلية ---------- */

export function PickCustomer({ onPick, cash }) {
  const { customers, refresh } = useData();
  const { say } = useUI();
  const [q, setQ] = useState('');
  const [add, setAdd] = useState(null);
  const shown = customers.filter((c) => !q || c.name.includes(q) || (c.phone || '').includes(q));
  const save = () => {
    if (!add.name?.trim()) return say('اكتب الاسم', true);
    call('customer_save', { item: add }).then(async (id) => { await refresh(); onPick({ ...add, id }); }).catch((e) => say(e, true));
  };
  return (
    <div className="flex flex-col gap-3">
      <div className="flex gap-3">
        <SearchBox value={q} onChange={setQ} placeholder="ابحث بالاسم أو الهاتف" />
        <button className="can-edit btn mr-auto" onClick={() => setAdd({})}><Plus size={16} />زبون جديد</button>
      </div>
      {shown.length === 0 && !cash && <Empty icon={UserRound} text="لا يوجد زبائن مطابقون" />}
      <div className="grid grid-cols-3 gap-3">
        {cash && !q && (
          <button onClick={() => onPick({ id: null, name: 'زبون نقدي' })} className="box !shadow-none p-4 text-right flex items-start gap-3 border-dashed transition hover:!border-accent hover:!bg-soft">
            <span className="w-10 h-10 shrink-0 rounded-full border border-dashed border-line text-muted grid place-items-center"><UserRound size={18} /></span>
            <span><span className="block font-semibold">زبون نقدي</span><span className="block text-[12.5px] text-muted">بدون تسجيل اسم</span></span>
          </button>
        )}
        {shown.map((c) => (
          <button key={c.id} onClick={() => onPick(c)} className="box !shadow-none p-4 text-right flex items-start gap-3 transition hover:!border-accent hover:!bg-soft">
            <span className="w-10 h-10 shrink-0 rounded-full bg-soft text-accent grid place-items-center font-bold head">{c.name.trim()[0]}</span>
            <span className="min-w-0">
              <span className="block font-semibold truncate">{c.name}</span>
              <span className="block text-[12.5px] text-muted">{c.machines} آلية{c.phone && <> · <span className="num">{phonesOf(c.phone)[0]}</span></>}</span>
            </span>
          </button>
        ))}
      </div>
      {add && (
        <Modal title="زبون جديد" onClose={() => setAdd(null)}
          footer={<><button className="can-edit btn btn-main" onClick={save}>حفظ ومتابعة</button><button className="btn btn-x" onClick={() => setAdd(null)}>إلغاء</button></>}>
          <div className="grid grid-cols-2 gap-3">
            <Field label="الاسم *" className="col-span-2"><Input autoFocus value={add.name} onChange={(e) => setAdd({ ...add, name: e.target.value })} /></Field>
            <Field label="أرقام الهاتف"><Phones value={add.phone} onChange={(phone) => setAdd({ ...add, phone })} /></Field>
            <Field label="العنوان"><Input value={add.address} onChange={(e) => setAdd({ ...add, address: e.target.value })} /></Field>
          </div>
        </Modal>
      )}
    </div>
  );
}

export function PickMachine({ customer, onPick, onBack, optional, optTitle = 'بدون آلية', optNote = 'فاتورة غير مرتبطة بآلية محددة' }) {
  const [list, reload] = useLoad(() => call('machines_list', { f: { customer_id: customer.id } }), [customer.id]);
  const [add, setAdd] = useState(false);
  if (!list) return null;
  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center gap-3">
        <button className="btn btn-ghost btn-sm" onClick={onBack}><ChevronRight size={16} />تغيير الزبون</button>
        <span className="text-muted">آليات <b className="text-ink">{customer.name}</b></span>
        <button className="can-edit btn mr-auto" onClick={() => setAdd(true)}><Plus size={16} />إضافة آلية لهذا الزبون</button>
      </div>
      {list.length === 0 && !optional && <Empty icon={Truck} text="لا توجد آليات مسجلة باسم هذا الزبون" />}
      <div className="grid grid-cols-3 gap-3">
        {optional && (
          <button onClick={() => onPick({ id: null, name: '' })} className="box !shadow-none p-3 text-right flex flex-col items-center justify-center gap-2 min-h-44 border-dashed transition hover:!border-accent hover:!bg-soft">
            <Truck size={26} className="text-muted" /><span className="font-semibold">{optTitle}</span><span className="text-[12.5px] text-muted">{optNote}</span>
          </button>
        )}
        {list.map((m) => (
          <button key={m.id} onClick={() => onPick(m)} className="box !shadow-none p-3 text-right flex flex-col gap-2 transition hover:!border-accent hover:!bg-soft">
            <MachineThumb m={m} h="h-28" />
            <span className="min-w-0 px-1">
              <span className="block font-semibold truncate">{m.name}</span>
              <span className="block text-[12.5px] text-muted">{m.type_name || 'غير مصنف'}{m.code && <> · رقم <span className="num">{m.code}</span></>}</span>
              <span className="block text-[12px] text-muted">{m.jobs_count} أمر صيانة سابق</span>
            </span>
          </button>
        ))}
      </div>
      {add && <MachineForm item={{ customer_id: customer.id }} onClose={() => setAdd(false)}
        onSaved={async (id) => { setAdd(false); const l = await reload(); const m = l?.find((x) => x.id === id); m && onPick(m); }} />}
    </div>
  );
}

/* ---------- محرر أمر الصيانة ---------- */

const blankLabor = () => ({ work: '', amount: '', warranty: '' });

function JobEditor({ init, onClose, onSaved }) {
  const { settings, customers } = useData();
  const { say, confirm } = useUI();
  const [cust, setCust] = useState(init.customer_id ? customers.find((c) => c.id === +init.customer_id) : null);
  const [mach, setMach] = useState(null);
  const [j, setJ] = useState(null);
  const [parts, setParts] = useState([]);
  const [labor, setLabor] = useState([blankLabor()]);
  const [rets, setRets] = useState([]);
  const [over, setOver] = useState(false);
  const [ret, setRet] = useState(false);

  useLoad(async () => {
    if (init.id) {
      const d = await call('job_get', { id: init.id });
      const ms = await call('machines_list', { f: {} });
      setJ(d.job); setParts(d.parts); setRets(d.returns || []); setLabor(d.labor.length ? d.labor : [blankLabor()]);
      setMach(ms.find((m) => m.id === d.job.machine_id) ?? { name: d.job.machine, code: d.job.machine_code, serial: d.job.machine_serial, type_name: d.job.type_name });
      setCust({ id: d.job.customer_id, name: d.job.customer, phone: d.job.phone });
      return;
    }
    setJ({ date_in: today(), discount: 0, paid: 0 });
    if (init.machine_id) setMach((await call('machines_list', { f: {} })).find((m) => m.id === +init.machine_id));
  }, [init.id]);
  if (!j) return null;

  const step = !j.id && !cust ? 'customer' : !j.id && !mach ? 'machine' : 'form';
  if (step !== 'form') {
    return (
      <Modal title={step === 'customer' ? 'أمر صيانة جديد — اختر الزبون أو المالك' : 'أمر صيانة جديد — اختر الآلية'} onClose={onClose} wide>
        {step === 'customer'
          ? <PickCustomer onPick={setCust} />
          : <PickMachine customer={cust} onPick={setMach} onBack={() => setCust(null)} />}
      </Modal>
    );
  }

  const set = (k) => (e) => setJ({ ...j, [k]: e.target.value });
  // القطع المصروفة في الأوامر القديمة تبقى محفوظة كما هي، والأوامر الجديدة لأجور العمل فقط
  const pt = parts.reduce((s, x) => s + x.qty * x.price, 0);
  const lt = labor.reduce((s, x) => s + (+x.amount || 0), 0);
  const total = pt + lt - (+j.discount || 0);
  const updL = (i, k, v) => setLabor(labor.map((x, n) => (n === i ? { ...x, [k]: v } : x)));
  const addWork = (w) => {
    if (labor.some((l) => (l.work || '').trim() === w.work)) return say('هذا العمل مضاف مسبقاً', true);
    const blank = labor.findIndex((l) => !l.work?.trim() && !+l.amount);
    const row = { work: w.work, amount: w.amount || '', warranty: w.warranty || '' };
    setLabor(blank >= 0 ? labor.map((l, n) => (n === blank ? row : l)) : [...labor, row]);
  };
  const drop = (e) => { e.preventDefault(); setOver(false); try { addWork(JSON.parse(e.dataTransfer.getData('text/work'))); } catch {} };
  const docData = (x) => ({ title: 'أمر صيانة', no: x.no, date: dmy(x.date_in), iso: x.date_in, customer: x.customer, address: x.address, phone: phonesText(x.phone), machine: x.machine,
    items: x.parts, labor: x.labor, discount: x.discount, paid: x.paid, notes: x.notes });

  const save = (andPrint) => {
    const job = { ...j, customer_id: cust?.id ?? null, machine_id: mach?.id ?? j.machine_id, status: 'done', discount: +j.discount || 0, paid: +j.paid || 0 };
    call('job_save', { job, parts, labor: labor.map((l) => ({ ...l, work: (l.work || '').trim(), amount: +l.amount || 0 })) })
      .then(async (id) => {
        say(j.id ? 'حُفظت التعديلات' : 'سُجّل أمر الصيانة');
        // «حفظ وطباعة»: يُطبع الأمر بعد حفظه برقمه النهائي
        if (andPrint === true) {
          const x = await call('job_get', { id });
          await printInvoice(settings, docData({ ...x.job, machine: machineLine({ type_name: x.job.type_name, name: x.job.machine, code: x.job.machine_code, serial: x.job.machine_serial }), parts: x.parts, labor: x.labor }),
            { onNotes: (n) => call('doc_notes', { kind: 'job', id, notes: n }) });
        }
        onSaved();
      }).catch((e) => say(e, true));
  };
  const del = async () => {
    if (!(await confirm(`حذف أمر الصيانة ${j.no}؟`))) return;
    call('job_delete', { id: j.id }).then(() => { say('حُذف أمر الصيانة'); onSaved(); }).catch((e) => say(e, true));
  };
  const print = (pdf) => printInvoice(settings, docData({ ...j, customer: cust?.name, address: cust?.address, phone: cust?.phone, parts, labor,
    machine: mach && machineLine(mach) }),
  { pdf: pdf === true, onNotes: (n) => call('doc_notes', { kind: 'job', id: j.id, notes: n }).then(() => setJ((o) => ({ ...o, notes: n }))) }).catch((e) => say(e, true));
  // أجور العمل ربح صافٍ
  const profit = lt + parts.reduce((a, x) => a + x.qty * (x.price - (x.cost || 0)), 0) - (+j.discount || 0);

  return (
    <Modal title={j.id ? `أمر الصيانة ${j.no}` : 'أمر صيانة جديد'} onClose={onClose} xl
      footer={<>
        <button className="can-edit btn btn-main" onClick={save}>حفظ</button>
        <button className="can-edit btn" onClick={() => save(true)}><Printer size={16} />حفظ وطباعة</button>
        {j.id && <><button className="btn" onClick={() => print()}><Printer size={16} />طباعة</button>
          <button className="btn" onClick={() => print(true)}><FileDown size={16} />PDF</button>
          <button className="can-edit btn" onClick={() => setRet(true)}><Undo2 size={16} />راجع</button>
          <button className="can-del btn btn-ghost text-bad" onClick={del}><Trash2 size={16} />حذف</button></>}
        <button className="btn btn-x" onClick={onClose}>إغلاق</button>
      </>}>
      <div className="box !shadow-none p-3 flex items-center gap-6 mb-3 shrink-0">
        <div className="flex items-center gap-3">
          <UserRound size={20} className="text-accent" />
          <div><div className="lbl !mb-0">الزبون / المالك</div><div className="font-semibold">{cust?.name || '—'}</div></div>
        </div>
        <div className="flex items-center gap-3">
          <Truck size={20} className="text-accent" />
          <div><div className="lbl !mb-0">الآلية</div><div className="font-semibold">{mach?.name} <span className="text-muted font-normal text-[13px]">{mach?.type_name}{mach?.code && ` · رقم ${mach.code}`}</span></div></div>
        </div>
        {cust?.phone && <span className="text-muted text-[13px] flex items-center gap-1.5"><Phone size={14} /><span className="num" dir="ltr">{phonesText(cust.phone)}</span></span>}
        {!j.id && <button className="btn btn-sm" onClick={() => setMach(null)}>تغيير الآلية</button>}
        {rets.length > 0 && <span className="tag bg-bad/10 text-bad"><Undo2 size={13} />عليه راجع: {rets.map((r) => r.no).join('، ')}</span>}
        <Field label="تاريخ التصليح / الصيانة" className="w-44 mr-auto"><Input type="date" value={j.date_in} onChange={set('date_in')} autoFocus={!j.id} /></Field>
      </div>

      <div className="flex-1 min-h-0 flex gap-3">
        <section className="w-[34%] shrink-0 flex flex-col min-h-0">
          <h3 className="font-bold mb-2 flex items-center gap-2 flex-wrap">أوصاف العمل{mach?.type_name && <span className="tag bg-soft text-accent">{mach.type_name}</span>}
            <span className="text-muted font-normal text-[12.5px]">انقر على البطاقة أو اسحبها إلى الأجور</span></h3>
          <Works key={mach?.type_id ?? 0} typeId={mach?.type_id} typeName={mach?.type_name} onAdd={addWork} used={labor.map((l) => (l.work || '').trim())} />
        </section>
        <section className="flex-1 min-w-0 flex flex-col gap-3 min-h-0 overflow-auto pl-1">
          <div className="grid grid-cols-2 gap-3">
            <Field label="العطل" className="col-span-2"><Input value={j.complaint} onChange={set('complaint')} /></Field>
            <Field label="التشخيص الفني"><Area rows={2} value={j.diagnosis} onChange={set('diagnosis')} /></Field>
            <Field label="الأعمال المنجزة"><Area rows={2} value={j.work_done} onChange={set('work_done')} /></Field>
          </div>

          <section className={`rounded-box transition ${over ? 'ring-2 ring-accent ring-offset-4 ring-offset-bg' : ''}`}
            onDragOver={(e) => { if (e.dataTransfer.types.includes('text/work')) { e.preventDefault(); setOver(true); } }}
            onDragLeave={(e) => !e.currentTarget.contains(e.relatedTarget) && setOver(false)} onDrop={drop}>
            <div className="flex items-center justify-between mb-2">
              <h3 className="font-bold">أجور العمل</h3>
              <button className="can-edit btn btn-sm" onClick={() => setLabor([...labor, blankLabor()])}><Plus size={15} />سطر جديد</button>
            </div>
            <div className="box !shadow-none overflow-hidden">
              <table className="grid-t table-fixed">
                <thead><tr><th>وصف العمل</th><th className="w-40">الضمان</th><th className="w-40">كلفة التصليح</th><th className="w-10" /></tr></thead>
                <tbody>{labor.map((l, i) => (
                  <tr key={i}>
                    <td><input className="ctl !h-8" value={l.work ?? ''} onChange={(e) => updL(i, 'work', e.target.value)} placeholder="اكتب وصفاً جديداً أو اختر بطاقة" /></td>
                    <td><WarrantyInput small value={l.warranty} onChange={(v) => updL(i, 'warranty', v)} /></td>
                    <td><input className="ctl !h-8 num" type="number" value={l.amount ?? ''} onChange={(e) => updL(i, 'amount', e.target.value)} /></td>
                    <td><button className="can-del btn btn-ghost btn-sm !px-1.5 text-bad" onClick={() => setLabor(labor.filter((_, n) => n !== i))}><Trash2 size={15} /></button></td>
                  </tr>))}</tbody>
              </table>
            </div>
            {over && <div className="mt-2 h-12 rounded-box border-2 border-dashed border-accent grid place-items-center text-accent font-semibold">أفلت العمل هنا لإضافته</div>}
          </section>

          {parts.length > 0 && (
            <div className="box !shadow-none p-3 text-[13px]">
              <div className="lbl">قطع مصروفة مسجلة في هذا الأمر سابقاً (تبقى ضمن الأمر)</div>
              {parts.map((p, i) => <div key={i} className="flex justify-between"><span>{p.name} × {p.qty}</span><span className="num">{money(p.qty * p.price)}</span></div>)}
            </div>
          )}

          <Field label="ملاحظات"><Input value={j.notes} onChange={set('notes')} placeholder="تُطبع أسفل أمر الصيانة" /></Field>

          <div className="flex items-end gap-3 justify-between box !shadow-none p-4 mt-auto">
            <div className="flex gap-3">
              <Field label="الخصم" className="w-32"><Input type="number" value={j.discount} onChange={set('discount')} /></Field>
              <Field label="المبلغ المدفوع" className="w-36"><Input type="number" value={j.paid} onChange={set('paid')} /></Field>
            </div>
            <div className="flex gap-6 text-left">
              <div className="can-profit"><div className="lbl !mb-0">صافي الربح</div><div className={`num font-semibold ${profit < 0 ? 'text-bad' : 'text-good'}`}>{money(profit)}</div></div>
              <div><div className="lbl !mb-0">المتبقي</div><div className="num font-semibold">{money(total - (+j.paid || 0))}</div></div>
              <div><div className="lbl !mb-0">الإجمالي</div><div className="num font-bold text-[20px] text-accent head">{money(total)}</div></div>
            </div>
          </div>
        </section>
      </div>
      {ret && <ReturnEditor init={{ ref_kind: 'job', ref_id: j.id }} onClose={() => setRet(false)} onSaved={() => { setRet(false); onSaved(); }} />}
    </Modal>
  );
}

/** بطاقات أوصاف العمل المحفوظة تلقائياً من الأوامر السابقة، دون تكرار */
function Works({ onAdd, used, typeId, typeName }) {
  const { say, confirm } = useUI();
  // لكل نوع آلية أوصاف عمله الخاصة فلا تختلط أعمال الحفارات بأعمال الشفلات مثلاً
  const [list, reload] = useLoad(() => call('works_list', { typeId: typeId || null }), [typeId]);
  const [q, setQ] = useState('');
  const shown = (list ?? []).filter((w) => !q || w.work.includes(q));
  const del = async (e, w) => {
    e.stopPropagation();
    if (!(await confirm(`حذف بطاقة «${w.work}»؟ لن تتأثر الأوامر المسجلة.`))) return;
    call('work_delete', { id: w.id }).then(reload).catch((x) => say(x, true));
  };
  return (
    <div className="flex flex-col gap-2.5 min-h-0 h-full">
      <div className="relative">
        <Search size={16} className="absolute top-1/2 -translate-y-1/2 right-3 text-muted" />
        <input className="ctl pr-9" placeholder="ابحث في أوصاف العمل" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      <div className="flex-1 min-h-0 overflow-auto grid grid-cols-[repeat(auto-fill,minmax(150px,1fr))] gap-2 content-start pl-1">
        {list?.length === 0 && <p className="col-span-full text-center text-muted text-[13px] py-10 leading-6">تُحفظ أوصاف عمل {typeName ? `«${typeName}»` : 'هذه الآليات'} هنا تلقائياً عند حفظ أوامر الصيانة، لتختارها في المرات القادمة.</p>}
        {list?.length > 0 && shown.length === 0 && <p className="col-span-full text-center text-muted py-8">لا توجد أوصاف مطابقة</p>}
        {shown.map((w) => {
          const on = used.includes(w.work);
          return (
            <div key={w.id} role="button" tabIndex={0} draggable onClick={() => onAdd(w)} onKeyDown={(e) => e.key === 'Enter' && onAdd(w)}
              onDragStart={(e) => { e.dataTransfer.setData('text/work', JSON.stringify(w)); e.dataTransfer.effectAllowed = 'copy'; }}
              className={`group box !shadow-none p-2.5 text-right flex flex-col gap-1 cursor-grab active:cursor-grabbing transition hover:!border-accent hover:-translate-y-0.5 relative ${on ? '!border-accent !bg-soft' : ''}`}>
              <button className="can-del absolute top-1.5 left-1.5 opacity-0 group-hover:opacity-100 text-muted hover:text-bad" title="حذف البطاقة" onClick={(e) => del(e, w)}><X size={14} /></button>
              <span className="flex items-start gap-1.5"><Hammer size={14} className="text-accent shrink-0 mt-1" /><span className="font-semibold text-[13px] leading-snug line-clamp-2 pl-3">{w.work}</span></span>
              <span className="flex items-center justify-between gap-1 mt-auto">
                <span className="num font-bold text-accent text-[13px]">{money(w.amount)}</span>
                {w.warranty && <span className="tag bg-good/12 text-good !text-[10.5px] !px-1.5"><ShieldCheck size={11} />{wText(w.warranty)}</span>}
              </span>
              <span className="text-[11px] text-muted">استُخدم {w.uses} مرة</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
