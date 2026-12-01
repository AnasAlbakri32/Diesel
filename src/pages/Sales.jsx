import { useState } from 'react';
import { Plus, ReceiptText, Printer, Trash2, ArrowLeftRight } from 'lucide-react';
import { Page, SearchBox, Modal, Field, Input, Select, Empty, Tabs, useLoad, useUI } from '../components/ui.jsx';
import Items from '../components/Items.jsx';
import { printDoc, Doc, Grid } from '../components/Print.jsx';
import { call } from '../lib/api.js';
import { money, qty, dmy, today } from '../lib/fmt.js';
import { useData } from '../App.jsx';

const KIND = { sale: 'فاتورة بيع', quote: 'عرض أسعار' };

export default function Sales({ arg }) {
  const [kind, setKind] = useState(arg?.new === 'quote' ? 'quote' : 'sale');
  const [q, setQ] = useState('');
  const [list, reload] = useLoad(() => call('invoices_list', { f: { kind, q } }), [kind, q]);
  const [open, setOpen] = useState(arg?.new ? { kind } : null);

  return (
    <Page title="المبيعات وعروض الأسعار" sub="فواتير التجهيز وعروض الأسعار؛ لا تؤثر على أرصدة المخزن"
      actions={<button className="btn btn-main" onClick={() => setOpen({ kind })}><Plus size={17} />{kind === 'sale' ? 'فاتورة جديدة' : 'عرض أسعار جديد'}</button>}>
      <div className="flex gap-3 items-center">
        <Tabs value={kind} onChange={setKind} items={[['sale', 'فواتير البيع'], ['quote', 'عروض الأسعار']]} />
        <SearchBox value={q} onChange={setQ} placeholder="الرقم، الزبون، الآلية" />
      </div>
      <div className="box flex-1 min-h-0 overflow-auto">
        {list?.length === 0 ? <Empty icon={ReceiptText} text={kind === 'sale' ? 'لا توجد فواتير بيع' : 'لا توجد عروض أسعار'} /> : (
          <table className="grid-t">
            <thead><tr><th>الرقم</th><th>التاريخ</th><th>الزبون / المالك</th><th>الآلية</th><th>عدد المواد</th><th>الإجمالي</th>{kind === 'sale' && <th>المتبقي</th>}</tr></thead>
            <tbody>
              {list?.map((v) => (
                <tr key={v.id} className="cursor-pointer" onClick={() => setOpen({ id: v.id, kind })}>
                  <td className="num font-medium">{v.no}</td>
                  <td className="num">{dmy(v.date)}</td>
                  <td>{v.customer || <span className="text-muted">زبون نقدي</span>}</td>
                  <td className="text-muted">{v.machine}</td>
                  <td className="num">{v.items}</td>
                  <td className="num font-semibold">{money(v.total)}</td>
                  {kind === 'sale' && <td className={`num ${v.total - v.paid > 0 ? 'text-bad' : 'text-muted'}`}>{money(v.total - v.paid)}</td>}
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
      {open && <InvoiceEditor key={`${open.id}-${!!open.from}`} init={open} onClose={() => setOpen(null)} onSaved={() => { setOpen(null); reload(); }}
        onConvert={(v, items) => { setKind('sale'); setOpen({ kind: 'sale', from: { ...v, items } }); }} />}
    </Page>
  );
}

function InvoiceEditor({ init, onClose, onSaved, onConvert }) {
  const { settings, customers } = useData();
  const { say, confirm } = useUI();
  const [machines] = useLoad(() => call('machines_list', { f: {} }), []);
  const [v, setV] = useState(null);
  const [items, setItems] = useState([]);

  useLoad(async () => {
    if (init.from) {
      const { id, no, items: it, ...rest } = init.from;
      setV({ ...rest, kind: 'sale', date: today(), paid: 0 }); return setItems(it);
    }
    if (!init.id) return setV({ kind: init.kind, date: today(), discount: 0, paid: 0 });
    const d = await call('invoice_get', { id: init.id });
    setV(d.invoice); setItems(d.items);
  }, [init.id]);
  if (!v || !machines) return null;

  const set = (k) => (e) => setV({ ...v, [k]: e.target.value });
  const sum = items.reduce((s, x) => s + x.qty * x.price, 0);
  const total = sum - (+v.discount || 0);
  const mach = machines.find((m) => m.id === +v.machine_id);
  const cust = customers.find((c) => c.id === +v.customer_id);
  const isSale = v.kind === 'sale';

  const save = () => {
    if (!items.some((x) => x.name?.trim())) return say('أضف مادة واحدة على الأقل', true);
    call('invoice_save', { inv: { ...v, customer_id: +v.customer_id || null, machine_id: +v.machine_id || null, discount: +v.discount || 0, paid: isSale ? +v.paid || 0 : 0 }, items })
      .then(() => { say(`حُفظ ${KIND[v.kind]}`); onSaved(); }).catch((e) => say(e, true));
  };
  const del = async () => {
    if (!(await confirm(`حذف ${KIND[v.kind]} ${v.no}؟`))) return;
    call('invoice_delete', { id: v.id }).then(() => { say('تم الحذف'); onSaved(); }).catch((e) => say(e, true));
  };
  const print = () => printDoc(
    <Doc s={settings} title={KIND[v.kind]} no={v.no} date={dmy(v.date)} ids sign={isSale ? ['المستلم', 'المدير المفوض'] : ['المدير المفوض']}
      meta={[['الزبون / المالك', cust?.name || v.customer || 'زبون نقدي'], ['الآلية', mach && [mach.name, mach.code && `رقم ${mach.code}`].filter(Boolean).join(' — ')], ['نوع الآلية', mach?.type_name]]}
      totals={[['المجموع', money(sum)], ...(+v.discount ? [['الخصم', money(v.discount)]] : []), ['الإجمالي', money(total), 1], ...(isSale ? [['المدفوع', money(v.paid)], ['المتبقي', money(total - v.paid)]] : [])]}>
      <Grid cols={[['i', 'ت'], ['name', 'اسم المادة'], ['origin', 'المنشأ'], ['unit', 'وحدة القياس'], ['q', 'الكمية'], ['p', 'سعر البيع'], ['a', 'إجمالي سعر البيع']]}
        rows={items.map((x, i) => ({ ...x, i: i + 1, q: qty(x.qty), p: money(x.price), a: money(x.qty * x.price) }))} />
      {v.notes && <p style={{ marginTop: 10 }}>ملاحظات: {v.notes}</p>}
      {!isSale && <p style={{ marginTop: 10, color: '#6b6560' }}>الأسعار أعلاه لأغراض العرض ولا تُعدّ فاتورة.</p>}
    </Doc>,
  );

  return (
    <Modal title={v.id ? `${KIND[v.kind]} ${v.no}` : `${KIND[v.kind]} جديد`} onClose={onClose} wide
      footer={<>
        <button className="btn btn-main" onClick={save}>حفظ</button>
        <button className="btn" onClick={onClose}>إغلاق</button>
        {v.id && <>
          <button className="btn mr-auto" onClick={print}><Printer size={16} />طباعة</button>
          {!isSale && <button className="btn" onClick={() => onConvert(v, items)}><ArrowLeftRight size={16} />تحويل إلى فاتورة بيع</button>}
          <button className="btn btn-ghost text-bad" onClick={del}><Trash2 size={16} />حذف</button>
        </>}
      </>}>
      <div className="flex flex-col gap-5">
        <div className="grid grid-cols-4 gap-4">
          <Field label="الزبون / المالك"><Select items={customers} empty="زبون نقدي" value={v.customer_id} onChange={set('customer_id')} /></Field>
          <Field label="الآلية (اختياري)" className="col-span-2">
            <select className="ctl" value={v.machine_id ?? ''} onChange={set('machine_id')}>
              <option value="">— بدون —</option>
              {machines.filter((m) => !+v.customer_id || m.customer_id === +v.customer_id).map((m) => <option key={m.id} value={m.id}>{[m.code, m.name, m.type_name && `(${m.type_name})`].filter(Boolean).join(' ')}</option>)}
            </select>
          </Field>
          <Field label="تاريخ الفاتورة"><Input type="date" value={v.date} onChange={set('date')} /></Field>
        </div>
        <Items items={items} onChange={setItems} typeId={mach?.type_id} free />
        <div className="flex items-end gap-4 justify-between box !shadow-none p-4">
          <div className="flex gap-4 flex-1">
            <Field label="الخصم" className="w-36"><Input type="number" value={v.discount} onChange={set('discount')} /></Field>
            {isSale && <Field label="المبلغ المدفوع" className="w-40"><Input type="number" value={v.paid} onChange={set('paid')} /></Field>}
            <Field label="ملاحظات" className="flex-1"><Input value={v.notes} onChange={set('notes')} /></Field>
          </div>
          <div className="flex gap-8 text-left">
            {isSale && <div><div className="lbl !mb-0">المتبقي</div><div className="num font-semibold">{money(total - (+v.paid || 0))}</div></div>}
            <div><div className="lbl !mb-0">الإجمالي</div><div className="num font-bold text-[20px] text-accent head">{money(total)}</div></div>
          </div>
        </div>
      </div>
    </Modal>
  );
}
