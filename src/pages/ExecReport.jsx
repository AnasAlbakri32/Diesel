import { TrendingUp, TrendingDown, Minus } from 'lucide-react';
import { money, dmy } from '../lib/fmt.js';
import { MONTHS } from '../components/DateInput.jsx';

const pct = (a, b) => (b ? ((a - b) / Math.abs(b)) * 100 : a ? 100 : 0);
const fmtPct = (n) => `${n > 0 ? '+' : ''}${Math.round(n * 10) / 10}%`;
const mName = (m) => `${MONTHS[+m.slice(5) - 1]} ${m.slice(0, 4)}`;

/** ألوان ثابتة للطباعة بغض النظر عن مظهر البرنامج */
export const PRINT_VARS = {
  '--bg': '#ffffff', '--card': '#F7F5F1', '--raise': '#ffffff', '--ink': '#1C1917', '--muted': '#6B6560', '--line': '#E2DDD4',
  '--accent': '#B85A3A', '--accent-ink': '#fff', '--soft': '#F6E4DB', '--good': '#2F6B45', '--warn': '#B7791F', '--bad': '#B3412E',
};

function Delta({ now, prev, invert }) {
  const p = pct(now, prev);
  const good = invert ? p < 0 : p > 0;
  const I = Math.abs(p) < 0.5 ? Minus : p > 0 ? TrendingUp : TrendingDown;
  return (
    <span className={`inline-flex items-center gap-1 text-[12px] font-semibold ${Math.abs(p) < 0.5 ? 'text-muted' : good ? 'text-good' : 'text-bad'}`}>
      <I size={14} />{fmtPct(p)}<span className="text-muted font-normal">عن الفترة السابقة</span>
    </span>
  );
}

function Kpi({ label, v, prev, invert, hint, strong }) {
  return (
    <div className={`rounded-box border border-line px-4 py-3 ${strong ? 'bg-soft border-accent/40' : 'bg-card'}`}>
      <div className="text-[12.5px] text-muted font-medium">{label}</div>
      <div className={`num font-extrabold head leading-tight mt-0.5 ${strong ? 'text-[25px] text-accent' : 'text-[21px]'}`}>{v}</div>
      {prev !== undefined ? <Delta {...prev} invert={invert} /> : <span className="text-[12px] text-muted">{hint}</span>}
    </div>
  );
}

/** مخطط شهري: أعمدة للإيراد والشراء والمصاريف وخط لصافي الربح */
function Chart({ months }) {
  if (!months.length) return <p className="text-muted text-center py-10">لا توجد حركات في الفترة</p>;
  const W = 760, H = 220, pad = 34;
  const max = Math.max(1, ...months.flatMap((m) => [m.revenue, m.cost + m.expense, Math.abs(m.net)]));
  const min = Math.min(0, ...months.map((m) => m.net));
  const span = max - min;
  const y = (v) => H - pad - ((v - min) / span) * (H - pad * 1.6);
  const step = (W - 20) / months.length;
  const x = (i) => W - 10 - step * (i + 0.5);
  const bw = Math.min(26, step / 4);
  const line = months.map((m, i) => `${i ? 'L' : 'M'} ${x(i)} ${y(m.net)}`).join(' ');
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full" style={{ height: 230 }}>
      {[0, 0.25, 0.5, 0.75, 1].map((t) => { const v = min + span * t; return (
        <g key={t}><line x1="0" x2={W} y1={y(v)} y2={y(v)} stroke="var(--line)" strokeDasharray={v === 0 ? '' : '3 4'} />
          <text x="4" y={y(v) - 3} fontSize="10" fill="var(--muted)" direction="ltr">{money(v)}</text></g>); })}
      {months.map((m, i) => (
        <g key={m.month}>
          <rect x={x(i) + bw * 0.2} y={y(m.revenue)} width={bw} height={Math.max(0, y(0) - y(m.revenue))} rx="3" fill="var(--accent)" />
          <rect x={x(i) - bw * 1.2} y={y(m.cost + m.expense)} width={bw} height={Math.max(0, y(0) - y(m.cost + m.expense))} rx="3" fill="var(--muted)" opacity=".45" />
          <text x={x(i)} y={H - 8} fontSize="11" textAnchor="middle" fill="var(--muted)">{mName(m.month)}</text>
        </g>
      ))}
      <path d={line} fill="none" stroke="var(--good)" strokeWidth="2.5" />
      {months.map((m, i) => <circle key={m.month} cx={x(i)} cy={y(m.net)} r="4" fill="var(--good)" stroke="#fff" strokeWidth="1.5" />)}
    </svg>
  );
}

function Rank({ title, rows, cols, total }) {
  return (
    <section className="rounded-box border border-line bg-raise overflow-hidden break-inside-avoid">
      <h3 className="font-bold px-4 py-2.5 border-b border-line bg-card text-[14px]">{title}</h3>
      {rows.length === 0 ? <p className="text-muted text-center py-6 text-[13px]">لا توجد بيانات</p> : (
        <table className="grid-t">
          <thead><tr><th className="w-8">#</th>{cols.map(([k, l]) => <th key={k}>{l}</th>)}</tr></thead>
          <tbody>{rows.map((r, i) => (
            <tr key={i}>
              <td className="num text-muted">{i + 1}</td>
              {cols.map(([k, , t]) => (
                <td key={k} className={t ? 'num' : 'font-medium'}>
                  {t === 'bar' ? (
                    <span className="flex items-center gap-2"><span className="num w-24 text-left">{money(r[k])}</span>
                      <span className="flex-1 h-2 rounded-full bg-line overflow-hidden min-w-12"><span className="block h-full bg-accent rounded-full" style={{ width: `${total ? (r[k] / total) * 100 : 0}%` }} /></span></span>
                  ) : t === 'm' ? money(r[k]) : t === 'n' ? Math.round(r[k] * 100) / 100 : r[k]}
                </td>
              ))}
            </tr>
          ))}</tbody>
        </table>
      )}
    </section>
  );
}

/** ملخص مكتوب آلياً بلغة رسمية يقرؤه المدير مباشرة */
function narrative(r) {
  const { now: n, prev: p } = r;
  const out = [];
  const dir = (a, b) => { const v = pct(a, b); return Math.abs(v) < 0.5 ? 'بقي مستقراً' : `${v > 0 ? 'ارتفع' : 'انخفض'} بنسبة ${Math.abs(Math.round(v * 10) / 10)}%`; };
  out.push(`بلغ إجمالي الإيرادات ${money(n.revenue)} دينار، و${dir(n.revenue, p.revenue)} مقارنة بالفترة السابقة.`);
  out.push(`حقق النشاط صافي ربح قدره ${money(n.net)} دينار بهامش ${n.revenue ? Math.round((n.net / n.revenue) * 1000) / 10 : 0}% من الإيرادات، وصافي الربح ${dir(n.net, p.net)}.`);
  if (n.revenue) out.push(`شكّلت أعمال الصيانة ${Math.round((n.maint / n.revenue) * 100)}% من الإيرادات، والمبيعات ${Math.round((n.sales / n.revenue) * 100)}%.`);
  if (r.customers[0]) out.push(`أعلى الزبائن إيراداً: ${r.customers[0].name} بمبلغ ${money(r.customers[0].revenue)} دينار${n.revenue ? ` (${Math.round((r.customers[0].revenue / n.revenue) * 100)}% من الإيرادات)` : ''}.`);
  if (r.expense_cats[0]) out.push(`أكبر بنود المصاريف: ${r.expense_cats[0].name} بمبلغ ${money(r.expense_cats[0].amount)} دينار من أصل ${money(n.expenses)}.`);
  if (n.due > 0) out.push(`توجد مبالغ غير مسددة من الزبائن قدرها ${money(n.due)} دينار تستوجب المتابعة.`);
  return out;
}

export default function ExecView({ r, scope, period, user, logo, print }) {
  const { now: n, prev: p } = r;
  const margin = n.revenue ? Math.round((n.net / n.revenue) * 1000) / 10 : 0;
  const pm = p.revenue ? Math.round((p.net / p.revenue) * 1000) / 10 : 0;
  const exTotal = r.expense_cats.reduce((a, x) => a + x.amount, 0);
  const D = (k, invert) => ({ now: n[k], prev: p[k], invert });

  return (
    <div className={`flex flex-col gap-3 ${print ? 'p-0 text-[13px]' : ''}`} dir="rtl">
      <header className={`flex items-center gap-4 rounded-box px-5 py-4 ${print ? 'border-b-2 border-accent rounded-none px-0' : 'bg-card border border-line'}`}>
        {logo && <img src={logo} alt="" className="w-14 h-14 rounded-ctl object-contain" />}
        <div className="flex-1">
          <div className="text-muted text-[12.5px] font-semibold">{scope}</div>
          <h2 className="text-[22px] font-extrabold head leading-tight">التقرير الإداري للأداء المالي والتشغيلي</h2>
          <div className="text-[13px] text-muted">للفترة {period} · مقارنة بالفترة من {dmy(r.prev_range[0])} إلى {dmy(r.prev_range[1])}</div>
        </div>
        <div className="text-left text-[12px] text-muted leading-relaxed">تاريخ الإعداد: <span className="num">{dmy(new Date().toLocaleDateString('en-CA'))}</span><br />أعدّه: {user}</div>
      </header>

      <div className="grid grid-cols-6 gap-2.5">
        <Kpi label="الإيرادات" v={money(n.revenue)} prev={D('revenue')} />
        <Kpi label="كلفة المواد (المشتريات)" v={money(n.cost)} prev={D('cost', true)} />
        <Kpi label="مجمل الربح" v={money(n.gross)} prev={D('gross')} />
        <Kpi label="المصاريف والأجور" v={money(n.expenses)} prev={D('expenses', true)} />
        <Kpi label="صافي الربح" v={money(n.net)} prev={D('net')} strong />
        <Kpi label="هامش صافي الربح" v={`${margin}%`} hint={`الفترة السابقة ${pm}%`} />
      </div>

      <div className="grid grid-cols-[1.45fr_1fr] gap-3">
        <section className="rounded-box border border-line bg-raise p-4 break-inside-avoid">
          <div className="flex items-center justify-between mb-1">
            <h3 className="font-bold text-[14px]">الاتجاه الشهري</h3>
            <div className="flex gap-3 text-[11.5px] text-muted">
              <span className="flex items-center gap-1"><i className="w-2.5 h-2.5 rounded-sm bg-accent" />الإيرادات</span>
              <span className="flex items-center gap-1"><i className="w-2.5 h-2.5 rounded-sm bg-muted/45" />الشراء والمصاريف</span>
              <span className="flex items-center gap-1"><i className="w-3 h-0.5 bg-good" />صافي الربح</span>
            </div>
          </div>
          <Chart months={r.months} />
        </section>
        <section className="rounded-box border border-line bg-raise p-4 flex flex-col gap-3 break-inside-avoid">
          <h3 className="font-bold text-[14px]">الملخص التنفيذي</h3>
          <ul className="flex flex-col gap-2 text-[13.5px] leading-relaxed">
            {narrative(r).map((t, i) => <li key={i} className="flex gap-2"><span className="mt-2 w-1.5 h-1.5 rounded-full bg-accent shrink-0" />{t}</li>)}
          </ul>
          <div className="grid grid-cols-3 gap-2 mt-auto pt-3 border-t border-line text-center">
            {[['أوامر الصيانة', n.jobs, p.jobs], ['فواتير البيع', n.invoices, p.invoices], ['غير المسدد', money(n.due)]].map(([l, v, pv]) => (
              <div key={l}><div className="text-[11.5px] text-muted">{l}</div><div className="font-bold num text-[17px]">{v}</div>
                {pv !== undefined && <div className="text-[11px] text-muted">السابقة: <span className="num">{pv}</span></div>}</div>
            ))}
          </div>
        </section>
      </div>

      <section className="rounded-box border border-line bg-raise p-4 break-inside-avoid">
        <h3 className="font-bold text-[14px] mb-2">مصادر الإيراد</h3>
        <div className="flex h-7 rounded-ctl overflow-hidden text-[12px] font-semibold text-white">
          {[['أجور التصليح', n.labor, 'var(--good)'], ['قطع الصيانة', n.maint - n.labor, 'var(--accent)'], ['المبيعات', n.sales, 'var(--warn)']].filter(([, v]) => v > 0).map(([l, v, c]) => (
            <div key={l} style={{ width: `${(v / (n.revenue || 1)) * 100}%`, background: c }} className="grid place-items-center truncate px-1">{l} {Math.round((v / (n.revenue || 1)) * 100)}%</div>
          ))}
          {!n.revenue && <div className="flex-1 bg-line" />}
        </div>
      </section>

      <div className="grid grid-cols-2 gap-3">
        <Rank title="أعلى الزبائن إيراداً" rows={r.customers} total={r.customers[0]?.revenue} cols={[['name', 'الزبون / المالك'], ['revenue', 'الإيراد', 'bar'], ['profit', 'الربح', 'm']]} />
        <Rank title="الآليات الأعلى كلفة صيانة" rows={r.machines} total={r.machines[0]?.revenue} cols={[['name', 'الآلية'], ['revenue', 'كلفة الصيانة', 'bar'], ['docs', 'الأوامر', 'n']]} />
        <Rank title="أكثر المواد بيعاً وصرفاً" rows={r.materials} total={r.materials[0]?.revenue} cols={[['name', 'المادة'], ['qty', 'الكمية', 'n'], ['revenue', 'الإيراد', 'bar'], ['profit', 'الربح', 'm']]} />
        <Rank title="المصاريف حسب الصنف" rows={r.expense_cats} total={exTotal} cols={[['name', 'الصنف'], ['amount', 'المبلغ', 'bar']]} />
      </div>

      {r.workshops.length > 1 && (
        <Rank title="مقارنة أداء الورش" rows={r.workshops} total={Math.max(...r.workshops.map((w) => w.revenue))}
          cols={[['name', 'الورشة'], ['revenue', 'الإيرادات', 'bar'], ['cost', 'الشراء', 'm'], ['expense', 'المصاريف', 'm'], ['net', 'صافي الربح', 'm']]} />
      )}

      {print && (
        <div className="break-inside-avoid mt-2">
          <div className="rounded-box border border-line p-3 min-h-20"><b>ملاحظات الإدارة:</b></div>
          <div className="flex justify-around mt-12 text-center font-semibold">
            {['المحاسب', 'المدير المفوض'].map((x) => <div key={x} className="w-48 border-t border-line pt-2">{x}</div>)}
          </div>
        </div>
      )}
    </div>
  );
}
