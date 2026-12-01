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

fn group_expr(kind: &str, g: &str) -> &'static str {
    let items = matches!(kind, "sales" | "maint_parts");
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
        _ => "'الكل'",
    }
}

fn spec(kind: &str, g: &str) -> R<(String, Vec<Col>, &'static str)> {
    let grp = group_expr(kind, g);
    let jm = "LEFT JOIN machines m ON m.id=j.machine_id LEFT JOIN machine_types mt ON mt.id=m.type_id LEFT JOIN customers c ON c.id=COALESCE(j.customer_id,m.customer_id)";
    Ok(match kind {
        "sales" => (format!("SELECT {grp} grp, v.date, v.no, {CUST} customer, {MACHINE} machine, {MTYPE} mtype, i.name, i.origin, i.unit, {PCAT} cat, i.qty, i.price, i.qty*i.price amount
            FROM invoice_items i JOIN invoices v ON v.id=i.invoice_id LEFT JOIN parts p ON p.id=i.part_id LEFT JOIN part_categories pc ON pc.id=p.category_id
            LEFT JOIN machines m ON m.id=v.machine_id LEFT JOIN machine_types mt ON mt.id=m.type_id LEFT JOIN customers c ON c.id=v.customer_id
            WHERE v.kind='sale' AND v.date BETWEEN ?1 AND ?2 ORDER BY grp, v.date, v.id"),
            vec![("date", "التاريخ", 't'), ("no", "رقم الفاتورة", 't'), ("customer", "الزبون / المالك", 't'), ("machine", "الآلية", 't'), ("mtype", "نوع الآلية", 't'),
                 ("name", "المادة", 't'), ("origin", "المنشأ", 't'), ("unit", "وحدة القياس", 't'), ("cat", "صنف القطعة", 't'), ("qty", "الكمية", 'n'), ("price", "سعر البيع", 'n'), ("amount", "إجمالي سعر البيع", 'm')],
            "قائمة المبيعات"),
        "maint_parts" => (format!("SELECT {grp} grp, j.date_in date, j.no, {MACHINE} machine, {MTYPE} mtype, {CUST} customer, i.code, i.name, {PCAT} cat, i.qty, i.price, i.qty*i.price amount
            FROM job_parts i JOIN jobs j ON j.id=i.job_id LEFT JOIN parts p ON p.id=i.part_id LEFT JOIN part_categories pc ON pc.id=p.category_id {jm}
            WHERE j.date_in BETWEEN ?1 AND ?2 ORDER BY grp, j.date_in, j.id"),
            vec![("date", "تاريخ التصليح", 't'), ("no", "أمر الصيانة", 't'), ("machine", "الآلية", 't'), ("mtype", "نوع الآلية", 't'), ("customer", "المالك", 't'),
                 ("code", "رمز القطعة", 't'), ("name", "القطعة", 't'), ("cat", "صنف القطعة", 't'), ("qty", "الكمية", 'n'), ("price", "السعر", 'n'), ("amount", "المبلغ", 'm')],
            "قطع الغيار المصروفة في الصيانة"),
        "labor" => (format!("SELECT {grp} grp, j.date_in date, j.no, {MACHINE} machine, {MTYPE} mtype, {CUST} customer, l.work, l.amount
            FROM job_labor l JOIN jobs j ON j.id=l.job_id {jm} WHERE j.date_in BETWEEN ?1 AND ?2 ORDER BY grp, j.date_in, j.id"),
            vec![("date", "تاريخ التصليح", 't'), ("no", "أمر الصيانة", 't'), ("machine", "الآلية", 't'), ("mtype", "نوع الآلية", 't'),
                 ("customer", "المالك", 't'), ("work", "العمل المنجز", 't'), ("amount", "كلفة التصليح", 'm')],
            "أجور العمل"),
        "jobs" => (format!("SELECT {grp} grp, j.date_in date, j.no, {MACHINE} machine, {MTYPE} mtype, {CUST} customer, j.complaint, j.parts_total, j.labor_total, j.discount, j.total
            FROM jobs j {jm} WHERE j.date_in BETWEEN ?1 AND ?2 ORDER BY grp, j.date_in, j.id"),
            vec![("date", "تاريخ التصليح", 't'), ("no", "أمر الصيانة", 't'), ("machine", "الآلية", 't'), ("mtype", "نوع الآلية", 't'), ("customer", "المالك", 't'), ("complaint", "العطل", 't'),
                 ("parts_total", "قطع الغيار", 'm'), ("labor_total", "كلفة التصليح", 'm'), ("discount", "الخصم", 'm'), ("total", "الإجمالي", 'm')],
            "قائمة الصيانة"),
        "prices" => {
            let fits = if g == "machine_type" { "LEFT JOIN part_fits f ON f.part_id=p.id LEFT JOIN machine_types mt ON mt.id=f.type_id" } else { "" };
            (format!("SELECT {grp} grp, p.code, p.name, {PCAT} cat, p.brand, p.unit, p.qty, p.cost, p.price, p.qty*p.cost amount
                FROM parts p LEFT JOIN part_categories pc ON pc.id=p.category_id {fits} WHERE ?1<=?2 ORDER BY grp, p.name"),
             vec![("code", "الرمز", 't'), ("name", "القطعة", 't'), ("cat", "الصنف", 't'), ("brand", "المنشأ/الماركة", 't'), ("unit", "الوحدة", 't'),
                  ("qty", "الرصيد", 'n'), ("cost", "سعر الكلفة", 'n'), ("price", "سعر البيع", 'n'), ("amount", "قيمة الرصيد", 'm')],
             "قائمة أسعار قطع الغيار")
        }
        "profit" => {
            let g = match g { "machine" => "machine", "machine_type" => "mtype", "customer" => "customer", "source" => "src", _ => "'الكل'" };
            let jc = "COALESCE(j.customer_id,m.customer_id)";
            let base = |src: &str, cust: &str| format!("{CUST} customer, {MACHINE} machine, {MTYPE} mtype, '{src}' src {jm_like}", jm_like = format!(
                "FROM %T% LEFT JOIN machines m ON m.id=%M% LEFT JOIN machine_types mt ON mt.id=m.type_id LEFT JOIN customers c ON c.id={cust}"));
            let jb = base("صيانة", jc);
            let vb = base("بيع", "v.customer_id");
            (format!("SELECT {g} grp, * FROM (
                SELECT j.date_in date, j.no, i.name details, i.qty*i.price revenue, i.qty*COALESCE(i.cost,0) cost, i.qty*(i.price-COALESCE(i.cost,0)) profit, {p1}
                  WHERE j.date_in BETWEEN ?1 AND ?2
                UNION ALL SELECT j.date_in, j.no, l.work, l.amount, 0, l.amount, {p2} WHERE j.date_in BETWEEN ?1 AND ?2
                UNION ALL SELECT j.date_in, j.no, 'خصم', -j.discount, 0, -j.discount, {p3} WHERE j.discount>0 AND j.date_in BETWEEN ?1 AND ?2
                UNION ALL SELECT v.date, v.no, i.name, i.qty*i.price, i.qty*COALESCE(i.cost,0), i.qty*(i.price-COALESCE(i.cost,0)), {p4}
                  WHERE v.kind='sale' AND v.date BETWEEN ?1 AND ?2
                UNION ALL SELECT v.date, v.no, 'خصم', -v.discount, 0, -v.discount, {p5} WHERE v.kind='sale' AND v.discount>0 AND v.date BETWEEN ?1 AND ?2
              ) ORDER BY grp, date, no",
                p1 = jb.replace("%T%", "job_parts i JOIN jobs j ON j.id=i.job_id").replace("%M%", "j.machine_id"),
                p2 = jb.replace("%T%", "job_labor l JOIN jobs j ON j.id=l.job_id").replace("%M%", "j.machine_id"),
                p3 = jb.replace("%T%", "jobs j").replace("%M%", "j.machine_id"),
                p4 = vb.replace("%T%", "invoice_items i JOIN invoices v ON v.id=i.invoice_id").replace("%M%", "v.machine_id"),
                p5 = vb.replace("%T%", "invoices v").replace("%M%", "v.machine_id")),
             vec![("date", "التاريخ", 't'), ("no", "المستند", 't'), ("src", "المصدر", 't'), ("customer", "الزبون / المالك", 't'), ("machine", "الآلية", 't'),
                  ("details", "التفاصيل", 't'), ("revenue", "الإيراد", 'm'), ("cost", "سعر الشراء", 'm'), ("profit", "صافي الربح", 'm')],
             "صافي الأرباح")
        }
        "wages" => {
            let g = if g == "worker" { "w.name" } else { "'الكل'" };
            (format!("SELECT {g} grp, e.date, w.name worker, CASE e.kind WHEN 'earn' THEN 'استحقاق' WHEN 'bonus' THEN 'مكافأة' WHEN 'pay' THEN 'صرف'
                WHEN 'advance' THEN 'سلفة' ELSE 'خصم' END kind, e.days,
                CASE WHEN e.kind IN ('earn','bonus') THEN e.amount ELSE 0 END due, CASE WHEN e.kind IN ('pay','advance') THEN e.amount ELSE 0 END paid,
                CASE WHEN e.kind='deduct' THEN e.amount ELSE 0 END deduct, e.notes
                FROM worker_entries e JOIN workers w ON w.id=e.worker_id WHERE e.date BETWEEN ?1 AND ?2 ORDER BY grp, e.date, e.id"),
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
    let data = rows(c, &sql, params![from, to]).map_err(e)?;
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
