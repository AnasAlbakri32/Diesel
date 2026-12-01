import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { CalendarDays, ChevronRight, ChevronLeft } from 'lucide-react';

export const MONTHS = ['كانون الثاني', 'شباط', 'آذار', 'نيسان', 'أيار', 'حزيران', 'تموز', 'آب', 'أيلول', 'تشرين الأول', 'تشرين الثاني', 'كانون الأول'];
const DAYS = ['السبت', 'الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة'];
const pad = (n) => String(n).padStart(2, '0');
const iso = (y, m, d) => `${y}-${pad(m)}-${pad(d)}`;
const parts = (v) => { const [y, m, d] = (v || '').split('-'); return { y: y || '', m: m || '', d: d || '' }; };
const todayIso = () => new Date().toLocaleDateString('en-CA');

/**
 * حقل تاريخ عربي: يُكتب ويُعرض من اليمين إلى اليسار (اليوم ثم الشهر ثم السنة)
 * مع رزنامة بأسماء الأشهر العراقية تبدأ بيوم السبت. القيمة تُحفظ بصيغة yyyy-mm-dd.
 */
export default function DateInput({ value, onChange, className = '' }) {
  const [seg, setSeg] = useState(parts(value));
  const [open, setOpen] = useState(false);
  const box = useRef();
  const refs = [useRef(), useRef(), useRef()];
  useEffect(() => setSeg(parts(value)), [value]);

  const emit = (n) => {
    setSeg(n);
    const ok = n.y.length === 4 && +n.m >= 1 && +n.m <= 12 && +n.d >= 1 && +n.d <= new Date(+n.y, +n.m, 0).getDate();
    if (ok) onChange?.({ target: { value: iso(+n.y, +n.m, +n.d) } });
    else if (!n.y && !n.m && !n.d) onChange?.({ target: { value: '' } });
  };
  const type = (k, i, max) => (e) => {
    const v = e.target.value.replace(/\D/g, '').slice(0, max);
    emit({ ...seg, [k]: v });
    if (v.length === max && i < 2) refs[i + 1].current?.select();
  };
  const key = (i) => (e) => {
    if (e.key === 'Backspace' && !e.target.value && i > 0) refs[i - 1].current?.focus();
    if (e.key === 'ArrowDown' && e.altKey) setOpen(true);
  };
  const fix = (k) => () => seg[k].length === 1 && emit({ ...seg, [k]: pad(seg[k]) });
  const cell = 'bg-transparent outline-none text-center num p-0';

  return (
    <div ref={box} className={`ctl flex items-center gap-0.5 !px-2 ${className}`} dir="rtl" onClick={(e) => e.target === e.currentTarget && refs[0].current?.focus()}>
      <input ref={refs[0]} className={`${cell} w-[2.2ch]`} placeholder="يي" value={seg.d} onChange={type('d', 0, 2)} onKeyDown={key(0)} onBlur={fix('d')} onFocus={(e) => e.target.select()} inputMode="numeric" />
      <span className="text-muted">/</span>
      <input ref={refs[1]} className={`${cell} w-[2.2ch]`} placeholder="شش" value={seg.m} onChange={type('m', 1, 2)} onKeyDown={key(1)} onBlur={fix('m')} onFocus={(e) => e.target.select()} inputMode="numeric" />
      <span className="text-muted">/</span>
      <input ref={refs[2]} className={`${cell} w-[4.4ch]`} placeholder="سنة" value={seg.y} onChange={type('y', 2, 4)} onKeyDown={key(2)} onFocus={(e) => e.target.select()} inputMode="numeric" />
      <button type="button" className="mr-auto text-muted hover:text-accent" title="الرزنامة" onClick={() => setOpen(!open)}><CalendarDays size={17} /></button>
      {open && <Calendar anchor={box.current} value={value} onPick={(v) => { onChange?.({ target: { value: v } }); setOpen(false); }} onClose={() => setOpen(false)} />}
    </div>
  );
}

function Calendar({ anchor, value, onPick, onClose }) {
  const base = value ? new Date(value) : new Date();
  const [y, setY] = useState(base.getFullYear());
  const [m, setM] = useState(base.getMonth());
  const [years, setYears] = useState(false);
  const r = anchor.getBoundingClientRect();
  const top = r.bottom + 330 > innerHeight ? r.top - 336 : r.bottom + 6;
  useEffect(() => {
    const k = (e) => e.key === 'Escape' && onClose();
    addEventListener('keydown', k);
    return () => removeEventListener('keydown', k);
  }, [onClose]);

  const first = (new Date(y, m, 1).getDay() + 1) % 7; // السبت = 0
  const count = new Date(y, m + 1, 0).getDate();
  const cells = [...Array(first).fill(null), ...Array.from({ length: count }, (_, i) => i + 1)];
  const go = (n) => { const d = new Date(y, m + n, 1); setY(d.getFullYear()); setM(d.getMonth()); };
  const t = todayIso();

  return createPortal(
    <div className="fixed inset-0 z-[60]" onMouseDown={onClose}>
      <div className="absolute box !bg-raise p-3 w-[300px] pop" dir="rtl" style={{ top, left: Math.max(8, Math.min(r.right - 300, innerWidth - 308)) }} onMouseDown={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between mb-2">
          <button className="btn btn-ghost btn-sm !px-1.5" onClick={() => go(-1)} title="الشهر السابق"><ChevronRight size={17} /></button>
          <button className="font-bold head hover:text-accent" onClick={() => setYears(!years)}>{MONTHS[m]} <span className="num">{y}</span></button>
          <button className="btn btn-ghost btn-sm !px-1.5" onClick={() => go(1)} title="الشهر التالي"><ChevronLeft size={17} /></button>
        </div>
        {years ? (
          <div className="flex flex-col gap-2">
            <div className="grid grid-cols-3 gap-1">{MONTHS.map((n, i) => (
              <button key={n} onClick={() => setM(i)} className={`h-8 rounded-ctl text-[12.5px] ${i === m ? 'bg-accent text-accent-ink' : 'hover:bg-soft'}`}>{n}</button>
            ))}</div>
            <div className="grid grid-cols-4 gap-1 max-h-32 overflow-auto border-t border-line pt-2">{Array.from({ length: 21 }, (_, i) => y - 10 + i).map((n) => (
              <button key={n} onClick={() => setY(n)} className={`h-7 rounded-ctl num text-[12.5px] ${n === y ? 'bg-accent text-accent-ink' : 'hover:bg-soft'}`}>{n}</button>
            ))}</div>
            <button className="btn btn-sm btn-main justify-center" onClick={() => setYears(false)}>تم</button>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-7 text-center text-[11px] text-muted mb-1">{DAYS.map((d) => <span key={d}>{d.replace('ال', '').slice(0, 3)}</span>)}</div>
            <div className="grid grid-cols-7 gap-0.5">
              {cells.map((d, i) => {
                if (!d) return <span key={`e${i}`} />;
                const v = iso(y, m + 1, d);
                const on = v === value, now = v === t, fri = i % 7 === 6;
                return (
                  <button key={v} onClick={() => onPick(v)}
                    className={`h-9 rounded-ctl num text-[13px] transition ${on ? 'bg-accent text-accent-ink font-bold' : now ? 'border border-accent text-accent font-bold' : fri ? 'text-bad hover:bg-soft' : 'hover:bg-soft'}`}>{d}</button>
                );
              })}
            </div>
          </>
        )}
        <div className="flex justify-between mt-2 pt-2 border-t border-line">
          <button className="btn btn-sm" onClick={() => onPick(t)}>اليوم</button>
          <button className="btn btn-sm btn-ghost text-muted" onClick={() => onPick('')}>مسح</button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
