import { createContext, lazy, Suspense, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { LayoutGrid, Truck, Cog, Wrench, ReceiptText, FileSpreadsheet, Database, Settings, HardHat, Palette, ChevronDown, Check, Building2 } from 'lucide-react';
import { UIProvider, phonesText } from './components/ui.jsx';
import { call } from './lib/api.js';

// كل صفحة تُحمَّل عند فتحها فقط وتُزال من الذاكرة عند مغادرتها
const pages = {
  home: { label: 'الرئيسية', icon: LayoutGrid, C: lazy(() => import('./pages/Dashboard.jsx')) },
  jobs: { label: 'الصيانة', icon: Wrench, C: lazy(() => import('./pages/Jobs.jsx')) },
  sales: { label: 'المبيعات', icon: ReceiptText, C: lazy(() => import('./pages/Sales.jsx')) },
  machines: { label: 'الآليات', icon: Truck, C: lazy(() => import('./pages/Machines.jsx')) },
  parts: { label: 'قطع الغيار', icon: Cog, C: lazy(() => import('./pages/Parts.jsx')) },
  workers: { label: 'أجور العمال', icon: HardHat, C: lazy(() => import('./pages/Workers.jsx')) },
  reports: { label: 'التقارير', icon: FileSpreadsheet, C: lazy(() => import('./pages/Reports.jsx')) },
  designer: { label: 'تصميم الفواتير', icon: Palette, C: lazy(() => import('./pages/Designer.jsx')) },
  base: { label: 'البيانات الأساسية', icon: Database, C: lazy(() => import('./pages/BaseData.jsx')) },
  settings: { label: 'الإعدادات', icon: Settings, C: lazy(() => import('./pages/SettingsPage.jsx')) },
};

const DataCtx = createContext(null);
export const useData = () => useContext(DataCtx);

const savedWs = () => { try { return +localStorage.getItem('ws') || 1; } catch { return 1; } };

export default function App() {
  const [page, setPage] = useState({ id: 'home' });
  const [d, setD] = useState(null);
  const [menu, setMenu] = useState(false);
  const wsRef = useRef(savedWs());

  const refresh = useCallback(async () => {
    const wid = await call('workshop_use', { id: wsRef.current });
    wsRef.current = wid;
    const [types, cats, customers, raw, workshops] = await Promise.all([
      call('lookup_list', { table: 'machine_types' }), call('lookup_list', { table: 'part_categories' }),
      call('customers_list', { f: {} }), call('settings_get'), call('workshops_list'),
    ]);
    const ws = workshops.find((w) => w.id === wid) ?? workshops[0];
    // بيانات الورشة الحالية تُدمج مع الإعدادات لتظهر في الترويسة والمطبوعات
    const settings = { ...raw, company: ws.name, phone: phonesText(ws.phone), phones: ws.phone, address: ws.address, manager: ws.manager, tax_no: ws.tax_no,
      logo: ws.logo, tax_id_front: ws.tax_id_front, tax_id_back: ws.tax_id_back, print_note: ws.print_note, design_active: ws.design_id };
    setD({ types, cats, customers, settings, workshops, ws });
  }, []);
  useEffect(() => { refresh(); }, [refresh]);

  const useWs = async (id) => {
    wsRef.current = id;
    try { localStorage.setItem('ws', id); } catch {}
    setMenu(false);
    await refresh();
    setPage((p) => ({ ...p, arg: { k: Date.now() } }));
  };

  if (!d) return null;
  const go = (id, arg) => setPage({ id, arg });
  const { C } = pages[page.id];

  return (
    <UIProvider>
      <DataCtx.Provider value={{ ...d, refresh, go, useWs }}>
        <div className="h-full flex">
          <aside className="w-60 shrink-0 border-l border-line flex flex-col bg-card/60">
            <div className="relative px-3 pt-4 pb-3">
              <button onClick={() => setMenu(!menu)} className="w-full flex items-center gap-3 p-2 rounded-box hover:bg-raise/70 transition text-right">
                {d.ws.logo
                  ? <img src={d.ws.logo} alt="" className="w-10 h-10 rounded-ctl object-cover shrink-0" />
                  : <span className="w-10 h-10 shrink-0 rounded-ctl bg-accent text-accent-ink grid place-items-center"><Cog size={22} /></span>}
                <span className="min-w-0 flex-1">
                  <span className="block font-bold leading-tight truncate head">{d.ws.name}</span>
                  <span className="block text-[12px] text-muted">{d.workshops.length > 1 ? `ورشة ${d.workshops.findIndex((w) => w.id === d.ws.id) + 1} من ${d.workshops.length}` : 'صيانة الآليات الثقيلة'}</span>
                </span>
                <ChevronDown size={16} className={`text-muted transition ${menu ? 'rotate-180' : ''}`} />
              </button>
              {menu && (
                <div className="absolute z-30 top-full inset-x-3 box !bg-raise p-1.5 pop">
                  {d.workshops.map((w) => (
                    <button key={w.id} onClick={() => useWs(w.id)} className="w-full flex items-center gap-2 px-3 h-10 rounded-ctl hover:bg-soft text-right">
                      <Building2 size={16} className="text-muted" /><span className="flex-1 truncate">{w.name}</span>{w.id === d.ws.id && <Check size={16} className="text-accent" />}
                    </button>
                  ))}
                  <button onClick={() => { setMenu(false); go('base', { k: Date.now(), tab: 'workshops' }); }} className="w-full px-3 h-9 mt-1 border-t border-line text-accent text-[13px] text-right">إدارة الورش</button>
                </div>
              )}
            </div>
            <nav className="flex-1 px-3 flex flex-col gap-0.5 overflow-auto">
              {Object.entries(pages).map(([id, p]) => {
                const on = page.id === id;
                return (
                  <button key={id} onClick={() => go(id)}
                    className={`relative flex items-center gap-3 h-10 shrink-0 px-3 rounded-ctl text-right transition ${on ? 'bg-raise text-ink font-semibold shadow-sm' : 'text-muted hover:text-ink hover:bg-raise/60'}`}>
                    {on && <span className="absolute right-0 top-2 bottom-2 w-[3px] rounded-full bg-accent" />}
                    <p.icon size={18} strokeWidth={on ? 2 : 1.7} className={on ? 'text-accent' : ''} />
                    {p.label}
                  </button>
                );
              })}
            </nav>
            <div className="px-5 py-4 text-[11.5px] text-muted border-t border-line">الإصدار 1.3.0</div>
          </aside>
          <main className="flex-1 min-w-0 overflow-hidden" onClick={() => menu && setMenu(false)}>
            <Suspense fallback={null}>
              <C key={`${page.id}-${d.ws.id}-${page.arg?.k ?? ''}`} arg={page.arg} />
            </Suspense>
          </main>
        </div>
      </DataCtx.Provider>
    </UIProvider>
  );
}
