<%@ page session="true" contentType="text/html; charset=UTF-8" %>
  <%@ taglib uri="http://www.tonbeller.com/jpivot" prefix="jp" %>
    <%@ taglib uri="http://www.tonbeller.com/wcf" prefix="wcf" %>
      <%@ taglib prefix="c" uri="http://java.sun.com/jstl/core" %>

        <%
          String qParam = request.getParameter("query");
          String embedParam = request.getParameter("embed");
          if (qParam != null && !qParam.trim().isEmpty() && !qParam.contains("${")) {
              session.setAttribute("currentQueryName", qParam.trim());
              session.setAttribute("awEmbedMode", "1".equals(embedParam) ? Boolean.TRUE : Boolean.FALSE);
          } else if (embedParam != null) {
              session.setAttribute("awEmbedMode", "1".equals(embedParam) ? Boolean.TRUE : Boolean.FALSE);
          }
          String activeQuery = (String) session.getAttribute("currentQueryName");
          if (activeQuery == null || activeQuery.contains("${")) {
              activeQuery = "adventureworks";
              session.setAttribute("currentQueryName", activeQuery);
          }
          boolean isAw = "adventureworks".equals(activeQuery) || activeQuery.startsWith("aw_");
          boolean isEmbed = isAw && Boolean.TRUE.equals(session.getAttribute("awEmbedMode"));

          String analysisAnchor = "ringkasan";
          String analysisLabel  = "Ringkasan";
          String insUtama = "Total penjualan online mencapai $29.358.677,22 dari 27.659 pesanan unik (60.398 unit terjual, 18.484 pelanggan aktif, AOV $1.061,45).";
          String insTemuan = "Seluruh 60.398 baris detail pada fact_online_sales terrekonsiliasi 100% (selisih $0,00) antara Mondrian MDX, SQL MySQL, dan Dashboard.";
          String insRekom = "Gunakan operasi drill-down (+) dan swap axes pada tabel pivot di bawah untuk menelusuri kontribusi per tahun, kategori, dan wilayah.";

          if ("aw_waktu".equals(activeQuery)) {
              analysisAnchor = "waktu"; analysisLabel = "Waktu (PB-01)";
              insUtama = "Penjualan tahun penuh 2013 naik 67,9% dibanding 2012 ($10.732.127,33 vs $6.390.599,95), dengan paruh pertama 2014 mencapai $8.372.829,73 (11.131 pesanan).";
              insTemuan = "Tahun 2011 (Mei–Des) dan 2014 (Jan–Jun) bersifat parsial; urutan bulan dijamin kronologis Januari–Desember lewat ordinalColumn=\"bulan\".";
              insRekom = "Gunakan basis perbandingan periode sepadan (YTD) untuk evaluasi pertumbuhan dan sesuaikan stok menghadapi lonjakan kuartal puncak.";
          } else if ("aw_produk".equals(activeQuery)) {
              analysisAnchor = "produk"; analysisLabel = "Produk (PB-02)";
              insUtama = "Kategori Bikes mendominasi 96,46% omzet ($28.318.144,65 dari 15.205 unit), jauh di atas Accessories ($700.759,96) dan Clothing ($339.772,61).";
              insTemuan = "Volume unit tertinggi justru berasal dari Accessories (36.092 unit), tetapi harga rata-rata unitnya ($19,42) jauh di bawah Bikes ($1.862,42).";
              insRekom = "Terapkan strategi cross-selling dan bundling aksesori/clothing pada pembelian sepeda untuk menaikkan nilai rata-rata transaksi.";
          } else if ("aw_pelanggan".equals(activeQuery)) {
              analysisAnchor = "wilayah"; analysisLabel = "Pelanggan (PB-03)";
              insUtama = "Top 10 pelanggan VIP masing-masing mencatat belanja $12.909–$13.295 dari 5–6 pesanan unik (AOV sekitar $2.151–$2.659).";
              insTemuan = "Terdapat 18.484 pelanggan aktif unik (COUNT DISTINCT customer_id bisnis) yang bertransaksi melalui portal e-commerce mandiri.";
              insRekom = "Bangun program loyalitas dan penawaran eksklusif bagi segmen repeat buyers bernilai tinggi untuk menjaga retensi dan AOV.";
          } else if ("aw_wilayah".equals(activeQuery)) {
              analysisAnchor = "wilayah"; analysisLabel = "Wilayah (PB-04)";
              insUtama = "Pada tingkat grup regional, North America memimpin dengan $11.367.634,37 (38,7%), disusul Pacific ($9.061.000,58) dan Europe ($8.930.042,26).";
              insTemuan = "Grup regional dan wilayah tunggal adalah dua level hierarki berbeda; di level wilayah tunggal, Australia tertinggi ($9.061.000,58 / 30,9%).";
              insRekom = "Susun target penjualan terpisah untuk level grup dan wilayah agar strategi pemasaran lokal di Australia dan Southwest tetap tajam.";
          } else if ("aw_promosi".equals(activeQuery)) {
              analysisAnchor = "promosi"; analysisLabel = "Promosi (PB-05)";
              insUtama = "Penjualan berlabel diskon positif menyumbang $2.051.070,14 (7,0%), dipimpin Volume Discount 11 to 14 ($2.005.230,23; 2.118 unit).";
              insTemuan = "Mayoritas transaksi ($27.307.607,08) berada pada status No Discount; persentase referensi promosi berbeda dengan diskon aktual pada fakta.";
              insRekom = "Evaluasi efektivitas program promosi berdasarkan kenaikan volume unit terjual dan margin, bukan semata label program diskon.";
          } else if ("aw_kurs".equals(activeQuery)) {
              analysisAnchor = "kurs"; analysisLabel = "Kurs (PB-06)";
              insUtama = "Sebanyak 14.860 dari 27.659 pesanan (53,73%; $14.693.465,32) tidak memiliki referensi kurs, sedangkan 12.799 pesanan (46,27%) memiliki kurs.";
              insTemuan = "Pesanan tanpa referensi kurs dipetakan secara eksplisit ke unknown member currency_rate_id = -1 dan tidak otomatis diasumsikan USD.";
              insRekom = "Wajibkan pencatatan kode mata uang dan kurs transaksi pada sistem order hulu agar pelaporan keuangan lintas negara akurat.";
          } else if ("aw_kirim".equals(activeQuery)) {
              analysisAnchor = "kurs"; analysisLabel = "Pengiriman (PB-07)";
              insUtama = "Seluruh 27.659 pesanan online (60.398 unit, $29.358.677,22) menggunakan satu metode pengiriman tunggal: XRQ - TRUCK GROUND (100%).";
              insTemuan = "Tidak ditemukan variasi ekspedisi lain (mis. udara/ekspres) pada kanal penjualan online dalam periode data 2011–2014.";
              insRekom = "Diversifikasi mitra logistik dan sediakan opsi pengiriman ekspres untuk menekan risiko ketergantungan tunggal dan meningkatkan kepuasan pelanggan.";
          }

          int srvPort = request.getServerPort();
          String dashBase = (srvPort == 80 || srvPort == 443)
              ? ""
              : (request.getScheme() + "://" + request.getServerName() + ":3333");
          String dashUrl        = dashBase + "/wireframe-dashboard.html";
          String analysisUrl    = dashBase + "/analysis.html#" + analysisAnchor;
          String analysisAllUrl = dashBase + "/analysis.html";

          String htmlCls      = isEmbed ? "aw-in-iframe" : "";
          String formAction   = isEmbed ? "testpage.jsp?embed=1" : "testpage.jsp";
          String clsRingkasan = "adventureworks".equals(activeQuery) ? "aw-btn-back active" : "aw-btn-back";
          String clsWaktu     = "aw_waktu".equals(activeQuery)       ? "aw-btn-back active" : "aw-btn-back";
          String clsProduk    = "aw_produk".equals(activeQuery)      ? "aw-btn-back active" : "aw-btn-back";
          String clsWilayah   = "aw_wilayah".equals(activeQuery)     ? "aw-btn-back active" : "aw-btn-back";
          String clsPelanggan = "aw_pelanggan".equals(activeQuery)    ? "aw-btn-back active" : "aw-btn-back";
          String clsPromosi   = "aw_promosi".equals(activeQuery)     ? "aw-btn-back active" : "aw-btn-back";
          String clsKurs      = "aw_kurs".equals(activeQuery)        ? "aw-btn-back active" : "aw-btn-back";
          String clsKirim     = "aw_kirim".equals(activeQuery)       ? "aw-btn-back active" : "aw-btn-back";
        %>

          <html class="<%= htmlCls %>">

          <head>
            <title>
              <%= isAw ? "AdventureWorks. — OLAP View (" + analysisLabel + ")" : "Mondrian/JPivot Test Page" %>
            </title>
            <meta http-equiv="Content-Type" content="text/html; charset=UTF-8">
            <link rel="stylesheet" type="text/css" href="jpivot/table/mdxtable.css">
            <link rel="stylesheet" type="text/css" href="jpivot/navi/mdxnavi.css">
            <link rel="stylesheet" type="text/css" href="wcf/form/xform.css">
            <link rel="stylesheet" type="text/css" href="wcf/table/xtable.css">
            <link rel="stylesheet" type="text/css" href="wcf/tree/xtree.css">

            <% if (isAw) { %>
              <style>
                @import url('https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap');

                :root {
                  --primary-blue: #2379F5;
                  --secondary-blue: #639DF5;
                  --soft-sky-blue: #A9CAFA;
                  --powder-blue: #C9DFFF;
                  --ice-white: #F5F9FF;
                  --pure-white: #FFFFFF;
                  --dark-ink: #111318;
                  --navy-text: #17324F;
                  --slate-text: #64748B;
                  --teal-pos: #159C86;
                  --border-blue: #E1EEFF;
                }

                body {
                  font-family: 'Plus Jakarta Sans', system-ui, -apple-system, sans-serif !important;
                  background-color: #C9DFFF !important;
                  color: #17324F !important;
                  padding: 0 !important;
                  margin: 0 !important;
                }

                /* Navigasi Utama 3 Laman (Identik dengan Dashboard & Analysis) */
                .app-topnav {
                  position: sticky;
                  top: 0;
                  z-index: 100;
                  background: linear-gradient(105deg, rgba(255,255,255,.94), rgba(232,242,255,.9), rgba(255,255,255,.95));
                  border-bottom: 1px solid rgba(35,121,245,.28);
                  box-shadow: 0 8px 28px rgba(35,121,245,.12), inset 0 -1px 0 rgba(255,255,255,.8);
                  backdrop-filter: blur(16px) saturate(145%);
                  -webkit-backdrop-filter: blur(16px) saturate(145%);
                }
                .app-topnav-inner {
                  max-width: 1320px;
                  margin: 0 auto;
                  padding: 12px 24px;
                  display: flex;
                  align-items: center;
                  justify-content: space-between;
                  gap: 16px;
                  flex-wrap: wrap;
                }
                .app-brand {
                  display: inline-flex;
                  align-items: baseline;
                  gap: 10px;
                  text-decoration: none;
                  color: #111318;
                  white-space: nowrap;
                }
                .app-brand strong { font-size: 19px; font-weight: 800; letter-spacing: -0.4px; }
                .app-brand span { font-size: 12px; font-weight: 600; color: #64748B; border-left: 1px solid #DCEBFE; padding-left: 10px; }
                .app-nav-links { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
                .app-nav-link {
                  text-decoration: none;
                  font-size: 13px;
                  font-weight: 700;
                  color: #64748B;
                  padding: 7px 16px;
                  border-radius: 999px;
                  white-space: nowrap;
                  transition: all 0.15s ease;
                }
                .app-nav-link:hover { color: #111318; background: #F5F9FF; }
                .app-nav-link.active { background: #2379F5; color: #FFFFFF; }
                .app-nav-badges { display: flex; align-items: center; gap: 6px; }
                .app-pill-dark, .app-pill-blue { font-size: 11.5px; font-weight: 700; padding: 5px 12px; border-radius: 999px; white-space: nowrap; }
                .app-pill-dark { background: #111318; color: #FFFFFF; }
                .app-pill-blue { background: #E8F2FF; color: #2379F5; }

                .aw-page-pad {
                  padding: 20px 16px 32px;
                }

                .aw-canvas {
                  max-width: 1320px;
                  margin: 0 auto;
                  background-color: #FFFFFF;
                  background-image:
                    linear-gradient(to right, rgba(23, 50, 79, 0.032) 1px, transparent 1px),
                    linear-gradient(to bottom, rgba(23, 50, 79, 0.032) 1px, transparent 1px);
                  background-size: 32px 32px;
                  border-radius: 28px;
                  padding: 36px 40px;
                  box-shadow: 0 16px 40px -16px rgba(17, 19, 24, 0.08);
                  border: 1px solid rgba(255, 255, 255, 0.8);
                }

                .aw-header {
                  display: flex;
                  flex-wrap: wrap;
                  justify-content: space-between;
                  align-items: center;
                  gap: 16px;
                  padding-bottom: 22px;
                  border-bottom: 1px solid #E8F1FD;
                  margin-bottom: 24px;
                }

                .aw-brand {
                  font-size: 22px;
                  font-weight: 800;
                  color: #111318;
                  letter-spacing: -0.5px;
                }

                .aw-subbrand {
                  font-size: 13px;
                  font-weight: 600;
                  color: #64748B;
                  margin-left: 12px;
                  padding-left: 12px;
                  border-left: 2px solid #E1EEFF;
                }

                .aw-badge-pill {
                  display: inline-flex;
                  align-items: center;
                  gap: 8px;
                  padding: 6px 14px;
                  border-radius: 9999px;
                  font-size: 12px;
                  font-weight: 700;
                  background: #111318;
                  color: white;
                }

                .aw-badge-pill.blue {
                  background: #2379F5;
                }

                .aw-live-dot {
                  width: 8px;
                  height: 8px;
                  background: #10B981;
                  border-radius: 50%;
                  box-shadow: 0 0 8px #10B981;
                }

                .aw-btn-back {
                  display: inline-flex;
                  align-items: center;
                  gap: 6px;
                  padding: 6px 16px;
                  border-radius: 9999px;
                  background: #FFFFFF;
                  border: 1px solid #DCEBFE;
                  color: #17324F;
                  text-decoration: none;
                  font-weight: 700;
                  font-size: 12px;
                  transition: all 0.15s ease;
                }

                .aw-btn-back.active {
                  background: #2379F5;
                  color: #FFFFFF;
                  border-color: #2379F5;
                }

                .aw-btn-back:hover {
                  background: #2379F5;
                  color: white;
                  border-color: #2379F5;
                }

                .aw-title-row {
                  margin-bottom: 24px;
                }

                .aw-title-row h1 {
                  font-size: 28px;
                  font-weight: 800;
                  color: #111318;
                  letter-spacing: -0.5px;
                  margin: 0;
                }

                .aw-title-row p {
                  font-size: 13px;
                  color: #64748B;
                  margin-top: 6px;
                }

                /* 4 Bento KPI Cards */
                .aw-kpi-grid {
                  display: grid;
                  grid-template-columns: repeat(auto-fit, minmax(250px, 1fr));
                  gap: 16px;
                  margin-bottom: 24px;
                }

                .aw-bento-card {
                  background-color: #F5F9FF;
                  background-image:
                    linear-gradient(to right, rgba(35, 121, 245, 0.04) 1px, transparent 1px),
                    linear-gradient(to bottom, rgba(35, 121, 245, 0.04) 1px, transparent 1px);
                  background-size: 20px 20px;
                  border: 1px solid #E1EEFF;
                  border-radius: 20px;
                  padding: 22px 24px;
                  transition: transform 0.16s ease;
                }

                .aw-bento-card:hover {
                  transform: translateY(-2px);
                }

                .aw-bento-card.royal {
                  background-color: #2379F5;
                  background-image:
                    linear-gradient(to right, rgba(255, 255, 255, 0.08) 1px, transparent 1px),
                    linear-gradient(to bottom, rgba(255, 255, 255, 0.08) 1px, transparent 1px);
                  color: white;
                  border-color: #2379F5;
                }

                .aw-bento-label {
                  font-size: 13px;
                  font-weight: 700;
                  color: #17324F;
                  margin-bottom: 8px;
                  display: block;
                }

                .aw-bento-card.royal .aw-bento-label {
                  color: rgba(255, 255, 255, 0.9);
                }

                .aw-bento-value {
                  font-size: 28px;
                  font-weight: 800;
                  color: #111318;
                  letter-spacing: -0.5px;
                  line-height: 1.1;
                  margin-bottom: 6px;
                }

                .aw-bento-card.royal .aw-bento-value {
                  color: white;
                }

                /* 3-Card Dashed Pastel Business Insights per Query OLAP */
                .aw-ins-grid {
                  display: grid;
                  grid-template-columns: repeat(3, minmax(0, 1fr));
                  gap: 14px;
                  margin: 18px 0 22px;
                }
                @media (max-width: 960px) {
                  .aw-ins-grid { grid-template-columns: 1fr; }
                }
                .aw-ins-card {
                  padding: 16px 18px;
                  border-radius: 18px;
                  font-size: 13px;
                  line-height: 1.55;
                }
                .aw-ins-kicker {
                  font-size: 11px;
                  font-weight: 800;
                  letter-spacing: .05em;
                  text-transform: uppercase;
                  margin-bottom: 8px;
                }
                .aw-ins-card p { margin: 0; }
                .aw-ins-card.blue { background: #EFF6FF; border: 2px dashed #93C5FD; color: #1E3A5F; }
                .aw-ins-card.blue .aw-ins-kicker { color: #1D4ED8; }
                .aw-ins-card.amber { background: #FFFBEB; border: 2px dashed #FCD34D; color: #78350F; }
                .aw-ins-card.amber .aw-ins-kicker { color: #B45309; }
                .aw-ins-card.green { background: #ECFDF5; border: 2px dashed #86EFAC; color: #14532D; }
                .aw-ins-card.green .aw-ins-kicker { color: #15803D; }

                .aw-bento-desc {
                  font-size: 12px;
                  color: #64748B;
                }

                .aw-bento-card.royal .aw-bento-desc {
                  color: rgba(255, 255, 255, 0.8);
                }

                /* 3 Category Contribution Cards */
                .aw-category-strip {
                  display: grid;
                  grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
                  gap: 14px;
                  margin-bottom: 28px;
                }

                .aw-category-card {
                  background: #FFFFFF;
                  border: 1px solid #E1EEFF;
                  border-radius: 16px;
                  padding: 16px 20px;
                  display: flex;
                  justify-content: space-between;
                  align-items: center;
                  box-shadow: 0 2px 8px rgba(23, 50, 79, 0.03);
                }

                .aw-cat-name {
                  font-size: 14px;
                  font-weight: 800;
                  color: #17324F;
                }

                .aw-cat-stat {
                  font-size: 12px;
                  color: #64748B;
                  margin-top: 2px;
                }

                .aw-cat-val {
                  font-size: 16px;
                  font-weight: 800;
                  color: #2379F5;
                  text-align: right;
                }

                .aw-cat-share {
                  font-size: 11px;
                  font-weight: 700;
                  color: #159C86;
                  background: #E8F8F5;
                  padding: 2px 8px;
                  border-radius: 6px;
                  display: inline-block;
                  margin-top: 4px;
                }

                /* Table Container Card */
                .aw-table-container {
                  background: #FFFFFF;
                  border: 1px solid #E1EEFF;
                  border-radius: 20px;
                  padding: 24px;
                  box-shadow: 0 4px 16px rgba(23, 50, 79, 0.03);
                }

                .aw-box-header {
                  margin-bottom: 16px;
                  padding-bottom: 14px;
                  border-bottom: 1px solid #EDF4FD;
                }

                .aw-box-header h2 {
                  font-size: 17px;
                  font-weight: 800;
                  color: #111318;
                  margin: 0;
                }

                .aw-box-header p {
                  font-size: 13px;
                  color: #64748B;
                  margin-top: 4px;
                }

                /* Toolbar Styling */
                table#toolbar01 {
                  background: #F5F9FF !important;
                  border: 1px solid #E1EEFF !important;
                  border-radius: 12px !important;
                  padding: 8px 12px !important;
                  margin: 0 0 16px 0 !important;
                }

                table#toolbar01 input[type="image"] {
                  padding: 4px !important;
                  border-radius: 6px !important;
                  transition: background 0.15s ease !important;
                }

                table#toolbar01 input[type="image"]:hover {
                  background: #E1EEFF !important;
                }

                /* Table Modernization */
                table#table01 {
                  width: 100% !important;
                  border-collapse: separate !important;
                  border-spacing: 0 !important;
                  border: 1px solid #DCEBFE !important;
                  border-radius: 14px !important;
                  overflow: hidden !important;
                  margin: 12px 0 20px 0 !important;
                }

                table#table01 th {
                  background-color: #F0F6FF !important;
                  color: #17324F !important;
                  font-weight: 700 !important;
                  font-size: 13px !important;
                  padding: 12px 18px !important;
                  border: 1px solid #E1EEFF !important;
                }

                table#table01 th.corner-heading {
                  background-color: #E8F2FF !important;
                }

                table#table01 th.column-heading-even,
                table#table01 th.column-heading-odd {
                  background-color: #F8FAFF !important;
                  color: #2379F5 !important;
                  font-size: 13px !important;
                  padding: 12px 18px !important;
                  text-align: right !important;
                  font-weight: 800 !important;
                }

                table#table01 td.cell-even,
                table#table01 td.cell-odd {
                  background-color: #FFFFFF !important;
                  color: #111318 !important;
                  font-size: 13px !important;
                  font-weight: 600 !important;
                  padding: 12px 18px !important;
                  border: 1px solid #EDF4FD !important;
                  text-align: right !important;
                  font-variant-numeric: tabular-nums !important;
                }

                table#table01 tr:hover td {
                  background-color: #F5F9FF !important;
                }

                table#table01 th.row-heading-even,
                table#table01 th.row-heading-odd {
                  background-color: #FFFFFF !important;
                  color: #17324F !important;
                  font-weight: 600 !important;
                  font-size: 13px !important;
                  padding: 10px 18px !important;
                  border: 1px solid #E1EEFF !important;
                }

                /* Modal Navigator & MDX Editor Popups Styling */
                .wcf-form,
                form table[id*="navi"],
                form table[id*="mdx"] {
                  background: #FFFFFF !important;
                  border: 1px solid #DCEBFE !important;
                  border-radius: 16px !important;
                  padding: 16px !important;
                  margin: 16px 0 !important;
                  box-shadow: 0 8px 30px rgba(23, 50, 79, 0.08) !important;
                }

                .wcf-form th {
                  background: #F0F6FF !important;
                  color: #17324F !important;
                  font-weight: 700 !important;
                  padding: 8px 12px !important;
                  border-radius: 6px !important;
                }

                input[type="submit"],
                input[type="button"],
                input[value="OK"],
                input[value="Cancel"] {
                  background: #2379F5 !important;
                  color: white !important;
                  border: none !important;
                  border-radius: 8px !important;
                  padding: 6px 16px !important;
                  font-weight: 700 !important;
                  cursor: pointer !important;
                  font-family: inherit !important;
                  font-size: 12px !important;
                }

                input[value="Cancel"] {
                  background: #64748B !important;
                }

                textarea {
                  width: 100% !important;
                  border: 1px solid #DCEBFE !important;
                  border-radius: 10px !important;
                  padding: 12px !important;
                  font-family: 'Consolas', monospace !important;
                  font-size: 13px !important;
                  background: #F8FAFF !important;
                  color: #17324F !important;
                }

                .aw-footer-bar {
                  margin-top: 24px;
                  padding-top: 18px;
                  border-top: 1px solid #E8F1FD;
                  display: flex;
                  justify-content: space-between;
                  align-items: center;
                  font-size: 12px;
                  color: #64748B;
                }

                html.aw-in-iframe body {
                  background-color: #FFFFFF !important;
                  padding: 4px 2px !important;
                }

                html.aw-in-iframe .aw-canvas {
                  max-width: 100% !important;
                  background-image: none !important;
                  border-radius: 0 !important;
                  padding: 0 !important;
                  box-shadow: none !important;
                  border: none !important;
                }

                html.aw-in-iframe .aw-table-container {
                  border: none !important;
                  border-radius: 0 !important;
                  padding: 0 !important;
                  box-shadow: none !important;
                }

                html.aw-in-iframe .app-topnav,
                html.aw-in-iframe .aw-query-bar,
                html.aw-in-iframe .aw-header,
                html.aw-in-iframe .aw-title-row,
                html.aw-in-iframe .aw-kpi-grid,
                html.aw-in-iframe .aw-cat-heading,
                html.aw-in-iframe .aw-category-strip,
                html.aw-in-iframe .aw-box-header,
                html.aw-in-iframe .aw-footer-bar {
                  display: none !important;
                }
                html.aw-in-iframe .aw-page-pad {
                  padding: 0 !important;
                }
              </style>

              <script>
                if (window.self !== window.top) {
                  document.documentElement.classList.add('aw-in-iframe');
                }
                // Menjaga posisi layar agar tetap di tempat saat klik tombol (+, -, atau toolbar)
                document.addEventListener('submit', function () {
                  sessionStorage.setItem('aw_olap_scroll', window.scrollY || window.pageYOffset || document.documentElement.scrollTop);
                });

                function notifyParentHeight() {
                  if (window.parent && window.parent !== window) {
                    var box = document.querySelector('.aw-canvas') || document.body;
                    var h = Math.ceil(box.getBoundingClientRect().height);
                    if (h > 0) {
                      window.parent.postMessage({ type: 'aw-olap-height', height: h + 20 }, '*');
                    }
                  }
                }

                window.addEventListener('DOMContentLoaded', function () {
                  var savedScroll = sessionStorage.getItem('aw_olap_scroll');
                  if (savedScroll !== null) {
                    window.scrollTo({ top: parseInt(savedScroll, 10), behavior: 'instant' });
                    sessionStorage.removeItem('aw_olap_scroll');
                  }
                  var slicerBox = document.getElementById('aw-slicer-value');
                  if (slicerBox && slicerBox.textContent.trim() === '') {
                    slicerBox.textContent = 'Semua data (tidak ada filter aktif)';
                  }
                  notifyParentHeight();
                });
                window.addEventListener('load', function () {
                  notifyParentHeight();
                  setTimeout(notifyParentHeight, 150);
                });
              </script>
              <% } %>
          </head>

          <body <%=!isAw ? "bgcolor=white" : "" %>>

            <form action="<%= formAction %>" method="post">

              <%-- Include kueri target (hanya dieksekusi saat parameter query ada di URL) --%>
                <wcf:include id="include01" httpParam="query" prefix="/WEB-INF/queries/" suffix=".jsp" />
                <c:if test="${query01 == null}">
                  <jsp:forward page="/index.jsp" />
                </c:if>

                <%-- Define table, navigator and forms --%>
                  <jp:table id="table01" query="#{query01}" />
                  <jp:navigator id="navi01" query="#{query01}" visible="false" />
                  <wcf:form id="mdxedit01" xmlUri="/WEB-INF/jpivot/table/mdxedit.xml" model="#{query01}"
                    visible="false" />
                  <wcf:form id="sortform01" xmlUri="/WEB-INF/jpivot/table/sortform.xml" model="#{table01}"
                    visible="false" />

                  <jp:print id="print01" />
                  <wcf:form id="printform01" xmlUri="/WEB-INF/jpivot/print/printpropertiesform.xml" model="#{print01}"
                    visible="false" />

                  <jp:chart id="chart01" query="#{query01}" visible="false" />
                  <wcf:form id="chartform01" xmlUri="/WEB-INF/jpivot/chart/chartpropertiesform.xml" model="#{chart01}"
                    visible="false" />
                  <wcf:table id="query01.drillthroughtable" visible="false" selmode="none" editable="true" />

                  <%--=========================================================================--%>
                    <%-- TAMPILAN MODERN KHUSUS ADVENTUREWORKS (SOFT GEOMETRIC BLUE BENTO) --%>
                      <%--=========================================================================--%>
                        <% if (isAw) { %>
                          <% if (!isEmbed) { %>
                          <!-- NAVIGASI UTAMA 3 LAMAN (IDENTIK DENGAN DASHBOARD & ANALYSIS) -->
                          <nav class="app-topnav" aria-label="Navigasi tiga laman utama">
                            <div class="app-topnav-inner">
                              <a href="<%= dashUrl %>" class="app-brand">
                                <strong>AdventureWorks.</strong>
                                <span>Online Sales DW · Kelompok 2</span>
                              </a>
                              <div class="app-nav-links">
                                <a href="<%= dashUrl %>" class="app-nav-link">Dashboard</a>
                                <a href="<%= analysisAllUrl %>" class="app-nav-link">Analysis</a>
                                <a href="testpage.jsp?query=aw_waktu" class="app-nav-link active">OLAP View</a>
                              </div>
                              <div class="app-nav-badges">
                                <span class="app-pill-dark">● Mondrian Live</span>
                                <span class="app-pill-blue">Star Schema V2</span>
                              </div>
                            </div>
                          </nav>
                          <% } %>

                          <div class="aw-page-pad">
                          <div class="aw-canvas">

                            <% if (!isEmbed) { %>
                              <!-- Switcher Query OLAP per Bagian Analysis (6+ Queries) + Link Balik 2 Arah -->
                              <div class="aw-query-bar" style="display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:10px; margin-bottom:22px; padding:10px 14px; background:#F5F9FF; border:1px solid #DCEBFE; border-radius:14px;">
                                <div style="display:flex; flex-wrap:wrap; align-items:center; gap:6px;">
                                  <span style="font-size:12px; font-weight:800; color:#17324F; margin-right:4px;">Query OLAP:</span>
                                  <a href="testpage.jsp?query=adventureworks" class="<%= clsRingkasan %>">Ringkasan</a>
                                  <a href="testpage.jsp?query=aw_waktu" class="<%= clsWaktu %>">1. Waktu</a>
                                  <a href="testpage.jsp?query=aw_produk" class="<%= clsProduk %>">2. Produk</a>
                                  <a href="testpage.jsp?query=aw_pelanggan" class="<%= clsPelanggan %>">3. Pelanggan (PB-03)</a>
                                  <a href="testpage.jsp?query=aw_wilayah" class="<%= clsWilayah %>">4. Wilayah</a>
                                  <a href="testpage.jsp?query=aw_promosi" class="<%= clsPromosi %>">5. Promosi</a>
                                  <a href="testpage.jsp?query=aw_kurs" class="<%= clsKurs %>">6. Kurs</a>
                                  <a href="testpage.jsp?query=aw_kirim" class="<%= clsKirim %>">7. Kirim</a>
                                </div>
                                <a href="<%= analysisUrl %>" class="aw-btn-back" style="border-color:#2379F5; color:#2379F5;">
                                  ← Kembali ke Analysis: <%= analysisLabel %>
                                </a>
                              </div>

                              <!-- Title -->
                              <div class="aw-title-row">
                                <h1>Online Sales Multidimensional Cube.</h1>
                                <p>
                                  Rekapitulasi kubus analitik Mondrian OLAP (<strong>fact_online_sales</strong> • 60.398
                                  baris detail • 27.659 pesanan unik • Periode Mei 2011 – Juni 2014)
                                </p>
                              </div>

                              <!-- 4 Bento KPI Cards -->
                              <div class="aw-kpi-grid">
                                <div class="aw-bento-card">
                                  <span class="aw-bento-label">Nilai Penjualan Online.</span>
                                  <div class="aw-bento-value">$29.358.677,22</div>
                                  <div class="aw-bento-desc">SUM(line_total) dari seluruh 60.398 baris fakta</div>
                                </div>

                                <div class="aw-bento-card">
                                  <span class="aw-bento-label">Pesanan Unik.</span>
                                  <div class="aw-bento-value">27.659</div>
                                  <div class="aw-bento-desc">COUNT(DISTINCT sales_order_id) pesanan</div>
                                </div>

                                <div class="aw-bento-card">
                                  <span class="aw-bento-label">Unit Terjual.</span>
                                  <div class="aw-bento-value">60.398</div>
                                  <div class="aw-bento-desc">SUM(order_qty) produk fisik terdistribusi</div>
                                </div>

                                <div class="aw-bento-card royal">
                                  <span class="aw-bento-label">Rata-rata per Pesanan (AOV).</span>
                                  <div class="aw-bento-value">$1.061,45</div>
                                  <div class="aw-bento-desc">Calculated Member: [Sales Amount] / [Distinct Orders]</div>
                                </div>
                              </div>

                              <!-- 3 Category Contribution Cards -->
                              <div class="aw-cat-heading" style="margin-bottom: 10px;">
                                <span
                                  style="font-size: 13px; font-weight: 800; color: #17324F; text-transform: uppercase; letter-spacing: 0.5px;">
                                  Kontribusi Menurut Kategori Produk (PB-02)
                                </span>
                              </div>
                              <div class="aw-category-strip">
                                <div class="aw-category-card">
                                  <div>
                                    <div class="aw-cat-name">Bikes (Sepeda)</div>
                                    <div class="aw-cat-stat">15.205 unit terjual • Road, Mountain, Touring</div>
                                  </div>
                                  <div>
                                    <div class="aw-cat-val">$28.318.144,65</div>
                                    <span class="aw-cat-share">96,46% Omset</span>
                                  </div>
                                </div>

                                <div class="aw-category-card">
                                  <div>
                                    <div class="aw-cat-name">Accessories (Aksesoris)</div>
                                    <div class="aw-cat-stat">36.092 unit terjual • Pompa, Helm, Ban</div>
                                  </div>
                                  <div>
                                    <div class="aw-cat-val">$700.759,96</div>
                                    <span class="aw-cat-share">2,39% Omset</span>
                                  </div>
                                </div>

                                <div class="aw-category-card">
                                  <div>
                                    <div class="aw-cat-name">Clothing (Pakaian)</div>
                                    <div class="aw-cat-stat">9.101 unit terjual • Jersey, Celana, Rompi</div>
                                  </div>
                                  <div>
                                    <div class="aw-cat-val">$339.772,61</div>
                                    <span class="aw-cat-share">1,16% Omset</span>
                                  </div>
                                </div>
                              </div>

                              <!-- 3 Kartu Insight Utama, Temuan Data & Rekomendasi Operasional per Query OLAP -->
                              <div class="aw-ins-grid" aria-label="Temuan Bisnis Query OLAP">
                                <div class="aw-ins-card blue">
                                  <div class="aw-ins-kicker">Insight Utama · <%= analysisLabel %></div>
                                  <p><%= insUtama %></p>
                                </div>
                                <div class="aw-ins-card amber">
                                  <div class="aw-ins-kicker">Temuan Data</div>
                                  <p><%= insTemuan %></p>
                                </div>
                                <div class="aw-ins-card green">
                                  <div class="aw-ins-kicker">Rekomendasi Operasional</div>
                                  <p><%= insRekom %></p>
                                </div>
                              </div>
                              <% } %>

                                <!-- Table Container Card -->
                                <div class="aw-table-container">
                                  <% if (!isEmbed) { %>
                                    <div class="aw-box-header">
                                      <h2>Tabel Pivot Analitik Multidimensi (JPivot Engine)</h2>
                                      <p>Gunakan tombol toolbar di bawah untuk Drill-Down (+), Roll-Up, Swap Axes,
                                        Navigator, Grafik, dan Ekspor Excel.</p>
                                    </div>
                                    <% } %>

                                      <!-- Toolbar -->
                                      <wcf:toolbar id="toolbar01" bundle="com.tonbeller.jpivot.toolbar.resources">
                                        <wcf:scriptbutton id="cubeNaviButton" tooltip="toolb.cube" img="cube"
                                          model="#{navi01.visible}" />
                                        <wcf:scriptbutton id="mdxEditButton" tooltip="toolb.mdx.edit" img="mdx-edit"
                                          model="#{mdxedit01.visible}" />
                                        <wcf:scriptbutton id="sortConfigButton" tooltip="toolb.table.config"
                                          img="sort-asc" model="#{sortform01.visible}" />
                                        <wcf:separator />
                                        <wcf:scriptbutton id="levelStyle" tooltip="toolb.level.style" img="level-style"
                                          model="#{table01.extensions.axisStyle.levelStyle}" />
                                        <wcf:scriptbutton id="hideSpans" tooltip="toolb.hide.spans" img="hide-spans"
                                          model="#{table01.extensions.axisStyle.hideSpans}" />
                                        <wcf:scriptbutton id="propertiesButton" tooltip="toolb.properties"
                                          img="properties"
                                          model="#{table01.rowAxisBuilder.axisConfig.propertyConfig.showProperties}" />
                                        <wcf:scriptbutton id="nonEmpty" tooltip="toolb.non.empty" img="non-empty"
                                          model="#{table01.extensions.nonEmpty.buttonPressed}" />
                                        <wcf:scriptbutton id="swapAxes" tooltip="toolb.swap.axes" img="swap-axes"
                                          model="#{table01.extensions.swapAxes.buttonPressed}" />
                                        <wcf:separator />
                                        <wcf:scriptbutton model="#{table01.extensions.drillMember.enabled}"
                                          tooltip="toolb.navi.member" radioGroup="navi" id="drillMember"
                                          img="navi-member" />
                                        <wcf:scriptbutton model="#{table01.extensions.drillPosition.enabled}"
                                          tooltip="toolb.navi.position" radioGroup="navi" id="drillPosition"
                                          img="navi-position" />
                                        <wcf:scriptbutton model="#{table01.extensions.drillReplace.enabled}"
                                          tooltip="toolb.navi.replace" radioGroup="navi" id="drillReplace"
                                          img="navi-replace" />
                                        <wcf:scriptbutton model="#{table01.extensions.drillThrough.enabled}"
                                          tooltip="toolb.navi.drillthru" id="drillThrough01" img="navi-through" />
                                        <wcf:separator />
                                        <wcf:scriptbutton id="chartButton01" tooltip="toolb.chart" img="chart"
                                          model="#{chart01.visible}" />
                                        <wcf:scriptbutton id="chartPropertiesButton01" tooltip="toolb.chart.config"
                                          img="chart-config" model="#{chartform01.visible}" />
                                        <wcf:separator />
                                        <wcf:scriptbutton id="printPropertiesButton01" tooltip="toolb.print.config"
                                          img="print-config" model="#{printform01.visible}" />
                                        <wcf:imgbutton id="printpdf" tooltip="toolb.print" img="print"
                                          href="./Print?cube=01&type=1" />
                                        <wcf:imgbutton id="printxls" tooltip="toolb.excel" img="excel"
                                          href="./Print?cube=01&type=0" />
                                      </wcf:toolbar>

                                      <wcf:render ref="toolbar01" xslUri="/WEB-INF/jpivot/toolbar/htoolbar.xsl"
                                        xslCache="true" />

                                      <!-- Navigator Dialog (Kotak-kotak) -->
                                      <wcf:render ref="navi01" xslUri="/WEB-INF/jpivot/navi/navigator.xsl"
                                        xslCache="true" />

                                      <!-- MDX Query Editor -->
                                      <c:if test="${mdxedit01.visible}">
                                        <div
                                          style="background:#F5F9FF; border:1px solid #DCEBFE; border-radius:12px; padding:16px; margin:16px 0;">
                                          <h3
                                            style="font-size:14px; font-weight:800; color:#17324F; margin-bottom:10px;">
                                            MDX Query Editor</h3>
                                          <wcf:render ref="mdxedit01" xslUri="/WEB-INF/wcf/wcf.xsl" xslCache="true" />
                                        </div>
                                      </c:if>

                                      <wcf:render ref="sortform01" xslUri="/WEB-INF/wcf/wcf.xsl" xslCache="true" />
                                      <wcf:render ref="chartform01" xslUri="/WEB-INF/wcf/wcf.xsl" xslCache="true" />
                                      <wcf:render ref="printform01" xslUri="/WEB-INF/wcf/wcf.xsl" xslCache="true" />

                                      <!-- Tabel Pivot Mondrian -->
                                      <div style="overflow-x: auto;">
                                        <wcf:render ref="table01" xslUri="/WEB-INF/jpivot/table/mdxtable.xsl"
                                          xslCache="true" />
                                      </div>

                                      <!-- Slicer -->
                                      <div
                                        style="margin-top:12px; padding:8px 12px; background:#F5F9FF; border:1px solid #E1EEFF; border-radius:10px; font-size:12px; color:#64748B;">
                                        <strong style="color:#17324F;">Filter Slicer:</strong>
                                        <span id="aw-slicer-value" style="margin-left:4px;">
                                          <wcf:render ref="table01" xslUri="/WEB-INF/jpivot/table/mdxslicer.xsl"
                                            xslCache="true" />
                                        </span>
                                      </div>

                                      <wcf:render ref="query01.drillthroughtable" xslUri="/WEB-INF/wcf/wcf.xsl"
                                        xslCache="true" />
                                      <wcf:render ref="chart01" xslUri="/WEB-INF/jpivot/chart/chart.xsl"
                                        xslCache="true" />
                                </div>

                                <% if (!isEmbed) { %>
                                  <!-- Footer -->
                                  <div class="aw-footer-bar">
                                    <span>Kelompok 2 • Proyek Akhir Data Warehouse &amp; OLAP • UPN "Veteran" Jawa
                                      Timur</span>
                                    <span>Engine: Mondrian ROLAP • Basis Data: <code>adventureworks_dw</code></span>
                                  </div>
                                  <% } %>

                          </div>
                          </div>
                          <% } else { %>
                            <h2>
                              <c:out value="${title01}" />
                            </h2>

                            <%-- define a toolbar --%>
                              <wcf:toolbar id="toolbar01" bundle="com.tonbeller.jpivot.toolbar.resources">
                                <wcf:scriptbutton id="cubeNaviButton" tooltip="toolb.cube" img="cube"
                                  model="#{navi01.visible}" />
                                <wcf:scriptbutton id="mdxEditButton" tooltip="toolb.mdx.edit" img="mdx-edit"
                                  model="#{mdxedit01.visible}" />
                                <wcf:scriptbutton id="sortConfigButton" tooltip="toolb.table.config" img="sort-asc"
                                  model="#{sortform01.visible}" />
                                <wcf:separator />
                                <wcf:scriptbutton id="levelStyle" tooltip="toolb.level.style" img="level-style"
                                  model="#{table01.extensions.axisStyle.levelStyle}" />
                                <wcf:scriptbutton id="hideSpans" tooltip="toolb.hide.spans" img="hide-spans"
                                  model="#{table01.extensions.axisStyle.hideSpans}" />
                                <wcf:scriptbutton id="propertiesButton" tooltip="toolb.properties" img="properties"
                                  model="#{table01.rowAxisBuilder.axisConfig.propertyConfig.showProperties}" />
                                <wcf:scriptbutton id="nonEmpty" tooltip="toolb.non.empty" img="non-empty"
                                  model="#{table01.extensions.nonEmpty.buttonPressed}" />
                                <wcf:scriptbutton id="swapAxes" tooltip="toolb.swap.axes" img="swap-axes"
                                  model="#{table01.extensions.swapAxes.buttonPressed}" />
                                <wcf:separator />
                                <wcf:scriptbutton model="#{table01.extensions.drillMember.enabled}"
                                  tooltip="toolb.navi.member" radioGroup="navi" id="drillMember" img="navi-member" />
                                <wcf:scriptbutton model="#{table01.extensions.drillPosition.enabled}"
                                  tooltip="toolb.navi.position" radioGroup="navi" id="drillPosition"
                                  img="navi-position" />
                                <wcf:scriptbutton model="#{table01.extensions.drillReplace.enabled}"
                                  tooltip="toolb.navi.replace" radioGroup="navi" id="drillReplace" img="navi-replace" />
                                <wcf:scriptbutton model="#{table01.extensions.drillThrough.enabled}"
                                  tooltip="toolb.navi.drillthru" id="drillThrough01" img="navi-through" />
                                <wcf:separator />
                                <wcf:scriptbutton id="chartButton01" tooltip="toolb.chart" img="chart"
                                  model="#{chart01.visible}" />
                                <wcf:scriptbutton id="chartPropertiesButton01" tooltip="toolb.chart.config"
                                  img="chart-config" model="#{chartform01.visible}" />
                                <wcf:separator />
                                <wcf:scriptbutton id="printPropertiesButton01" tooltip="toolb.print.config"
                                  img="print-config" model="#{printform01.visible}" />
                                <wcf:imgbutton id="printpdf" tooltip="toolb.print" img="print"
                                  href="./Print?cube=01&type=1" />
                                <wcf:imgbutton id="printxls" tooltip="toolb.excel" img="excel"
                                  href="./Print?cube=01&type=0" />
                              </wcf:toolbar>

                              <wcf:render ref="toolbar01" xslUri="/WEB-INF/jpivot/toolbar/htoolbar.xsl"
                                xslCache="true" />
                              <p>

                                <c:if test="${query01.result.overflowOccured}">
                                  <p>
                                    <strong style="color:red">Resultset overflow occured</strong>
                                  <p>
                                </c:if>

                                <wcf:render ref="navi01" xslUri="/WEB-INF/jpivot/navi/navigator.xsl" xslCache="true" />

                                <c:if test="${mdxedit01.visible}">
                                  <h3>MDX Query Editor</h3>
                                  <wcf:render ref="mdxedit01" xslUri="/WEB-INF/wcf/wcf.xsl" xslCache="true" />
                                </c:if>

                                <wcf:render ref="sortform01" xslUri="/WEB-INF/wcf/wcf.xsl" xslCache="true" />
                                <wcf:render ref="chartform01" xslUri="/WEB-INF/wcf/wcf.xsl" xslCache="true" />
                                <wcf:render ref="printform01" xslUri="/WEB-INF/wcf/wcf.xsl" xslCache="true" />

                              <p>
                                <wcf:render ref="table01" xslUri="/WEB-INF/jpivot/table/mdxtable.xsl" xslCache="true" />
                              <p>
                                Slicer:
                                <wcf:render ref="table01" xslUri="/WEB-INF/jpivot/table/mdxslicer.xsl"
                                  xslCache="true" />

                              <p>
                                <wcf:render ref="query01.drillthroughtable" xslUri="/WEB-INF/wcf/wcf.xsl"
                                  xslCache="true" />
                              <p>
                                <wcf:render ref="chart01" xslUri="/WEB-INF/jpivot/chart/chart.xsl" xslCache="true" />

                              <p>
                                <a href="index.jsp">back to index</a>
                                <% } %>

            </form>

          </body>

          </html>
