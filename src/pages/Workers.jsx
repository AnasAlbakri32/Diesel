import { useState } from 'react';
import { Plus, HardHat, Pencil, Trash2, Printer, Wallet } from 'lucide-react';
import { Page, Modal, Field, Input, Empty, Tabs, Phones, phonesText, useLoad, useUI } from '../components/ui.jsx';
import { printDoc, Doc, Grid } from '../components/Print.jsx';
import { call } from '../lib/api.js';
import { money, qty, dmy, today } from '../lib/fmt.js';
import { useData } from '../App.jsx';

// الاستحقاق والمكافأة تزيد ذمة العامل، والصرف والسلفة والخصم تنقصها
export const KINDS = {
  earn: { label: 'استحقاق أجر', sign: 1, cls: 'text-ink' },
  bonus: { label: 'مكافأة', sign: 1, cls: 'text-good' },
  pay: { label: 'صرف أجر', sign: -1, cls: 'text-accent' },
  advance: { label: 'سلفة', sign: -1, cls: 'text-warn' },
  deduct: { label: 'خصم', sign: -1, cls: 'text-bad' },
};
const WAGE = { daily: 'يومي', monthly: 'شهري' };

export default function Workers() {
  const { say, confirm } = useUI();
  const [list, reload] = useLoad(() => call('workers_list'), []);
  const [edit, setEdit] = useState(null);
  const [cur, setCur] = useState(null);
  const sel = list?.find((w) => w.id === cur) ?? list?.[0];
  const due = list?.reduce((a, w) => a + Math.max(0, w.balance), 0) ?? 0;

  const del = async (w) => {
    if (!(await confirm(`حذف العامل «${w.name}» مع كل حركاته؟`))) return;
    call('worker_delete', { id: w.id }).then(() => { setCur(null); reload(); }).catch((e) => say(e, true));
  };

  return (
    <Page title="أجور العمال" sub="العمال وأجورهم اليومية أو الشهرية، الاستحقاقات والسلف والصرف ورصيد كل عامل"
      actions={<button className="can-edit btn btn-main" onClick={() => setEdit({ wage_type: 'daily', active: 1 })}><Plus size={17} />عامل جديد</button>}>
      {list?.length === 0 ? <div className="box"><Empty icon={HardHat} text="لم يُسجَّل أي عامل بعد" action={<button className="btn" onClick={() => setEdit({ wage_type: 'daily', active: 1 })}>تسجيل عامل</button>} /></div> : (
        <div className="flex-1 min-h-0 flex gap-4">
          <aside className="w-80 shrink-0 flex flex-col gap-3 min-h-0">
            <div className="box px-4 py-3 flex items-center gap-3"><Wallet size={20} className="text-accent" />
              <div><div className="lbl !mb-0">مجموع المستحق للعمال</div><div className="font-bold num head">{money(due)}</div></div></div>
            <div className="flex-1 overflow-auto flex flex-col gap-2">
              {list?.map((w) => (
                <button key={w.id} onClick={() => setCur(w.id)}
                  className={`box !shadow-none p-3 text-right flex items-center gap-3 transition ${sel?.id === w.id ? '!border-accent !bg-soft' : 'hover:!border-accent/50'} ${w.active ? '' : 'opacity-60'}`}>
                  <span className="w-10 h-10 shrink-0 rounded-full bg-raise border border-line text-accent grid place-items-center font-bold head">{w.name.trim()[0]}</span>
                  <span className="flex-1 min-w-0">
                    <span className="block font-semibold truncate">{w.name}</span>
                    <span className="block text-[12px] text-muted">{[w.craft, `${WAGE[w.wage_type]} ${money(w.rate)}`].filter(Boolean).join(' · ')}</span>
                  </span>
                  <span className={`num font-bold text-[13.5px] ${w.balance > 0 ? 'text-bad' : 'text-muted'}`}>{money(w.balance)}</span>
                </button>
              ))}
            </div>
          </aside>
          {sel && <Ledger key={sel.id} w={sel} onChanged={reload} onEdit={() => setEdit(sel)} onDelete={() => del(sel)} />}
        </div>
      )}
      {edit && <WorkerForm item={edit} onClose={() => setEdit(null)} onSaved={(id) => { setEdit(null); setCur(id); reload(); }} />}
    </Page>
  );
}

function WorkerForm({ item, onClose, onSaved }) {
  const { say } = useUI();
  const [w, setW] = useState({ ...item });
  const set = (k) => (e) => setW({ ...w, [k]: e.target.value });
  const save = () => {
    if (!w.name?.trim()) return say('اكتب اسم العامل', true);
    const { balance, month_earn, last, ...clean } = w;
    call('worker_save', { item: { ...clean, rate: +w.rate || 0, active: w.active ? 1 : 0 } }).then(onSaved).catch((e) => say(e, true));
  };
  return (
    <Modal title={item.id ? 'تعديل بيانات العامل' : 'عامل جديد'} onClose={onClose}
      footer={<><button className="can-edit btn btn-main" onClick={save}>حفظ</button><button className="btn" onClick={onClose}>إلغاء</button></>}>
      <div className="grid grid-cols-2 gap-4 items-start">
        <Field label="الاسم *" className="col-span-2"><Input autoFocus value={w.name} onChange={set('name')} /></Field>
        <Field label="المهنة"><Input value={w.craft} onChange={set('craft')} placeholder="فني محركات، كهربائي، حداد…" /></Field>
        <Field label="أرقام الهاتف"><Phones value={w.phone} onChange={(phone) => setW({ ...w, phone })} /></Field>
        <Field label="نوع الأجر">
          <select className="ctl" value={w.wage_type} onChange={set('wage_type')}>{Object.entries(WAGE).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
        </Field>
        <Field label={w.wage_type === 'daily' ? 'الأجر اليومي' : 'الراتب الشهري'}><Input type="number" value={w.rate} onChange={set('rate')} /></Field>
        <label className="col-span-2 flex items-center gap-2 cursor-pointer text-[13.5px]">
          <input type="checkbox" className="w-4 h-4 accent-[var(--accent)]" checked={!!w.active} onChange={(e) => setW({ ...w, active: e.target.checked })} />العامل مستمر بالعمل
        </label>
        <Field label="ملاحظات" className="col-span-2"><Input value={w.notes} onChange={set('notes')} /></Field>
      </div>
    </Modal>
  );
}

function Ledger({ w, onChanged, onEdit, onDelete }) {
  const { settings } = useData();
  const { say, confirm } = useUI();
  const [rows, reload] = useLoad(() => call('worker_entries', { id: w.id }), [w.id]);
  const [e, setE] = useState(null);
  const [kind, setKind] = useState('all');
  if (!rows) return null;

  const open = (k) => setE({ worker_id: w.id, date: today(), kind: k, days: k === 'earn' && w.wage_type === 'daily' ? 1 : '', amount: k === 'earn' ? w.rate : '' });
  const save = () => {
    if (!(+e.amount > 0)) return say('اكتب المبلغ', true);
    call('entry_save', { item: { ...e, days: +e.days || null, amount: +e.amount } }).then(() => { setE(null); reload(); onChanged(); }).catch((x) => say(x, true));
  };
  const del = async (r) => {
    if (!(await confirm('حذف هذه الحركة؟'))) return;
    call('entry_delete', { id: r.id }).then(() => { reload(); onChanged(); });
  };
  const shown = kind === 'all' ? rows : rows.filter((r) => (kind === 'earn' ? ['earn', 'bonus'] : ['pay', 'advance', 'deduct']).includes(r.kind));
  const sumK = (ks) => rows.filter((r) => ks.includes(r.kind)).reduce((a, r) => a + r.amount, 0);
  const print = () => printDoc(
    <Doc s={settings} title={`كشف حساب العامل ${w.name}`} date={dmy(today())} sign={['العامل', 'المحاسب', 'المدير المفوض']}
      meta={[['المهنة', w.craft], ['نوع الأجر', WAGE[w.wage_type]], ['الأجر', money(w.rate)]]}
      totals={[['المستحق', money(sumK(['earn', 'bonus']))], ['المصروف والسلف', money(sumK(['pay', 'advance']))], ['الخصومات', money(sumK(['deduct']))], ['الرصيد', money(w.balance), 1]]}>
      <Grid cols={[['d', 'التاريخ'], ['k', 'الحركة'], ['days', 'الأيام'], ['a', 'المبلغ'], ['notes', 'ملاحظات']]}
        rows={[...rows].reverse().map((r) => ({ ...r, d: dmy(r.date), k: KINDS[r.kind]?.label, a: money(r.amount) }))} />
    </Doc>,
  );

  return (
    <section className="flex-1 min-w-0 flex flex-col gap-4">
      <div className="box p-5 flex items-center gap-5">
        <div className="flex-1">
          <h2 className="text-[19px] font-bold">{w.name}</h2>
          <div className="text-muted text-[13px]">{[w.craft, phonesText(w.phone), `أجر ${WAGE[w.wage_type]} ${money(w.rate)}`].filter(Boolean).join(' · ')}</div>
        </div>
        {[['المستحق هذا الشهر', w.month_earn], ['الرصيد المستحق له', w.balance]].map(([k, v]) => (
          <div key={k} className="text-left"><div className="lbl !mb-0">{k}</div><div className={`num font-bold text-[18px] head ${k.includes('الرصيد') && v > 0 ? 'text-bad' : ''}`}>{money(v)}</div></div>
        ))}
        <div className="flex gap-1">
          <button className="btn btn-ghost btn-sm" title="كشف حساب" onClick={print}><Printer size={16} /></button>
          <button className="can-edit btn btn-ghost btn-sm" title="تعديل" onClick={onEdit}><Pencil size={16} /></button>
          <button className="can-del btn btn-ghost btn-sm text-bad" title="حذف" onClick={onDelete}><Trash2 size={16} /></button>
        </div>
      </div>

      <div className="flex items-center gap-2">
        {Object.entries(KINDS).map(([k, v]) => (
          <button key={k} className={`can-edit btn btn-sm ${k === 'earn' ? 'btn-main' : ''}`} onClick={() => open(k)}><Plus size={14} />{v.label}</button>
        ))}
        <span className="mr-auto"><Tabs value={kind} onChange={setKind} items={[['all', 'الكل'], ['earn', 'الاستحقاقات'], ['out', 'المصروف']]} /></span>
      </div>

      <div className="box flex-1 min-h-0 overflow-auto">
        {shown.length === 0 ? <Empty text="لا توجد حركات" /> : (
          <table className="grid-t">
            <thead><tr><th>التاريخ</th><th>الحركة</th><th>الأيام</th><th>المبلغ</th><th>ملاحظات</th><th /></tr></thead>
            <tbody>{shown.map((r) => (
              <tr key={r.id}>
                <td className="num">{dmy(r.date)}</td>
                <td className={KINDS[r.kind]?.cls}>{KINDS[r.kind]?.label}</td>
                <td className="num">{r.days ? qty(r.days) : ''}</td>
                <td className="num font-semibold">{KINDS[r.kind]?.sign < 0 ? '−' : ''}{money(r.amount)}</td>
                <td className="text-muted">{r.notes}</td>
                <td className="text-left whitespace-nowrap">
                  <button className="can-edit btn btn-ghost btn-sm" onClick={() => setE(r)}><Pencil size={14} /></button>
                  <button className="can-del btn btn-ghost btn-sm text-bad" onClick={() => del(r)}><Trash2 size={14} /></button>
                </td>
              </tr>))}</tbody>
          </table>
        )}
      </div>

      {e && (
        <Modal title={KINDS[e.kind].label} onClose={() => setE(null)}
          footer={<><button className="can-edit btn btn-main" onClick={save}>حفظ</button><button className="btn" onClick={() => setE(null)}>إلغاء</button></>}>
          <div className="grid grid-cols-2 gap-4">
            <Field label="التاريخ"><Input type="date" value={e.date} onChange={(x) => setE({ ...e, date: x.target.value })} /></Field>
            <Field label="نوع الحركة">
              <select className="ctl" value={e.kind} onChange={(x) => setE({ ...e, kind: x.target.value })}>{Object.entries(KINDS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</select>
            </Field>
            {e.kind === 'earn' && w.wage_type === 'daily' && (
              <Field label={`عدد أيام العمل × ${money(w.rate)}`}>
                <Input type="number" value={e.days} onChange={(x) => setE({ ...e, days: x.target.value, amount: (+x.target.value || 0) * w.rate })} />
              </Field>
            )}
            <Field label="المبلغ"><Input type="number" value={e.amount} onChange={(x) => setE({ ...e, amount: x.target.value })} /></Field>
            <Field label="ملاحظات" className="col-span-2"><Input value={e.notes} onChange={(x) => setE({ ...e, notes: x.target.value })} placeholder={e.kind === 'earn' ? 'مثال: أسبوع 1 – 7 كانون الأول' : ''} /></Field>
          </div>
        </Modal>
      )}
    </section>
  );
}
