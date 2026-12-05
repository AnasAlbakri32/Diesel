use rusqlite::{types::Value as Sql, types::ValueRef, Connection, Params};
use serde_json::{json, Map, Value};

pub type R<T> = Result<T, String>;

pub fn e<E: std::fmt::Display>(x: E) -> String {
    x.to_string()
}

const SCHEMA: &str = "
PRAGMA journal_mode=WAL;
PRAGMA foreign_keys=ON;
CREATE TABLE IF NOT EXISTS settings(key TEXT PRIMARY KEY, value TEXT);
CREATE TABLE IF NOT EXISTS machine_types(id INTEGER PRIMARY KEY, name TEXT NOT NULL UNIQUE);
CREATE TABLE IF NOT EXISTS part_categories(id INTEGER PRIMARY KEY, name TEXT NOT NULL UNIQUE);
CREATE TABLE IF NOT EXISTS customers(id INTEGER PRIMARY KEY, name TEXT NOT NULL, phone TEXT, address TEXT, notes TEXT);
CREATE TABLE IF NOT EXISTS machines(
  id INTEGER PRIMARY KEY, code TEXT, name TEXT NOT NULL,
  type_id INTEGER REFERENCES machine_types(id) ON DELETE SET NULL,
  customer_id INTEGER REFERENCES customers(id) ON DELETE SET NULL,
  brand TEXT, model TEXT, year INTEGER, serial TEXT, plate TEXT,
  hours REAL DEFAULT 0, interval_days INTEGER DEFAULT 0,
  last_service TEXT, next_service TEXT, notes TEXT);
CREATE TABLE IF NOT EXISTS parts(
  id INTEGER PRIMARY KEY, code TEXT, name TEXT NOT NULL,
  category_id INTEGER REFERENCES part_categories(id) ON DELETE SET NULL,
  brand TEXT, unit TEXT DEFAULT 'قطعة', cost REAL DEFAULT 0, price REAL DEFAULT 0,
  qty REAL DEFAULT 0, min_qty REAL DEFAULT 0, location TEXT, notes TEXT);
CREATE TABLE IF NOT EXISTS part_fits(
  part_id INTEGER REFERENCES parts(id) ON DELETE CASCADE,
  type_id INTEGER REFERENCES machine_types(id) ON DELETE CASCADE,
  PRIMARY KEY(part_id, type_id));
CREATE TABLE IF NOT EXISTS machine_fits(
  part_id INTEGER REFERENCES parts(id) ON DELETE CASCADE,
  machine_id INTEGER REFERENCES machines(id) ON DELETE CASCADE,
  PRIMARY KEY(part_id, machine_id));
CREATE TABLE IF NOT EXISTS part_prices(
  id INTEGER PRIMARY KEY, part_id INTEGER REFERENCES parts(id) ON DELETE CASCADE,
  date TEXT, cost REAL, price REAL);
CREATE TABLE IF NOT EXISTS jobs(
  id INTEGER PRIMARY KEY, no TEXT, machine_id INTEGER REFERENCES machines(id) ON DELETE SET NULL,
  date_in TEXT, date_out TEXT, status TEXT DEFAULT 'open', hours REAL,
  complaint TEXT, diagnosis TEXT, work_done TEXT,
  parts_total REAL DEFAULT 0, labor_total REAL DEFAULT 0, discount REAL DEFAULT 0,
  total REAL DEFAULT 0, paid REAL DEFAULT 0);
CREATE TABLE IF NOT EXISTS job_parts(
  id INTEGER PRIMARY KEY, job_id INTEGER REFERENCES jobs(id) ON DELETE CASCADE,
  part_id INTEGER REFERENCES parts(id) ON DELETE SET NULL, code TEXT, name TEXT, qty REAL, price REAL);
CREATE TABLE IF NOT EXISTS job_labor(
  id INTEGER PRIMARY KEY, job_id INTEGER REFERENCES jobs(id) ON DELETE CASCADE,
  work TEXT, technician TEXT, hours REAL, amount REAL);
CREATE TABLE IF NOT EXISTS invoices(
  id INTEGER PRIMARY KEY, no TEXT, kind TEXT DEFAULT 'sale', date TEXT,
  customer_id INTEGER REFERENCES customers(id) ON DELETE SET NULL,
  machine_id INTEGER REFERENCES machines(id) ON DELETE SET NULL,
  discount REAL DEFAULT 0, total REAL DEFAULT 0, paid REAL DEFAULT 0, notes TEXT);
CREATE TABLE IF NOT EXISTS invoice_items(
  id INTEGER PRIMARY KEY, invoice_id INTEGER REFERENCES invoices(id) ON DELETE CASCADE,
  part_id INTEGER REFERENCES parts(id) ON DELETE SET NULL, code TEXT, name TEXT, qty REAL, price REAL);
CREATE TABLE IF NOT EXISTS users(
  id INTEGER PRIMARY KEY, name TEXT NOT NULL, username TEXT NOT NULL UNIQUE COLLATE NOCASE, pass TEXT, salt TEXT,
  role TEXT DEFAULT 'user', perms TEXT, workshops TEXT, color TEXT, active INTEGER DEFAULT 1, last_login TEXT);
CREATE TABLE IF NOT EXISTS expenses(
  id INTEGER PRIMARY KEY, workshop_id INTEGER, date TEXT, category TEXT, description TEXT, amount REAL DEFAULT 0);
CREATE TABLE IF NOT EXISTS workshops(
  id INTEGER PRIMARY KEY, name TEXT NOT NULL, phone TEXT, address TEXT, manager TEXT, tax_no TEXT,
  logo TEXT, tax_id_front TEXT, tax_id_back TEXT, print_note TEXT, design_id TEXT);
CREATE TABLE IF NOT EXISTS workers(
  id INTEGER PRIMARY KEY, name TEXT NOT NULL, phone TEXT, craft TEXT,
  wage_type TEXT DEFAULT 'daily', rate REAL DEFAULT 0, active INTEGER DEFAULT 1, notes TEXT);
CREATE TABLE IF NOT EXISTS worker_entries(
  id INTEGER PRIMARY KEY, worker_id INTEGER REFERENCES workers(id) ON DELETE CASCADE,
  date TEXT, kind TEXT, days REAL, amount REAL, notes TEXT);
CREATE TABLE IF NOT EXISTS labor_works(
  id INTEGER PRIMARY KEY, work TEXT NOT NULL UNIQUE COLLATE NOCASE, amount REAL DEFAULT 0, warranty TEXT, uses INTEGER DEFAULT 0, last TEXT);
CREATE TABLE IF NOT EXISTS works(
  id INTEGER PRIMARY KEY, type_id INTEGER NOT NULL DEFAULT 0, work TEXT NOT NULL COLLATE NOCASE, amount REAL DEFAULT 0, warranty TEXT, uses INTEGER DEFAULT 0, last TEXT,
  UNIQUE(type_id, work));
CREATE TABLE IF NOT EXISTS statements(
  id INTEGER PRIMARY KEY, workshop_id INTEGER, no TEXT, date TEXT, customer_id INTEGER, date_from TEXT, date_to TEXT, machine_id INTEGER,
  addressee TEXT, subject TEXT, intro TEXT, outro TEXT, sign_name TEXT, sign_title TEXT, copies TEXT, opts TEXT, data TEXT, total REAL DEFAULT 0);
CREATE INDEX IF NOT EXISTS ix_went ON worker_entries(worker_id, date);
CREATE INDEX IF NOT EXISTS ix_parts_cat ON parts(category_id);
CREATE INDEX IF NOT EXISTS ix_mach_type ON machines(type_id);
CREATE INDEX IF NOT EXISTS ix_jobs_mach ON jobs(machine_id);
CREATE INDEX IF NOT EXISTS ix_inv_date ON invoices(kind, date);
";

pub fn open(path: &std::path::Path) -> R<Connection> {
    let c = Connection::open(path).map_err(e)?;
    c.execute_batch(SCHEMA).map_err(e)?;
    // أعمدة أُضيفت بعد الإصدار الأول
    for (t, col, ty) in [("invoice_items", "origin", "TEXT"), ("invoice_items", "unit", "TEXT"), ("jobs", "customer_id", "INTEGER"),
        ("invoice_items", "cost", "REAL"), ("job_parts", "cost", "REAL"), ("machines", "image", "TEXT"), ("parts", "image", "TEXT"),
        ("jobs", "workshop_id", "INTEGER DEFAULT 1"), ("invoices", "workshop_id", "INTEGER DEFAULT 1"), ("workers", "workshop_id", "INTEGER DEFAULT 1"), ("invoices", "valid_until", "TEXT"),
        ("workshops", "designs", "TEXT"), ("workshops", "theme", "TEXT"),
        ("workers", "photo", "TEXT"), ("workers", "id_front", "TEXT"), ("workers", "id_back", "TEXT"), ("workers", "birth", "TEXT"), ("workers", "start", "TEXT"),
        ("workers", "accrued_to", "TEXT"), ("parts", "warranty", "TEXT"), ("invoice_items", "warranty", "TEXT"), ("job_labor", "warranty", "TEXT"),
        ("job_parts", "warranty", "TEXT"), ("invoice_items", "kind", "TEXT"), ("invoice_items", "src_line", "TEXT"), ("invoices", "ref_kind", "TEXT"),
        ("invoices", "ref_id", "INTEGER"), ("invoices", "reason", "TEXT"), ("jobs", "notes", "TEXT"), ("worker_entries", "auto", "INTEGER"), ("workshops", "wage_cfg", "TEXT")] {
        let has = c.prepare(&format!("SELECT 1 FROM pragma_table_info('{t}') WHERE name='{col}'")).and_then(|mut s| s.exists([])).map_err(e)?;
        if !has { c.execute_batch(&format!("ALTER TABLE {t} ADD COLUMN {col} {ty}")).map_err(e)?; }
    }
    // أول ورشة تُنشأ من بيانات الشركة المحفوظة سابقاً في الإعدادات
    if scalar(&c, "SELECT COUNT(*) FROM workshops", [])? == 0.0 {
        c.execute_batch("INSERT INTO workshops(id,name,phone,address,manager,tax_no,logo,tax_id_front,tax_id_back,print_note,design_id)
            SELECT 1, COALESCE((SELECT value FROM settings WHERE key='company'),'ورشة الديزل'),
            (SELECT value FROM settings WHERE key='phone'), (SELECT value FROM settings WHERE key='address'), (SELECT value FROM settings WHERE key='manager'),
            (SELECT value FROM settings WHERE key='tax_no'), (SELECT value FROM settings WHERE key='logo'), (SELECT value FROM settings WHERE key='tax_id_front'),
            (SELECT value FROM settings WHERE key='tax_id_back'), (SELECT value FROM settings WHERE key='print_note'), (SELECT value FROM settings WHERE key='design_active');
            CREATE INDEX IF NOT EXISTS ix_jobs_ws ON jobs(workshop_id); CREATE INDEX IF NOT EXISTS ix_inv_ws ON invoices(workshop_id);").map_err(e)?;
    }
    // كل ورشة تحتفظ بنماذج فواتيرها الخاصة؛ تُنسخ إليها النماذج المشتركة القديمة مرة واحدة
    c.execute_batch("UPDATE workshops SET designs=(SELECT value FROM settings WHERE key='designs') WHERE designs IS NULL;").map_err(e)?;
    // أوصاف العمل السابقة تصبح بطاقات جاهزة مرة واحدة
    // أوصاف العمل مصنفة حسب نوع الآلية: تُبنى مرة واحدة من سجل الأوامر السابقة
    if scalar(&c, "SELECT COUNT(*) FROM works", [])? == 0.0 {
        c.execute_batch("INSERT OR IGNORE INTO works(type_id,work,amount,warranty,uses,last)
            SELECT COALESCE(m.type_id,0), TRIM(l.work),
              (SELECT x.amount FROM job_labor x JOIN jobs y ON y.id=x.job_id LEFT JOIN machines z ON z.id=y.machine_id
                WHERE TRIM(x.work)=TRIM(l.work) AND COALESCE(z.type_id,0)=COALESCE(m.type_id,0) ORDER BY x.id DESC LIMIT 1),
              (SELECT x.warranty FROM job_labor x JOIN jobs y ON y.id=x.job_id LEFT JOIN machines z ON z.id=y.machine_id
                WHERE TRIM(x.work)=TRIM(l.work) AND COALESCE(z.type_id,0)=COALESCE(m.type_id,0) ORDER BY x.id DESC LIMIT 1),
              COUNT(*), MAX(j.date_in)
            FROM job_labor l JOIN jobs j ON j.id=l.job_id LEFT JOIN machines m ON m.id=j.machine_id
            WHERE TRIM(COALESCE(l.work,''))<>'' GROUP BY COALESCE(m.type_id,0), TRIM(l.work) COLLATE NOCASE;").map_err(e)?;
    }
    if scalar(&c, "SELECT COUNT(*) FROM labor_works", [])? == 0.0 {
        c.execute_batch("INSERT OR IGNORE INTO labor_works(work,amount,uses,last)
            SELECT TRIM(l.work), (SELECT amount FROM job_labor x WHERE TRIM(x.work)=TRIM(l.work) ORDER BY x.id DESC LIMIT 1), COUNT(*), MAX(j.date_in)
            FROM job_labor l JOIN jobs j ON j.id=l.job_id WHERE TRIM(COALESCE(l.work,''))<>'' GROUP BY TRIM(l.work) COLLATE NOCASE;
            CREATE INDEX IF NOT EXISTS ix_inv_ref ON invoices(ref_kind, ref_id);").map_err(e)?;
    }
    // آخر صيانة تُستمد دائماً من تاريخ آخر أمر صيانة للآلية
    c.execute_batch("UPDATE machines SET last_service=(SELECT MAX(date_in) FROM jobs WHERE machine_id=machines.id AND date_in<>'')
        WHERE EXISTS(SELECT 1 FROM jobs WHERE machine_id=machines.id);").map_err(e)?;
    Ok(c)
}

fn to_sql(v: &Value) -> Sql {
    match v {
        Value::Null => Sql::Null,
        Value::Bool(b) => Sql::Integer(*b as i64),
        Value::Number(n) => n.as_i64().map(Sql::Integer).unwrap_or_else(|| Sql::Real(n.as_f64().unwrap_or(0.0))),
        Value::String(s) if s.trim().is_empty() => Sql::Null,
        Value::String(s) => Sql::Text(s.trim().to_string()),
        _ => Sql::Text(v.to_string()),
    }
}

/// يحوّل نتيجة أي استعلام إلى مصفوفة كائنات JSON بأسماء الأعمدة
pub fn rows<P: Params>(c: &Connection, sql: &str, p: P) -> R<Vec<Value>> {
    let mut st = c.prepare_cached(sql).map_err(e)?;
    let names: Vec<String> = st.column_names().iter().map(|s| s.to_string()).collect();
    let mut q = st.query(p).map_err(e)?;
    let mut out = Vec::new();
    while let Some(r) = q.next().map_err(e)? {
        let mut m = Map::with_capacity(names.len());
        for (i, n) in names.iter().enumerate() {
            let v = match r.get_ref(i).map_err(e)? {
                ValueRef::Integer(x) => json!(x),
                ValueRef::Real(x) => json!(x),
                ValueRef::Text(t) => json!(String::from_utf8_lossy(t)),
                _ => Value::Null,
            };
            m.insert(n.clone(), v);
        }
        out.push(Value::Object(m));
    }
    Ok(out)
}

pub fn one<P: Params>(c: &Connection, sql: &str, p: P) -> R<Value> {
    Ok(rows(c, sql, p)?.into_iter().next().unwrap_or(Value::Null))
}

pub fn scalar<P: Params>(c: &Connection, sql: &str, p: P) -> R<f64> {
    c.query_row(sql, p, |r| r.get::<_, Option<f64>>(0)).map(|v| v.unwrap_or(0.0)).map_err(e)
}

/// إدراج أو تحديث سجل؛ الحقول محددة مسبقاً في الكود فقط
pub fn upsert(c: &Connection, table: &str, fields: &[&str], o: &Value) -> R<i64> {
    let mut vals: Vec<Sql> = fields.iter().map(|f| to_sql(&o[*f])).collect();
    match o["id"].as_i64() {
        Some(id) => {
            let set: Vec<String> = fields.iter().enumerate().map(|(i, f)| format!("{f}=?{}", i + 1)).collect();
            vals.push(Sql::Integer(id));
            let sql = format!("UPDATE {table} SET {} WHERE id=?{}", set.join(","), vals.len());
            c.execute(&sql, rusqlite::params_from_iter(vals)).map_err(e)?;
            Ok(id)
        }
        None => {
            let marks: Vec<String> = (1..=fields.len()).map(|i| format!("?{i}")).collect();
            let sql = format!("INSERT INTO {table}({}) VALUES({})", fields.join(","), marks.join(","));
            c.execute(&sql, rusqlite::params_from_iter(vals)).map_err(e)?;
            Ok(c.last_insert_rowid())
        }
    }
}

pub fn num(v: &Value) -> f64 {
    v.as_f64().or_else(|| v.as_str().and_then(|s| s.parse().ok())).unwrap_or(0.0)
}

pub fn today() -> String {
    chrono::Local::now().format("%Y-%m-%d").to_string()
}
