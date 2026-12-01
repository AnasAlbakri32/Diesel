import { newDesign } from '../components/Invoice.jsx';

/** نماذج الفواتير محفوظة في الإعدادات كنص JSON */
export function readDesigns(s) {
  try {
    const list = JSON.parse(s.designs || '[]') || [];
    if (list.length) return { list, active: s.design_active && list.some((d) => d.id === s.design_active) ? s.design_active : list[0].id };
  } catch {}
  const d = newDesign('band');
  return { list: [d], active: d.id };
}

export function activeDesign(s) {
  const { list, active } = readDesigns(s);
  return list.find((d) => d.id === active);
}
