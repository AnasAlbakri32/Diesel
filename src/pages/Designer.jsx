import { useEffect, useRef, useState } from 'react';
import { Plus, Copy, Trash2, CheckCircle2, ChevronRight, ChevronLeft, Eye, EyeOff, MousePointerClick, ImagePlus, X, GripVertical } from 'lucide-react';
import { Page, Modal, Field, Input, useUI } from '../components/ui.jsx';
import { InvoiceSheet, PRESETS, ART, COLS, SAMPLE, newDesign } from '../components/Invoice.jsx';
import { readDesigns } from '../lib/designs.js';
import { FONTS, loadFont } from '../lib/theme.js';
import { readImage } from '../lib/image.js';
import { call } from '../lib/api.js';
import { useData } from '../App.jsx';

const PARTS = { page: 'الورقة والألوان', header: 'الترويسة', meta: 'بيانات الفاتورة', table: 'الجدول', total: 'المجموع', footer: 'أسفل الفاتورة', mark: 'العلامة المائية' };

export default function Designer() {
  const { settings, ws, refresh } = useData();
  const { say, confirm } = useUI();
  const [st, setSt] = useState(() => readDesigns(settings));
  const [cur, setCur] = useState(st.active);
  const [sel, setSel] = useState('page');
  const [gallery, setGallery] = useState(false);
  const timer = useRef();
  const d = st.list.find((x) => x.id === cur) ?? st.list[0];

  useEffect(() => { loadFont(d.font); }, [d.font]);

  // حفظ تلقائي بعد توقف التعديل
  const persist = (next) => {
    setSt(next);
    // النموذج المعتمد يُحفظ لكل ورشة على حدة، وقائمة النماذج مشتركة
    if (next.active !== st.active) {
      const { jobs, invoices, workers, ...w } = ws;
      call('workshop_save', { item: { ...w, design_id: next.active } }).catch((e) => say(e, true));
    }
    clearTimeout(timer.current);
    timer.current = setTimeout(() => call('settings_set', { data: { designs: JSON.stringify(next.list) } }).then(refresh).catch((e) => say(e, true)), 500);
  };
  const moveCol = (from, to) => update((x) => {
    const a = x.columns.findIndex((c) => c.key === from), b = x.columns.findIndex((c) => c.key === to);
    if (a < 0 || b < 0 || a === b) return x;
    const [c] = x.columns.splice(a, 1); x.columns.splice(b, 0, c); return x;
  });
  const update = (fn) => persist({ ...st, list: st.list.map((x) => (x.id === d.id ? fn(structuredClone(x)) : x)) });
  const set = (path, v) => update((x) => { const k = path.split('.'); let o = x; k.slice(0, -1).forEach((p) => (o = o[p] ??= {})); o[k.at(-1)] = v; return x; });

  const add = (tpl) => {
    const n = newDesign(tpl);
    persist({ ...st, list: [...st.list, n] }); setCur(n.id); setGallery(false); setSel('header');
  };
  const dup = () => { const n = { ...structuredClone(d), id: Date.now().toString(36), name: `${d.name} (نسخة)` }; persist({ ...st, list: [...st.list, n] }); setCur(n.id); };
  const del = async () => {
    if (st.list.length < 2) return say('يجب أن يبقى نموذج واحد على الأقل', true);
    if (!(await confirm(`حذف النموذج «${d.name}»؟`))) return;
    const list = st.list.filter((x) => x.id !== d.id);
    persist({ list, active: st.active === d.id ? list[0].id : st.active }); setCur(list[0].id);
  };
  const switchTpl = (tpl) => update((x) => {
    const p = newDesign(tpl);
    return { ...x, template: tpl, layout: p.layout, heads: p.heads, colors: p.colors, colColors: p.colColors, columns: p.columns, font: p.font,
      header: { ...x.header, artLeft: p.header.artLeft, artRight: p.header.artRight }, table: { ...x.table, numbered: p.table.numbered } };
  });

  return (
    <Page title="تصميم الفواتير" sub="اختر نموذجاً ثم انقر على أي جزء من الفاتورة لتعديل نصوصه وألوانه وصوره"
      actions={<>
        <select className="ctl !w-56" value={d.id} onChange={(e) => setCur(e.target.value)}>
          {st.list.map((x) => <option key={x.id} value={x.id}>{x.name}{x.id === st.active ? ' (المعتمد)' : ''}</option>)}
        </select>
        <button className="btn" onClick={() => setGallery(true)}><Plus size={16} />نموذج جديد</button>
        <button className="btn btn-ghost" title="نسخ" onClick={dup}><Copy size={16} /></button>
        <button className="btn btn-ghost text-bad" title="حذف" onClick={del}><Trash2 size={16} /></button>
        <button className={`btn ${st.active === d.id ? '' : 'btn-main'}`} disabled={st.active === d.id} onClick={() => { persist({ ...st, active: d.id }); say(`اعتُمد النموذج لطباعة فواتير وأوامر صيانة «${ws.name}»`); }}>
          <CheckCircle2 size={16} />{st.active === d.id ? 'النموذج المعتمد' : 'اعتماد للطباعة'}
        </button>
      </>}>
      <div className="flex-1 min-h-0 flex gap-4">
        <aside className="w-80 shrink-0 box p-4 overflow-auto flex flex-col gap-4">
          <div className="flex flex-wrap gap-1.5">
            {Object.entries(PARTS).map(([k, l]) => (
              <button key={k} onClick={() => setSel(k)} className={`tag h-7 !px-2.5 border transition ${sel === k || (k === 'table' && sel.startsWith('col:')) ? 'bg-accent text-accent-ink border-transparent' : 'border-line text-muted hover:text-ink'}`}>{l}</button>
            ))}
          </div>
          <Inspector d={d} sel={sel} set={set} update={update} switchTpl={switchTpl} setSel={setSel} moveCol={moveCol} />
        </aside>

        <div className="flex-1 min-w-0 rounded-box border border-line overflow-auto relative" style={{ background: 'repeating-conic-gradient(var(--card) 0 25%, var(--bg) 0 50%) 0 0/22px 22px' }}>
          <div className="sticky top-0 z-10 flex items-center gap-2 px-4 py-2 text-[12.5px] text-muted bg-bg/85 backdrop-blur border-b border-line">
            <MousePointerClick size={15} className="text-accent" />انقر على أي جزء لتحديده، واسحب رؤوس الأعمدة لتبديل أماكنها · الجزء المحدد: <b className="text-ink">{sel.startsWith('col:') ? `عمود «${d.columns.find((c) => `col:${c.key}` === sel)?.label}»` : PARTS[sel]}</b>
            <span className="mr-auto">يُحفظ تلقائياً</span>
          </div>
          <div className="p-6 flex justify-center">
            <div className="shadow-xl" style={{ zoom: 0.78 }}>
              <InvoiceSheet d={d} s={settings} doc={SAMPLE} sel={sel} onSel={setSel} onMove={moveCol} />
            </div>
          </div>
        </div>
      </div>

      {gallery && (
        <Modal title={`اختر نموذجاً لتبدأ منه (${Object.keys(PRESETS).length} نموذجاً)`} onClose={() => setGallery(false)} xl>
          <div className="grid grid-cols-4 gap-4 overflow-auto pl-1">
            {Object.entries(PRESETS).map(([k, p]) => {
              const demo = newDesign(k);
              return (
                <button key={k} onClick={() => add(k)} className="box !shadow-none p-3 text-right transition hover:!border-accent group">
                  <div className="h-56 overflow-hidden rounded-ctl border border-line bg-white pointer-events-none">
                    <div style={{ zoom: 0.33 }}><InvoiceSheet d={{ ...demo, table: { ...demo.table, rows: 8 } }} s={{ ...settings, company: settings.company || 'ورشة الديزل' }} doc={SAMPLE} /></div>
                  </div>
                  <div className="font-semibold mt-2 group-hover:text-accent">{p.name}</div>
                  <div className="text-[12px] text-muted leading-snug">{p.note}</div>
                </button>
              );
            })}
          </div>
        </Modal>
      )}
    </Page>
  );
}

/* ---------- لوحة الخصائص حسب الجزء المحدد ---------- */

const Txt = ({ label, value, onChange, area, ph }) => (
  <Field label={label}>{area
    ? <textarea className="ctl" rows={3} value={value ?? ''} placeholder={ph} onChange={(e) => onChange(e.target.value)} />
    : <input className="ctl" value={value ?? ''} placeholder={ph} onChange={(e) => onChange(e.target.value)} />}</Field>
);
const Tog = ({ label, value, onChange }) => (
  <label className="flex items-center justify-between gap-3 cursor-pointer text-[13.5px]">
    {label}
    <button type="button" onClick={() => onChange(!value)} className={`w-10 h-[22px] rounded-full p-0.5 transition ${value ? 'bg-accent' : 'bg-line'}`}>
      <span className={`block w-[18px] h-[18px] rounded-full bg-white shadow transition ${value ? '-translate-x-[18px]' : ''}`} />
    </button>
  </label>
);
const Color = ({ label, value, onChange }) => (
  <label className="flex items-center justify-between gap-3 text-[13.5px] cursor-pointer">
    {label}
    <span className="flex items-center gap-2"><span className="num text-[12px] text-muted" dir="ltr">{value}</span>
      <input type="color" value={value || '#000000'} onChange={(e) => onChange(e.target.value)} className="w-8 h-8 rounded-ctl border border-line cursor-pointer bg-transparent" /></span>
  </label>
);
const Range = ({ label, value, min, max, step = 1, onChange, unit = '' }) => (
  <label className="block text-[13.5px]">
    <span className="flex justify-between">{label}<span className="num text-muted">{value}{unit}</span></span>
    <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(+e.target.value)} className="w-full accent-[var(--accent)]" />
  </label>
);

function Pic({ label, value, onChange, art, onArt }) {
  return (
    <div>
      <span className="lbl">{label}</span>
      <div className="flex gap-2 items-center">
        <label className="w-20 h-14 shrink-0 rounded-ctl border border-dashed border-line grid place-items-center cursor-pointer overflow-hidden bg-raise hover:border-accent">
          {value ? <img src={value} alt="" className="w-full h-full object-contain" /> : <ImagePlus size={18} className="text-muted" />}
          <input type="file" accept="image/*" hidden onChange={(e) => readImage(e.target.files[0], 700, 'image/png').then(onChange).catch(() => {})} />
        </label>
        {value ? <button className="btn btn-sm btn-ghost text-bad" onClick={() => onChange('')}><X size={14} />إزالة الصورة</button>
          : onArt && <select className="ctl" value={art || 'none'} onChange={(e) => onArt(e.target.value)}>{Object.entries(ART).map(([k, l]) => <option key={k} value={k}>رسم: {l}</option>)}</select>}
      </div>
    </div>
  );
}

function Inspector({ d, sel, set, update, switchTpl, setSel, moveCol }) {
  if (sel === 'page') return (
    <div className="flex flex-col gap-3.5">
      <Field label="النموذج">
        <select className="ctl" value={d.template} onChange={(e) => switchTpl(e.target.value)}>{Object.entries(PRESETS).map(([k, p]) => <option key={k} value={k}>{p.name}</option>)}</select>
      </Field>
      <Txt label="اسم النموذج" value={d.name} onChange={(v) => set('name', v)} />
      <div className="grid grid-cols-2 gap-3">
        <Field label="الخط"><select className="ctl" value={d.font} onChange={(e) => set('font', e.target.value)}>{FONTS.map((f) => <option key={f}>{f}</option>)}</select></Field>
        <Field label="حجم الورقة"><select className="ctl" value={d.paper} onChange={(e) => set('paper', e.target.value)}><option>A4</option><option>A5</option></select></Field>
      </div>
      <span className="lbl !mb-0 mt-1">الألوان</span>
      <Color label="اللون الأساسي" value={d.colors.primary} onChange={(v) => set('colors.primary', v)} />
      <Color label="اللون الثانوي" value={d.colors.secondary} onChange={(v) => set('colors.secondary', v)} />
      <Color label="لون مساعد" value={d.colors.accent} onChange={(v) => set('colors.accent', v)} />
      <Color label="لون النص" value={d.colors.ink} onChange={(v) => set('colors.ink', v)} />
    </div>
  );
  if (sel === 'header') return (
    <div className="flex flex-col gap-3">
      <p className="text-[12px] text-muted">الحقول الفارغة تأخذ قيمتها من بيانات الورشة في الإعدادات.</p>
      <Txt label="اسم الشركة" value={d.header.name} onChange={(v) => set('header.name', v)} />
      <Txt label="السطر الأول" value={d.header.line1} onChange={(v) => set('header.line1', v)} ph="لتصليح وتأهيل كافة أنواع الآليات" />
      <Txt label="السطر الثاني" value={d.header.line2} onChange={(v) => set('header.line2', v)} ph="والمعدات الديزل وبيع المواد الاحتياطية" />
      <Txt label="قائمة الخدمات (سطر لكل مجموعة)" area value={d.header.services} onChange={(v) => set('header.services', v)} ph="تعمير المكائن والكيرات - حدادة - وايرمان" />
      <Txt label="العنوان" value={d.header.address} onChange={(v) => set('header.address', v)} />
      <Txt label="أرقام الهاتف" value={d.header.phones} onChange={(v) => set('header.phones', v)} />
      <Txt label="سطر الإدارة" value={d.header.manager} onChange={(v) => set('header.manager', v)} ph="بإدارة: ..." />
      <Tog label="إظهار الشعار" value={d.header.logo} onChange={(v) => set('header.logo', v)} />
      <Pic label="الصورة الأولى" value={d.header.imgLeft} onChange={(v) => set('header.imgLeft', v)} art={d.header.artLeft} onArt={(v) => set('header.artLeft', v)} />
      {['frame', 'simple'].includes(d.template) && <Pic label="الصورة الثانية" value={d.header.imgRight} onChange={(v) => set('header.imgRight', v)} art={d.header.artRight} onArt={(v) => set('header.artRight', v)} />}
    </div>
  );
  if (sel === 'meta') return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-2 gap-3">
        <Txt label="بادئة الرقم" value={d.meta.prefix} onChange={(v) => set('meta.prefix', v)} />
        <Txt label="عبارة الزبون" value={d.meta.customer} onChange={(v) => set('meta.customer', v)} />
      </div>
      <Txt label="عبارة الاحترام" value={d.meta.respected} onChange={(v) => set('meta.respected', v)} />
      <Color label="لون رقم الفاتورة" value={d.colors.number} onChange={(v) => set('colors.number', v)} />
      <Tog label="إظهار نوع المستند (فاتورة بيع / أمر صيانة)" value={d.meta.title} onChange={(v) => set('meta.title', v)} />
      <Tog label="إظهار العنوان" value={d.meta.address} onChange={(v) => set('meta.address', v)} />
      <Tog label="إظهار اسم الآلية ونوعها" value={d.meta.machine} onChange={(v) => set('meta.machine', v)} />
    </div>
  );
  if (sel === 'total') return (
    <div className="flex flex-col gap-3">
      <Txt label="عبارة المجموع" value={d.total.label} onChange={(v) => set('total.label', v)} />
      <Tog label="كتابة المبلغ بالحروف" value={d.total.words} onChange={(v) => set('total.words', v)} />
      {d.total.words && <div className="grid grid-cols-2 gap-3">
        <Txt label="قبل المبلغ" value={d.total.wordsPrefix} onChange={(v) => set('total.wordsPrefix', v)} ph="فقط" />
        <Txt label="بعد المبلغ" value={d.total.wordsSuffix} onChange={(v) => set('total.wordsSuffix', v)} />
      </div>}
    </div>
  );
  if (sel === 'footer') return (
    <div className="flex flex-col gap-3">
      <Txt label="العبارة السفلية" value={d.footer.note} onChange={(v) => set('footer.note', v)} />
      <Txt label="عبارة التوقيع" value={d.footer.sign} onChange={(v) => set('footer.sign', v)} />
      <Pic label="صورة الختم" value={d.footer.stamp} onChange={(v) => set('footer.stamp', v)} />
      <Tog label="إظهار صورة الهوية الضريبية" value={d.footer.taxIds} onChange={(v) => set('footer.taxIds', v)} />
    </div>
  );
  if (sel === 'mark') return (
    <div className="flex flex-col gap-3">
      <Field label="العلامة المائية">
        <select className="ctl" value={d.mark.kind} onChange={(e) => set('mark.kind', e.target.value)}>
          <option value="logo">شعار الورشة</option><option value="text">نص</option><option value="none">بدون</option>
        </select>
      </Field>
      {d.mark.kind === 'text' && <Txt label="النص" value={d.mark.text} onChange={(v) => set('mark.text', v)} />}
      {d.mark.kind !== 'none' && <Range label="الشفافية" value={Math.round(d.mark.opacity * 100)} min={2} max={30} unit="%" onChange={(v) => set('mark.opacity', v / 100)} />}
      {d.mark.kind === 'logo' && <p className="text-[12px] text-muted">الشعار يُضاف من صفحة الإعدادات.</p>}
    </div>
  );

  // الجدول والأعمدة
  const key = sel.startsWith('col:') ? sel.slice(4) : null;
  const i = d.columns.findIndex((c) => c.key === key);
  const c = d.columns[i];
  const move = (dir) => update((x) => { const j = i + dir; if (j < 0 || j >= x.columns.length) return x; [x.columns[i], x.columns[j]] = [x.columns[j], x.columns[i]]; return x; });
  const missing = Object.keys(COLS).filter((k) => !d.columns.some((x) => x.key === k));
  return (
    <div className="flex flex-col gap-3.5">
      {c && (
        <div className="box !shadow-none p-3 flex flex-col gap-3 !bg-soft/50">
          <div className="flex items-center justify-between">
            <b>عمود «{c.label}»</b>
            <span className="flex gap-1">
              <button className="btn btn-sm !px-1.5" title="تحريك لليمين" onClick={() => move(-1)}><ChevronRight size={15} /></button>
              <button className="btn btn-sm !px-1.5" title="تحريك لليسار" onClick={() => move(1)}><ChevronLeft size={15} /></button>
            </span>
          </div>
          <Txt label="عنوان العمود" value={c.label} onChange={(v) => set(`columns.${i}.label`, v)} />
          <Range label="العرض" value={c.w || 15} min={4} max={60} unit="%" onChange={(v) => set(`columns.${i}.w`, v)} />
          <Color label="لون الرأس" value={d.colColors?.[c.key] || d.colors.primary} onChange={(v) => set(`colColors.${c.key}`, v)} />
        </div>
      )}
      <div>
        <span className="lbl">الأعمدة من اليمين إلى اليسار — اسحب لتغيير الترتيب</span>
        <ul className="flex flex-col gap-1">
          {d.columns.map((x, n) => (
            <li key={x.key} draggable
              onDragStart={(e) => e.dataTransfer.setData('text/col', x.key)}
              onDragOver={(e) => { e.preventDefault(); e.currentTarget.classList.add('!border-accent', 'bg-soft'); }}
              onDragLeave={(e) => e.currentTarget.classList.remove('!border-accent', 'bg-soft')}
              onDrop={(e) => { e.preventDefault(); e.currentTarget.classList.remove('!border-accent', 'bg-soft'); moveCol(e.dataTransfer.getData('text/col'), x.key); }}
              className={`flex items-center gap-2 px-2 h-9 rounded-ctl border cursor-grab active:cursor-grabbing transition ${x.key === key ? 'border-accent' : 'border-line'}`}>
              <GripVertical size={15} className="text-muted shrink-0" />
              <button className="flex-1 text-right" onClick={() => setSel(`col:${x.key}`)}>{x.label}</button>
              <button className="btn btn-ghost btn-sm !px-1.5" title={x.on ? 'إخفاء' : 'إظهار'} onClick={() => set(`columns.${n}.on`, !x.on)}>{x.on ? <Eye size={15} /> : <EyeOff size={15} className="text-muted" />}</button>
            </li>
          ))}
        </ul>
        {missing.length > 0 && (
          <div className="flex flex-wrap gap-1.5 mt-2">
            {missing.map((k) => <button key={k} className="tag h-7 border border-dashed border-line text-muted hover:text-ink" onClick={() => update((x) => { x.columns.push({ key: k, label: COLS[k], on: true, w: k === 'idx' ? 5 : 12 }); return x; })}><Plus size={13} />{COLS[k]}</button>)}
          </div>
        )}
      </div>
      <Range label="عدد الأسطر الفارغة في الورقة" value={d.table.rows} min={0} max={30} onChange={(v) => set('table.rows', v)} />
      <Tog label="خطوط منقطة بين الأسطر" value={d.table.lined} onChange={(v) => set('table.lined', v)} />
      <Tog label="ترقيم الأسطر الفارغة" value={d.table.numbered} onChange={(v) => set('table.numbered', v)} />
    </div>
  );
}
