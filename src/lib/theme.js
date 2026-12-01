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

export async function applyTheme({ theme = 'warm', accent = 'a', bg = 'charcoal' } = {}) {
  const t = fonts[theme] ? theme : 'warm';
  await fonts[t]().catch(() => {});
  const el = document.documentElement;
  el.dataset.theme = t;
  el.dataset.accent = accent;
  el.dataset.bg = bg;
  try { localStorage.setItem('theme', JSON.stringify({ theme: t, accent, bg })); } catch {}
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
