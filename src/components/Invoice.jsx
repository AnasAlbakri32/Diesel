import { createContext, useContext } from 'react';
import { money, qty as fq } from '../lib/fmt.js';
import { toWords } from '../lib/words.js';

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
export const COLS = { idx: 'ت', amount: 'المبلغ', details: 'التفاصيل', origin: 'المنشأ', unit: 'وحدة القياس', qty: 'العدد', price: 'السعر' };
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

export function newDesign(tpl = 'band') {
  const p = PRESETS[tpl];
  return {
    id: Date.now().toString(36), name: p.name, template: tpl, font: p.font, paper: 'A4',
    colors: { ...p.colors }, colColors: { ...(p.colColors || {}) },
    columns: p.columns.map((c) => ({ ...c })),
    header: { name: '', line1: 'لتصليح وتأهيل كافة أنواع الآليات', line2: 'والمعدات الديزل وبيع المواد الاحتياطية',
      services: tpl === 'services' ? 'تعمير المكائن والكيرات - حدادة - وايرمان\nتورنة - لحيم - صيانة منظومات البريك للآليات' : '', address: '', phones: '', manager: '', logo: true, imgLeft: '', imgRight: '', ...p.header },
    meta: { prefix: 'No.', customer: 'حضرة السيد', respected: 'المحترم', address: true, machine: true, title: true },
    table: { rows: 16, lined: true, numbered: tpl === 'frame' },
    total: { label: 'المجموع', words: true, wordsPrefix: '', wordsSuffix: 'لا غير' },
    footer: { note: 'الغلط والسهو مرجوع للطرفين', sign: 'التوقيع', stamp: '', taxIds: true },
    mark: { kind: 'logo', text: '', opacity: 0.07 },
  };
}

/* ---------- التحديد في وضع التصميم ---------- */
const SelCtx = createContext(null);
function Sel({ k, children, style, block = true }) {
  const ctx = useContext(SelCtx);
  if (!ctx) return block ? <div style={style}>{children}</div> : <span style={style}>{children}</span>;
  const on = ctx.sel === k;
  const T = block ? 'div' : 'span';
  return (
    <T data-sel={k} onClick={(e) => { e.stopPropagation(); ctx.onSel(k); }}
      style={{ ...style, cursor: 'pointer', outline: on ? '2px solid #D97757' : undefined, outlineOffset: 2, borderRadius: style?.borderRadius ?? 2 }}
      className="inv-sel">{children}</T>
  );
}

/* ---------- الترويسات ---------- */
function useH(d, s) {
  const h = d.header;
  return {
    name: h.name || s.company || 'اسم الشركة', line1: h.line1, line2: h.line2, services: h.services,
    address: h.address || s.address, phones: h.phones || s.phone, manager: h.manager || (s.manager && `بإدارة: ${s.manager}`),
    logo: h.logo && s.logo, left: h.imgLeft, right: h.imgRight, artL: h.artLeft, artR: h.artRight,
  };
}
const Img = ({ src, art, c, w = 150 }) => (src ? <img src={src} alt="" style={{ width: w, maxHeight: w * 0.65, objectFit: 'contain' }} /> : <Art kind={art} c={c} w={w} />);

function Header({ d, s }) {
  const h = useH(d, s), { primary: P, secondary: S, accent: A } = d.colors, t = d.template;
  const lines = [h.line1, h.line2].filter(Boolean);
  const logo = h.logo && <img src={h.logo} alt="" style={{ width: 70, height: 70, objectFit: 'contain' }} />;

  if (t === 'band') return (
    <div style={{ borderRadius: 6, overflow: 'hidden', border: `2px solid ${P}` }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 14, padding: '10px 16px', background: `linear-gradient(90deg, ${A}22, ${P}18)` }}>
        <div style={{ flex: 1 }}>
          <div style={{ fontSize: 36, fontWeight: 800, color: P, lineHeight: 1.1 }}>{h.name}</div>
          {lines.map((l, i) => <div key={i} style={{ fontSize: 15, fontWeight: 700, color: i ? '#222' : S }}>{l}</div>)}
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
          <div style={{ background: P, padding: '8px 22px', clipPath: 'polygon(0 0, 100% 0, 100% 100%, 9% 100%)', fontSize: 38, fontWeight: 800, color: d.colors.ink }}>{h.name}</div>
          {lines.map((l, i) => <div key={i} style={{ fontSize: 15, fontWeight: 700, marginTop: 4, color: i ? S : d.colors.ink }}>{l}</div>)}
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
        <div style={{ fontSize: 36, fontWeight: 800, color: P, lineHeight: 1.15 }}>{h.name}</div>
        {lines.map((l, i) => <div key={i} style={{ fontSize: 15, fontWeight: 700, color: S }}>{l}</div>)}
        <div style={{ fontSize: 13, fontWeight: 700, marginTop: 2 }}>{[h.address, h.phones && `موبايل: ${h.phones}`].filter(Boolean).join(' / ')}</div>
      </div>
      {logo}<Img src={h.left} art={h.artL} c="#3a3a3a" w={120} />
    </div>);

  if (t === 'pills') return (
    <div style={{ border: `2px solid ${S}`, borderRadius: 12, padding: '10px 16px', display: 'flex', alignItems: 'center', gap: 14 }}>
      <div style={{ flex: 1, textAlign: 'center' }}>
        <div style={{ display: 'inline-block', background: P, border: `2px solid ${S}`, borderRadius: 10, padding: '2px 26px', fontSize: 32, fontWeight: 800, color: S }}>{h.name}</div>
        {lines.map((l, i) => <div key={i} style={{ fontSize: 15, fontWeight: 700, marginTop: 2 }}>{l}</div>)}
        {h.services && <div style={{ fontSize: 14, fontWeight: 700, color: d.colors.accent }}>{h.services}</div>}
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
        <div style={{ fontSize: 40, fontWeight: 800, color: P, lineHeight: 1.1, minWidth: 170, textAlign: 'center' }}>{h.name}</div>
        <div style={{ flex: 1, textAlign: 'center' }}>
          {lines.map((l, i) => <div key={i} style={{ fontSize: 14, fontWeight: 700 }}>{l}</div>)}
          {(h.services || '').split('\n').filter(Boolean).map((l, i) => <div key={i} style={{ fontSize: 14.5, fontWeight: 700, color: S }}>{l}</div>)}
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
          <div style={{ fontSize: 36, fontWeight: 800, color: P, lineHeight: 1.15 }}>{h.name}</div>
          {lines.length > 0 && <div style={{ background: `linear-gradient(90deg, transparent, ${S}, transparent)`, color: '#fff', fontWeight: 700, fontSize: 14.5, padding: '2px 10px' }}>{lines.map((l, i) => <div key={i}>{l}</div>)}</div>}
          <div style={{ display: 'inline-block', marginTop: 4, border: `1.5px solid ${P}`, borderRadius: 20, padding: '0 16px', fontWeight: 700, fontSize: 13 }}>
            <span style={{ direction: 'ltr', display: 'inline-block' }}>{h.phones}</span> {h.address && `— ${h.address}`}</div>
        </div>
        {logo}<Img src={h.left} art={h.artL} c={S} w={130} />
      </div>
    </div>);
}

/* ---------- رؤوس الأعمدة حسب النموذج ---------- */
function headStyle(d, c, i) {
  const { primary: P, secondary: S } = d.colors, t = d.template;
  const own = d.colColors?.[c.key];
  const base = { padding: '6px 4px', fontWeight: 800, fontSize: 14, textAlign: 'center' };
  if (t === 'band') return { ...base, background: own || (i % 2 ? P : S), color: '#fff', borderRadius: '6px 6px 0 0' };
  if (t === 'geo') return { ...base, background: own || (i % 2 ? S : P), color: i % 2 && !own ? '#fff' : '#111', borderRadius: '8px 8px 0 0' };
  if (t === 'pills') return { ...base, background: own || P, color: '#fff', borderRadius: 10, margin: '0 2px 4px', border: '1.5px solid #0002' };
  if (t === 'services') return { ...base, background: own || P, color: '#fff' };
  if (t === 'frame') return { ...base, border: `1.5px solid ${own || (c.key === 'amount' || c.key === 'qty' ? S : '#222')}`, color: own || (c.key === 'amount' || c.key === 'qty' ? S : '#222'), borderRadius: 6, margin: '0 2px 4px' };
  return { ...base, borderBottom: `2px solid ${own || P}`, color: own || '#222' };
}

/* ---------- الورقة الكاملة ---------- */
export function InvoiceSheet({ d, s = {}, doc, sel, onSel, print }) {
  const cols = d.columns.filter((c) => c.on);
  const lineColor = '#c9c4bb';
  const border = d.template === 'pills' || d.template === 'frame' ? '1.5px solid #333' : `1.5px solid ${d.template === 'services' ? '#333' : lineColor}`;
  const rows = [...doc.rows];
  while (rows.length < (d.table.rows || 0)) rows.push(null);
  const fmt = (c, r, i) => {
    if (!r) return c.key === 'idx' && d.table.numbered ? i + 1 : '';
    if (c.key === 'idx') return i + 1;
    if (c.key === 'amount') return money(r.amount);
    if (c.key === 'price') return r.price ? money(r.price) : '';
    if (c.key === 'qty') return r.qty ? `${fq(r.qty)}${r.unit && !cols.some((x) => x.key === 'unit') && r.unit !== 'قطعة' ? ' ' + r.unit : ''}` : '';
    return r[c.key] ?? '';
  };
  const mark = d.mark.kind === 'logo' ? s.logo : null;
  // نصمم دائماً بمقاس A4 ونصغّر للـ A5 حتى تبقى النسب كما هي
  const zoom = d.paper === 'A5' ? 148 / 210 : 1;

  return (
    <SelCtx.Provider value={onSel ? { sel, onSel } : null}>
      <div dir="rtl" onClick={() => onSel?.('page')}
        style={{ width: print ? '210mm' : 794, minHeight: print ? '296mm' : 1123, background: '#fff', color: d.colors.ink, fontFamily: `"${d.font}", sans-serif`,
          padding: 34, boxSizing: 'border-box', position: 'relative', fontSize: 14, zoom, overflow: 'hidden' }}>
        {(mark || (d.mark.kind === 'text' && d.mark.text)) && (
          <Sel k="mark" style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', pointerEvents: onSel ? 'auto' : 'none', opacity: d.mark.opacity, zIndex: 0 }}>
            {mark ? <img src={mark} alt="" style={{ width: '62%' }} /> : <span style={{ fontSize: 110, fontWeight: 800, transform: 'rotate(-30deg)', color: d.colors.primary }}>{d.mark.text}</span>}
          </Sel>
        )}
        <div style={{ position: 'relative', zIndex: 1 }}>
          <Sel k="header"><Header d={d} s={s} /></Sel>

          <Sel k="meta" style={{ marginTop: 12 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontWeight: 700 }}>
              <span>التاريخ: <span style={{ fontWeight: 600 }}>{doc.date}</span></span>
              {d.meta.title && doc.title && <span style={{ border: `1.5px solid ${d.colors.primary}`, color: d.colors.primary, borderRadius: 20, padding: '0 16px', fontSize: 14 }}>{doc.title}</span>}
              <span style={{ color: d.colors.number, fontSize: 18, direction: 'ltr' }}>{d.meta.prefix} {doc.no}</span>
            </div>
            <div style={{ display: 'flex', gap: 18, marginTop: 6, fontWeight: 700 }}>
              <span style={{ flex: 1, borderBottom: '1px dotted #999' }}>{d.meta.customer}: <span style={{ fontWeight: 600 }}>{doc.customer}</span> <span style={{ fontWeight: 600, color: '#555' }}>{d.meta.respected}</span></span>
              {d.meta.address && <span style={{ width: '34%', borderBottom: '1px dotted #999' }}>العنوان: <span style={{ fontWeight: 600 }}>{doc.address}</span></span>}
            </div>
            {d.meta.machine && doc.machine && <div style={{ marginTop: 5, fontWeight: 700 }}>الآلية: <span style={{ fontWeight: 600 }}>{doc.machine}</span></div>}
          </Sel>

          <Sel k="table" style={{ marginTop: 10 }}>
            <table style={{ width: '100%', borderCollapse: 'separate', borderSpacing: d.template === 'pills' || d.template === 'frame' ? '4px 0' : 0, tableLayout: 'fixed' }}>
              <colgroup>{cols.map((c) => <col key={c.key} style={{ width: `${c.w || 15}%` }} />)}</colgroup>
              <thead><tr>{cols.map((c, i) => (
                <th key={c.key} style={{ padding: 0 }}><Sel k={`col:${c.key}`} style={headStyle(d, c, i)}>{c.label}</Sel></th>
              ))}</tr></thead>
              <tbody>{rows.map((r, i) => (
                <tr key={i}>{cols.map((c, j) => (
                  <td key={c.key} style={{
                    borderRight: border, borderLeft: border, borderBottom: d.table.lined ? `1px dotted ${lineColor}` : 'none',
                    borderTop: i === 0 ? border : undefined, ...(i === rows.length - 1 ? { borderBottom: border } : {}),
                    padding: '5px 8px', height: 30, fontSize: 14, fontWeight: 600, textAlign: c.key === 'details' ? 'right' : 'center',
                    color: c.key === 'idx' ? '#555' : undefined, whiteSpace: c.key === 'details' ? 'normal' : 'nowrap', overflow: 'hidden',
                  }}>{fmt(c, r, i)}</td>
                ))}</tr>
              ))}</tbody>
            </table>
          </Sel>

          <Sel k="total" style={{ display: 'flex', marginTop: 6, border: '1.5px solid #333', borderRadius: 8, overflow: 'hidden', alignItems: 'stretch' }}>
            <div style={{ width: `${cols.find((c) => c.key === 'amount')?.w || 18}%`, borderLeft: '1.5px solid #333', padding: '6px 8px', fontWeight: 800, fontSize: 16, textAlign: 'center' }}>{money(doc.total)}</div>
            <div style={{ flex: 1, padding: '6px 12px', display: 'flex', alignItems: 'center', gap: 10, background: d.template === 'pills' ? '#f6f4c8' : undefined }}>
              <b style={{ color: d.colors.secondary }}>{d.total.label}</b>
              {d.total.words && <span style={{ fontWeight: 600 }}>{[d.total.wordsPrefix, toWords(doc.total), d.total.wordsSuffix].filter(Boolean).join(' ')}</span>}
            </div>
          </Sel>
          {(doc.discount > 0 || doc.paid > 0) && (
            <div style={{ display: 'flex', gap: 22, marginTop: 6, fontWeight: 700, fontSize: 13.5 }}>
              {doc.discount > 0 && <span>الخصم: {money(doc.discount)}</span>}
              {doc.paid > 0 && <span>المدفوع: {money(doc.paid)}</span>}
              {doc.paid > 0 && <span>المتبقي: {money(doc.total - doc.paid)}</span>}
            </div>
          )}

          <Sel k="footer" style={{ marginTop: 10 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', fontWeight: 700 }}>
              <span>{d.footer.note}</span>
              <div style={{ textAlign: 'center', minWidth: 160 }}>
                <div style={{ color: d.colors.secondary }}>{d.footer.sign}</div>
                {d.footer.stamp && <img src={d.footer.stamp} alt="" style={{ width: 120, opacity: 0.85, marginTop: 4 }} />}
              </div>
            </div>
            {(s.tax_no || s.manager) && <div style={{ fontSize: 12.5, color: '#555', marginTop: 6 }}>{[s.manager && `المدير المفوض: ${s.manager}`, s.tax_no && `الرقم الضريبي: ${s.tax_no}`].filter(Boolean).join(' — ')}</div>}
            {d.footer.taxIds && (s.tax_id_front || s.tax_id_back) && (
              <div style={{ display: 'flex', gap: 10, marginTop: 6 }}>
                {[s.tax_id_front, s.tax_id_back].filter(Boolean).map((x, i) => <img key={i} src={x} alt="" style={{ width: 150, border: '1px solid #ccc', borderRadius: 4 }} />)}
              </div>
            )}
          </Sel>
        </div>
      </div>
    </SelCtx.Provider>
  );
}

/** بيانات تجريبية للمعاينة في شاشة التصميم */
export const SAMPLE = {
  title: 'فاتورة بيع', no: '168', date: '2026/12/01', customer: 'مديرية بلدية الكوت', address: 'الكوت', machine: 'حفارة كوماتسو PC200 — رقم 125',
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
export function toDoc({ title, no, date, customer, address, machine, items = [], labor = [], discount = 0, paid = 0 }) {
  const rows = [
    ...items.map((x) => ({ details: x.name, origin: x.origin, unit: x.unit, qty: x.qty, price: x.price, amount: x.qty * x.price })),
    ...labor.filter((l) => +l.amount).map((l) => ({ details: l.work || 'أجور عمل', amount: +l.amount })),
  ];
  const sum = rows.reduce((a, r) => a + r.amount, 0);
  return { title, no, date, customer, address, machine, rows, discount: +discount || 0, paid: +paid || 0, total: sum - (+discount || 0) };
}
