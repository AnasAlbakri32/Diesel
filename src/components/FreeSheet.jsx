import { useRef } from 'react';
import { money } from '../lib/fmt.js';
import { toWords } from '../lib/words.js';
import { stampOf } from '../lib/flat.js';
import { InvTable } from './InvTable.jsx';
import { Art, headStyle, headsOf, TotalBox, QuoteStamp, COLS, DocNotes } from './Invoice.jsx';

export const PAGE = { w: 794, h: 1123 };
const GRID = 4;

/** الحقول التي تُملأ تلقائياً من بيانات الورشة والفاتورة */
export const TOKENS = {
  company: 'اسم الورشة', phones: 'أرقام الهاتف', address: 'عنوان الورشة', manager: 'المدير المفوض', tax_no: 'الرقم الضريبي',
  title: 'نوع المستند', no: 'رقم الفاتورة', date: 'التاريخ', customer: 'الزبون / المالك', customer_address: 'عنوان الزبون', machine: 'الآلية',
  total: 'المجموع', total_words: 'المجموع كتابةً', discount: 'الخصم', paid: 'المدفوع', remaining: 'المتبقي', items_count: 'عدد الفقرات',
  valid_until: 'تاريخ انتهاء العرض', page_info: 'رقم الصفحة', note: 'ملاحظة المطبوعات', notes: 'ملاحظات الفاتورة', warranty: 'بيان الضمان',
};

function values(s, doc) {
  return {
    company: s.company || '', phones: s.phone || '', address: s.address || '', manager: s.manager || '', tax_no: s.tax_no || '',
    title: doc.title || '', no: doc.no || '', date: doc.date || '', customer: doc.customer || '', customer_address: doc.address || '', machine: doc.machine || '',
    total: money(doc.total), total_words: toWords(doc.total), discount: doc.discount ? money(doc.discount) : '', paid: doc.paid ? money(doc.paid) : '',
    remaining: doc.paid ? money(doc.total - doc.paid) : '', items_count: String((doc.from || 0) + doc.rows.length), valid_until: doc.valid || '',
    page_info: doc.pages > 1 ? `الصفحة ${doc.page} من ${doc.pages}` : '', note: s.print_note || '',
    notes: doc.notes || '', warranty: (doc.warranty || []).map((x) => `${x.name} (${x.text}${x.until ? ` لغاية ${x.until}` : ''})`).join('، '),
  };
}
export const fill = (text, v) => (text || '').replace(/\{(\w+)\}/g, (_, k) => v[k] ?? '');

export const ROW_H = 30;
/** عدد أسطر الجدول في الصفحة حسب ارتفاع عنصر الجدول */
export function freeCap(d) {
  const t = (d.els || []).find((e) => e.type === 'table');
  return t ? Math.max(3, Math.floor((t.h - 38) / ROW_H)) : 18;
}

let seq = 0;
export const uid = () => `e${Date.now().toString(36)}${(seq++).toString(36)}`;

/** عناصر جديدة بقيم افتراضية مناسبة */
export function newEl(type, extra = {}) {
  const base = { id: uid(), type, x: 260, y: 300, w: 280, h: 44, st: {} };
  const map = {
    text: { text: 'نص جديد', st: { size: 16, weight: 600, color: '#1a1a1a', align: 'right', valign: 'center' } },
    field: { type: 'text', text: '{customer}', st: { size: 15, weight: 700, color: '#1a1a1a', align: 'right', valign: 'center' } },
    image: { w: 120, h: 120, src: 'logo', st: { fit: 'contain' } },
    rect: { type: 'shape', shape: 'rect', w: 240, h: 120, st: { fill: '#F2EFE9', stroke: '#333333', sw: 1.5, radius: 0 } },
    round: { type: 'shape', shape: 'rect', w: 240, h: 120, st: { fill: '#ffffff', stroke: '#1F6FB2', sw: 2, radius: 18 } },
    ellipse: { type: 'shape', shape: 'ellipse', w: 120, h: 120, st: { fill: '#1F6FB2', stroke: '', sw: 0 } },
    line: { type: 'shape', shape: 'line', w: 400, h: 4, st: { fill: '#1F6FB2' } },
    table: { x: 34, y: 300, w: 726, h: 560, st: {} },
    total: { x: 34, y: 870, w: 726, h: 44, st: {} },
    art: { w: 160, h: 96, art: 'truck', st: { color: '#1F6FB2' } },
  };
  return { ...base, ...map[type], ...extra, type: map[type]?.type || type };
}

export function freeDesign(tpl) {
  const P = '#1F3A68', S = '#C8323A', A = '#E8A33D';
  const col = (key, label, w) => ({ key, label: label ?? COLS[key], on: true, w });
  const d = {
    id: Date.now().toString(36), name: tpl === 'blank' ? 'نموذج فارغ' : 'تصميم حر', template: 'free', layout: 'free', heads: 'solid', font: 'Cairo', paper: 'A4',
    colors: { primary: P, secondary: S, accent: A, ink: '#1a1a1a', number: S }, colColors: {},
    columns: [col('idx', 'ت', 5), col('amount', 'المبلغ', 16), col('details', 'التفاصيل', 45), col('qty', 'العدد', 14), col('price', 'السعر', 16)],
    header: {}, meta: { prefix: 'No.' }, table: { rows: 0, lined: true, close: 'wave', closeText: true, closeColor: '#1F3B8F', numbered: true },
    total: { label: 'المجموع', words: true, wordsPrefix: '', wordsSuffix: 'لا غير' }, footer: {}, mark: { kind: 'none', opacity: 0.07 }, els: [],
  };
  if (tpl === 'blank') {
    d.els = [newEl('table', { y: 140, h: 760 }), newEl('total', { y: 910 })];
    return d;
  }
  const t = (text, x, y, w, h, st) => ({ id: uid(), type: 'text', text, x, y, w, h, st: { size: 15, weight: 600, color: '#1a1a1a', align: 'right', valign: 'center', ...st } });
  d.els = [
    { id: uid(), type: 'shape', shape: 'rect', x: 0, y: 0, w: 794, h: 150, st: { fill: P } },
    { id: uid(), type: 'shape', shape: 'rect', x: 0, y: 150, w: 794, h: 6, st: { fill: A } },
    { id: uid(), type: 'shape', shape: 'rect', x: 34, y: 22, w: 108, h: 108, st: { fill: '#ffffff', radius: 18 } },
    { id: uid(), type: 'image', src: 'logo', x: 42, y: 30, w: 92, h: 92, st: { fit: 'contain' } },
    { id: uid(), type: 'art', art: 'excavator', x: 160, y: 40, w: 130, h: 78, st: { color: '#ffffff' } },
    t('{company}', 300, 20, 460, 54, { size: 32, weight: 800, color: '#ffffff' }),
    t('لتصليح وتأهيل كافة أنواع الآليات والمعدات الديزل وبيع المواد الاحتياطية', 300, 72, 460, 28, { size: 14, color: '#ffffffd9' }),
    t('{address}   •   هاتف: {phones}', 300, 98, 460, 24, { size: 13, weight: 700, color: '#ffffff' }),
    t('المدير المفوض: {manager}   •   الرقم الضريبي: {tax_no}', 300, 122, 460, 22, { size: 12, weight: 600, color: '#ffffffd9' }),
    t('No. {no}', 560, 170, 200, 34, { size: 19, weight: 800, color: S }),
    t('{title}', 317, 170, 160, 34, { size: 15, weight: 700, color: P, align: 'center', stroke: P, sw: 1.5, radius: 17 }),
    t('التاريخ: {date}', 34, 170, 220, 34, { size: 15, weight: 700, align: 'left' }),
    t('حضرة السيد: {customer}  المحترم', 300, 214, 460, 34, { size: 15, weight: 700, borderBottom: 1 }),
    t('الآلية: {machine}', 34, 214, 250, 34, { size: 14, weight: 600, align: 'left', borderBottom: 1 }),
    t('{page_info}', 34, 252, 250, 24, { size: 12, color: '#666', align: 'left' }),
    newEl('table', { y: 282, h: 600 }),
    newEl('total', { y: 892 }),
    t('الخصم: {discount}   المدفوع: {paid}   المتبقي: {remaining}', 34, 942, 726, 28, { size: 13, weight: 700, color: '#444' }),
    { id: uid(), type: 'shape', shape: 'line', x: 34, y: 1030, w: 726, h: 3, st: { fill: P } },
    t('الغلط والسهو مرجوع للطرفين', 400, 1040, 360, 30, { size: 14, weight: 700 }),
    t('التوقيع', 34, 1040, 200, 30, { size: 15, weight: 700, color: S, align: 'center' }),
  ];
  return d;
}

/** رسم عنصر واحد */
function El({ e, d, s, doc, v }) {
  const st = e.st || {};
  if (e.type === 'text') {
    const jc = { right: 'flex-start', center: 'center', left: 'flex-end' }[st.align || 'right'];
    const ai = { top: 'flex-start', center: 'center', bottom: 'flex-end' }[st.valign || 'center'];
    return (
      <div style={{ width: '100%', height: '100%', display: 'flex', justifyContent: jc, alignItems: ai, textAlign: st.align || 'right', boxSizing: 'border-box',
        padding: st.pad ?? '0 8px', fontSize: st.size || 15, fontWeight: st.weight || 600, color: st.color || '#1a1a1a', background: st.fill || 'transparent',
        border: st.sw ? `${st.sw}px ${st.dash ? 'dashed' : 'solid'} ${st.stroke || '#333'}` : undefined, borderBottom: st.borderBottom ? '1px dotted #888' : undefined,
        borderRadius: st.radius || 0, lineHeight: 1.35, whiteSpace: 'pre-wrap', overflow: 'hidden', opacity: st.opacity ?? 1 }}>
        <span style={{ width: st.align === 'center' ? undefined : '100%' }}>{fill(e.text, v)}</span>
      </div>
    );
  }
  if (e.type === 'image') {
    const named = { logo: s.logo, tax_front: s.tax_id_front, tax_back: s.tax_id_back, stamp: d.footer?.stamp && stampOf(d.footer.stamp).src };
    const src = e.src in named ? named[e.src] : e.src;
    return src ? <img src={src} alt="" draggable={false} style={{ width: '100%', height: '100%', objectFit: st.fit || 'contain', borderRadius: st.radius || 0, opacity: st.opacity ?? undefined,
      border: st.sw ? `${st.sw}px solid ${st.stroke || '#333'}` : undefined, boxSizing: 'border-box' }} />
      : <div style={{ width: '100%', height: '100%', border: '1.5px dashed #bbb', display: 'grid', placeItems: 'center', color: '#999', fontSize: 12 }}>صورة</div>;
  }
  if (e.type === 'art') return <div style={{ width: '100%', height: '100%', display: 'grid', placeItems: 'center' }}><Art kind={e.art} c={st.color || '#333'} w={Math.min(e.w, e.h / 0.6)} /></div>;
  if (e.type === 'shape') {
    const base = { width: '100%', height: '100%', background: st.fill || 'transparent', opacity: st.opacity ?? 1, boxSizing: 'border-box' };
    if (e.shape === 'line') return <div style={{ ...base, borderRadius: 4 }} />;
    return <div style={{ ...base, borderRadius: e.shape === 'ellipse' ? '50%' : st.radius || 0, border: st.sw ? `${st.sw}px ${st.dash ? 'dashed' : 'solid'} ${st.stroke || '#333'}` : undefined }} />;
  }
  if (e.type === 'table') {
    const cap = Math.max(3, Math.floor((e.h - 38) / ROW_H));
    return <InvTable d={d} rows={doc.rows} from={doc.from || 0} cap={cap} head={{ style: headsOf(d), render: (c, i) => <div style={headStyle(d, c, i)}>{c.label}</div> }} />;
  }
  if (e.type === 'total') {
    const a = d.columns.filter((c) => c.on).find((c) => c.key === 'amount');
    const sum = d.columns.filter((c) => c.on).reduce((x, c) => x + (c.w || 15), 0);
    return <TotalBox d={d} doc={doc} amountW={a ? (a.w / sum) * 100 : 18} style={{ height: '100%' }} />;
  }
  return null;
}

/**
 * ورقة التصميم الحر. في وضع التحرير يمكن سحب العناصر وتغيير أحجامها من المقابض،
 * مع الالتصاق بشبكة 4 نقاط.
 */
export function FreeSheet({ d, s = {}, doc, print, edit }) {
  const v = values(s, doc);
  const drag = useRef(null);
  const zoom = d.paper === 'A5' ? 148 / 210 : 1;

  const start = (e, el, mode) => {
    if (!edit || el.lock) return;
    e.stopPropagation(); e.preventDefault();
    edit.onSel(el.id);
    drag.current = { mode, id: el.id, sx: e.clientX, sy: e.clientY, o: { x: el.x, y: el.y, w: el.w, h: el.h }, moved: false };
    const move = (ev) => {
      const g = drag.current; if (!g) return;
      const k = edit.scale || 1, dx = (ev.clientX - g.sx) / k, dy = (ev.clientY - g.sy) / k;
      const sn = (n) => (ev.altKey ? Math.round(n) : Math.round(n / GRID) * GRID);
      const o = g.o; let p = {};
      if (g.mode === 'move') p = { x: sn(o.x + dx), y: sn(o.y + dy) };
      else {
        if (g.mode.includes('e')) p.w = Math.max(8, sn(o.w + dx));
        if (g.mode.includes('s')) p.h = Math.max(4, sn(o.h + dy));
        if (g.mode.includes('w')) { p.w = Math.max(8, sn(o.w - dx)); p.x = o.x + o.w - p.w; }
        if (g.mode.includes('n')) { p.h = Math.max(4, sn(o.h - dy)); p.y = o.y + o.h - p.h; }
      }
      g.moved = true;
      edit.update(g.id, p, true);
    };
    const up = () => { removeEventListener('pointermove', move); removeEventListener('pointerup', up); if (drag.current?.moved) edit.commit(); drag.current = null; };
    addEventListener('pointermove', move); addEventListener('pointerup', up);
  };

  // الملاحظات وبيان الضمان تظهر تحت المجموع تلقائياً ما لم يضعها المصمم في نص خاص
  const els = d.els || [];
  const placed = els.some((e) => e.type === 'text' && /\{(notes|warranty)\}/.test(e.text || ''));
  const tb = els.find((e) => e.type === 'table'), tt = els.find((e) => e.type === 'total');
  const auto = !placed && tb && (doc.notes || doc.warranty?.length || typeof doc.ret === 'string') && doc.last !== false
    ? { x: tb.x, w: tb.w, y: Math.max(tb.y + tb.h, tt ? tt.y + tt.h : 0) + 6 } : null;

  return (
    <div dir="rtl" className="inv-page" onPointerDown={() => edit?.onSel(null)}
      style={{ width: print ? '210mm' : PAGE.w, height: print ? '296mm' : PAGE.h, position: 'relative', background: '#fff', overflow: 'hidden', zoom,
        fontFamily: `"${d.font}", sans-serif`, color: d.colors.ink,
        backgroundImage: edit?.grid ? 'linear-gradient(#0000000d 1px, transparent 1px), linear-gradient(90deg, #0000000d 1px, transparent 1px)' : undefined, backgroundSize: '16px 16px' }}>
      <div style={print ? { transform: `scale(${(210 / 25.4 * 96) / PAGE.w})`, transformOrigin: 'top right', width: PAGE.w, height: PAGE.h, position: 'absolute', top: 0, right: 0 } : { position: 'absolute', inset: 0 }}>
        {(d.els || []).map((el) => {
          const on = edit?.sel === el.id;
          return (
            <div key={el.id} onPointerDown={(e) => start(e, el, 'move')}
              style={{ position: 'absolute', left: el.x, top: el.y, width: el.w, height: el.h, cursor: edit ? (el.lock ? 'default' : 'move') : undefined,
                outline: on ? '2px solid #D97757' : edit ? '1px dashed transparent' : undefined, outlineOffset: 1, zIndex: on ? 50 : undefined }}
              className={edit ? 'free-el' : ''}>
              <El e={el} d={d} s={s} doc={doc} v={v} />
              {on && !el.lock && ['n', 's', 'e', 'w', 'ne', 'nw', 'se', 'sw'].map((h) => (
                <span key={h} onPointerDown={(e) => start(e, el, h)} className="free-handle"
                  style={{ top: h.includes('n') ? -6 : h.includes('s') ? 'calc(100% - 6px)' : 'calc(50% - 6px)', left: h.includes('w') ? -6 : h.includes('e') ? 'calc(100% - 6px)' : 'calc(50% - 6px)',
                    cursor: `${h}-resize` }} />
              ))}
            </div>
          );
        })}
        {auto && <div style={{ position: 'absolute', left: auto.x, top: auto.y, width: auto.w }}><DocNotes d={d} doc={doc} /></div>}
        <QuoteStamp doc={doc} style={{ bottom: 110, left: 70 }} />
      </div>
    </div>
  );
}
