import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { X, Search, AlertTriangle, CheckCircle2, Plus, Minus } from 'lucide-react';
import { call } from '../lib/api.js';
import DateInput from './DateInput.jsx';

let shown = false;

export function Page({ title, sub, actions, children }) {
  useEffect(() => { if (!shown) { shown = true; setTimeout(() => call('app_ready').catch(() => {})); } }, []);
  return (
    <div className="h-full flex flex-col fade-in">
      <header className="flex items-center justify-between gap-4 pt-3.5 pb-2.5" style={{ paddingInline: 'var(--gap, 20px)' }}>
        <div className="min-w-0">
          <h1 className="text-[19px] leading-tight">{title}</h1>
          {sub && <p className="text-muted text-[12.5px] mt-0.5 truncate">{sub}</p>}
        </div>
        <div className="flex items-center gap-1.5 shrink-0">{actions}</div>
      </header>
      <div className="flex-1 min-h-0 pb-4 flex flex-col gap-2.5" style={{ paddingInline: 'var(--gap, 20px)' }}>{children}</div>
    </div>
  );
}

export function Field({ label, children, className = '' }) {
  return <label className={className}><span className="lbl">{label}</span>{children}</label>;
}

// حقول التاريخ تستخدم الرزنامة العربية تلقائياً
export const Input = (p) => (p.type === 'date'
  ? <DateInput value={p.value} onChange={p.onChange} />
  : <input className="ctl" {...p} value={p.value ?? ''} />);
export const Area = (p) => <textarea className="ctl" rows={3} {...p} value={p.value ?? ''} />;

export function Select({ items = [], empty, ...p }) {
  return (
    <select className="ctl" {...p} value={p.value ?? ''}>
      {empty !== undefined && <option value="">{empty}</option>}
      {items.map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}
    </select>
  );
}

/** عدة أرقام هواتف تُحفظ في حقل واحد، رقم في كل سطر */
export const phonesOf = (v) => (v || '').split(/\n|،|,/).map((x) => x.trim()).filter(Boolean);
export const phonesText = (v, sep = ' - ') => phonesOf(v).join(sep);

export function Phones({ value, onChange }) {
  const list = phonesOf(value);
  const rows = list.length ? list : [''];
  const set = (i, v) => onChange(rows.map((x, j) => (j === i ? v : x)).join('\n'));
  return (
    <div className="flex flex-col gap-1.5">
      {rows.map((p, i) => (
        <div key={i} className="flex gap-1.5">
          <input className="ctl num" dir="ltr" style={{ textAlign: 'right' }} value={p} onChange={(e) => set(i, e.target.value)} placeholder="07xx xxx xxxx" />
          {i === rows.length - 1
            ? <button type="button" className="btn btn-sm !h-[38px] !px-2.5" title="إضافة رقم" onClick={() => onChange([...rows, ''].join('\n'))}><Plus size={15} /></button>
            : <button type="button" className="btn btn-sm btn-ghost !h-[38px] !px-2.5 text-bad" title="حذف الرقم" onClick={() => onChange(rows.filter((_, j) => j !== i).join('\n'))}><Minus size={15} /></button>}
        </div>
      ))}
    </div>
  );
}

export function SearchBox({ value, onChange, placeholder = 'بحث…' }) {
  return (
    <div className="relative w-64">
      <Search size={16} className="absolute top-1/2 -translate-y-1/2 right-3 text-muted" />
      <input className="ctl pr-9" placeholder={placeholder} value={value} onChange={(e) => onChange(e.target.value)} />
    </div>
  );
}

export function Modal({ title, onClose, children, footer, wide, xl }) {
  useEffect(() => {
    const k = (e) => e.key === 'Escape' && onClose();
    addEventListener('keydown', k);
    return () => removeEventListener('keydown', k);
  }, [onClose]);
  return createPortal(
    <div className="fixed inset-0 z-40 bg-black/30 backdrop-blur-[2px] flex items-center justify-center p-4" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={`box !bg-bg pop flex flex-col max-h-full w-full ${xl ? 'max-w-[1400px] h-full' : wide ? 'max-w-5xl' : 'max-w-xl'}`}>
        <div className="flex items-center justify-between px-5 py-3 border-b border-line">
          <h2 className="text-[17px] font-bold">{title}</h2>
          <button className="btn btn-ghost btn-sm !px-2" onClick={onClose} aria-label="إغلاق"><X size={18} /></button>
        </div>
        <div className={`overflow-auto p-5 ${xl ? 'flex-1 min-h-0 flex flex-col' : ''}`}>{children}</div>
        {footer && <div className="flex items-center justify-start gap-2 px-5 py-3 border-t border-line">{footer}</div>}
      </div>
    </div>,
    document.body,
  );
}

export function Empty({ icon: I, text, action }) {
  return (
    <div className="flex flex-col items-center justify-center text-center py-16 gap-3 text-muted">
      {I && <span className="w-14 h-14 rounded-full bg-soft text-accent grid place-items-center"><I size={26} strokeWidth={1.6} /></span>}
      <p>{text}</p>
      {action}
    </div>
  );
}

export function Stat({ icon: I, label, value, hint, tone = 'accent' }) {
  return (
    <div className="box px-4 py-3 flex items-start gap-3">
      <span className="w-10 h-10 shrink-0 rounded-ctl grid place-items-center" style={{ color: `var(--${tone})`, background: `color-mix(in srgb, var(--${tone}) 13%, transparent)` }}>
        <I size={21} strokeWidth={1.8} />
      </span>
      <div className="min-w-0">
        <div className="text-muted text-[13px]">{label}</div>
        <div className="text-[20px] font-bold num leading-snug head">{value}</div>
        {hint && <div className="text-muted text-[12px]">{hint}</div>}
      </div>
    </div>
  );
}

export function Tabs({ items, value, onChange }) {
  return (
    <div className="inline-flex p-1 gap-1 rounded-ctl bg-card border border-line">
      {items.map(([k, l]) => (
        <button key={k} onClick={() => onChange(k)}
          className={`px-4 h-8 rounded-[calc(var(--r-ctl)-3px)] text-[13.5px] font-medium transition ${value === k ? 'bg-raise shadow-sm text-ink' : 'text-muted hover:text-ink'}`}>{l}</button>
      ))}
    </div>
  );
}

/* ---------- رسائل التنبيه والتأكيد ---------- */

const Ctx = createContext(null);
export const useUI = () => useContext(Ctx);

export function UIProvider({ children }) {
  const [toast, setToast] = useState(null);
  const [ask, setAsk] = useState(null);
  const say = useCallback((text, bad) => {
    setToast({ text: String(text), bad, k: Date.now() });
    setTimeout(() => setToast((t) => (t && Date.now() - t.k >= 3200 ? null : t)), 3300);
  }, []);
  const confirm = useCallback((text) => new Promise((res) => setAsk({ text, res })), []);
  const close = (v) => { ask.res(v); setAsk(null); };
  return (
    <Ctx.Provider value={{ say, confirm }}>
      {children}
      {toast && (
        <div key={toast.k} className="fixed bottom-6 left-6 z-50 pop box !bg-raise px-4 py-3 flex items-center gap-3 max-w-md">
          {toast.bad ? <AlertTriangle size={18} className="text-bad shrink-0" /> : <CheckCircle2 size={18} className="text-good shrink-0" />}
          <span>{toast.text}</span>
        </div>
      )}
      {ask && (
        <Modal title="تأكيد" onClose={() => close(false)}
          footer={<><button className="btn btn-main !bg-bad" onClick={() => close(true)}>نعم، متابعة</button><button className="btn btn-x" onClick={() => close(false)}>تراجع</button></>}>
          <p>{ask.text}</p>
        </Modal>
      )}
    </Ctx.Provider>
  );
}

/** تحميل بيانات مع إعادة التحميل عند تغيّر المدخلات */
export function useLoad(fn, deps) {
  const [data, setData] = useState(null);
  const { say } = useUI();
  const reload = useCallback(() => fn().then((d) => { setData(d); return d; }).catch((e) => say(e, true)), deps); // eslint-disable-line
  useEffect(() => { reload(); }, [reload]);
  return [data, reload];
}
