// بيانات تجريبية لمعاينة الواجهة في المتصفح أثناء التطوير فقط — لا تدخل في البرنامج النهائي
const types = [{ id: 1, name: 'حفارة', used: 3 }, { id: 2, name: 'شفل', used: 2 }, { id: 3, name: 'كريدر', used: 1 }, { id: 4, name: 'رافعة شوكية', used: 1 }];
const cats = [{ id: 1, name: 'فلاتر', used: 4 }, { id: 2, name: 'هيدروليك', used: 3 }, { id: 3, name: 'محرك', used: 3 }, { id: 4, name: 'كهربائيات', used: 2 }];
const customers = [{ id: 1, name: 'مديرية بلدية الكوت', phone: '07801234567', machines: 3, due: 1250000 }, { id: 2, name: 'شركة الرافدين للمقاولات', phone: '07712345678', machines: 2, due: 0 }, { id: 3, name: 'حيدر عبد الأمير', phone: '07901112233', machines: 1, due: 340000 }];
const machines = [
  { id: 1, code: 'EX-01', name: 'حفارة كوماتسو PC200', type_id: 1, type_name: 'حفارة', customer_id: 1, customer: 'مديرية بلدية الكوت', brand: 'Komatsu', model: 'PC200-8', year: 2014, serial: 'KMT200-88412', hours: 11840, next_service: '2026-11-28', jobs_count: 6, jobs_total: 4850000 },
  { id: 2, code: 'WL-03', name: 'شفل كاتربلر 966H', type_id: 2, type_name: 'شفل', customer_id: 2, customer: 'شركة الرافدين للمقاولات', brand: 'Caterpillar', model: '966H', year: 2011, hours: 15200, next_service: '2026-12-04', jobs_count: 4, jobs_total: 3120000 },
  { id: 3, code: 'GR-02', name: 'كريدر فولفو G940', type_id: 3, type_name: 'كريدر', customer_id: 1, customer: 'مديرية بلدية الكوت', brand: 'Volvo', model: 'G940', year: 2016, hours: 6400, next_service: '2027-01-15', jobs_count: 2, jobs_total: 980000 },
  { id: 4, code: 'EX-04', name: 'حفارة هيونداي R220', type_id: 1, type_name: 'حفارة', customer_id: 3, customer: 'حيدر عبد الأمير', brand: 'Hyundai', model: 'R220LC-9', year: 2018, hours: 7300, next_service: '2026-12-20', jobs_count: 1, jobs_total: 340000 },
];
const parts = [
  { id: 1, code: '600-211-1340', name: 'فلتر زيت محرك', cat: 'فلاتر', category_id: 1, brand: 'Komatsu أصلي', unit: 'قطعة', cost: 18000, price: 25000, qty: 24, min_qty: 10, location: 'رف A1', types: 'حفارة، شفل', type_ids: '[1,2]' },
  { id: 2, code: '1R-0750', name: 'فلتر ديزل', cat: 'فلاتر', category_id: 1, brand: 'CAT', unit: 'قطعة', cost: 22000, price: 32000, qty: 6, min_qty: 8, location: 'رف A1', types: 'شفل', type_ids: '[2]' },
  { id: 3, code: '207-60-71182', name: 'فلتر هيدروليك راجع', cat: 'فلاتر', category_id: 1, brand: 'Komatsu', unit: 'قطعة', cost: 45000, price: 60000, qty: 9, min_qty: 4, location: 'رف A2', types: 'حفارة', type_ids: '[1]' },
  { id: 4, code: 'HYD-SEAL-90', name: 'طقم سيلات جك ذراع', cat: 'هيدروليك', category_id: 2, brand: 'تايواني', unit: 'طقم', cost: 70000, price: 95000, qty: 2, min_qty: 3, location: 'رف B3', types: 'حفارة', type_ids: '[1]' },
  { id: 5, code: 'ENG-GSK-6D', name: 'طقم كسكيتات رأس محرك 6D102', cat: 'محرك', category_id: 3, brand: 'ياباني', unit: 'طقم', cost: 150000, price: 210000, qty: 3, min_qty: 1, location: 'مخزن 2', types: 'حفارة', type_ids: '[1]' },
  { id: 6, code: 'ALT-24V', name: 'دينمو شحن 24 فولت', cat: 'كهربائيات', category_id: 4, brand: 'Denso', unit: 'قطعة', cost: 260000, price: 340000, qty: 1, min_qty: 1, location: 'مخزن 2', types: '', type_ids: '[]' },
  { id: 7, code: 'HYD-OIL-46', name: 'زيت هيدروليك 46 (برميل)', cat: 'هيدروليك', category_id: 2, brand: 'Shell Tellus', unit: 'برميل', cost: 410000, price: 480000, qty: 5, min_qty: 2, location: 'ساحة', types: '', type_ids: '[]' },
];
const jobs = [
  { id: 6, no: 'JOB-0006', date_in: '2026-11-30', status: 'work', machine: 'شفل كاتربلر 966H', machine_code: 'WL-03', type_name: 'شفل', customer: 'شركة الرافدين للمقاولات', complaint: 'ضعف في الرفع وحرارة زيت الهيدروليك', total: 640000, paid: 0, profit: 185000 },
  { id: 5, no: 'JOB-0005', date_in: '2026-11-27', status: 'open', machine: 'حفارة هيونداي R220', machine_code: 'EX-04', type_name: 'حفارة', customer: 'حيدر عبد الأمير', complaint: 'تسريب زيت من جك الذراع', total: 340000, paid: 0 },
  { id: 4, no: 'JOB-0004', date_in: '2026-11-20', status: 'done', machine: 'حفارة كوماتسو PC200', machine_code: 'EX-01', type_name: 'حفارة', customer: 'مديرية بلدية الكوت', complaint: 'صيانة 500 ساعة', total: 285000, paid: 285000 },
  { id: 3, no: 'JOB-0003', date_in: '2026-11-11', status: 'done', machine: 'كريدر فولفو G940', machine_code: 'GR-02', type_name: 'كريدر', customer: 'مديرية بلدية الكوت', complaint: 'الدينمو لا يشحن', total: 520000, paid: 520000 },
];
const trend = ['2026-07', '2026-08', '2026-09', '2026-10', '2026-11', '2026-12'].map((month, i) => ({ month, sales: [2.1, 3.4, 2.8, 4.2, 3.9, 1.2][i] * 1e6, jobs: [1.6, 2.2, 3.1, 2.7, 3.5, 0.9][i] * 1e6, profit: [0.9, 1.3, 1.4, 1.6, 1.8, 0.5][i] * 1e6 }));
const workers = [
  { id: 1, name: 'مصطفى خالد', craft: 'فني محركات', phone: '07701234567', wage_type: 'daily', rate: 35000, active: 1, balance: 210000, month_earn: 245000 },
  { id: 2, name: 'أحمد سالم', craft: 'كهربائي آليات', wage_type: 'daily', rate: 30000, active: 1, balance: 0, month_earn: 120000 },
  { id: 3, name: 'يوسف عثمان', craft: 'خراط', wage_type: 'monthly', rate: 900000, active: 1, balance: 450000, month_earn: 900000 },
  { id: 4, name: 'علي حسين', craft: 'لحام', wage_type: 'weekly', rate: 250000, active: 1, balance: 500000, month_earn: 750000, birth: '1994-03-12', start: '2026-09-01', has_id: 1 },
];

const report = {
  title: 'تقرير المبيعات',
  columns: [['date', 'التاريخ', 't'], ['no', 'رقم الفاتورة', 't'], ['customer', 'الزبون', 't'], ['name', 'المادة', 't'], ['cat', 'صنف القطعة', 't'], ['qty', 'الكمية', 'n'], ['price', 'سعر البيع', 'n'], ['revenue', 'إجمالي البيع', 'm'], ['cost', 'إجمالي الشراء', 'm'], ['profit', 'الربح', 'm']].map(([key, label, type]) => ({ key, label, type })),
  groups: [
    { key: '2026-11', totals: { revenue: 205000, cost: 150000, profit: 55000 }, rows: [
      { date: '2026-11-03', no: 'INV-0012', customer: 'مديرية بلدية الكوت', name: 'فلتر زيت محرك', cat: 'فلاتر', qty: 2, price: 25000, revenue: 50000, cost: 39000, profit: 11000 },
      { date: '2026-11-03', no: 'INV-0012', customer: 'مديرية بلدية الكوت', name: 'فلتر هيدروليك راجع', cat: 'فلاتر', qty: 1, price: 60000, revenue: 60000, cost: 46800, profit: 13200 },
      { date: '2026-11-18', no: 'INV-0019', customer: 'مديرية بلدية الكوت', name: 'طقم سيلات جك ذراع', cat: 'هيدروليك', qty: 1, price: 95000, revenue: 95000, cost: 74100, profit: 20900 }] },
    { key: '2026-12', totals: { revenue: 544000, cost: 450000, profit: 94000 }, rows: [
      { date: '2026-11-09', no: 'INV-0015', customer: 'شركة الرافدين للمقاولات', name: 'فلتر ديزل', cat: 'فلاتر', qty: 2, price: 32000, revenue: 64000, cost: 49920, profit: 14080 },
      { date: '2026-11-22', no: 'INV-0021', customer: 'شركة الرافدين للمقاولات', name: 'زيت هيدروليك 46 (برميل)', cat: 'هيدروليك', qty: 1, price: 480000, revenue: 480000, cost: 374400, profit: 105600 }] },
  ],
  totals: { revenue: 749000, cost: 600000, profit: 149000 },
};

const workshopsL = [{ id: 1, name: 'ورشة البكري لصيانة الآليات الثقيلة', phone: '07800000000\n07701112233', address: 'الكوت - الحي الصناعي', manager: 'أنس', jobs: 6, invoices: 21, workers: 3 },
  { id: 2, name: 'ورشة البكري — فرع الموصل', phone: '07511112222', address: 'الموصل - صناعة الأيسر - شارع 60', jobs: 2, invoices: 5, workers: 1 }];
const usersL = [{ id: 1, name: 'أنس', username: 'admin', role: 'admin', color: '#D97757', active: 1, workshops: '*', last_login: '2026-12-01 20:10' },
  { id: 2, name: 'محمد عثمان', username: 'mohammed', role: 'accountant', color: '#0E7490', active: 1, workshops: '*', perms: '{"jobs":2,"sales":3,"reports":3,"profit":1}' },
  { id: 3, name: 'مصطفى خالد', username: 'mustafa', role: 'technician', color: '#3D5A45', active: 1, workshops: '[1]', perms: '{"jobs":2,"machines":2,"parts":1}' }];
const kp = (k) => ({ revenue: 8.4e6 * k, cost: 4.9e6 * k, gross: 3.5e6 * k, expenses: 1.3e6 * k, net: 2.2e6 * k, maint: 5.1e6 * k, sales: 3.3e6 * k, labor: 1.9e6 * k, jobs: Math.round(34 * k), invoices: Math.round(51 * k), due: 1.6e6 * k });
const api = {
  ui_zoom: () => 1,
  designs_get: () => ({ designs: null, design_id: null }),
  exec_report: () => ({ now: kp(1), prev: kp(0.86), prev_range: ['2026-08-01', '2026-10-31'],
    months: [['2026-09', 2.4, 1.5, 0.4], ['2026-10', 2.9, 1.7, 0.45], ['2026-11', 3.1, 1.7, 0.45]].map(([month, r, c, e]) => ({ month, revenue: r * 1e6, cost: c * 1e6, expense: e * 1e6, net: (r - c - e) * 1e6 })),
    customers: [['مديرية بلدية الكوت', 3.9], ['شركة الرافدين للمقاولات', 2.6], ['حيدر عبد الأمير', 1.1], ['مديرية بلدية تلكيف', 0.8]].map(([name, r]) => ({ name, revenue: r * 1e6, profit: r * 0.27e6, docs: 5 })),
    machines: [['EX-01 - حفارة كوماتسو PC200', 2.1], ['WL-03 - شفل كاتربلر 966H', 1.6], ['GR-02 - كريدر فولفو G940', 0.9]].map(([name, r]) => ({ name, revenue: r * 1e6, docs: 4 })),
    materials: [['زيت هيدروليك 46', 6, 2.9], ['فلتر زيت محرك', 34, 0.85], ['طقم سيلات جك ذراع', 7, 0.66]].map(([name, qty, r]) => ({ name, qty, revenue: r * 1e6, profit: r * 0.2e6 })),
    expense_cats: [['أجور العمال', 0.72], ['إيجار', 0.3], ['كهرباء', 0.15], ['وقود', 0.13]].map(([name, a]) => ({ name, amount: a * 1e6 })),
    workshops: [] }),
  auth_state: () => ({ needs_setup: false, users: usersL }),
  login: ({ username }) => usersL.find((u) => u.username === username),
  auth_setup: () => usersL[0],
  users_list: () => usersL,
  expenses_list: () => ({ rows: [{ id: 1, date: '2026-12-01', category: 'كهرباء', description: 'اشتراك المولدة', amount: 150000 }, { id: 2, date: '2026-11-28', category: 'إيجار', description: 'إيجار المحل', amount: 500000 }, { id: 3, date: '2026-11-25', category: 'وقود', amount: 60000 }], categories: [] }),
  workshop_use: ({ id }) => id || 1,
  workshops_list: () => workshopsL,
  lookup_list: ({ table }) => (table === 'machine_types' ? types : cats),
  customers_list: () => customers,
  settings_get: () => ({ company: 'ورشة البكري لصيانة الآليات الثقيلة', phone: '07800000000', address: 'الكوت - الحي الصناعي' }),
  machines_list: ({ f }) => machines.filter((m) => !f?.customer_id || m.customer_id === f.customer_id),
  parts_list: () => parts,
  jobs_list: ({ f }) => jobs.filter((j) => !f.status || j.status === f.status),
  invoices_list: () => [{ id: 1, no: 'INV-0021', date: '2026-11-22', customer: 'شركة الرافدين للمقاولات', machine: 'شفل كاتربلر 966H', items: 1, total: 480000, paid: 480000 }, { id: 2, no: 'INV-0019', date: '2026-11-18', customer: 'مديرية بلدية الكوت', machine: 'حفارة كوماتسو PC200', items: 1, total: 95000, paid: 0 }],
  dashboard: () => ({ machines: 4, parts: 7, stock_value: 4620000, low: 2, month_count: 3, month_profit: 1650000, month_wages: 1265000, month_expenses: 710000, month_sales: 1200000, month_jobs: 980000, month_labor: 410000, trend,
    due: machines.slice(0, 2), recent: jobs, low_list: parts.filter((p) => p.qty <= p.min_qty) }),
  job_get: () => ({ job: { ...jobs[0], machine_id: 2, customer_id: 2, discount: 0, diagnosis: 'تلف في سيلات مضخة الهيدروليك وانسداد فلتر الراجع' },
    parts: [],
    labor: [{ work: 'تبديل فلتر وتغيير زيت الهيدروليك', amount: 60000, warranty: '3|m' }, { work: 'فحص ضغط المضخة', amount: 40000 }], returns: [{ id: 7, no: 'RET-0002' }] }),
  statements_list: () => [{ id: 1, no: 'STM-0001', date: '2026-12-01', date_from: '2026-11-01', date_to: '2026-11-30', subject: 'كشف بالأدوات الاحتياطية وأجور العمل', total: 1245000, customer: 'مديرية بلدية الكوت' }],
  statement_source: () => ({
    parts: [['زيت هيدروليك 46', 'Shell', 'برميل', 1, 480000, 'INV-0021'], ['فلتر ديزل', 'CAT', 'قطعة', 2, 32000, 'INV-0021'], ['طقم سيلات جك ذراع', 'تايواني', 'طقم', 1, 95000, 'INV-0019'], ['فلتر هواء', 'Donaldson', 'قطعة', 1, 45000, 'INV-0023']]
      .map(([name, origin, unit, qty, price, doc], i) => ({ src: `i:${i}`, dk: `sale:${doc}`, doc, date: '2026-11-1' + i, name, origin, unit, qty, price, type_name: 'حفارة', machine: 'كوماتسو PC200', machine_code: '125', machine_serial: 'KMT200-88412' })),
    labor: [['تبديل سيلات جك الذراع', 100000, 'JOB-0031'], ['صيانة البخاخات وتنظيفها', 150000, 'JOB-0033'], ['ضبط صمامات المحرك', 75000, 'JOB-0034']]
      .map(([name, price, doc], i) => ({ src: `l:${i}`, dk: `job:${doc}`, doc, date: '2026-11-2' + i, name, price, warranty: '3|m', type_name: i ? 'شفل' : 'حفارة', machine: i ? 'كاتربلر 966H' : 'كوماتسو PC200', machine_code: i ? '88' : '125' })),
    docs: [['sale', 'INV-0021', 512000, 0], ['sale', 'INV-0019', 95000, 50000], ['sale', 'INV-0023', 45000, 0], ['job', 'JOB-0031', 100000, 0], ['job', 'JOB-0033', 150000, 0], ['job', 'JOB-0034', 75000, 25000]]
      .map(([kind, doc, total, settled]) => ({ dk: `${kind}:${doc}`, kind, doc, date: '2026-11-15', total, settled, due: total - settled, discount: 0, type_name: 'حفارة', machine: 'كوماتسو PC200', machine_code: '125' })) }),
  machine_parts: () => [['حفارة', 'كوماتسو PC200', '125', 'فلتر زيت', 32000], ['حفارة', 'كوماتسو PC200', '125', 'سير مروحة', 15000], ['شفل', 'كاتربلر 966H', '88', 'فلتر هواء', 45000]]
    .map(([type_name, machine, machine_code, part, price], i) => ({ machine_id: machine_code, part_id: i, type_name, machine, machine_code, part, price, unit: 'قطعة', qty: 4 })),
  works_list: () => [['تبديل فلتر وتغيير زيت الهيدروليك', 60000, '3|m', 14], ['فحص ضغط المضخة', 40000, '', 9], ['تبديل سيلات جك الذراع', 100000, '6|m', 7], ['صيانة البخاخات وتنظيفها', 150000, '1|m', 5], ['ضبط صمامات المحرك', 75000, '', 4], ['لحام قاعدة الذراع', 120000, '', 2]]
    .map(([work, amount, warranty, uses], id) => ({ id, work, amount, warranty, uses })),
  return_docs: () => [{ kind: 'sale', id: 1, no: 'INV-0021', date: '2026-11-22', total: 480000, customer: 'شركة الرافدين للمقاولات', machine: 'شفل كاتربلر 966H' }, { kind: 'job', id: 3, no: 'JOB-0031', date: '2026-11-20', total: 100000, customer: 'مديرية بلدية الكوت', machine: 'حفارة كوماتسو' }],
  returns_list: () => [{ id: 7, no: 'RET-0002', date: '2026-11-25', total: 32000, paid: 32000, ref_kind: 'sale', ref_no: 'INV-0021', reason: 'فلتر غير مطابق', customer: 'شركة الرافدين للمقاولات', machine: 'شفل كاتربلر 966H', items: 1 }],
  return_source: ({ kind }) => (kind === 'job'
    ? { doc: { id: 3, no: 'JOB-0031', date: '2026-11-20', customer: 'مديرية بلدية الكوت', machine: 'حفارة كوماتسو' }, lines: [{ src_line: 'l:1', kind: 'labor', name: 'تبديل سيلات جك الذراع', qty: 1, price: 100000, cost: 0, warranty: '6|m', returned: 0 }] }
    : { doc: { id: 1, no: 'INV-0021', date: '2026-11-22', customer: 'شركة الرافدين للمقاولات', machine: 'شفل كاتربلر 966H' }, lines: [
      { src_line: 'i:1', kind: 'part', name: 'زيت هيدروليك 46', origin: 'Shell', unit: 'برميل', qty: 1, price: 480000, cost: 400000, warranty: '', returned: 0 },
      { src_line: 'i:2', kind: 'part', name: 'فلتر ديزل', origin: 'CAT', unit: 'قطعة', qty: 2, price: 32000, cost: 25000, warranty: '6|m', returned: 1 }] }),
  invoice_get: () => (window.__quote ? { invoice: { id: 9, no: 'QUO-0004', kind: 'quote', date: '2026-12-01', valid_until: '2026-12-16', customer: 'مديرية بلدية الكوت', discount: 0, paid: 0 },
    items: Array.from({ length: 40 }, (_, i) => ({ name: `مادة تجريبية رقم ${i + 1}`, origin: 'ياباني', unit: 'قطعة', qty: 1 + (i % 3), price: 10000 + i * 500 })) } : { invoice: { id: 1, no: 'INV-0021', kind: 'sale', customer: 'شركة الرافدين للمقاولات', machine: 'شفل كاتربلر 966H', type_name: 'شفل', date: '2026-11-22', customer_id: 2, machine_id: 2, discount: 0, paid: 0 },
    items: [{ name: 'زيت هيدروليك 46', origin: 'Shell - هولندا', unit: 'برميل', qty: 1, price: 480000 }, { name: 'فلتر ديزل', origin: 'CAT - أمريكي', unit: 'قطعة', qty: 2, price: 32000 }] }),
  machine_get: () => ({ machine: machines[0], fits: parts.slice(0, 4),
    jobs: jobs.slice(2).map((j) => ({ ...j, profit: 120000, diagnosis: 'تآكل في سيلات الجك', parts: [{ name: 'طقم سيلات جك ذراع', qty: 1, price: 95000, cost: 70000 }], labor: [{ work: 'فتح الجك وتبديل السيلات', amount: 100000 }] })),
    invoices: [{ id: 2, no: 'INV-0019', kind: 'sale', date: '2026-11-18', total: 95000, paid: 0, profit: 25000, items: [{ name: 'طقم سيلات جك ذراع', origin: 'تايواني', unit: 'طقم', qty: 1, price: 95000 }] }] }),
  workers_list: () => workers,
  worker_ids: () => ({ id_front: null, id_back: null }),
  worker_entries: () => [
    { id: 4, date: '2026-12-01', kind: 'advance', amount: 50000, notes: 'سلفة' },
    { id: 3, date: '2026-11-30', kind: 'pay', amount: 175000, notes: 'أجور الأسبوع' },
    { id: 5, date: '2026-11-26', kind: 'earn', amount: 250000, notes: 'أجر الأسبوع المنتهي في 26/11/2026', auto: 1 },
    { id: 2, date: '2026-11-30', kind: 'earn', days: 6, amount: 210000, notes: 'أسبوع 24 – 30 تشرين الثاني' },
    { id: 1, date: '2026-11-23', kind: 'earn', days: 6, amount: 210000, notes: 'أسبوع 17 – 23 تشرين الثاني' }],
  report_run: () => report,
  db_path: () => 'C:\\Diesel\\data\\diesel.db',
};

export default async (cmd, args) => (api[cmd] ? structuredClone(api[cmd](args || {})) : null);
