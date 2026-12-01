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
  title: 'نوع المستند', no: 'رقم الفاتورة', date: 'التاريخ', customer: 'الزبون / المالك', customer_address: 'عنوان الزبون', customer_phone: 'هاتف الزبون', machine: 'الآلية',
  total: 'المجموع', total_words: 'المجموع كتابةً', discount: 'الخصم', paid: 'المدفوع', remaining: 'المتبقي', items_count: 'عدد الفقرات',
  valid_until: 'تاريخ انتهاء العرض', page_info: 'رقم الصفحة', note: 'ملاحظة المطبوعات', notes: 'ملاحظات الفاتورة', warranty: 'بيان الضمان',
};

function values(s, doc) {
  return {
    company: s.company || '', phones: s.phone || '', address: s.address || '', manager: s.manager || '', tax_no: s.tax_no || '',
    title: doc.title || '', no: doc.no || '', date: doc.date || '', customer: doc.customer || '', customer_address: doc.address || '', customer_phone: doc.phone || '', machine: doc.machine || '',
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
    shape: { w: 160, h: 120, shape: 'diamond', st: { fill: '#1F6FB2', stroke: '', sw: 0 } },
    frame: { x: 20, y: 20, w: 754, h: 1083, frame: 'double', st: { stroke: '#1F3A68', sw: 2, gap: 5, radius: 0 } },
    lines: { w: 340, h: 90, text: 'تعمير المكائن والكيرات\nحدادة ولحيم\nصيانة منظومات البريك', st: { size: 14, weight: 600, color: '#1a1a1a', bullet: 'dot', cols: 1, gap: 2 } },
    gallery: { w: 300, h: 110, count: 3, imgs: [], st: { cols: 3, gap: 8, fit: 'cover', mask: 'rounded', radius: 12 } },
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
    // ورقة بيضاء: يبني المستخدم كل شيء من الصفر بالأشكال والإطارات والنصوص والصور والأقسام الجاهزة
    d.name = 'تصميم من الصفر';
    d.page = { bg: '#ffffff' };
    d.els = [];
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

/* ---------- مكتبة الأشكال: نقاط على شبكة 100×100 تتمدد مع حجم العنصر ---------- */
export const SHAPES = {
  rect: 'مستطيل', ellipse: 'دائرة / بيضوي', line: 'خط أفقي', vline: 'خط عمودي', triangle: 'مثلث', diamond: 'معيّن', hexagon: 'سداسي',
  parallelogram: 'متوازي أضلاع', chevron: 'سهم شيفرون', arrow: 'سهم', star: 'نجمة', ribbon: 'شريط معلّق', slant: 'كتلة مائلة',
  corner: 'زاوية مثلثة', wave: 'موجة', tab: 'لسان', octagon: 'ثماني',
};
const POLY = {
  triangle: '50,0 100,100 0,100', diamond: '50,0 100,50 50,100 0,50', hexagon: '25,0 75,0 100,50 75,100 25,100 0,50',
  parallelogram: '18,0 100,0 82,100 0,100', chevron: '0,0 75,0 100,50 75,100 0,100 25,50', arrow: '0,30 65,30 65,0 100,50 65,100 65,70 0,70',
  star: '50,0 61,35 98,35 68,57 79,91 50,70 21,91 32,57 2,35 39,35', ribbon: '0,0 100,0 92,50 100,100 0,100 8,50',
  slant: '0,0 100,0 100,100 14,100', corner: '0,0 100,0 0,100', tab: '8,0 92,0 100,100 0,100', octagon: '30,0 70,0 100,30 100,70 70,100 30,100 0,70 0,30',
};
const WAVE = 'M0,0 H100 V70 C80,100 60,40 40,70 S10,95 0,80 Z';

/** تعبئة صلبة أو متدرجة */
function paint(st, id) {
  if (!st.fill) return { fill: 'none', defs: null };
  if (!st.fill2) return { fill: st.fill, defs: null };
  const a = ((st.angle ?? 90) * Math.PI) / 180;
  const x = Math.cos(a) * 50, y = Math.sin(a) * 50;
  return {
    fill: `url(#g${id})`,
    defs: <defs><linearGradient id={`g${id}`} x1={`${50 - x}%`} y1={`${50 - y}%`} x2={`${50 + x}%`} y2={`${50 + y}%`}><stop offset="0" stopColor={st.fill} /><stop offset="1" stopColor={st.fill2} /></linearGradient></defs>,
  };
}
const cssFill = (st) => (st.fill ? (st.fill2 ? `linear-gradient(${(st.angle ?? 90) + 90}deg, ${st.fill}, ${st.fill2})` : st.fill) : 'transparent');
const dashOf = (st) => (st.dash === 'dot' ? '1 4' : st.dash === true || st.dash === 'dash' ? '7 5' : undefined);
const shadowOf = (st) => (st.shadow ? `drop-shadow(0 ${st.shadow}px ${st.shadow * 1.6}px rgba(0,0,0,.28))` : undefined);

function Shape({ e, st }) {
  const sh = e.shape || 'rect';
  const base = { width: '100%', height: '100%', boxSizing: 'border-box', filter: shadowOf(st) };
  if (sh === 'line' || sh === 'vline') return <div style={{ ...base, background: cssFill(st), borderRadius: st.radius ?? 4 }} />;
  if (sh === 'rect' || sh === 'ellipse') {
    const bs = st.dash === 'dot' ? 'dotted' : st.dash ? 'dashed' : st.double ? 'double' : 'solid';
    return <div style={{ ...base, background: cssFill(st), borderRadius: sh === 'ellipse' ? '50%' : st.radius || 0,
      border: st.sw ? `${st.double ? Math.max(3, st.sw) : st.sw}px ${bs} ${st.stroke || '#333'}` : undefined }} />;
  }
  const { fill, defs } = paint(st, e.id);
  const common = { fill, stroke: st.sw ? st.stroke || '#333' : 'none', strokeWidth: st.sw || 0, strokeDasharray: dashOf(st), vectorEffect: 'non-scaling-stroke', strokeLinejoin: 'round' };
  return (
    <svg viewBox="0 0 100 100" preserveAspectRatio="none" style={{ ...base, overflow: 'visible', display: 'block' }}>
      {defs}{sh === 'wave' ? <path d={WAVE} {...common} /> : <polygon points={POLY[sh] || POLY.diamond} {...common} />}
    </svg>
  );
}

/* ---------- الإطارات الزخرفية ---------- */
export const FRAMES = { single: 'خط واحد', double: 'خط مزدوج', thick: 'سميك ورفيع', dashed: 'متقطع', dotted: 'منقط', corners: 'زوايا فقط', ornate: 'زوايا مربعة', rounded: 'مستدير مزدوج', bracket: 'أقواس جانبية' };

function Frame({ e, st }) {
  const c = st.stroke || '#1F3A68', w = st.sw || 2, r = st.radius ?? 0, g = st.gap ?? 5, k = e.frame || 'single';
  const box = (style, key) => <div key={key} style={{ position: 'absolute', boxSizing: 'border-box', ...style }} />;
  const wrap = { position: 'relative', width: '100%', height: '100%', filter: shadowOf(st) };
  if (k === 'corners' || k === 'bracket') {
    const L = Math.min(e.w, e.h) * (k === 'bracket' ? 0.5 : 0.22);
    const side = (pos) => box({ ...pos, width: k === 'bracket' ? L / 3 : L, height: k === 'bracket' ? '100%' : L, borderColor: c, borderStyle: 'solid', borderWidth: 0 });
    return (
      <div style={wrap}>
        {k === 'corners' ? <>
          {side({ top: 0, right: 0, borderTopWidth: w, borderRightWidth: w })}{side({ top: 0, left: 0, borderTopWidth: w, borderLeftWidth: w })}
          {side({ bottom: 0, right: 0, borderBottomWidth: w, borderRightWidth: w })}{side({ bottom: 0, left: 0, borderBottomWidth: w, borderLeftWidth: w })}
        </> : <>
          {side({ top: 0, right: 0, borderTopWidth: w, borderRightWidth: w, borderBottomWidth: w, borderRadius: `0 ${r}px ${r}px 0` })}
          {side({ top: 0, left: 0, borderTopWidth: w, borderLeftWidth: w, borderBottomWidth: w, borderRadius: `${r}px 0 0 ${r}px` })}
        </>}
      </div>
    );
  }
  const st1 = { inset: 0, border: `${w}px ${k === 'dashed' ? 'dashed' : k === 'dotted' ? 'dotted' : 'solid'} ${c}`, borderRadius: k === 'rounded' ? Math.max(r, 14) : r };
  return (
    <div style={wrap}>
      {box({ ...st1, background: st.fill || undefined })}
      {['double', 'thick', 'rounded', 'ornate'].includes(k) && box({ inset: g + w, border: `${k === 'thick' ? Math.max(1, w / 3) : w}px solid ${st.stroke2 || c}`, borderRadius: k === 'rounded' ? Math.max(r, 14) - g : r })}
      {k === 'thick' && box({ ...st1, border: `${w * 2.2}px solid ${c}` })}
      {k === 'ornate' && [[0, 0], [0, 1], [1, 0], [1, 1]].map(([a, b]) => box({ width: g * 2 + w * 3, height: g * 2 + w * 3, background: c, [a ? 'bottom' : 'top']: -w, [b ? 'left' : 'right']: -w, transform: 'rotate(45deg)', borderRadius: 2 }, `${a}${b}`))}
    </div>
  );
}

/* ---------- أشكال النصوص ---------- */
export const TEXT_SHAPES = { none: 'بدون', pill: 'كبسولة', ribbon: 'شريط', tag: 'بطاقة سهم', slant: 'مائل', underline: 'خط سفلي', bar: 'شريط جانبي', circle: 'دائري', box: 'صندوق بعنوان' };
const CLIP = { ribbon: 'polygon(0 0, 100% 0, 96% 50%, 100% 100%, 0 100%, 4% 50%)', tag: 'polygon(0 0, 92% 0, 100% 50%, 92% 100%, 0 100%)', slant: 'polygon(6% 0, 100% 0, 94% 100%, 0 100%)' };

/* ---------- قص الصور ---------- */
export const MASKS = { none: 'كما هي', rounded: 'زوايا مستديرة', circle: 'دائرة', hexagon: 'سداسي', diamond: 'معيّن', slant: 'مائل', arch: 'قوس' };
const MASK = { circle: 'circle(50% at 50% 50%)', hexagon: 'polygon(25% 0, 75% 0, 100% 50%, 75% 100%, 25% 100%, 0 50%)', diamond: 'polygon(50% 0, 100% 50%, 50% 100%, 0 50%)', slant: 'polygon(12% 0, 100% 0, 88% 100%, 0 100%)' };

function Pic({ src, st }) {
  if (!src) return <div style={{ width: '100%', height: '100%', border: '1.5px dashed #bbb', display: 'grid', placeItems: 'center', color: '#999', fontSize: 12, borderRadius: st.mask === 'circle' ? '50%' : 4 }}>صورة</div>;
  const m = st.mask || 'none';
  const radius = m === 'rounded' ? st.radius || 16 : m === 'arch' ? '999px 999px 8px 8px' : m === 'none' ? st.radius || 0 : 0;
  return (
    <div style={{ width: '100%', height: '100%', filter: shadowOf(st), opacity: st.opacity ?? undefined }}>
      <div style={{ width: '100%', height: '100%', clipPath: MASK[m], borderRadius: radius, overflow: 'hidden', boxSizing: 'border-box', background: st.fill || undefined,
        border: st.sw && !MASK[m] ? `${st.sw}px solid ${st.stroke || '#333'}` : undefined, padding: st.sw && MASK[m] ? st.sw : 0 }}>
        <img src={src} alt="" draggable={false} style={{ width: '100%', height: '100%', display: 'block', objectFit: st.fit || 'contain', clipPath: MASK[m],
          filter: [st.gray && 'grayscale(1)', st.bright && `brightness(${st.bright})`].filter(Boolean).join(' ') || undefined }} />
      </div>
    </div>
  );
}

/* ---------- مجموعة أسطر (قائمة خدمات، شروط، معلومات) ---------- */
export const BULLETS = { none: 'بدون', dot: '•', dash: '–', check: '✓', diamond: '◆', arrow: '◂', num: '1.' };

function Lines({ e, st, v }) {
  const items = (e.text || '').split('\n').map((x) => fill(x, v)).filter((x, i, a) => x.trim() || i < a.length - 1).filter((x) => x.trim());
  const cols = Math.max(1, st.cols || 1);
  const b = st.bullet || 'dot';
  const sep = st.sep || 'none';
  return (
    <div style={{ width: '100%', height: '100%', display: 'grid', gridTemplateColumns: `repeat(${cols}, 1fr)`, columnGap: st.colGap ?? 16, rowGap: st.gap ?? 2,
      alignContent: { top: 'start', center: 'center', bottom: 'end' }[st.valign || 'top'], gridAutoFlow: st.flow === 'col' ? 'column' : 'row',
      gridTemplateRows: st.flow === 'col' ? `repeat(${Math.ceil(items.length / cols)}, auto)` : undefined,
      fontSize: st.size || 14, fontWeight: st.weight || 600, color: st.color || '#1a1a1a', lineHeight: st.lh || 1.45, overflow: 'hidden', padding: st.pad ?? '0 4px', boxSizing: 'border-box',
      background: cssFill(st), borderRadius: st.radius || 0 }}>
      {items.map((t, i) => (
        <div key={i} style={{ display: 'flex', gap: 6, alignItems: 'baseline', justifyContent: { right: 'flex-start', center: 'center', left: 'flex-end' }[st.align || 'right'],
          borderBottom: sep === 'line' ? `1px solid ${st.sepColor || '#ddd'}` : sep === 'dot' ? `1px dotted ${st.sepColor || '#aaa'}` : undefined, paddingBottom: sep !== 'none' ? 2 : 0 }}>
          {b !== 'none' && <span style={{ color: st.bulletColor || st.color || '#1a1a1a', fontWeight: 800, flexShrink: 0 }}>{b === 'num' ? `${i + 1}.` : BULLETS[b]}</span>}
          <span>{t}</span>
        </div>
      ))}
    </div>
  );
}

/** رسم عنصر واحد */
function El({ e, d, s, doc, v }) {
  const st = e.st || {};
  const named = { logo: s.logo, tax_front: s.tax_id_front, tax_back: s.tax_id_back, stamp: d.footer?.stamp && stampOf(d.footer.stamp).src };
  const srcOf = (x) => (x in named ? named[x] : x);
  if (e.type === 'text') {
    const jc = { right: 'flex-start', center: 'center', left: 'flex-end' }[st.align || 'right'];
    const ai = { top: 'flex-start', center: 'center', bottom: 'flex-end' }[st.valign || 'center'];
    const sh = st.shape || 'none';
    const box = sh === 'box';
    return (
      <div style={{ width: '100%', height: '100%', position: 'relative', filter: shadowOf(st) }}>
        {box && st.title && <span style={{ position: 'absolute', top: -(st.size || 15) * 0.75, right: 14, zIndex: 1, background: st.stroke || d.colors.primary, color: '#fff', fontSize: (st.size || 15) * 0.8, fontWeight: 800, padding: '1px 12px', borderRadius: 6 }}>{fill(st.title, v)}</span>}
        <div style={{ width: '100%', height: '100%', display: 'flex', justifyContent: jc, alignItems: ai, textAlign: st.align || 'right', boxSizing: 'border-box',
          padding: st.pad ?? (sh === 'none' || sh === 'underline' ? '0 8px' : box ? '10px 12px 4px' : '0 18px'), fontSize: st.size || 15, fontWeight: st.weight || 600, color: st.color || '#1a1a1a',
          fontFamily: st.font ? `"${st.font}", sans-serif` : undefined, letterSpacing: st.ls ? `${st.ls}px` : undefined, lineHeight: st.lh || 1.35,
          background: sh === 'underline' || sh === 'bar' ? undefined : cssFill(st), clipPath: CLIP[sh],
          border: !CLIP[sh] && st.sw && sh !== 'underline' && sh !== 'bar' ? `${st.sw}px ${st.dash === 'dot' ? 'dotted' : st.dash ? 'dashed' : 'solid'} ${st.stroke || '#333'}` : undefined,
          borderBottom: sh === 'underline' ? `${st.sw || 2}px solid ${st.stroke || d.colors.primary}` : st.borderBottom ? '1px dotted #888' : undefined,
          borderRight: sh === 'bar' ? `${Math.max(4, st.sw || 5)}px solid ${st.stroke || d.colors.primary}` : undefined,
          borderRadius: sh === 'pill' ? 999 : sh === 'circle' ? '50%' : st.radius || 0, whiteSpace: 'pre-wrap', overflow: 'hidden', opacity: st.opacity ?? 1,
          WebkitTextStroke: st.outline ? `${st.outline}px ${st.outlineColor || '#000'}` : undefined, textShadow: st.tshadow ? '0 1px 2px rgba(0,0,0,.35)' : undefined }}>
          <span style={{ width: st.align === 'center' ? undefined : '100%' }}>{fill(e.text, v)}</span>
        </div>
      </div>
    );
  }
  if (e.type === 'lines') return <Lines e={e} st={st} v={v} />;
  if (e.type === 'image') return <Pic src={srcOf(e.src)} st={st} />;
  if (e.type === 'gallery') {
    const imgs = e.imgs || [];
    const n = Math.max(1, e.count || imgs.length || 1);
    const cols = Math.max(1, Math.min(n, st.cols || n));
    return (
      <div style={{ width: '100%', height: '100%', display: 'grid', gridTemplateColumns: `repeat(${cols}, 1fr)`, gridAutoRows: '1fr', gap: st.gap ?? 8 }}>
        {Array.from({ length: n }, (_, i) => <Pic key={i} src={srcOf(imgs[i] || '')} st={st} />)}
      </div>
    );
  }
  if (e.type === 'art') return <div style={{ width: '100%', height: '100%', display: 'grid', placeItems: 'center', filter: shadowOf(st) }}><Art kind={e.art} c={st.color || '#333'} w={Math.min(e.w, e.h / 0.6)} /></div>;
  if (e.type === 'shape') return <Shape e={e} st={st} />;
  if (e.type === 'frame') return <Frame e={e} st={st} />;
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
      style={{ width: print ? '210mm' : PAGE.w, height: print ? '296mm' : PAGE.h, position: 'relative', background: d.page?.bg || '#fff', overflow: 'hidden', zoom,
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
              <div style={{ width: '100%', height: '100%', transform: el.st?.rot ? `rotate(${el.st.rot}deg)` : undefined }}><El e={el} d={d} s={s} doc={doc} v={v} /></div>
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

/* ---------- أقسام جاهزة تُدرج دفعة واحدة ثم تُعدّل عناصرها بحرية ---------- */
export const BLOCKS = {
  head_band: 'ترويسة بشريط ملوّن', head_center: 'ترويسة مركزية', head_split: 'ترويسة منقسمة مائلة', meta: 'بيانات الفاتورة والزبون',
  meta_box: 'بيانات داخل إطار بعنوان', items: 'الجدول والمجموع', terms: 'صندوق الشروط والملاحظات', signs: 'التواقيع', foot_band: 'شريط سفلي للاتصال', frame: 'إطار الصفحة',
};

export function block(k, y, c) {
  const P = c.primary, S = c.secondary, A = c.accent;
  const t = (text, x, yy, w, h, st) => ({ id: uid(), type: 'text', text, x, y: y + yy, w, h, st: { size: 15, weight: 600, color: '#1a1a1a', align: 'right', valign: 'center', ...st } });
  const sh = (shape, x, yy, w, h, st) => ({ id: uid(), type: 'shape', shape, x, y: y + yy, w, h, st });
  const img = (src, x, yy, w, h, st = {}) => ({ id: uid(), type: 'image', src, x, y: y + yy, w, h, st: { fit: 'contain', ...st } });
  const ls = (text, x, yy, w, h, st) => ({ id: uid(), type: 'lines', text, x, y: y + yy, w, h, st: { size: 13, weight: 600, bullet: 'dot', cols: 1, gap: 1, color: '#1a1a1a', ...st } });
  switch (k) {
    case 'head_band': return [
      sh('rect', 0, 0, 794, 150, { fill: P, fill2: A, angle: 0 }), sh('wave', 0, 120, 794, 50, { fill: '#ffffff' }),
      img('logo', 640, 18, 120, 110, { mask: 'circle', fill: '#ffffff', sw: 4, stroke: '#ffffff' }),
      t('{company}', 200, 10, 430, 70, { size: 26, weight: 800, color: '#ffffff', lh: 1.25 }),
      ls('لتصليح وتأهيل كافة أنواع الآليات\nوالمعدات الديزل وبيع المواد الاحتياطية', 200, 80, 430, 44, { color: '#ffffff', bullet: 'none', size: 13.5 }),
      t('{address}  •  {phones}', 34, 170, 726, 26, { size: 13, weight: 700, color: P, align: 'center' }),
      t('المدير المفوض: {manager}   •   الرقم الضريبي: {tax_no}', 34, 194, 726, 22, { size: 12, color: '#555', align: 'center' })];
    case 'head_center': return [
      img('logo', 357, 0, 80, 72), t('{company}', 34, 72, 726, 50, { size: 34, weight: 800, color: P, align: 'center' }),
      ls('لتصليح وتأهيل كافة أنواع الآليات\nوالمعدات الديزل وبيع المواد الاحتياطية', 134, 122, 526, 44, { bullet: 'none', align: 'center', color: S, size: 14 }),
      sh('line', 34, 172, 726, 3, { fill: P }), sh('line', 34, 178, 726, 1, { fill: S }),
      t('{address}   •   هاتف: {phones}   •   المدير المفوض: {manager}', 34, 182, 726, 26, { size: 12.5, weight: 700, align: 'center' })];
    case 'head_split': return [
      sh('slant', 300, 0, 494, 160, { fill: P }), sh('parallelogram', 250, 0, 60, 160, { fill: A }),
      t('{company}', 340, 12, 430, 76, { size: 24, weight: 800, color: '#ffffff', lh: 1.25 }),
      ls('لتصليح وتأهيل كافة أنواع الآليات\nوالمعدات الديزل وبيع المواد الاحتياطية', 340, 92, 430, 56, { color: '#ffffff', bullet: 'diamond', size: 13 }),
      img('logo', 34, 14, 96, 96, { mask: 'rounded', radius: 16 }),
      ls('هاتف: {phones}\nالعنوان: {address}\nالمدير المفوض: {manager}\nالرقم الضريبي: {tax_no}', 34, 112, 230, 80, { bullet: 'none', size: 12, gap: 0, color: '#333' })];
    case 'meta': return [
      t('No. {no}', 560, 0, 200, 34, { size: 19, weight: 800, color: S }),
      t('{title}', 317, 0, 160, 34, { size: 15, weight: 700, color: P, align: 'center', shape: 'pill', stroke: P, sw: 1.5 }),
      t('التاريخ: {date}', 34, 0, 220, 34, { size: 15, weight: 700, align: 'left' }),
      t('حضرة السيد: {customer}  المحترم', 34, 40, 726, 32, { size: 15, weight: 700, borderBottom: 1 }),
      t('الآلية: {machine}', 34, 76, 726, 30, { size: 14, weight: 600, borderBottom: 1 }),
      t('{page_info}', 34, 108, 250, 22, { size: 12, color: '#666', align: 'left' })];
    case 'meta_box': return [
      t('', 34, 12, 726, 112, { shape: 'box', title: 'بيانات {title}', sw: 1.5, stroke: P, radius: 10, size: 14 }),
      ls('رقم الفاتورة: {no}\nالتاريخ: {date}\nالزبون: {customer}\nالعنوان: {customer_address}', 380, 34, 370, 84, { bullet: 'none', size: 14, gap: 3, sep: 'dot' }),
      ls('الآلية: {machine}\n{page_info}', 46, 34, 320, 84, { bullet: 'none', size: 14, gap: 3 })];
    case 'items': return [
      { ...newEl('table'), y, h: 520 }, { ...newEl('total'), y: y + 530 },
      t('الخصم: {discount}   المدفوع: {paid}   المتبقي: {remaining}', 34, 580, 726, 26, { size: 13, weight: 700, color: '#444' })];
    case 'terms': return [
      t('', 34, 12, 726, 96, { shape: 'box', title: 'الشروط والملاحظات', sw: 1.2, stroke: S, radius: 8 }),
      ls('{notes}\nالغلط والسهو مرجوع للطرفين\nالمواد المباعة لا تُرد إلا ضمن مدة الضمان', 46, 30, 700, 72, { bullet: 'check', bulletColor: S, size: 12.5 })];
    case 'signs': return ['المستلم', 'المحاسب', 'المدير المفوض'].flatMap((x, i) => [
      sh('line', 560 - i * 250, 40, 200, 1.5, { fill: '#333' }), t(x, 560 - i * 250, 44, 200, 26, { size: 14, weight: 700, align: 'center', color: P })]);
    case 'foot_band': return [
      sh('rect', 0, 0, 794, 46, { fill: P }), sh('rect', 0, -5, 794, 5, { fill: A }),
      t('{address}   •   {phones}', 34, 8, 726, 30, { size: 13, weight: 700, color: '#ffffff', align: 'center' })];
    case 'frame': return [{ ...newEl('frame'), y: 16 }];
    default: return [];
  }
}

/** ارتفاع تقريبي لكل قسم لترتيب الأقسام تحت بعضها */
export const BLOCK_H = { head_band: 220, head_center: 210, head_split: 196, meta: 132, meta_box: 130, items: 610, terms: 112, signs: 74, foot_band: 46, frame: 0 };

// الحقول الخاصة بالفاتورة نفسها: عناصرها لا تدخل في ترويسة الخطابات والكشوفات
const DOC_TOKENS = /\{(no|date|title|customer|customer_address|customer_phone|machine|total|total_words|discount|paid|remaining|items_count|valid_until|page_info|notes|warranty)\}/;

/** ترويسة التصميم الحر لاستخدامها في الكشوفات: العناصر الواقعة فوق الجدول عدا حقول الفاتورة */
export function FreeHeader({ d, s = {} }) {
  const els = d.els || [];
  const tb = els.find((e) => e.type === 'table');
  const limit = tb ? tb.y : 260;
  const head = els.filter((e) => e.type !== 'frame' && e.type !== 'table' && e.type !== 'total' && e.y + e.h <= limit + 2
    && !(e.text && DOC_TOKENS.test(e.text)) && e.src !== 'stamp');
  if (!head.length) return null;
  const H = Math.max(...head.map((e) => e.y + e.h));
  const v = values(s, { rows: [], total: 0 });
  return (
    <div style={{ position: 'relative', height: H, margin: '-34px -34px 8px', width: PAGE.w }}>
      {head.map((el) => (
        <div key={el.id} style={{ position: 'absolute', left: el.x, top: el.y, width: el.w, height: el.h }}>
          <div style={{ width: '100%', height: '100%', transform: el.st?.rot ? `rotate(${el.st.rot}deg)` : undefined }}><El e={el} d={d} s={s} doc={{ rows: [], total: 0 }} v={v} /></div>
        </div>
      ))}
    </div>
  );
}
