// الضمان يُحفظ بصيغة «العدد|الوحدة» مثل 6|m، وتُحسب نهايته من تاريخ المستند
export const UNITS = { d: ['يوم', 'أيام'], w: ['أسبوع', 'أسابيع'], m: ['شهر', 'أشهر'], y: ['سنة', 'سنوات'] };

export const parseW = (w) => {
  const [n, u] = String(w || '').split('|');
  return +n > 0 && UNITS[u] ? { n: +n, u } : null;
};

/** نص مدة الضمان: «6 أشهر»، «سنة»، «سنتان» */
export function wText(w) {
  const p = parseW(w);
  if (!p) return '';
  const [one, many] = UNITS[p.u];
  if (p.n === 1) return one;
  if (p.n === 2) return { d: 'يومان', w: 'أسبوعان', m: 'شهران', y: 'سنتان' }[p.u];
  return `${p.n} ${p.n <= 10 ? many : one}`;
}

/** تاريخ انتهاء الضمان (yyyy-mm-dd) من تاريخ البداية */
export function wUntil(w, from) {
  const p = parseW(w);
  if (!p || !from) return null;
  const d = new Date(`${String(from).slice(0, 10)}T00:00:00`);
  if (Number.isNaN(+d)) return null;
  if (p.u === 'd') d.setDate(d.getDate() + p.n);
  if (p.u === 'w') d.setDate(d.getDate() + p.n * 7);
  if (p.u === 'm') d.setMonth(d.getMonth() + p.n);
  if (p.u === 'y') d.setFullYear(d.getFullYear() + p.n);
  return d.toLocaleDateString('en-CA');
}

export const wDmy = (iso) => (iso ? iso.split('-').reverse().join('/') : '');

/** حالة الضمان اليوم */
export function wState(w, from) {
  const u = wUntil(w, from);
  if (!u) return null;
  const today = new Date().toLocaleDateString('en-CA');
  return { until: u, active: u >= today };
}
