import { useState } from 'react';
import { Plus, Pencil, Trash2, Wallet } from 'lucide-react';
import { Page, Modal, Field, Input, Empty, SearchBox, useLoad, useUI } from '../components/ui.jsx';
import { call } from '../lib/api.js';
import { money, dmy, today, monthStart } from '../lib/fmt.js';

const SUGGEST = ['إيجار', 'كهرباء', 'مولدة', 'ماء', 'وقود', 'نقل', 'ضيافة', 'صيانة عدد', 'قرطاسية', 'متفرقة'];

export default function Expenses() {
  const { say, confirm } = useUI();
  const [f, setF] = useState({ from: monthStart(), to: today(), q: '' });
  const [d, reload] = useLoad(() => call('expenses_list', { f }), [f.from, f.to, f.q]);
  const [edit, setEdit] = useState(null);
  const rows = d?.rows ?? [];
  const total = rows.reduce((a, r) => a + r.amount, 0);
  const byCat = Object.entries(rows.reduce((a, r) => ((a[r.category || 'متفرقة'] = (a[r.category || 'متفرقة'] || 0) + r.amount), a), {})).sort((a, b) => b[1] - a[1]);

  const save = () => {
    if (!(+edit.amount > 0)) return say('اكتب المبلغ', true);
    call('expense_save', { item: { ...edit, amount: +edit.amount } }).then(() => { setEdit(null); reload(); say('حُفظ المصروف'); }).catch((e) => say(e, true));
  };
  const del = async (r) => {
    if (!(await confirm('حذف هذا المصروف؟'))) return;
    call('expense_delete', { id: r.id }).then(reload).catch((e) => say(e, true));
  };
  const cats = [...new Set([...(d?.categories ?? []).map((c) => c.name), ...SUGGEST])];

  return (
    <Page title="المصاريف" sub="مصاريف تشغيل الورشة: الإيجار والكهرباء والوقود وغيرها، وتدخل في حساب صافي الربح"
      actions={<button className="can-edit btn btn-main" onClick={() => setEdit({ date: today(), category: '' })}><Plus size={17} />مصروف جديد</button>}>
      <div className="flex gap-3 items-end">
        <SearchBox value={f.q} onChange={(q) => setF({ ...f, q })} placeholder="الصنف أو البيان" />
        <Field label="من" className="w-40"><Input type="date" value={f.from} onChange={(e) => setF({ ...f, from: e.target.value })} /></Field>
        <Field label="إلى" className="w-40"><Input type="date" value={f.to} onChange={(e) => setF({ ...f, to: e.target.value })} /></Field>
        <div className="mr-auto box !shadow-none px-4 py-2 text-left"><div className="lbl !mb-0">مجموع المصاريف</div><div className="font-bold num text-[18px] head">{money(total)}</div></div>
      </div>
      <div className="flex-1 min-h-0 flex gap-3">
        <div className="box flex-1 min-w-0 overflow-auto">
          {rows.length === 0 ? <Empty icon={Wallet} text="لا توجد مصاريف ضمن الفترة" /> : (
            <table className="grid-t">
              <thead><tr><th>التاريخ</th><th>الصنف</th><th>البيان</th><th>المبلغ</th><th /></tr></thead>
              <tbody>{rows.map((r) => (
                <tr key={r.id}>
                  <td className="num">{dmy(r.date)}</td>
                  <td><span className="tag bg-soft text-accent">{r.category || 'متفرقة'}</span></td>
                  <td>{r.description}</td>
                  <td className="num font-semibold">{money(r.amount)}</td>
                  <td className="text-left whitespace-nowrap">
                    <button className="can-edit btn btn-ghost btn-sm" onClick={() => setEdit(r)}><Pencil size={14} /></button>
                    <button className="can-del btn btn-ghost btn-sm text-bad" onClick={() => del(r)}><Trash2 size={14} /></button>
                  </td>
                </tr>))}</tbody>
            </table>
          )}
        </div>
        <aside className="w-72 shrink-0 box p-4 overflow-auto">
          <h3 className="font-bold mb-3">حسب الصنف</h3>
          {byCat.length === 0 && <p className="text-muted text-[13px]">—</p>}
          {byCat.map(([c, v]) => (
            <div key={c} className="mb-3">
              <div className="flex justify-between text-[13.5px]"><span>{c}</span><span className="num font-semibold">{money(v)}</span></div>
              <div className="h-2 rounded-full bg-line mt-1 overflow-hidden"><div className="h-full bg-accent rounded-full" style={{ width: `${(v / total) * 100}%` }} /></div>
            </div>
          ))}
        </aside>
      </div>
      {edit && (
        <Modal title={edit.id ? 'تعديل مصروف' : 'مصروف جديد'} onClose={() => setEdit(null)}
          footer={<><button className="can-edit btn btn-main" onClick={save}>حفظ</button><button className="btn btn-x" onClick={() => setEdit(null)}>إلغاء</button></>}>
          <div className="grid grid-cols-2 gap-3">
            <Field label="التاريخ"><Input type="date" value={edit.date} onChange={(e) => setEdit({ ...edit, date: e.target.value })} /></Field>
            <Field label="المبلغ"><Input type="number" autoFocus value={edit.amount} onChange={(e) => setEdit({ ...edit, amount: e.target.value })} /></Field>
            <div className="col-span-2"><span className="lbl">الصنف</span>
              <div className="flex flex-wrap gap-1.5 mb-2">{cats.slice(0, 12).map((c) => (
                <button key={c} type="button" onClick={() => setEdit({ ...edit, category: c })} className={`tag h-7 border ${edit.category === c ? 'bg-accent text-accent-ink border-transparent' : 'border-line text-muted hover:text-ink'}`}>{c}</button>
              ))}</div>
              <input className="ctl" value={edit.category ?? ''} placeholder="أو اكتب صنفاً جديداً" onChange={(e) => setEdit({ ...edit, category: e.target.value })} /></div>
            <Field label="البيان" className="col-span-2"><Input value={edit.description} onChange={(e) => setEdit({ ...edit, description: e.target.value })} /></Field>
          </div>
        </Modal>
      )}
    </Page>
  );
}
