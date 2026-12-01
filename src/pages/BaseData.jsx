import { useState } from 'react';
import { Plus, Pencil, Trash2, Check, X, Building2, ArrowLeftRight } from 'lucide-react';
import { Page, Tabs, Modal, Field, Input, Area, SearchBox, Phones, phonesText, useUI } from '../components/ui.jsx';
import { call } from '../lib/api.js';
import { money } from '../lib/fmt.js';
import { useData } from '../App.jsx';

export default function BaseData({ arg }) {
  const [tab, setTab] = useState(arg?.tab || 'machine_types');
  return (
    <Page title="البيانات الأساسية" sub="بيانات مشتركة تستخدمها كل الورش: أنواع الآليات وأصناف القطع والزبائن"
      actions={<Tabs value={tab} onChange={setTab} items={[['machine_types', 'أنواع الآليات'], ['part_categories', 'أصناف القطع'], ['customers', 'الزبائن والمالكون']]} />}>
      {tab === 'customers' ? <Customers /> : <Lookup key={tab} table={tab === 'workshops' ? 'machine_types' : tab} />}
    </Page>
  );
}

/** إدارة الورش (تُعرض في الإعدادات) */
export function Workshops() {
  const { workshops, ws, refresh, useWs } = useData();
  const { say, confirm } = useUI();
  const [edit, setEdit] = useState(null);
  const save = () => {
    if (!edit.name?.trim()) return say('اكتب اسم الورشة', true);
    const { jobs, invoices, workers, ...item } = edit;
    call('workshop_save', { item }).then(() => { setEdit(null); refresh(); say('حُفظت بيانات الورشة'); }).catch((e) => say(e, true));
  };
  const del = async (w) => {
    if (!(await confirm(`حذف الورشة «${w.name}»؟`))) return;
    call('workshop_delete', { id: w.id }).then(async () => { if (w.id === ws.id) await useWs(workshops.find((x) => x.id !== w.id).id); else refresh(); }).catch((e) => say(e, true));
  };
  return (
    <>
      <div className="flex items-center gap-3">
        <p className="text-muted text-[13.5px]">كل ورشة لها أوامر صيانتها وفواتيرها وعمالها وترقيمها وتصميم فواتيرها، وتشترك الورش في الآليات وقطع الغيار والزبائن.</p>
        <button className="can-edit btn btn-main mr-auto" onClick={() => setEdit({})}><Plus size={17} />ورشة جديدة</button>
      </div>
      <div className="grid grid-cols-[repeat(auto-fill,minmax(300px,1fr))] gap-3 content-start overflow-auto">
        {workshops.map((w) => (
          <article key={w.id} className={`box p-4 flex flex-col gap-3 ${w.id === ws.id ? '!border-accent' : ''}`}>
            <div className="flex items-center gap-3">
              {w.logo ? <img src={w.logo} alt="" className="w-11 h-11 rounded-ctl object-cover" /> : <span className="w-11 h-11 rounded-ctl bg-soft text-accent grid place-items-center"><Building2 size={21} /></span>}
              <div className="flex-1 min-w-0"><div className="font-bold truncate">{w.name}</div><div className="text-[12.5px] text-muted truncate">{w.address || '—'}</div></div>
              {w.id === ws.id && <span className="tag bg-accent text-accent-ink">الحالية</span>}
            </div>
            <div className="text-[13px] num text-muted" dir="ltr" style={{ textAlign: 'right' }}>{phonesText(w.phone) || '—'}</div>
            <div className="grid grid-cols-3 gap-2 text-center">
              {[['أوامر صيانة', w.jobs], ['فواتير', w.invoices], ['عمال', w.workers]].map(([k, v]) => <div key={k} className="rounded-ctl bg-raise border border-line py-1.5"><div className="font-bold num">{v}</div><div className="text-[11.5px] text-muted">{k}</div></div>)}
            </div>
            <div className="flex gap-1 border-t border-line pt-2">
              {w.id !== ws.id && <button className="btn btn-sm flex-1 justify-center" onClick={() => useWs(w.id)}><ArrowLeftRight size={14} />الانتقال إليها</button>}
              <button className="can-edit btn btn-ghost btn-sm" onClick={() => setEdit(w)}><Pencil size={15} /></button>
              <button className="can-del btn btn-ghost btn-sm text-bad" onClick={() => del(w)}><Trash2 size={15} /></button>
            </div>
          </article>
        ))}
      </div>
      {edit && (
        <Modal title={edit.id ? 'تعديل بيانات الورشة' : 'ورشة جديدة'} onClose={() => setEdit(null)}
          footer={<><button className="can-edit btn btn-main" onClick={save}>حفظ</button><button className="btn btn-x" onClick={() => setEdit(null)}>إلغاء</button></>}>
          <div className="grid grid-cols-2 gap-3 items-start">
            <Field label="اسم الورشة *" className="col-span-2"><Input autoFocus value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} /></Field>
            <Field label="أرقام الهاتف"><Phones value={edit.phone} onChange={(phone) => setEdit({ ...edit, phone })} /></Field>
            <Field label="العنوان"><Input value={edit.address} onChange={(e) => setEdit({ ...edit, address: e.target.value })} /></Field>
            <Field label="اسم المدير المفوض"><Input value={edit.manager} onChange={(e) => setEdit({ ...edit, manager: e.target.value })} /></Field>
            <Field label="الرقم الضريبي"><Input value={edit.tax_no} onChange={(e) => setEdit({ ...edit, tax_no: e.target.value })} /></Field>
          </div>
          <p className="text-[12.5px] text-muted mt-3">الشعار وصور الهوية الضريبية تُضاف من صفحة الإعدادات بعد الانتقال إلى الورشة.</p>
        </Modal>
      )}
    </>
  );
}

function Lookup({ table }) {
  const data = useData();
  const { say, confirm } = useUI();
  const list = table === 'machine_types' ? data.types : data.cats;
  const [name, setName] = useState('');
  const [edit, setEdit] = useState(null);
  const unit = table === 'machine_types' ? 'آلية' : 'قطعة';

  const save = (item) => call('lookup_save', { table, item }).then(() => { setName(''); setEdit(null); data.refresh(); }).catch((e) => say(e, true));
  const del = async (x) => {
    if (!(await confirm(`حذف «${x.name}»؟${x.used ? ` سيصبح ${x.used} ${unit} بدون تصنيف.` : ''}`))) return;
    call('lookup_delete', { table, id: x.id }).then(data.refresh).catch((e) => say(e, true));
  };

  return (
    <div className="box p-4 max-w-2xl">
      <form className="flex gap-2 mb-4" onSubmit={(e) => { e.preventDefault(); name.trim() && save({ name }); }}>
        <input className="ctl" value={name} onChange={(e) => setName(e.target.value)}
          placeholder={table === 'machine_types' ? 'نوع جديد، مثل: حفارة، شفل، كريدر، رافعة شوكية' : 'صنف جديد، مثل: فلاتر، هيدروليك، كهربائيات'} />
        <button className="can-edit btn btn-main"><Plus size={17} />إضافة</button>
      </form>
      <ul className="flex flex-col">
        {list.length === 0 && <li className="text-muted text-center py-8">القائمة فارغة</li>}
        {list.map((x) => (
          <li key={x.id} className="flex items-center gap-3 py-2 border-b border-line/60 last:border-0">
            {edit?.id === x.id ? (
              <>
                <input className="ctl !h-9" autoFocus value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} onKeyDown={(e) => e.key === 'Enter' && save(edit)} />
                <button className="btn btn-sm" onClick={() => save(edit)}><Check size={15} /></button>
                <button className="btn btn-ghost btn-sm" onClick={() => setEdit(null)}><X size={15} /></button>
              </>
            ) : (
              <>
                <span className="flex-1 font-medium">{x.name}</span>
                <span className="text-muted text-[13px] num">{x.used} {unit}</span>
                <button className="can-edit btn btn-ghost btn-sm" onClick={() => setEdit(x)}><Pencil size={15} /></button>
                <button className="can-del btn btn-ghost btn-sm text-bad" onClick={() => del(x)}><Trash2 size={15} /></button>
              </>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

function Customers() {
  const { customers, refresh } = useData();
  const { say, confirm } = useUI();
  const [q, setQ] = useState('');
  const [edit, setEdit] = useState(null);
  const shown = customers.filter((c) => !q || c.name.includes(q) || (c.phone || '').includes(q));
  const set = (k) => (e) => setEdit({ ...edit, [k]: e.target.value });
  const save = () => {
    if (!edit.name?.trim()) return say('اكتب الاسم', true);
    call('customer_save', { item: edit }).then(() => { setEdit(null); refresh(); say('حُفظت البيانات'); }).catch((e) => say(e, true));
  };
  const del = async (c) => {
    if (!(await confirm(`حذف «${c.name}»؟ تبقى آلياته وفواتيره محفوظة بدون ربط.`))) return;
    call('customer_delete', { id: c.id }).then(refresh).catch((e) => say(e, true));
  };
  return (
    <>
      <div className="flex gap-3">
        <SearchBox value={q} onChange={setQ} placeholder="الاسم أو الهاتف" />
        <button className="can-edit btn btn-main mr-auto" onClick={() => setEdit({})}><Plus size={17} />زبون جديد</button>
      </div>
      <div className="box flex-1 min-h-0 overflow-auto">
        <table className="grid-t">
          <thead><tr><th>الاسم</th><th>الهاتف</th><th>العنوان</th><th>الآليات</th><th>الذمة المتبقية</th><th /></tr></thead>
          <tbody>
            {shown.map((c) => (
              <tr key={c.id} onDoubleClick={() => setEdit(c)}>
                <td className="font-medium">{c.name}</td><td className="num" dir="ltr" style={{ textAlign: 'right' }}>{phonesText(c.phone)}</td><td className="text-muted">{c.address}</td>
                <td className="num">{c.machines}</td><td className={`num ${c.due > 0 ? 'text-bad font-semibold' : 'text-muted'}`}>{money(c.due)}</td>
                <td className="text-left whitespace-nowrap">
                  <button className="can-edit btn btn-ghost btn-sm" onClick={() => setEdit(c)}><Pencil size={15} /></button>
                  <button className="can-del btn btn-ghost btn-sm text-bad" onClick={() => del(c)}><Trash2 size={15} /></button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {edit && (
        <Modal title={edit.id ? 'تعديل بيانات الزبون' : 'زبون جديد'} onClose={() => setEdit(null)}
          footer={<><button className="can-edit btn btn-main" onClick={save}>حفظ</button><button className="btn btn-x" onClick={() => setEdit(null)}>إلغاء</button></>}>
          <div className="grid grid-cols-2 gap-3 items-start">
            <Field label="الاسم *" className="col-span-2"><Input autoFocus value={edit.name} onChange={set('name')} /></Field>
            <Field label="أرقام الهاتف"><Phones value={edit.phone} onChange={(phone) => setEdit({ ...edit, phone })} /></Field>
            <Field label="العنوان"><Input value={edit.address} onChange={set('address')} /></Field>
            <Field label="ملاحظات" className="col-span-2"><Area rows={2} value={edit.notes} onChange={set('notes')} /></Field>
          </div>
        </Modal>
      )}
    </>
  );
}
