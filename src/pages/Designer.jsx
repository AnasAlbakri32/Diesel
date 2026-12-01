import { useEffect, useRef, useState } from 'react';
import { Plus, Copy, Trash2, CheckCircle2, ChevronRight, ChevronLeft, Eye, EyeOff, MousePointerClick, ImagePlus, X, GripVertical,
  Type, Braces, Image as ImageIcon, Square, Circle, Minus, Table2, Sigma, Truck, Undo2, Redo2, ArrowUpToLine, ArrowDownToLine, AlignCenterHorizontal, Lock, Unlock, Grid3x3, RectangleHorizontal, Stamp, GripHorizontal, ChevronUp, ChevronDown, LayoutTemplate, List as ListIcon, Shapes, Frame, RotateCw, AlignStartVertical, AlignEndVertical, AlignStartHorizontal, AlignEndHorizontal, AlignCenterVertical, Layers } from 'lucide-react';
import { Page, Modal, Field, Input, useUI } from '../components/ui.jsx';
import { InvoiceSheet, PRESETS, ART, COLS, SAMPLE, SECTIONS, newDesign, layoutOf } from '../components/Invoice.jsx';
import { FreeSheet, newEl, uid, TOKENS, PAGE, SHAPES, FRAMES, TEXT_SHAPES, MASKS, BULLETS, BLOCKS, BLOCK_H, block, ROW_H } from '../components/FreeSheet.jsx';
import { CLOSE } from '../components/InvTable.jsx';
import { readDesigns } from '../lib/designs.js';
import { loadFont } from '../lib/theme.js';
import FontPick from '../components/FontPick.jsx';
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

  useEffect(() => { loadFont(d.font); (d.els || []).forEach((e) => e.st?.font && loadFont(e.st.font)); }, [d]);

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
  const blockAdd = (k) => {
    const els = d.els || [];
    const low = els.filter((e) => e.type !== 'frame').reduce((m, e) => Math.max(m, e.y + e.h), 0);
    const y = k === 'foot_band' ? PAGE.h - 46 : k === 'frame' ? 16 : Math.min(low ? low + 12 : 0, PAGE.h - (BLOCK_H[k] || 60));
    const add = block(k, y, d.colors);
    // الإطار يوضع خلف كل العناصر
    update((x) => { x.els = k === 'frame' ? [...add, ...(x.els || [])] : [...(x.els || []), ...add]; return x; });
    setElSel(null);
  };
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

  const P = d.colors.primary, A2 = d.colors.accent;
  const menus = [
    [LayoutTemplate, 'أقسام جاهزة', Object.entries(BLOCKS).map(([k, l]) => [l, () => blockAdd(k)])],
    [Type, 'نص', Object.entries(TEXT_SHAPES).map(([k, l]) => [k === 'none' ? 'نص عادي' : `نص ${l}`, () => elAdd('text', { text: k === 'box' ? '' : 'نص جديد',
      w: k === 'box' ? 360 : k === 'circle' ? 90 : 240, h: k === 'box' ? 110 : k === 'circle' ? 90 : 44,
      st: { size: 16, weight: 700, align: 'center', valign: 'center', shape: k, color: ['pill', 'ribbon', 'tag', 'slant', 'circle'].includes(k) ? '#ffffff' : '#1a1a1a',
        fill: ['pill', 'ribbon', 'tag', 'slant', 'circle'].includes(k) ? P : '', stroke: P, sw: k === 'box' ? 1.5 : k === 'underline' ? 2 : 0, title: k === 'box' ? 'عنوان المجموعة' : undefined, radius: k === 'box' ? 10 : 0 } })])],
    [ListIcon, 'مجموعة أسطر', [['قائمة نقطية', () => elAdd('lines')], ['قائمة مرقمة', () => elAdd('lines', { st: { size: 14, weight: 600, bullet: 'num', cols: 1, gap: 2 } })],
      ['قائمة بعمودين', () => elAdd('lines', { w: 500, text: 'سطر 1\nسطر 2\nسطر 3\nسطر 4', st: { size: 14, weight: 600, bullet: 'check', cols: 2, gap: 2 } })],
      ['أسطر بفواصل', () => elAdd('lines', { text: 'رقم الفاتورة: {no}\nالتاريخ: {date}\nالزبون: {customer}', st: { size: 14, weight: 600, bullet: 'none', cols: 1, gap: 4, sep: 'dot' } })]]],
    [Shapes, 'أشكال', Object.entries(SHAPES).map(([k, l]) => [l, () => elAdd(k === 'line' ? 'line' : k === 'vline' ? 'shape' : k === 'ellipse' ? 'ellipse' : k === 'rect' ? 'rect' : 'shape',
      { shape: k, ...(k === 'vline' ? { w: 4, h: 200 } : {}), st: k === 'line' || k === 'vline' ? { fill: P } : k === 'rect' ? { fill: A2 + '33', stroke: P, sw: 1.5, radius: 0 } : { fill: P } })])],
    [Frame, 'إطارات', Object.entries(FRAMES).map(([k, l]) => [l, () => elAdd('frame', { frame: k, x: 34, y: 300, w: 400, h: 200, st: { stroke: P, sw: 2, gap: 5, radius: k === 'rounded' ? 16 : 0 } })])],
    [ImageIcon, 'صور', [['شعار الورشة', () => elAdd('image', { src: 'logo' })], ['شعار داخل دائرة', () => elAdd('image', { src: 'logo', st: { fit: 'contain', mask: 'circle', fill: '#ffffff', sw: 3, stroke: P } })],
      ['مجموعة صور (معرض)', () => elAdd('gallery')], ['الختم', () => (d.footer?.stamp ? elAdd('image', { src: 'stamp', w: 140, h: 140 }) : say('ارفع صورة الختم أولاً من «الورقة والألوان»', true))],
      ['الهوية الضريبية (وجه)', () => elAdd('image', { src: 'tax_front', w: 180, h: 115 })], ['الهوية الضريبية (ظهر)', () => elAdd('image', { src: 'tax_back', w: 180, h: 115 })],
      ['رسم آلية', () => elAdd('art', { st: { color: P } })]], (f) => readImage(f, 1000, 'image/png').then((src) => elAdd('image', { src, w: 200, h: 150 })).catch(() => {})],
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
            <Inspector d={d} sel={sel} set={set} update={update} switchTpl={switchTpl} setSel={setSel} moveCol={moveCol} free={free} elSelected={elSel} onElSel={setElSel} />
            {free && <p className="text-[12px] text-muted border-t border-line pt-3">انقر على أي عنصر في الورقة لتعديل خصائصه. الأسهم تحرّك العنصر، وDelete تحذفه، وCtrl+D تنسخه.</p>}
          </>}
        </aside>

        <div className="flex-1 min-w-0 rounded-box border border-line overflow-auto relative flex flex-col" style={{ background: 'repeating-conic-gradient(var(--card) 0 25%, var(--bg) 0 50%) 0 0/22px 22px' }}>
          <div className="sticky top-0 z-20 flex items-center gap-1.5 px-3 py-2 text-[12.5px] text-muted bg-bg/90 backdrop-blur border-b border-line flex-wrap">
            {free ? <>
              {menus.map(([I, l, items, upload]) => <ToolMenu key={l} icon={I} label={l} items={items} upload={upload} />)}
              <FieldMenu onPick={(k) => elAdd('field', { text: `{${k}}` })} />
              <button className="btn btn-sm !px-2.5" onClick={() => elAdd('table')}><Table2 size={15} />جدول المواد</button>
              <button className="btn btn-sm !px-2.5" onClick={() => elAdd('total')}><Sigma size={15} />المجموع</button>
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
            {[['blank', 'تصميم من الصفر', 'ورقة بيضاء بأدوات كاملة: أقسام جاهزة، أشكال، إطارات، نصوص بأشكال، صور بأشكال وعدد تختاره، ومجموعات أسطر'],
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

function ToolMenu({ icon: I, label, items, upload }) {
  const [open, setOpen] = useState(false);
  return (
    <span className="relative" onMouseLeave={() => setOpen(false)}>
      <button className={`btn btn-sm !px-2.5 ${open ? '!border-accent text-accent' : ''}`} onClick={() => setOpen(!open)}><I size={15} />{label}<ChevronDown size={13} className="text-muted" /></button>
      {open && (
        <div className="absolute z-30 top-full right-0 pt-1">
          <div className="box !bg-raise p-1 w-56 max-h-96 overflow-auto pop">
            {items.map(([l, fn]) => <button key={l} className="w-full text-right px-3 h-8 rounded-ctl hover:bg-soft text-[13px]" onClick={() => { fn(); setOpen(false); }}>{l}</button>)}
            {upload && <label className="w-full flex items-center gap-2 px-3 h-8 rounded-ctl hover:bg-soft text-[13px] cursor-pointer text-accent border-t border-line mt-1"><ImagePlus size={14} />صورة من الجهاز…
              <input type="file" accept="image/*" hidden onChange={(e) => { upload(e.target.files[0]); setOpen(false); }} /></label>}
          </div>
        </div>
      )}
    </span>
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
/** أسطر متعددة: كل سطر في حقل، مع إضافة وحذف وتحريك */
function HeaderLines({ label, value, onChange, ph }) {
  const arr = (value ?? '').split('\n');
  const list = arr.length ? arr : [''];
  const put = (a) => onChange(a.join('\n'));
  return (
    <div>
      <span className="lbl flex justify-between"><span>{label}</span><span className="num">{list.filter((x) => x.trim()).length} سطر</span></span>
      <div className="flex flex-col gap-1">
        {list.map((l, i) => (
          <div key={i} className="flex gap-1">
            <input className="ctl !h-8 flex-1" value={l} placeholder={i === 0 ? ph?.split('\n')[0] : ''} onChange={(e) => put(list.map((x, j) => (j === i ? e.target.value : x)))} />
            <button type="button" className="btn btn-ghost btn-sm !px-1" title="أعلى" disabled={!i} onClick={() => { const a = [...list]; [a[i - 1], a[i]] = [a[i], a[i - 1]]; put(a); }}><ChevronUp size={14} /></button>
            <button type="button" className="btn btn-ghost btn-sm !px-1 text-bad" title="حذف السطر" onClick={() => put(list.filter((_, j) => j !== i))}><X size={14} /></button>
          </div>
        ))}
        <button type="button" className="tag h-7 border border-dashed border-line text-muted hover:text-ink self-start" onClick={() => put([...list, ''])}><Plus size={13} />سطر جديد</button>
      </div>
    </div>
  );
}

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

function Inspector({ d, sel, set, update, switchTpl, setSel, moveCol, free, elSelected, onElSel }) {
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
        <Field label="الخط"><FontPick value={d.font} onChange={(v) => set('font', v)} /></Field>
        <Field label="حجم الورقة"><select className="ctl" value={d.paper} onChange={(e) => set('paper', e.target.value)}><option>A4</option><option>A5</option></select></Field>
      </div>
      <span className="lbl !mb-0 mt-1">الألوان</span>
      <Color label="اللون الأساسي" value={d.colors.primary} onChange={(v) => set('colors.primary', v)} />
      <Color label="اللون الثانوي" value={d.colors.secondary} onChange={(v) => set('colors.secondary', v)} />
      <Color label="لون مساعد" value={d.colors.accent} onChange={(v) => set('colors.accent', v)} />
      <Color label="لون النص" value={d.colors.ink} onChange={(v) => set('colors.ink', v)} />
      {free && <Color label="لون خلفية الورقة" value={d.page?.bg || '#ffffff'} onChange={(v) => set('page.bg', v)} />}
      {free && !(d.els || []).some((e) => e.type === 'table') && <p className="text-[12px] text-bad bg-bad/10 rounded-ctl px-3 py-2">أضف «جدول المواد» حتى تظهر بنود الفاتورة عند الطباعة.</p>}
      {free && <LayerList d={d} sel={elSelected} onSel={onElSel} update={update} />}
      {!free && <Tog label="إطار حول الورقة" value={!!d.page?.border} onChange={(v) => set('page.border', v)} />}
      {!free && <>
        <span className="lbl !mb-0 mt-1">هوامش الورقة</span>
        <Range label="الهامش العلوي" value={d.page?.padT ?? 34} min={0} max={200} unit=" نقطة" onChange={(v) => set('page.padT', v)} />
        <Range label="الهامش الجانبي" value={d.page?.padX ?? 34} min={0} max={120} unit=" نقطة" onChange={(v) => set('page.padX', v)} />
        <Range label="الهامش السفلي" value={d.page?.padB ?? 34} min={0} max={200} unit=" نقطة" onChange={(v) => set('page.padB', v)} />
      </>}
      <StampCtl d={d} set={set} />
    </div>
  );
  if (sel === 'header') return (
    <div className="flex flex-col gap-3">
      <p className="text-[12px] text-muted">الحقول الفارغة تأخذ قيمتها من بيانات الورشة في الإعدادات.</p>
      <Txt label="اسم الشركة" value={d.header.name} onChange={(v) => set('header.name', v)} />
      <HeaderLines label="أسطر الترويسة" value={d.header.text ?? [d.header.line1, d.header.line2].filter(Boolean).join('\n')} onChange={(v) => set('header.text', v)}
        ph={'لتصليح وتأهيل كافة أنواع الآليات\nوالمعدات الديزل وبيع المواد الاحتياطية'} />
      <HeaderLines label="قائمة الخدمات" value={d.header.services} onChange={(v) => set('header.services', v)} ph="تعمير المكائن والكيرات - حدادة - وايرمان" />
      <Range label="حجم نصوص الترويسة" value={Math.round((d.header.scale || 1) * 100)} min={70} max={130} step={5} unit="%" onChange={(v) => set('header.scale', v / 100)} />
      <p className="text-[12px] text-muted -mt-1">تتسع الترويسة تلقائياً بعدد الأسطر، وتصغر خطوطها تدريجياً كلما زادت الأسطر لتبقى متناسقة.</p>
      <Txt label="العنوان" value={d.header.address} onChange={(v) => set('header.address', v)} />
      <Txt label="أرقام الهاتف" value={d.header.phones} onChange={(v) => set('header.phones', v)} />
      <Txt label="سطر الإدارة" value={d.header.manager} onChange={(v) => set('header.manager', v)} ph="بإدارة: ..." />
      <Tog label="إظهار الشعار" value={d.header.logo} onChange={(v) => set('header.logo', v)} />
      <Pic label="الصورة الأولى" value={d.header.imgLeft} onChange={(v) => set('header.imgLeft', v)} art={d.header.artLeft} onArt={(v) => set('header.artLeft', v)} />
      {['frame', 'simple', 'center', 'ribbon'].includes(layoutOf(d)) && <Pic label="الصورة الثانية" value={d.header.imgRight} onChange={(v) => set('header.imgRight', v)} art={d.header.artRight} onArt={(v) => set('header.artRight', v)} />}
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
      <Tog label="إظهار عنوان الزبون (إن وُجد)" value={d.meta.address} onChange={(v) => set('meta.address', v)} />
      <Tog label="إظهار هاتف الزبون (إن وُجد)" value={d.meta.phone !== false} onChange={(v) => set('meta.phone', v)} />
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
      <div className="box !shadow-none p-3 flex flex-col gap-2.5">
        <span className="font-semibold text-[13.5px]">موضع أسفل الفاتورة والمسافة تحته</span>
        <div className="inline-flex p-0.5 gap-0.5 rounded-ctl bg-card border border-line w-full">
          {[[false, 'بعد المجموع مباشرة'], [true, 'مثبّت في نهاية الورقة']].map(([v, l]) => (
            <button key={l} type="button" onClick={() => set('footer.pin', v)} className={`flex-1 h-7 rounded-[6px] text-[12.5px] ${!!d.footer.pin === v ? 'bg-raise shadow-sm text-accent font-semibold' : 'text-muted'}`}>{l}</button>))}
        </div>
        {d.footer.pin
          ? <Range label="المسافة أسفل الفاتورة (من حافة الورقة)" value={d.footer.bottom ?? 34} min={0} max={400} unit=" نقطة" onChange={(v) => set('footer.bottom', v)} />
          : <Range label="المسافة بين المجموع وأسفل الفاتورة" value={d.gaps?.footer ?? 10} min={0} max={400} unit=" نقطة" onChange={(v) => set('gaps.footer', v)} />}
        <Range label="الهامش السفلي للورقة" value={d.page?.padB ?? 34} min={0} max={200} unit=" نقطة" onChange={(v) => set('page.padB', v)} />
      </div>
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

const ELNAME = { text: 'نص', image: 'صورة', shape: 'شكل', table: 'جدول المواد', total: 'المجموع', art: 'رسم', frame: 'إطار', lines: 'مجموعة أسطر', gallery: 'مجموعة صور' };
const M = 34;

function ElementInspector({ el, d, up, onDel, onDup, onLayer, onBack, onTable, onTotal }) {
  const st = el.st || {};
  const S = (k) => (v) => up({ st: { [k]: v } });
  const num = (k, label, min = 0, max = 2000) => (
    <label className="block"><span className="lbl">{label}</span>
      <input className="ctl num !h-9" type="number" min={min} max={max} value={Math.round(el[k])} onChange={(e) => up({ [k]: +e.target.value || 0 })} /></label>
  );
  const seg = (k, opts, def) => (
    <div className="inline-flex p-0.5 gap-0.5 rounded-ctl bg-card border border-line w-full">
      {opts.map(([v, l]) => <button key={String(v)} type="button" onClick={() => S(k)(v)} className={`flex-1 h-7 rounded-[6px] text-[12px] ${(st[k] ?? def ?? opts[0][0]) === v ? 'bg-raise shadow-sm text-accent font-semibold' : 'text-muted'}`}>{l}</button>)}
    </div>
  );
  const pick = (label, k, map, def) => (
    <Field label={label}><select className="ctl" value={st[k] ?? def} onChange={(e) => S(k)(e.target.value)}>{Object.entries(map).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></Field>
  );
  const fillRow = (label, k = 'fill') => (
    <div className="flex items-center gap-2">
      <div className="flex-1"><Color label={label} value={st[k] || '#ffffff'} onChange={S(k)} /></div>
      <button type="button" className={`tag h-7 border ${!st[k] ? 'border-accent text-accent' : 'border-line text-muted'}`} onClick={() => S(k)('')}>بدون</button>
    </div>
  );
  // تعبئة بلون واحد أو بتدرج لونين مع زاوية
  const paint = (label = 'لون التعبئة') => <>
    {fillRow(label)}
    {st.fill && <>
      <Tog label="تدرّج لوني" value={!!st.fill2} onChange={(v) => S('fill2')(v ? d.colors.accent : '')} />
      {st.fill2 && <><Color label="اللون الثاني" value={st.fill2} onChange={S('fill2')} /><Range label="اتجاه التدرج" value={st.angle ?? 90} min={0} max={360} step={15} unit="°" onChange={S('angle')} /></>}
    </>}
  </>;
  const stroke = (max = 10) => <>
    <Range label="سُمك الإطار" value={st.sw || 0} min={0} max={max} step={0.5} onChange={S('sw')} />
    {!!st.sw && <><Color label="لون الإطار" value={st.stroke || '#333333'} onChange={S('stroke')} />
      {seg('dash', [[false, 'متصل'], ['dash', 'متقطع'], ['dot', 'منقط']])}</>}
  </>;
  const common = <>
    <Range label="الدوران" value={st.rot || 0} min={-180} max={180} unit="°" onChange={S('rot')} />
    <Range label="الظل" value={st.shadow || 0} min={0} max={12} onChange={S('shadow')} />
    <Range label="الشفافية" value={Math.round((st.opacity ?? 1) * 100)} min={5} max={100} unit="%" onChange={(v) => S('opacity')(v / 100)} />
  </>;
  // ضبط المحاذاة نسبة إلى هوامش الورقة
  const align = [
    [AlignStartHorizontal, 'محاذاة لليمين', { x: PAGE.w - M - el.w }], [AlignCenterHorizontal, 'توسيط أفقي', { x: Math.round((PAGE.w - el.w) / 2) }], [AlignEndHorizontal, 'محاذاة لليسار', { x: M }],
    [AlignStartVertical, 'إلى الأعلى', { y: M }], [AlignCenterVertical, 'توسيط عمودي', { y: Math.round((PAGE.h - el.h) / 2) }], [AlignEndVertical, 'إلى الأسفل', { y: PAGE.h - M - el.h }],
    [RectangleHorizontal, 'بعرض الورقة بين الهوامش', { x: M, w: PAGE.w - M * 2 }],
  ];
  const lines = (el.text || '').split('\n');
  const setCount = (n) => {
    const a = [...lines];
    while (a.length < n) a.push(`سطر ${a.length + 1}`);
    up({ text: a.slice(0, Math.max(1, n)).join('\n') });
  };
  const imgSrc = (v, on) => (
    <div className="flex gap-2 items-center">
      <select className="ctl flex-1" value={['logo', 'tax_front', 'tax_back', 'stamp'].includes(v) ? v : v ? 'custom' : ''} onChange={(e) => e.target.value !== 'custom' && on(e.target.value)}>
        <option value="">— فارغ —</option><option value="logo">شعار الورشة</option><option value="stamp">الختم</option><option value="tax_front">الهوية الضريبية (وجه)</option><option value="tax_back">الهوية الضريبية (ظهر)</option><option value="custom">صورة مرفوعة</option>
      </select>
      <label className="btn btn-sm !px-2 cursor-pointer" title="رفع صورة"><ImagePlus size={15} />
        <input type="file" accept="image/*" hidden onChange={(e) => readImage(e.target.files[0], 1000, 'image/png').then(on).catch(() => {})} /></label>
    </div>
  );

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <button className="btn btn-ghost btn-sm !px-1.5" onClick={onBack}><ChevronRight size={16} />خصائص الورقة</button>
        <span className="tag bg-soft text-accent">{ELNAME[el.type]}{el.type === 'shape' && el.shape ? ` · ${SHAPES[el.shape] || ''}` : ''}</span>
      </div>
      <div className="flex gap-1 flex-wrap">
        <button className="btn btn-sm !px-2" title="إلى الأمام" onClick={() => onLayer(1)}><ArrowUpToLine size={15} /></button>
        <button className="btn btn-sm !px-2" title="إلى الخلف" onClick={() => onLayer(-1)}><ArrowDownToLine size={15} /></button>
        <button className="btn btn-sm !px-2" title={el.lock ? 'فك القفل' : 'قفل العنصر'} onClick={() => up({ lock: !el.lock })}>{el.lock ? <Lock size={15} /> : <Unlock size={15} />}</button>
        <button className="btn btn-sm !px-2" title="نسخ (Ctrl+D)" onClick={onDup}><Copy size={15} /></button>
        <button className="btn btn-sm !px-2 text-bad mr-auto" title="حذف (Delete)" onClick={onDel}><Trash2 size={15} /></button>
      </div>
      <div className="flex gap-1 flex-wrap">{align.map(([I, t, p]) => <button key={t} className="btn btn-sm !px-2" title={t} onClick={() => up(p)}><I size={15} /></button>)}</div>
      <div className="grid grid-cols-4 gap-2">{num('x', 'س')}{num('y', 'ص')}{num('w', 'العرض', 4)}{num('h', 'الارتفاع', 2)}</div>

      {el.type === 'text' && <>
        <Field label="النص (الحقول بين أقواس تُملأ تلقائياً)">
          <textarea className="ctl" rows={3} value={el.text} onChange={(e) => up({ text: e.target.value })} />
        </Field>
        <select className="ctl" value="" onChange={(e) => e.target.value && up({ text: `${el.text || ''}{${e.target.value}}` })}>
          <option value="">+ إدراج حقل بيانات…</option>{Object.entries(TOKENS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
        </select>
        {pick('شكل النص', 'shape', TEXT_SHAPES, 'none')}
        {st.shape === 'box' && <Txt label="عنوان الصندوق" value={st.title} onChange={S('title')} />}
        <Field label="الخط"><FontPick value={st.font} empty="خط النموذج" onChange={S('font')} /></Field>
        <Range label="حجم الخط" value={st.size || 15} min={8} max={90} onChange={S('size')} />
        {seg('weight', [[400, 'رفيع'], [600, 'عادي'], [700, 'عريض'], [800, 'أعرض']], 600)}
        {seg('align', [['right', 'يمين'], ['center', 'وسط'], ['left', 'يسار']])}
        {seg('valign', [['center', 'منتصف'], ['top', 'أعلى'], ['bottom', 'أسفل']])}
        <div className="grid grid-cols-2 gap-2">
          <Range label="تباعد الأحرف" value={st.ls || 0} min={-2} max={12} step={0.5} onChange={S('ls')} />
          <Range label="ارتفاع السطر" value={st.lh || 1.35} min={0.9} max={2.4} step={0.05} onChange={S('lh')} />
        </div>
        <Color label="لون النص" value={st.color || '#1a1a1a'} onChange={S('color')} />
        {paint('لون الخلفية')}
        {stroke(8)}
        {!['pill', 'circle', 'ribbon', 'tag', 'slant'].includes(st.shape) && <Range label="استدارة الزوايا" value={st.radius || 0} min={0} max={60} onChange={S('radius')} />}
        <Range label="حدّ حول الأحرف" value={st.outline || 0} min={0} max={3} step={0.25} onChange={S('outline')} />
        {!!st.outline && <Color label="لون حدّ الأحرف" value={st.outlineColor || '#000000'} onChange={S('outlineColor')} />}
        <Tog label="ظل للنص" value={!!st.tshadow} onChange={S('tshadow')} />
        <Tog label="خط منقط أسفل النص" value={!!st.borderBottom} onChange={(v) => S('borderBottom')(v ? 1 : 0)} />
      </>}

      {el.type === 'lines' && <>
        <Field label="الأسطر (سطر لكل فقرة، وتقبل حقول البيانات)">
          <textarea className="ctl" rows={5} value={el.text} onChange={(e) => up({ text: e.target.value })} />
        </Field>
        <div className="flex items-center gap-2">
          <span className="lbl !mb-0 flex-1">عدد الأسطر في المجموعة</span>
          <button className="btn btn-sm !px-2" onClick={() => setCount(lines.length - 1)}><Minus size={14} /></button>
          <span className="num font-bold w-8 text-center">{lines.length}</span>
          <button className="btn btn-sm !px-2" onClick={() => setCount(lines.length + 1)}><Plus size={14} /></button>
        </div>
        <Range label="عدد الأعمدة" value={st.cols || 1} min={1} max={4} onChange={S('cols')} />
        {(st.cols || 1) > 1 && seg('flow', [['row', 'توزيع أفقي'], ['col', 'توزيع عمودي']])}
        {pick('علامة السطر', 'bullet', BULLETS, 'dot')}
        {st.bullet !== 'none' && <Color label="لون العلامة" value={st.bulletColor || st.color || '#1a1a1a'} onChange={S('bulletColor')} />}
        {seg('sep', [['none', 'بلا فواصل'], ['line', 'خط'], ['dot', 'منقط']])}
        <Range label="حجم الخط" value={st.size || 14} min={8} max={40} onChange={S('size')} />
        {seg('weight', [[400, 'رفيع'], [600, 'عادي'], [700, 'عريض'], [800, 'أعرض']], 600)}
        {seg('align', [['right', 'يمين'], ['center', 'وسط'], ['left', 'يسار']])}
        <div className="grid grid-cols-2 gap-2">
          <Range label="المسافة بين الأسطر" value={st.gap ?? 2} min={0} max={30} onChange={S('gap')} />
          <Range label="ارتفاع السطر" value={st.lh || 1.45} min={0.9} max={2.4} step={0.05} onChange={S('lh')} />
        </div>
        <Color label="لون النص" value={st.color || '#1a1a1a'} onChange={S('color')} />
        {paint('لون الخلفية')}
      </>}

      {el.type === 'image' && <>
        <Field label="مصدر الصورة">{imgSrc(el.src, (v) => up({ src: v || 'logo' }))}</Field>
        {pick('شكل الصورة', 'mask', MASKS, 'none')}
        {seg('fit', [['contain', 'احتواء'], ['cover', 'ملء']])}
        {(st.mask === 'rounded' || !st.mask || st.mask === 'none') && <Range label="استدارة الزوايا" value={st.radius || 0} min={0} max={200} onChange={S('radius')} />}
        {fillRow('خلفية الصورة')}
        <Range label="سُمك الإطار" value={st.sw || 0} min={0} max={12} onChange={S('sw')} />
        {!!st.sw && <Color label="لون الإطار" value={st.stroke || '#333333'} onChange={S('stroke')} />}
        <Tog label="أبيض وأسود" value={!!st.gray} onChange={S('gray')} />
        <Range label="السطوع" value={Math.round((st.bright || 1) * 100)} min={40} max={160} step={5} unit="%" onChange={(v) => S('bright')(v / 100)} />
      </>}

      {el.type === 'gallery' && <>
        <div className="flex items-center gap-2">
          <span className="lbl !mb-0 flex-1">عدد الصور</span>
          <button className="btn btn-sm !px-2" onClick={() => up({ count: Math.max(1, (el.count || 1) - 1) })}><Minus size={14} /></button>
          <span className="num font-bold w-8 text-center">{el.count || 1}</span>
          <button className="btn btn-sm !px-2" onClick={() => up({ count: Math.min(12, (el.count || 1) + 1) })}><Plus size={14} /></button>
        </div>
        <Range label="عدد الأعمدة" value={Math.min(st.cols || el.count || 1, el.count || 1)} min={1} max={Math.max(1, el.count || 1)} onChange={S('cols')} />
        <Range label="المسافة بين الصور" value={st.gap ?? 8} min={0} max={40} onChange={S('gap')} />
        {Array.from({ length: el.count || 1 }, (_, i) => (
          <Field key={i} label={`الصورة ${i + 1}`}>{imgSrc(el.imgs?.[i], (v) => { const a = [...(el.imgs || [])]; a[i] = v; up({ imgs: a }); })}</Field>
        ))}
        {pick('شكل الصور', 'mask', MASKS, 'rounded')}
        {seg('fit', [['cover', 'ملء'], ['contain', 'احتواء']])}
        <Range label="سُمك الإطار" value={st.sw || 0} min={0} max={10} onChange={S('sw')} />
        {!!st.sw && <Color label="لون الإطار" value={st.stroke || '#333333'} onChange={S('stroke')} />}
        <Tog label="أبيض وأسود" value={!!st.gray} onChange={S('gray')} />
      </>}

      {el.type === 'art' && <>
        <Field label="الرسم"><select className="ctl" value={el.art} onChange={(e) => up({ art: e.target.value })}>{Object.entries(ART).filter(([k]) => k !== 'none').map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></Field>
        <Color label="اللون" value={st.color || '#333333'} onChange={S('color')} />
      </>}

      {el.type === 'shape' && <>
        <Field label="الشكل"><select className="ctl" value={el.shape || 'rect'} onChange={(e) => up({ shape: e.target.value })}>{Object.entries(SHAPES).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></Field>
        {paint(el.shape === 'line' || el.shape === 'vline' ? 'لون الخط' : 'لون التعبئة')}
        {!['line', 'vline'].includes(el.shape) && <>
          {stroke()}
          {el.shape === 'rect' && <><Range label="استدارة الزوايا" value={st.radius || 0} min={0} max={200} onChange={S('radius')} /><Tog label="إطار مزدوج" value={!!st.double} onChange={S('double')} /></>}
        </>}
      </>}

      {el.type === 'frame' && <>
        <Field label="نوع الإطار"><select className="ctl" value={el.frame || 'single'} onChange={(e) => up({ frame: e.target.value })}>{Object.entries(FRAMES).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></Field>
        <Color label="لون الإطار" value={st.stroke || '#1F3A68'} onChange={S('stroke')} />
        {['double', 'rounded', 'ornate'].includes(el.frame) && <Color label="لون الخط الداخلي" value={st.stroke2 || st.stroke || '#1F3A68'} onChange={S('stroke2')} />}
        <Range label="سُمك الخط" value={st.sw || 2} min={0.5} max={12} step={0.5} onChange={S('sw')} />
        {['double', 'thick', 'rounded', 'ornate'].includes(el.frame) && <Range label="المسافة بين الخطين" value={st.gap ?? 5} min={1} max={30} onChange={S('gap')} />}
        <Range label="استدارة الزوايا" value={st.radius || 0} min={0} max={80} onChange={S('radius')} />
        {fillRow('لون الخلفية')}
        <button className="btn btn-sm" onClick={() => up({ x: 16, y: 16, w: PAGE.w - 32, h: PAGE.h - 32 })}>بحجم الصفحة كاملة</button>
      </>}

      {el.type === 'table' && <>
        <div className="flex items-center gap-2">
          <span className="lbl !mb-0 flex-1">عدد أسطر الجدول في الصفحة</span>
          <button className="btn btn-sm !px-2" onClick={() => up({ h: Math.max(38 + ROW_H * 3, el.h - ROW_H) })}><Minus size={14} /></button>
          <span className="num font-bold w-8 text-center">{Math.max(3, Math.floor((el.h - 38) / ROW_H))}</span>
          <button className="btn btn-sm !px-2" onClick={() => up({ h: 38 + ROW_H * (Math.floor((el.h - 38) / ROW_H) + 1) })}><Plus size={14} /></button>
        </div>
        <button className="btn" onClick={onTable}><Table2 size={15} />الأعمدة والرؤوس وقفل الفاتورة</button>
      </>}
      {el.type === 'total' && <button className="btn" onClick={onTotal}><Sigma size={15} />عبارة المجموع والكتابة بالحروف</button>}
      {el.type !== 'table' && el.type !== 'total' && common}
    </div>
  );
}

/** قائمة طبقات التصميم: لاختيار العناصر المتراكبة وترتيبها */
function LayerList({ d, sel, onSel, update }) {
  const els = d.els || [];
  const label = (e) => {
    const t = (e.text || '').replace(/\n/g, ' ').trim();
    return `${ELNAME[e.type] || e.type}${e.type === 'shape' ? ` · ${SHAPES[e.shape] || ''}` : ''}${t ? ` · ${t.slice(0, 22)}` : ''}`;
  };
  const move = (i, dir) => update((x) => { const a = x.els; const j = i + dir; if (j < 0 || j >= a.length) return x; [a[i], a[j]] = [a[j], a[i]]; return x; });
  return (
    <div className="box !shadow-none p-2">
      <span className="lbl flex items-center gap-1.5 px-1"><Layers size={14} />عناصر التصميم ({els.length}) — الأعلى يظهر فوق غيره</span>
      <div className="flex flex-col gap-0.5 max-h-64 overflow-auto">
        {[...els].map((e, i) => ({ e, i })).reverse().map(({ e, i }) => (
          <div key={e.id} className={`flex items-center gap-1 px-2 h-8 rounded-ctl text-[12.5px] cursor-pointer ${sel === e.id ? 'bg-soft text-accent' : 'hover:bg-raise'}`} onClick={() => onSel(e.id)}>
            <span className="flex-1 truncate">{label(e)}</span>
            {e.lock && <Lock size={12} className="text-muted" />}
            <button className="text-muted hover:text-ink" title="للأعلى" onClick={(x) => { x.stopPropagation(); move(i, 1); }}><ChevronUp size={14} /></button>
            <button className="text-muted hover:text-ink" title="للأسفل" onClick={(x) => { x.stopPropagation(); move(i, -1); }}><ChevronDown size={14} /></button>
          </div>
        ))}
        {!els.length && <p className="text-[12px] text-muted p-2 leading-6">الورقة فارغة. ابدأ من «أقسام جاهزة» أو أضف الأشكال والإطارات والنصوص والصور من الشريط أعلى الورقة.</p>}
      </div>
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
