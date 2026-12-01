// تحميل خطوط الهوية المختارة فقط عند الحاجة
const fonts = {
  warm: () => Promise.all([
    import('@fontsource/ibm-plex-sans-arabic/400.css'), import('@fontsource/ibm-plex-sans-arabic/500.css'),
    import('@fontsource/ibm-plex-sans-arabic/600.css'), import('@fontsource/ibm-plex-sans-arabic/700.css')]),
  corporate: () => Promise.all([
    import('@fontsource/readex-pro/arabic-400.css'), import('@fontsource/readex-pro/arabic-500.css'),
    import('@fontsource/readex-pro/arabic-600.css'), import('@fontsource/readex-pro/latin-400.css'),
    import('@fontsource/readex-pro/latin-600.css')]),
  dark: () => Promise.all([
    import('@fontsource/tajawal/400.css'), import('@fontsource/tajawal/500.css'), import('@fontsource/tajawal/700.css'),
    import('@fontsource/cairo/arabic-600.css'), import('@fontsource/cairo/arabic-700.css'), import('@fontsource/cairo/latin-700.css')]),
};

export const THEMES = [
  { id: 'warm', name: 'دافئة', note: 'كريمي ورملي، مريحة لساعات العمل الطويلة', swatch: ['#FAF9F6', '#F2EFE9', '#D97757', '#3D5A45'], accents: ['تيراكوتا', 'زيتوني'] },
  { id: 'corporate', name: 'مؤسسية', note: 'رمادي ثلجي وأبيض، جداول واضحة وأرقام حادة', swatch: ['#F8FAFC', '#FFFFFF', '#059669', '#0E7490'], accents: ['زمردي', 'بترولي'] },
  { id: 'dark', name: 'داكنة', note: 'فحمي هادئ للعمل الليلي', swatch: ['#121212', '#1E1E1E', '#D4A373', '#38BDF8'], accents: ['ذهبي رملي', 'سماوي'] },
];

// خطوط الواجهة المتاحة للتخصيص (تُحمَّل عند اختيارها فقط) وخطوط ويندوز الجاهزة
const uiFonts = {
  'IBM Plex Sans Arabic': () => [import('@fontsource/ibm-plex-sans-arabic/400.css'), import('@fontsource/ibm-plex-sans-arabic/600.css'), import('@fontsource/ibm-plex-sans-arabic/700.css')],
  'Readex Pro': () => [import('@fontsource/readex-pro/arabic-400.css'), import('@fontsource/readex-pro/arabic-600.css'), import('@fontsource/readex-pro/latin-400.css')],
  Cairo: () => [import('@fontsource/cairo/arabic-400.css'), import('@fontsource/cairo/arabic-600.css'), import('@fontsource/cairo/arabic-700.css'), import('@fontsource/cairo/latin-400.css')],
  Tajawal: () => [import('@fontsource/tajawal/400.css'), import('@fontsource/tajawal/500.css'), import('@fontsource/tajawal/700.css')],
  Almarai: () => [import('@fontsource/almarai/arabic-400.css'), import('@fontsource/almarai/arabic-700.css'), import('@fontsource/almarai/400.css')],
  'Noto Kufi Arabic': () => [import('@fontsource/noto-kufi-arabic/arabic-400.css'), import('@fontsource/noto-kufi-arabic/arabic-600.css'), import('@fontsource/noto-kufi-arabic/arabic-700.css')],
  Changa: () => [import('@fontsource/changa/arabic-400.css'), import('@fontsource/changa/arabic-600.css'), import('@fontsource/changa/400.css')],
  'El Messiri': () => [import('@fontsource/el-messiri/arabic-400.css'), import('@fontsource/el-messiri/arabic-600.css'), import('@fontsource/el-messiri/arabic-700.css')],
  Amiri: () => [import('@fontsource/amiri/arabic-400.css'), import('@fontsource/amiri/arabic-700.css'), import('@fontsource/amiri/400.css')],
};
export const UI_FONTS = [...Object.keys(uiFonts), 'Segoe UI', 'Tahoma', 'Arial', 'Sakkal Majalla', 'Traditional Arabic'];
export const loadUiFonts = () => Promise.all(Object.keys(uiFonts).map((f) => loadUi(f)));
const loadUi = (f) => (uiFonts[f] ? Promise.all(uiFonts[f]()).catch(() => {}) : Promise.resolve());

// أسماء المتغيرات القابلة للتخصيص
export const COLOR_VARS = [
  ['bg', 'خلفية البرنامج'], ['card', 'البطاقات والقوائم'], ['raise', 'الحقول والأزرار'], ['line', 'الحدود والخطوط'],
  ['ink', 'لون النص'], ['muted', 'النص الثانوي'], ['accent', 'اللون المميز'], ['accent-ink', 'نص الأزرار الرئيسية'],
  ['soft', 'التظليل والتحديد'], ['good', 'لون النجاح'], ['warn', 'لون التنبيه'], ['bad', 'لون الخطأ والحذف'],
];
const SHADOWS = { none: 'none', soft: '0 1px 2px rgb(0 0 0 / .05)', mid: '0 1px 0 rgb(0 0 0 / .04), 0 8px 24px -12px rgb(0 0 0 / .14)', deep: '0 14px 34px -14px rgb(0 0 0 / .35)' };
const PATTERNS = {
  dots: 'radial-gradient(color-mix(in srgb, var(--ink) 9%, transparent) 1px, transparent 1.4px) 0 0 / 18px 18px',
  grid: 'linear-gradient(color-mix(in srgb, var(--ink) 5%, transparent) 1px, transparent 1px) 0 0 / 28px 28px, linear-gradient(90deg, color-mix(in srgb, var(--ink) 5%, transparent) 1px, transparent 1px) 0 0 / 28px 28px',
  lines: 'repeating-linear-gradient(135deg, color-mix(in srgb, var(--ink) 4%, transparent) 0 1px, transparent 1px 14px)',
  glow: 'radial-gradient(900px 500px at 85% -10%, color-mix(in srgb, var(--accent) 16%, transparent), transparent 60%), radial-gradient(700px 500px at 0% 110%, color-mix(in srgb, var(--good) 10%, transparent), transparent 60%)',
};
export const PATTERN_NAMES = [['none', 'بلا'], ['dots', 'نقاط'], ['grid', 'شبكة'], ['lines', 'خطوط مائلة'], ['glow', 'توهج لوني'], ['gradient', 'تدرج لونين'], ['image', 'صورة']];
const CUSTOM_KEYS = [...COLOR_VARS.map(([k]) => k), 'f-body', 'f-head', 'fs', 'r', 'r-ctl', 'shadow', 'h-ctl', 'cell-y', 'gap', 'side-w', 'side-bg', 'side-ink', 'wall', 'wall-op', 'fw-head'];

/** تطبيق التخصيص فوق الهوية المختارة: كل قيمة غير محددة تبقى من الهوية الأصلية */
function applyCustom(c = {}) {
  const st = document.documentElement.style;
  CUSTOM_KEYS.forEach((k) => st.removeProperty(`--${k}`));
  const set = (k, v) => v != null && v !== '' && st.setProperty(`--${k}`, v);
  COLOR_VARS.forEach(([k]) => set(k, c.colors?.[k]));
  if (c.colors?.accent && !c.colors?.soft) set('soft', `color-mix(in srgb, ${c.colors.accent} 16%, ${c.colors.bg || 'var(--card)'})`);
  if (c.font) set('f-body', `"${c.font}"`);
  if (c.head) set('f-head', `"${c.head}"`);
  if (c.size) set('fs', `${c.size}px`);
  if (c.headWeight) set('fw-head', c.headWeight);
  if (c.radius != null) { set('r', `${c.radius}px`); set('r-ctl', `${Math.round(c.radius * 0.62)}px`); }
  if (c.shadow) set('shadow', SHADOWS[c.shadow]);
  if (c.ctl) set('h-ctl', `${c.ctl}px`);
  if (c.cell != null) set('cell-y', `${c.cell}px`);
  if (c.gap != null) set('gap', `${c.gap}px`);
  if (c.side) set('side-w', `${c.side}px`);
  if (c.sideStyle === 'accent') { set('side-bg', 'var(--accent)'); set('side-ink', 'var(--accent-ink)'); }
  if (c.sideStyle === 'ink') { set('side-bg', 'var(--ink)'); set('side-ink', 'var(--bg)'); }
  if (c.sideStyle === 'plain') set('side-bg', 'var(--bg)');
  const w = c.wall;
  if (w === 'image' && c.wallImage) set('wall', `url("${c.wallImage}") center / cover no-repeat`);
  else if (w === 'gradient') set('wall', `linear-gradient(${c.wallAngle ?? 160}deg, ${c.wallA || 'var(--bg)'}, ${c.wallB || 'var(--card)'})`);
  else if (PATTERNS[w]) set('wall', PATTERNS[w]);
  if (w && w !== 'none' && c.wallOp != null) set('wall-op', c.wallOp / 100);
}

export async function applyTheme({ theme = 'warm', accent = 'a', bg = 'charcoal', custom } = {}) {
  const t = fonts[theme] ? theme : 'warm';
  await Promise.all([fonts[t]().catch(() => {}), custom?.font && loadUi(custom.font), custom?.head && loadUi(custom.head)]);
  const el = document.documentElement;
  el.dataset.theme = t;
  el.dataset.accent = accent;
  el.dataset.bg = bg;
  applyCustom(custom);
  try { localStorage.setItem('theme', JSON.stringify({ theme: t, accent, bg, custom })); } catch {}
}

export function savedTheme() {
  try { return JSON.parse(localStorage.getItem('theme')) || {}; } catch { return {}; }
}

// خطوط نماذج الفواتير تُحمَّل عند الطباعة أو التصميم فقط
const designFonts = {
  Cairo: () => Promise.all([import('@fontsource/cairo/arabic-600.css'), import('@fontsource/cairo/arabic-700.css'), import('@fontsource/cairo/arabic-800.css'), import('@fontsource/cairo/latin-700.css')]),
  Tajawal: () => Promise.all([import('@fontsource/tajawal/500.css'), import('@fontsource/tajawal/700.css'), import('@fontsource/tajawal/800.css')]),
  'IBM Plex Sans Arabic': () => Promise.all([import('@fontsource/ibm-plex-sans-arabic/500.css'), import('@fontsource/ibm-plex-sans-arabic/600.css'), import('@fontsource/ibm-plex-sans-arabic/700.css')]),
  'Readex Pro': () => Promise.all([import('@fontsource/readex-pro/arabic-500.css'), import('@fontsource/readex-pro/arabic-600.css'), import('@fontsource/readex-pro/arabic-700.css')]),
};
export const FONTS = Object.keys(designFonts);
export const loadFont = (f) => (designFonts[f] ? designFonts[f]().then(() => document.fonts.ready).catch(() => {}) : Promise.resolve());
