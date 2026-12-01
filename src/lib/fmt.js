const nf = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 });
export const money = (v) => nf.format(Math.round(+v || 0));
export const qty = (v) => nf.format(+v || 0);
export const today = () => new Date().toLocaleDateString('en-CA');
export const monthStart = () => today().slice(0, 8) + '01';
export const dmy = (d) => (d ? d.split('-').reverse().join('/') : '');
export const daysTo = (d) => (d ? Math.round((new Date(d) - new Date(today())) / 864e5) : null);

/** بيانات الآلية في الفواتير: النوع - الاسم - رقم الآلية - رقم الشاصي */
export const machineLine = ({ type_name, name, code, serial } = {}) =>
  [type_name, name, code && `رقم الآلية ${code}`, serial && `رقم الشاصي ${serial}`].filter(Boolean).join(' - ');
