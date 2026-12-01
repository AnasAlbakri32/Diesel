import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Printer, FileDown } from 'lucide-react';
import { call, pickSave } from '../lib/api.js';
import { Modal } from './ui.jsx';
import { flushSync } from 'react-dom';
import { InvoicePages, toDoc } from './Invoice.jsx';
import { activeDesign } from '../lib/designs.js';
import { loadFont } from '../lib/theme.js';
import { warm, printSettings, docMarkOf, baked, IMG } from '../lib/flat.js';

const SIZES = { A4: [8.27, 11.69], A5: [5.83, 8.27] };
const say = (t, bad) => window.__say?.(t, bad);

/**
 * يرسم المستند في عنصر مؤقت ثم يطبعه أو يحفظه ملف PDF، ويزيله من الذاكرة بعد ذلك.
 * o: { pdf, name, size: 'A4'|'A5', landscape, margin (مم) }
 */
let busy = false;
export async function printDoc(node, o = {}) {
  if (busy) return false;
  let path = null;
  if (o.pdf) {
    path = await pickSave(`${(o.name || 'مستند').replace(/[\\/:*?"<>|]/g, '-')}.pdf`, 'pdf');
    if (!path) return false;
  }
  busy = true;
  document.getElementById('print')?.remove();
  const el = document.createElement('div');
  el.id = 'print';
  document.body.appendChild(el);
  const root = createRoot(el);
  flushSync(() => root.render(node));
  // لا تبدأ الطباعة قبل اكتمال فك الصور وتحميل الخطوط، فتظهر المعاينة دفعة واحدة دون إعادة رسم
  await Promise.all([...el.querySelectorAll('img')].map((i) => i.decode().catch(() => {})));
  await document.fonts.ready;
  const cleanup = () => { root.unmount(); el.remove(); busy = false; };
  if (o.pdf) {
    const [w, h] = SIZES[o.size] || SIZES.A4;
    try {
      await new Promise((r) => requestAnimationFrame(() => setTimeout(r, 30)));
      await call('pdf_save', { path, width: o.landscape ? h : w, height: o.landscape ? w : h, margin: (o.margin ?? 12) / 25.4 });
      say(`حُفظ ملف PDF: ${path.split(/[\\/]/).pop()}`);
      return path;
    } catch (x) { say(String(x), true); return false; } finally { cleanup(); }
  }
  const done = () => { cleanup(); removeEventListener('afterprint', done); };
  addEventListener('afterprint', done);
  requestAnimationFrame(() => setTimeout(() => window.print(), 0));
  setTimeout(() => { busy = false; }, 1500);
  return true;
}

/** نافذة الملاحظات قبل الطباعة أو حفظ PDF: تُكتب على الفاتورة وتُحفظ معها. ترجع null عند الإلغاء */
export function askNotes(initial = '', pdf = false) {
  return new Promise((resolve) => {
    const el = document.createElement('div');
    document.body.appendChild(el);
    const root = createRoot(el);
    const end = (v) => { root.unmount(); el.remove(); resolve(v); };
    root.render(<NotesDialog initial={initial} pdf={pdf} onDone={end} />);
  });
}

function NotesDialog({ initial, pdf, onDone }) {
  const [v, setV] = useState(initial || '');
  const go = (asPdf) => onDone({ notes: v, pdf: asPdf });
  return (
    <Modal title="ملاحظات الفاتورة" onClose={() => onDone(null)} onPrint={() => go(false)}
      footer={<>
        <button className={`btn ${pdf ? '' : 'btn-main'}`} onClick={() => go(false)}><Printer size={16} />طباعة</button>
        <button className={`btn ${pdf ? 'btn-main' : ''}`} onClick={() => go(true)}><FileDown size={16} />حفظ PDF</button>
        <button className="btn btn-x" onClick={() => onDone(null)}>إلغاء</button>
      </>}>
      <p className="text-[12.5px] text-muted mb-2">تُطبع الملاحظات أسفل جدول الفاتورة وتُحفظ معها. اتركها فارغة إذا لم تكن هناك ملاحظات.</p>
      <textarea autoFocus rows={4} className="ctl" value={v} onChange={(e) => setV(e.target.value)} placeholder="مثال: التسليم خلال ثلاثة أيام، الدفع عند الاستلام…"
        onKeyDown={(e) => { if (e.key === 'Enter' && e.ctrlKey) { e.preventDefault(); go(pdf); } }} />
      <p className="text-[11.5px] text-muted mt-1.5">Ctrl + Enter للمتابعة مباشرة</p>
    </Modal>
  );
}

/** طباعة فاتورة أو أمر صيانة (أو حفظها PDF) بالنموذج المختار في «تصميم الفواتير»؛ تظهر نافذة الملاحظات أولاً */
export async function printInvoice(settings, data, { onNotes, ask = true, pdf = false } = {}) {
  if (ask) {
    const r = await askNotes(data.notes, pdf);
    if (r === null) return false;
    if ((r.notes || '') !== (data.notes || '')) await onNotes?.(r.notes);
    data = { ...data, notes: r.notes };
    pdf = r.pdf;
  }
  const d = activeDesign(settings);
  await Promise.all([loadFont(d.font), ...(d.els || []).filter((e) => e.st?.font).map((e) => loadFont(e.st.font)), warm(settings, d)]);
  const page = d.paper === 'A5' ? 'A5' : 'A4';
  return printDoc(<>
    <style>{`@page { size: ${page}; margin: 0; }`}</style>
    <InvoicePages d={d} s={printSettings(settings)} doc={toDoc(data)} />
  </>, { pdf, name: [data.title, data.no].filter(Boolean).join(' '), size: page, margin: 0 });
}

const c = { line: '#d9d4cc', soft: '#f4f1ec', muted: '#6b6560' };
const th = { background: c.soft, border: `1px solid ${c.line}`, padding: '6px 8px', fontWeight: 600, textAlign: 'right', fontSize: 12 };
const td = { border: `1px solid ${c.line}`, padding: '5px 8px', fontSize: 12 };

export function Doc({ s, title, no, date, meta = [], children, totals = [], sign = ['المستلم', 'المحاسب', 'المدير'], ids }) {
  return (
    <div dir="rtl" style={{ fontSize: 12.5, color: '#111', position: 'relative' }}>
      {s.logo && <img src={docMarkOf(s.markSrc || s.logo).src} alt="" style={{ position: 'fixed', top: '35%', left: '50%', width: 300, transform: 'translate(-50%,-50%)', opacity: docMarkOf(s.markSrc || s.logo).op }} />}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: `2px solid #111`, paddingBottom: 10, marginBottom: 14 }}>
        <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
          {s.logo && <img src={baked(s.logo, IMG.logo)} alt="" style={{ width: 62, height: 62, objectFit: 'contain' }} />}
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
          {[s.tax_id_front, s.tax_id_back].filter(Boolean).map((x, i) => <img key={i} src={baked(x, IMG.ids)} alt="" style={{ width: 160, border: `1px solid ${c.line}`, borderRadius: 4 }} />)}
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
