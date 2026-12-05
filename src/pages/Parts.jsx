import { useState } from 'react';
import { Plus, Cog, Pencil, Trash2, History, ImagePlus, Truck, X, Check } from 'lucide-react';
import { MachineThumb } from './Machines.jsx';
import { Page, SearchBox, Select, Modal, Field, Input, Area, Empty, useLoad, useUI } from '../components/ui.jsx';
import { call } from '../lib/api.js';
import { money, qty, dmy } from '../lib/fmt.js';
import { readImage } from '../lib/image.js';
import { WarrantyInput } from '../components/Warranty.jsx';
import { useData } from '../App.jsx';

export default function Parts() {
  const { types, cats, refresh } = useData();
  const { say, confirm } = useUI();
  const [f, setF] = useState({ q: '', category_id: '', type_id: '', low: false });
  const [list, reload] = useLoad(() => call('parts_list', { f: { ...f, category_id: +f.category_id || 0, type_id: +f.type_id || 0 } }), [f.q, f.category_id, f.type_id, f.low]);
  const [edit, setEdit] = useState(null);
  const [hist, setHist] = useState(null);

  const del = async (p) => {
    if (!(await confirm(`حذف «${p.name}» من قائمة قطع الغيار؟ الفواتير السابقة تحتفظ باسم القطعة.`))) return;
    call('part_delete', { id: p.id }).then(() => { say('حُذفت القطعة'); reload(); }).catch((e) => say(e, true));
  };
  const total = list?.reduce((s, p) => s + p.qty * p.cost, 0) ?? 0;

  return (
    <Page title="قطع الغيار" sub="الأصناف والأرصدة وأسعار الكلفة والبيع، مع الآليات التي تناسبها كل قطعة"
      actions={<button className="can-edit btn btn-main" onClick={() => setEdit({ unit: 'قطعة' })}><Plus size={17} />قطعة جديدة</button>}>
      <div className="flex gap-3 items-center">
        <SearchBox value={f.q} onChange={(q) => setF({ ...f, q })} placeholder="الاسم، الرمز، المنشأ" />
        <div className="w-48"><Select items={cats} empty="كل الأصناف" value={f.category_id} onChange={(e) => setF({ ...f, category_id: e.target.value })} /></div>
        <div className="w-48"><Select items={types} empty="لكل الآليات" value={f.type_id} onChange={(e) => setF({ ...f, type_id: e.target.value })} /></div>
        <label className="flex items-center gap-2 text-[13.5px] cursor-pointer">
          <input type="checkbox" className="accent-[var(--accent)] w-4 h-4" checked={f.low} onChange={(e) => setF({ ...f, low: e.target.checked })} />تحت حد الطلب فقط
        </label>
        <span className="mr-auto text-muted text-[13px]">{list?.length ?? 0} صنف · قيمة الرصيد <b className="text-ink num">{money(total)}</b></span>
      </div>
      <div className="box flex-1 min-h-0 overflow-auto">
        {list?.length === 0 ? <Empty icon={Cog} text="لا توجد قطع مطابقة" /> : (
          <table className="grid-t">
            <thead><tr><th>الرمز</th><th>القطعة</th><th>الصنف</th><th>تناسب</th><th>الرصيد</th><th>الكلفة</th><th>سعر البيع</th><th>الموقع</th><th /></tr></thead>
            <tbody>
              {list?.map((p) => (
                <tr key={p.id} onDoubleClick={() => setEdit(p)}>
                  <td className="num text-muted">{p.code}</td>
                  <td className="font-medium"><span className="flex items-center gap-2.5">
                    {p.image ? <img src={p.image} alt="" className="w-9 h-9 rounded-ctl object-cover" /> : <span className="w-9 h-9 rounded-ctl bg-soft grid place-items-center"><Cog size={16} className="text-accent/60" /></span>}
                    <span>{p.name}{p.brand && <span className="block text-[12px] text-muted font-normal">{p.brand}</span>}</span></span></td>
                  <td>{p.cat || <span className="text-muted">—</span>}</td>
                  <td className="text-[13px] text-muted max-w-52 truncate" title={[p.types, p.machines].filter(Boolean).join('، ')}>{[p.types, p.machines].filter(Boolean).join('، ') || 'عامة'}</td>
                  <td className="num"><span className={p.qty <= p.min_qty ? 'text-bad font-semibold' : ''}>{qty(p.qty)}</span> <span className="text-muted text-[12px]">{p.unit}</span></td>
                  <td className="num text-muted">{money(p.cost)}</td>
                  <td className="num font-semibold">{money(p.price)}</td>
                  <td className="text-muted">{p.location}</td>
                  <td className="text-left whitespace-nowrap">
                    <button className="btn btn-ghost btn-sm" title="سجل الأسعار" onClick={() => setHist(p)}><History size={15} /></button>
                    <button className="can-edit btn btn-ghost btn-sm" title="تعديل" onClick={() => setEdit(p)}><Pencil size={15} /></button>
                    <button className="can-del btn btn-ghost btn-sm text-bad" title="حذف" onClick={() => del(p)}><Trash2 size={15} /></button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
      {edit && <PartForm item={edit} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); reload(); refresh(); }} />}
      {hist && <PriceHistory part={hist} onClose={() => setHist(null)} />}
    </Page>
  );
}

function PartForm({ item, onClose, onSaved }) {
  const { types, cats } = useData();
  const { say } = useUI();
  const [p, setP] = useState({ ...item });
  const [fits, setFits] = useState(() => JSON.parse(item.type_ids || '[]'));
  const [mids, setMids] = useState(() => JSON.parse(item.machine_ids || '[]'));
  // الربط إما بأنواع الآليات أو بآلات ومعدات محددة
  const [by, setBy] = useState(() => (JSON.parse(item.machine_ids || '[]').length ? 'machines' : 'types'));
  const [pick, setPick] = useState(false);
  const [machines] = useLoad(() => call('machines_list', { f: {} }), []);
  const set = (k) => (e) => setP({ ...p, [k]: e.target.value });
  const toggle = (id) => setFits(fits.includes(id) ? fits.filter((x) => x !== id) : [...fits, id]);
  const margin = p.cost > 0 ? Math.round(((p.price - p.cost) / p.cost) * 100) : null;
  const save = () => {
    if (!p.name?.trim()) return say('اكتب اسم القطعة', true);
    const n = (k) => +p[k] || 0;
    const { cat, types, type_ids, machines: _m, machine_ids, ...clean } = p;
    call('part_save', { item: { ...clean, category_id: n('category_id') || null, cost: n('cost'), price: n('price'), qty: n('qty'), min_qty: n('min_qty') },
      fits: by === 'types' ? fits : [], machines: by === 'machines' ? mids : [] })
      .then(() => { say('حُفظت القطعة'); onSaved(); }).catch((e) => say(e, true));
  };
  return (
    <Modal title={item.id ? 'تعديل قطعة غيار' : 'إضافة قطعة غيار'} onClose={onClose} wide
      footer={<><button className="can-edit btn btn-main" onClick={save}>حفظ</button><button className="btn btn-x" onClick={onClose}>إلغاء</button></>}>
      <div className="grid grid-cols-4 gap-3">
        <label className="row-span-2 rounded-box border border-dashed border-line grid place-items-center cursor-pointer overflow-hidden bg-raise hover:border-accent relative min-h-36">
          {p.image ? <img src={p.image} alt="" className="w-full h-full object-cover absolute inset-0" /> : <span className="flex flex-col items-center gap-1 text-muted text-[13px]"><ImagePlus size={22} />صورة المادة</span>}
          {p.image && <button type="button" className="absolute top-1.5 left-1.5 tag bg-raise border border-line text-bad" onClick={(e) => { e.preventDefault(); setP({ ...p, image: '' }); }}>إزالة</button>}
          <input type="file" accept="image/*" hidden onChange={(e) => readImage(e.target.files[0], 500).then((image) => setP((o) => ({ ...o, image }))).catch(() => {})} />
        </label>
        <Field label="اسم القطعة *" className="col-span-2"><Input autoFocus value={p.name} onChange={set('name')} placeholder="مثال: فلتر زيت محرك" /></Field>
        <Field label="الرمز / رقم القطعة"><Input value={p.code} onChange={set('code')} /></Field>
        <Field label="الصنف"><Select items={cats} empty="— اختر —" value={p.category_id} onChange={set('category_id')} /></Field>
        <Field label="المنشأ / الماركة"><Input value={p.brand} onChange={set('brand')} /></Field>
        <Field label="الوحدة"><Input value={p.unit} onChange={set('unit')} /></Field>
        <Field label="مكان الخزن"><Input value={p.location} onChange={set('location')} placeholder="رف / مخزن" /></Field>
        <Field label="حد الطلب"><Input type="number" value={p.min_qty} onChange={set('min_qty')} /></Field>
        <Field label="الضمان الافتراضي عند البيع"><WarrantyInput value={p.warranty} onChange={(warranty) => setP((o) => ({ ...o, warranty }))} /></Field>
        <Field label="الرصيد الحالي"><Input type="number" value={p.qty} onChange={set('qty')} /></Field>
        <Field label="سعر الكلفة"><Input type="number" value={p.cost} onChange={set('cost')} /></Field>
        <Field label="سعر البيع"><Input type="number" value={p.price} onChange={set('price')} /></Field>
        <div className="flex items-end pb-2 text-[13px] text-muted">{margin !== null && <>هامش الربح <b className={`mr-1 num ${margin < 0 ? 'text-bad' : 'text-good'}`}>{margin}%</b></>}</div>
        <div className="col-span-4 box !shadow-none p-3 flex flex-col gap-2.5">
          <div className="flex items-center gap-3">
            <span className="font-semibold text-[13.5px]">تناسب هذه القطعة</span>
            <div className="inline-flex p-0.5 gap-0.5 rounded-ctl bg-card border border-line">
              {[['types', 'أنواع آليات'], ['machines', 'آلات ومعدات محددة']].map(([k, l]) => (
                <button key={k} type="button" onClick={() => setBy(k)} className={`h-7 px-3 rounded-[6px] text-[12.5px] ${by === k ? 'bg-raise shadow-sm text-accent font-semibold' : 'text-muted'}`}>{l}</button>))}
            </div>
            <span className="text-[12px] text-muted">اترك الاختيار فارغاً إذا كانت القطعة عامة</span>
          </div>
          {by === 'types' ? (
            <div className="flex flex-wrap gap-2">
              {types.length === 0 && <span className="text-muted text-[13px]">أضف أنواع الآليات من صفحة البيانات الأساسية</span>}
              {types.map((t) => (
                <button key={t.id} type="button" onClick={() => toggle(t.id)}
                  className={`tag border h-8 !px-3.5 transition ${fits.includes(t.id) ? 'bg-accent text-accent-ink border-transparent' : 'border-line text-muted hover:text-ink'}`}>{t.name}</button>
              ))}
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              <button type="button" className="btn btn-main" onClick={() => setPick(true)}><Truck size={16} />اختيار الآلات والمعدات ({mids.length})</button>
              {machines?.filter((m) => mids.includes(m.id)).map((m) => (
                <span key={m.id} className="tag bg-soft border border-line h-8 !px-3">{m.name}{m.code ? ` — ${m.code}` : ''}
                  <button type="button" className="text-muted hover:text-bad mr-1" onClick={() => setMids(mids.filter((x) => x !== m.id))}><X size={13} /></button></span>
              ))}
            </div>
          )}
        </div>
        <Field label="ملاحظات" className="col-span-4"><Area rows={2} value={p.notes} onChange={set('notes')} /></Field>
      </div>
      {pick && <PickMachines list={machines ?? []} value={mids} onClose={() => setPick(false)} onDone={(v) => { setMids(v); setPick(false); }} />}
    </Modal>
  );
}

/** شاشة مستقلة لاختيار الآلات والمعدات المناسبة للقطعة: بطاقات مع بحث وتحديد متعدد */
function PickMachines({ list, value, onClose, onDone }) {
  const { types } = useData();
  const [sel, setSel] = useState(value);
  const [q, setQ] = useState('');
  const [type, setType] = useState(0);
  const shown = list.filter((m) => (!type || m.type_id === type) && (!q || [m.name, m.code, m.serial, m.plate, m.type_name, m.customer].some((x) => (x || '').includes(q))));
  const flip = (id) => setSel(sel.includes(id) ? sel.filter((x) => x !== id) : [...sel, id]);
  return (
    <Modal xl title="اختيار الآلات والمعدات المناسبة للقطعة" onClose={onClose}
      footer={<>
        <button className="btn btn-main" onClick={() => onDone(sel)}><Check size={16} />اعتماد ({sel.length})</button>
        <button className="btn" onClick={() => setSel([...new Set([...sel, ...shown.map((m) => m.id)])])}>تحديد الظاهر</button>
        <button className="btn" onClick={() => setSel([])}>إلغاء التحديد</button>
        <button className="btn btn-x" onClick={onClose}>إغلاق</button>
      </>}>
      <div className="flex gap-2 items-center mb-3 shrink-0">
        <div className="flex-1"><SearchBox value={q} onChange={setQ} placeholder="اسم الآلة أو المعدة، رقمها، الشاصي، اللوحة، المالك" /></div>
        <select className="ctl !w-48" value={type} onChange={(e) => setType(+e.target.value)}>
          <option value={0}>كل الأنواع</option>{types.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
        </select>
      </div>
      <div className="flex-1 min-h-0 overflow-auto">
        {shown.length === 0 ? <Empty icon={Truck} text="لا توجد آلات أو معدات مطابقة" /> : (
          <div className="grid grid-cols-[repeat(auto-fill,minmax(190px,1fr))] gap-3">
            {shown.map((m) => {
              const on = sel.includes(m.id);
              return (
                <button key={m.id} type="button" onClick={() => flip(m.id)} onMouseDown={(e) => e.preventDefault()}
                  className={`relative box !shadow-none p-2.5 text-right flex flex-col gap-2 transition hover:!border-accent ${on ? '!border-accent !bg-soft ring-2 ring-accent/30' : ''}`}>
                  <span className={`absolute top-2 left-2 z-10 w-6 h-6 rounded-full grid place-items-center border ${on ? 'bg-accent border-accent text-accent-ink' : 'bg-raise border-line'}`}>{on && <Check size={14} />}</span>
                  <MachineThumb m={m} h="h-24" />
                  <span className="px-1 min-w-0">
                    <span className="block font-semibold truncate">{m.name}</span>
                    <span className="block text-[12.5px] text-muted truncate">{[m.type_name, m.code && `رقم ${m.code}`].filter(Boolean).join(' · ') || '—'}</span>
                    <span className="block text-[12px] text-muted truncate">{m.customer || 'بدون مالك'}</span>
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </Modal>
  );
}

function PriceHistory({ part, onClose }) {
  const [rows] = useLoad(() => call('part_prices', { id: part.id }), [part.id]);
  return (
    <Modal title={`تغيّرات سعر «${part.name}»`} onClose={onClose}>
      {rows?.length === 0 && <p className="text-muted text-center py-6">لا يوجد سجل أسعار</p>}
      <table className="grid-t">
        <thead><tr><th>التاريخ</th><th>الكلفة</th><th>البيع</th></tr></thead>
        <tbody>{rows?.map((r, i) => <tr key={i}><td className="num">{dmy(r.date)}</td><td className="num">{money(r.cost)}</td><td className="num font-semibold">{money(r.price)}</td></tr>)}</tbody>
      </table>
    </Modal>
  );
}
