import { useEffect } from 'react';
import { FONT_LIST, SYSTEM_FONTS, loadFontFace } from '../lib/fonts.js';

/** اختيار خط من خطوط Google المضمّنة أو خطوط ويندوز، ويُحمَّل الخط المختار فوراً للمعاينة */
export default function FontPick({ value, onChange, empty }) {
  useEffect(() => { if (value) loadFontFace(value); }, [value]);
  return (
    <select className="ctl" value={value || ''} onChange={(e) => onChange(e.target.value)} style={{ fontFamily: value ? `"${value}"` : undefined }}>
      {empty && <option value="">{empty}</option>}
      <optgroup label="خطوط Google">{FONT_LIST.map(([f, ar]) => <option key={f} value={f}>{ar} — {f}</option>)}</optgroup>
      <optgroup label="خطوط ويندوز">{SYSTEM_FONTS.map(([f, ar]) => <option key={f} value={f}>{ar} — {f}</option>)}</optgroup>
    </select>
  );
}
