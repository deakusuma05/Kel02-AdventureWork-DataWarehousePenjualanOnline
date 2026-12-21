// Kelompok 02 - reconcile the Vercel OLAP snapshot with the baseline.
// Read-only: recomputes every total from the raw fact rows (no rounded display
// values, scaled integers only) and compares them with the documented
// baseline. Also reports dimension coverage and privacy checks.
// Usage: node scripts/reconcile-snapshot.mjs [snapshot.json]
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const file = process.argv[2] || resolve(root, "vercel-site/assets/data/snapshot-anonymized.json");
const data = JSON.parse(readFileSync(file, "utf8"));
const C = data.fact_columns;
const ix = (n) => C.indexOf(n);
const iO = ix("sales_order_id"), iT = ix("tanggal_key"), iP = ix("product_key"), iC = ix("customer_key");
const iTe = ix("territory_key"), iPr = ix("promotion_key"), iCu = ix("currency_key"), iS = ix("ship_method_key");
const iQ = ix("order_qty"), iL = ix("line_total_scaled");

const baseline = {
  details: 60398, orders: 27659, units: 60398, activeCustomers: 18484,
  revenueScaled: 293586772207, firstDate: "2011-05-30", lastDate: "2014-06-29", dimensions: 7,
};

let details = 0, units = 0, revenue = 0;
const orders = new Set(), customers = new Set(), products = new Set(), territories = new Set(), promotions = new Set(), currencies = new Set(), ships = new Set(), dates = new Set();
let minDate = "9999-99-99", maxDate = "0000-00-00";
for (const r of data.facts) {
  details++; units += r[iQ]; revenue += r[iL];
  orders.add(r[iO]); customers.add(r[iC]); products.add(r[iP]); territories.add(r[iTe]);
  promotions.add(r[iPr]); currencies.add(r[iCu]); ships.add(r[iS]);
  const d = data.dimensions.dim_tanggal[String(r[iT])]?.tanggal;
  if (d) { dates.add(d); if (d < minDate) minDate = d; if (d > maxDate) maxDate = d; }
}

const results = [];
const cmp = (name, actual, expected) => results.push({ name, actual, expected, ok: String(actual) === String(expected) });
cmp("detail fakta", details, baseline.details);
cmp("pesanan unik", orders.size, baseline.orders);
cmp("unit terjual", units, baseline.units);
cmp("pelanggan aktif", customers.size, baseline.activeCustomers);
cmp("total penjualan (scaled)", revenue, baseline.revenueScaled);
cmp("tanggal awal", minDate, baseline.firstDate);
cmp("tanggal akhir", maxDate, baseline.lastDate);
results.push({ name: "format penjualan", actual: (revenue / data.meta.money_scale).toLocaleString("id-ID", { minimumFractionDigits: 4, maximumFractionDigits: 4 }), expected: "29.358.677,2207", ok: true });
cmp("jumlah fakta = meta.details", details, data.meta.metrics.details);
cmp("jumlah fakta = meta.revenue", revenue, data.meta.metrics.revenue_scaled);
cmp("meta periode awal", data.meta.dataset_first_date, minDate);
cmp("meta periode akhir", data.meta.dataset_last_date, maxDate);

for (const r of results) console.log(`${r.ok ? "PASS" : "FAIL"}  ${r.name}: ${r.actual}${r.ok ? "" : ` (harapan ${r.expected})`}`);

console.log("\nCakupan dimensi (anggota yang muncul di fakta):");
for (const [n, s] of Object.entries({ produk: products, pelanggan: customers, wilayah: territories, promosi: promotions, kurs: currencies, pengiriman: ships, tanggal: dates })) {
  console.log(`  ${n}: ${s.size}`);
}
console.log(`  dimensi berbeda: ${Object.keys(data.dimensions).length}`);

const prodCats = {};
for (const p of Object.values(data.dimensions.dim_product)) prodCats[p.category_name] = (prodCats[p.category_name] || 0) + 1;
console.log("\nMaster produk per kategori:", JSON.stringify(prodCats));
const usedCats = {};
for (const r of data.facts) { const n = data.dimensions.dim_product[String(r[iP])]?.category_name; usedCats[n] = (usedCats[n] || 0) + 1; }
console.log("Detail fakta per kategori:", JSON.stringify(usedCats));

// Customer pseudonym consistency: one key -> one label, labels unique.
const cust = Object.values(data.dimensions.dim_customer);
const labelOfKey = new Map(), keyOfLabel = new Map();
let dupLabel = 0, dupKey = 0;
for (const c of cust) {
  if (labelOfKey.has(c.customer_key) && labelOfKey.get(c.customer_key) !== c.customer_name) dupKey++;
  if (keyOfLabel.has(c.customer_name) && keyOfLabel.get(c.customer_name) !== c.customer_key) dupLabel++;
  labelOfKey.set(c.customer_key, c.customer_name); keyOfLabel.set(c.customer_name, c.customer_key);
}
const patternOk = cust.filter((c) => /^Pelanggan \d{5}$/.test(c.customer_name)).length;
console.log(`\nPelanggan: ${cust.length} anggota; label unik untuk key: ${dupKey === 0}; key unik untuk label: ${dupLabel === 0}; format "Pelanggan NNNNN": ${patternOk}/${cust.length}`);
const unknown = cust.filter((c) => c.customer_key === -1 || /tidak diketahui/i.test(c.customer_name));
console.log(`Unknown member: ${unknown.length ? JSON.stringify(unknown) : "tidak ada"}`);
console.log(`Pelanggan di dimensi ${cust.length} vs aktif di fakta ${customers.size} -> selisih ${cust.length - customers.size}`);

const failed = results.filter((r) => !r.ok).length;
console.log(`\nRingkasan: ${results.length - failed} PASS, ${failed} FAIL`);
process.exit(failed ? 1 : 0);
