mod db;
mod report;

use db::{e, num, one, rows, scalar, today, upsert, R};
use rusqlite::{params, Connection};
use serde_json::{json, Value};
use std::sync::{atomic::{AtomicI64, Ordering}, Mutex};
use tauri::{Manager, State};

pub struct Db(Mutex<Connection>, std::path::PathBuf, AtomicI64, AtomicI64);
type S<'a> = State<'a, Db>;

fn lock<'a>(s: &'a S) -> std::sync::MutexGuard<'a, Connection> {
    s.0.lock().unwrap_or_else(|p| p.into_inner())
}

/// الورشة الحالية
fn ws(s: &S) -> i64 {
    s.2.load(Ordering::Relaxed)
}

fn q(f: &Value, k: &str) -> String {
    f[k].as_str().unwrap_or("").trim().to_string()
}
fn id(f: &Value, k: &str) -> i64 {
    f[k].as_i64().or_else(|| f[k].as_str().and_then(|s| s.parse().ok())).unwrap_or(0)
}

/* ---------- النافذة والإعدادات ---------- */

#[tauri::command]
fn app_ready(w: tauri::WebviewWindow) {
    if !w.is_visible().unwrap_or(false) { let _ = w.maximize(); }
    let _ = w.show();
    let _ = w.set_focus();
}

/// حفظ المستند المعروض للطباعة ملف PDF مباشرة من محرك العرض (نصوص حقيقية بجودة الطباعة نفسها)
#[tauri::command]
async fn pdf_save(w: tauri::WebviewWindow, path: String, width: f64, height: f64, margin: f64) -> R<()> {
    #[cfg(windows)]
    {
        use webview2_com::{Microsoft::Web::WebView2::Win32::*, PrintToPdfCompletedHandler};
        use windows_core::{Interface, HSTRING, PCWSTR};
        let (tx, rx) = std::sync::mpsc::channel::<Result<bool, String>>();
        let tx0 = tx.clone();
        w.with_webview(move |wv| {
            let run = || -> windows_core::Result<()> { unsafe {
                let core = wv.controller().CoreWebView2()?;
                let env: ICoreWebView2Environment6 = core.cast::<ICoreWebView2_2>()?.Environment()?.cast()?;
                let ps = env.CreatePrintSettings()?;
                ps.SetShouldPrintBackgrounds(true)?;
                ps.SetShouldPrintHeaderAndFooter(false)?;
                ps.SetOrientation(COREWEBVIEW2_PRINT_ORIENTATION_PORTRAIT)?;
                ps.SetPageWidth(width)?;
                ps.SetPageHeight(height)?;
                ps.SetMarginTop(margin)?;
                ps.SetMarginBottom(margin)?;
                ps.SetMarginLeft(margin)?;
                ps.SetMarginRight(margin)?;
                let tx = tx.clone();
                let h = PrintToPdfCompletedHandler::create(Box::new(move |res, ok| {
                    let _ = tx.send(res.map(|_| ok).map_err(|x| x.to_string()));
                    Ok(())
                }));
                let file = HSTRING::from(path.as_str());
                core.cast::<ICoreWebView2_7>()?.PrintToPdf(PCWSTR(file.as_ptr()), &ps, &h)?;
                Ok(())
            } };
            if let Err(x) = run() { let _ = tx0.send(Err(x.to_string())); }
        }).map_err(e)?;
        let r = tauri::async_runtime::spawn_blocking(move || rx.recv_timeout(std::time::Duration::from_secs(120))).await.map_err(e)?;
        match r {
            Ok(Ok(true)) => Ok(()),
            Ok(Ok(false)) => Err("تعذّر إنشاء ملف PDF".into()),
            Ok(Err(x)) => Err(format!("تعذّر إنشاء ملف PDF: {x}")),
            Err(_) => Err("انتهت مهلة إنشاء ملف PDF".into()),
        }
    }
    #[cfg(not(windows))]
    {
        let _ = (w, path, width, height, margin);
        Err("حفظ PDF متاح في نسخة ويندوز".into())
    }
}

/// F11: التبديل بين ملء الشاشة الكامل والنافذة المكبّرة
#[tauri::command]
fn full_screen(w: tauri::WebviewWindow) {
    let f = w.is_fullscreen().unwrap_or(false);
    let _ = w.set_fullscreen(!f);
    if f { let _ = w.maximize(); }
}

#[tauri::command]
fn settings_get(s: S) -> R<Value> {
    let c = lock(&s);
    let mut m = serde_json::Map::new();
    for r in rows(&c, "SELECT key, value FROM settings", [])? {
        m.insert(r["key"].as_str().unwrap_or("").into(), r["value"].clone());
    }
    Ok(Value::Object(m))
}

#[tauri::command]
fn settings_set(s: S, data: Value) -> R<()> {
    let c = lock(&s);
    if let Some(m) = data.as_object() {
        for (k, v) in m {
            let v = v.as_str().map(String::from).unwrap_or_else(|| v.to_string());
            c.execute("INSERT INTO settings(key,value) VALUES(?1,?2) ON CONFLICT(key) DO UPDATE SET value=?2", params![k, v]).map_err(e)?;
        }
    }
    Ok(())
}

/* ---------- الجداول المساعدة: أنواع الآليات وأصناف القطع ---------- */

fn lookup_table(t: &str) -> R<&'static str> {
    match t {
        "machine_types" => Ok("machine_types"),
        "part_categories" => Ok("part_categories"),
        _ => Err("جدول غير معروف".into()),
    }
}

#[tauri::command]
fn lookup_list(s: S, table: String) -> R<Vec<Value>> {
    let t = lookup_table(&table)?;
    let cnt = if t == "machine_types" { "(SELECT COUNT(*) FROM machines WHERE type_id=x.id)" } else { "(SELECT COUNT(*) FROM parts WHERE category_id=x.id)" };
    rows(&lock(&s), &format!("SELECT x.id, x.name, {cnt} used FROM {t} x ORDER BY x.name"), [])
}

#[tauri::command]
fn lookup_save(s: S, table: String, item: Value) -> R<i64> {
    upsert(&lock(&s), lookup_table(&table)?, &["name"], &item).map_err(|x| if x.contains("UNIQUE") { "الاسم موجود مسبقاً".into() } else { x })
}

#[tauri::command]
fn lookup_delete(s: S, table: String, id: i64) -> R<()> {
    lock(&s).execute(&format!("DELETE FROM {} WHERE id=?1", lookup_table(&table)?), [id]).map(|_| ()).map_err(e)
}

/* ---------- الزبائن ---------- */

#[tauri::command]
fn customers_list(s: S, f: Value) -> R<Vec<Value>> {
    rows(&lock(&s), "SELECT c.*, (SELECT COUNT(*) FROM machines WHERE customer_id=c.id) machines,
        (SELECT COALESCE(SUM(CASE kind WHEN 'sale' THEN total-paid WHEN 'return' THEN paid-total ELSE 0 END),0) FROM invoices WHERE customer_id=c.id)
        + (SELECT COALESCE(SUM(j.total-j.paid),0) FROM jobs j LEFT JOIN machines m ON m.id=j.machine_id WHERE COALESCE(j.customer_id,m.customer_id)=c.id) due
        FROM customers c WHERE ?1='' OR c.name LIKE '%'||?1||'%' OR c.phone LIKE '%'||?1||'%' ORDER BY c.name", [q(&f, "q")])
}

#[tauri::command]
fn customer_save(s: S, item: Value) -> R<i64> {
    upsert(&lock(&s), "customers", &["name", "phone", "address", "notes"], &item)
}

#[tauri::command]
fn customer_delete(s: S, id: i64) -> R<()> {
    lock(&s).execute("DELETE FROM customers WHERE id=?1", [id]).map(|_| ()).map_err(e)
}

/* ---------- الآليات ---------- */

const MACHINE_SELECT: &str = "SELECT m.*, mt.name type_name, c.name customer,
    (SELECT COUNT(*) FROM jobs WHERE machine_id=m.id) jobs_count,
    (SELECT COALESCE(SUM(total),0) FROM jobs WHERE machine_id=m.id) jobs_total
    FROM machines m LEFT JOIN machine_types mt ON mt.id=m.type_id LEFT JOIN customers c ON c.id=m.customer_id";

#[tauri::command]
fn machines_list(s: S, f: Value) -> R<Vec<Value>> {
    rows(&lock(&s), &format!("{MACHINE_SELECT} WHERE (?1='' OR m.name LIKE '%'||?1||'%' OR m.code LIKE '%'||?1||'%' OR m.serial LIKE '%'||?1||'%' OR m.plate LIKE '%'||?1||'%' OR c.name LIKE '%'||?1||'%')
        AND (?2=0 OR m.type_id=?2) AND (?3=0 OR m.customer_id=?3) ORDER BY mt.name, m.name"), params![q(&f, "q"), id(&f, "type_id"), id(&f, "customer_id")])
}

#[tauri::command]
fn machine_get(s: S, id: i64) -> R<Value> {
    let c = lock(&s);
    let m = one(&c, &format!("{MACHINE_SELECT} WHERE m.id=?1"), [id])?;
    // السجل التاريخي: كل أوامر الصيانة وفواتير البيع مع تفاصيلها للتدقيق والرقابة
    let mut jobs = rows(&c, &format!("SELECT j.*, {JOB_PROFIT} profit, c.name customer, (SELECT name FROM workshops WHERE id=j.workshop_id) wsn FROM jobs j
        LEFT JOIN customers c ON c.id=j.customer_id WHERE j.machine_id=?1 ORDER BY j.date_in DESC, j.id DESC"), [id])?;
    for j in jobs.iter_mut() {
        let jid = j["id"].as_i64().unwrap_or(0);
        j["parts"] = json!(rows(&c, "SELECT code,name,qty,price,cost,warranty FROM job_parts WHERE job_id=?1 ORDER BY id", [jid])?);
        j["labor"] = json!(rows(&c, "SELECT work,amount,warranty FROM job_labor WHERE job_id=?1 ORDER BY id", [jid])?);
    }
    let mut invoices = rows(&c, &format!("SELECT v.*, {INV_PROFIT} profit, c.name customer, (SELECT name FROM workshops WHERE id=v.workshop_id) wsn FROM invoices v
        LEFT JOIN customers c ON c.id=v.customer_id WHERE v.machine_id=?1 ORDER BY v.date DESC, v.id DESC"), [id])?;
    for v in invoices.iter_mut() {
        let vid = v["id"].as_i64().unwrap_or(0);
        v["items"] = json!(rows(&c, "SELECT name,origin,unit,qty,price,cost,warranty FROM invoice_items WHERE invoice_id=?1 ORDER BY id", [vid])?);
    }
    let fits = rows(&c, &format!("SELECT p.id,p.code,p.name,p.price,p.qty FROM parts p, machines m WHERE m.id=?1 AND {FITS} ORDER BY p.name"), [id])?;
    Ok(json!({ "machine": m, "jobs": jobs, "invoices": invoices, "fits": fits }))
}

#[tauri::command]
fn machine_save(s: S, item: Value) -> R<i64> {
    upsert(&lock(&s), "machines", &["code", "name", "type_id", "customer_id", "brand", "model", "year", "serial", "plate", "hours", "interval_days", "last_service", "next_service", "notes", "image"], &item)
}

#[tauri::command]
fn machine_delete(s: S, id: i64) -> R<()> {
    lock(&s).execute("DELETE FROM machines WHERE id=?1", [id]).map(|_| ()).map_err(e)
}

/* ---------- قطع الغيار ---------- */

/// القطعة تناسب الآلية إذا رُبطت بنوعها أو بالآلية نفسها مباشرة
const FITS: &str = "(EXISTS(SELECT 1 FROM part_fits x WHERE x.part_id=p.id AND x.type_id=m.type_id) OR EXISTS(SELECT 1 FROM machine_fits y WHERE y.part_id=p.id AND y.machine_id=m.id))";

/// كل آلية أو معدة مع قطع الغيار المرتبطة بها أو بنوعها وأسعارها
#[tauri::command]
fn machine_parts(s: S, f: Value) -> R<Vec<Value>> {
    rows(&lock(&s), &format!("SELECT m.id machine_id, mt.name type_name, m.name machine, m.code machine_code, m.serial, m.brand machine_brand, m.model, m.year, m.plate, c.name customer,
        p.id part_id, p.code part_code, p.name part, pc.name category, p.brand, p.unit, p.price, p.cost, p.qty, p.location
        FROM machines m LEFT JOIN machine_types mt ON mt.id=m.type_id JOIN parts p ON {FITS}
        LEFT JOIN part_categories pc ON pc.id=p.category_id LEFT JOIN customers c ON c.id=m.customer_id
        WHERE (?1='' OR m.name LIKE '%'||?1||'%' OR m.code LIKE '%'||?1||'%' OR p.name LIKE '%'||?1||'%' OR p.code LIKE '%'||?1||'%' OR c.name LIKE '%'||?1||'%')
          AND (?2=0 OR m.type_id=?2) AND (?3=0 OR m.id=?3)
        ORDER BY mt.name, m.name, m.id, p.name"), params![q(&f, "q"), id(&f, "type_id"), id(&f, "machine_id")])
}

#[tauri::command]
fn parts_list(s: S, f: Value) -> R<Vec<Value>> {
    rows(&lock(&s), "SELECT p.*, pc.name cat,
        (SELECT group_concat(mt.name,'، ') FROM part_fits x JOIN machine_types mt ON mt.id=x.type_id WHERE x.part_id=p.id) types,
        (SELECT json_group_array(type_id) FROM part_fits WHERE part_id=p.id) type_ids,
        (SELECT group_concat(m.name,'، ') FROM machine_fits y JOIN machines m ON m.id=y.machine_id WHERE y.part_id=p.id) machines,
        (SELECT json_group_array(machine_id) FROM machine_fits WHERE part_id=p.id) machine_ids
        FROM parts p LEFT JOIN part_categories pc ON pc.id=p.category_id
        WHERE (?1='' OR p.name LIKE '%'||?1||'%' OR p.code LIKE '%'||?1||'%' OR p.brand LIKE '%'||?1||'%')
        AND (?2=0 OR p.category_id=?2)
        AND (?3=0 OR EXISTS(SELECT 1 FROM part_fits WHERE part_id=p.id AND type_id=?3))
        AND (?4=0 OR p.qty<=p.min_qty)
        ORDER BY pc.name, p.name LIMIT 2000", params![q(&f, "q"), id(&f, "category_id"), id(&f, "type_id"), f["low"].as_bool().unwrap_or(false) as i64])
}

#[tauri::command]
fn part_save(s: S, item: Value, fits: Vec<i64>, machines: Option<Vec<i64>>) -> R<i64> {
    let mut c = lock(&s);
    let tx = c.transaction().map_err(e)?;
    let old = match item["id"].as_i64() {
        Some(i) => one(&tx, "SELECT cost, price FROM parts WHERE id=?1", [i])?,
        None => Value::Null,
    };
    let pid = upsert(&tx, "parts", &["code", "name", "category_id", "brand", "unit", "cost", "price", "qty", "min_qty", "location", "notes", "image", "warranty"], &item)?;
    let (cost, price) = (num(&item["cost"]), num(&item["price"]));
    if old.is_null() || num(&old["cost"]) != cost || num(&old["price"]) != price {
        tx.execute("INSERT INTO part_prices(part_id,date,cost,price) VALUES(?1,?2,?3,?4)", params![pid, today(), cost, price]).map_err(e)?;
    }
    tx.execute("DELETE FROM part_fits WHERE part_id=?1", [pid]).map_err(e)?;
    for t in fits {
        tx.execute("INSERT OR IGNORE INTO part_fits VALUES(?1,?2)", [pid, t]).map_err(e)?;
    }
    // ربط القطعة بآليات ومعدات محددة إضافة إلى أنواعها
    if let Some(ms) = machines {
        tx.execute("DELETE FROM machine_fits WHERE part_id=?1", [pid]).map_err(e)?;
        for m in ms {
            tx.execute("INSERT OR IGNORE INTO machine_fits VALUES(?1,?2)", [pid, m]).map_err(e)?;
        }
    }
    tx.commit().map_err(e)?;
    Ok(pid)
}

#[tauri::command]
fn part_delete(s: S, id: i64) -> R<()> {
    lock(&s).execute("DELETE FROM parts WHERE id=?1", [id]).map(|_| ()).map_err(e)
}

#[tauri::command]
fn part_prices(s: S, id: i64) -> R<Vec<Value>> {
    rows(&lock(&s), "SELECT date, cost, price FROM part_prices WHERE part_id=?1 ORDER BY id DESC", [id])
}

/* ---------- حركة المخزون المشتركة ---------- */

fn stock(c: &Connection, table: &str, fk: &str, owner: i64, sign: f64) -> R<()> {
    c.execute(&format!("UPDATE parts SET qty = qty + ?1 * (SELECT SUM(qty) FROM {table} WHERE {fk}=?2 AND part_id=parts.id)
        WHERE id IN (SELECT part_id FROM {table} WHERE {fk}=?2)"), params![sign, owner]).map_err(e)?;
    if sign < 0.0 {
        if let Some(n) = one(c, &format!("SELECT p.name, p.qty + (SELECT SUM(qty) FROM {table} WHERE {fk}=?1 AND part_id=p.id) have
            FROM parts p WHERE p.qty < 0 AND p.id IN (SELECT part_id FROM {table} WHERE {fk}=?1)"), [owner])?.as_object() {
            return Err(format!("الكمية غير كافية من «{}»، المتوفر: {}", n["name"].as_str().unwrap_or(""), num(&n["have"])));
        }
    }
    Ok(())
}

fn write_items(c: &Connection, table: &str, fk: &str, owner: i64, items: &[Value]) -> R<f64> {
    let mut sum = 0.0;
    for it in items {
        let (qt, pr) = (num(&it["qty"]), num(&it["price"]));
        if qt <= 0.0 { continue; }
        sum += qt * pr;
        // كلفة الشراء تُحفظ مع البند ليُحسب الربح حتى لو تغيّر سعر القطعة لاحقاً
        c.execute(&format!("INSERT INTO {table}({fk},part_id,code,name,qty,price,cost,warranty) VALUES(?1,?2,?3,?4,?5,?6,COALESCE(?7,(SELECT cost FROM parts WHERE id=?2),0),?8)"),
            params![owner, it["part_id"].as_i64(), it["code"].as_str(), it["name"].as_str().unwrap_or(""), qt, pr, it["cost"].as_f64(), it["warranty"].as_str().filter(|x| !x.is_empty())]).map_err(e)?;
    }
    Ok(sum)
}

fn next_no<P: rusqlite::ToSql>(c: &Connection, sql: &str, prefix: &str, p: P) -> R<String> {
    Ok(format!("{prefix}-{:04}", scalar(c, sql, [p])? as i64 + 1))
}

/* ---------- أوامر الصيانة ---------- */

/// الربح: أجور العمل ربح صافٍ، وربح القطع = سعر البيع − سعر الشراء، مطروحاً منه الخصم
const JOB_PROFIT: &str = "(j.labor_total + (SELECT COALESCE(SUM(qty*(price-COALESCE(cost,0))),0) FROM job_parts WHERE job_id=j.id) - COALESCE(j.discount,0))";
const INV_PROFIT: &str = "((SELECT COALESCE(SUM(qty*(price-COALESCE(cost,0))),0) FROM invoice_items WHERE invoice_id=v.id) - COALESCE(v.discount,0))";

#[tauri::command]
fn jobs_list(s: S, f: Value) -> R<Vec<Value>> {
    rows(&lock(&s), &format!("SELECT j.id,j.no,j.date_in,j.date_out,j.status,j.complaint,j.total,j.paid, {JDUE} due, {JOB_PROFIT} profit, m.name machine, m.code machine_code, m.serial machine_serial, mt.name type_name, c.name customer
        FROM jobs j LEFT JOIN machines m ON m.id=j.machine_id LEFT JOIN machine_types mt ON mt.id=m.type_id LEFT JOIN customers c ON c.id=COALESCE(j.customer_id,m.customer_id)
        WHERE j.workshop_id=?4 AND (?1='' OR j.no LIKE '%'||?1||'%' OR m.name LIKE '%'||?1||'%' OR m.code LIKE '%'||?1||'%' OR c.name LIKE '%'||?1||'%' OR j.complaint LIKE '%'||?1||'%')
        AND (?2=0 OR c.id=?2) AND (?3=0 OR j.machine_id=?3) ORDER BY j.date_in DESC, j.id DESC LIMIT 1000"),
        params![q(&f, "q"), id(&f, "customer_id"), id(&f, "machine_id"), ws(&s)])
}

#[tauri::command]
fn job_get(s: S, id: i64) -> R<Value> {
    let c = lock(&s);
    Ok(json!({
        "job": one(&c, "SELECT j.*, m.name machine, m.code machine_code, m.serial machine_serial, mt.name type_name, c.name customer, c.phone, c.address
            FROM jobs j LEFT JOIN machines m ON m.id=j.machine_id LEFT JOIN machine_types mt ON mt.id=m.type_id LEFT JOIN customers c ON c.id=COALESCE(j.customer_id,m.customer_id) WHERE j.id=?1", [id])?,
        "parts": rows(&c, "SELECT part_id,code,name,qty,price,cost,warranty FROM job_parts WHERE job_id=?1 ORDER BY id", [id])?,
        "labor": rows(&c, "SELECT work,amount,warranty FROM job_labor WHERE job_id=?1 ORDER BY id", [id])?,
        "returns": rows(&c, "SELECT id,no,date,total FROM invoices WHERE kind='return' AND ref_kind='job' AND ref_id=?1 ORDER BY id", [id])?,
    }))
}

#[tauri::command]
fn job_save(s: S, job: Value, parts: Vec<Value>, labor: Vec<Value>) -> R<i64> {
    let w = ws(&s);
    let mut c = lock(&s);
    let tx = c.transaction().map_err(e)?;
    let mut j = job.clone();
    let mut old_machine = None;
    if let Some(i) = j["id"].as_i64() {
        old_machine = tx.query_row("SELECT machine_id FROM jobs WHERE id=?1", [i], |r| r.get::<_, Option<i64>>(0)).ok().flatten();
        stock(&tx, "job_parts", "job_id", i, 1.0)?;
        tx.execute("DELETE FROM job_parts WHERE job_id=?1", [i]).map_err(e)?;
        tx.execute("DELETE FROM job_labor WHERE job_id=?1", [i]).map_err(e)?;
        j["workshop_id"] = json!(scalar(&tx, "SELECT workshop_id FROM jobs WHERE id=?1", [i])? as i64);
    } else {
        j["workshop_id"] = json!(w);
        j["no"] = json!(next_no(&tx, "SELECT COALESCE(MAX(CAST(SUBSTR(no,5) AS INTEGER)),0) FROM jobs WHERE workshop_id=?1", "JOB", w)?);
    }
    let jid = upsert(&tx, "jobs", &["no", "workshop_id", "customer_id", "machine_id", "date_in", "date_out", "status", "complaint", "diagnosis", "work_done", "discount", "paid", "notes"], &j)?;
    let pt = write_items(&tx, "job_parts", "job_id", jid, &parts)?;
    stock(&tx, "job_parts", "job_id", jid, -1.0)?;
    let mut lt = 0.0;
    for l in &labor {
        let a = num(&l["amount"]);
        if l["work"].as_str().unwrap_or("").trim().is_empty() && a == 0.0 { continue; }
        lt += a;
        let wk = l["work"].as_str().unwrap_or("").trim();
        tx.execute("INSERT INTO job_labor(job_id,work,amount,warranty) VALUES(?1,?2,?3,?4)", params![jid, wk, a, l["warranty"].as_str().filter(|x| !x.is_empty())]).map_err(e)?;
        // كل وصف عمل يُحفظ مرة واحدة بطاقةً جاهزة بآخر كلفة وضمان استُخدما
        if !wk.is_empty() {
            tx.execute("INSERT INTO works(type_id,work,amount,warranty,uses,last) VALUES(COALESCE((SELECT type_id FROM machines WHERE id=?5),0),?1,?2,?3,1,?4)
                ON CONFLICT(type_id,work) DO UPDATE SET amount=excluded.amount, warranty=excluded.warranty, uses=uses+1, last=excluded.last",
                params![wk, a, l["warranty"].as_str().filter(|x| !x.is_empty()), j["date_in"].as_str().unwrap_or(""), j["machine_id"].as_i64()]).map_err(e)?;
        }
    }
    tx.execute("UPDATE jobs SET parts_total=?1, labor_total=?2, total=?1+?2-COALESCE(discount,0) WHERE id=?3", params![pt, lt, jid]).map_err(e)?;
    // آخر صيانة = تاريخ آخر أمر صيانة للآلية، ومنه يُحسب موعد الصيانة الدورية القادمة
    if let Some(m) = old_machine { sync_machine(&tx, m)?; }
    let mid: i64 = tx.query_row("SELECT COALESCE(machine_id,0) FROM jobs WHERE id=?1", [jid], |r| r.get(0)).map_err(e)?;
    sync_machine(&tx, mid)?;
    tx.commit().map_err(e)?;
    Ok(jid)
}

pub fn sync_machine(c: &Connection, mid: i64) -> R<()> {
    if mid == 0 { return Ok(()); }
    c.execute("UPDATE machines SET last_service=(SELECT MAX(date_in) FROM jobs WHERE machine_id=?1 AND date_in<>''),
        next_service = CASE WHEN interval_days>0 AND (SELECT MAX(date_in) FROM jobs WHERE machine_id=?1 AND date_in<>'') IS NOT NULL
            THEN date((SELECT MAX(date_in) FROM jobs WHERE machine_id=?1 AND date_in<>''), '+'||interval_days||' days') ELSE next_service END
        WHERE id=?1", [mid]).map_err(e)?;
    Ok(())
}

#[tauri::command]
fn job_delete(s: S, id: i64) -> R<()> {
    let mut c = lock(&s);
    if scalar(&c, "SELECT COUNT(*) FROM invoices WHERE kind='return' AND ref_kind='job' AND ref_id=?1", [id])? > 0.0 {
        return Err("لا يمكن حذف أمر صيانة سُجّل عليه راجع؛ احذف الراجع أولاً".into());
    }
    let tx = c.transaction().map_err(e)?;
    stock(&tx, "job_parts", "job_id", id, 1.0)?;
    let mid: i64 = tx.query_row("SELECT COALESCE(machine_id,0) FROM jobs WHERE id=?1", [id], |r| r.get(0)).unwrap_or(0);
    tx.execute("DELETE FROM jobs WHERE id=?1", [id]).map_err(e)?;
    sync_machine(&tx, mid)?;
    tx.commit().map_err(e)
}

/* ---------- فواتير البيع وعروض الأسعار ---------- */

#[tauri::command]
fn invoices_list(s: S, f: Value) -> R<Vec<Value>> {
    rows(&lock(&s), &format!("SELECT v.id,v.no,v.kind,v.date,v.valid_until,v.total,v.paid, {VDUE} due, {INV_PROFIT} profit, c.name customer, m.name machine,
        (SELECT COUNT(*) FROM invoice_items WHERE invoice_id=v.id) items
        FROM invoices v LEFT JOIN customers c ON c.id=v.customer_id LEFT JOIN machines m ON m.id=v.machine_id
        WHERE v.workshop_id=?3 AND v.kind=?1 AND (?2='' OR v.no LIKE '%'||?2||'%' OR c.name LIKE '%'||?2||'%' OR m.name LIKE '%'||?2||'%')
        ORDER BY v.date DESC, v.id DESC LIMIT 1000"), params![q(&f, "kind"), q(&f, "q"), ws(&s)])
}

#[tauri::command]
fn invoice_get(s: S, id: i64) -> R<Value> {
    let c = lock(&s);
    Ok(json!({
        "invoice": one(&c, "SELECT v.*, c.name customer, c.phone, c.address, m.name machine, m.code machine_code, m.serial machine_serial, mt.name type_name
            FROM invoices v LEFT JOIN customers c ON c.id=v.customer_id LEFT JOIN machines m ON m.id=v.machine_id LEFT JOIN machine_types mt ON mt.id=m.type_id WHERE v.id=?1", [id])?,
        "items": rows(&c, "SELECT part_id,code,name,origin,unit,qty,price,cost,warranty,kind,src_line FROM invoice_items WHERE invoice_id=?1 ORDER BY id", [id])?,
        "returns": rows(&c, "SELECT id,no,date,total FROM invoices WHERE kind='return' AND ref_kind='sale' AND ref_id=?1 ORDER BY id", [id])?,
    }))
}

#[tauri::command]
fn invoice_save(s: S, inv: Value, items: Vec<Value>) -> R<i64> {
    let w = ws(&s);
    let mut c = lock(&s);
    let tx = c.transaction().map_err(e)?;
    let mut v = inv.clone();
    let kind = if v["kind"] == "quote" { "quote" } else { "sale" };
    v["kind"] = json!(kind);
    match v["id"].as_i64() {
        Some(i) => {
            tx.execute("DELETE FROM invoice_items WHERE invoice_id=?1", [i]).map_err(e)?;
            v["workshop_id"] = json!(scalar(&tx, "SELECT workshop_id FROM invoices WHERE id=?1", [i])? as i64);
        }
        None => {
            let p = if kind == "sale" { "INV" } else { "QUO" };
            v["workshop_id"] = json!(w);
            v["no"] = json!(next_no(&tx, &format!("SELECT COALESCE(MAX(CAST(SUBSTR(no,5) AS INTEGER)),0) FROM invoices WHERE kind='{kind}' AND workshop_id=?1"), p, w)?);
        }
    }
    let vid = upsert(&tx, "invoices", &["no", "workshop_id", "kind", "date", "valid_until", "customer_id", "machine_id", "discount", "paid", "notes"], &v)?;
    // البيع بنظام التجهيز: الفواتير لا تحرّك المخزون
    let mut t = 0.0;
    for it in &items {
        let (qt, pr) = (num(&it["qty"]), num(&it["price"]));
        if qt <= 0.0 || it["name"].as_str().unwrap_or("").trim().is_empty() { continue; }
        t += qt * pr;
        tx.execute("INSERT INTO invoice_items(invoice_id,part_id,code,name,origin,unit,qty,price,cost,warranty) VALUES(?1,?2,?3,?4,?5,?6,?7,?8,?9,?10)",
            params![vid, it["part_id"].as_i64(), it["code"].as_str(), it["name"].as_str(), it["origin"].as_str(), it["unit"].as_str(), qt, pr, num(&it["cost"]), it["warranty"].as_str().filter(|x| !x.is_empty())]).map_err(e)?;
    }
    tx.execute("UPDATE invoices SET total=?1-COALESCE(discount,0) WHERE id=?2", params![t, vid]).map_err(e)?;
    tx.commit().map_err(e)?;
    Ok(vid)
}

#[tauri::command]
fn invoice_delete(s: S, id: i64) -> R<()> {
    let c = lock(&s);
    if scalar(&c, "SELECT COUNT(*) FROM invoices WHERE kind='return' AND ref_kind='sale' AND ref_id=?1", [id])? > 0.0 {
        return Err("لا يمكن حذف فاتورة سُجّل عليها راجع؛ احذف الراجع أولاً".into());
    }
    c.execute("DELETE FROM invoices WHERE id=?1", [id]).map(|_| ()).map_err(e)
}

/* ---------- الراجع: إرجاع مواد من فاتورة بيع أو أعمال من أمر صيانة ---------- */

/// سطور المستند الأصلي مع ما أُرجع منها سابقاً، ليُحدَّد ما يمكن إرجاعه
#[tauri::command]
fn return_source(s: S, kind: String, id: i64, except: Option<i64>) -> R<Value> {
    let c = lock(&s);
    let ex = except.unwrap_or(0);
    let done = "(SELECT COALESCE(SUM(ri.qty),0) FROM invoice_items ri JOIN invoices r ON r.id=ri.invoice_id WHERE r.kind='return' AND r.id<>?2 AND ri.src_line=";
    let (head, lines) = if kind == "job" {
        (one(&c, "SELECT j.id, j.no, j.date_in date, j.customer_id, j.machine_id, c.name customer, c.address, c.phone, m.name machine, m.code machine_code, m.serial machine_serial, mt.name type_name
            FROM jobs j LEFT JOIN machines m ON m.id=j.machine_id LEFT JOIN machine_types mt ON mt.id=m.type_id LEFT JOIN customers c ON c.id=COALESCE(j.customer_id,m.customer_id) WHERE j.id=?1", [id])?,
         rows(&c, &format!("SELECT 'l:'||l.id src_line, 'labor' kind, NULL part_id, COALESCE(NULLIF(l.work,''),'أجور عمل') name, '' origin, '' unit, 1 qty, l.amount price, 0 cost, l.warranty,
                {done}'l:'||l.id) returned FROM job_labor l WHERE l.job_id=?1 AND l.amount>0
            UNION ALL SELECT 'p:'||p.id, 'part', p.part_id, p.name, '', '', p.qty, p.price, p.cost, p.warranty, {done}'p:'||p.id) FROM job_parts p WHERE p.job_id=?1"), params![id, ex])?)
    } else {
        (one(&c, "SELECT v.id, v.no, v.date, v.customer_id, v.machine_id, c.name customer, c.address, c.phone, m.name machine, m.code machine_code, m.serial machine_serial, mt.name type_name
            FROM invoices v LEFT JOIN customers c ON c.id=v.customer_id LEFT JOIN machines m ON m.id=v.machine_id LEFT JOIN machine_types mt ON mt.id=m.type_id WHERE v.id=?1 AND v.kind='sale'", [id])?,
         rows(&c, &format!("SELECT 'i:'||i.id src_line, 'part' kind, i.part_id, i.name, i.origin, i.unit, i.qty, i.price, i.cost, i.warranty, {done}'i:'||i.id) returned
            FROM invoice_items i WHERE i.invoice_id=?1 ORDER BY i.id"), params![id, ex])?)
    };
    if head.is_null() { return Err("المستند الأصلي غير موجود".into()); }
    Ok(json!({ "doc": head, "lines": lines }))
}

/// المستندات التي يمكن الإرجاع منها: فواتير البيع وأوامر الصيانة في الورشة الحالية
#[tauri::command]
fn return_docs(s: S, q: String) -> R<Vec<Value>> {
    rows(&lock(&s), "SELECT * FROM (
        SELECT 'sale' kind, v.id, v.no, v.date, v.total, c.name customer, m.name machine FROM invoices v LEFT JOIN customers c ON c.id=v.customer_id
          LEFT JOIN machines m ON m.id=v.machine_id WHERE v.kind='sale' AND v.workshop_id=?2
        UNION ALL SELECT 'job', j.id, j.no, j.date_in, j.total, c.name, m.name FROM jobs j LEFT JOIN machines m ON m.id=j.machine_id
          LEFT JOIN customers c ON c.id=COALESCE(j.customer_id,m.customer_id) WHERE j.workshop_id=?2)
        WHERE ?1='' OR no LIKE '%'||?1||'%' OR customer LIKE '%'||?1||'%' OR machine LIKE '%'||?1||'%' ORDER BY date DESC, id DESC LIMIT 60", params![q, ws(&s)])
}

#[tauri::command]
fn returns_list(s: S, q: String) -> R<Vec<Value>> {
    rows(&lock(&s), "SELECT r.id, r.no, r.date, r.total, r.paid, r.ref_kind, r.reason, c.name customer, m.name machine,
        CASE r.ref_kind WHEN 'job' THEN (SELECT no FROM jobs WHERE id=r.ref_id) ELSE (SELECT no FROM invoices WHERE id=r.ref_id) END ref_no,
        (SELECT COUNT(*) FROM invoice_items WHERE invoice_id=r.id) items
        FROM invoices r LEFT JOIN customers c ON c.id=r.customer_id LEFT JOIN machines m ON m.id=r.machine_id
        WHERE r.kind='return' AND r.workshop_id=?2 AND (?1='' OR r.no LIKE '%'||?1||'%' OR c.name LIKE '%'||?1||'%' OR m.name LIKE '%'||?1||'%')
        ORDER BY r.date DESC, r.id DESC LIMIT 1000", params![q, ws(&s)])
}

#[tauri::command]
fn return_save(s: S, ret: Value, items: Vec<Value>) -> R<i64> {
    let w = ws(&s);
    let mut c = lock(&s);
    let tx = c.transaction().map_err(e)?;
    let mut r = ret.clone();
    r["kind"] = json!("return");
    let rk = if r["ref_kind"] == "job" { "job" } else { "sale" };
    r["ref_kind"] = json!(rk);
    let self_id = r["id"].as_i64().unwrap_or(0);
    match r["id"].as_i64() {
        Some(i) => {
            tx.execute("DELETE FROM invoice_items WHERE invoice_id=?1", [i]).map_err(e)?;
            r["workshop_id"] = json!(scalar(&tx, "SELECT workshop_id FROM invoices WHERE id=?1", [i])? as i64);
        }
        None => {
            r["workshop_id"] = json!(w);
            r["no"] = json!(next_no(&tx, "SELECT COALESCE(MAX(CAST(SUBSTR(no,5) AS INTEGER)),0) FROM invoices WHERE kind='return' AND workshop_id=?1", "RET", w)?);
        }
    }
    let rid = upsert(&tx, "invoices", &["no", "workshop_id", "kind", "date", "customer_id", "machine_id", "ref_kind", "ref_id", "reason", "paid", "notes"], &r)?;
    let mut t = 0.0;
    for it in &items {
        let (qt, pr) = (num(&it["qty"]), num(&it["price"]));
        if qt <= 0.0 { continue; }
        let src = it["src_line"].as_str().unwrap_or("");
        // لا يُرجع أكثر مما في المستند الأصلي مطروحاً منه ما أُرجع سابقاً
        let (tbl, lid) = match src.split_once(':') { Some(("i", x)) => ("invoice_items", x), Some(("l", x)) => ("job_labor", x), Some(("p", x)) => ("job_parts", x), _ => ("", "") };
        if tbl.is_empty() { return Err("سطر غير معروف في الراجع".into()); }
        let orig = scalar(&tx, &format!("SELECT {} FROM {tbl} WHERE id=?1", if tbl == "job_labor" { "1" } else { "qty" }), [lid])?;
        let prev = scalar(&tx, "SELECT COALESCE(SUM(ri.qty),0) FROM invoice_items ri JOIN invoices x ON x.id=ri.invoice_id WHERE x.kind='return' AND x.id<>?2 AND ri.src_line=?1", params![src, self_id])?;
        if qt > orig - prev + 1e-9 {
            return Err(format!("الكمية المرجعة من «{}» أكبر من المتبقي ({})", it["name"].as_str().unwrap_or(""), orig - prev));
        }
        t += qt * pr;
        tx.execute("INSERT INTO invoice_items(invoice_id,part_id,name,origin,unit,qty,price,cost,warranty,kind,src_line) VALUES(?1,?2,?3,?4,?5,?6,?7,?8,?9,?10,?11)",
            params![rid, it["part_id"].as_i64(), it["name"].as_str(), it["origin"].as_str(), it["unit"].as_str(), qt, pr, num(&it["cost"]), it["warranty"].as_str(), it["kind"].as_str(), src]).map_err(e)?;
    }
    if t <= 0.0 { return Err("حدد كمية مرجعة لمادة أو عمل واحد على الأقل".into()); }
    tx.execute("UPDATE invoices SET total=?1, discount=0 WHERE id=?2", params![t, rid]).map_err(e)?;
    tx.commit().map_err(e)?;
    Ok(rid)
}

/// بطاقات أوصاف العمل المحفوظة
#[tauri::command]
fn works_list(s: S, type_id: Option<i64>) -> R<Vec<Value>> {
    // أوصاف كل نوع آلية منفصلة عن غيره
    rows(&lock(&s), "SELECT * FROM works WHERE type_id=?1 ORDER BY uses DESC, work", [type_id.unwrap_or(0)])
}

#[tauri::command]
fn work_delete(s: S, id: i64) -> R<()> {
    lock(&s).execute("DELETE FROM works WHERE id=?1", [id]).map(|_| ()).map_err(e)
}

/// الملاحظات المكتوبة عند الطباعة تُحفظ مع المستند
#[tauri::command]
fn doc_notes(s: S, kind: String, id: i64, notes: String) -> R<()> {
    let t = if kind == "job" { "jobs" } else { "invoices" };
    lock(&s).execute(&format!("UPDATE {t} SET notes=NULLIF(?1,'') WHERE id=?2"), params![notes.trim(), id]).map(|_| ()).map_err(e)
}

/* ---------- الكشوفات الرسمية: أدوات احتياطية ثم أجور عمل لزبون خلال فترة ---------- */

/// المتبقي على المستند بعد المدفوع والراجع غير المعاد نقداً: صفر أو أقل يعني مسدداً بالكامل
const VDUE: &str = "(v.total - v.paid - COALESCE((SELECT SUM(r.total-r.paid) FROM invoices r WHERE r.kind='return' AND r.ref_kind='sale' AND r.ref_id=v.id),0))";
const JDUE: &str = "(j.total - j.paid - COALESCE((SELECT SUM(r.total-r.paid) FROM invoices r WHERE r.kind='return' AND r.ref_kind='job' AND r.ref_id=j.id),0))";

/// سطور الكشف من الفواتير وأوامر الصيانة المطلوبة (غير المسددة) لزبون أو لآلية خلال فترة، مطروحاً منها الراجع
#[tauri::command]
fn statement_source(s: S, f: Value) -> R<Value> {
    stmt_source(&lock(&s), &f, ws(&s))
}

pub fn stmt_source(c: &Connection, f: &Value, w: i64) -> R<Value> {
    let p = params![id(f, "customer_id"), q(f, "from"), q(f, "to"), id(f, "machine_id"), w];
    let ret = "(SELECT COALESCE(SUM(ri.qty),0) FROM invoice_items ri JOIN invoices r ON r.id=ri.invoice_id WHERE r.kind='return' AND ri.src_line=";
    let mach = "m.id machine_id, mt.name type_name, m.name machine, m.code machine_code, m.serial machine_serial, m.brand machine_brand, m.model machine_model, m.year machine_year, m.plate machine_plate";
    let vw = format!("v.kind='sale' AND (?1=0 OR v.customer_id=?1) AND v.date BETWEEN ?2 AND ?3 AND (?4=0 OR v.machine_id=?4) AND v.workshop_id=?5 AND {VDUE}>0.005");
    let jw = format!("(?1=0 OR COALESCE(j.customer_id,m.customer_id)=?1) AND j.date_in BETWEEN ?2 AND ?3 AND (?4=0 OR j.machine_id=?4) AND j.workshop_id=?5 AND {JDUE}>0.005");
    let parts = rows(c, &format!("SELECT * FROM (
        SELECT 'i:'||i.id src, 'sale:'||v.id dk, v.no doc, v.date, {mach}, i.name, i.origin, i.unit, i.qty - {ret}'i:'||i.id) qty, i.price
          FROM invoice_items i JOIN invoices v ON v.id=i.invoice_id LEFT JOIN machines m ON m.id=v.machine_id LEFT JOIN machine_types mt ON mt.id=m.type_id WHERE {vw}
        UNION ALL SELECT 'p:'||i.id, 'job:'||j.id, j.no, j.date_in, {mach}, i.name, p.brand, p.unit, i.qty - {ret}'p:'||i.id), i.price
          FROM job_parts i JOIN jobs j ON j.id=i.job_id LEFT JOIN parts p ON p.id=i.part_id LEFT JOIN machines m ON m.id=j.machine_id LEFT JOIN machine_types mt ON mt.id=m.type_id WHERE {jw})
        WHERE qty>0 ORDER BY date, doc"), p)?;
    let labor = rows(c, &format!("SELECT 'l:'||l.id src, 'job:'||j.id dk, j.no doc, j.date_in date, {mach}, COALESCE(NULLIF(l.work,''),'أجور عمل') name, l.amount price, l.warranty
        FROM job_labor l JOIN jobs j ON j.id=l.job_id LEFT JOIN machines m ON m.id=j.machine_id LEFT JOIN machine_types mt ON mt.id=m.type_id
        WHERE {jw} AND l.amount>0 AND {ret}'l:'||l.id)=0 ORDER BY j.date_in, j.no, l.id"), p)?;
    // المستندات المطلوبة مع ما سُدد منها جزئياً وخصوماتها
    let docs = rows(c, &format!("SELECT 'sale:'||v.id dk, 'sale' kind, v.no doc, v.date, v.total, v.discount, v.total-{VDUE} settled, {VDUE} due, c.name customer, {mach}
          FROM invoices v LEFT JOIN customers c ON c.id=v.customer_id LEFT JOIN machines m ON m.id=v.machine_id LEFT JOIN machine_types mt ON mt.id=m.type_id WHERE {vw}
        UNION ALL SELECT 'job:'||j.id, 'job', j.no, j.date_in, j.total, j.discount, j.total-{JDUE}, {JDUE}, c.name, {mach}
          FROM jobs j LEFT JOIN machines m ON m.id=j.machine_id LEFT JOIN machine_types mt ON mt.id=m.type_id LEFT JOIN customers c ON c.id=COALESCE(j.customer_id,m.customer_id) WHERE {jw}
        ORDER BY 4, 3"), p)?;
    Ok(json!({ "parts": parts, "labor": labor, "docs": docs }))
}

#[tauri::command]
fn statements_list(s: S, q: String) -> R<Vec<Value>> {
    rows(&lock(&s), "SELECT st.id, st.no, st.date, st.date_from, st.date_to, st.subject, st.total, c.name customer, m.name machine
        FROM statements st LEFT JOIN customers c ON c.id=st.customer_id LEFT JOIN machines m ON m.id=st.machine_id
        WHERE st.workshop_id=?2 AND (?1='' OR st.no LIKE '%'||?1||'%' OR c.name LIKE '%'||?1||'%' OR st.subject LIKE '%'||?1||'%')
        ORDER BY st.date DESC, st.id DESC", params![q, ws(&s)])
}

#[tauri::command]
fn statement_get(s: S, id: i64) -> R<Value> {
    one(&lock(&s), "SELECT st.*, c.name customer FROM statements st LEFT JOIN customers c ON c.id=st.customer_id WHERE st.id=?1", [id])
}

#[tauri::command]
fn statement_save(s: S, item: Value) -> R<i64> {
    let w = ws(&s);
    let c = lock(&s);
    let mut it = item.clone();
    if it["id"].is_null() {
        it["workshop_id"] = json!(w);
        it["no"] = json!(next_no(&c, "SELECT COALESCE(MAX(CAST(SUBSTR(no,5) AS INTEGER)),0) FROM statements WHERE workshop_id=?1", "STM", w)?);
    }
    let mut f = vec!["no", "date", "customer_id", "date_from", "date_to", "machine_id", "addressee", "subject", "intro", "outro", "sign_name", "sign_title", "copies", "opts", "data", "total"];
    if it["id"].is_null() { f.push("workshop_id"); }
    upsert(&c, "statements", &f, &it)
}

#[tauri::command]
fn statement_delete(s: S, id: i64) -> R<()> {
    lock(&s).execute("DELETE FROM statements WHERE id=?1", [id]).map(|_| ()).map_err(e)
}

/* ---------- العمال وأجورهم (لكل ورشة عمالها) ---------- */
// الاستحقاق والمكافأة تزيد ذمة العامل، والصرف والسلفة والخصم تنقصها
const BAL: &str = "(SELECT COALESCE(SUM(CASE WHEN kind IN ('earn','bonus') THEN amount ELSE -amount END),0) FROM worker_entries WHERE worker_id=w.id)";

/// الاستحقاق التلقائي: الأجر الأسبوعي في يوم الصرف المحدد، والشهري في يوم محدد من كل شهر
pub fn accrue(c: &Connection, w: i64, now: chrono::NaiveDate) -> R<()> {
    use chrono::{Datelike, Duration, NaiveDate};
    let cfg: Value = c.query_row("SELECT wage_cfg FROM workshops WHERE id=?1", [w], |r| r.get::<_, Option<String>>(0)).ok().flatten()
        .and_then(|x| serde_json::from_str(&x).ok()).unwrap_or(json!({}));
    if cfg["auto"].as_bool() == Some(false) { return Ok(()); }
    let wd = cfg["week_day"].as_u64().unwrap_or(4) as u32; // 0 الأحد … 6 السبت
    let md = cfg["month_day"].as_u64().unwrap_or(1).clamp(1, 31) as u32;
    let list = rows(c, "SELECT id, wage_type, rate, start, accrued_to FROM workers WHERE workshop_id=?1 AND active=1 AND wage_type IN ('weekly','monthly') AND rate>0", [w])?;
    let ymd = |d: NaiveDate| d.format("%Y-%m-%d").to_string();
    let parse = |v: &Value| v.as_str().and_then(|x| NaiveDate::parse_from_str(x, "%Y-%m-%d").ok());
    for wk in list {
        let id = wk["id"].as_i64().unwrap_or(0);
        let rate = num(&wk["rate"]);
        // بداية الاحتساب: آخر تاريخ استُحق عنده، وإلا تاريخ المباشرة، وإلا اليوم (بلا أثر رجعي)
        let Some(mut d) = parse(&wk["accrued_to"]).or_else(|| parse(&wk["start"]).map(|x| x - Duration::days(1))).or(Some(now)) else { continue };
        let mut n = 0;
        while d < now && n < 1200 {
            d += Duration::days(1);
            n += 1;
            let (due, note) = if wk["wage_type"] == "weekly" {
                (d.weekday().num_days_from_sunday() == wd, format!("أجر الأسبوع المنتهي في {}", d.format("%d/%m/%Y")))
            } else {
                let last = NaiveDate::from_ymd_opt(d.year() + (d.month() / 12) as i32, d.month() % 12 + 1, 1).map(|x| (x - Duration::days(1)).day()).unwrap_or(28);
                (d.day() == md.min(last), format!("راتب شهر {}/{}", d.month(), d.year()))
            };
            if due {
                c.execute("INSERT INTO worker_entries(worker_id,date,kind,amount,notes,auto) VALUES(?1,?2,'earn',?3,?4,1)", params![id, ymd(d), rate, note]).map_err(e)?;
            }
        }
        c.execute("UPDATE workers SET accrued_to=?1 WHERE id=?2", params![ymd(d.max(now)), id]).map_err(e)?;
    }
    Ok(())
}

#[tauri::command]
fn workers_list(s: S) -> R<Vec<Value>> {
    let today = chrono::Local::now().date_naive();
    accrue(&lock(&s), ws(&s), today)?;
    rows(&lock(&s), &format!("SELECT w.id,w.name,w.phone,w.craft,w.wage_type,w.rate,w.active,w.notes,w.photo,w.birth,w.start,
        (w.id_front IS NOT NULL OR w.id_back IS NOT NULL) has_id, {BAL} balance,
        (SELECT COALESCE(SUM(amount),0) FROM worker_entries WHERE worker_id=w.id AND kind IN ('earn','bonus') AND substr(date,1,7)=strftime('%Y-%m','now','localtime')) month_earn,
        (SELECT MAX(date) FROM worker_entries WHERE worker_id=w.id) last
        FROM workers w WHERE w.workshop_id=?1 ORDER BY w.active DESC, w.name"), [ws(&s)])
}

#[tauri::command]
fn worker_save(s: S, item: Value) -> R<i64> {
    let mut w = item.clone();
    if w["id"].is_null() { w["workshop_id"] = json!(ws(&s)); }
    let fields: &[&str] = if w["id"].is_null() { &["name", "phone", "craft", "wage_type", "rate", "active", "notes", "photo", "id_front", "id_back", "birth", "start", "workshop_id"] }
        else { &["name", "phone", "craft", "wage_type", "rate", "active", "notes", "photo", "id_front", "id_back", "birth", "start"] };
    let c = lock(&s);
    let id = upsert(&c, "workers", fields, &w)?;
    // تغيير تاريخ المباشرة إلى ما بعد آخر احتساب يعيد بدء الاحتساب منه
    c.execute("UPDATE workers SET accrued_to=NULL WHERE id=?1 AND start IS NOT NULL AND (accrued_to IS NULL OR start>accrued_to)", [id]).map_err(e)?;
    Ok(id)
}

#[tauri::command]
fn worker_ids(s: S, id: i64) -> R<Value> {
    one(&lock(&s), "SELECT id_front, id_back FROM workers WHERE id=?1", [id])
}

#[tauri::command]
fn worker_delete(s: S, id: i64) -> R<()> {
    lock(&s).execute("DELETE FROM workers WHERE id=?1", [id]).map(|_| ()).map_err(e)
}

#[tauri::command]
fn worker_entries(s: S, id: i64) -> R<Vec<Value>> {
    rows(&lock(&s), "SELECT * FROM worker_entries WHERE worker_id=?1 ORDER BY date DESC, id DESC", [id])
}

#[tauri::command]
fn entry_save(s: S, item: Value) -> R<i64> {
    upsert(&lock(&s), "worker_entries", &["worker_id", "date", "kind", "days", "amount", "notes"], &item)
}

#[tauri::command]
fn entry_delete(s: S, id: i64) -> R<()> {
    lock(&s).execute("DELETE FROM worker_entries WHERE id=?1", [id]).map(|_| ()).map_err(e)
}

/* ---------- المستخدمون وتسجيل الدخول ---------- */

fn hash(salt: &str, pass: &str) -> String {
    use sha2::{Digest, Sha256};
    let mut h = Sha256::digest(format!("{salt}:{pass}").as_bytes()).to_vec();
    for _ in 0..20000 { h = Sha256::digest(&h).to_vec(); }
    h.iter().map(|b| format!("{b:02x}")).collect()
}

fn new_salt(seed: &str) -> String {
    let t = std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).map(|d| d.as_nanos()).unwrap_or(0);
    hash(&format!("{t}{}", std::process::id()), seed)[..32].to_string()
}

const USER_COLS: &str = "id, name, username, role, perms, workshops, color, active, last_login";

fn is_admin(s: &S) -> R<()> {
    let uid = s.3.load(Ordering::Relaxed);
    let c = lock(s);
    if scalar(&c, "SELECT COUNT(*) FROM users", [])? == 0.0 || scalar(&c, "SELECT COUNT(*) FROM users WHERE id=?1 AND role='admin'", [uid])? > 0.0 { Ok(()) }
    else { Err("هذا الإجراء متاح لمدير النظام فقط".into()) }
}

#[tauri::command]
fn auth_state(s: S) -> R<Value> {
    let c = lock(&s);
    Ok(json!({
        "needs_setup": scalar(&c, "SELECT COUNT(*) FROM users", [])? == 0.0,
        "users": rows(&c, "SELECT id, name, username, role, color FROM users WHERE active=1 ORDER BY last_login DESC NULLS LAST, name", [])?,
    }))
}

#[tauri::command]
fn auth_setup(s: S, name: String, username: String, password: String) -> R<Value> {
    {
        let c = lock(&s);
        if scalar(&c, "SELECT COUNT(*) FROM users", [])? > 0.0 { return Err("تم إنشاء حساب المدير مسبقاً".into()); }
        let salt = new_salt(&username);
        c.execute("INSERT INTO users(name, username, pass, salt, role, workshops, color) VALUES(?1,?2,?3,?4,'admin','*','#D97757')",
            params![name.trim(), username.trim(), hash(&salt, &password), salt]).map_err(e)?;
    }
    login(s, username, password)
}

#[tauri::command]
fn login(s: S, username: String, password: String) -> R<Value> {
    let c = lock(&s);
    let u = one(&c, "SELECT id, pass, salt, active FROM users WHERE username=?1", [username.trim()])?;
    if u.is_null() || hash(u["salt"].as_str().unwrap_or(""), &password) != u["pass"].as_str().unwrap_or("-") {
        return Err("اسم المستخدم أو كلمة المرور غير صحيحة".into());
    }
    if u["active"].as_i64() == Some(0) { return Err("هذا الحساب موقوف، راجع مدير النظام".into()); }
    let id = u["id"].as_i64().unwrap_or(0);
    c.execute("UPDATE users SET last_login=datetime('now','localtime') WHERE id=?1", [id]).map_err(e)?;
    s.3.store(id, Ordering::Relaxed);
    one(&c, &format!("SELECT {USER_COLS} FROM users WHERE id=?1"), [id])
}

#[tauri::command]
fn logout(s: S) {
    s.3.store(0, Ordering::Relaxed);
}

#[tauri::command]
fn users_list(s: S) -> R<Vec<Value>> {
    is_admin(&s)?;
    rows(&lock(&s), &format!("SELECT {USER_COLS} FROM users ORDER BY role='admin' DESC, name"), [])
}

#[tauri::command]
fn user_save(s: S, item: Value, password: Option<String>) -> R<i64> {
    is_admin(&s)?;
    let me = s.3.load(Ordering::Relaxed);
    let c = lock(&s);
    if item["id"].as_i64() == Some(me) && (item["active"].as_i64() == Some(0) || item["role"] != "admin") {
        return Err("لا يمكنك إيقاف حسابك أو إزالة صلاحية المدير عنه".into());
    }
    let id = upsert(&c, "users", &["name", "username", "role", "perms", "workshops", "color", "active"], &item)
        .map_err(|x| if x.contains("UNIQUE") { "اسم المستخدم مستخدم مسبقاً".into() } else { x })?;
    if let Some(p) = password.filter(|p| !p.is_empty()) {
        let salt = new_salt(item["username"].as_str().unwrap_or(""));
        c.execute("UPDATE users SET pass=?1, salt=?2 WHERE id=?3", params![hash(&salt, &p), salt, id]).map_err(e)?;
    } else if scalar(&c, "SELECT COUNT(*) FROM users WHERE id=?1 AND pass IS NULL", [id])? > 0.0 {
        return Err("اكتب كلمة مرور للحساب الجديد".into());
    }
    Ok(id)
}

#[tauri::command]
fn user_delete(s: S, id: i64) -> R<()> {
    is_admin(&s)?;
    if id == s.3.load(Ordering::Relaxed) { return Err("لا يمكنك حذف حسابك".into()); }
    lock(&s).execute("DELETE FROM users WHERE id=?1", [id]).map(|_| ()).map_err(e)
}

#[tauri::command]
fn password_change(s: S, old: String, new: String) -> R<()> {
    let uid = s.3.load(Ordering::Relaxed);
    let c = lock(&s);
    let u = one(&c, "SELECT pass, salt FROM users WHERE id=?1", [uid])?;
    if hash(u["salt"].as_str().unwrap_or(""), &old) != u["pass"].as_str().unwrap_or("-") { return Err("كلمة المرور الحالية غير صحيحة".into()); }
    let salt = new_salt(&uid.to_string());
    c.execute("UPDATE users SET pass=?1, salt=?2 WHERE id=?3", params![hash(&salt, &new), salt, uid]).map(|_| ()).map_err(e)
}

/* ---------- المصاريف ---------- */

#[tauri::command]
fn expenses_list(s: S, f: Value) -> R<Value> {
    let c = lock(&s);
    let w = ws(&s);
    Ok(json!({
        "rows": rows(&c, "SELECT * FROM expenses WHERE workshop_id=?1 AND date BETWEEN ?2 AND ?3 AND (?4='' OR category LIKE '%'||?4||'%' OR description LIKE '%'||?4||'%')
            ORDER BY date DESC, id DESC", params![w, q(&f, "from"), q(&f, "to"), q(&f, "q")])?,
        "categories": rows(&c, "SELECT category name, COUNT(*) n FROM expenses WHERE category<>'' GROUP BY category ORDER BY n DESC", [])?,
    }))
}

#[tauri::command]
fn expense_save(s: S, item: Value) -> R<i64> {
    let mut x = item.clone();
    if x["id"].is_null() { x["workshop_id"] = json!(ws(&s)); }
    let f: &[&str] = if item["id"].is_null() { &["date", "category", "description", "amount", "workshop_id"] } else { &["date", "category", "description", "amount"] };
    upsert(&lock(&s), "expenses", f, &x)
}

#[tauri::command]
fn expense_delete(s: S, id: i64) -> R<()> {
    lock(&s).execute("DELETE FROM expenses WHERE id=?1", [id]).map(|_| ()).map_err(e)
}

/* ---------- الورش ---------- */

const WS_FIELDS: &[&str] = &["name", "phone", "address", "manager", "tax_no", "logo", "tax_id_front", "tax_id_back", "print_note", "design_id", "designs", "theme", "wage_cfg"];

#[tauri::command]
fn workshops_list(s: S) -> R<Vec<Value>> {
    rows(&lock(&s), "SELECT w.id, w.name, w.phone, w.address, w.manager, w.tax_no, w.logo, w.tax_id_front, w.tax_id_back, w.print_note, w.design_id, w.theme,
        (SELECT COUNT(*) FROM jobs WHERE workshop_id=w.id) jobs, (SELECT COUNT(*) FROM invoices WHERE workshop_id=w.id) invoices,
        (SELECT COUNT(*) FROM workers WHERE workshop_id=w.id) workers FROM workshops w ORDER BY w.id", [])
}

#[tauri::command]
fn workshop_save(s: S, item: Value) -> R<i64> {
    // تُحفظ الحقول المرسلة فقط حتى لا تُمسح نماذج الفواتير عند تعديل بيانات الورشة
    let f: Vec<&str> = WS_FIELDS.iter().copied().filter(|k| item.get(*k).is_some() || item["id"].is_null()).collect();
    upsert(&lock(&s), "workshops", &f, &item)
}

/// نماذج فواتير الورشة الحالية
#[tauri::command]
fn designs_get(s: S) -> R<Value> {
    let c = lock(&s);
    Ok(one(&c, "SELECT designs, design_id FROM workshops WHERE id=?1", [ws(&s)])?)
}

#[tauri::command]
fn designs_set(s: S, designs: String, active: Option<String>) -> R<()> {
    let c = lock(&s);
    c.execute("UPDATE workshops SET designs=?1, design_id=COALESCE(?2, design_id) WHERE id=?3", params![designs, active, ws(&s)]).map(|_| ()).map_err(e)
}

/// حجم العرض: تلقائي حسب الشاشة أو نسبة يختارها المستخدم
#[tauri::command]
fn ui_zoom(w: tauri::WebviewWindow, z: Option<f64>) -> R<f64> {
    let z = match z.filter(|x| *x > 0.0) {
        Some(x) => x,
        None => {
            let (lw, lh) = w.current_monitor().ok().flatten()
                .map(|m| (m.size().width as f64 / m.scale_factor(), m.size().height as f64 / m.scale_factor())).unwrap_or((1440.0, 900.0));
            ((lw / 1440.0).min(lh / 880.0).clamp(0.8, 1.4) * 20.0).round() / 20.0
        }
    };
    w.set_zoom(z).map_err(e)?;
    Ok(z)
}

#[tauri::command]
fn exec_report(s: S, f: Value) -> R<Value> {
    let w = if f["all"].as_bool().unwrap_or(false) { 0 } else { ws(&s) };
    report::exec(&lock(&s), q(&f, "from"), q(&f, "to"), w)
}

#[tauri::command]
fn workshop_delete(s: S, id: i64) -> R<()> {
    let c = lock(&s);
    if scalar(&c, "SELECT COUNT(*) FROM workshops", [])? < 2.0 { return Err("يجب أن تبقى ورشة واحدة على الأقل".into()); }
    if scalar(&c, "SELECT (SELECT COUNT(*) FROM jobs WHERE workshop_id=?1)+(SELECT COUNT(*) FROM invoices WHERE workshop_id=?1)", [id])? > 0.0 {
        return Err("لا يمكن حذف ورشة لديها أوامر صيانة أو فواتير".into());
    }
    c.execute("DELETE FROM workers WHERE workshop_id=?1", [id]).map_err(e)?;
    c.execute("DELETE FROM workshops WHERE id=?1", [id]).map(|_| ()).map_err(e)
}

/// تحديد الورشة التي يعمل عليها البرنامج الآن
#[tauri::command]
fn workshop_use(s: S, id: i64) -> R<i64> {
    let ok = scalar(&lock(&s), "SELECT COUNT(*) FROM workshops WHERE id=?1", [id])? > 0.0;
    let id = if ok { id } else { scalar(&lock(&s), "SELECT MIN(id) FROM workshops", [])? as i64 };
    s.2.store(id, Ordering::Relaxed);
    Ok(id)
}

/* ---------- اللوحة الرئيسية ---------- */

#[tauri::command]
fn dashboard(s: S) -> R<Value> {
    let w = ws(&s);
    let c = lock(&s);
    let m = "strftime('%Y-%m','now','localtime')";
    Ok(json!({
        "machines": scalar(&c, "SELECT COUNT(*) FROM machines", [])?,
        "parts": scalar(&c, "SELECT COUNT(*) FROM parts", [])?,
        "stock_value": scalar(&c, "SELECT SUM(qty*cost) FROM parts WHERE qty>0", [])?,
        "low": scalar(&c, "SELECT COUNT(*) FROM parts WHERE qty<=min_qty", [])?,
        "month_count": scalar(&c, &format!("SELECT COUNT(*) FROM jobs WHERE workshop_id=?1 AND substr(date_in,1,7)={m}"), [w])?,
        "month_sales": scalar(&c, &format!("SELECT SUM(CASE WHEN kind='sale' THEN total ELSE -total END) FROM invoices WHERE workshop_id=?1 AND (kind='sale' OR (kind='return' AND ref_kind='sale')) AND substr(date,1,7)={m}"), [w])?,
        "month_jobs": scalar(&c, &format!("SELECT (SELECT COALESCE(SUM(total),0) FROM jobs WHERE workshop_id=?1 AND substr(date_in,1,7)={m})
            - (SELECT COALESCE(SUM(total),0) FROM invoices WHERE workshop_id=?1 AND kind='return' AND ref_kind='job' AND substr(date,1,7)={m})"), [w])?,
        "month_labor": scalar(&c, &format!("SELECT SUM(labor_total) FROM jobs WHERE workshop_id=?1 AND substr(date_in,1,7)={m}"), [w])?,
        "month_profit": scalar(&c, &format!("SELECT (SELECT COALESCE(SUM({JOB_PROFIT}),0) FROM jobs j WHERE j.workshop_id=?1 AND substr(j.date_in,1,7)={m})
            + (SELECT COALESCE(SUM({INV_PROFIT}),0) FROM invoices v WHERE v.workshop_id=?1 AND v.kind='sale' AND substr(v.date,1,7)={m})
            - (SELECT COALESCE(SUM({INV_PROFIT}),0) FROM invoices v WHERE v.workshop_id=?1 AND v.kind='return' AND substr(v.date,1,7)={m})"), [w])?,
        "month_expenses": scalar(&c, &format!("SELECT SUM(amount) FROM expenses WHERE workshop_id=?1 AND substr(date,1,7)={m}"), [w])?,
        "month_wages": scalar(&c, &format!("SELECT SUM(e.amount) FROM worker_entries e JOIN workers w ON w.id=e.worker_id
            WHERE w.workshop_id=?1 AND e.kind IN ('earn','bonus') AND substr(e.date,1,7)={m}"), [w])?,
        "due": rows(&c, "SELECT m.id,m.code,m.name,m.next_service, mt.name type_name FROM machines m LEFT JOIN machine_types mt ON mt.id=m.type_id
            WHERE m.next_service IS NOT NULL AND m.next_service <= date('now','localtime','+7 days') ORDER BY m.next_service LIMIT 8", [])?,
        "recent": rows(&c, "SELECT j.id,j.no,j.date_in,j.total,m.name machine,c.name customer FROM jobs j LEFT JOIN machines m ON m.id=j.machine_id
            LEFT JOIN customers c ON c.id=COALESCE(j.customer_id,m.customer_id) WHERE j.workshop_id=?1 ORDER BY j.id DESC LIMIT 6", [w])?,
        "low_list": rows(&c, "SELECT id,code,name,qty,min_qty,unit FROM parts WHERE qty<=min_qty ORDER BY qty-min_qty LIMIT 8", [])?,
        "trend": rows(&c, &format!("WITH RECURSIVE mo(k,i) AS (SELECT strftime('%Y-%m','now','localtime'),0 UNION ALL
            SELECT strftime('%Y-%m',date('now','localtime','start of month','-'||(i+1)||' months')),i+1 FROM mo WHERE i<5)
            SELECT k month, (SELECT COALESCE(SUM(CASE WHEN kind='sale' THEN total ELSE -total END),0) FROM invoices WHERE workshop_id=?1 AND (kind='sale' OR (kind='return' AND ref_kind='sale')) AND substr(date,1,7)=k) sales,
            (SELECT COALESCE(SUM(total),0) FROM jobs WHERE workshop_id=?1 AND substr(date_in,1,7)=k) jobs,
            (SELECT COALESCE(SUM({JOB_PROFIT}),0) FROM jobs j WHERE j.workshop_id=?1 AND substr(j.date_in,1,7)=k)
            + (SELECT COALESCE(SUM({INV_PROFIT}),0) FROM invoices v WHERE v.workshop_id=?1 AND v.kind='sale' AND substr(v.date,1,7)=k)
            - (SELECT COALESCE(SUM({INV_PROFIT}),0) FROM invoices v WHERE v.workshop_id=?1 AND v.kind='return' AND substr(v.date,1,7)=k) profit FROM mo ORDER BY k"), [w])?,
    }))
}

/* ---------- التقارير والتصدير والنسخ الاحتياطي ---------- */

#[tauri::command]
fn report_run(s: S, f: Value) -> R<Value> {
    let mut f = f;
    // الورشة الحالية ما لم يُطلب تقرير لكل الورش
    f["ws"] = json!(if f["all"].as_bool().unwrap_or(false) { 0 } else { ws(&s) });
    report::run(&lock(&s), &f)
}

#[tauri::command]
fn export_xlsx(s: S, path: String, data: Value) -> R<()> {
    let name = one(&lock(&s), "SELECT name FROM workshops WHERE id=?1", [ws(&s)])?;
    report::xlsx(&path, name["name"].as_str().unwrap_or("ورشة الديزل"), &data)
}

#[tauri::command]
fn backup(s: S, path: String) -> R<()> {
    let _ = std::fs::remove_file(&path);
    lock(&s).execute("VACUUM INTO ?1", [&path]).map(|_| ()).map_err(e)
}

#[tauri::command]
fn restore(s: S, path: String) -> R<()> {
    let src = Connection::open(&path).map_err(e)?;
    scalar(&src, "SELECT COUNT(*) FROM parts", []).map_err(|_| "الملف ليس نسخة احتياطية صالحة لهذا البرنامج".to_string())?;
    let mut c = lock(&s);
    let b = rusqlite::backup::Backup::new(&src, &mut *c).map_err(e)?;
    b.run_to_completion(256, std::time::Duration::ZERO, None).map_err(e)
}

#[tauri::command]
fn db_path(s: S) -> String {
    s.1.display().to_string()
}

fn data_dir(app: &tauri::App) -> std::path::PathBuf {
    let beside = std::env::current_exe().ok().and_then(|p| p.parent().map(|d| d.join("data")));
    if let Some(d) = beside {
        if std::fs::create_dir_all(&d).is_ok() && std::fs::write(d.join(".w"), b"").is_ok() {
            let _ = std::fs::remove_file(d.join(".w"));
            return d;
        }
    }
    let d = app.path().app_data_dir().unwrap_or_else(|_| ".".into());
    let _ = std::fs::create_dir_all(&d);
    d
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .setup(|app| {
            let path = data_dir(app).join("diesel.db");
            let conn = db::open(&path)?;
            app.manage(Db(Mutex::new(conn), path, AtomicI64::new(1), AtomicI64::new(0)));
            // احتياط: إظهار النافذة إن تأخرت الواجهة لأي سبب
            if let Some(w) = app.get_webview_window("main") {
                std::thread::spawn(move || {
                    std::thread::sleep(std::time::Duration::from_secs(5));
                    if !w.is_visible().unwrap_or(true) { let _ = w.maximize(); let _ = w.show(); }
                });
            }
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            app_ready, full_screen, settings_get, settings_set, lookup_list, lookup_save, lookup_delete,
            customers_list, customer_save, customer_delete, machines_list, machine_get, machine_save, machine_delete,
            parts_list, part_save, part_delete, part_prices, jobs_list, job_get, job_save, job_delete,
            invoices_list, invoice_get, invoice_save, invoice_delete, dashboard,
            machine_parts, statement_source, statements_list, statement_get, statement_save, statement_delete, pdf_save,
            return_source, return_docs, returns_list, return_save, works_list, work_delete, doc_notes,
            workers_list, worker_save, worker_ids, worker_delete, worker_entries, entry_save, entry_delete,
            workshops_list, workshop_save, workshop_delete, workshop_use, designs_get, designs_set, ui_zoom, exec_report,
            auth_state, auth_setup, login, logout, users_list, user_save, user_delete, password_change, expenses_list, expense_save, expense_delete, report_run, export_xlsx, backup, restore, db_path
        ])
        .run(tauri::generate_context!())
        .expect("تعذّر تشغيل البرنامج");
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn stock_and_reports() {
        let mut c = db::open(std::path::Path::new(":memory:")).unwrap();
        c.execute_batch("INSERT INTO machine_types(name) VALUES('حفارة');
            INSERT INTO part_categories(name) VALUES('فلاتر');
            INSERT INTO machines(code,name,type_id,interval_days) VALUES('EX-01','حفارة كوماتسو',1,90);
            INSERT INTO parts(code,name,category_id,cost,price,qty) VALUES('F1','فلتر زيت',1,10,15,5);").unwrap();
        let tx = c.transaction().unwrap();
        tx.execute("INSERT INTO invoices(no,kind,date,machine_id) VALUES('INV-0001','sale','2026-12-01',1)", []).unwrap();
        let items = vec![json!({"part_id":1,"code":"F1","name":"فلتر زيت","qty":3,"price":15})];
        assert_eq!(write_items(&tx, "invoice_items", "invoice_id", 1, &items).unwrap(), 45.0);
        stock(&tx, "invoice_items", "invoice_id", 1, -1.0).unwrap();
        tx.commit().unwrap();
        assert_eq!(scalar(&c, "SELECT qty FROM parts", []).unwrap(), 2.0);

        // صرف أكثر من الرصيد يجب أن يُرفض
        let tx = c.transaction().unwrap();
        tx.execute("INSERT INTO invoices(no,kind,date) VALUES('INV-0002','sale','2026-12-01')", []).unwrap();
        write_items(&tx, "invoice_items", "invoice_id", 2, &[json!({"part_id":1,"name":"فلتر زيت","qty":4,"price":15})]).unwrap();
        let err = stock(&tx, "invoice_items", "invoice_id", 2, -1.0).unwrap_err();
        assert!(err.contains("غير كافية"), "{err}");
        drop(tx);
        assert_eq!(scalar(&c, "SELECT qty FROM parts", []).unwrap(), 2.0);

        let r = report::run(&c, &json!({"kind":"sales","group":"machine_type","from":"2026-12-01","to":"2026-12-31"})).unwrap();
        assert_eq!(r["groups"][0]["key"], "حفارة");
        assert_eq!(num(&r["totals"]["revenue"]), 45.0);
        assert_eq!(num(&r["totals"]["cost"]), 30.0);
        let pu = report::run(&c, &json!({"kind":"purchases","group":"month"})).unwrap();
        assert_eq!(pu["groups"][0]["key"], "2026-12");
        for k in ["sales", "purchases", "jobs", "maint_parts", "labor", "prices", "profit", "wages", "expenses", "net"] {
            for g in ["machine", "machine_type", "part", "part_category", "customer", "source", "worker", "month", "workshop", "category", "none"] {
                report::run(&c, &json!({"kind":k,"group":g})).unwrap();
            }
        }
        let p = std::env::temp_dir().join("diesel_test.xlsx");
        report::xlsx(p.to_str().unwrap(), "ورشة", &r).unwrap();
        assert!(std::fs::metadata(&p).unwrap().len() > 1000);
        let pr = report::run(&c, &json!({"kind":"profit","group":"source"})).unwrap();
        assert_eq!(num(&pr["totals"]["profit"]), 15.0); // 3 × (15 − 10)
        assert_eq!(next_no(&c, "SELECT COALESCE(MAX(CAST(SUBSTR(no,5) AS INTEGER)),0) FROM invoices WHERE kind=?1", "INV", "sale").unwrap(), "INV-0002");
        assert_eq!(scalar(&c, "SELECT COUNT(*) FROM workshops", []).unwrap(), 1.0);
        c.execute("INSERT INTO expenses(workshop_id,date,category,amount) VALUES(1,'2026-12-01','كهرباء',5)", []).unwrap();
        let n = report::run(&c, &json!({"kind":"net","group":"none"})).unwrap();
        assert_eq!(num(&n["totals"]["net"]), 10.0); // ربح 15 − مصروف 5
        let x = report::exec(&c, "2026-12-01".into(), "2026-12-31".into(), 0).unwrap();
        assert_eq!(num(&x["now"]["net"]), 10.0);
        assert_eq!(x["prev_range"][0], "2026-10-31");
        let h = hash("s", "p");
        assert_eq!(h, hash("s", "p"));
        assert_ne!(h, hash("s", "q"));

        // آخر صيانة تتبع آخر أمر صيانة، وتتراجع عند حذفه
        c.execute_batch("INSERT INTO jobs(no,machine_id,date_in) VALUES('JOB-1',1,'2026-10-01'),('JOB-2',1,'2026-11-15');").unwrap();
        sync_machine(&c, 1).unwrap();
        let m = one(&c, "SELECT last_service, next_service FROM machines WHERE id=1", []).unwrap();
        assert_eq!(m["last_service"], "2026-11-15");
        assert_eq!(m["next_service"], "2027-02-13");
        c.execute("DELETE FROM jobs WHERE no='JOB-2'", []).unwrap();
        sync_machine(&c, 1).unwrap();
        assert_eq!(scalar(&c, "SELECT COUNT(*) FROM machines WHERE last_service='2026-10-01'", []).unwrap(), 1.0);

        // الاستحقاق التلقائي: أسبوعي كل خميس وشهري يوم 25 من المباشرة حتى اليوم ودون تكرار
        c.execute_batch("UPDATE workshops SET wage_cfg='{\"week_day\":4,\"month_day\":25}';
            INSERT INTO workers(name,wage_type,rate,active,workshop_id,start) VALUES('أ','weekly',100,1,1,'2026-11-01'),('ب','monthly',900,1,1,'2026-10-01'),('ج','daily',20,1,1,'2026-10-01');").unwrap();
        let d = |x: &str| chrono::NaiveDate::parse_from_str(x, "%Y-%m-%d").unwrap();
        accrue(&c, 1, d("2026-12-01")).unwrap();
        accrue(&c, 1, d("2026-12-01")).unwrap();
        // خميسات تشرين الثاني: 5، 12، 19، 26
        assert_eq!(scalar(&c, "SELECT COUNT(*) FROM worker_entries e JOIN workers w ON w.id=e.worker_id WHERE w.name='أ'", []).unwrap(), 4.0);
        assert_eq!(scalar(&c, "SELECT SUM(amount) FROM worker_entries e JOIN workers w ON w.id=e.worker_id WHERE w.name='ب'", []).unwrap(), 1800.0);
        assert_eq!(scalar(&c, "SELECT COUNT(*) FROM worker_entries e JOIN workers w ON w.id=e.worker_id WHERE w.name='ج'", []).unwrap(), 0.0);
        accrue(&c, 1, d("2026-12-03")).unwrap();
        assert_eq!(scalar(&c, "SELECT COUNT(*) FROM worker_entries WHERE auto=1", []).unwrap(), 7.0);

        // راجع مادتين من فاتورة البيع 1 (3 فلاتر بسعر 15 وكلفة 10): يُطرح من الإيراد والربح
        let before = report::run(&c, &json!({"kind":"profit","group":"none","from":"2026-12-01","to":"2026-12-31"})).unwrap();
        c.execute_batch("INSERT INTO invoices(id,no,kind,date,ref_kind,ref_id,workshop_id,total) VALUES(50,'RET-0001','return','2026-12-02','sale',1,1,30);
            INSERT INTO invoice_items(invoice_id,name,qty,price,cost,kind,src_line) VALUES(50,'فلتر زيت',2,15,10,'part','i:1');").unwrap();
        let after = report::run(&c, &json!({"kind":"profit","group":"none","from":"2026-12-01","to":"2026-12-31"})).unwrap();
        assert_eq!(num(&before["totals"]["revenue"]) - num(&after["totals"]["revenue"]), 30.0);
        assert_eq!(num(&before["totals"]["profit"]) - num(&after["totals"]["profit"]), 10.0);
        report::run(&c, &json!({"kind":"labor","group":"month"})).unwrap();
        report::exec(&c, "2026-12-01".into(), "2026-12-31".into(), 0).unwrap();

        // الكشف: الفاتورة 1 (45) عليها راجع 30 غير معاد نقداً فيبقى 15 مطلوباً؛ وتختفي إذا سُددت
        c.execute("UPDATE invoices SET total=45 WHERE id=1", []).unwrap();
        let x = stmt_source(&c, &json!({"customer_id":0,"machine_id":1,"from":"2026-01-01","to":"2026-12-31"}), 1).unwrap();
        assert_eq!(x["docs"].as_array().unwrap().len(), 1);
        assert_eq!(num(&x["docs"][0]["due"]), 15.0);
        assert_eq!(num(&x["parts"][0]["qty"]), 1.0);
        c.execute("UPDATE invoices SET paid=15 WHERE id=1", []).unwrap();
        let x = stmt_source(&c, &json!({"customer_id":0,"machine_id":1,"from":"2026-01-01","to":"2026-12-31"}), 1).unwrap();
        assert_eq!(x["docs"].as_array().unwrap().len(), 0);
    }
}
