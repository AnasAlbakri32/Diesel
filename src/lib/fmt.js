const nf = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 });
export const money = (v) => nf.format(Math.round(+v || 0));
export const qty = (v) => nf.format(+v || 0);
export const today = () => new Date().toLocaleDateString('en-CA');
export const monthStart = () => today().slice(0, 8) + '01';
export const dmy = (d) => (d ? d.split('-').reverse().join('/') : '');
export const daysTo = (d) => (d ? Math.round((new Date(d) - new Date(today())) / 864e5) : null);

export const STATUS = {
  open: { label: 'مفتوح', cls: 'bg-soft text-accent' },
  work: { label: 'قيد العمل', cls: 'bg-warn/15 text-warn' },
  done: { label: 'منجز', cls: 'bg-good/15 text-good' },
};
