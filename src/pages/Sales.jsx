import { useState } from 'react';
import { Plus, ReceiptText, Printer, Trash2, ArrowLeftRight, UserRound, Truck } from 'lucide-react';
import { Page, SearchBox, Modal, Field, Input, Empty, Tabs, useLoad, useUI } from '../components/ui.jsx';
import Items from '../components/Items.jsx';
import Catalog from '../components/Catalog.jsx';
import { PickCustomer, PickMachine } from './Jobs.jsx';
import { printInvoice } from '../components/Print.jsx';
import { call } from '../lib/api.js';
import { money, dmy, today } from '../lib/fmt.js';
import { useData } from '../App.jsx';

const KIND = { sale: 'فاتورة بيع', quote: 'عرض أسعار' };
const plusDays = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return d.toLocaleDateString('en-CA'); };

/** بيانات الطباعة؛ عروض الأسعار تُختم «للعرض فقط» مع تاريخ انتهاء العرض */
function docOf(v, items) {
  return {
    title: v.kind === 'quote' ? 'عرض أسعار — للعرض فقط' : KIND[v.kind], no: v.no, date: dmy(v.date), customer: v.customer || 'زبون نقدي', address: v.address,
    machine: [v.machine, v.type_name && `(${v.type_name})`, v.machine_code && `رقم ${v.machine_code}`].filter(Boolean).join(' '),
    items, discount: v.discount, paid: v.kind === 'sale' ? v.paid : 0, quote: v.kind === 'quote', valid: v.kind === 'quote' && v.valid_until ? dmy(v.valid_until) : null,
  };
}

export default function Sales({ arg }) {
  const [kind, setKind] = useState(arg?.new === 'quote' ? 'quote' : 'sale');
  const [q, setQ] = useState('');
  const [list, reload] = useLoad(() => call('invoices_list', { f: { kind, q } }), [kind, q]);
  const [open, setOpen] = useState(arg?.open ? { id: arg.open, kind } : arg?.new ? { kind } : null);

  return (
    <Page title="المبيعات وعروض الأسعار" sub="فواتير التجهيز وعروض الأسعار؛ لا تؤثر على أرصدة المخزن"
      actions={<button className="can-edit btn btn-main" onClick={() => setOpen({ kind })}><Plus size={17} />{kind === 'sale' ? 'فاتورة جديدة' : 'عرض أسعار جديد'}</button>}>
      <div className="flex gap-3 items-center">
        <Tabs value={kind} onChange={setKind} items={[['sale', 'فواتير البيع'], ['quote', 'عروض الأسعار']]} />
        <SearchBox value={q} onChange={setQ} placeholder="الرقم، الزبون، الآلية" />
      </div>
      <div className="box flex-1 min-h-0 overflow-auto">
        {list?.length === 0 ? <Empty icon={ReceiptText} text={kind === 'sale' ? 'لا توجد فواتير بيع' : 'لا توجد عروض أسعار'} /> : (
          <table className="grid-t">
            <thead><tr><th>الرقم</th><th>التاريخ</th><th>الزبون / المالك</th><th>الآلية</th><th>عدد المواد</th>{kind === 'quote' && <th>صالح لغاية</th>}<th>الإجمالي</th><th className="can-profit">صافي الربح</th>{kind === 'sale' && <th>المتبقي</th>}</tr></thead>
            <tbody>
              {list?.map((v) => (
                <tr key={v.id} className="cursor-pointer" onClick={() => setOpen({ id: v.id, kind })}>
                  <td className="num font-medium">{v.no}</td>
                  <td className="num">{dmy(v.date)}</td>
                  <td>{v.customer || <span className="text-muted">زبون نقدي</span>}</td>
                  <td className="text-muted">{v.machine}</td>
                  <td className="num">{v.items}</td>
                  {kind === 'quote' && <td>{v.valid_until && <span className={`tag ${v.valid_until < today() ? 'bg-bad/12 text-bad' : 'bg-good/12 text-good'}`}>{v.valid_until < today() ? 'منتهٍ' : 'ساري'} · {dmy(v.valid_until)}</span>}</td>}
                  <td className="num font-semibold">{money(v.total)}</td>
                  <td className={`can-profit num ${v.profit < 0 ? 'text-bad' : 'text-good'}`}>{money(v.profit)}</td>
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
  const [step, setStep] = useState(init.id || init.from ? 'form' : 'customer');
  const [over, setOver] = useState(false);

  useLoad(async () => {
    if (init.from) {
      const { id, no, items: it, ...rest } = init.from;
      setV({ ...rest, kind: 'sale', date: today(), paid: 0, valid_until: null }); return setItems(it);
    }
    if (!init.id) return setV({ kind: init.kind, date: today(), discount: 0, paid: 0, valid_until: init.kind === 'quote' ? plusDays(15) : null });
    const d = await call('invoice_get', { id: init.id });
    setV(d.invoice); setItems(d.items);
  }, [init.id]);
  if (!v || !machines) return null;

  const isSale = v.kind === 'sale';
  // نفس أسلوب أمر الصيانة: اختيار الزبون ثم آليته ثم تجهيز الفاتورة
  if (step !== 'form') {
    const cust0 = customers.find((c) => c.id === +v.customer_id) ?? { id: null, name: 'زبون نقدي' };
    return (
      <Modal title={`${KIND[v.kind]} جديد — ${step === 'customer' ? 'اختر الزبون أو المالك' : 'اختر الآلية'}`} onClose={onClose} wide>
        {step === 'customer'
          ? <PickCustomer cash onPick={(c) => { setV({ ...v, customer_id: c.id, machine_id: null }); setStep(c.id ? 'machine' : 'form'); }} />
          : <PickMachine customer={cust0} optional onBack={() => setStep('customer')} onPick={(m) => { setV({ ...v, machine_id: m.id }); setStep('form'); }} />}
      </Modal>
    );
  }

  const set = (k) => (e) => setV({ ...v, [k]: e.target.value });
  const sum = items.reduce((s, x) => s + x.qty * x.price, 0);
  const total = sum - (+v.discount || 0);
  const mach = machines.find((m) => m.id === +v.machine_id);
  const cust = customers.find((c) => c.id === +v.customer_id);
  const add = (p) => {
    const i = items.findIndex((x) => x.part_id === p.id);
    setItems(i >= 0 ? items.map((x, j) => (j === i ? { ...x, qty: +x.qty + 1 } : x))
      : [...items, { part_id: p.id, code: p.code, name: p.name, origin: p.brand, unit: p.unit, qty: 1, price: p.price, cost: p.cost }]);
  };
  const drop = (e) => {
    e.preventDefault(); setOver(false);
    try { add(JSON.parse(e.dataTransfer.getData('text/part'))); } catch {}
  };

  const save = (andPrint) => {
    if (!items.some((x) => x.name?.trim())) return say('أضف مادة واحدة على الأقل', true);
    const { customer, phone, address, machine, machine_code, type_name, ...clean } = v;
    call('invoice_save', { inv: { ...clean, customer_id: +v.customer_id || null, machine_id: +v.machine_id || null, discount: +v.discount || 0, paid: isSale ? +v.paid || 0 : 0 }, items })
      .then(async (id) => {
        say(`حُفظ ${KIND[v.kind]}`);
        // «حفظ وطباعة»: تُطبع الفاتورة بعد حفظها برقمها النهائي
        if (andPrint === true) {
          const x = await call('invoice_get', { id });
          await printInvoice(settings, docOf(x.invoice, x.items));
        }
        onSaved();
      }).catch((e) => say(e, true));
  };
  const del = async () => {
    if (!(await confirm(`حذف ${KIND[v.kind]} ${v.no}؟`))) return;
    call('invoice_delete', { id: v.id }).then(() => { say('تم الحذف'); onSaved(); }).catch((e) => say(e, true));
  };
  const print = () => printInvoice(settings, {
    ...docOf({ ...v, customer: cust?.name || v.customer, address: cust?.address || v.address, machine: mach?.name, type_name: mach?.type_name, machine_code: mach?.code }, items),
  });
  const profit = items.reduce((a, x) => a + x.qty * (x.price - (x.cost || 0)), 0) - (+v.discount || 0);

  return (
    <Modal title={v.id ? `${KIND[v.kind]} ${v.no}` : `${KIND[v.kind]} جديد`} onClose={onClose} xl
      footer={<>
        <button className="can-edit btn btn-main" onClick={save}>حفظ</button>
        <button className="can-edit btn" onClick={() => save(true)}><Printer size={16} />حفظ وطباعة</button>
        <button className="btn" onClick={onClose}>إغلاق</button>
        {v.id && <>
          <button className="btn mr-auto" onClick={print}><Printer size={16} />طباعة</button>
          {!isSale && <button className="btn" onClick={() => onConvert(v, items)}><ArrowLeftRight size={16} />تحويل إلى فاتورة بيع</button>}
          <button className="can-del btn btn-ghost text-bad" onClick={del}><Trash2 size={16} />حذف</button>
        </>}
      </>}>
      <div className="box !shadow-none p-3 flex items-center gap-6 mb-4 shrink-0">
        <div className="flex items-center gap-3"><UserRound size={20} className="text-accent" />
          <div><div className="lbl !mb-0">الزبون / المالك</div><div className="font-semibold">{cust?.name || 'زبون نقدي'}</div></div></div>
        <div className="flex items-center gap-3"><Truck size={20} className="text-accent" />
          <div><div className="lbl !mb-0">الآلية</div><div className="font-semibold">{mach ? <>{mach.name} <span className="text-muted font-normal text-[13px]">{mach.type_name}{mach.code && ` · رقم ${mach.code}`}</span></> : '—'}</div></div></div>
        {!v.id && <button className="btn btn-sm" onClick={() => setStep('customer')}>تغيير</button>}
        <Field label={isSale ? 'تاريخ الفاتورة' : 'تاريخ العرض'} className="w-44 mr-auto"><Input type="date" value={v.date} onChange={set('date')} /></Field>
        {!isSale && <Field label="ينتهي العرض بتاريخ" className="w-44"><Input type="date" value={v.valid_until} onChange={set('valid_until')} /></Field>}
      </div>

      <div className="flex-1 min-h-0 flex gap-3">
        <section className="w-[44%] shrink-0 flex flex-col min-h-0">
          <h3 className="font-bold mb-2 flex items-center gap-2">المواد<span className="text-muted font-normal text-[12.5px]">انقر على البطاقة أو اسحبها إلى الفاتورة</span></h3>
          <Catalog onAdd={add} typeId={mach?.type_id} />
        </section>
        <section className={`flex-1 min-w-0 flex flex-col gap-3 min-h-0 rounded-box transition ${over ? 'ring-2 ring-accent ring-offset-4 ring-offset-bg' : ''}`}
          onDragOver={(e) => { if (e.dataTransfer.types.includes('text/part')) { e.preventDefault(); setOver(true); } }}
          onDragLeave={(e) => !e.currentTarget.contains(e.relatedTarget) && setOver(false)} onDrop={drop}>
          <div className="flex-1 min-h-0 overflow-auto">
            <Items items={items} onChange={setItems} typeId={mach?.type_id} free />
            {over && <div className="mt-3 h-16 rounded-box border-2 border-dashed border-accent grid place-items-center text-accent font-semibold">أفلت المادة هنا لإضافتها</div>}
          </div>
          <div className="flex items-end gap-3 justify-between box !shadow-none p-4 shrink-0">
            <div className="flex gap-3 flex-1">
              <Field label="الخصم" className="w-32"><Input type="number" value={v.discount} onChange={set('discount')} /></Field>
              {isSale && <Field label="المبلغ المدفوع" className="w-36"><Input type="number" value={v.paid} onChange={set('paid')} /></Field>}
              <Field label="ملاحظات" className="flex-1"><Input value={v.notes} onChange={set('notes')} /></Field>
            </div>
            <div className="flex gap-6 text-left">
              <div className="can-profit"><div className="lbl !mb-0">صافي الربح</div><div className={`num font-semibold ${profit < 0 ? 'text-bad' : 'text-good'}`}>{money(profit)}</div></div>
              {isSale && <div><div className="lbl !mb-0">المتبقي</div><div className="num font-semibold">{money(total - (+v.paid || 0))}</div></div>}
              <div><div className="lbl !mb-0">الإجمالي</div><div className="num font-bold text-[20px] text-accent head">{money(total)}</div></div>
            </div>
          </div>
        </section>
      </div>
    </Modal>
  );
}
