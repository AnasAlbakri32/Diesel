import { createContext, lazy, Suspense, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { LayoutGrid, Truck, Cog, Wrench, ReceiptText, FileSpreadsheet, Database, Settings, HardHat, Palette, ChevronDown, Check, Building2, Wallet, Users, LogOut, KeyRound, ScrollText, PanelRightClose, PanelRightOpen, Boxes } from 'lucide-react';
import { UIProvider, phonesText, Modal, Field, useUI } from './components/ui.jsx';
import { Splash, Login, WorkshopPick } from './components/Gate.jsx';
import { call } from './lib/api.js';
import { makeCan, allowedWorkshops, applyGate, ROLES } from './lib/perms.js';
import { applyTheme, savedTheme } from './lib/theme.js';
import { Engine } from './components/Gate.jsx';
import { warm } from './lib/flat.js';
import { activeDesign } from './lib/designs.js';

/** حجم العرض: تلقائي حسب شاشة الجهاز أو نسبة محفوظة */
export const savedZoom = () => { try { return localStorage.getItem('zoom') || 'auto'; } catch { return 'auto'; } };
export const fitScreen = (z = savedZoom()) => call('ui_zoom', { z: z === 'auto' ? null : +z }).catch(() => {});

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
  machineParts: { label: 'قطع الآليات', icon: Boxes, mod: 'parts', C: lazy(() => import('./pages/MachineParts.jsx')) },
  statements: { label: 'الكشوفات', icon: ScrollText, C: lazy(() => import('./pages/Statements.jsx')) },
  designer: { label: 'تصميم الفواتير', icon: Palette, C: lazy(() => import('./pages/Designer.jsx')), min: 2 },
  base: { label: 'البيانات الأساسية', icon: Database, C: lazy(() => import('./pages/BaseData.jsx')) },
  settings: { label: 'الإعدادات', icon: Settings, C: lazy(() => import('./pages/SettingsPage.jsx')), min: 2 },
  users: { label: 'المستخدمون', icon: Users, C: lazy(() => import('./pages/Users.jsx')), admin: true },
};

// تصنيف أقسام القائمة الجانبية
const GROUPS = [
  ['', ['home']],
  ['العمليات اليومية', ['jobs', 'sales', 'statements']],
  ['السجلات', ['machines', 'parts', 'machineParts', 'base']],
  ['المالية والتقارير', ['workers', 'expenses', 'reports']],
  ['النظام', ['designer', 'settings', 'users']],
];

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
  useEffect(() => { fitScreen(); }, []);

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
  const [opening, setOpening] = useState(true);
  const wsRef = useRef(savedWs());
  // القائمة الجانبية: مصغرة (أيقونات فقط) أو كاملة، والمجموعات المطوية تُحفظ للمستخدم
  const [mini, setMini] = useState(() => { try { return localStorage.getItem('side-mini') === '1'; } catch { return false; } });
  const [fold, setFold] = useState(() => { try { return JSON.parse(localStorage.getItem('side-fold')) || []; } catch { return []; } });
  const toggleMini = () => setMini((m) => { try { localStorage.setItem('side-mini', m ? '0' : '1'); } catch {} return !m; });
  const toggleFold = (g) => setFold((f) => { const n = f.includes(g) ? f.filter((x) => x !== g) : [...f, g]; try { localStorage.setItem('side-fold', JSON.stringify(n)); } catch {} return n; });
  useEffect(() => {
    const k = (e) => { if (e.ctrlKey && e.key.toLowerCase() === 'b') { e.preventDefault(); toggleMini(); } };
    addEventListener('keydown', k); return () => removeEventListener('keydown', k);
  }, []);

  const refresh = useCallback(async () => {
    const all = await call('workshops_list');
    const allowed = allowedWorkshops(user, all);
    if (!allowed.some((w) => w.id === wsRef.current)) wsRef.current = allowed[0]?.id ?? 1;
    const wid = await call('workshop_use', { id: wsRef.current });
    wsRef.current = wid;
    const [types, cats, customers, raw, dz] = await Promise.all([
      call('lookup_list', { table: 'machine_types' }), call('lookup_list', { table: 'part_categories' }), call('customers_list', { f: {} }), call('settings_get'), call('designs_get'),
    ]);
    const ws = all.find((w) => w.id === wid) ?? all[0];
    // كل ورشة بمظهرها الخاص
    let th = null; try { th = JSON.parse(ws.theme); } catch {}
    await applyTheme(th || savedTheme());
    // بيانات الورشة الحالية تُدمج مع الإعدادات لتظهر في الترويسة والمطبوعات
    const settings = { ...raw, company: ws.name, phone: phonesText(ws.phone), phones: ws.phone, address: ws.address, manager: ws.manager, tax_no: ws.tax_no,
      logo: ws.logo, tax_id_front: ws.tax_id_front, tax_id_back: ws.tax_id_back, print_note: ws.print_note, designs: dz?.designs, design_active: dz?.design_id };
    setD({ types, cats, customers, settings, workshops: allowed, allWorkshops: all, ws });
    // تجهيز صور المطبوعات مسبقاً في الخلفية لتكون الطباعة فورية
    setTimeout(() => warm(settings, activeDesign(settings)).catch(() => {}), 1500);
  }, [user]);
  useEffect(() => { refresh(); }, [refresh]);
  useEffect(() => { if (d && opening) { const t = setTimeout(() => setOpening(false), 1300); return () => clearTimeout(t); } }, [d, opening]);

  const allowedPage = (id) => (pages[id].admin ? user.role === 'admin' : can(pages[id].mod ?? id, pages[id].min ?? 1));
  const go = (id, arg) => setPage(allowedPage(id) ? { id, arg } : { id: 'home' });
  useEffect(() => { applyGate(can, page.id); }, [can, page.id]);

  // الانتقال إلى ورشة أخرى يفتحها كأنها برنامج مستقل: شاشة افتتاح ثم الرئيسية
  const useWs = async (id) => {
    wsRef.current = id;
    try { localStorage.setItem('ws', id); } catch {}
    setMenu(null); setOpening(true);
    await refresh();
    setPage({ id: 'home', arg: { k: Date.now() } });
  };

  if (!d) return null;
  if (opening) return <WorkshopOpening ws={d.ws} />;
  const { C } = pages[page.id];

  return (
    <DataCtx.Provider value={{ ...d, refresh, go, useWs, user, can }}>
      <div className="h-full flex fade-in">
        <aside className="side shrink-0 border-l border-line flex flex-col transition-[width] duration-200" style={mini ? { width: 64 } : undefined}>
          <div className="relative px-2 pt-2.5 pb-2">
            <button onClick={() => setMenu(menu === 'ws' ? null : 'ws')} title={d.ws.name} className={`w-full flex items-center gap-3 p-2 rounded-box side-hover transition text-right ${mini ? 'justify-center !p-1' : ''}`}>
              {d.ws.logo
                ? <img src={d.ws.logo} alt="" className="w-10 h-10 rounded-ctl object-cover shrink-0" />
                : <span className="w-10 h-10 shrink-0 rounded-ctl bg-accent text-accent-ink grid place-items-center"><Cog size={22} /></span>}
              {!mini && <>
                <span className="min-w-0 flex-1">
                  <span className="block font-bold leading-tight truncate head">{d.ws.name}</span>
                  <span className="block text-[12px] text-muted">{d.workshops.length > 1 ? `ورشة ${d.workshops.findIndex((w) => w.id === d.ws.id) + 1} من ${d.workshops.length}` : 'صيانة الآليات الثقيلة'}</span>
                </span>
                <ChevronDown size={16} className={`text-muted transition ${menu === 'ws' ? 'rotate-180' : ''}`} />
              </>}
            </button>
            {menu === 'ws' && (
              <div className={`absolute z-30 top-full box !bg-raise p-1.5 pop ${mini ? 'right-2 w-60' : 'inset-x-3'}`}>
                {d.workshops.map((w) => (
                  <button key={w.id} onClick={() => useWs(w.id)} className="w-full flex items-center gap-2 px-3 h-10 rounded-ctl hover:bg-soft text-right">
                    <Building2 size={16} className="text-muted" /><span className="flex-1 truncate">{w.name}</span>{w.id === d.ws.id && <Check size={16} className="text-accent" />}
                  </button>
                ))}
                {can('settings', 2) && <button onClick={() => { setMenu(null); go('settings', { k: Date.now(), tab: 'workshops' }); }} className="w-full px-3 h-9 mt-1 border-t border-line text-accent text-[13px] text-right">إدارة الورش</button>}
              </div>
            )}
          </div>
          <nav className="flex-1 px-2 flex flex-col gap-px overflow-auto pb-2">
            {GROUPS.map(([g, ids]) => {
              const list = ids.filter((id) => pages[id] && allowedPage(id));
              if (!list.length) return null;
              const shut = g && fold.includes(g) && !list.includes(page.id);
              return (
                <div key={g || 'top'} className="flex flex-col gap-px">
                  {g && (mini ? <span className="h-px bg-line mx-2 my-2" /> : (
                    <button onClick={() => toggleFold(g)} className="flex items-center gap-1 px-3 pt-3 pb-1 text-[11.5px] font-semibold text-muted hover:text-ink tracking-wide">
                      <span className="flex-1 text-right">{g}</span><ChevronDown size={13} className={`transition ${shut ? 'rotate-90' : ''}`} />
                    </button>
                  ))}
                  {!shut && list.map((id) => {
                    const p = pages[id];
                    const on = page.id === id;
                    return (
                      <button key={id} onClick={() => go(id)} title={mini ? p.label : undefined}
                        className={`relative flex items-center gap-2.5 h-[34px] shrink-0 rounded-ctl text-right text-[13.5px] transition ${mini ? 'justify-center px-0' : 'px-3'}
                          ${on ? 'bg-accent/15 text-accent font-bold shadow-sm ring-1 ring-accent/25' : 'opacity-80 hover:opacity-100 side-hover'}`}>
                        {on && <span className="absolute right-0 top-1.5 bottom-1.5 w-[4px] rounded-full bg-accent" />}
                        <p.icon size={18} strokeWidth={on ? 2.2 : 1.7} className={on ? 'text-accent' : ''} />
                        {!mini && p.label}
                      </button>
                    );
                  })}
                </div>
              );
            })}
          </nav>
          <div className="relative border-t border-line p-2 flex flex-col gap-1">
            <button onClick={() => setMenu(menu === 'user' ? null : 'user')} title={user.name} className={`w-full flex items-center gap-3 p-1.5 rounded-box side-hover text-right ${mini ? 'justify-center' : ''}`}>
              <span className="w-9 h-9 rounded-full grid place-items-center text-white font-bold head shrink-0" style={{ background: user.color || 'var(--accent)' }}>{user.name.trim()[0]}</span>
              {!mini && <span className="min-w-0 flex-1"><span className="block font-semibold text-[13.5px] truncate">{user.name}</span>
                <span className="block text-[11.5px] text-muted">{ROLES[user.role]?.name || 'مستخدم'} · الإصدار 1.12.0</span></span>}
            </button>
            <button onClick={toggleMini} title={mini ? 'فتح القائمة (Ctrl+B)' : 'غلق القائمة (Ctrl+B)'} className={`flex items-center gap-2 h-8 rounded-ctl side-hover text-[12.5px] opacity-75 hover:opacity-100 ${mini ? 'justify-center' : 'px-3'}`}>
              {mini ? <PanelRightOpen size={17} /> : <><PanelRightClose size={17} />غلق القائمة</>}
            </button>
            {menu === 'user' && (
              <div className={`absolute z-30 bottom-full mb-1 box !bg-raise p-1.5 pop ${mini ? 'right-2 w-56' : 'inset-x-3'}`}>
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

function WorkshopOpening({ ws }) {
  return (
    <div className="gate-bg h-full grid place-items-center">
      <div className="flex flex-col items-center text-center fade-in">
        {ws.logo
          ? <img src={ws.logo} alt="" className="w-28 h-28 rounded-[28px] object-cover shadow-xl pop" />
          : <span className="w-28 h-28 rounded-[28px] bg-accent text-accent-ink grid place-items-center shadow-xl pop"><Building2 size={52} /></span>}
        <h1 className="text-[34px] font-extrabold mt-6 head">{ws.name}</h1>
        <p className="text-muted mt-1">{[ws.address, phonesText(ws.phone)].filter(Boolean).join(' — ')}</p>
        <div className="mt-8 opacity-80"><Engine size={70} /></div>
        <span className="text-[13px] text-muted mt-2">جارٍ فتح الورشة…</span>
      </div>
    </div>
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
    <Modal title="تغيير كلمة المرور" onClose={onClose} footer={<><button className="btn btn-main" onClick={save}>حفظ</button><button className="btn btn-x" onClick={onClose}>إلغاء</button></>}>
      <div className="flex flex-col gap-3">
        {[['old', 'كلمة المرور الحالية'], ['new', 'كلمة المرور الجديدة'], ['confirm', 'تأكيد كلمة المرور الجديدة']].map(([k, l]) => (
          <Field key={k} label={l}><input className="ctl" type="password" value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} /></Field>
        ))}
      </div>
    </Modal>
  );
}
