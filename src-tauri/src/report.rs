use crate::db::{e, num, rows, R};
use rusqlite::{params, Connection};
use rust_xlsxwriter::{Color, Format, FormatAlign, FormatBorder, Workbook};
use serde_json::{json, Value};

/// عمود: (المفتاح، العنوان، النوع) — النوع: t نص، n رقم، m مبلغ يُجمع
type Col = (&'static str, &'static str, char);

const MACHINE: &str = "COALESCE(NULLIF(m.code,'')||' - ','')||COALESCE(m.name,'بدون آلية')";
const MTYPE: &str = "COALESCE(mt.name,'غير مصنف')";
const PART: &str = "COALESCE(NULLIF(i.code,'')||' - ','')||i.name";
const PCAT: &str = "COALESCE(pc.name,'غير مصنف')";
const CUST: &str = "COALESCE(c.name,'زبون نقدي')";
/// ربط أمر الصيانة بالآلية والزبون والورشة
const JM: &str = "LEFT JOIN machines m ON m.id=j.machine_id LEFT JOIN machine_types mt ON mt.id=m.type_id
    LEFT JOIN customers c ON c.id=COALESCE(j.customer_id,m.customer_id) LEFT JOIN workshops w ON w.id=j.workshop_id";
const VM: &str = "LEFT JOIN machines m ON m.id=v.machine_id LEFT JOIN machine_types mt ON mt.id=m.type_id
    LEFT JOIN customers c ON c.id=v.customer_id LEFT JOIN workshops w ON w.id=v.workshop_id";

/// كل سطور البيع والصيانة بسعري البيع والشراء: أساس تقارير البيع والشراء والأرباح
fn lines() -> String {
    let head = format!("{CUST} customer, {MACHINE} machine, {MTYPE} mtype, w.name wsn");
    let jw = "j.date_in BETWEEN ?1 AND ?2 AND (?3=0 OR j.workshop_id=?3)";
    let vw = "v.kind='sale' AND v.date BETWEEN ?1 AND ?2 AND (?3=0 OR v.workshop_id=?3)";
    // الراجع يُطرح من الإيراد والشراء في نفس تصنيف مصدره (بيع أو صيانة)
    let rw = "v.kind='return' AND v.date BETWEEN ?1 AND ?2 AND (?3=0 OR v.workshop_id=?3)";
    format!("
      SELECT j.date_in date, j.no, 'صيانة' src, {head}, i.name, p.brand origin, p.unit unit, {PCAT} cat, i.qty, i.price, i.qty*i.price revenue, i.qty*COALESCE(i.cost,0) cost
        FROM job_parts i JOIN jobs j ON j.id=i.job_id LEFT JOIN parts p ON p.id=i.part_id LEFT JOIN part_categories pc ON pc.id=p.category_id {JM} WHERE {jw}
      UNION ALL SELECT j.date_in, j.no, 'صيانة', {head}, COALESCE(NULLIF(l.work,''),'أجور عمل'), '', '', 'أجور عمل', NULL, NULL, l.amount, 0
        FROM job_labor l JOIN jobs j ON j.id=l.job_id {JM} WHERE {jw}
      UNION ALL SELECT j.date_in, j.no, 'صيانة', {head}, 'خصم', '', '', 'خصم', NULL, NULL, -j.discount, 0 FROM jobs j {JM} WHERE j.discount>0 AND {jw}
      UNION ALL SELECT v.date, v.no, 'بيع', {head}, i.name, i.origin, i.unit, {PCAT}, i.qty, i.price, i.qty*i.price, i.qty*COALESCE(i.cost,0)
        FROM invoice_items i JOIN invoices v ON v.id=i.invoice_id LEFT JOIN parts p ON p.id=i.part_id LEFT JOIN part_categories pc ON pc.id=p.category_id {VM} WHERE {vw}
      UNION ALL SELECT v.date, v.no, 'بيع', {head}, 'خصم', '', '', 'خصم', NULL, NULL, -v.discount, 0 FROM invoices v {VM} WHERE v.discount>0 AND {vw}
      UNION ALL SELECT v.date, v.no, CASE v.ref_kind WHEN 'job' THEN 'صيانة' ELSE 'بيع' END, {head}, 'راجع — '||i.name, i.origin, i.unit,
        CASE WHEN i.kind='labor' THEN 'أجور عمل' ELSE {PCAT} END, -i.qty, i.price, -i.qty*i.price, -i.qty*COALESCE(i.cost,0)
        FROM invoice_items i JOIN invoices v ON v.id=i.invoice_id LEFT JOIN parts p ON p.id=i.part_id LEFT JOIN part_categories pc ON pc.id=p.category_id {VM} WHERE {rw}")
}

fn line_group(g: &str) -> &'static str {
    match g {
        "machine" => "machine", "machine_type" => "mtype", "customer" => "customer", "part" => "name", "part_category" => "cat",
        "source" => "src", "month" => "substr(date,1,7)", "workshop" => "wsn", _ => "'الكل'",
    }
}

fn group_expr(kind: &str, g: &str) -> &'static str {
    let items = kind == "maint_parts";
    match (kind, g) {
        ("prices", "machine_type") => MTYPE,
        ("prices", "part_category") => PCAT,
        ("prices", "part") => "p.name",
        ("prices", _) => "'الكل'",
        (_, "machine") => MACHINE,
        (_, "machine_type") => MTYPE,
        (_, "part_category") if items => PCAT,
        (_, "part") if items => PART,
        (_, "customer") => CUST,
        (_, "month") => "substr(j.date_in,1,7)",
        (_, "workshop") => "w.name",
        _ => "'الكل'",
    }
}

fn spec(kind: &str, g: &str) -> R<(String, Vec<Col>, &'static str)> {
    let grp = group_expr(kind, g);
    let jw = "j.date_in BETWEEN ?1 AND ?2 AND (?3=0 OR j.workshop_id=?3)";
    let lg = line_group(g);
    Ok(match kind {
        "sales" => (format!("SELECT {lg} grp, *, revenue-cost profit FROM ({}) WHERE src='بيع' ORDER BY grp, date, no", lines()),
            vec![("date", "التاريخ", 't'), ("no", "رقم الفاتورة", 't'), ("customer", "الزبون / المالك", 't'), ("machine", "الآلية", 't'),
                 ("name", "المادة", 't'), ("origin", "المنشأ", 't'), ("unit", "وحدة القياس", 't'), ("qty", "الكمية", 'n'), ("price", "سعر البيع", 'n'),
                 ("revenue", "إجمالي البيع", 'm'), ("cost", "إجمالي الشراء", 'm'), ("profit", "الربح", 'm')],
            "تقرير المبيعات"),
        "purchases" => (format!("SELECT {lg} grp, *, CASE WHEN qty>0 THEN cost/qty END unit_cost FROM ({}) WHERE cost>0 ORDER BY grp, date, no", lines()),
            vec![("date", "التاريخ", 't'), ("no", "المستند", 't'), ("src", "صُرفت في", 't'), ("customer", "الزبون / المالك", 't'), ("machine", "الآلية", 't'),
                 ("name", "المادة", 't'), ("origin", "المنشأ", 't'), ("unit", "الوحدة", 't'), ("qty", "الكمية", 'n'), ("unit_cost", "سعر الشراء", 'n'), ("cost", "إجمالي الشراء", 'm')],
            "تقرير المشتريات"),
        "profit" => (format!("SELECT {lg} grp, *, revenue-cost profit FROM ({}) ORDER BY grp, date, no", lines()),
            vec![("date", "التاريخ", 't'), ("no", "المستند", 't'), ("src", "المصدر", 't'), ("customer", "الزبون / المالك", 't'), ("machine", "الآلية", 't'),
                 ("name", "التفاصيل", 't'), ("revenue", "الإيراد", 'm'), ("cost", "الشراء", 'm'), ("profit", "صافي الربح", 'm')],
            "تقرير الأرباح"),
        "expenses" => {
            let g = match g { "category" => "category", "month" => "substr(date,1,7)", "workshop" => "wsn", _ => "'الكل'" };
            (format!("SELECT {g} grp, * FROM (
                SELECT x.date, COALESCE(NULLIF(x.category,''),'متفرقة') category, x.description, x.amount, w.name wsn
                  FROM expenses x LEFT JOIN workshops w ON w.id=x.workshop_id WHERE x.date BETWEEN ?1 AND ?2 AND (?3=0 OR x.workshop_id=?3)
                UNION ALL SELECT e.date, 'أجور العمال', wk.name || COALESCE(' — '||NULLIF(e.notes,''),''), e.amount, w.name
                  FROM worker_entries e JOIN workers wk ON wk.id=e.worker_id LEFT JOIN workshops w ON w.id=wk.workshop_id
                  WHERE e.kind IN ('earn','bonus') AND e.date BETWEEN ?1 AND ?2 AND (?3=0 OR wk.workshop_id=?3)
              ) ORDER BY grp, date"),
             vec![("date", "التاريخ", 't'), ("category", "الصنف", 't'), ("description", "البيان", 't'), ("wsn", "الورشة", 't'), ("amount", "المبلغ", 'm')],
             "تقرير المصاريف")
        }
        "net" => {
            let g = match g { "month" => "substr(date,1,7)", "workshop" => "wsn", "source" => "src", _ => "'الكل'" };
            (format!("SELECT {g} grp, *, revenue-cost-expense net FROM (
                SELECT date, no, src, name, wsn, revenue, cost, 0 expense FROM ({})
                UNION ALL SELECT x.date, '', 'مصاريف', COALESCE(NULLIF(x.category,''),'متفرقة')||COALESCE(' — '||NULLIF(x.description,''),''), w.name, 0, 0, x.amount
                  FROM expenses x LEFT JOIN workshops w ON w.id=x.workshop_id WHERE x.date BETWEEN ?1 AND ?2 AND (?3=0 OR x.workshop_id=?3)
                UNION ALL SELECT e.date, '', 'مصاريف', 'أجور العمال — '||wk.name, w.name, 0, 0, e.amount
                  FROM worker_entries e JOIN workers wk ON wk.id=e.worker_id LEFT JOIN workshops w ON w.id=wk.workshop_id
                  WHERE e.kind IN ('earn','bonus') AND e.date BETWEEN ?1 AND ?2 AND (?3=0 OR wk.workshop_id=?3)
              ) ORDER BY grp, date", lines()),
             vec![("date", "التاريخ", 't'), ("no", "المستند", 't'), ("src", "المصدر", 't'), ("name", "التفاصيل", 't'), ("wsn", "الورشة", 't'),
                  ("revenue", "الإيراد", 'm'), ("cost", "الشراء", 'm'), ("expense", "المصاريف", 'm'), ("net", "صافي الربح", 'm')],
             "صافي الربح بعد المصاريف")
        }
        "maint_parts" => (format!("SELECT {grp} grp, j.date_in date, j.no, {MACHINE} machine, {MTYPE} mtype, {CUST} customer, i.code, i.name, {PCAT} cat, i.qty, i.price, i.qty*i.price amount
            FROM job_parts i JOIN jobs j ON j.id=i.job_id LEFT JOIN parts p ON p.id=i.part_id LEFT JOIN part_categories pc ON pc.id=p.category_id {JM}
            WHERE {jw} ORDER BY grp, j.date_in, j.id"),
            vec![("date", "تاريخ التصليح", 't'), ("no", "أمر الصيانة", 't'), ("machine", "الآلية", 't'), ("mtype", "نوع الآلية", 't'), ("customer", "المالك", 't'),
                 ("code", "رمز القطعة", 't'), ("name", "القطعة", 't'), ("cat", "صنف القطعة", 't'), ("qty", "الكمية", 'n'), ("price", "السعر", 'n'), ("amount", "المبلغ", 'm')],
            "قطع الغيار المصروفة في الصيانة"),
        "labor" => (format!("SELECT * FROM (SELECT {grp} grp, j.date_in date, j.no, {MACHINE} machine, {MTYPE} mtype, {CUST} customer, l.work, l.amount, j.id o
            FROM job_labor l JOIN jobs j ON j.id=l.job_id {JM} WHERE {jw}
            UNION ALL SELECT {grp}, j.date_in, j.no, {MACHINE}, {MTYPE}, {CUST}, 'راجع — '||i.name, -i.qty*i.price, j.id
            FROM invoice_items i JOIN (SELECT id, no, date date_in, machine_id, customer_id, workshop_id FROM invoices WHERE kind='return') j ON j.id=i.invoice_id {JM}
            WHERE i.kind='labor' AND {jw})
            ORDER BY grp, date, o"),
            vec![("date", "تاريخ التصليح", 't'), ("no", "أمر الصيانة", 't'), ("machine", "الآلية", 't'), ("mtype", "نوع الآلية", 't'),
                 ("customer", "المالك", 't'), ("work", "العمل المنجز", 't'), ("amount", "كلفة التصليح", 'm')],
            "أجور العمل"),
        "jobs" => (format!("SELECT {grp} grp, j.date_in date, j.no, {MACHINE} machine, {MTYPE} mtype, {CUST} customer, j.complaint, j.parts_total, j.labor_total, j.discount, j.total
            FROM jobs j {JM} WHERE {jw} ORDER BY grp, j.date_in, j.id"),
            vec![("date", "تاريخ التصليح", 't'), ("no", "أمر الصيانة", 't'), ("machine", "الآلية", 't'), ("mtype", "نوع الآلية", 't'), ("customer", "المالك", 't'), ("complaint", "العطل", 't'),
                 ("parts_total", "قطع الغيار", 'm'), ("labor_total", "كلفة التصليح", 'm'), ("discount", "الخصم", 'm'), ("total", "الإجمالي", 'm')],
            "قائمة الصيانة"),
        "prices" => {
            let fits = if g == "machine_type" { "LEFT JOIN part_fits f ON f.part_id=p.id LEFT JOIN machine_types mt ON mt.id=f.type_id" } else { "" };
            (format!("SELECT {grp} grp, p.code, p.name, {PCAT} cat, p.brand, p.unit, p.qty, p.cost, p.price, p.qty*p.cost amount
                FROM parts p LEFT JOIN part_categories pc ON pc.id=p.category_id {fits} WHERE ?1<=?2 AND ?3>=0 ORDER BY grp, p.name"),
             vec![("code", "الرمز", 't'), ("name", "القطعة", 't'), ("cat", "الصنف", 't'), ("brand", "المنشأ/الماركة", 't'), ("unit", "الوحدة", 't'),
                  ("qty", "الرصيد", 'n'), ("cost", "سعر الكلفة", 'n'), ("price", "سعر البيع", 'n'), ("amount", "قيمة الرصيد", 'm')],
             "قائمة أسعار قطع الغيار")
        }
        "wages" => {
            let g = match g { "worker" => "w.name", "month" => "substr(e.date,1,7)", _ => "'الكل'" };
            (format!("SELECT {g} grp, e.date, w.name worker, CASE e.kind WHEN 'earn' THEN 'استحقاق' WHEN 'bonus' THEN 'مكافأة' WHEN 'pay' THEN 'صرف'
                WHEN 'advance' THEN 'سلفة' ELSE 'خصم' END kind, e.days,
                CASE WHEN e.kind IN ('earn','bonus') THEN e.amount ELSE 0 END due, CASE WHEN e.kind IN ('pay','advance') THEN e.amount ELSE 0 END paid,
                CASE WHEN e.kind='deduct' THEN e.amount ELSE 0 END deduct, e.notes
                FROM worker_entries e JOIN workers w ON w.id=e.worker_id WHERE e.date BETWEEN ?1 AND ?2 AND (?3=0 OR w.workshop_id=?3) ORDER BY grp, e.date, e.id"),
             vec![("date", "التاريخ", 't'), ("worker", "العامل", 't'), ("kind", "الحركة", 't'), ("days", "الأيام", 'n'),
                  ("due", "المستحق", 'm'), ("paid", "المصروف", 'm'), ("deduct", "الخصم", 'm'), ("notes", "ملاحظات", 't')],
             "أجور العمال")
        }
        _ => return Err("نوع تقرير غير معروف".into()),
    })
}

pub fn run(c: &Connection, f: &Value) -> R<Value> {
    let kind = f["kind"].as_str().unwrap_or("sales");
    let g = f["group"].as_str().unwrap_or("none");
    let from = f["from"].as_str().filter(|s| !s.is_empty()).unwrap_or("0000-01-01");
    let to = f["to"].as_str().filter(|s| !s.is_empty()).unwrap_or("9999-12-31");
    let (sql, cols, title) = spec(kind, g)?;
    let data = rows(c, &sql, params![from, to, f["ws"].as_i64().unwrap_or(0)]).map_err(e)?;
    let sums: Vec<&str> = cols.iter().filter(|x| x.2 == 'm').map(|x| x.0).collect();
    let mut groups: Vec<Value> = Vec::new();
    for r in data {
        let key = r["grp"].as_str().unwrap_or("").to_string();
        if groups.last().map_or(true, |x| x["key"] != key) {
            groups.push(json!({ "key": key, "rows": [], "totals": {} }));
        }
        let cur = groups.last_mut().unwrap();
        for k in &sums {
            let t = num(&cur["totals"][*k]) + num(&r[*k]);
            cur["totals"][*k] = json!(t);
        }
        cur["rows"].as_array_mut().unwrap().push(r);
    }
    let mut totals = json!({});
    for k in &sums {
        totals[*k] = json!(groups.iter().map(|x| num(&x["totals"][*k])).sum::<f64>());
    }
    let columns: Vec<Value> = cols.iter().map(|(k, l, t)| json!({ "key": k, "label": l, "type": t.to_string() })).collect();
    Ok(json!({ "title": title, "columns": columns, "groups": groups, "totals": totals }))
}

/// يكتب التقرير المفهرس إلى ملف Excel من اليمين لليسار مع مجموع لكل مجموعة
pub fn xlsx(path: &str, company: &str, d: &Value) -> R<()> {
    let cols = d["columns"].as_array().cloned().unwrap_or_default();
    let n = cols.len().max(1) as u16;
    let font = "Arial";
    let base = Format::new().set_font_name(font).set_font_size(11).set_border(FormatBorder::Thin).set_border_color(Color::RGB(0xD6D3CD));
    let money = base.clone().set_num_format("#,##0");
    let qty = base.clone().set_num_format("#,##0.##");
    let head = base.clone().set_bold().set_background_color(Color::RGB(0xF2EFE9)).set_align(FormatAlign::Center);
    let grp = Format::new().set_font_name(font).set_bold().set_font_size(12).set_font_color(Color::RGB(0xB85A3A));
    let sub = money.clone().set_bold().set_background_color(Color::RGB(0xFAF9F6));
    let big = Format::new().set_font_name(font).set_bold().set_font_size(15);
    let note = Format::new().set_font_name(font).set_font_color(Color::RGB(0x6B6560));

    let mut wb = Workbook::new();
    let ws = wb.add_worksheet();
    ws.set_right_to_left(true);
    ws.set_name("التقرير").map_err(e)?;
    ws.merge_range(0, 0, 0, n - 1, company, &big).map_err(e)?;
    ws.merge_range(1, 0, 1, n - 1, d["title"].as_str().unwrap_or(""), &big.clone().set_font_size(13)).map_err(e)?;
    ws.merge_range(2, 0, 2, n - 1, d["subtitle"].as_str().unwrap_or(""), &note).map_err(e)?;

    let mut row = 4u32;
    for (i, c) in cols.iter().enumerate() {
        let w = if c["type"] == "t" { 18.0 } else { 13.0 };
        ws.set_column_width(i as u16, w).map_err(e)?;
        ws.write_with_format(row, i as u16, c["label"].as_str().unwrap_or(""), &head).map_err(e)?;
    }
    ws.set_freeze_panes(row + 1, 0).map_err(e)?;
    row += 1;
    let show_groups = d["grouped"].as_bool().unwrap_or(true);
    for g in d["groups"].as_array().into_iter().flatten() {
        if show_groups {
            ws.merge_range(row, 0, row, n - 1, g["key"].as_str().unwrap_or(""), &grp).map_err(e)?;
            row += 1;
        }
        for r in g["rows"].as_array().into_iter().flatten() {
            for (i, c) in cols.iter().enumerate() {
                let v = &r[c["key"].as_str().unwrap_or("")];
                let col = i as u16;
                match (c["type"].as_str(), v) {
                    (Some("t"), _) | (_, Value::String(_)) => ws.write_with_format(row, col, v.as_str().map(String::from).unwrap_or_else(|| if v.is_null() { String::new() } else { v.to_string() }), &base),
                    (Some("m"), _) => ws.write_with_format(row, col, num(v), &money),
                    _ => ws.write_with_format(row, col, num(v), &qty),
                }.map_err(e)?;
            }
            row += 1;
        }
        if show_groups {
            write_totals(ws, row, &cols, &g["totals"], &format!("مجموع {}", g["key"].as_str().unwrap_or("")), &sub)?;
            row += 2;
        }
    }
    write_totals(ws, row, &cols, &d["totals"], "الإجمالي العام", &sub.clone().set_font_size(12).set_background_color(Color::RGB(0xF2EFE9)))?;
    wb.save(path).map_err(|x| format!("تعذّر حفظ الملف: {x}"))
}

fn write_totals(ws: &mut rust_xlsxwriter::Worksheet, row: u32, cols: &[Value], t: &Value, label: &str, f: &Format) -> R<()> {
    ws.write_with_format(row, 0, label, f).map_err(e)?;
    for (i, c) in cols.iter().enumerate().skip(1) {
        if c["type"] == "m" {
            ws.write_with_format(row, i as u16, num(&t[c["key"].as_str().unwrap_or("")]), f).map_err(e)?;
        } else {
            ws.write_blank(row, i as u16, f).map_err(e)?;
        }
    }
    Ok(())
}

/* ---------- تقرير الإدارة العليا ---------- */

fn expense_lines() -> &'static str {
    "SELECT x.date, COALESCE(NULLIF(x.category,''),'متفرقة') category, x.amount, w.name wsn FROM expenses x LEFT JOIN workshops w ON w.id=x.workshop_id
       WHERE x.date BETWEEN ?1 AND ?2 AND (?3=0 OR x.workshop_id=?3)
     UNION ALL SELECT e.date, 'أجور العمال', e.amount, w.name FROM worker_entries e JOIN workers wk ON wk.id=e.worker_id LEFT JOIN workshops w ON w.id=wk.workshop_id
       WHERE e.kind IN ('earn','bonus') AND e.date BETWEEN ?1 AND ?2 AND (?3=0 OR wk.workshop_id=?3)"
}

fn kpis(c: &Connection, from: &str, to: &str, w: i64) -> R<Value> {
    let p = params![from, to, w];
    let l = crate::db::one(c, &format!("SELECT COALESCE(SUM(revenue),0) revenue, COALESCE(SUM(cost),0) cost,
        COALESCE(SUM(CASE WHEN src='صيانة' THEN revenue END),0) maint, COALESCE(SUM(CASE WHEN src='بيع' THEN revenue END),0) sales,
        COALESCE(SUM(CASE WHEN cat='أجور عمل' THEN revenue END),0) labor FROM ({})", lines()), p)?;
    let ex = crate::db::scalar(c, &format!("SELECT SUM(amount) FROM ({})", expense_lines()), params![from, to, w])?;
    let n = |sql: &str| crate::db::scalar(c, sql, params![from, to, w]);
    let (rev, cost) = (num(&l["revenue"]), num(&l["cost"]));
    Ok(json!({
        "revenue": rev, "cost": cost, "gross": rev - cost, "expenses": ex, "net": rev - cost - ex,
        "maint": l["maint"], "sales": l["sales"], "labor": l["labor"],
        "jobs": n("SELECT COUNT(*) FROM jobs WHERE date_in BETWEEN ?1 AND ?2 AND (?3=0 OR workshop_id=?3)")?,
        "invoices": n("SELECT COUNT(*) FROM invoices WHERE kind='sale' AND date BETWEEN ?1 AND ?2 AND (?3=0 OR workshop_id=?3)")?,
        "due": n("SELECT (SELECT COALESCE(SUM(total-paid),0) FROM jobs WHERE date_in BETWEEN ?1 AND ?2 AND (?3=0 OR workshop_id=?3))
            + (SELECT COALESCE(SUM(total-paid),0) FROM invoices WHERE kind='sale' AND date BETWEEN ?1 AND ?2 AND (?3=0 OR workshop_id=?3))
            - (SELECT COALESCE(SUM(total-paid),0) FROM invoices WHERE kind='return' AND date BETWEEN ?1 AND ?2 AND (?3=0 OR workshop_id=?3))")?,
    }))
}

/// ملخص تنفيذي: المؤشرات مقارنةً بالفترة السابقة، الاتجاه الشهري، وأعلى الزبائن والآليات والمواد والمصاريف
pub fn exec(c: &Connection, from: String, to: String, w: i64) -> R<Value> {
    let d = |s: &str| chrono::NaiveDate::parse_from_str(s, "%Y-%m-%d").map_err(e);
    let (a, b) = (d(&from)?, d(&to)?);
    let days = (b - a).num_days() + 1;
    let (pa, pb) = (a - chrono::Duration::days(days), a - chrono::Duration::days(1));
    let p = params![from, to, w];
    let top = |sel: &str, filter: &str, order: &str| rows(c, &format!("SELECT {sel} FROM ({}) WHERE {filter} GROUP BY 1 ORDER BY {order} DESC LIMIT 8", lines()), params![from, to, w]);
    Ok(json!({
        "now": kpis(c, &from, &to, w)?,
        "prev": kpis(c, &pa.to_string(), &pb.to_string(), w)?,
        "prev_range": [pa.to_string(), pb.to_string()],
        "months": rows(c, &format!("SELECT m month, SUM(revenue) revenue, SUM(cost) cost, SUM(expense) expense, SUM(revenue)-SUM(cost)-SUM(expense) net FROM (
            SELECT substr(date,1,7) m, revenue, cost, 0 expense FROM ({}) UNION ALL SELECT substr(date,1,7), 0, 0, amount FROM ({})) GROUP BY m ORDER BY m", lines(), expense_lines()), p)?,
        "customers": top("customer name, SUM(revenue) revenue, SUM(revenue-cost) profit, COUNT(DISTINCT no) docs", "cat<>'خصم'", "revenue")?,
        "machines": top("machine name, SUM(revenue) revenue, SUM(revenue-cost) profit, COUNT(DISTINCT no) docs", "src='صيانة' AND machine NOT LIKE '%بدون آلية'", "revenue")?,
        "materials": top("name, SUM(qty) qty, SUM(revenue) revenue, SUM(revenue-cost) profit", "cat NOT IN ('أجور عمل','خصم')", "revenue")?,
        "expense_cats": rows(c, &format!("SELECT category name, SUM(amount) amount FROM ({}) GROUP BY 1 ORDER BY 2 DESC", expense_lines()), p)?,
        "workshops": rows(c, &format!("SELECT wsn name, SUM(revenue) revenue, SUM(cost) cost, SUM(expense) expense, SUM(revenue)-SUM(cost)-SUM(expense) net FROM (
            SELECT wsn, revenue, cost, 0 expense FROM ({}) UNION ALL SELECT wsn, 0, 0, amount FROM ({})) GROUP BY wsn ORDER BY net DESC", lines(), expense_lines()), p)?,
    }))
}
