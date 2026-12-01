import { useEffect, useMemo, useState } from 'react';
import { X, RotateCcw, Type, Palette, Image as Img, Ruler, PanelRight, Sparkles, ImagePlus } from 'lucide-react';
import { applyTheme, loadUiFonts, UI_FONTS, COLOR_VARS, PATTERN_NAMES } from '../lib/theme.js';
import { readImage } from '../lib/image.js';

// أنماط ألوان جاهزة يمكن البدء منها ثم تعديلها
const PRESETS = [
  ['أزرق ليلي', { bg: '#0F172A', card: '#16213A', raise: '#1C2A47', line: '#26365A', ink: '#E5ECF6', muted: '#8EA0BC', accent: '#60A5FA', 'accent-ink': '#0B1324', good: '#4ADE80', warn: '#FBBF24', bad: '#F87171' }],
  ['رملي ذهبي', { bg: '#F7F1E5', card: '#EFE6D3', raise: '#FFFBF3', line: '#E0D3B8', ink: '#2B2418', muted: '#7D6E55', accent: '#B8860B', 'accent-ink': '#FFFFFF', good: '#4D7C3A', warn: '#C26D12', bad: '#B23A2A' }],
  ['أخضر زيتي', { bg: '#F3F5F0', card: '#E8ECE2', raise: '#FFFFFF', line: '#D5DCCB', ink: '#1E261A', muted: '#66705C', accent: '#4B6B3A', 'accent-ink': '#FFFFFF', good: '#3F7D3A', warn: '#B07B16', bad: '#B0432F' }],
  ['رمادي صناعي', { bg: '#EDEFF1', card: '#FFFFFF', raise: '#FFFFFF', line: '#D3D8DD', ink: '#1F2933', muted: '#66727F', accent: '#E8590C', 'accent-ink': '#FFFFFF', good: '#2F9E44', warn: '#E67700', bad: '#C92A2A' }],
  ['بنفسجي هادئ', { bg: '#F6F4FA', card: '#EDE9F5', raise: '#FFFFFF', line: '#DDD6EB', ink: '#221C2E', muted: '#736A85', accent: '#6D4AB8', 'accent-ink': '#FFFFFF', good: '#2F855A', warn: '#B7791F', bad: '#C53030' }],
  ['فحمي أحمر', { bg: '#141414', card: '#1D1D1D', raise: '#262626', line: '#333333', ink: '#F0F0F0', muted: '#A0A0A0', accent: '#E5484D', 'accent-ink': '#FFFFFF', good: '#46A758', warn: '#F5A524', bad: '#FF6369' }],
];

const TABS = [['font', Type, 'الخطوط'], ['color', Palette, 'الألوان'], ['wall', Img, 'الخلفية'], ['shape', Ruler, 'الأشكال والمسافات'], ['side', PanelRight, 'القائمة الجانبية']];

const cssVar = (k) => getComputedStyle(document.documentElement).getPropertyValue(`--${k}`).trim();
const toHex = (v) => (/^#[0-9a-f]{6}$/i.test(v) ? v : /^#[0-9a-f]{3}$/i.test(v) ? '#' + v.slice(1).split('').map((c) => c + c).join('') : '#888888');

export default function Appearance({ look, onSave, onClose }) {
  const [tab, setTab] = useState('font');
  useEffect(() => { loadUiFonts(); }, []);
  const [c, setC] = useState(() => ({ ...(look.custom || {}) }));
  const apply = (n) => { setC(n); applyTheme({ ...look, custom: n }); };
  const set = (k, v) => apply({ ...c, [k]: v });
  const setColor = (k, v) => apply({ ...c, colors: { ...(c.colors || {}), [k]: v } });
  // ألوان الهوية الحالية تظهر قيماً ابتدائية لمنتقي الألوان
  const base = useMemo(() => Object.fromEntries(COLOR_VARS.map(([k]) => [k, toHex(cssVar(k))])), [look.theme, look.accent]); // eslint-disable-line
  const color = (k) => c.colors?.[k] || base[k];

  const cancel = () => { applyTheme(look); onClose(); };
  const reset = () => apply({});

  return (
    <div className="fixed inset-y-0 left-0 z-40 w-[400px] box !rounded-none !border-y-0 !border-l-0 !bg-bg flex flex-col pop shadow-2xl">
      <div className="flex items-center gap-2 px-4 py-3 border-b border-line">
        <Sparkles size={18} className="text-accent" />
        <h2 className="text-[16px] flex-1">تخصيص الواجهة</h2>
        <button className="btn btn-ghost btn-sm !px-2" onClick={cancel} aria-label="إغلاق"><X size={18} /></button>
      </div>
      <div className="flex gap-1 px-3 pt-3 flex-wrap">
        {TABS.map(([k, I, l]) => (
          <button key={k} onClick={() => setTab(k)} className={`tag h-8 !px-3 border ${tab === k ? 'bg-accent text-accent-ink border-transparent' : 'border-line text-muted hover:text-ink'}`}><I size={14} />{l}</button>
        ))}
      </div>
      <div className="flex-1 overflow-auto p-4 flex flex-col gap-4">
        {tab === 'font' && <>
          <Group title="خط النصوص">
            <div className="grid grid-cols-2 gap-1.5">{UI_FONTS.map((f) => <FontBtn key={f} f={f} on={c.font === f} onClick={() => set('font', c.font === f ? undefined : f)} />)}</div>
          </Group>
          <Group title="خط العناوين">
            <div className="grid grid-cols-2 gap-1.5">{UI_FONTS.map((f) => <FontBtn key={f} f={f} on={c.head === f} onClick={() => set('head', c.head === f ? undefined : f)} />)}</div>
          </Group>
          <Range label="حجم الخط" unit="px" min={12} max={18} step={0.5} value={c.size ?? 14} onChange={(v) => set('size', v)} />
          <Group title="سماكة العناوين">
            <Seg value={c.headWeight ?? 700} onChange={(v) => set('headWeight', v)} items={[[500, 'متوسط'], [600, 'شبه عريض'], [700, 'عريض'], [800, 'عريض جداً']]} />
          </Group>
        </>}

        {tab === 'color' && <>
          <Group title="أنماط جاهزة">
            <div className="grid grid-cols-3 gap-1.5">
              {PRESETS.map(([n, p]) => (
                <button key={n} onClick={() => apply({ ...c, colors: p })} className="rounded-ctl border border-line p-1.5 text-right hover:border-accent">
                  <div className="h-7 rounded-[6px] flex overflow-hidden mb-1">{['bg', 'card', 'accent', 'good'].map((k) => <span key={k} className="flex-1" style={{ background: p[k] }} />)}</div>
                  <span className="text-[11.5px]">{n}</span>
                </button>
              ))}
            </div>
          </Group>
          <Group title="ألوان الواجهة">
            <div className="grid grid-cols-2 gap-x-3 gap-y-2">
              {COLOR_VARS.map(([k, l]) => (
                <label key={k} className="flex items-center gap-2 text-[12.5px] cursor-pointer">
                  <input type="color" className="w-8 h-8 rounded-ctl border border-line bg-transparent cursor-pointer p-0.5" value={color(k)} onChange={(e) => setColor(k, e.target.value)} />
                  <span className="flex-1">{l}</span>
                  {c.colors?.[k] && <button className="text-muted hover:text-bad" title="إرجاع" onClick={(e) => { e.preventDefault(); const { [k]: _, ...rest } = c.colors; set('colors', rest); }}><RotateCcw size={13} /></button>}
                </label>
              ))}
            </div>
          </Group>
        </>}

        {tab === 'wall' && <>
          <Group title="نوع الخلفية">
            <div className="flex flex-wrap gap-1.5">{PATTERN_NAMES.map(([k, l]) => (
              <button key={k} onClick={() => set('wall', k)} className={`tag h-8 !px-3 border ${(c.wall || 'none') === k ? 'border-accent text-ink bg-soft' : 'border-line text-muted'}`}>{l}</button>))}
            </div>
          </Group>
          {c.wall === 'gradient' && <Group title="ألوان التدرج">
            <div className="flex items-center gap-3">
              {['wallA', 'wallB'].map((k, i) => <input key={k} type="color" className="w-10 h-10 rounded-ctl border border-line p-0.5 cursor-pointer" value={c[k] || (i ? base.card : base.bg)} onChange={(e) => set(k, e.target.value)} />)}
              <div className="flex-1"><Range label="الاتجاه" unit="°" min={0} max={360} step={5} value={c.wallAngle ?? 160} onChange={(v) => set('wallAngle', v)} /></div>
            </div>
          </Group>}
          {c.wall === 'image' && <Group title="صورة الخلفية">
            <label className="relative h-36 rounded-box border border-dashed border-line grid place-items-center cursor-pointer overflow-hidden bg-raise hover:border-accent">
              {c.wallImage ? <img src={c.wallImage} alt="" className="absolute inset-0 w-full h-full object-cover" /> : <span className="flex flex-col items-center gap-1 text-muted text-[13px]"><ImagePlus size={22} />اختر صورة</span>}
              <input type="file" accept="image/*" hidden onChange={(e) => readImage(e.target.files[0], 1600).then((v) => set('wallImage', v)).catch(() => {})} />
            </label>
          </Group>}
          {c.wall && c.wall !== 'none' && <Range label="وضوح الخلفية" unit="%" min={5} max={100} step={5} value={c.wallOp ?? 100} onChange={(v) => set('wallOp', v)} />}
          <p className="text-[12px] text-muted leading-6">تظهر الخلفية خلف الشاشات والقوائم، وتبقى البطاقات والجداول بلونها حتى تبقى البيانات واضحة.</p>
        </>}

        {tab === 'shape' && <>
          <Range label="استدارة الزوايا" unit="px" min={0} max={24} value={c.radius ?? (parseInt(cssVar('r')) || 14)} onChange={(v) => set('radius', v)} />
          <Group title="الظل">
            <Seg value={c.shadow || ''} onChange={(v) => set('shadow', v || undefined)} items={[['', 'حسب الهوية'], ['none', 'بلا'], ['soft', 'خفيف'], ['mid', 'متوسط'], ['deep', 'عميق']]} />
          </Group>
          <Range label="ارتفاع الحقول والأزرار" unit="px" min={28} max={44} value={c.ctl ?? 34} onChange={(v) => set('ctl', v)} />
          <Range label="ارتفاع صفوف الجداول" unit="px" min={1} max={12} value={c.cell ?? 5} onChange={(v) => set('cell', v)} />
          <Range label="هامش الشاشات" unit="px" min={8} max={32} value={c.gap ?? 20} onChange={(v) => set('gap', v)} />
        </>}

        {tab === 'side' && <>
          <Range label="عرض القائمة" unit="px" min={170} max={280} step={2} value={c.side ?? 208} onChange={(v) => set('side', v)} />
          <Group title="لون القائمة">
            <Seg value={c.sideStyle || ''} onChange={(v) => set('sideStyle', v || undefined)} items={[['', 'شفافة'], ['plain', 'بلون الخلفية'], ['accent', 'باللون المميز'], ['ink', 'داكنة']]} />
          </Group>
        </>}
      </div>
      <div className="flex items-center gap-2 px-4 py-3 border-t border-line">
        <button className="can-edit btn btn-main" onClick={() => onSave(c)}>حفظ التخصيص</button>
        <button className="btn" onClick={reset}><RotateCcw size={15} />الافتراضي</button>
        <button className="btn btn-x" onClick={cancel}>إغلاق</button>
      </div>
    </div>
  );
}

function Group({ title, children }) {
  return <div><div className="lbl">{title}</div>{children}</div>;
}

function FontBtn({ f, on, onClick }) {
  return (
    <button onClick={onClick} className={`h-10 px-2.5 rounded-ctl border text-right truncate ${on ? 'border-accent bg-soft' : 'border-line hover:border-muted'}`} style={{ fontFamily: `"${f}"` }}>
      أبجد هوز <span className="text-[11px] text-muted" dir="ltr">{f}</span>
    </button>
  );
}

function Range({ label, unit, min, max, step = 1, value, onChange }) {
  return (
    <label className="block">
      <span className="lbl flex justify-between"><span>{label}</span><span className="num">{value}{unit}</span></span>
      <input type="range" className="w-full accent-[var(--accent)]" min={min} max={max} step={step} value={value} onChange={(e) => onChange(+e.target.value)} />
    </label>
  );
}

function Seg({ value, onChange, items }) {
  return (
    <div className="flex flex-wrap gap-1.5">{items.map(([k, l]) => (
      <button key={k} onClick={() => onChange(k)} className={`tag h-8 !px-3 border ${value === k ? 'border-accent text-ink bg-soft' : 'border-line text-muted'}`}>{l}</button>))}
    </div>
  );
}
