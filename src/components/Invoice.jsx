import { createContext, useContext } from 'react';
import { money, qty as fq } from '../lib/fmt.js';
import { toWords } from '../lib/words.js';
import { markOf, stampOf } from '../lib/flat.js';
import { wText, wUntil, wDmy } from '../lib/warranty.js';
import { InvTable, paginate } from './InvTable.jsx';
import { FreeSheet, freeCap, freeDesign } from './FreeSheet.jsx';

/* ---------- رسوم مدمجة للترويسة (بدون صور خارجية) ---------- */
export const ART = { none: 'بدون', truck: 'شاحنة', excavator: 'حفارة', loader: 'شفل', engine: 'محرك' };

export function Art({ kind, c = '#334', w = 150 }) {
  if (!kind || kind === 'none') return null;
  const s = { width: w, height: w * 0.6, display: 'block' };
  const wheel = (x, y, r = 11) => <g key={x}><circle cx={x} cy={y} r={r} fill="#2b2b2b" /><circle cx={x} cy={y} r={r * 0.45} fill="#bbb" /></g>;
  if (kind === 'truck') return (
    <svg viewBox="0 0 200 120" style={s}>
      <rect x="62" y="30" width="128" height="56" rx="4" fill={c} opacity=".85" />
      <path d="M10 86 V52 Q12 34 30 32 H60 V86 Z" fill={c} />
      <path d="M18 54 Q20 40 32 39 H52 V58 H18 Z" fill="#dfeef7" />
      <rect x="8" y="78" width="184" height="10" rx="3" fill="#444" />
      {[32, 112, 140, 168].map((x) => wheel(x, 92))}
    </svg>);
  if (kind === 'excavator') return (
    <svg viewBox="0 0 200 120" style={s}>
      <rect x="40" y="88" width="110" height="20" rx="10" fill="#333" />
      {[52, 72, 92, 112, 132].map((x) => <circle key={x} cx={x} cy="98" r="5" fill="#888" />)}
      <rect x="48" y="58" width="90" height="28" rx="4" fill={c} />
      <path d="M58 58 V30 H88 L94 58 Z" fill={c} /><path d="M63 54 V35 H84 L88 54 Z" fill="#dfeef7" />
      <path d="M130 64 L168 22 L176 28 L142 70 Z" fill={c} /><path d="M168 22 L186 62 L178 66 L162 30 Z" fill={c} opacity=".85" />
      <path d="M176 60 L196 70 L188 88 L170 76 Z" fill="#444" />
    </svg>);
  if (kind === 'loader') return (
    <svg viewBox="0 0 200 120" style={s}>
      <path d="M30 86 V56 H70 L78 30 H112 V86 Z" fill={c} /><path d="M84 36 H106 V58 H80 Z" fill="#dfeef7" />
      <rect x="112" y="54" width="40" height="26" rx="3" fill={c} opacity=".85" />
      <path d="M152 60 L178 48 L182 54 L160 70 Z" fill="#555" /><path d="M170 44 L196 50 L192 86 L166 82 Z" fill="#444" />
      {wheel(56, 90, 17)}{wheel(122, 90, 17)}
    </svg>);
  return (
    <svg viewBox="0 0 200 120" style={s}>
      <rect x="40" y="40" width="110" height="56" rx="6" fill={c} />
      {[50, 76, 102, 128].map((x) => <rect key={x} x={x} y="18" width="18" height="26" rx="3" fill={c} opacity=".8" />)}
      <circle cx="166" cy="70" r="20" fill="#555" /><circle cx="166" cy="70" r="8" fill="#ccc" />
      <rect x="20" y="58" width="22" height="22" rx="3" fill="#666" /><rect x="52" y="96" width="86" height="10" rx="3" fill="#444" />
    </svg>);
}

/* ---------- الأعمدة ---------- */
export const COLS = { idx: 'ت', amount: 'المبلغ', details: 'التفاصيل', origin: 'المنشأ', unit: 'وحدة القياس', qty: 'العدد', price: 'السعر', warranty: 'الضمان' };
const col = (key, label, w) => ({ key, label: label ?? COLS[key], on: true, w });

/* ---------- النماذج الستة المستوحاة من فواتير السوق ---------- */
export const PRESETS = {
  band: {
    name: 'شريط ملوّن', note: 'ترويسة بشريط متدرج وصور على الجانب، رؤوس أعمدة بلونين',
    colors: { primary: '#1F6FB2', secondary: '#C8323A', accent: '#2BA6A0', ink: '#1a1a1a', number: '#C8323A' }, font: 'Cairo',
    columns: [col('amount', 'المبلغ', 17), col('details', 'التفاصيل', 48), col('qty', 'العدد', 13), col('price', 'السعر', 18)],
    header: { artLeft: 'truck', artRight: 'none' },
  },
  geo: {
    name: 'هندسي جريء', note: 'كتلة لونية مائلة وخطوط داكنة، مناسب لمحلات التجهيز',
    colors: { primary: '#F2C40F', secondary: '#1b1b1b', accent: '#D0262D', ink: '#111', number: '#D0262D' }, font: 'Cairo',
    columns: [col('amount', 'المبلغ', 17), col('details', 'التفاصيل', 48), col('qty', 'العدد', 13), col('price', 'السعر', 18)],
    header: { artLeft: 'excavator', artRight: 'none' },
  },
  frame: {
    name: 'إطار كلاسيكي', note: 'ترويسة داخل إطار مستدير بصورتين، أسطر مرقمة',
    colors: { primary: '#2236A8', secondary: '#C62828', accent: '#2236A8', ink: '#1a1a1a', number: '#222' }, font: 'Tajawal',
    columns: [col('idx', 'ت', 5), col('amount', 'المبلغ الكلي', 17), col('details', 'التفاصيل', 44), col('qty', 'العدد', 12), col('price', 'سعر المفرد', 17)],
    header: { artLeft: 'truck', artRight: 'engine' },
  },
  pills: {
    name: 'أعمدة ملوّنة', note: 'رؤوس أعمدة مستديرة بلون مختلف لكل عمود',
    colors: { primary: '#E8A33D', secondary: '#C0392B', accent: '#3E8E41', ink: '#1a1a1a', number: '#C0392B' }, font: 'Cairo',
    columns: [col('amount', 'المبلغ', 17), col('details', 'التفاصيل', 48), col('qty', 'العدد', 13), col('price', 'السعر', 18)],
    header: { artLeft: 'truck', artRight: 'none' }, colColors: { amount: '#3E8E41', details: '#E8A33D', qty: '#8E8E9A', price: '#E8743D' },
  },
  services: {
    name: 'قائمة خدمات', note: 'اسم كبير مع قائمة الخدمات وسطر الإدارة، رؤوس كحلية',
    colors: { primary: '#1F3A93', secondary: '#C0392B', accent: '#6FA8DC', ink: '#1a1a1a', number: '#1a1a1a' }, font: 'Cairo',
    columns: [col('amount', 'المبلغ الكلي', 17), col('details', 'التفاصيل', 48), col('qty', 'العدد', 13), col('price', 'سعر المفرد', 18)],
    header: { artLeft: 'none', artRight: 'none' },
  },
  simple: {
    name: 'مبسّط أنيق', note: 'حدّ علوي ملوّن وصورتان متقابلتان، جدول بخطوط رفيعة',
    colors: { primary: '#C62828', secondary: '#1565C0', accent: '#4FC3F7', ink: '#1a1a1a', number: '#C62828' }, font: 'Tajawal',
    columns: [col('amount', 'المبلغ الكلي', 17), col('details', 'التفاصيل', 48), col('qty', 'العدد', 13), col('price', 'سعر المفرد', 18)],
    header: { artLeft: 'truck', artRight: 'loader' },
  },
};

/* ---------- 25 نموذجاً إضافياً: ترويسات جديدة وأنماط رؤوس أعمدة وألوان مختلفة ---------- */
const C4 = () => [col('amount', 'المبلغ', 17), col('details', 'التفاصيل', 48), col('qty', 'العدد', 13), col('price', 'السعر', 18)];
const C5 = () => [col('idx', 'ت', 5), col('amount', 'المبلغ الكلي', 16), col('details', 'التفاصيل', 45), col('qty', 'العدد', 14), col('price', 'سعر المفرد', 16)];
const C7 = () => [col('idx', 'ت', 5), col('amount', 'المبلغ', 15), col('details', 'اسم المادة', 32), col('origin', 'المنشأ', 13), col('unit', 'الوحدة', 10), col('qty', 'العدد', 9), col('price', 'سعر البيع', 14)];
const x = (name, note, layout, heads, [primary, secondary, accent], font, columns, artLeft = 'truck', artRight = 'excavator', colColors) =>
  ({ name, note, layout, heads, colors: { primary, secondary, accent, ink: '#1a1a1a', number: secondary }, font, columns: columns(), header: { artLeft, artRight }, colColors });

Object.assign(PRESETS, {
  center_navy: x('مركزي كحلي وذهبي', 'اسم في الوسط بخط مزدوج، رؤوس داكنة', 'center', 'solid', ['#1B2A4A', '#B8860B', '#E8D9B0'], 'Cairo', C4, 'truck', 'excavator'),
  center_wine: x('مركزي عنابي', 'هادئ ورسمي برؤوس مظللة', 'center', 'soft', ['#7B1E3A', '#333333', '#E9C46A'], 'Tajawal', C5, 'engine', 'truck'),
  split_blue: x('منقسم أزرق', 'كتلة لونية للاسم وعمود للمعلومات', 'split', 'solid', ['#1565C0', '#0D47A1', '#90CAF9'], 'Cairo', C4, 'truck'),
  split_orange: x('منقسم برتقالي', 'حيوي برؤوس بلونين', 'split', 'alt', ['#E65100', '#263238', '#FFB74D'], 'Cairo', C7, 'loader'),
  split_green: x('منقسم أخضر', 'رؤوس متدرجة اللون', 'split', 'gradient', ['#2E7D32', '#1B5E20', '#A5D6A7'], 'Readex Pro', C5, 'excavator'),
  side_gray: x('شريط جانبي رمادي', 'شريط عمودي يحمل الشعار أو الرسم', 'side', 'dark', ['#37474F', '#263238', '#90A4AE'], 'Cairo', C4, 'engine'),
  side_red: x('شريط جانبي أحمر', 'جريء برؤوس متناوبة', 'side', 'alt', ['#B71C1C', '#212121', '#EF9A9A'], 'Cairo', C7, 'truck'),
  badge_gold: x('شارة دائرية ذهبية', 'شعار داخل دائرة وخط ذهبي', 'badge', 'outline', ['#1F2937', '#B7791F', '#D69E2E'], 'Tajawal', C5, 'excavator'),
  badge_blue: x('شارة دائرية زرقاء', 'رؤوس مستديرة', 'badge', 'pill', ['#0277BD', '#01579B', '#4FC3F7'], 'Cairo', C4, 'truck'),
  ribbon_red: x('شريط معلّق أحمر', 'الاسم على شريط بطرفين مدببين', 'ribbon', 'solid', ['#C62828', '#1A237E', '#FFCDD2'], 'Cairo', C4, 'truck', 'loader'),
  ribbon_green: x('شريط معلّق أخضر', 'هادئ برؤوس مظللة', 'ribbon', 'soft', ['#00695C', '#004D40', '#80CBC4'], 'Tajawal', C7, 'excavator', 'engine'),
  boxed_classic: x('خانات منظمة', 'ترويسة بخانات للهاتف والعنوان والإدارة', 'boxed', 'line', ['#222222', '#C62828', '#9E9E9E'], 'Readex Pro', C5, 'engine'),
  boxed_dark: x('خانات داكنة', 'خانات برأس داكن ولمسة صفراء', 'boxed', 'dark', ['#263238', '#F9A825', '#FFE082'], 'Cairo', C7, 'loader'),
  minimal_black: x('بسيط أسود', 'خطوط رفيعة بدون ألوان كثيرة، مناسب للطابعات الأحادية', 'minimal', 'line', ['#111111', '#111111', '#D97757'], 'IBM Plex Sans Arabic', C4, 'none'),
  minimal_brown: x('بسيط بني', 'رسمي هادئ', 'minimal', 'soft', ['#6D4C41', '#3E2723', '#BCAAA4'], 'IBM Plex Sans Arabic', C7, 'none'),
  wave_blue: x('موجة زرقاء', 'ترويسة ملونة بحافة موجية', 'wave', 'solid', ['#1E88E5', '#0D47A1', '#26C6DA'], 'Cairo', C4, 'truck'),
  wave_teal: x('موجة فيروزية', 'رؤوس متدرجة', 'wave', 'gradient', ['#00897B', '#004D40', '#4DB6AC'], 'Cairo', C5, 'excavator'),
  wave_purple: x('موجة بنفسجية', 'رؤوس مستديرة', 'wave', 'pill', ['#5E35B1', '#311B92', '#9575CD'], 'Tajawal', C4, 'loader'),
  band_green: x('شريط ملوّن أخضر', 'نسخة خضراء من الشريط الملوّن', 'band', 'alt', ['#2E7D32', '#F9A825', '#66BB6A'], 'Cairo', C4, 'excavator'),
  band_gray: x('شريط ملوّن رمادي', 'رؤوس داكنة بلمسة برتقالية', 'band', 'dark', ['#455A64', '#D84315', '#90A4AE'], 'Cairo', C7, 'truck'),
  geo_orange: x('هندسي برتقالي', 'كتلة مائلة برتقالية', 'geo', 'altgeo', ['#FB8C00', '#212121', '#E53935'], 'Cairo', C4, 'loader'),
  frame_green: x('إطار أخضر', 'إطار مستدير بصورتين وأسطر مرقمة', 'frame', 'outline', ['#1B5E20', '#C62828', '#1B5E20'], 'Tajawal', C5, 'truck', 'engine'),
  pills_dark: x('أعمدة ملوّنة داكنة', 'رؤوس مستديرة بألوان هادئة', 'pills', 'pill', ['#546E7A', '#263238', '#26A69A'], 'Cairo', C4, 'truck', 'none',
    { amount: '#26A69A', details: '#546E7A', qty: '#78909C', price: '#8D6E63' }),
  services_wine: x('قائمة خدمات عنابية', 'اسم كبير مع قائمة خدمات', 'services', 'solid', ['#6A1B4D', '#AD1457', '#F8BBD0'], 'Cairo', C5, 'none'),
  simple_navy: x('مبسّط كحلي', 'حد علوي كحلي وصورتان', 'simple', 'line', ['#0D47A1', '#C62828', '#64B5F6'], 'Tajawal', C7, 'excavator', 'truck'),
});

// النمط الافتراضي لرؤوس الأعمدة في النماذج الستة الأصلية
const HEADS = { band: 'alt', geo: 'altgeo', frame: 'outline', pills: 'pill', services: 'solid', simple: 'line' };
export const layoutOf = (d) => d.layout || PRESETS[d.template]?.layout || d.template;
export const headsOf = (d) => d.heads || PRESETS[d.template]?.heads || HEADS[layoutOf(d)] || 'solid';

export function newDesign(tpl = 'band') {
  const p = PRESETS[tpl];
  if (tpl === 'blank' || tpl === 'free') return freeDesign(tpl);
  return {
    id: Date.now().toString(36), name: p.name, template: tpl, layout: p.layout || tpl, heads: p.heads || HEADS[tpl], font: p.font, paper: 'A4',
    colors: { ...p.colors }, colColors: { ...(p.colColors || {}) },
    columns: p.columns.map((c) => ({ ...c })),
    header: { name: '', line1: 'لتصليح وتأهيل كافة أنواع الآليات', line2: 'والمعدات الديزل وبيع المواد الاحتياطية',
      services: (p.layout || tpl) === 'services' ? 'تعمير المكائن والكيرات - حدادة - وايرمان\nتورنة - لحيم - صيانة منظومات البريك للآليات' : '', address: '', phones: '', manager: '', logo: true, imgLeft: '', imgRight: '', ...p.header },
    meta: { prefix: 'No.', customer: 'حضرة السيد', respected: 'المحترم', address: true, machine: true, title: true },
    table: { rows: 16, lined: true, close: 'wave', closeText: true, closeColor: '#1F3B8F', numbered: tpl === 'frame' || p.columns.some((c) => c.key === 'idx') },
    total: { label: 'المجموع', words: true, wordsPrefix: '', wordsSuffix: 'لا غير' },
    footer: { note: 'الغلط والسهو مرجوع للطرفين', sign: 'التوقيع', stamp: '', taxIds: true },
    mark: { kind: 'logo', text: '', opacity: 0.07 },
  };
}

/* ---------- التحديد في وضع التصميم ---------- */
/** سحب بالمؤشر: رؤوس الأعمدة تتبادل أماكنها، وأجزاء الفاتورة تتبادل ترتيبها */
function pointerDrag(e, from, group, onDrop) {
  if (e.button !== 0) return;
  const x0 = e.clientX, y0 = e.clientY;
  let target = null, active = false;
  const mark = (el, on) => el && (el.style.boxShadow = on ? 'inset 0 0 0 3px #D97757, 0 0 0 3px #D9775766' : '');
  const move = (ev) => {
    if (!active && Math.hypot(ev.clientX - x0, ev.clientY - y0) < 6) return;
    active = true; document.body.style.cursor = 'grabbing';
    const t = document.elementFromPoint(ev.clientX, ev.clientY)?.closest(`[data-drag="${group}"]`);
    if (t !== target) { mark(target, false); target = t && t.dataset.sel !== from ? t : null; mark(target, true); }
  };
  const up = () => {
    removeEventListener('pointermove', move); removeEventListener('pointerup', up);
    document.body.style.cursor = ''; mark(target, false);
    if (active && target) onDrop(from, target.dataset.sel);
  };
  addEventListener('pointermove', move); addEventListener('pointerup', up);
}

const SelCtx = createContext(null);
function Sel({ k, children, style, block = true, group }) {
  const ctx = useContext(SelCtx);
  if (!ctx) return block ? <div style={style}>{children}</div> : <span style={style}>{children}</span>;
  const on = ctx.sel === k;
  const T = block ? 'div' : 'span';
  const drop = group === 'col' ? (a, b) => ctx.move?.(a.slice(4), b.slice(4)) : group === 'sec' ? (a, b) => ctx.moveSec?.(a, b) : null;
  return (
    <T data-sel={k} data-drag={group} onClick={(e) => { e.stopPropagation(); ctx.onSel(k); }}
      onPointerDown={drop ? (e) => pointerDrag(e, k, group, drop) : undefined}
      style={{ ...style, cursor: drop ? 'grab' : 'pointer', outline: on ? '2px solid #D97757' : undefined, outlineOffset: 2, borderRadius: style?.borderRadius ?? 2, position: style?.position ?? 'relative' }}
      className="inv-sel" title={drop ? 'اسحب لتغيير المكان' : undefined}>{children}</T>
  );
}

/* ---------- الترويسات ---------- */
function useH(d, s) {
  const h = d.header;
  return {
    name: h.name || s.company || 'اسم الشركة', services: h.services,
    // أسطر الترويسة: أي عدد من الأسطر، سطر لكل سطر
    lines: (h.text ?? [h.line1, h.line2].filter(Boolean).join('\n')).split('\n').map((x) => x.trim()).filter(Boolean),
    address: h.address || s.address, phones: h.phones || s.phone, manager: h.manager || (s.manager && `المدير المفوض: ${s.manager}`),
    tax: s.tax_no && `الرقم الضريبي: ${s.tax_no}`,
    logo: h.logo && s.logo, left: h.imgLeft, right: h.imgRight, artL: h.artLeft, artR: h.artRight,
  };
}
const Img = ({ src, art, c, w = 150 }) => (src ? <img src={src} alt="" style={{ width: w, maxHeight: w * 0.65, objectFit: 'contain' }} /> : <Art kind={art} c={c} w={w} />);

// المدير المفوض والرقم الضريبي ضمن بيانات الورشة في الترويسة
export function Header({ d, s }) {
  const h = useH(d, s), t = layoutOf(d);
  const extra = ['band', 'geo', 'frame', 'pills', 'simple', 'services'].includes(t) && [t === 'services' ? null : h.manager, h.tax].filter(Boolean);
  return (
    <>
      <HeaderBody d={d} s={s} />
      {extra?.length > 0 && (
        <div style={{ display: 'flex', justifyContent: 'center', gap: 24, marginTop: 5, fontSize: 12.5, fontWeight: 700, color: d.colors.primary }}>
          {extra.map((x) => <span key={x}>{x}</span>)}
        </div>
      )}
    </>
  );
}

function HeaderBody({ d, s }) {
  const h = useH(d, s), { primary: P, secondary: S, accent: A } = d.colors, t = layoutOf(d);
  const info = [h.address, h.phones && `هاتف: ${h.phones}`, h.manager, h.tax].filter(Boolean);
  // الخدمات تظهر أسطراً إضافية في كل الترويسات، وتصغر الخطوط تدريجياً كلما زادت الأسطر حتى تتناسب الترويسة
  const svc = (h.services || '').split('\n').map((x) => x.trim()).filter(Boolean);
  const own = ['center', 'pills', 'services'].includes(t);
  const lines = own ? h.lines : [...h.lines, ...svc];
  const n = lines.length + (own ? svc.length : 0);
  const sc = d.header.scale || 1;
  const k = (n <= 2 ? 1 : Math.max(0.8, 1 - (n - 2) * 0.05)) * sc;
  const kn = (n <= 2 ? 1 : Math.max(0.82, 1 - (n - 2) * 0.04)) * sc;
  const logo = h.logo && <img src={h.logo} alt="" style={{ width: 70, height: 70, objectFit: 'contain' }} />;

  if (t === 'center') return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
        <Img src={h.right} art={h.artR} c={P} w={120} />
        <div style={{ flex: 1, textAlign: 'center' }}>
          {logo && <div style={{ display: 'flex', justifyContent: 'center' }}>{logo}</div>}
          <div style={{ fontSize: 38 * kn, fontWeight: 800, color: P, lineHeight: 1.15 }}>{h.name}</div>
          {lines.map((l, i) => <div key={i} style={{ fontSize: 15 * k, fontWeight: 700, color: i ? '#333' : S }}>{l}</div>)}
          {svc.map((l, i) => <div key={i} style={{ fontSize: 13.5 * k, fontWeight: 600, color: '#444' }}>{l}</div>)}
        </div>
        <Img src={h.left} art={h.artL} c={P} w={120} />
      </div>
      <div style={{ borderTop: `3px solid ${P}`, borderBottom: `1px solid ${S}`, height: 3, marginTop: 8 }} />
      <div style={{ textAlign: 'center', fontWeight: 700, fontSize: 13, marginTop: 5 }}>{info.join('  •  ')}</div>
    </div>);

  if (t === 'split') return (
    <div style={{ display: 'flex', border: `2px solid ${P}`, borderRadius: 10, overflow: 'hidden', minHeight: 120 }}>
      <div style={{ flex: 1.35, background: P, color: '#fff', padding: '14px 18px 14px 40px', clipPath: 'polygon(0 0, 100% 0, 100% 100%, 9% 100%)', display: 'flex', alignItems: 'center', gap: 12 }}>
        {logo}
        <div><div style={{ fontSize: 34 * kn, fontWeight: 800, lineHeight: 1.1 }}>{h.name}</div>
          {lines.map((l, i) => <div key={i} style={{ fontSize: 14 * k, fontWeight: 600, opacity: 0.9 }}>{l}</div>)}</div>
      </div>
      <div style={{ flex: 1, padding: '10px 14px', display: 'flex', alignItems: 'center', gap: 10 }}>
        <div style={{ flex: 1, fontSize: 13, fontWeight: 700, lineHeight: 1.8 }}>
          {h.phones && <div><span style={{ color: S }}>هاتف: </span><span style={{ direction: 'ltr', display: 'inline-block' }}>{h.phones}</span></div>}
          {h.address && <div><span style={{ color: S }}>العنوان: </span>{h.address}</div>}
          {h.manager && <div>{h.manager}</div>}
          {h.tax && <div>{h.tax}</div>}
        </div>
        <Img src={h.left} art={h.artL} c={P} w={100} />
      </div>
    </div>);

  if (t === 'side') return (
    <div style={{ display: 'flex', border: '1.5px solid #d6d6d6', borderRadius: 10, overflow: 'hidden' }}>
      <div style={{ width: 150, background: P, display: 'grid', placeItems: 'center', padding: 10 }}>
        {h.logo ? <img src={h.logo} alt="" style={{ width: 100, height: 100, objectFit: 'contain', background: '#fff', borderRadius: 10, padding: 6 }} /> : <Img src={h.left} art={h.artL} c="#ffffff" w={120} />}
      </div>
      <div style={{ flex: 1, padding: '12px 18px' }}>
        <div style={{ fontSize: 36 * kn, fontWeight: 800, color: P, lineHeight: 1.1 }}>{h.name}</div>
        {lines.map((l, i) => <div key={i} style={{ fontSize: 14.5 * k, fontWeight: 700, color: i ? '#333' : S }}>{l}</div>)}
        <div style={{ display: 'flex', gap: 18, borderTop: `2px solid ${A}`, marginTop: 8, paddingTop: 5, fontSize: 13, fontWeight: 700 }}>
          {info.map((x, i) => <span key={i}>{x}</span>)}
        </div>
      </div>
    </div>);

  if (t === 'badge') return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 18 }}>
      <div style={{ width: 118, height: 118, borderRadius: '50%', border: `6px solid ${A}`, outline: `2px solid ${P}`, outlineOffset: 3, display: 'grid', placeItems: 'center', overflow: 'hidden', background: '#fff', flexShrink: 0 }}>
        {h.logo ? <img src={h.logo} alt="" style={{ width: '78%', height: '78%', objectFit: 'contain' }} /> : <Art kind={h.artL === 'none' ? 'truck' : h.artL} c={P} w={92} />}
      </div>
      <div style={{ flex: 1 }}>
        <div style={{ fontSize: 36 * kn, fontWeight: 800, color: P, lineHeight: 1.1 }}>{h.name}</div>
        <div style={{ height: 5, width: '55%', background: A, borderRadius: 4, margin: '6px 0' }} />
        {lines.map((l, i) => <div key={i} style={{ fontSize: 14.5 * k, fontWeight: 700 }}>{l}</div>)}
      </div>
      <div style={{ borderRight: `3px solid ${S}`, paddingRight: 12, fontSize: 13, fontWeight: 700, lineHeight: 1.9, minWidth: 190 }}>
        {info.map((x, i) => <div key={i}>{x}</div>)}
      </div>
    </div>);

  if (t === 'ribbon') return (
    <div style={{ textAlign: 'center' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <Img src={h.right} art={h.artR} c={S} w={110} />
        <div style={{ flex: 1 }}>
          <div style={{ display: 'inline-block', background: P, color: '#fff', fontSize: 32 * kn, fontWeight: 800, padding: '4px 64px', clipPath: 'polygon(0 0, 100% 0, 94% 50%, 100% 100%, 0 100%, 6% 50%)' }}>{h.name}</div>
          {lines.map((l, i) => <div key={i} style={{ fontSize: 15 * k, fontWeight: 700, marginTop: 3, color: i ? '#333' : S }}>{l}</div>)}
        </div>
        {logo}<Img src={h.left} art={h.artL} c={S} w={110} />
      </div>
      <div style={{ background: S, color: '#fff', fontWeight: 700, fontSize: 13, padding: '4px 12px', marginTop: 8, borderRadius: 4 }}>{info.join('  —  ')}</div>
    </div>);

  if (t === 'boxed') {
    const cell = { border: '1.5px solid #333', padding: '6px 10px', fontSize: 13, fontWeight: 700 };
    return (
      <div style={{ display: 'grid', gridTemplateColumns: '1.7fr 1fr 130px', gridTemplateRows: 'auto auto auto' }}>
        <div style={{ ...cell, gridRow: 'span 3', borderLeft: 0, padding: '10px 14px' }}>
          <div style={{ fontSize: 34 * kn, fontWeight: 800, color: P, lineHeight: 1.1 }}>{h.name}</div>
          {lines.map((l, i) => <div key={i} style={{ fontSize: 14 * k, color: i ? '#333' : S }}>{l}</div>)}
        </div>
        <div style={{ ...cell, borderBottom: 0 }}><span style={{ color: S }}>هاتف: </span><span style={{ direction: 'ltr', display: 'inline-block' }}>{h.phones}</span></div>
        <div style={{ ...cell, gridRow: 'span 3', borderRight: 0, display: 'grid', placeItems: 'center', background: `${A}33` }}>{h.logo ? logo : <Img src={h.left} art={h.artL} c={P} w={110} />}</div>
        <div style={{ ...cell, borderBottom: 0 }}><span style={{ color: S }}>العنوان: </span>{h.address}</div>
        <div style={cell}>{[h.manager, h.tax].filter(Boolean).join(' — ') || ' '}</div>
      </div>);
  }

  if (t === 'minimal') return (
    <div>
      <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: 16 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>{logo}
          <div><div style={{ fontSize: 30 * kn, fontWeight: 700, color: P, letterSpacing: 0.3 }}>{h.name}</div>
            {lines.map((l, i) => <div key={i} style={{ fontSize: 13 * k, color: '#666' }}>{l}</div>)}</div></div>
        <div style={{ textAlign: 'left', fontSize: 12.5, color: '#555', lineHeight: 1.7 }}>{info.map((x, i) => <div key={i}>{x}</div>)}</div>
      </div>
      <div style={{ height: 1, background: P, marginTop: 10 }} /><div style={{ height: 3, width: 70, background: A, marginTop: 3 }} />
    </div>);

  if (t === 'wave') return (
    <div style={{ borderRadius: 10, overflow: 'hidden', border: `1.5px solid ${P}` }}>
      <div style={{ background: `linear-gradient(120deg, ${P}, ${A})`, color: '#fff', padding: '12px 18px 30px', position: 'relative', display: 'flex', alignItems: 'center', gap: 14 }}>
        <div style={{ flex: 1 }}><div style={{ fontSize: 36 * kn, fontWeight: 800, lineHeight: 1.1 }}>{h.name}</div>
          {lines.map((l, i) => <div key={i} style={{ fontSize: 14.5 * k, fontWeight: 600, opacity: 0.92 }}>{l}</div>)}</div>
        {logo}<Img src={h.left} art={h.artL} c="#ffffff" w={130} />
        <svg viewBox="0 0 800 40" preserveAspectRatio="none" style={{ position: 'absolute', bottom: -1, left: 0, width: '100%', height: 26 }}>
          <path d="M0 22 C 140 0, 260 40, 400 20 S 660 0, 800 18 V40 H0 Z" fill="#fff" /></svg>
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', padding: '2px 18px 8px', fontWeight: 700, fontSize: 13, color: S }}>{info.map((x, i) => <span key={i}>{x}</span>)}</div>
    </div>);

  if (t === 'band') return (
    <div style={{ borderRadius: 6, overflow: 'hidden', border: `2px solid ${P}` }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 14, padding: '10px 16px', background: `linear-gradient(90deg, ${A}22, ${P}18)` }}>
        <div style={{ flex: 1 }}>
          <div style={{ fontSize: 36 * kn, fontWeight: 800, color: P, lineHeight: 1.1 }}>{h.name}</div>
          {lines.map((l, i) => <div key={i} style={{ fontSize: 15 * k, fontWeight: 700, color: i ? '#222' : S }}>{l}</div>)}
        </div>
        {logo}<Img src={h.left} art={h.artL} c={P} />
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', padding: '5px 16px', background: P, color: '#fff', fontWeight: 700, fontSize: 13.5 }}>
        <span>{h.address}</span><span style={{ background: '#fff', color: P, borderRadius: 20, padding: '0 14px', direction: 'ltr' }}>{h.phones}</span>
      </div>
    </div>);

  if (t === 'geo') return (
    <div>
      <div style={{ display: 'flex', alignItems: 'stretch', gap: 10 }}>
        <div style={{ flex: 1 }}>
          <div style={{ background: P, padding: '8px 22px', clipPath: 'polygon(0 0, 100% 0, 100% 100%, 9% 100%)', fontSize: 38 * kn, fontWeight: 800, color: d.colors.ink }}>{h.name}</div>
          {lines.map((l, i) => <div key={i} style={{ fontSize: 15 * k, fontWeight: 700, marginTop: 4, color: i ? S : d.colors.ink }}>{l}</div>)}
        </div>
        <div style={{ width: 46, display: 'flex', flexDirection: 'column', gap: 6, justifyContent: 'center' }}>
          {[0, 1, 2, 3, 4].map((i) => <span key={i} style={{ height: 7, background: S, transform: 'skewX(-25deg)' }} />)}
        </div>
        {logo}<Img src={h.left} art={h.artL} c={S} w={130} />
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 8, background: P, padding: '4px 16px', fontWeight: 700, fontSize: 13.5, color: d.colors.ink }}>
        <span>{h.address}</span><span style={{ direction: 'ltr' }}>{h.phones}</span>
      </div>
    </div>);

  if (t === 'frame') return (
    <div style={{ border: `2px solid ${P}`, borderRadius: 18, padding: '10px 18px', display: 'flex', alignItems: 'center', gap: 12 }}>
      <Img src={h.right} art={h.artR} c="#3a3a3a" w={120} />
      <div style={{ flex: 1, textAlign: 'center' }}>
        <div style={{ fontSize: 36 * kn, fontWeight: 800, color: P, lineHeight: 1.15 }}>{h.name}</div>
        {lines.map((l, i) => <div key={i} style={{ fontSize: 15 * k, fontWeight: 700, color: S }}>{l}</div>)}
        <div style={{ fontSize: 13, fontWeight: 700, marginTop: 2 }}>{[h.address, h.phones && `موبايل: ${h.phones}`].filter(Boolean).join(' / ')}</div>
      </div>
      {logo}<Img src={h.left} art={h.artL} c="#3a3a3a" w={120} />
    </div>);

  if (t === 'pills') return (
    <div style={{ border: `2px solid ${S}`, borderRadius: 12, padding: '10px 16px', display: 'flex', alignItems: 'center', gap: 14 }}>
      <div style={{ flex: 1, textAlign: 'center' }}>
        <div style={{ display: 'inline-block', background: P, border: `2px solid ${S}`, borderRadius: 10, padding: '2px 26px', fontSize: 32 * kn, fontWeight: 800, color: S }}>{h.name}</div>
        {lines.map((l, i) => <div key={i} style={{ fontSize: 15 * k, fontWeight: 700, marginTop: 2 }}>{l}</div>)}
        {svc.map((l, i) => <div key={i} style={{ fontSize: 14 * k, fontWeight: 700, color: d.colors.accent }}>{l}</div>)}
      </div>
      <div style={{ textAlign: 'center' }}>
        {logo}<Img src={h.left} art={h.artL} c="#2f8f8f" w={150} />
        <div style={{ fontSize: 12.5, fontWeight: 700, borderTop: `1px solid ${S}`, marginTop: 4 }}>{h.address}</div>
        <div style={{ fontSize: 13, fontWeight: 700, color: S, direction: 'ltr' }}>{h.phones}</div>
      </div>
    </div>);

  if (t === 'services') return (
    <div style={{ border: `2px solid #222`, borderRadius: 14, padding: '10px 16px' }}>
      <div style={{ display: 'flex', gap: 16, alignItems: 'center' }}>
        <div style={{ fontSize: 38 * kn, fontWeight: 800, color: P, lineHeight: 1.1, flex: '0 1 42%', textAlign: 'center' }}>{h.name}</div>
        <div style={{ flex: 1, minWidth: 0, textAlign: 'center' }}>
          {lines.map((l, i) => <div key={i} style={{ fontSize: 14 * k, fontWeight: 700 }}>{l}</div>)}
          {(h.services || '').split('\n').filter(Boolean).map((l, i) => <div key={i} style={{ fontSize: 14.5 * k, fontWeight: 700, color: S }}>{l}</div>)}
        </div>
        {logo}<Img src={h.left} art={h.artL} c={P} w={120} />
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 8, background: `${d.colors.accent}55`, borderRadius: 8, padding: '3px 14px', fontWeight: 700, fontSize: 13.5 }}>
        <span>{h.address}{h.phones && <span style={{ direction: 'ltr', marginRight: 12 }}>{h.phones}</span>}</span><span>{h.manager}</span>
      </div>
    </div>);

  return (
    <div style={{ borderTop: `6px solid ${P}`, borderRadius: '10px 10px 0 0', padding: '8px 4px 0' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
        <Img src={h.right} art={h.artR} c={S} w={130} />
        <div style={{ flex: 1, textAlign: 'center' }}>
          <div style={{ fontSize: 36 * kn, fontWeight: 800, color: P, lineHeight: 1.15 }}>{h.name}</div>
          {lines.length > 0 && <div style={{ background: `linear-gradient(90deg, transparent, ${S}, transparent)`, color: '#fff', fontWeight: 700, fontSize: 14.5 * k, padding: '2px 10px' }}>{lines.map((l, i) => <div key={i}>{l}</div>)}</div>}
          <div style={{ display: 'inline-block', marginTop: 4, border: `1.5px solid ${P}`, borderRadius: 20, padding: '0 16px', fontWeight: 700, fontSize: 13 }}>
            <span style={{ direction: 'ltr', display: 'inline-block' }}>{h.phones}</span> {h.address && `— ${h.address}`}</div>
        </div>
        {logo}<Img src={h.left} art={h.artL} c={S} w={130} />
      </div>
    </div>);
}

/* ---------- رؤوس الأعمدة حسب النموذج ---------- */
export function headStyle(d, c, i) {
  const { primary: P, secondary: S } = d.colors;
  const own = d.colColors?.[c.key];
  const base = { padding: '6px 4px', fontWeight: 800, fontSize: 14, textAlign: 'center' };
  const red = c.key === 'amount' || c.key === 'qty';
  switch (headsOf(d)) {
    case 'alt': return { ...base, background: own || (i % 2 ? P : S), color: '#fff', borderRadius: '6px 6px 0 0' };
    case 'altgeo': return { ...base, background: own || (i % 2 ? S : P), color: i % 2 && !own ? '#fff' : '#111', borderRadius: '8px 8px 0 0' };
    case 'pill': return { ...base, background: own || P, color: '#fff', borderRadius: 10, margin: '0 2px 4px', border: '1.5px solid #0002' };
    case 'outline': return { ...base, border: `1.5px solid ${own || (red ? S : '#222')}`, color: own || (red ? S : '#222'), borderRadius: 6, margin: '0 2px 4px' };
    case 'line': return { ...base, borderBottom: `2px solid ${own || P}`, color: own || '#222' };
    case 'dark': return { ...base, background: own || S, color: '#fff', borderRadius: 4 };
    case 'soft': return { ...base, background: `${own || P}1f`, color: own || P, border: `1px solid ${own || P}55`, borderRadius: 6 };
    case 'gradient': return { ...base, background: own || `linear-gradient(180deg, ${P}, ${S})`, color: '#fff', borderRadius: '8px 8px 0 0' };
    default: return { ...base, background: own || P, color: '#fff' };
  }
}

/* ---------- الورقة الكاملة ---------- */
/** ختم «للعرض فقط» على عروض الأسعار */
export function QuoteStamp({ doc, style }) {
  if (!doc.quote) return null;
  return (
    <div style={{ position: 'absolute', zIndex: 5, transform: 'rotate(-14deg)', border: '4px double #C62828', color: '#C62828', borderRadius: 12,
      padding: '6px 22px', textAlign: 'center', fontWeight: 800, background: '#ffffffcc', pointerEvents: 'none', ...style }}>
      <div style={{ fontSize: 26, lineHeight: 1.2 }}>للعرض فقط</div>
      {doc.valid && <div style={{ fontSize: 13 }}>صالح لغاية {doc.valid}</div>}
    </div>
  );
}

/** خانة المجموع: في الصفحات الوسطى مجموع الصفحة، وفي الأخيرة المجموع الكلي كتابةً */
export function TotalBox({ d, doc, amountW = 18, style }) {
  const last = doc.last !== false;
  const amount = last ? doc.total : doc.pageTotal;
  return (
    <div style={{ display: 'flex', border: d.total.border === false ? 'none' : '1.5px solid #333', borderRadius: 8, overflow: 'hidden', alignItems: 'stretch', ...style }}>
      <div style={{ width: `${amountW}%`, borderLeft: d.total.border === false ? 'none' : '1.5px solid #333', padding: '6px 8px', fontWeight: 800, fontSize: 16, textAlign: 'center' }}>{money(amount)}</div>
      <div style={{ flex: 1, padding: '6px 12px', display: 'flex', alignItems: 'center', gap: 10, background: layoutOf(d) === 'pills' ? '#f6f4c8' : undefined }}>
        <b style={{ color: d.colors.secondary }}>{last ? d.total.label : `مجموع الصفحة ${doc.page}`}</b>
        {last ? d.total.words && <span style={{ fontWeight: 600 }}>{[d.total.wordsPrefix, toWords(doc.total), d.total.wordsSuffix].filter(Boolean).join(' ')}</span>
          : <span style={{ fontWeight: 600, color: '#555' }}>يتبع في الصفحة {doc.page + 1}</span>}
      </div>
    </div>
  );
}

export const SECTIONS = { meta: 'بيانات الفاتورة', table: 'الجدول', total: 'المجموع', footer: 'أسفل الفاتورة' };
const ORDER = ['meta', 'table', 'total', 'footer'];

/** الختم الإلكتروني: يُسحب ويُحرّك إلى أي مكان في الفاتورة، ويُغيّر حجمه من الزاوية */
function Stamp({ d, onStamp, scale = 1 }) {
  if (!d.footer?.stamp || d.stampPos?.on === false) return null;
  const p = { x: 70, y: 930, w: 130, r: -8, ...d.stampPos };
  const drag = (e, mode) => {
    if (!onStamp) return;
    e.stopPropagation(); e.preventDefault();
    const x0 = e.clientX, y0 = e.clientY, o = { ...p };
    const mv = (ev) => {
      const dx = (ev.clientX - x0) / scale, dy = (ev.clientY - y0) / scale;
      onStamp(mode === 'move' ? { ...o, x: Math.round(o.x + dx), y: Math.round(o.y + dy) } : { ...o, w: Math.max(50, Math.round(o.w + dx)) }, true);
    };
    const up = () => { removeEventListener('pointermove', mv); removeEventListener('pointerup', up); onStamp(null, false); };
    addEventListener('pointermove', mv); addEventListener('pointerup', up);
  };
  return (
    <div onPointerDown={(e) => drag(e, 'move')} title={onStamp ? 'اسحب الختم إلى أي مكان' : undefined}
      style={{ position: 'absolute', left: p.x, top: p.y, width: p.w, zIndex: 20, cursor: onStamp ? 'move' : undefined, transform: `rotate(${p.r}deg)`,
        outline: onStamp ? '1.5px dashed #D97757' : undefined, outlineOffset: 3 }}>
      <img src={stampOf(d.footer.stamp).src} alt="" draggable={false} style={{ width: '100%', display: 'block', opacity: stampOf(d.footer.stamp).op }} />
      {onStamp && <span onPointerDown={(e) => drag(e, 'size')} style={{ position: 'absolute', right: -7, bottom: -7, width: 14, height: 14, background: '#fff', border: '2px solid #D97757', borderRadius: 3, cursor: 'nwse-resize' }} />}
    </div>
  );
}

export function InvoiceSheet({ d, s = {}, doc, sel, onSel, onMove, onMoveSec, onStamp, scale, print }) {
  const cols = d.columns.filter((c) => c.on);
  const mk = markOf(d.mark.kind === 'logo' ? s.markSrc || s.logo : null, d.mark.opacity);
  const mark = mk.src;
  // نصمم دائماً بمقاس A4 ونصغّر للـ A5 حتى تبقى النسب كما هي
  const zoom = d.paper === 'A5' ? 148 / 210 : 1;
  const pg = doc.pages > 1;
  const base = d.order || ORDER;
  const order = [...base.filter((k) => ORDER.includes(k)), ...ORDER.filter((k) => !base.includes(k))];
  const gapOf = (k) => d.gaps?.[k] ?? (k === 'total' ? 6 : 10);
  const frame = d.page?.border;
  const pad = { t: d.page?.padT ?? 34, x: d.page?.padX ?? 34, b: d.page?.padB ?? 34 };
  // أسفل الفاتورة يمكن تثبيته في نهاية الورقة بمسافة محددة من حافتها
  const pin = !!d.footer?.pin;

  const sections = {
    meta: (
      <>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontWeight: 700 }}>
          <span>التاريخ: <span style={{ fontWeight: 600 }}>{doc.date}</span></span>
          {d.meta.title && doc.title && <span style={{ border: `1.5px solid ${d.colors.primary}`, color: d.colors.primary, borderRadius: 20, padding: '0 16px', fontSize: 14 }}>{doc.title}</span>}
          <span style={{ color: d.colors.number, fontSize: 18, direction: 'ltr' }}>{d.meta.prefix} {doc.no}</span>
        </div>
        <div style={{ display: 'flex', gap: 18, marginTop: 6, fontWeight: 700 }}>
          <span style={{ flex: 1, borderBottom: '1px dotted #999' }}>{d.meta.customer}: <span style={{ fontWeight: 600 }}>{doc.customer}</span> <span style={{ fontWeight: 600, color: '#555' }}>{d.meta.respected}</span></span>
          {/* عنوان الزبون وهاتفه يظهران إن وُجدا */}
          {((d.meta.address && doc.address) || (d.meta.phone !== false && doc.phone)) && (
            <span style={{ maxWidth: '46%', borderBottom: '1px dotted #999' }}>
              {d.meta.address && doc.address && <>العنوان: <span style={{ fontWeight: 600 }}>{doc.address}</span></>}
              {d.meta.address && doc.address && d.meta.phone !== false && doc.phone && <span style={{ margin: '0 8px', color: '#999' }}>|</span>}
              {d.meta.phone !== false && doc.phone && <>هاتف: <span style={{ fontWeight: 600, direction: 'ltr', display: 'inline-block' }}>{doc.phone}</span></>}
            </span>
          )}
        </div>
        {(d.meta.machine && doc.machine || pg || doc.valid) && (
          <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 5, fontWeight: 700 }}>
            <span>{d.meta.machine && doc.machine && <>الآلية: <span style={{ fontWeight: 600 }}>{doc.machine}</span></>}</span>
            <span style={{ display: 'flex', gap: 16 }}>
              {doc.valid && <span style={{ color: '#C62828' }}>ينتهي العرض بتاريخ {doc.valid}</span>}
              {pg && <span>الصفحة {doc.page} من {doc.pages} — الفاتورة {doc.baseNo}</span>}
            </span>
          </div>
        )}
      </>
    ),
    table: (
      <InvTable d={d} rows={doc.rows} from={doc.from || 0} cap={d.table.rows || 0}
        head={{ style: headsOf(d), render: (c, i) => <Sel k={`col:${c.key}`} group="col" style={headStyle(d, c, i)}>{c.label}</Sel> }} />
    ),
    total: (
      <>
        <TotalBox d={d} doc={doc} amountW={cols.find((c) => c.key === 'amount')?.w || 18} />
        {doc.last !== false && (doc.discount > 0 || doc.paid > 0) && (
          <div style={{ display: 'flex', gap: 22, marginTop: 6, fontWeight: 700, fontSize: 13.5 }}>
            {doc.discount > 0 && <span>الخصم: {money(doc.discount)}</span>}
            {doc.paid > 0 && <span>المدفوع: {money(doc.paid)}</span>}
            {doc.paid > 0 && <span>المتبقي: {money(doc.total - doc.paid)}</span>}
          </div>
        )}
        <DocNotes d={d} doc={doc} style={{ marginTop: 6 }} />
      </>
    ),
    footer: (
      <div style={{ borderTop: d.footer.line ? `1.5px solid ${d.colors.primary}` : undefined, border: d.footer.frame ? '1.5px solid #333' : undefined,
        borderRadius: d.footer.frame ? 8 : undefined, padding: d.footer.frame ? '8px 12px' : d.footer.line ? '8px 0 0' : 0 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', fontWeight: 700 }}>
          <span>{d.footer.note}</span>
          <div style={{ textAlign: 'center', minWidth: 160, color: d.colors.secondary }}>{d.footer.sign}</div>
        </div>
        {d.footer.taxIds && (s.tax_id_front || s.tax_id_back) && (
          <div style={{ display: 'flex', gap: 10, marginTop: 6 }}>
            {[s.tax_id_front, s.tax_id_back].filter(Boolean).map((x, i) => <img key={i} src={x} alt="" style={{ width: 150, border: '1px solid #ccc', borderRadius: 4 }} />)}
          </div>
        )}
      </div>
    ),
  };

  return (
    <SelCtx.Provider value={onSel ? { sel, onSel, move: onMove, moveSec: onMoveSec } : null}>
      <div dir="rtl" onClick={() => onSel?.('page')} className="inv-page"
        style={{ width: print ? '210mm' : 794, height: print ? '296mm' : undefined, minHeight: print ? undefined : 1123, background: '#fff', color: d.colors.ink, fontFamily: `"${d.font}", sans-serif`,
          padding: `${pad.t}px ${pad.x}px ${pad.b}px`, boxSizing: 'border-box', position: 'relative', fontSize: 14, zoom, overflow: 'hidden' }}>
        {frame && <div style={{ position: 'absolute', inset: 16, border: `2px solid ${d.colors.primary}`, borderRadius: 10, pointerEvents: 'none' }} />}
        {(mark || (d.mark.kind === 'text' && d.mark.text)) && (
          <Sel k="mark" style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', pointerEvents: onSel ? 'auto' : 'none', opacity: mark ? mk.op : undefined, zIndex: 0 }}>
            {mark ? <img src={mark} alt="" style={{ width: '62%' }} />
              : <span style={{ fontSize: 110, fontWeight: 800, transform: 'rotate(-30deg)', color: `color-mix(in srgb, ${d.colors.primary} ${Math.round((d.mark.opacity ?? 0.07) * 100)}%, #fff)` }}>{d.mark.text}</span>}
          </Sel>
        )}
        <QuoteStamp doc={doc} style={{ bottom: 70, left: 60 }} />
        <Stamp d={d} onStamp={onStamp} scale={scale} />
        <div style={{ position: 'relative', zIndex: 1 }}>
          <Sel k="header"><Header d={d} s={s} /></Sel>
          {order.filter((k) => !(pin && k === 'footer')).map((k) => <Sel key={k} k={k} group="sec" style={{ marginTop: gapOf(k) }}>{sections[k]}</Sel>)}
        </div>
        {pin && <Sel k="footer" style={{ position: 'absolute', zIndex: 1, left: pad.x, right: pad.x, bottom: d.footer.bottom ?? 34 }}>{sections.footer}</Sel>}
      </div>
    </SelCtx.Provider>
  );
}

/** الفاتورة كاملة للطباعة: صفحة أو عدة صفحات متسلسلة الأرقام */
export function InvoicePages({ d, s, doc }) {
  const free = layoutOf(d) === 'free';
  const cap = free ? freeCap(d) : d.table.rows || 18;
  return paginate(doc, cap).map((p, i, all) => (
    <div key={i} style={{ breakAfter: i < all.length - 1 ? 'page' : 'auto' }}>
      {free ? <FreeSheet d={d} s={s} doc={p} print /> : <InvoiceSheet d={d} s={s} doc={p} print />}
    </div>
  ));
}

/** بيانات تجريبية للمعاينة في شاشة التصميم */
export const SAMPLE = {
  title: 'فاتورة بيع', no: '168', date: '2026/12/01', customer: 'مديرية بلدية الكوت', address: 'الكوت', phone: '07801234567', machine: 'حفارة - كوماتسو PC200 - رقم الآلية 125 - رقم الشاصي KMT200-88412',
  rows: [
    { details: 'خلفية اكسل ايطالي', origin: 'ايطالي', unit: 'قطعة', qty: 1, price: 135000, amount: 135000 },
    { details: 'جنط اكسل ايطالي', origin: 'ايطالي', unit: 'قطعة', qty: 1, price: 90000, amount: 90000 },
    { details: 'دهن اكسل تركي', origin: 'تركي', unit: 'لتر', qty: 4, price: 5000, amount: 20000 },
    { details: 'براغي كاردن', origin: '', unit: 'قطعة', qty: 4, price: 3000, amount: 12000 },
    { details: 'أجور عمل فتح وتبديل جراء الأكسل', qty: 0, price: 0, amount: 15000 },
  ],
  total: 272000, discount: 0, paid: 0,
};

/** يحوّل فاتورة أو أمر صيانة إلى بيانات النموذج */
export function toDoc({ title, no, date, iso, customer, address, phone, machine, items = [], labor = [], discount = 0, paid = 0, quote, valid, notes, ret }) {
  const rows = [
    ...items.map((x) => ({ details: x.name, origin: x.origin, unit: x.unit, qty: x.qty, price: x.price, amount: x.qty * x.price, warranty: wText(x.warranty), w: x.warranty })),
    ...labor.filter((l) => +l.amount).map((l) => ({ details: l.work || 'أجور عمل', amount: +l.amount, warranty: wText(l.warranty), w: l.warranty })),
  ];
  const sum = rows.reduce((a, r) => a + r.amount, 0);
  // بيان الضمان: لكل بند مضمون مدته وتاريخ انتهائه محسوباً من تاريخ المستند
  const warranty = quote || ret ? [] : rows.filter((r) => r.warranty).map((r) => ({ name: r.details, text: r.warranty, until: wDmy(wUntil(r.w, iso)) }));
  return { title, no, date, customer, address, phone, machine, rows, discount: +discount || 0, paid: +paid || 0, total: sum - (+discount || 0), quote, valid, notes: notes?.trim() || '', warranty, ret };
}

/** سطر الضمان والملاحظات أسفل الجدول */
export function DocNotes({ d, doc, style }) {
  if (doc.last === false) return null;
  const colW = d.columns.some((c) => c.key === 'warranty' && c.on);
  const w = doc.warranty || [];
  if (!w.length && !doc.notes && typeof doc.ret !== 'string') return null;
  return (
    <div style={{ fontSize: 13, lineHeight: 1.6, ...style }}>
      {w.length > 0 && (
        <div style={{ display: 'flex', gap: 6, alignItems: 'baseline' }}>
          <b style={{ color: d.colors.secondary, whiteSpace: 'nowrap' }}>الضمان:</b>
          <span style={{ fontWeight: 600 }}>{colW
            ? `تُحتسب مدة الضمان المبيّنة لكل فقرة من تاريخ ${doc.date}`
            : w.map((x) => `${x.name} (${x.text}${x.until ? ` لغاية ${x.until}` : ''})`).join('، ')}</span>
        </div>
      )}
      {typeof doc.ret === 'string' && (
        <div style={{ display: 'flex', gap: 6, alignItems: 'baseline' }}>
          <b style={{ color: d.colors.secondary, whiteSpace: 'nowrap' }}>بيان الراجع:</b>
          <span style={{ fontWeight: 600 }}>{doc.ret}</span>
        </div>
      )}
      {doc.notes && (
        <div style={{ display: 'flex', gap: 6, alignItems: 'baseline' }}>
          <b style={{ color: d.colors.secondary, whiteSpace: 'nowrap' }}>ملاحظات:</b>
          <span style={{ fontWeight: 600, whiteSpace: 'pre-wrap' }}>{doc.notes}</span>
        </div>
      )}
    </div>
  );
}
