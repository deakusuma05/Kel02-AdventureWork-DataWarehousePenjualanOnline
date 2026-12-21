// Kelompok 02 - compare the snapshot aggregates with the local MySQL DW.
// Read-only. Same definitions as the OLAP workbench (sum of line_total_scaled,
// distinct order ids, distinct customers). Output: per-scenario results.
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";

const MYSQL = "C:/laragon/bin/mysql/mysql-8.4.3-winx64/bin/mysql.exe";
const DB = "adventureworks_dw_haura_bersih";
const snap = JSON.parse(readFileSync("vercel-site/assets/data/snapshot-anonymized.json", "utf8"));
const C = snap.fact_columns;
const ix = (n) => C.indexOf(n);
const iO = ix("sales_order_id"), iT = ix("tanggal_key"), iP = ix("product_key"), iC = ix("customer_key");
const iTe = ix("territory_key"), iPr = ix("promotion_key"), iCu = ix("currency_key"), iS = ix("ship_method_key");
const iQ = ix("order_qty"), iL = ix("line_total_scaled");
const D = snap.dimensions;

function sql(q) {
  const out = execFileSync(MYSQL, ["-u", "root", "-h", "127.0.0.1", "-P", "3306", "-N", "-B", DB, "-e", q], { encoding: "utf8" });
  return out.trim().split("\n").map((l) => l.split("\t"));
}
const snapAgg = (filter) => {
  let sales = 0, qty = 0, details = 0; const orders = new Set(), cust = new Set();
  for (const r of snap.facts) {
    if (filter && !filter(r)) continue;
    sales += r[iL]; qty += r[iQ]; details++; orders.add(r[iO]); cust.add(r[iC]);
  }
  return { sales, qty, details, orders: orders.size, customers: cust.size };
};
const catOf = (r) => D.dim_product[String(r[iP])]?.category_name || "Unknown";
const subOf = (r) => D.dim_product[String(r[iP])]?.subcategory_name || "Unknown";
const yearOf = (r) => D.dim_tanggal[String(r[iT])]?.tahun;
const monthOf = (r) => String(D.dim_tanggal[String(r[iT])]?.tanggal || "").slice(0, 7);
const quarterOf = (r) => { const d = D.dim_tanggal[String(r[iT])]; return d ? `${d.tahun}-Q${d.kuartal}` : "?"; };
const terrOf = (r) => D.dim_territory[String(r[iTe])]?.territory_name || "Unknown";
const promoOf = (r) => D.dim_promotion[String(r[iPr])]?.description || "Unknown";
const curOf = (r) => { const c = D.dim_currency[String(r[iCu])]; return Number(c?.currency_rate_id) > 0 ? c.to_currency_code : "Tanpa referensi kurs"; };
const shipOf = (r) => D.dim_ship_method[String(r[iS])]?.ship_method_name || "Unknown";

// SQL side: join the same dimensions (views are public, INVOKER).
const F = "fact_penjualan_online f";
const joinYear = "JOIN dim_tanggal d ON d.tanggal_key=f.tanggal_key";
const joinProd = "JOIN dim_produk p ON p.product_key=f.product_key";
const sqlAgg = (extraJoin, where) => {
  const rows = sql(`SELECT COALESCE(SUM(f.line_total_scaled),0), COALESCE(SUM(f.order_qty),0), COUNT(*),
      COUNT(DISTINCT f.sales_order_id), COUNT(DISTINCT f.customer_key)
    FROM ${F} ${extraJoin} WHERE 1=1 ${where}`);
  const [s, q, d, o, c] = rows[0].map(Number);
  return { sales: s, qty: q, details: d, orders: o, customers: c };
};

const scenarios = [];
const add = (name, filter, join, where) => scenarios.push({ name, filter, join, where });
add("seluruh periode", null, "", "");
for (const y of [2011, 2012, 2013, 2014]) add(`tahun ${y}`, (r) => yearOf(r) === y, joinYear, ` AND d.tahun=${y}`);
add("kategori Bikes", (r) => catOf(r) === "Bikes", joinProd, " AND p.category_name='Bikes'");
add("kategori Accessories", (r) => catOf(r) === "Accessories", joinProd, " AND p.category_name='Accessories'");
add("kategori Clothing", (r) => catOf(r) === "Clothing", joinProd, " AND p.category_name='Clothing'");
add("2013 + Bikes", (r) => yearOf(r) === 2013 && catOf(r) === "Bikes", `${joinYear} ${joinProd}`, " AND d.tahun=2013 AND p.category_name='Bikes'");
add("2013 + Accessories", (r) => yearOf(r) === 2013 && catOf(r) === "Accessories", `${joinYear} ${joinProd}`, " AND d.tahun=2013 AND p.category_name='Accessories'");
add("semua meja tanggal", null, joinYear, "");

const rows = [];
let fail = 0;
for (const sc of scenarios) {
  const a = snapAgg(sc.filter);
  const b = sqlAgg(sc.join, sc.where);
  const dSales = a.sales - b.sales, dDetails = a.details - b.details, dOrders = a.orders - b.orders, dCust = a.customers - b.customers;
  const ok = dSales === 0 && dDetails === 0 && dOrders === 0 && dCust === 0;
  if (!ok) fail++;
  rows.push({ scenario: sc.name, ok, snap: a, sql: b, diff: { sales: dSales, details: dDetails, orders: dOrders, customers: dCust } });
  console.log(`${ok ? "PASS" : "FAIL"}  ${sc.name.padEnd(24)} sales ${a.sales} vs ${b.sales} | orders ${a.orders} vs ${b.orders} | cust ${a.customers} vs ${b.customers} | details ${a.details} vs ${b.details}`);
}
console.log(`\n${rows.length - fail} PASS, ${fail} FAIL`);
process.exit(fail ? 1 : 0);
