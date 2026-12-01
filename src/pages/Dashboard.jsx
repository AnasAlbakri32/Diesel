import { Truck, Cog, Wrench, Wallet, AlertTriangle, CalendarClock, Plus, ReceiptText, TrendingUp, HardHat, Receipt } from 'lucide-react';
import { Page, Stat, useLoad } from '../components/ui.jsx';
import { call } from '../lib/api.js';
import { money, qty, dmy, daysTo } from '../lib/fmt.js';
import { useData } from '../App.jsx';

const MONTHS = ['كانون الثاني', 'شباط', 'آذار', 'نيسان', 'أيار', 'حزيران', 'تموز', 'آب', 'أيلول', 'تشرين الأول', 'تشرين الثاني', 'كانون الأول'];

export default function Dashboard() {
  const { go, can } = useData();
  const [d] = useLoad(() => call('dashboard'), []);
  if (!d) return null;
  const max = Math.max(1, ...d.trend.map((t) => Math.max(t.sales, t.jobs)));
  const greet = new Date().getHours() < 12 ? 'صباح الخير' : 'مساء الخير';

  return (
    <Page title={greet} sub="ملخص حركة الورشة لهذا الشهر"
      actions={<>
        {can('sales', 2) && <button className="btn" onClick={() => go('sales', { k: Date.now(), new: 'sale' })}><ReceiptText size={17} />فاتورة بيع</button>}
        {can('jobs', 2) && <button className="btn btn-main" onClick={() => go('jobs', { k: Date.now(), new: true })}><Plus size={17} />أمر صيانة</button>}
      </>}>
      <div className="overflow-auto -mx-2 px-2 flex flex-col gap-3">
        <div className="grid grid-cols-4 gap-3 can-profit">
          <Stat icon={TrendingUp} label="صافي ربح الشهر" value={money(d.month_profit)} hint="أجور العمل + فرق سعر البيع عن الشراء" tone="good" />
          <Stat icon={HardHat} label="أجور العمال هذا الشهر" value={money(d.month_wages)} hint="الاستحقاقات والمكافآت المسجلة" tone="warn" />
          <Stat icon={Receipt} label="المصاريف هذا الشهر" value={money(d.month_expenses)} hint="مصاريف الورشة المسجلة" tone="warn" />
          <Stat icon={Wallet} label="صافي الربح بعد المصاريف" value={money(d.month_profit - d.month_wages - d.month_expenses)} hint="بعد الأجور والمصاريف" tone={d.month_profit - d.month_wages - d.month_expenses < 0 ? 'bad' : 'accent'} />
        </div>
        <div className="grid grid-cols-4 gap-3">
          <Stat icon={ReceiptText} label="مبيعات الشهر" value={money(d.month_sales)} hint="فواتير التجهيز" />
          <Stat icon={Wrench} label="إيراد الصيانة" value={money(d.month_jobs)} hint={`منها كلفة تصليح ${money(d.month_labor)}`} tone="good" />
          <Stat icon={Truck} label="أوامر صيانة هذا الشهر" value={d.month_count} hint={`من أصل ${d.machines} آلية مسجلة`} tone="warn" />
          <Stat icon={Cog} label="قيمة المخزون" value={money(d.stock_value)} hint={`${d.parts} قطعة، ${d.low} تحت الحد`} tone={d.low ? 'bad' : 'good'} />
        </div>

        <div className="grid grid-cols-5 gap-3">
          <section className="box p-4 col-span-3">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-bold">الإيراد خلال ستة أشهر</h3>
              <div className="flex gap-3 text-[12.5px] text-muted">
                <span className="flex items-center gap-1.5"><i className="w-2.5 h-2.5 rounded-sm bg-accent" />المبيعات</span>
                <span className="flex items-center gap-1.5"><i className="w-2.5 h-2.5 rounded-sm bg-good" />الصيانة</span>
                <span className="flex items-center gap-1.5"><i className="w-2.5 h-2.5 rounded-sm bg-warn" />صافي الربح</span>
              </div>
            </div>
            <div className="h-48 flex items-end gap-3 border-b border-line pb-px">
              {d.trend.map((t) => (
                <div key={t.month} className="flex-1 h-full flex items-end justify-center gap-1.5 group relative">
                  <span className="w-1/3 max-w-7 rounded-t-[5px] bg-accent transition-all" style={{ height: `${(t.sales / max) * 100}%` }} />
                  <span className="w-1/3 max-w-7 rounded-t-[5px] bg-good transition-all" style={{ height: `${(t.jobs / max) * 100}%` }} />
                  <span className="w-1/3 max-w-7 rounded-t-[5px] bg-warn transition-all" style={{ height: `${(Math.max(0, t.profit) / max) * 100}%` }} />
                  <div className="absolute bottom-full mb-1 hidden group-hover:block box !bg-raise px-3 py-1.5 text-[12px] whitespace-nowrap num z-10">
                    مبيعات {money(t.sales)} · صيانة {money(t.jobs)} · ربح {money(t.profit)}
                  </div>
                </div>
              ))}
            </div>
            <div className="flex gap-3 mt-2">
              {d.trend.map((t) => <span key={t.month} className="flex-1 text-center text-[12px] text-muted">{MONTHS[+t.month.slice(5) - 1]}</span>)}
            </div>
          </section>

          <section className="box p-4 col-span-2">
            <h3 className="font-bold mb-3 flex items-center gap-2"><CalendarClock size={18} className="text-accent" />صيانة دورية مستحقة</h3>
            {d.due.length === 0 && <p className="text-muted text-[13.5px] py-6 text-center">لا توجد آليات مستحقة الصيانة خلال الأسبوع القادم</p>}
            <ul className="flex flex-col">
              {d.due.map((m) => {
                const n = daysTo(m.next_service);
                return (
                  <li key={m.id} className="flex items-center justify-between py-2 border-b border-line/60 last:border-0">
                    <button className="text-right" onClick={() => go('machines', { k: Date.now(), open: m.id })}>
                      <div className="font-medium">{m.name}</div>
                      <div className="text-[12px] text-muted">{m.type_name || 'غير مصنف'} {m.code && `· ${m.code}`}</div>
                    </button>
                    <span className={`tag ${n < 0 ? 'bg-bad/12 text-bad' : 'bg-warn/15 text-warn'}`}>
                      {n < 0 ? `متأخرة ${-n} يوم` : n === 0 ? 'اليوم' : `بعد ${n} يوم`}
                    </span>
                  </li>
                );
              })}
            </ul>
          </section>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <section className="box p-4">
            <h3 className="font-bold mb-3">آخر أوامر الصيانة</h3>
            {d.recent.length === 0 && <p className="text-muted text-[13.5px] py-6 text-center">لم يُسجَّل أي أمر صيانة بعد</p>}
            <table className="grid-t"><tbody>
              {d.recent.map((j) => (
                <tr key={j.id} className="cursor-pointer" onClick={() => go('jobs', { k: Date.now(), open: j.id })}>
                  <td className="num text-muted w-24">{j.no}</td>
                  <td>{j.machine || '—'}<div className="text-[12px] text-muted">{j.customer}</div></td>
                  <td className="num text-muted">{dmy(j.date_in)}</td>
                  <td className="num font-medium text-left">{money(j.total)}</td>
                </tr>
              ))}
            </tbody></table>
          </section>
          <section className="box p-4">
            <h3 className="font-bold mb-3 flex items-center gap-2"><AlertTriangle size={18} className="text-bad" />قطع تحت حد الطلب</h3>
            {d.low_list.length === 0 && <p className="text-muted text-[13.5px] py-6 text-center">المخزون بحالة جيدة</p>}
            <table className="grid-t"><tbody>
              {d.low_list.map((p) => (
                <tr key={p.id}>
                  <td className="num text-muted w-28">{p.code}</td>
                  <td>{p.name}</td>
                  <td className="num text-left"><b className="text-bad">{qty(p.qty)}</b> <span className="text-muted">/ {qty(p.min_qty)} {p.unit}</span></td>
                </tr>
              ))}
            </tbody></table>
          </section>
        </div>
      </div>
    </Page>
  );
}
