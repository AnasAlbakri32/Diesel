import { useEffect, useRef, useState } from 'react';
import { Plus, Copy, Trash2, CheckCircle2, ChevronRight, ChevronLeft, Eye, EyeOff, MousePointerClick, ImagePlus, X, GripVertical,
  Type, Braces, Image as ImageIcon, Square, Circle, Minus, Table2, Sigma, Truck, Undo2, Redo2, ArrowUpToLine, ArrowDownToLine, AlignCenterHorizontal, Lock, Unlock, Grid3x3, RectangleHorizontal, Stamp, GripHorizontal } from 'lucide-react';
import { Page, Modal, Field, Input, useUI } from '../components/ui.jsx';
import { InvoiceSheet, PRESETS, ART, COLS, SAMPLE, SECTIONS, newDesign, layoutOf } from '../components/Invoice.jsx';
import { FreeSheet, newEl, uid, TOKENS, PAGE } from '../components/FreeSheet.jsx';
import { CLOSE } from '../components/InvTable.jsx';
import { readDesigns } from '../lib/designs.js';
import { FONTS, loadFont } from '../lib/theme.js';
import { readImage } from '../lib/image.js';
import { call } from '../lib/api.js';
import { useData } from '../App.jsx';

const PARTS = { page: 'الورقة والألوان', header: 'الترويسة', meta: 'بيانات الفاتورة', table: 'الجدول', total: 'المجموع', footer: 'أسفل الفاتورة', mark: 'العلامة المائية' };
const FREE_PARTS = { page: 'الورقة والألوان', table: 'الجدول', total: 'المجموع' };
const HEADS = { solid: 'خلفية ملوّنة', alt: 'لونان متناوبان', altgeo: 'هندسي', pill: 'مستديرة منفصلة', outline: 'إطار فقط', line: 'خط سفلي', dark: 'داكنة', soft: 'مظللة', gradient: 'متدرجة' };
const ZOOM = 0.78;

export default function Designer() {
  const { settings, ws, refresh } = useData();
  const { say, confirm } = useUI();
  const [st, setSt] = useState(() => readDesigns(settings));
  const [cur, setCur] = useState(st.active);
  const [sel, setSel] = useState('page');
  const [elSel, setElSel] = useState(null);
  const [gallery, setGallery] = useState(false);
  const [grid, setGrid] = useState(true);
  const [hist, setHist] = useState({ undo: [], redo: [] });
  const timer = useRef();
  const d = st.list.find((x) => x.id === cur) ?? st.list[0];
  const free = layoutOf(d) === 'free';
  const el = free && d.els?.find((e) => e.id === elSel);

  useEffect(() => { loadFont(d.font); }, [d.font]);

  // الحالة الأحدث دائماً عبر مرجع، حتى لا تعيد عمليات السحب الطويلة حالة قديمة عند الإفلات
  const stRef = useRef(st);
  stRef.current = st;
  const dragFrom = useRef(null);
  // حفظ تلقائي بعد توقف التعديل
  const persist = (next, snapshot = true) => {
    const prev = stRef.current;
    if (snapshot) setHist((h) => ({ undo: [...h.undo.slice(-40), prev], redo: [] }));
    stRef.current = next;
    setSt(next);
    // نماذج الفواتير والنموذج المعتمد خاصة بكل ورشة
    clearTimeout(timer.current);
    timer.current = setTimeout(() => call('designs_set', { designs: JSON.stringify(next.list), active: next.active }).then(refresh).catch((e) => say(e, true)), 600);
  };
  const undo = () => { if (!hist.undo.length) return; const prev = hist.undo.at(-1); setHist({ undo: hist.undo.slice(0, -1), redo: [...hist.redo, st] }); persist(prev, false); };
  const redo = () => { if (!hist.redo.length) return; const nx = hist.redo.at(-1); setHist({ undo: [...hist.undo, st], redo: hist.redo.slice(0, -1) }); persist(nx, false); };

  const update = (fn, snapshot = true) => { const cs = stRef.current; persist({ ...cs, list: cs.list.map((x) => (x.id === d.id ? fn(structuredClone(x)) : x)) }, snapshot); };
  const set = (path, v) => update((x) => { const k = path.split('.'); let o = x; k.slice(0, -1).forEach((p) => (o = o[p] ??= {})); o[k.at(-1)] = v; return x; });
  const moveSec = (from, to) => update((x) => {
    const o = [...(x.order || Object.keys(SECTIONS))]; const a = o.indexOf(from), b = o.indexOf(to);
    if (a < 0 || b < 0) return x; o.splice(a, 1); o.splice(b, 0, from); x.order = o; return x;
  });
  // سحب الختم: تُسجَّل الحالة قبل السحب مرة واحدة للتراجع، ويبقى الختم حيث أُفلت
  const stampAt = (p) => {
    if (p) { dragFrom.current ??= stRef.current; update((x) => { x.stampPos = p; return x; }, false); return; }
    const from = dragFrom.current; dragFrom.current = null;
    if (from) setHist((h) => ({ undo: [...h.undo.slice(-40), from], redo: [] }));
  };
  const moveCol = (from, to) => update((x) => {
    const a = x.columns.findIndex((c) => c.key === from), b = x.columns.findIndex((c) => c.key === to);
    if (a < 0 || b < 0 || a === b) return x;
    const [c] = x.columns.splice(a, 1); x.columns.splice(b, 0, c); return x;
  });

  // عمليات عناصر التصميم الحر
  const elUpdate = (id, patch, transient) => update((x) => { x.els = x.els.map((e) => (e.id === id ? { ...e, ...patch, st: patch.st ? { ...e.st, ...patch.st } : e.st } : e)); return x; }, !transient);
  const elAdd = (type, extra) => { const n = newEl(type, extra); update((x) => { x.els = [...(x.els || []), n]; return x; }); setElSel(n.id); };
  const elDel = () => { update((x) => { x.els = x.els.filter((e) => e.id !== elSel); return x; }); setElSel(null); };
  const elDup = () => { const n = { ...structuredClone(el), id: uid(), x: el.x + 16, y: el.y + 16 }; update((x) => { x.els = [...x.els, n]; return x; }); setElSel(n.id); };
  const elLayer = (dir) => update((x) => {
    const i = x.els.findIndex((e) => e.id === elSel); const [e] = x.els.splice(i, 1);
    x.els.splice(dir > 0 ? x.els.length : 0, 0, e); return x;
  });

  useEffect(() => {
    const k = (e) => {
      if (/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName)) return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); undo(); return; }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') { e.preventDefault(); redo(); return; }
      if (!el) return;
      const n = e.shiftKey ? 10 : 1;
      const mv = { ArrowUp: [0, -n], ArrowDown: [0, n], ArrowLeft: [-n, 0], ArrowRight: [n, 0] }[e.key];
      if (mv) { e.preventDefault(); elUpdate(el.id, { x: el.x + mv[0], y: el.y + mv[1] }); }
      if (e.key === 'Delete') elDel();
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'd') { e.preventDefault(); elDup(); }
    };
    addEventListener('keydown', k);
    return () => removeEventListener('keydown', k);
  });

  const add = (tpl) => {
    const n = newDesign(tpl);
    persist({ ...st, list: [...st.list, n] }); setCur(n.id); setGallery(false); setSel(layoutOf(n) === 'free' ? 'page' : 'header'); setElSel(null);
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

  const tools = [
    [Type, 'نص', () => elAdd('text')], [ImageIcon, 'الشعار', () => elAdd('image', { src: 'logo' })],
    [Square, 'مستطيل', () => elAdd('rect', { st: { fill: d.colors.accent + '33', stroke: d.colors.primary, sw: 1.5, radius: 0 } })],
    [RectangleHorizontal, 'إطار مستدير', () => elAdd('round', { st: { fill: '', stroke: d.colors.primary, sw: 2, radius: 18 } })],
    [Circle, 'دائرة', () => elAdd('ellipse', { st: { fill: d.colors.primary } })], [Minus, 'خط', () => elAdd('line', { st: { fill: d.colors.primary } })],
    [Truck, 'رسم آلية', () => elAdd('art', { st: { color: d.colors.primary } })], [Stamp, 'الختم', () => d.footer?.stamp ? elAdd('image', { src: 'stamp', w: 140, h: 140 }) : say('ارفع صورة الختم أولاً من «الورقة والألوان»', true)], [Table2, 'جدول المواد', () => elAdd('table')], [Sigma, 'المجموع', () => elAdd('total')],
  ];

  return (
    <Page title="تصميم الفواتير" sub={free ? 'مصمم حر: أضف العناصر واسحبها وغيّر أحجامها، واستخدم الحقول لتُملأ تلقائياً عند الطباعة' : 'اختر نموذجاً ثم انقر على أي جزء من الفاتورة لتعديل نصوصه وألوانه وصوره'}
      actions={<>
        <select className="ctl !w-56" value={d.id} onChange={(e) => { setCur(e.target.value); setElSel(null); setSel('page'); }}>
          {st.list.map((x) => <option key={x.id} value={x.id}>{x.name}{x.id === st.active ? ' (المعتمد)' : ''}</option>)}
        </select>
        <button className="btn" onClick={() => setGallery(true)}><Plus size={16} />نموذج جديد</button>
        <button className="btn btn-ghost" title="تراجع (Ctrl+Z)" disabled={!hist.undo.length} onClick={undo}><Undo2 size={16} /></button>
        <button className="btn btn-ghost" title="إعادة (Ctrl+Y)" disabled={!hist.redo.length} onClick={redo}><Redo2 size={16} /></button>
        <button className="btn btn-ghost" title="نسخ النموذج" onClick={dup}><Copy size={16} /></button>
        <button className="btn btn-ghost text-bad" title="حذف النموذج" onClick={del}><Trash2 size={16} /></button>
        <button className={`btn ${st.active === d.id ? '' : 'btn-main'}`} disabled={st.active === d.id} onClick={() => { persist({ ...st, active: d.id }); say(`اعتُمد النموذج لطباعة فواتير وأوامر صيانة «${ws.name}»`); }}>
          <CheckCircle2 size={16} />{st.active === d.id ? 'النموذج المعتمد' : 'اعتماد للطباعة'}
        </button>
      </>}>
      <div className="flex-1 min-h-0 flex gap-3">
        <aside className="w-80 shrink-0 box p-4 overflow-auto flex flex-col gap-3">
          {el ? <ElementInspector el={el} d={d} up={(p) => elUpdate(el.id, p)} onDel={elDel} onDup={elDup} onLayer={elLayer} onBack={() => setElSel(null)}
            onTable={() => { setElSel(null); setSel('table'); }} onTotal={() => { setElSel(null); setSel('total'); }} /> : <>
            <div className="flex flex-wrap gap-1.5">
              {Object.entries(free ? FREE_PARTS : PARTS).map(([k, l]) => (
                <button key={k} onClick={() => setSel(k)} className={`tag h-7 !px-2.5 border transition ${sel === k || (k === 'table' && sel.startsWith('col:')) ? 'bg-accent text-accent-ink border-transparent' : 'border-line text-muted hover:text-ink'}`}>{l}</button>
              ))}
            </div>
            <Inspector d={d} sel={sel} set={set} update={update} switchTpl={switchTpl} setSel={setSel} moveCol={moveCol} free={free} />
            {free && <p className="text-[12px] text-muted border-t border-line pt-3">انقر على أي عنصر في الورقة لتعديل خصائصه. الأسهم تحرّك العنصر، وDelete تحذفه، وCtrl+D تنسخه.</p>}
          </>}
        </aside>

        <div className="flex-1 min-w-0 rounded-box border border-line overflow-auto relative flex flex-col" style={{ background: 'repeating-conic-gradient(var(--card) 0 25%, var(--bg) 0 50%) 0 0/22px 22px' }}>
          <div className="sticky top-0 z-20 flex items-center gap-1.5 px-3 py-2 text-[12.5px] text-muted bg-bg/90 backdrop-blur border-b border-line flex-wrap">
            {free ? <>
              {tools.map(([I, l, fn]) => <button key={l} className="btn btn-sm !px-2.5" title={l} onClick={fn}><I size={15} />{l}</button>)}
              <FieldMenu onPick={(k) => elAdd('field', { text: `{${k}}` })} />
              <label className="btn btn-sm !px-2.5 cursor-pointer" title="صورة من الجهاز"><ImageIcon size={15} />صورة
                <input type="file" accept="image/*" hidden onChange={(e) => readImage(e.target.files[0], 900, 'image/png').then((src) => elAdd('image', { src, w: 200, h: 150 })).catch(() => {})} /></label>
              <button className={`btn btn-sm !px-2 mr-auto ${grid ? '!border-accent text-accent' : ''}`} title="الشبكة" onClick={() => setGrid(!grid)}><Grid3x3 size={15} /></button>
            </> : <>
              <MousePointerClick size={15} className="text-accent" />انقر لتحديد أي جزء · اسحب الأجزاء ورؤوس الأعمدة والختم لتغيير أماكنها · المحدد: <b className="text-ink">{sel.startsWith('col:') ? `عمود «${d.columns.find((c) => `col:${c.key}` === sel)?.label}»` : PARTS[sel]}</b>
              <span className="mr-auto">يُحفظ تلقائياً</span>
            </>}
          </div>
          <div className="p-4 flex justify-center">
            <div className="shadow-xl" style={{ zoom: ZOOM }}>
              {free
                ? <FreeSheet d={d} s={settings} doc={SAMPLE} edit={{ sel: elSel, onSel: setElSel, update: elUpdate, commit: () => {}, scale: ZOOM, grid }} />
                : <InvoiceSheet d={d} s={settings} doc={SAMPLE} sel={sel} onSel={setSel} onMove={moveCol} onMoveSec={moveSec} onStamp={stampAt} scale={ZOOM} />}
            </div>
          </div>
        </div>
      </div>

      {gallery && (
        <Modal title={`اختر نقطة البداية (${Object.keys(PRESETS).length} نموذجاً جاهزاً أو تصميم حر)`} onClose={() => setGallery(false)} xl>
          <div className="grid grid-cols-4 gap-3 overflow-auto pl-1">
            {[['blank', 'نموذج فارغ', 'ابدأ من ورقة بيضاء فيها الجدول والمجموع فقط وصمّم كل شيء بنفسك'],
              ['free', 'تصميم حر جاهز', 'نقطة بداية متكاملة بعناصر حرة قابلة للسحب والتعديل'],
              ...Object.entries(PRESETS).map(([k, p]) => [k, p.name, p.note])].map(([k, name, note]) => {
              const demo = newDesign(k);
              const fr = layoutOf(demo) === 'free';
              return (
                <button key={k} onClick={() => add(k)} className={`box !shadow-none p-3 text-right transition hover:!border-accent group ${fr ? '!border-accent/50 !bg-soft/40' : ''}`}>
                  <div className="h-56 overflow-hidden rounded-ctl border border-line bg-white pointer-events-none">
                    <div style={{ zoom: 0.33 }}>{fr
                      ? <FreeSheet d={demo} s={{ ...settings, company: settings.company || 'ورشة الديزل' }} doc={SAMPLE} />
                      : <InvoiceSheet d={{ ...demo, table: { ...demo.table, rows: 8 } }} s={{ ...settings, company: settings.company || 'ورشة الديزل' }} doc={SAMPLE} />}</div>
                  </div>
                  <div className="font-semibold mt-2 group-hover:text-accent">{name}</div>
                  <div className="text-[12px] text-muted leading-snug">{note}</div>
                </button>
              );
            })}
          </div>
        </Modal>
      )}
    </Page>
  );
}

function FieldMenu({ onPick }) {
  const [open, setOpen] = useState(false);
  return (
    <span className="relative">
      <button className="btn btn-sm !px-2.5" onClick={() => setOpen(!open)}><Braces size={15} />حقل بيانات</button>
      {open && (
        <div className="absolute z-30 top-full mt-1 right-0 box !bg-raise p-1 w-56 max-h-80 overflow-auto pop" onMouseLeave={() => setOpen(false)}>
          {Object.entries(TOKENS).map(([k, l]) => <button key={k} className="w-full text-right px-3 h-8 rounded-ctl hover:bg-soft text-[13px]" onClick={() => { onPick(k); setOpen(false); }}>{l}</button>)}
        </div>
      )}
    </span>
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

function Inspector({ d, sel, set, update, switchTpl, setSel, moveCol, free }) {
  const gapCtl = SECTIONS[sel] && !free && (
    <div className="box !shadow-none !bg-soft/50 p-3 flex flex-col gap-2">
      <span className="flex items-center gap-2 text-[13px]"><GripHorizontal size={16} className="text-accent" />اسحب «{SECTIONS[sel]}» في الفاتورة فوق جزء آخر لتبديل ترتيبهما</span>
      <Range label="المسافة قبل هذا الجزء" value={d.gaps?.[sel] ?? (sel === 'total' ? 6 : 10)} min={0} max={80} unit=" نقطة" onChange={(v) => set(`gaps.${sel}`, v)} />
    </div>
  );
  if (sel === 'page') return (
    <div className="flex flex-col gap-3.5">
      {!free && <Field label="النموذج">
        <select className="ctl" value={d.template} onChange={(e) => switchTpl(e.target.value)}>{Object.entries(PRESETS).map(([k, p]) => <option key={k} value={k}>{p.name}</option>)}</select>
      </Field>}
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
      {!free && <Tog label="إطار حول الورقة" value={!!d.page?.border} onChange={(v) => set('page.border', v)} />}
      <StampCtl d={d} set={set} />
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
      {gapCtl}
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
      {gapCtl}
      <Tog label="إطار حول خانة المجموع" value={d.total.border !== false} onChange={(v) => set('total.border', v)} />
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
      {gapCtl}
      <Txt label="العبارة السفلية" value={d.footer.note} onChange={(v) => set('footer.note', v)} />
      <Txt label="عبارة التوقيع" value={d.footer.sign} onChange={(v) => set('footer.sign', v)} />
      <Tog label="إطار حول أسفل الفاتورة" value={!!d.footer.frame} onChange={(v) => set('footer.frame', v)} />
      <Tog label="خط فاصل أعلى أسفل الفاتورة" value={!!d.footer.line} onChange={(v) => set('footer.line', v)} />
      <StampCtl d={d} set={set} />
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
      {gapCtl}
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
      <Field label="أسلوب رؤوس الأعمدة">
        <select className="ctl" value={d.heads || ''} onChange={(e) => set('heads', e.target.value)}>{Object.entries(HEADS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
      </Field>
      <Tog label="عدد الأسطر تلقائي (أسطر بعدد الفقرات فقط)" value={!!d.table.auto} onChange={(v) => set('table.auto', v)} />
      {!free && <Range label={d.table.auto ? 'أقصى عدد أسطر في الورقة (وما زاد يُنقل لصفحة جديدة)' : 'عدد أسطر الورقة (وما زاد يُنقل لصفحة جديدة)'} value={d.table.rows} min={6} max={30} onChange={(v) => set('table.rows', v)} />}
      {free && <p className="text-[12px] text-muted">{d.table.auto ? 'أقصى' : ''} عدد أسطر الصفحة يتحدد من ارتفاع عنصر الجدول، والبنود الزائدة تُطبع في صفحات متسلسلة.</p>}
      {d.table.auto ? <p className="text-[12px] text-muted leading-6 bg-raise border border-line rounded-ctl px-3 py-2">قفل الفاتورة معطّل لأن الجدول لا يحتوي أسطراً فارغة؛ ينتهي الجدول بآخر فقرة.</p> : <>
      <span className="lbl !mb-0 mt-1">قفل الفاتورة بعد آخر فقرة</span>
      <div className="grid grid-cols-2 gap-1.5">
        {Object.entries(CLOSE).map(([k, l]) => <button key={k} type="button" onClick={() => set('table.close', k)}
          className={`tag h-8 justify-center border ${(d.table.close ?? 'wave') === k ? 'bg-accent text-accent-ink border-transparent' : 'border-line text-muted hover:text-ink'}`}>{l}</button>)}
      </div>
      <Tog label="كتابة عدد الفقرات على خط القفل" value={d.table.closeText !== false} onChange={(v) => set('table.closeText', v)} />
      <Color label="لون قلم القفل" value={d.table.closeColor || '#1F3B8F'} onChange={(v) => set('table.closeColor', v)} />
      </>}
      <Tog label="خطوط منقطة بين الأسطر" value={d.table.lined} onChange={(v) => set('table.lined', v)} />
      {!d.table.auto && <Tog label="ترقيم الأسطر الفارغة" value={d.table.numbered} onChange={(v) => set('table.numbered', v)} />}
    </div>
  );
}

/* ---------- خصائص عنصر التصميم الحر ---------- */

const ELNAME = { text: 'نص', image: 'صورة', shape: 'شكل', table: 'جدول المواد', total: 'المجموع', art: 'رسم' };

function ElementInspector({ el, d, up, onDel, onDup, onLayer, onBack, onTable, onTotal }) {
  const st = el.st || {};
  const S = (k) => (v) => up({ st: { [k]: v } });
  const num = (k, label, min = 0, max = 2000) => (
    <label className="block"><span className="lbl">{label}</span>
      <input className="ctl num !h-9" type="number" min={min} max={max} value={Math.round(el[k])} onChange={(e) => up({ [k]: +e.target.value || 0 })} /></label>
  );
  const seg = (k, opts) => (
    <div className="inline-flex p-0.5 gap-0.5 rounded-ctl bg-card border border-line w-full">
      {opts.map(([v, l]) => <button key={v} type="button" onClick={() => S(k)(v)} className={`flex-1 h-7 rounded-[6px] text-[12.5px] ${(st[k] ?? opts[0][0]) === v ? 'bg-raise shadow-sm text-accent font-semibold' : 'text-muted'}`}>{l}</button>)}
    </div>
  );
  const fillRow = (label, k = 'fill') => (
    <div className="flex items-center gap-2">
      <div className="flex-1"><Color label={label} value={st[k] || '#ffffff'} onChange={S(k)} /></div>
      <button type="button" className={`tag h-7 border ${!st[k] ? 'border-accent text-accent' : 'border-line text-muted'}`} onClick={() => S(k)('')}>بدون</button>
    </div>
  );

  return (
    <div className="flex flex-col gap-3.5">
      <div className="flex items-center justify-between">
        <button className="btn btn-ghost btn-sm !px-1.5" onClick={onBack}><ChevronRight size={16} />خصائص الورقة</button>
        <span className="tag bg-soft text-accent">{ELNAME[el.type]}</span>
      </div>
      <div className="flex gap-1">
        <button className="btn btn-sm !px-2" title="إلى الأمام" onClick={() => onLayer(1)}><ArrowUpToLine size={15} /></button>
        <button className="btn btn-sm !px-2" title="إلى الخلف" onClick={() => onLayer(-1)}><ArrowDownToLine size={15} /></button>
        <button className="btn btn-sm !px-2" title="توسيط أفقي في الورقة" onClick={() => up({ x: Math.round((PAGE.w - el.w) / 2) })}><AlignCenterHorizontal size={15} /></button>
        <button className="btn btn-sm !px-2" title={el.lock ? 'فك القفل' : 'قفل العنصر'} onClick={() => up({ lock: !el.lock })}>{el.lock ? <Lock size={15} /> : <Unlock size={15} />}</button>
        <button className="btn btn-sm !px-2" title="نسخ (Ctrl+D)" onClick={onDup}><Copy size={15} /></button>
        <button className="btn btn-sm !px-2 text-bad mr-auto" title="حذف (Delete)" onClick={onDel}><Trash2 size={15} /></button>
      </div>
      <div className="grid grid-cols-4 gap-2">{num('x', 'س')}{num('y', 'ص')}{num('w', 'العرض', 4)}{num('h', 'الارتفاع', 2)}</div>

      {el.type === 'text' && <>
        <Field label="النص (الحقول بين أقواس تُملأ تلقائياً)">
          <textarea className="ctl" rows={3} value={el.text} onChange={(e) => up({ text: e.target.value })} />
        </Field>
        <select className="ctl" value="" onChange={(e) => e.target.value && up({ text: `${el.text || ''}{${e.target.value}}` })}>
          <option value="">+ إدراج حقل بيانات…</option>{Object.entries(TOKENS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
        </select>
        <Range label="حجم الخط" value={st.size || 15} min={8} max={72} onChange={S('size')} />
        {seg('weight', [[600, 'عادي'], [400, 'رفيع'], [800, 'عريض']])}
        {seg('align', [['right', 'يمين'], ['center', 'وسط'], ['left', 'يسار']])}
        {seg('valign', [['center', 'منتصف'], ['top', 'أعلى'], ['bottom', 'أسفل']])}
        <Color label="لون النص" value={st.color || '#1a1a1a'} onChange={S('color')} />
        {fillRow('لون الخلفية')}
        <Range label="سُمك الإطار" value={st.sw || 0} min={0} max={8} step={0.5} onChange={S('sw')} />
        {!!st.sw && <Color label="لون الإطار" value={st.stroke || '#333333'} onChange={S('stroke')} />}
        <Range label="استدارة الزوايا" value={st.radius || 0} min={0} max={60} onChange={S('radius')} />
        <Tog label="خط منقط أسفل النص" value={!!st.borderBottom} onChange={(v) => S('borderBottom')(v ? 1 : 0)} />
      </>}

      {el.type === 'image' && <>
        <Field label="مصدر الصورة">
          <select className="ctl" value={['logo', 'tax_front', 'tax_back'].includes(el.src) ? el.src : 'custom'} onChange={(e) => e.target.value !== 'custom' && up({ src: e.target.value })}>
            <option value="logo">شعار الورشة</option><option value="tax_front">الهوية الضريبية (وجه)</option><option value="tax_back">الهوية الضريبية (ظهر)</option><option value="custom">صورة مرفوعة</option>
          </select>
        </Field>
        <Pic label="رفع صورة" value={['logo', 'tax_front', 'tax_back'].includes(el.src) ? '' : el.src} onChange={(v) => up({ src: v || 'logo' })} />
        {seg('fit', [['contain', 'احتواء'], ['cover', 'ملء']])}
        <Range label="استدارة الزوايا" value={st.radius || 0} min={0} max={200} onChange={S('radius')} />
        <Range label="سُمك الإطار" value={st.sw || 0} min={0} max={8} onChange={S('sw')} />
      </>}

      {el.type === 'art' && <>
        <Field label="الرسم"><select className="ctl" value={el.art} onChange={(e) => up({ art: e.target.value })}>{Object.entries(ART).filter(([k]) => k !== 'none').map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></Field>
        <Color label="اللون" value={st.color || '#333333'} onChange={S('color')} />
      </>}

      {el.type === 'shape' && <>
        {fillRow(el.shape === 'line' ? 'لون الخط' : 'لون التعبئة')}
        {el.shape !== 'line' && <>
          <Range label="سُمك الإطار" value={st.sw || 0} min={0} max={10} step={0.5} onChange={S('sw')} />
          {!!st.sw && <><Color label="لون الإطار" value={st.stroke || '#333333'} onChange={S('stroke')} /><Tog label="إطار متقطع" value={!!st.dash} onChange={S('dash')} /></>}
          {el.shape === 'rect' && <Range label="استدارة الزوايا" value={st.radius || 0} min={0} max={120} onChange={S('radius')} />}
        </>}
      </>}

      {el.type === 'table' && <button className="btn" onClick={onTable}><Table2 size={15} />الأعمدة والرؤوس وقفل الفاتورة</button>}
      {el.type === 'total' && <button className="btn" onClick={onTotal}><Sigma size={15} />عبارة المجموع والكتابة بالحروف</button>}
      {el.type !== 'table' && el.type !== 'total' && <Range label="الشفافية" value={Math.round((st.opacity ?? 1) * 100)} min={5} max={100} unit="%" onChange={(v) => S('opacity')(v / 100)} />}
    </div>
  );
}

/** الختم الإلكتروني: صورة شفافة تُرفع مرة وتُسحب إلى أي مكان في الفاتورة */
function StampCtl({ d, set }) {
  const p = { x: 70, y: 930, w: 130, r: -8, ...d.stampPos };
  return (
    <div className="box !shadow-none p-3 flex flex-col gap-2.5">
      <span className="font-semibold text-[13.5px] flex items-center gap-2"><Stamp size={16} className="text-accent" />الختم الإلكتروني</span>
      <Pic label="صورة الختم (يُفضّل PNG بخلفية شفافة)" value={d.footer?.stamp} onChange={(v) => set('footer.stamp', v)} />
      {d.footer?.stamp && layoutOf(d) !== 'free' && <>
        <Tog label="إظهار الختم في الفاتورة" value={p.on !== false} onChange={(v) => set('stampPos', { ...p, on: v })} />
        <Range label="دوران الختم" value={p.r} min={-45} max={45} unit="°" onChange={(v) => set('stampPos', { ...p, r: v })} />
        <p className="text-[12px] text-muted">اسحب الختم في الفاتورة إلى المكان الذي تريده، وغيّر حجمه من زاويته.</p>
      </>}
      {d.footer?.stamp && layoutOf(d) === 'free' && <p className="text-[12px] text-muted">أضف الختم من زر «الختم» في شريط الأدوات ثم اسحبه حيث تريد.</p>}
    </div>
  );
}
