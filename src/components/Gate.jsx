import { useEffect, useState } from 'react';
import { Power, UserRound, KeyRound, Building2, ArrowRight, Eye, EyeOff, ShieldCheck } from 'lucide-react';
import { call } from '../lib/api.js';
import { phonesText } from './ui.jsx';
import { ROLES } from '../lib/perms.js';
import { MONTHS } from './DateInput.jsx';

const DAYS = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];

/** المحرك المتحرك: ثلاثة مكابس تعمل بالتتابع حول عمود مرفقي يدور */
export function Engine({ size = 150, run = true }) {
  return (
    <svg viewBox="0 0 160 140" width={size} height={size * 0.875} className={run ? 'engine-run' : ''}>
      <rect x="22" y="18" width="116" height="74" rx="10" fill="var(--accent)" opacity=".14" />
      {[38, 70, 102].map((x, i) => (
        <g key={x}>
          <rect x={x} y="22" width="20" height="62" rx="4" fill="var(--card)" stroke="var(--accent)" strokeWidth="2" />
          <g className="piston" style={{ animationDelay: `${i * -0.33}s` }}>
            <rect x={x + 2} y="28" width="16" height="16" rx="3" fill="var(--accent)" />
            <rect x={x + 8} y="42" width="4" height="34" rx="2" fill="var(--accent)" opacity=".7" />
          </g>
        </g>
      ))}
      <g className="crank" style={{ transformOrigin: '80px 108px' }}>
        <circle cx="80" cy="108" r="20" fill="none" stroke="var(--accent)" strokeWidth="4" strokeDasharray="10 6" />
        <circle cx="80" cy="108" r="6" fill="var(--accent)" />
      </g>
      <rect x="14" y="92" width="132" height="6" rx="3" fill="var(--ink)" opacity=".18" />
    </svg>
  );
}

export function Splash({ done }) {
  const [out, setOut] = useState(false);
  useEffect(() => {
    call('app_ready').catch(() => {});
    const a = setTimeout(() => setOut(true), 1700);
    const b = setTimeout(done, 2100);
    return () => { clearTimeout(a); clearTimeout(b); };
  }, [done]);
  return (
    <div className={`gate-bg h-full grid place-items-center transition-opacity duration-400 ${out ? 'opacity-0' : ''}`}>
      <div className="flex flex-col items-center text-center fade-in">
        <Engine size={170} />
        <h1 className="text-[40px] font-extrabold mt-4 head tracking-tight">ورشة الديزل</h1>
        <p className="text-muted mt-1">إدارة صيانة الآليات والمعدات الثقيلة وقطع غيارها</p>
        <div className="w-64 h-1.5 rounded-full bg-line mt-8 overflow-hidden"><div className="h-full bg-accent rounded-full splash-bar" /></div>
        <span className="text-[12px] text-muted mt-3 num">الإصدار 1.11.0</span>
      </div>
    </div>
  );
}

function Clock() {
  const [n, setN] = useState(new Date());
  useEffect(() => { const t = setInterval(() => setN(new Date()), 30000); return () => clearInterval(t); }, []);
  const h = n.getHours();
  return (
    <div>
      <div className="text-[54px] font-extrabold num leading-none head text-right" dir="ltr">{String(h).padStart(2, '0')}:{String(n.getMinutes()).padStart(2, '0')}</div>
      <div className="mt-2 opacity-90">{DAYS[n.getDay()]} {n.getDate()} {MONTHS[n.getMonth()]} {n.getFullYear()}</div>
      <div className="mt-6 text-[22px] font-bold">{h < 12 ? 'صباح الخير' : 'مساء الخير'}</div>
    </div>
  );
}

/** شاشة الدخول: اختيار الحساب ثم إدارة المحرك بكلمة المرور */
export function Login({ onLogin }) {
  const [st, setSt] = useState(null);
  const [user, setUser] = useState(null);
  const [pass, setPass] = useState('');
  const [show, setShow] = useState(false);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [setup, setSetup] = useState({ name: '', username: 'admin', password: '', confirm: '' });
  useEffect(() => { call('auth_state').then((x) => { setSt(x); if (x.users.length === 1) setUser(x.users[0]); }); }, []);
  if (!st) return <div className="gate-bg h-full" />;

  const fail = (e) => { setErr(String(e)); setBusy(false); };
  const go = (e) => {
    e?.preventDefault();
    if (busy) return;
    setErr(''); setBusy(true);
    if (st.needs_setup) {
      if (!setup.name.trim() || !setup.username.trim()) return fail('اكتب الاسم واسم المستخدم');
      if (setup.password.length < 4) return fail('كلمة المرور يجب أن تكون 4 أحرف على الأقل');
      if (setup.password !== setup.confirm) return fail('كلمتا المرور غير متطابقتين');
      return call('auth_setup', { name: setup.name, username: setup.username, password: setup.password }).then(onLogin).catch(fail);
    }
    if (!user?.username) return fail('اختر حسابك أولاً');
    call('login', { username: user.username, password: pass }).then((u) => setTimeout(() => onLogin(u), 450)).catch((x) => { fail(x); setPass(''); });
  };

  return (
    <div className="h-full flex fade-in">
      <aside className="w-[42%] gate-brand text-white p-12 flex flex-col justify-between relative overflow-hidden">
        <div className="flex items-center gap-3 relative">
          <span className="w-12 h-12 rounded-box bg-white/15 grid place-items-center backdrop-blur"><Power size={24} /></span>
          <div><div className="font-extrabold text-[20px] head">ورشة الديزل</div><div className="text-[13px] opacity-80">إدارة صيانة الآليات الثقيلة</div></div>
        </div>
        <div className="relative"><Clock /></div>
        <p className="relative text-[13.5px] opacity-80 max-w-sm">اختر حسابك واكتب كلمة المرور ثم اضغط زر التشغيل للدخول إلى ورشتك.</p>
        <div className="absolute -left-24 -bottom-24 opacity-[.13] scale-[2.4] origin-bottom-left pointer-events-none"><Engine size={260} run={busy} /></div>
      </aside>

      <main className="flex-1 grid place-items-center p-10 bg-bg">
        <form onSubmit={go} className={`w-full max-w-lg ${err ? 'shake' : ''}`} key={err}>
          {st.needs_setup ? (
            <>
              <div className="flex items-center gap-3 mb-2"><ShieldCheck className="text-accent" size={28} /><h1 className="text-[26px] font-bold">إنشاء حساب مدير النظام</h1></div>
              <p className="text-muted mb-6">هذا أول تشغيل للبرنامج. أنشئ حساب المدير، وبعدها يمكنك إضافة المستخدمين وتحديد صلاحياتهم.</p>
              <div className="grid grid-cols-2 gap-3">
                {[['name', 'الاسم الكامل', 'text', 2], ['username', 'اسم المستخدم', 'text', 2], ['password', 'كلمة المرور', 'password', 1], ['confirm', 'تأكيد كلمة المرور', 'password', 1]].map(([k, l, t, span]) => (
                  <label key={k} className={span === 2 ? 'col-span-2' : ''}><span className="lbl">{l}</span>
                    <input className="ctl !h-11" type={t} value={setup[k]} autoFocus={k === 'name'} onChange={(e) => setSetup({ ...setup, [k]: e.target.value })} /></label>
                ))}
              </div>
            </>
          ) : (
            <>
              <h1 className="text-[26px] font-bold mb-1">تسجيل الدخول</h1>
              <p className="text-muted mb-6">من يعمل الآن؟</p>
              <div className="grid grid-cols-3 gap-3 mb-6 max-h-72 overflow-auto p-1">
                {st.users.map((u) => {
                  const on = user?.id === u.id;
                  return (
                    <button type="button" key={u.id} onClick={() => { setUser(u); setErr(''); setPass(''); }}
                      className={`box !shadow-none p-4 flex flex-col items-center gap-2 transition ${on ? '!border-accent !bg-soft scale-[1.02]' : 'hover:!border-accent/50'}`}>
                      <span className="w-14 h-14 rounded-full grid place-items-center text-white text-[22px] font-bold head shadow" style={{ background: u.color || 'var(--accent)' }}>{u.name.trim()[0]}</span>
                      <span className="font-semibold text-[14px] truncate max-w-full">{u.name}</span>
                      <span className="text-[11.5px] text-muted">{ROLES[u.role]?.name || 'مستخدم'}</span>
                    </button>
                  );
                })}
              </div>
              {user && (
                <div className="flex items-center gap-4 pop">
                  <label className="flex-1"><span className="lbl">كلمة مرور {user.name}</span>
                    <span className="relative block">
                      <KeyRound size={17} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted" />
                      <input className="ctl !h-12 pr-10 pl-10 text-[16px]" type={show ? 'text' : 'password'} autoFocus value={pass} onChange={(e) => setPass(e.target.value)} />
                      <button type="button" className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" onClick={() => setShow(!show)}>{show ? <EyeOff size={17} /> : <Eye size={17} />}</button>
                    </span>
                  </label>
                </div>
              )}
            </>
          )}
          {err && <p className="text-bad mt-4 font-medium">{err}</p>}
          <div className="flex items-center gap-5 mt-7">
            <button type="submit" className={`ignite ${busy ? 'on' : ''}`} title="تشغيل" disabled={!st.needs_setup && !user}>
              <Power size={30} strokeWidth={2.4} />
            </button>
            <div className="text-[13px] text-muted leading-relaxed">{st.needs_setup ? 'إنشاء الحساب والدخول' : <>اضغط <b className="text-ink">زر التشغيل</b> أو <span className="num">Enter</span> للدخول</>}</div>
          </div>
        </form>
      </main>
    </div>
  );
}

/** بعد الدخول: اختيار الورشة التي سيبدأ العمل منها */
export function WorkshopPick({ user, list, onPick, onBack }) {
  return (
    <div className="h-full gate-bg overflow-auto">
      <div className="max-w-5xl mx-auto px-10 py-14 fade-in">
        <button className="btn btn-ghost btn-sm mb-6" onClick={onBack}><ArrowRight size={16} />تبديل الحساب</button>
        <div className="flex items-center gap-4 mb-8">
          <span className="w-14 h-14 rounded-full grid place-items-center text-white text-[22px] font-bold head" style={{ background: user.color || 'var(--accent)' }}>{user.name.trim()[0]}</span>
          <div><h1 className="text-[26px] font-bold">أهلاً {user.name}</h1><p className="text-muted">اختر الورشة التي تريد العمل عليها</p></div>
        </div>
        {list.length === 0 && <div className="box p-10 text-center text-muted">لا توجد ورشة مسموح لك بالدخول إليها. راجع مدير النظام.</div>}
        <div className="grid grid-cols-[repeat(auto-fill,minmax(280px,1fr))] gap-4">
          {list.map((w, i) => (
            <button key={w.id} onClick={() => onPick(w.id)} style={{ animationDelay: `${i * 60}ms` }}
              className="box p-5 text-right flex flex-col gap-3 transition hover:!border-accent hover:-translate-y-1 group fade-in">
              <div className="flex items-center gap-3">
                {w.logo ? <img src={w.logo} alt="" className="w-14 h-14 rounded-box object-cover" /> : <span className="w-14 h-14 rounded-box bg-soft text-accent grid place-items-center"><Building2 size={26} /></span>}
                <div className="min-w-0"><div className="font-bold text-[16px] group-hover:text-accent truncate">{w.name}</div><div className="text-[12.5px] text-muted truncate">{w.address || '—'}</div></div>
              </div>
              <div className="text-[12.5px] text-muted num" dir="ltr" style={{ textAlign: 'right' }}>{phonesText(w.phone) || '—'}</div>
              <div className="flex gap-2 text-[12px]">
                <span className="tag bg-raise border border-line">{w.jobs} أمر صيانة</span><span className="tag bg-raise border border-line">{w.invoices} فاتورة</span>
              </div>
              <span className="text-accent font-semibold text-[13.5px] mt-1 flex items-center gap-1">الدخول إلى الورشة<UserRound size={0} /></span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
