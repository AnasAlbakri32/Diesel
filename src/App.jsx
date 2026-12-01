import { createContext, lazy, Suspense, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { LayoutGrid, Truck, Cog, Wrench, ReceiptText, FileSpreadsheet, Database, Settings, HardHat, Palette, ChevronDown, Check, Building2, Wallet, Users, LogOut, KeyRound } from 'lucide-react';
import { UIProvider, phonesText, Modal, Field, useUI } from './components/ui.jsx';
import { Splash, Login, WorkshopPick } from './components/Gate.jsx';
import { call } from './lib/api.js';
import { makeCan, allowedWorkshops, applyGate, ROLES } from './lib/perms.js';

// كل صفحة تُحمَّل عند فتحها فقط وتُزال من الذاكرة عند مغادرتها
const pages = {
  home: { label: 'الرئيسية', icon: LayoutGrid, C: lazy(() => import('./pages/Dashboard.jsx')) },
  jobs: { label: 'الصيانة', icon: Wrench, C: lazy(() => import('./pages/Jobs.jsx')) },
  sales: { label: 'المبيعات', icon: ReceiptText, C: lazy(() => import('./pages/Sales.jsx')) },
  machines: { label: 'الآليات', icon: Truck, C: lazy(() => import('./pages/Machines.jsx')) },
  parts: { label: 'قطع الغيار', icon: Cog, C: lazy(() => import('./pages/Parts.jsx')) },
  workers: { label: 'أجور العمال', icon: HardHat, C: lazy(() => import('./pages/Workers.jsx')) },
  expenses: { label: 'المصاريف', icon: Wallet, C: lazy(() => import('./pages/Expenses.jsx')) },
  reports: { label: 'التقارير', icon: FileSpreadsheet, C: lazy(() => import('./pages/Reports.jsx')) },
  designer: { label: 'تصميم الفواتير', icon: Palette, C: lazy(() => import('./pages/Designer.jsx')), min: 2 },
  base: { label: 'البيانات الأساسية', icon: Database, C: lazy(() => import('./pages/BaseData.jsx')) },
  settings: { label: 'الإعدادات', icon: Settings, C: lazy(() => import('./pages/SettingsPage.jsx')), min: 2 },
  users: { label: 'المستخدمون', icon: Users, C: lazy(() => import('./pages/Users.jsx')), admin: true },
};

const DataCtx = createContext(null);
export const useData = () => useContext(DataCtx);

const savedWs = () => { try { return +localStorage.getItem('ws') || 1; } catch { return 1; } };

export default function App() {
  const [stage, setStage] = useState('splash');
  const [user, setUser] = useState(null);
  const [wsList, setWsList] = useState([]);
  const can = useMemo(() => makeCan(user), [user]);

  const loggedIn = async (u) => {
    setUser(u);
    const all = await call('workshops_list');
    setWsList(allowedWorkshops(u, all));
    setStage('pick');
  };
  const logout = () => { call('logout').catch(() => {}); setUser(null); setStage('login'); };
  const done = useCallback(() => setStage('login'), []);

  return (
    <UIProvider>
      {stage === 'splash' && <Splash done={done} />}
      {stage === 'login' && <Login onLogin={loggedIn} />}
      {stage === 'pick' && <WorkshopPick user={user} list={wsList} onBack={logout}
        onPick={(id) => { try { localStorage.setItem('ws', id); } catch {} setStage('app'); }} />}
      {stage === 'app' && <Main user={user} can={can} logout={logout} />}
    </UIProvider>
  );
}

function Main({ user, can, logout }) {
  const [page, setPage] = useState({ id: 'home' });
  const [d, setD] = useState(null);
  const [menu, setMenu] = useState(null);
  const [pwd, setPwd] = useState(false);
  const wsRef = useRef(savedWs());

  const refresh = useCallback(async () => {
    const all = await call('workshops_list');
    const allowed = allowedWorkshops(user, all);
    if (!allowed.some((w) => w.id === wsRef.current)) wsRef.current = allowed[0]?.id ?? 1;
    const wid = await call('workshop_use', { id: wsRef.current });
    wsRef.current = wid;
    const [types, cats, customers, raw] = await Promise.all([
      call('lookup_list', { table: 'machine_types' }), call('lookup_list', { table: 'part_categories' }), call('customers_list', { f: {} }), call('settings_get'),
    ]);
    const ws = all.find((w) => w.id === wid) ?? all[0];
    // بيانات الورشة الحالية تُدمج مع الإعدادات لتظهر في الترويسة والمطبوعات
    const settings = { ...raw, company: ws.name, phone: phonesText(ws.phone), phones: ws.phone, address: ws.address, manager: ws.manager, tax_no: ws.tax_no,
      logo: ws.logo, tax_id_front: ws.tax_id_front, tax_id_back: ws.tax_id_back, print_note: ws.print_note, design_active: ws.design_id };
    setD({ types, cats, customers, settings, workshops: allowed, allWorkshops: all, ws });
  }, [user]);
  useEffect(() => { refresh(); }, [refresh]);

  const allowedPage = (id) => (pages[id].admin ? user.role === 'admin' : can(id, pages[id].min ?? 1));
  const go = (id, arg) => setPage(allowedPage(id) ? { id, arg } : { id: 'home' });
  useEffect(() => { applyGate(can, page.id); }, [can, page.id]);

  const useWs = async (id) => {
    wsRef.current = id;
    try { localStorage.setItem('ws', id); } catch {}
    setMenu(null);
    await refresh();
    setPage((p) => ({ ...p, arg: { k: Date.now() } }));
  };

  if (!d) return null;
  const { C } = pages[page.id];

  return (
    <DataCtx.Provider value={{ ...d, refresh, go, useWs, user, can }}>
      <div className="h-full flex fade-in">
        <aside className="w-60 shrink-0 border-l border-line flex flex-col bg-card/60">
          <div className="relative px-3 pt-4 pb-3">
            <button onClick={() => setMenu(menu === 'ws' ? null : 'ws')} className="w-full flex items-center gap-3 p-2 rounded-box hover:bg-raise/70 transition text-right">
              {d.ws.logo
                ? <img src={d.ws.logo} alt="" className="w-10 h-10 rounded-ctl object-cover shrink-0" />
                : <span className="w-10 h-10 shrink-0 rounded-ctl bg-accent text-accent-ink grid place-items-center"><Cog size={22} /></span>}
              <span className="min-w-0 flex-1">
                <span className="block font-bold leading-tight truncate head">{d.ws.name}</span>
                <span className="block text-[12px] text-muted">{d.workshops.length > 1 ? `ورشة ${d.workshops.findIndex((w) => w.id === d.ws.id) + 1} من ${d.workshops.length}` : 'صيانة الآليات الثقيلة'}</span>
              </span>
              <ChevronDown size={16} className={`text-muted transition ${menu === 'ws' ? 'rotate-180' : ''}`} />
            </button>
            {menu === 'ws' && (
              <div className="absolute z-30 top-full inset-x-3 box !bg-raise p-1.5 pop">
                {d.workshops.map((w) => (
                  <button key={w.id} onClick={() => useWs(w.id)} className="w-full flex items-center gap-2 px-3 h-10 rounded-ctl hover:bg-soft text-right">
                    <Building2 size={16} className="text-muted" /><span className="flex-1 truncate">{w.name}</span>{w.id === d.ws.id && <Check size={16} className="text-accent" />}
                  </button>
                ))}
                {can('base', 2) && <button onClick={() => { setMenu(null); go('base', { k: Date.now(), tab: 'workshops' }); }} className="w-full px-3 h-9 mt-1 border-t border-line text-accent text-[13px] text-right">إدارة الورش</button>}
              </div>
            )}
          </div>
          <nav className="flex-1 px-3 flex flex-col gap-0.5 overflow-auto">
            {Object.entries(pages).filter(([id]) => allowedPage(id)).map(([id, p]) => {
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
          <div className="relative border-t border-line p-3">
            <button onClick={() => setMenu(menu === 'user' ? null : 'user')} className="w-full flex items-center gap-3 p-1.5 rounded-box hover:bg-raise/70 text-right">
              <span className="w-9 h-9 rounded-full grid place-items-center text-white font-bold head shrink-0" style={{ background: user.color || 'var(--accent)' }}>{user.name.trim()[0]}</span>
              <span className="min-w-0 flex-1"><span className="block font-semibold text-[13.5px] truncate">{user.name}</span>
                <span className="block text-[11.5px] text-muted">{ROLES[user.role]?.name || 'مستخدم'} · الإصدار 1.4.0</span></span>
            </button>
            {menu === 'user' && (
              <div className="absolute z-30 bottom-full mb-1 inset-x-3 box !bg-raise p-1.5 pop">
                <button onClick={() => { setMenu(null); setPwd(true); }} className="w-full flex items-center gap-2 px-3 h-10 rounded-ctl hover:bg-soft text-right"><KeyRound size={16} />تغيير كلمة المرور</button>
                <button onClick={logout} className="w-full flex items-center gap-2 px-3 h-10 rounded-ctl hover:bg-soft text-right text-bad"><LogOut size={16} />تسجيل الخروج</button>
              </div>
            )}
          </div>
        </aside>
        <main className="flex-1 min-w-0 overflow-hidden" onClick={() => menu && setMenu(null)}>
          <Suspense fallback={null}>
            <C key={`${page.id}-${d.ws.id}-${page.arg?.k ?? ''}`} arg={page.arg} />
          </Suspense>
        </main>
      </div>
      {pwd && <PasswordForm onClose={() => setPwd(false)} />}
    </DataCtx.Provider>
  );
}

function PasswordForm({ onClose }) {
  const { say } = useUI();
  const [f, setF] = useState({ old: '', new: '', confirm: '' });
  const save = () => {
    if (f.new.length < 4) return say('كلمة المرور الجديدة قصيرة', true);
    if (f.new !== f.confirm) return say('كلمتا المرور غير متطابقتين', true);
    call('password_change', { old: f.old, new: f.new }).then(() => { say('تم تغيير كلمة المرور'); onClose(); }).catch((e) => say(e, true));
  };
  return (
    <Modal title="تغيير كلمة المرور" onClose={onClose} footer={<><button className="btn btn-main" onClick={save}>حفظ</button><button className="btn" onClick={onClose}>إلغاء</button></>}>
      <div className="flex flex-col gap-3">
        {[['old', 'كلمة المرور الحالية'], ['new', 'كلمة المرور الجديدة'], ['confirm', 'تأكيد كلمة المرور الجديدة']].map(([k, l]) => (
          <Field key={k} label={l}><input className="ctl" type="password" value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} /></Field>
        ))}
      </div>
    </Modal>
  );
}
