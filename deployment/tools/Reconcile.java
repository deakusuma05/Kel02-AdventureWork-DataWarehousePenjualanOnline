package kel02verify;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.sql.ResultSet;
import java.sql.Statement;
import java.util.LinkedHashMap;
import java.util.Map;
import mondrian.olap.*;

/**
 * Reconcile MDX (real Mondrian) and SQL (MySQL) at the SAME aggregation level.
 *
 * Usage: Reconcile <catalog.xml> <jdbc-url> <user> <password>
 *
 * Every case runs one MDX query with a WHERE slice and one SQL query with the
 * equivalent filter on the same v_online_sales_cube / dim_* tables, then
 * compares Sales Amount, Order Quantity and Distinct Orders.
 */
public class Reconcile {
    static int pass = 0, fail = 0;
    static Connection conn;
    static java.sql.Connection sql;

    static BigDecimal mdx(String measure, String where) throws Exception {
        String mdx = "SELECT {[Measures].[" + measure + "]} ON COLUMNS FROM [OnlineSalesCube]"
            + (where == null ? "" : " WHERE (" + where + ")");
        Result r = conn.execute(conn.parseQuery(mdx));
        Cell c = r.getCell(new int[]{0});
        if (c.isError()) throw new RuntimeException("cell error " + c.getValue());
        if (c.isNull()) return BigDecimal.ZERO; // kombinasi kosong: setara 0 pada SQL
        try { return new BigDecimal(c.getValue().toString()); }
        catch (NumberFormatException e) { return BigDecimal.valueOf(((Number) c.getValue()).doubleValue()); }
    }

    static String sqlValue(String expr, String where) throws Exception {
        String q = "SELECT " + expr + " FROM v_online_sales_cube f"
            + " JOIN dim_tanggal d ON d.tanggal_key = f.tanggal_key"
            + " JOIN dim_product p ON p.product_key = f.product_key"
            + " JOIN dim_territory t ON t.territory_key = f.territory_key"
            + " JOIN dim_promotion pr ON pr.promotion_key = f.promotion_key"
            + " JOIN dim_customer_public c ON c.customer_key = f.customer_key"
            + " JOIN v_dim_currency_cube cur ON cur.currency_key = f.currency_key"
            + " JOIN dim_ship_method s ON s.ship_method_key = f.ship_method_key"
            + (where == null ? "" : " WHERE " + where);
        try (Statement st = sql.createStatement(); ResultSet rs = st.executeQuery(q)) {
            rs.next();
            return rs.getString(1);
        }
    }

    static void cmp(String label, String measure, String expr, String mdxWhere, String sqlWhere) {
        try {
            BigDecimal m = mdx(measure, mdxWhere);
            String s = sqlValue(expr, sqlWhere);
            BigDecimal sv = s == null ? BigDecimal.ZERO : new BigDecimal(s);
            BigDecimal diff = m.subtract(sv).abs();
            boolean ok = measure.equals("Sales Amount") ? diff.compareTo(new BigDecimal("0.02")) <= 0
                                                         : diff.compareTo(BigDecimal.ONE) <= 0;
            if (ok) { pass++; System.out.println("[RECON] PASS  " + label + " MDX=" + m + " SQL=" + sv); }
            else { fail++; System.out.println("[RECON] FAIL  " + label + " MDX=" + m + " SQL=" + sv + " diff=" + diff); }
        } catch (Exception e) {
            fail++; System.out.println("[RECON] FAIL  " + label + " error: " + e.getMessage());
        }
    }

    static void caseAll(String label, String mdxWhere, String sqlWhere) {
        cmp(label + " Sales", "Sales Amount", "ROUND(SUM(f.line_total),4)", mdxWhere, sqlWhere);
        cmp(label + " Qty", "Order Quantity", "SUM(f.order_qty)", mdxWhere, sqlWhere);
        cmp(label + " Orders", "Distinct Orders", "COUNT(DISTINCT f.sales_order_id)", mdxWhere, sqlWhere);
        cmp(label + " AOV", "Average Order Value",
            "ROUND(SUM(f.line_total) / NULLIF(COUNT(DISTINCT f.sales_order_id), 0), 4)", mdxWhere, sqlWhere);
        cmp(label + " AUP", "Average Unit Price",
            "ROUND(SUM(f.line_total) / NULLIF(SUM(f.order_qty), 0), 4)", mdxWhere, sqlWhere);
    }

    public static void main(String[] args) throws Exception {
        Util.PropertyList props = new Util.PropertyList();
        props.put("Provider", "mondrian");
        props.put("Catalog", "file:" + args[0].replace('\\', '/'));
        props.put("Jdbc", args[1]);
        props.put("JdbcUser", args[2]);
        props.put("JdbcPassword", "-".equals(args[3]) ? "" : args[3]);
        conn = mondrian.olap.DriverManager.getConnection(props, null);
        sql = java.sql.DriverManager.getConnection(args[1].split("\\?")[0] + "?useSSL=false&allowPublicKeyRetrieval=true&serverTimezone=UTC", args[2], "-".equals(args[3]) ? "" : args[3]);

        caseAll("grand total", null, null);
        for (String y : new String[]{"2011", "2012", "2013", "2014"})
            caseAll("tahun " + y, "[Waktu].[" + y + "]", "d.tahun = " + y);
        for (String c : new String[]{"Accessories", "Bikes", "Clothing"})
            caseAll("kategori " + c, "[Produk].[" + c + "]", "p.category_name = '" + c + "'");
        for (String y : new String[]{"2011", "2012", "2013", "2014"})
            for (String c : new String[]{"Accessories", "Bikes", "Clothing"})
                caseAll("tahun " + y + " x " + c,
                    "[Waktu].[" + y + "], [Produk].[" + c + "]",
                    "d.tahun = " + y + " AND p.category_name = '" + c + "'");

        // PB-04: territory group
        for (String t : new String[]{"Europe", "North America", "Pacific"})
            caseAll("wilayah " + t, "[Wilayah].[" + t + "]", "t.territory_group = '" + t + "'");
        // PB-05: promotion category (No Discount vs Reseller)
        for (String pr : new String[]{"No Discount", "Reseller"})
            caseAll("promosi " + pr, "[Promosi].[" + pr + "]", "pr.category = '" + pr + "'");
        // PB-03: customer type (anonymized projection only)
        caseAll("tipe pelanggan Individual", "[Pelanggan].[Individual]", "c.customer_type = 'Individual'");
        // PB-06: currency reference status. A level PROPERTY cannot be sliced
        // directly in WHERE; filter the level members by the property instead.
        for (String st : new String[]{"Memiliki referensi kurs", "Tanpa referensi kurs"})
            caseAll("status kurs " + st,
                "Filter([Mata Uang].[ID Kurs].Members, [Mata Uang].[ID Kurs].CurrentMember.Properties(\"Status Kurs\") = \"" + st + "\")",
                "cur.rate_status = '" + st + "'");
        // PB-07: shipping method
        caseAll("metode kirim XRQ", "[Metode Kirim].[XRQ - TRUCK GROUND]",
            "s.ship_method_name = 'XRQ - TRUCK GROUND'");

        conn.close(); sql.close();
        System.out.println("[RECON] Ringkasan: " + pass + " lulus, " + fail + " gagal");
        if (fail != 0) System.exit(1);
    }
}
