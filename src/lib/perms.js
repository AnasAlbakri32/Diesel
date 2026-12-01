// الصلاحيات: لكل قسم مستوى — 0 مخفي، 1 عرض فقط، 2 إضافة وتعديل، 3 كاملة مع الحذف
export const MODULES = [
  ['jobs', 'الصيانة'], ['sales', 'المبيعات'], ['machines', 'الآليات'], ['parts', 'قطع الغيار'], ['workers', 'أجور العمال'],
  ['expenses', 'المصاريف'], ['reports', 'التقارير'], ['statements', 'الكشوفات'], ['designer', 'تصميم الفواتير'], ['base', 'البيانات الأساسية'], ['settings', 'الإعدادات'],
];
export const LEVELS = ['مخفي', 'عرض', 'تعديل', 'كاملة'];

const all = (n) => Object.fromEntries(MODULES.map(([k]) => [k, n]));
export const ROLES = {
  admin: { name: 'مدير النظام', note: 'كل الصلاحيات مع إدارة المستخدمين', perms: { ...all(3), profit: 1 } },
  accountant: { name: 'محاسب', note: 'المبيعات والتقارير والمصاريف والأجور', perms: { ...all(1), jobs: 2, sales: 3, workers: 3, expenses: 3, reports: 3, statements: 3, designer: 0, settings: 0, profit: 1 } },
  technician: { name: 'فني صيانة', note: 'أوامر الصيانة والآليات بدون أسعار الشراء والأرباح', perms: { ...all(0), jobs: 2, machines: 2, parts: 1, profit: 0 } },
  sales: { name: 'موظف مبيعات', note: 'فواتير البيع وعروض الأسعار', perms: { ...all(0), sales: 2, parts: 1, machines: 1, profit: 0 } },
  viewer: { name: 'مراقب', note: 'عرض فقط لكل الأقسام بدون الأرباح', perms: { ...all(1), settings: 0, designer: 0, profit: 0 } },
};

export function makeCan(user) {
  const admin = user?.role === 'admin';
  let p = {};
  try { p = JSON.parse(user?.perms || '{}'); } catch {}
  return (mod, lvl = 1) => admin || mod === 'home' || (mod === 'profit' ? !!p.profit : (p[mod] ?? (mod === 'statements' ? p.reports : 0) ?? 0) >= lvl);
}

export function allowedWorkshops(user, list) {
  if (!user || user.role === 'admin' || !user.workshops || user.workshops === '*') return list;
  try { const ids = JSON.parse(user.workshops); return list.filter((w) => ids.includes(w.id)); } catch { return list; }
}

/** إخفاء أزرار الإضافة والحذف وأرقام الأرباح حسب صلاحية القسم المفتوح */
export function applyGate(can, mod) {
  const b = document.body.dataset;
  b.edit = can(mod, 2) ? '1' : '0';
  b.del = can(mod, 3) ? '1' : '0';
  b.profit = can('profit') ? '1' : '0';
}
