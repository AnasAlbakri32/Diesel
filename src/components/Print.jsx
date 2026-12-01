import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';
import { InvoiceSheet, toDoc } from './Invoice.jsx';
import { activeDesign } from '../lib/designs.js';
import { loadFont } from '../lib/theme.js';

/** يرسم المستند في عنصر مؤقت ويطبعه ثم يزيله من الذاكرة */
export function printDoc(node) {
  const el = document.createElement('div');
  el.id = 'print';
  document.body.appendChild(el);
  const root = createRoot(el);
  flushSync(() => root.render(node));
  const done = () => { root.unmount(); el.remove(); removeEventListener('afterprint', done); };
  addEventListener('afterprint', done);
  setTimeout(() => window.print(), 60);
}

/** طباعة فاتورة أو أمر صيانة بالنموذج المختار في «تصميم الفواتير» */
export async function printInvoice(settings, data) {
  const d = activeDesign(settings);
  await loadFont(d.font);
  const page = d.paper === 'A5' ? 'A5' : 'A4';
  printDoc(<>
    <style>{`@page { size: ${page}; margin: 0; }`}</style>
    <InvoiceSheet d={d} s={settings} doc={toDoc(data)} print />
  </>);
}

const c = { line: '#d9d4cc', soft: '#f4f1ec', muted: '#6b6560' };
const th = { background: c.soft, border: `1px solid ${c.line}`, padding: '6px 8px', fontWeight: 600, textAlign: 'right', fontSize: 12 };
const td = { border: `1px solid ${c.line}`, padding: '5px 8px', fontSize: 12 };

export function Doc({ s, title, no, date, meta = [], children, totals = [], sign = ['المستلم', 'المحاسب', 'المدير'], ids }) {
  return (
    <div dir="rtl" style={{ fontSize: 12.5, color: '#111', position: 'relative' }}>
      {s.logo && <img src={s.logo} alt="" style={{ position: 'fixed', top: '35%', left: '50%', width: 300, transform: 'translate(-50%,-50%)', opacity: 0.06 }} />}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: `2px solid #111`, paddingBottom: 10, marginBottom: 14 }}>
        <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
          {s.logo && <img src={s.logo} alt="" style={{ width: 62, height: 62, objectFit: 'contain' }} />}
          <div>
            <div style={{ fontSize: 19, fontWeight: 700 }}>{s.company || 'ورشة الديزل'}</div>
            <div style={{ color: c.muted }}>{[s.address, s.phone && `هاتف ${s.phone}`].filter(Boolean).join(' — ')}</div>
            <div style={{ color: c.muted }}>{[s.manager && `المدير المفوض: ${s.manager}`, s.tax_no && `الرقم الضريبي: ${s.tax_no}`].filter(Boolean).join(' — ')}</div>
          </div>
        </div>
        <div style={{ textAlign: 'left' }}>
          <div style={{ fontSize: 17, fontWeight: 700 }}>{title}</div>
          {no && <div>الرقم: <b>{no}</b></div>}
          {date && <div>التاريخ: {date}</div>}
        </div>
      </div>
      {meta.length > 0 && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '4px 18px', marginBottom: 12 }}>
          {meta.filter(([, v]) => v).map(([k, v]) => <div key={k}><span style={{ color: c.muted }}>{k}: </span><b>{v}</b></div>)}
        </div>
      )}
      {children}
      {totals.length > 0 && (
        <table style={{ marginTop: 10, marginRight: 'auto', borderCollapse: 'collapse', minWidth: 260 }}>
          <tbody>{totals.map(([k, v, b]) => <tr key={k}><td style={{ ...td, background: c.soft }}>{k}</td><td style={{ ...td, fontWeight: b ? 700 : 500, fontSize: b ? 14 : 12 }}>{v}</td></tr>)}</tbody>
        </table>
      )}
      {s.print_note && <p style={{ marginTop: 18, color: c.muted }}>{s.print_note}</p>}
      {ids && (s.tax_id_front || s.tax_id_back) && (
        <div style={{ display: 'flex', gap: 14, alignItems: 'flex-end', marginTop: 18 }}>
          <span style={{ color: c.muted }}>الهوية الضريبية:</span>
          {[s.tax_id_front, s.tax_id_back].filter(Boolean).map((x, i) => <img key={i} src={x} alt="" style={{ width: 160, border: `1px solid ${c.line}`, borderRadius: 4 }} />)}
        </div>
      )}
      <div style={{ display: 'flex', justifyContent: 'space-around', marginTop: 44 }}>
        {sign.map((x) => <div key={x} style={{ textAlign: 'center', minWidth: 120, borderTop: `1px solid ${c.line}`, paddingTop: 6 }}>{x}</div>)}
      </div>
    </div>
  );
}

export function Grid({ cols, rows }) {
  return (
    <table style={{ width: '100%', borderCollapse: 'collapse' }}>
      <thead><tr>{cols.map((x) => <th key={x[0]} style={th}>{x[1]}</th>)}</tr></thead>
      <tbody>{rows.map((r, i) => <tr key={i}>{cols.map((x) => <td key={x[0]} style={td}>{r[x[0]]}</td>)}</tr>)}</tbody>
    </table>
  );
}
