import { Header, layoutOf, headStyle } from './Invoice.jsx';
import { FreeHeader, PAGE } from './FreeSheet.jsx';
import { money, qty as fq, dmy } from '../lib/fmt.js';
import { toWords } from '../lib/words.js';
import { wText } from '../lib/warranty.js';
import { stampOf } from '../lib/flat.js';

export const ORD = ['أولاً', 'ثانياً', 'ثالثاً'];

/** نصوص الخطاب الافتراضية؛ الحقول بين قوسين تُملأ عند العرض */
export const LETTER = {
  subject: 'كشف بالأدوات الاحتياطية وأجور العمل',
  intro: 'تحية طيبة…\nنرفق لكم طيّاً كشفاً بالأدوات الاحتياطية المجهزة وأجور العمل المنجزة لآلياتكم للفترة من {from} ولغاية {to}، والبالغ مجموعها الكلي ({total}) دينار عراقي فقط ({words})، راجين التفضل بالاطلاع والإيعاز بصرف المستحقات.',
  outro: 'مع فائق الشكر والتقدير',
  sign_title: 'المدير المفوض',
};

export const sums = (data) => {
  const parts = (data?.parts || []).reduce((a, x) => a + x.qty * x.price, 0) - (+data?.discount?.parts || 0);
  const labor = (data?.labor || []).reduce((a, x) => a + +x.price, 0) - (+data?.discount?.labor || 0);
  return { parts, labor, total: parts + labor };
};

/**
 * الكشف بهيئة خطاب رسمي يحمل ترويسة النموذج المعتمد وألوانه وخطه:
 * العدد والتاريخ، الجهة، الموضوع، المقدمة، ثم «أولاً: الأدوات الاحتياطية» و«ثانياً: أجور العمل»، والمجموع كتابةً، والتوقيع والختم ونسخ الإشعار.
 * يتدفق على أكثر من صفحة، وتتكرر رؤوس الجداول والهوامش في كل صفحة.
 */
export function StatementSheet({ d, s = {}, st, print }) {
  const data = st.data || { parts: [], labor: [] };
  const o = st.opts || {};
  const t = sums(data);
  const P = d.colors.primary, S = d.colors.secondary;
  // تنسيق الكشف: الخط ونوعه وأحجامه وتباعد الأسطر
  const font = o.font || d.font, fs = o.size ?? 14, ts = o.tsize ?? 12.5, hs = o.hsize ?? 16, lh = o.lh ?? 2, fw = o.bold === false ? 500 : 600;
  const free = layoutOf(d) === 'free';
  const v = { from: dmy(st.date_from), to: dmy(st.date_to), total: money(t.total), words: toWords(t.total), customer: st.customer || '' };
  const fill = (x) => (x || '').replace(/\{(\w+)\}/g, (_, k) => v[k] ?? '');
  const machines = new Set([...data.parts, ...data.labor].map((x) => x.machine).filter(Boolean));
  const showMach = o.machine ?? machines.size > 1;
  const showDoc = o.doc ?? true;
  const frames = free ? (d.els || []).filter((e) => e.type === 'frame' && e.w > 600 && e.h > 900) : [];
  const stamp = d.footer?.stamp && stampOf(d.footer.stamp).src;
  const mline = (x) => [x.type_name, x.machine, x.machine_code && `رقم ${x.machine_code}`].filter(Boolean).join(' - ');
  let sec = 0;

  const head = (cols) => (
    <thead><tr>{cols.map(([k, l, w], i) => <th key={k} style={{ ...headStyle(d, { key: k }, i), width: w, borderRadius: 0, margin: 0, fontSize: ts, padding: '5px 3px', border: '1.2px solid #333', verticalAlign: 'middle' }}>{l}</th>)}</tr></thead>
  );
  const td = (x, extra) => <td style={{ border: '1px solid #555', padding: '4px 6px', fontSize: ts, fontWeight: fw, textAlign: 'center', ...extra }}>{x}</td>;
  const totalRow = (n, label, amount) => (
    <tr><td colSpan={n - 1} style={{ border: '1.2px solid #333', padding: '5px 10px', fontWeight: 800, textAlign: 'left', background: `${P}12` }}>{label}</td>
      <td style={{ border: '1.2px solid #333', padding: '5px 6px', fontWeight: 800, textAlign: 'center', background: `${P}12` }}>{money(amount)}</td></tr>
  );
  // في جدول المواد يقع المبلغ في العمود السابع وتليه أعمدة الآلية والمستند
  const tot = { border: '1.2px solid #333', fontWeight: 800, background: `${P}12` };
  const partsRow = (label, amount) => (
    <tr><td colSpan={6} style={{ ...tot, padding: '5px 10px', textAlign: 'left' }}>{label}</td>
      <td style={{ ...tot, padding: '5px 6px', textAlign: 'center' }}>{money(amount)}</td>
      {showMach && <td style={tot} />}{showDoc && <td style={tot} />}</tr>
  );
  const title = (x) => (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8, margin: '14px 0 6px', fontSize: hs - 0.5, fontWeight: 800, color: P }}>
      <span style={{ width: 5, height: 20, background: S, borderRadius: 2 }} />{ORD[sec++]}: {x}
    </div>
  );

  const pc = [['idx', 'ت', '5%'], ['details', 'اسم المادة', showMach ? '21%' : '31%'], ['origin', 'المنشأ', '9%'], ['unit', 'الوحدة', '7%'], ['qty', 'العدد', '6%'],
    ['price', 'سعر المفرد', '10%'], ['amount', 'المبلغ', '11%'], ...(showMach ? [['machine', 'الآلية', '19%']] : []), ...(showDoc ? [['doc', 'المستند / التاريخ', '12%']] : [])];
  const lc = [['idx', 'ت', '5%'], ...(showMach ? [['machine', 'الآلية', '24%']] : []), ['details', 'وصف العمل', showMach ? (o.warranty ? '30%' : '40%') : (o.warranty ? '50%' : '60%')],
    ...(o.warranty ? [['warranty', 'الضمان', '10%']] : []), ...(showDoc ? [['doc', 'أمر الصيانة / التاريخ', '15%']] : []), ['amount', 'المبلغ', '16%']];
  const docCell = (x) => <>{x.doc}<div style={{ fontSize: 10.5, color: '#666', fontWeight: 500 }}>{dmy(x.date)}</div></>;

  const sp = print ? '12mm' : 0;
  return (
    <div dir="rtl" className="stm-page" style={{ width: print ? '210mm' : PAGE.w, minHeight: print ? undefined : PAGE.h, background: '#fff', color: d.colors.ink, fontFamily: `"${font}", "${d.font}", sans-serif`, fontSize: fs, position: 'relative' }}>
      {d.page?.border && <div style={{ position: print ? 'fixed' : 'absolute', inset: 16, border: `2px solid ${P}`, borderRadius: 10, pointerEvents: 'none' }} />}
      {frames.map((e) => <div key={e.id} style={{ position: print ? 'fixed' : 'absolute', inset: e.x, border: `${e.st?.sw || 2}px ${e.frame === 'dashed' ? 'dashed' : e.frame === 'dotted' ? 'dotted' : e.frame === 'double' ? 'double' : 'solid'} ${e.st?.stroke || P}`,
        borderWidth: e.frame === 'double' ? Math.max(4, (e.st?.sw || 2) * 2.5) : undefined, borderRadius: e.st?.radius || 0, pointerEvents: 'none' }} />)}
      <table style={{ width: '100%', borderCollapse: 'collapse' }}>
        <thead><tr><td><div style={{ height: sp }} /></td></tr></thead>
        <tfoot><tr><td><div style={{ height: print ? '14mm' : 0 }} /></td></tr></tfoot>
        <tbody><tr><td style={{ padding: '0 34px' }}>
          <div style={{ marginTop: print ? '-12mm' : 0, paddingTop: free ? 34 : 34 }}>
            {free ? <FreeHeader d={d} s={s} /> : <Header d={d} s={s} />}
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginTop: 14 }}>
            <div style={{ fontSize: hs, fontWeight: 800, lineHeight: 1.9 }}>
              <div>إلى / {fill(st.addressee) || st.customer}</div>
              {st.attn && <div style={{ fontSize: 14, fontWeight: 600 }}>{fill(st.attn)}</div>}
            </div>
            <div style={{ border: `1.5px solid ${P}`, borderRadius: 8, padding: '4px 14px', fontSize: 13.5, fontWeight: 700, lineHeight: 1.8, minWidth: 190 }}>
              <div>العدد: <span style={{ direction: 'ltr', display: 'inline-block' }}>{st.no || '—'}</span></div>
              <div>التاريخ: {dmy(st.date)}</div>
            </div>
          </div>

          <div style={{ textAlign: 'center', fontSize: hs + 0.5, fontWeight: 800, margin: '14px 0 10px' }}>
            م / <span style={{ borderBottom: `2px solid ${S}`, paddingBottom: 2 }}>{fill(st.subject)}</span>
          </div>
          {o.machines !== false && (data.machines || []).length > 0 && <Machines list={data.machines} P={P} ts={ts} fw={fw} />}
          <div style={{ fontSize: fs + 0.5, fontWeight: fw, lineHeight: lh, textAlign: o.justify === false ? 'right' : 'justify', whiteSpace: 'pre-wrap' }}>{fill(st.intro)}</div>

          {data.parts.length > 0 && <>
            {title('الأدوات الاحتياطية')}
            <table style={{ width: '100%', borderCollapse: 'collapse', tableLayout: 'fixed' }}>
              {head(pc)}
              <tbody>
                {data.parts.map((x, i) => (
                  <tr key={x.src || i} style={{ breakInside: 'avoid' }}>
                    {td(i + 1, { color: '#555' })}{td(x.name, { textAlign: 'right' })}{td(x.origin)}{td(x.unit)}{td(fq(x.qty))}{td(money(x.price))}{td(money(x.qty * x.price), { fontWeight: 700 })}
                    {showMach && td(mline(x), { fontSize: 11, textAlign: 'right' })}{showDoc && td(docCell(x), { fontSize: 11.5 })}
                  </tr>
                ))}
                {+data.discount?.parts > 0 && partsRow('الخصم', -data.discount.parts)}
              </tbody>
              <tfoot style={{ display: 'table-row-group' }}>{partsRow('مجموع الأدوات الاحتياطية', t.parts)}</tfoot>
            </table>
          </>}

          {data.labor.length > 0 && <>
            {title('أجور العمل')}
            <table style={{ width: '100%', borderCollapse: 'collapse', tableLayout: 'fixed' }}>
              {head(lc)}
              <tbody>
                {data.labor.map((x, i) => (
                  <tr key={x.src || i} style={{ breakInside: 'avoid' }}>
                    {td(i + 1, { color: '#555' })}{showMach && td(mline(x), { fontSize: 11, textAlign: 'right' })}{td(x.name, { textAlign: 'right' })}
                    {o.warranty && td(wText(x.warranty) || '—', { fontSize: 11.5 })}{showDoc && td(docCell(x), { fontSize: 11.5 })}{td(money(x.price), { fontWeight: 700 })}
                  </tr>
                ))}
                {+data.discount?.labor > 0 && totalRow(lc.length, 'الخصم', -data.discount.labor)}
              </tbody>
              <tfoot style={{ display: 'table-row-group' }}>{totalRow(lc.length, 'مجموع أجور العمل', t.labor)}</tfoot>
            </table>
          </>}

          <div style={{ display: 'flex', border: `1.8px solid ${P}`, borderRadius: 8, overflow: 'hidden', marginTop: 14, breakInside: 'avoid' }}>
            <div style={{ background: P, color: '#fff', padding: '7px 16px', fontWeight: 800, fontSize: 15, display: 'flex', alignItems: 'center' }}>المجموع الكلي</div>
            <div style={{ flex: 1, padding: '7px 14px', fontWeight: 700, fontSize: 14, display: 'flex', alignItems: 'center' }}>{toWords(t.total)} فقط لا غير</div>
            <div style={{ padding: '7px 16px', fontWeight: 800, fontSize: 17, borderRight: `1.8px solid ${P}`, display: 'flex', alignItems: 'center' }}>{money(t.total)}</div>
          </div>

          {st.outro && <div style={{ textAlign: 'center', fontSize: fs + 1, fontWeight: 700, marginTop: 18 }}>{fill(st.outro)}</div>}

          <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 22, breakInside: 'avoid' }}>
            <div style={{ position: 'relative', textAlign: 'center', minWidth: 230, lineHeight: 1.8, paddingTop: 30 }}>
              {stamp && o.stamp !== false && <img src={stamp} alt="" style={{ position: 'absolute', width: 120, top: -10, left: '50%', transform: 'translateX(-60%) rotate(-10deg)', opacity: 0.9, pointerEvents: 'none' }} />}
              <div style={{ fontWeight: 800, fontSize: 15.5, position: 'relative' }}>{st.sign_name || s.manager || ''}</div>
              <div style={{ fontWeight: 700, color: S, position: 'relative' }}>{st.sign_title}</div>
              <div style={{ fontWeight: 700, position: 'relative' }}>{s.company}</div>
            </div>
          </div>

          {st.copies?.trim() && (
            <div style={{ marginTop: 18, fontSize: 12.5, fontWeight: 600, lineHeight: 1.8, breakInside: 'avoid' }}>
              <div style={{ fontWeight: 800 }}>نسخة منه إلى:</div>
              {st.copies.split('\n').filter((x) => x.trim()).map((x, i) => <div key={i}>- {x.trim()} … مع التقدير.</div>)}
            </div>
          )}
          {d.footer?.note && <div style={{ marginTop: 14, paddingTop: 6, borderTop: `1px solid ${P}55`, fontSize: 11.5, color: '#666', textAlign: 'center' }}>{d.footer.note}</div>}
        </td></tr></tbody>
      </table>
    </div>
  );
}

/** بيانات الآلية (أو الآليات) كاملة ضمن كليشة الكشف؛ تظهر الأعمدة التي فيها بيانات فقط */
const MCOLS = [['type_name', 'نوع الآلية'], ['name', 'اسم الآلية'], ['code', 'رقم الآلية'], ['serial', 'رقم الشاصي'], ['brand', 'الشركة المصنعة'], ['model', 'الموديل'], ['year', 'سنة الصنع'], ['plate', 'رقم اللوحة']];

function Machines({ list, P, ts, fw }) {
  const cols = MCOLS.filter(([k]) => list.some((m) => m[k]));
  if (!cols.length) return null;
  const cell = { border: '1px solid #555', padding: '4px 6px', fontSize: ts, textAlign: 'center' };
  return (
    <div style={{ margin: '4px 0 12px', breakInside: 'avoid' }}>
      <div style={{ fontWeight: 800, color: P, marginBottom: 4, fontSize: ts + 1 }}>{list.length > 1 ? 'بيانات الآليات' : 'بيانات الآلية'}</div>
      <table style={{ width: '100%', borderCollapse: 'collapse' }}>
        <thead><tr>{list.length > 1 && <th style={{ ...cell, background: `${P}18`, fontWeight: 800, width: '5%' }}>ت</th>}
          {cols.map(([k, l]) => <th key={k} style={{ ...cell, background: `${P}18`, fontWeight: 800 }}>{l}</th>)}</tr></thead>
        <tbody>{list.map((m, i) => (
          <tr key={i}>{list.length > 1 && <td style={{ ...cell, fontWeight: fw }}>{i + 1}</td>}
            {cols.map(([k]) => <td key={k} style={{ ...cell, fontWeight: fw, direction: ['serial', 'plate', 'code', 'model'].includes(k) ? 'ltr' : undefined }}>{m[k] || '—'}</td>)}</tr>
        ))}</tbody>
      </table>
    </div>
  );
}
