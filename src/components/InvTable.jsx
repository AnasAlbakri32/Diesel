import { money, qty as fq } from '../lib/fmt.js';

export const CLOSE = { wave: 'خطوط متموجة', z: 'خط Z', line: 'خط مائل', none: 'بدون قفل' };

/**
 * جدول بنود الفاتورة. بعد آخر فقرة تُقفل الأسطر الفارغة بخط القلم مع عدد الفقرات،
 * حتى لا يمكن إضافة شيء بعد الطباعة.
 */
export function InvTable({ d, rows, cap, from = 0, head, cellH = 30 }) {
  const cols = d.columns.filter((c) => c.on);
  const lineColor = '#c9c4bb';
  const hs = head.style;
  const gap = hs === 'pill' || hs === 'outline';
  const border = gap || hs === 'solid' || hs === 'dark' ? '1.5px solid #333' : `1.5px solid ${lineColor}`;
  const list = [...rows];
  // الأسطر التلقائية: بعدد الفقرات فقط، فلا أسطر فارغة ولا قفل
  if (!d.table.auto) while (list.length < cap) list.push(null);
  const empty = list.length - rows.length;
  const H = empty * cellH;
  const showClose = !d.table.auto && (d.table.close ?? 'wave') !== 'none' && rows.length > 0 && empty > 0;

  const fmt = (c, r, i) => {
    if (!r) return c.key === 'idx' && d.table.numbered ? from + i + 1 : '';
    if (c.key === 'idx') return from + i + 1;
    if (c.key === 'amount') return money(r.amount);
    if (c.key === 'price') return r.price ? money(r.price) : '';
    if (c.key === 'qty') return r.qty ? `${fq(r.qty)}${r.unit && !cols.some((x) => x.key === 'unit') && r.unit !== 'قطعة' ? ' ' + r.unit : ''}` : '';
    return r[c.key] ?? '';
  };

  const close = d.table.close ?? 'wave';
  const ink = d.table.closeColor || '#1F3B8F';
  const sum = cols.reduce((a, c) => a + (c.w || 15), 0);
  let acc = 0;
  const centers = cols.map((c) => { const w = ((c.w || 15) / sum) * 1000; const x = 1000 - acc - w / 2; acc += w; return { x, w }; });

  // خط القفل يوضع داخل أول سطر فارغ بموضع مطلق، فيغطي كل الأسطر الفارغة دون الحاجة لقياس الصفحة
  const overlay = showClose && (
    <>
      <svg viewBox={`0 0 1000 ${H}`} preserveAspectRatio="none" style={{ position: 'absolute', left: 0, width: '100%', height: H, marginTop: -4, pointerEvents: 'none', overflow: 'visible', zIndex: 2 }}>
        <g fill="none" stroke={ink} strokeWidth="2.4" strokeLinecap="round">
          {close === 'wave' && centers.map(({ x, w }, i) => {
            const a = Math.min(w * 0.22, 26), h = H - 10, n = Math.max(2, Math.round(h / 60));
            let p = `M ${x} 6`;
            for (let k = 0; k < n; k++) { const y0 = 6 + (h / n) * k, y1 = y0 + h / n; p += ` C ${x + (k % 2 ? -a : a)} ${y0 + (h / n) * 0.33}, ${x + (k % 2 ? a : -a)} ${y0 + (h / n) * 0.66}, ${x} ${y1}`; }
            return <path key={i} d={p} vectorEffect="non-scaling-stroke" />;
          })}
          {close === 'z' && <path d={`M 980 8 L 20 8 L 980 ${H - 8} L 20 ${H - 8}`} vectorEffect="non-scaling-stroke" />}
          {close === 'line' && <path d={`M 985 6 L 15 ${H - 6}`} vectorEffect="non-scaling-stroke" />}
        </g>
      </svg>
      {d.table.closeText !== false && (
        <span style={{ position: 'absolute', left: 0, width: '100%', marginTop: Math.min(H / 2, 70) - 16, textAlign: 'center', pointerEvents: 'none', zIndex: 3 }}>
          <span style={{ background: '#fff', color: ink, border: `1.5px solid ${ink}`, borderRadius: 20, padding: '2px 16px', fontWeight: 700, fontSize: 13 }}>
            عدد الفقرات ({rows.length + from}) {from ? 'في الفاتورة' : 'فقط'}
          </span>
        </span>
      )}
    </>
  );

  return (
    <div style={{ position: 'relative' }}>
      <table style={{ width: '100%', borderCollapse: 'separate', borderSpacing: gap ? '4px 0' : 0, tableLayout: 'fixed' }}>
        <colgroup>{cols.map((c) => <col key={c.key} style={{ width: `${c.w || 15}%` }} />)}</colgroup>
        <thead><tr>{cols.map((c, i) => <th key={c.key} style={{ padding: 0 }}>{head.render(c, i)}</th>)}</tr></thead>
        <tbody>{list.map((r, i) => (
          <tr key={i}>{cols.map((c, j) => (
            <td key={c.key} style={{
              borderRight: border, borderLeft: border, borderBottom: d.table.lined ? `1px dotted ${lineColor}` : 'none',
              borderTop: i === 0 ? border : undefined, ...(i === list.length - 1 ? { borderBottom: border } : {}),
              padding: '4px 8px', height: cellH, boxSizing: 'border-box', fontSize: 14, fontWeight: 600, textAlign: c.key === 'details' ? 'right' : 'center',
              color: c.key === 'idx' ? '#555' : undefined, whiteSpace: c.key === 'details' ? 'normal' : 'nowrap', overflow: j === 0 && i === rows.length ? 'visible' : 'hidden', lineHeight: 1.35,
            }}>{j === 0 && i === rows.length && overlay}{fmt(c, r, i)}</td>
          ))}</tr>
        ))}</tbody>
      </table>
    </div>
  );
}

/** تقسيم بنود الفاتورة إلى صفحات بعدد أسطر الورقة */
export function paginate(doc, cap) {
  const per = Math.max(4, cap || 18);
  if (doc.rows.length <= per) return [{ ...doc, from: 0, page: 1, pages: 1, last: true }];
  const n = Math.ceil(doc.rows.length / per);
  let carried = 0;
  return Array.from({ length: n }, (_, i) => {
    const rows = doc.rows.slice(i * per, (i + 1) * per);
    const pageTotal = rows.reduce((a, r) => a + r.amount, 0);
    const pg = { ...doc, rows, from: i * per, page: i + 1, pages: n, last: i === n - 1, no: `${doc.no}-${i + 1}`, baseNo: doc.no, pageTotal, carried };
    carried += pageTotal;
    return pg;
  });
}
