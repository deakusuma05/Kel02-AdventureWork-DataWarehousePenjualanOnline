<%@ page session="true" contentType="text/html; charset=UTF-8" pageEncoding="UTF-8" %>
<%@ taglib uri="http://www.tonbeller.com/jpivot" prefix="jp" %>
<%@ taglib uri="http://www.tonbeller.com/wcf" prefix="wcf" %>
<%@ taglib prefix="c" uri="http://java.sun.com/jsp/jstl/core" %>
<%--
  Halaman OLAP utama Kelompok 02: pivot AdventureWorks langsung berisi data
  setelah autentikasi FORM (/olap/view.jsp?query=mondrian).
  - query hanya boleh dari allowlist statis di server (nama resource JSP di
    WEB-INF/queries/), tidak pernah dipakai sebagai path mentah.
  - Seluruh 17 kontrol toolbar memakai komponen JPivot/WCF asli.
  - Ekspor PDF dijaga kel02PrintEnabled (PrintServlet bila terpasang, atau
    print.jsp aman tanpa dependensi PDF lama yang rentan).
  - Tampilan memakai desain system serupa Dashboard (header, navigasi,
    typografi, latar belakang, dan footer yang sama) sehingga OLAP terasa
    sebagai bagian dari satu website, bukan aplikasi terpisah.
--%>
<%
  String q = request.getParameter("query");
  if (q == null || q.isEmpty()) q = "mondrian";
  if (!q.matches("(?:mondrian|kel02-0[0-7]_query)")) {
    response.setStatus(400);
    response.setContentType("text/plain; charset=UTF-8");
    out.print("Query tidak diizinkan. Gunakan query=mondrian atau Q0-Q7.");
    return;
  }
  request.setAttribute("kel02AllowedQuery", q);
  request.setAttribute("kel02PrintEnabled",
      request.getServletContext().getServletRegistration("Print") != null);
%>
<!doctype html>
<html lang="id">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Analisis Data dengan OLAP — AdventureWorks Online Sales</title>
  <link rel="icon" href="data:,">
  <meta name="description" content="Tabel pivot AdventureWorks untuk analisis penjualan berdasarkan waktu, produk, pelanggan, wilayah, promosi, mata uang, dan metode pengiriman melalui Mondrian/JPivot native.">
  <!-- Desain system bersama dengan Dashboard, Analysis, dan Eksplorasi. -->
  <link rel="stylesheet" type="text/css" href="css/k02-enterprise.css">
  <link rel="stylesheet" type="text/css" href="css/k02-transitions.css">
  <!-- CSS bawaan JPivot dimuat lebih dulu; tema Kelompok 02 dimuat sesudahnya. -->
  <link rel="stylesheet" type="text/css" href="jpivot/table/mdxtable.css">
  <link rel="stylesheet" type="text/css" href="jpivot/navi/mdxnavi.css">
  <link rel="stylesheet" type="text/css" href="wcf/form/xform.css">
  <link rel="stylesheet" type="text/css" href="wcf/table/xtable.css">
  <link rel="stylesheet" type="text/css" href="wcf/tree/xtree.css">
  <link rel="stylesheet" type="text/css" href="kel02-theme.css">
</head>
<body class="kel02-olap">

  <!-- Shared header: sama dengan Dashboard (latar putih/pastel, brand AdventureWorks, 4 langkah). -->
  <header class="topbar">
    <div class="topbar-brand-group">
      <span class="brand-pixel-badge" aria-hidden="true">
        <svg viewBox="0 0 20 20" width="18" height="18" shape-rendering="crispEdges">
          <rect x="3" y="10" width="3" height="7" fill="#1D5CE0"/>
          <rect x="8" y="6" width="3" height="11" fill="#3B82F6"/>
          <rect x="13" y="3" width="4" height="14" fill="#102543"/>
          <rect x="2" y="17" width="16" height="1" fill="#102543"/>
        </svg>
      </span>
      <a class="editorial-brand" href="/">AdventureWorks<span class="dot">.</span></a>
      <span class="brand-divider" aria-hidden="true"></span>
      <span class="brand-meta">Online Sales DW · Kelompok 02</span>
    </div>

    <nav aria-label="Navigasi utama" class="top-primary-nav">
      <a class="top-nav-link" href="/"><span class="nav-step-num">1</span>Dashboard</a>
      <a class="top-nav-link" href="/analysis"><span class="nav-step-num">2</span>Analysis</a>
      <a class="top-nav-link" href="/eksplorasi"><span class="nav-step-num">3</span>Eksplorasi</a>
      <a class="top-nav-link active" href="/olap/view.jsp?query=mondrian" aria-current="page"><span class="nav-step-num">4</span>OLAP View</a>
    </nav>

    <div class="topbar-right">
      <span class="status-chip" id="olap-status-chip"><i></i><span id="olap-status-text">TERHUBUNG KE DATABASE</span></span>
      <span class="schema-pill" id="olap-period">Star Schema · 2011–2014</span>
    </div>
  </header>

  <main class="kel02-olap-body" id="main-content" tabindex="-1">
    <form action="view.jsp" method="post" class="kel02-pivot-form">
      <wcf:include id="include01" httpParam="query" prefix="/WEB-INF/queries/" suffix=".jsp"/>
      <%-- Fallback aman bila /olap/view.jsp diakses tanpa ?query=... atau sesi baru saat POST:
           pastikan query01 selalu terinisialisasi dari allowlist agar jp:table tidak pernah
           lempar JspException: query "#{query01}" not found. --%>
      <c:if test="${query01 == null}">
        <jsp:include page="/WEB-INF/queries/${kel02AllowedQuery}.jsp"/>
      </c:if>
      <c:if test="${query01 == null}"><p class="kel02-error">Query tidak tersedia.</p></c:if>

      <jp:table id="table01" query="#{query01}"/>
      <jp:navigator id="navi01" query="#{query01}" visible="false"/>
      <wcf:form id="sortform01" xmlUri="/WEB-INF/jpivot/table/sortform.xml" model="#{table01}" visible="false"/>
      <wcf:form id="axisform01" xmlUri="/WEB-INF/jpivot/table/axisform.xml" model="#{table01}" visible="false"/>
      <jp:chart id="chart01" query="#{query01}" visible="false"/>
      <wcf:form id="chartform01" xmlUri="/WEB-INF/jpivot/chart/chartpropertiesform.xml" model="#{chart01}" visible="false"/>
      <wcf:form id="mdxedit01" xmlUri="/WEB-INF/jpivot/table/mdxedit.xml" model="#{query01}" visible="false"/>
      <wcf:table id="query01.drillthroughtable" visible="false" selmode="none" editable="true"/>
      <jp:print id="print01"/>
      <wcf:form id="printform01" xmlUri="/WEB-INF/jpivot/print/printpropertiesform.xml" model="#{print01}" visible="false"/>

      <!-- Page head: judul, deskripsi singkat, dan lencana selaras dengan Dashboard. -->
      <div class="kel02-page-head">
        <div class="kel02-page-head-row">
          <div>
            <h1 class="kel02-h1"><c:out value="${title01}"/><span class="kel02-dot" aria-hidden="true">.</span></h1>
            <p class="kel02-desc">Telusuri penjualan berdasarkan waktu, produk, pelanggan, wilayah, promosi, mata uang, dan metode pengiriman. Gunakan tabel pivot untuk melihat data dari berbagai sudut pandang.</p>
            <p class="kel02-lede">Klik <strong>+</strong> / <strong>&minus;</strong> pada judul baris atau kolom untuk membuka rincian lebih dalam. Arahkan kursor ke ikon toolbar untuk membaca fungsinya masing-masing.</p>
            <div class="kel02-hero-chips" aria-label="Ringkasan status OLAP">
              <span class="kel02-chip kel02-chip-blue"><i></i>OnlineSalesCube · 2011–2014</span>
              <span class="kel02-chip kel02-chip-mint">17 Kontrol JPivot Native</span>
              <span class="kel02-chip kel02-chip-butter">Akses Terbuka · Read-Only</span>
            </div>
          </div>
        </div>
      </div>

      <!-- Panduan penggunaan (bisa dibuka/ditutup) dengan penjelasan 17 kontrol dalam bahasa Indonesia. -->
      <details class="kel02-guide-details" open>
        <summary>Panduan Penggunaan: Apa fungsi 17 kontrol toolbar OLAP di bawah?</summary>
        <div class="kel02-guide-grid">
          <div><strong>1&ndash;3 · Atur Data &amp; Urutan:</strong> <em>Cube Navigator</em> (pilih dimensi dan ukuran yang ditampilkan), <em>MDX Editor</em> (lihat atau ubah kueri analisis), <em>Sort Configuration</em> (urutkan nilai terbesar/terkecil).</div>
          <div><strong>4&ndash;8 · Tata Letak Tabel:</strong> <em>Level Style</em> (gaya menjorok), <em>Hide Spans</em> (ulang atau gabung judul), <em>Show Properties</em> (info tambahan), <em>Non Empty</em> (sembunyikan baris dan kolom tanpa data), <em>Swap Axes</em> (tukar posisi baris dan kolom).</div>
          <div><strong>9&ndash;12 · Bedah Rincian (Drill):</strong> <em>Drill Member</em> (tampilkan rincian anggota yang dipilih), <em>Drill Position</em> (turun ke posisi anggota), <em>Drill Replace</em> (ganti anggota level), <em>Drill Through</em> (lihat transaksi anonim yang membentuk nilai sel).</div>
          <div><strong>13&ndash;17 · Grafik &amp; Unduh:</strong> <em>Show Chart</em> (tampilkan grafik dari tabel pivot), <em>Chart Configuration</em> (atur grafik), <em>Print Configuration</em> (cetak laporan aman), <em>Export PDF</em> (simpan PDF), <em>Export Excel</em> (unduh hasil analisis ke file <code>.xls</code>).</div>
        </div>
      </details>

      <!-- Pemilihan analisis: umum dan PB-01 s.d. PB-07. -->
      <nav class="kel02-query-strip" aria-label="Pilih analisis MDX resmi">
        <a href="view.jsp?query=mondrian" class="<%= "mondrian".equals(q) ? "active" : "" %>">Analisis Umum</a>
        <a href="view.jsp?query=kel02-00_query" class="<%= "kel02-00_query".equals(q) ? "active" : "" %>">Q0 Baseline</a>
        <a href="view.jsp?query=kel02-01_query" class="<%= "kel02-01_query".equals(q) ? "active" : "" %>">PB-01 Waktu</a>
        <a href="view.jsp?query=kel02-02_query" class="<%= "kel02-02_query".equals(q) ? "active" : "" %>">PB-02 Produk</a>
        <a href="view.jsp?query=kel02-03_query" class="<%= "kel02-03_query".equals(q) ? "active" : "" %>">PB-03 Pelanggan</a>
        <a href="view.jsp?query=kel02-04_query" class="<%= "kel02-04_query".equals(q) ? "active" : "" %>">PB-04 Wilayah</a>
        <a href="view.jsp?query=kel02-05_query" class="<%= "kel02-05_query".equals(q) ? "active" : "" %>">PB-05 Promosi</a>
        <a href="view.jsp?query=kel02-06_query" class="<%= "kel02-06_query".equals(q) ? "active" : "" %>">PB-06 Mata Uang</a>
        <a href="view.jsp?query=kel02-07_query" class="<%= "kel02-07_query".equals(q) ? "active" : "" %>">PB-07 Pengiriman</a>
      </nav>

      <!-- Floating White Rounded 17-Control Native JPivot Toolbar Card. -->
      <div class="kel02-toolbar-dock">
      <wcf:toolbar id="toolbar01" bundle="com.tonbeller.jpivot.toolbar.resources">
        <wcf:scriptbutton id="cubeNaviButton" tooltip="toolb.cube" img="cube" model="#{navi01.visible}"/>
        <wcf:scriptbutton id="mdxEditButton" tooltip="toolb.mdx.edit" img="mdx-edit" model="#{mdxedit01.visible}"/>
        <wcf:scriptbutton id="sortConfigButton" tooltip="toolb.table.config" img="sort-asc" model="#{sortform01.visible}"/>
        <wcf:separator/>
        <wcf:scriptbutton id="levelStyle" tooltip="toolb.level.style" img="level-style" model="#{table01.extensions.axisStyle.levelStyle}"/>
        <wcf:scriptbutton id="hideSpans" tooltip="toolb.hide.spans" img="hide-spans" model="#{table01.extensions.axisStyle.hideSpans}"/>
        <wcf:scriptbutton id="propertiesButton" tooltip="toolb.properties" img="properties" model="#{table01.rowAxisBuilder.axisConfig.propertyConfig.showProperties}"/>
        <wcf:scriptbutton id="nonEmpty" tooltip="toolb.non.empty" img="non-empty" model="#{table01.extensions.nonEmpty.buttonPressed}"/>
        <wcf:scriptbutton id="swapAxes" tooltip="toolb.swap.axes" img="swap-axes" model="#{table01.extensions.swapAxes.buttonPressed}"/>
        <wcf:separator/>
        <wcf:scriptbutton model="#{table01.extensions.drillMember.enabled}" tooltip="toolb.navi.member" radioGroup="navi" id="drillMember" img="navi-member"/>
        <wcf:scriptbutton model="#{table01.extensions.drillPosition.enabled}" tooltip="toolb.navi.position" radioGroup="navi" id="drillPosition" img="navi-position"/>
        <wcf:scriptbutton model="#{table01.extensions.drillReplace.enabled}" tooltip="toolb.navi.replace" radioGroup="navi" id="drillReplace" img="navi-replace"/>
        <wcf:scriptbutton model="#{table01.extensions.drillThrough.enabled}" tooltip="toolb.navi.drillthru" id="drillThrough01" img="navi-through"/>
        <wcf:separator/>
        <wcf:scriptbutton id="chartButton01" tooltip="toolb.chart" img="chart" model="#{chart01.visible}"/>
        <wcf:scriptbutton id="chartPropertiesButton01" tooltip="toolb.chart.config" img="chart-config" model="#{chartform01.visible}"/>
        <wcf:separator/>
        <wcf:scriptbutton id="printPropertiesButton01" tooltip="toolb.print.config" img="print-config" model="#{printform01.visible}"/>
        <c:choose>
          <c:when test="${kel02PrintEnabled}">
            <wcf:imgbutton id="printpdf" tooltip="toolb.print" img="print" href="Print?cube=01&amp;type=1&amp;source=table01"/>
          </c:when>
          <c:otherwise>
            <wcf:imgbutton id="printpdf" tooltip="toolb.print" img="print" href="print.jsp?query=${kel02AllowedQuery}"/>
          </c:otherwise>
        </c:choose>
        <wcf:imgbutton id="printxls" tooltip="toolb.excel" img="excel" href="export.jsp?query=${kel02AllowedQuery}"/>
      </wcf:toolbar>
      <wcf:render ref="toolbar01" xslUri="/WEB-INF/jpivot/toolbar/htoolbar.xsl" xslCache="true"/>
      </div>

      <!-- Filter aktif (slicer) di atas tabel pivot. -->
      <div class="kel02-slicer" id="slicer">
        <span class="kel02-filter-pill">Filter aktif:</span>
        <span class="kel02-slicer-body"><wcf:render ref="table01" xslUri="/WEB-INF/jpivot/table/mdxslicer.xsl" xslCache="true"/></span>
      </div>

      <div class="kel02-toolbar-forms">
        <wcf:render ref="sortform01" xslUri="/WEB-INF/wcf/wcf.xsl" xslCache="true"/>
        <wcf:render ref="axisform01" xslUri="/WEB-INF/wcf/wcf.xsl" xslCache="true"/>
        <wcf:render ref="chartform01" xslUri="/WEB-INF/wcf/wcf.xsl" xslCache="true"/>
        <c:if test="${mdxedit01.visible}">
          <div class="kel02-mdx-editor">
            <wcf:render ref="mdxedit01" xslUri="/WEB-INF/wcf/wcf.xsl" xslCache="true"/>
          </div>
        </c:if>
        <c:if test="${printform01.visible}">
          <wcf:render ref="printform01" xslUri="/WEB-INF/wcf/wcf.xsl" xslCache="true"/>
        </c:if>
      </div>

      <div class="kel02-navigator" id="navigator"><wcf:render ref="navi01" xslUri="/WEB-INF/jpivot/navi/navigator.xsl" xslCache="true"/></div>

      <div class="kel02-table-scroller">
        <wcf:render ref="table01" xslUri="/WEB-INF/jpivot/table/mdxtable.xsl" xslCache="true"/>
      </div>

      <!-- Drill-through: detail fakta untuk sel yang dipilih (anonim, tanpa PII). -->
      <div class="kel02-drillthrough">
        <wcf:render ref="query01.drillthroughtable" xslUri="/WEB-INF/wcf/wcf.xsl" xslCache="true"/>
      </div>

      <div class="kel02-chart"><wcf:render ref="chart01" xslUri="/WEB-INF/jpivot/chart/chart.xsl" xslCache="true"/></div>

      <c:if test="${query01.result.overflowOccured}">
        <p class="kel02-error">Hasil melebihi batas baris: perbesar level atau kurangi NON EMPTY.</p>
      </c:if>
    </form>

    <p class="kel02-actions">
      <a href="view.jsp?query=mondrian">Reset ke tampilan awal</a>
      <a href="print.jsp?query=${kel02AllowedQuery}">Cetak / Simpan PDF Aman</a>
      <a href="export.jsp?query=${kel02AllowedQuery}">Unduh Excel (.xls)</a>
      <a href="index.jsp">Daftar cube dan query Q0&ndash;Q7</a>
      <a href="/olap/">Halaman OLAP</a>
      <c:if test="${not empty pageContext.request.remoteUser}"><a href="logout.jsp">Keluar</a></c:if>
    </p>

    <!-- Panel Uji MDX, SQL Pembanding, Rekonsiliasi & Checklist Uji Operasi OLAP -->
    <section id="kel02-mdx-panel" class="kel02-inspector-root" data-active-query="${kel02AllowedQuery}" aria-label="Uji MDX, SQL Pembanding, dan Rekonsiliasi"></section>
  </main>

  <footer class="footer">
    <span><strong>AdventureWorks Online Sales</strong> · OLAP Kelompok 02</span>
    <span id="olap-footer-source">Mondrian/JPivot native · read-only</span>
    <span>SQL & MDX aktual · 2011–2014</span>
  </footer>

  <script defer src="olap-inspector.js"></script>
</body>
</html>
