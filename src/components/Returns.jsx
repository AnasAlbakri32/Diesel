import { useState } from 'react';
import { Undo2, Printer, Trash2, Search, Wrench, ReceiptText, UserRound, Truck, FileDown } from 'lucide-react';
import { Modal, Field, Input, Empty, useLoad, useUI, phonesText } from './ui.jsx';
import { WarrantyTag } from './Warranty.jsx';
import { printInvoice } from './Print.jsx';
import { call } from '../lib/api.js';
import { money, qty as fq, dmy, today, machineLine } from '../lib/fmt.js';
import { useData } from '../App.jsx';

export const SRC = { sale: 'فاتورة بيع', job: 'أمر صيانة' };
export const retTitle = (k) => (k === 'job' ? 'راجع صيانة' : 'راجع مواد');

/** بيانات طباعة مستند الراجع */
export function retDoc(r, doc, items) {
  const head = [`راجع من ${SRC[r.ref_kind]} رقم ${doc?.no || r.ref_no || ''}`, r.reason && `سبب الإرجاع: ${r.reason}`].filter(Boolean).join(' — ');
  return {
    title: retTitle(r.ref_kind), no: r.no, date: dmy(r.date), iso: r.date, customer: doc?.customer || r.customer || 'زبون نقدي', address: doc?.address, phone: phonesText(doc?.phone),
    machine: machineLine({ type_name: doc?.type_name, name: doc?.machine, code: doc?.machine_code, serial: doc?.machine_serial }),
    items: items.filter((x) => +x.qty > 0).map((x) => ({ ...x, qty: +x.qty, price: +x.price })), paid: r.paid, notes: r.notes, ret: head,
  };
}

/** اختيار المستند الأصلي (فاتورة بيع أو أمر صيانة) لتسجيل راجع عليه */
export function PickDoc({ onPick, onClose }) {
  const [q, setQ] = useState('');
  const [list] = useLoad(() => call('return_docs', { q }), [q]);
  return (
    <Modal title="راجع جديد — اختر المستند الأصلي" onClose={onClose} wide>
      <div className="relative mb-3">
        <Search size={16} className="absolute top-1/2 -translate-y-1/2 right-3 text-muted" />
        <input autoFocus className="ctl pr-9" placeholder="رقم الفاتورة أو أمر الصيانة، الزبون، الآلية" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      {list?.length === 0 && <Empty icon={Undo2} text="لا توجد مستندات مطابقة" />}
      <div className="grid grid-cols-2 gap-2.5 max-h-[60vh] overflow-auto">
        {list?.map((x) => {
          const I = x.kind === 'job' ? Wrench : ReceiptText;
          return (
            <button key={`${x.kind}${x.id}`} onClick={() => onPick(x)} className="box !shadow-none p-3 text-right flex items-start gap-3 transition hover:!border-accent hover:!bg-soft">
              <span className="w-9 h-9 shrink-0 rounded-ctl bg-soft text-accent grid place-items-center"><I size={18} /></span>
              <span className="flex-1 min-w-0">
                <span className="flex items-center gap-2"><b className="num">{x.no}</b><span className="text-[12px] text-muted">{SRC[x.kind]} · {dmy(x.date)}</span></span>
                <span className="block text-[13px] truncate">{x.customer || 'زبون نقدي'}{x.machine && <span className="text-muted"> · {x.machine}</span>}</span>
              </span>
              <span className="num font-semibold">{money(x.total)}</span>
            </button>
          );
        })}
      </div>
    </Modal>
  );
}

/** محرر الراجع: تُختار الكميات المرجعة من سطور المستند الأصلي دون تجاوز ما تبقى منها */
export function ReturnEditor({ init, onClose, onSaved }) {
  const { settings } = useData();
  const { say, confirm } = useUI();
  const [r, setR] = useState(null);
  const [doc, setDoc] = useState(null);
  const [lines, setLines] = useState([]);

  useLoad(async () => {
    let head = { date: today(), ref_kind: init.ref_kind, ref_id: init.ref_id, paid: '', reason: '' };
    let mine = [];
    if (init.id) {
      const x = await call('invoice_get', { id: init.id });
      head = x.invoice; mine = x.items;
    }
    const src = await call('return_source', { kind: head.ref_kind, id: head.ref_id, except: init.id ?? null });
    setDoc(src.doc);
    setLines(src.lines.map((l) => {
      const m = mine.find((x) => x.src_line === l.src_line);
      const left = Math.max(0, l.qty - l.returned);
      return { ...l, left, qty0: l.qty, qty: m ? m.qty : 0, price: m ? m.price : l.price };
    }));
    setR({ ...head, paid: head.paid ?? '' });
  }, [init.id]);
  if (!r || !doc) return null;

  const total = lines.reduce((a, l) => a + (+l.qty || 0) * (+l.price || 0), 0);
  const upd = (i, k, v) => setLines(lines.map((l, n) => (n === i ? { ...l, [k]: v } : l)));
  const set = (k) => (e) => setR({ ...r, [k]: e.target.value });
  const isJob = r.ref_kind === 'job';
  const items = () => lines.filter((l) => +l.qty > 0).map((l) => ({ src_line: l.src_line, kind: l.kind, part_id: l.part_id, name: l.name, origin: l.origin, unit: l.unit, qty: +l.qty, price: +l.price, cost: l.cost, warranty: l.warranty }));

  const save = (andPrint) => {
    const bad = lines.find((l) => +l.qty > l.left + 1e-9);
    if (bad) return say(`الكمية المرجعة من «${bad.name}» أكبر من المتبقي (${fq(bad.left)})`, true);
    if (!(total > 0)) return say('حدد ما يُرجع من المواد أو الأعمال', true);
    const { customer, phone, address, machine, machine_code, machine_serial, type_name, total: _t, ...clean } = r;
    const ret = { ...clean, customer_id: doc.customer_id ?? null, machine_id: doc.machine_id ?? null, paid: r.paid === '' ? total : +r.paid || 0 };
    call('return_save', { ret, items: items() }).then(async (id) => {
      say('سُجّل الراجع');
      if (andPrint === true) {
        const x = await call('invoice_get', { id });
        await printInvoice(settings, retDoc(x.invoice, doc, x.items), { onNotes: (n) => call('doc_notes', { kind: 'sale', id, notes: n }) });
      }
      onSaved();
    }).catch((e) => say(e, true));
  };
  const del = async () => {
    if (!(await confirm(`حذف الراجع ${r.no}؟`))) return;
    call('invoice_delete', { id: r.id }).then(() => { say('حُذف الراجع'); onSaved(); }).catch((e) => say(e, true));
  };
  const print = (pdf) => printInvoice(settings, retDoc(r, doc, items()),
    { pdf: pdf === true, onNotes: (n) => call('doc_notes', { kind: 'sale', id: r.id, notes: n }).then(() => setR((o) => ({ ...o, notes: n }))) })
    .catch((e) => say(e, true));

  return (
    <Modal wide title={r.id ? `${retTitle(r.ref_kind)} ${r.no}` : `${retTitle(r.ref_kind)} جديد`} onClose={onClose}
      footer={<>
        <button className="can-edit btn btn-main" onClick={save}>حفظ</button>
        <button className="can-edit btn" onClick={() => save(true)}><Printer size={16} />حفظ وطباعة</button>
        {r.id && <><button className="btn" onClick={() => print()}><Printer size={16} />طباعة</button>
          <button className="btn" onClick={() => print(true)}><FileDown size={16} />PDF</button>
          <button className="can-del btn btn-ghost text-bad" onClick={del}><Trash2 size={16} />حذف</button></>}
        <button className="btn btn-x" onClick={onClose}>إغلاق</button>
      </>}>
      <div className="flex flex-col gap-3">
        <div className="box !shadow-none p-3 flex items-center gap-6">
          <div className="flex items-center gap-3">{isJob ? <Wrench size={20} className="text-accent" /> : <ReceiptText size={20} className="text-accent" />}
            <div><div className="lbl !mb-0">{SRC[r.ref_kind]}</div><div className="font-semibold num">{doc.no} <span className="text-muted font-normal text-[12.5px]">{dmy(doc.date)}</span></div></div></div>
          <div className="flex items-center gap-3"><UserRound size={20} className="text-accent" /><div><div className="lbl !mb-0">الزبون</div><div className="font-semibold">{doc.customer || 'زبون نقدي'}</div></div></div>
          {doc.machine && <div className="flex items-center gap-3"><Truck size={20} className="text-accent" /><div><div className="lbl !mb-0">الآلية</div><div className="font-semibold">{doc.machine}</div></div></div>}
          <Field label="تاريخ الراجع" className="w-44 mr-auto"><Input type="date" value={r.date} onChange={set('date')} /></Field>
        </div>

        <div className="box !shadow-none overflow-hidden">
          <table className="grid-t">
            <thead><tr><th>{isJob ? 'العمل / المادة' : 'المادة'}</th><th className="w-36">الضمان</th><th className="w-24">في المستند</th><th className="w-24">المتبقي</th><th className="w-28">المرجَع</th><th className="w-32">{isJob ? 'المبلغ المعاد' : 'السعر'}</th><th className="w-32">المبلغ</th><th className="w-20" /></tr></thead>
            <tbody>{lines.map((l, i) => {
              const labor = l.kind === 'labor';
              return (
                <tr key={l.src_line} className={l.left <= 0 && !+l.qty ? 'opacity-50' : ''}>
                  <td>{l.name}{l.origin && <span className="text-muted text-[12px]"> · {l.origin}</span>}</td>
                  <td><WarrantyTag w={l.warranty} from={doc.date} /></td>
                  <td className="num">{labor ? money(l.price) : fq(l.qty0)}</td>
                  <td className="num">{labor ? (l.left > 0 ? 'متاح' : 'أُرجع') : fq(l.left)}</td>
                  <td>{labor
                    ? <input type="checkbox" className="w-4 h-4 accent-[var(--accent)]" disabled={l.left <= 0} checked={+l.qty > 0} onChange={(e) => upd(i, 'qty', e.target.checked ? 1 : 0)} />
                    : <input className="ctl !h-8 num" type="number" min="0" max={l.left} disabled={l.left <= 0} value={l.qty || ''} onChange={(e) => upd(i, 'qty', e.target.value)} />}</td>
                  <td>{labor ? <input className="ctl !h-8 num" type="number" min="0" disabled={!+l.qty} value={l.price} onChange={(e) => upd(i, 'price', e.target.value)} /> : <span className="num">{money(l.price)}</span>}</td>
                  <td className="num font-semibold">{money((+l.qty || 0) * (+l.price || 0))}</td>
                  <td>{l.left > 0 && <button className="btn btn-ghost btn-sm" onClick={() => upd(i, 'qty', labor ? 1 : l.left)}>الكل</button>}</td>
                </tr>
              );
            })}</tbody>
          </table>
        </div>

        <div className="flex items-end gap-3 box !shadow-none p-4">
          <Field label="سبب الإرجاع" className="flex-1"><Input value={r.reason} onChange={set('reason')} placeholder={isJob ? 'مثال: العطل تكرر ضمن فترة الضمان' : 'مثال: مادة غير مطابقة، عيب مصنعي…'} /></Field>
          <Field label="المبلغ المعاد للزبون نقداً" className="w-48"><Input type="number" value={r.paid} onChange={set('paid')} placeholder={money(total)} /></Field>
          <div className="text-left"><div className="lbl !mb-0">مجموع الراجع</div><div className="num font-bold text-[20px] text-bad head">{money(total)}</div></div>
        </div>
        <p className="text-[12px] text-muted -mt-1">يُطرح الراجع من المبيعات والأرباح في التقارير، وما لم يُعد نقداً يُخصم من ذمة الزبون.</p>
      </div>
    </Modal>
  );
}
