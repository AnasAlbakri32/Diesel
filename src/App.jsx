import { createContext, lazy, Suspense, useCallback, useContext, useEffect, useState } from 'react';
import { LayoutGrid, Truck, Cog, Wrench, ReceiptText, FileSpreadsheet, Database, Settings, HardHat, Palette } from 'lucide-react';
import { UIProvider } from './components/ui.jsx';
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

export default function App() {
  const [page, setPage] = useState({ id: 'home' });
  const [d, setD] = useState({ types: [], cats: [], customers: [], settings: {} });

  const refresh = useCallback(async () => {
    const [types, cats, customers, settings] = await Promise.all([
      call('lookup_list', { table: 'machine_types' }), call('lookup_list', { table: 'part_categories' }),
      call('customers_list', { f: {} }), call('settings_get'),
    ]);
    setD({ types, cats, customers, settings });
  }, []);
  useEffect(() => { refresh(); }, [refresh]);

  const go = (id, arg) => setPage({ id, arg });
  const { C } = pages[page.id];
  const company = d.settings.company || 'ورشة الديزل';

  return (
    <UIProvider>
      <DataCtx.Provider value={{ ...d, refresh, go }}>
        <div className="h-full flex">
          <aside className="w-60 shrink-0 border-l border-line flex flex-col bg-card/60">
            <div className="px-5 pt-6 pb-5 flex items-center gap-3">
              {d.settings.logo
                ? <img src={d.settings.logo} alt="" className="w-10 h-10 rounded-ctl object-cover" />
                : <span className="w-10 h-10 rounded-ctl bg-accent text-accent-ink grid place-items-center"><Cog size={22} /></span>}
              <div className="min-w-0">
                <div className="font-bold leading-tight truncate head">{company}</div>
                <div className="text-[12px] text-muted">صيانة الآليات الثقيلة</div>
              </div>
            </div>
            <nav className="flex-1 px-3 flex flex-col gap-0.5">
              {Object.entries(pages).map(([id, p]) => {
                const on = page.id === id;
                return (
                  <button key={id} onClick={() => go(id)}
                    className={`relative flex items-center gap-3 h-10 px-3 rounded-ctl text-right transition ${on ? 'bg-raise text-ink font-semibold shadow-sm' : 'text-muted hover:text-ink hover:bg-raise/60'}`}>
                    {on && <span className="absolute right-0 top-2 bottom-2 w-[3px] rounded-full bg-accent" />}
                    <p.icon size={18} strokeWidth={on ? 2 : 1.7} className={on ? 'text-accent' : ''} />
                    {p.label}
                  </button>
                );
              })}
            </nav>
            <div className="px-5 py-4 text-[11.5px] text-muted border-t border-line">الإصدار 1.2.0</div>
          </aside>
          <main className="flex-1 min-w-0 overflow-hidden">
            <Suspense fallback={null}>
              <C key={page.id + (page.arg?.k ?? '')} arg={page.arg} />
            </Suspense>
          </main>
        </div>
      </DataCtx.Provider>
    </UIProvider>
  );
}
