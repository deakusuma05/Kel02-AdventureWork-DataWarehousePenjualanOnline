<%@ page session="true" contentType="text/html; charset=UTF-8" pageEncoding="UTF-8" %>
<%@ taglib uri="http://www.tonbeller.com/jpivot" prefix="jp" %>
<%@ taglib uri="http://www.tonbeller.com/wcf" prefix="wcf" %>
<%@ taglib prefix="c" uri="http://java.sun.com/jsp/jstl/core" %>
<%--
  Halaman OLAP utama Kelompok 02: pivot AdventureWorks langsung berisi data
  setelah autentikasi FORM (/olap/view.jsp?query=mondrian).
  - query hanya boleh dari allowlist statis di server (nama resource JSP di
    WEB-INF/queries/), tidak pernah dipakai sebagai path mentah.
  - Toolbar memakai komponen JPivot nyata. MDX editor dan drill-through mentah
    tidak disediakan: pengunjung tidak boleh mengirim MDX sendiri atau melihat
    baris data pelanggan.
  - Ekspor resmi: XLS lewat export.jsp (stylesheet XLS JPivot), tanpa FOP/PDF.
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
  // Tombol PDF/print hanya dirender bila PrintServlet benar-benar terpasang.
  // Paket rilis tidak memasangnya (FOP lama, CVE-2017-5661); runtime uji lokal bisa.
  request.setAttribute("kel02PrintEnabled",
      request.getServletContext().getServletRegistration("Print") != null);
%>
<!doctype html>
<html lang="id">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>OLAP View - AdventureWorks Online Sales - Kelompok 2</title>
  <link rel="icon" href="data:,">
  <%-- CSS bawaan JPivot dimuat lebih dulu; tema Kelompok 02 dimuat sesudahnya. --%>
  <link rel="stylesheet" type="text/css" href="jpivot/table/mdxtable.css">
  <link rel="stylesheet" type="text/css" href="jpivot/navi/mdxnavi.css">
  <link rel="stylesheet" type="text/css" href="wcf/form/xform.css">
  <link rel="stylesheet" type="text/css" href="wcf/table/xtable.css">
  <link rel="stylesheet" type="text/css" href="wcf/tree/xtree.css">
  <link rel="stylesheet" type="text/css" href="kel02-theme.css">
</head>
<body class="kel02-olap">
<header class="kel02-header">
  <div class="kel02-brand"><span class="kel02-cube" aria-hidden="true">&#9638;</span>
    <div><h1>AdventureWorks Online Sales</h1><p>Kelompok 2 &middot; OLAP Mondrian + JPivot</p></div>
  </div>
  <nav class="kel02-nav" aria-label="Navigasi utama">
    <a href="/">Dashboard</a>
    <a href="/analysis">Analysis</a>
    <a href="/eksplorasi">Eksplorasi</a>
    <a href="/olap/" class="active" aria-current="page">OLAP View</a>
    <a href="/olap/index.jsp">Daftar cube</a>
    <a href="/olap/index.jsp#semua-analisis">Semua analisis (PB-01–PB-07)</a>
  </nav>
</header>

<main class="kel02-main">
  <p class="kel02-lede">Pivot penjualan online AdventureWorks. Klik <strong>+</strong>/<strong>&minus;</strong>
  pada baris atau kolom untuk drill, gunakan toolbar untuk mengganti dimensi, gaya, grafik atau mengekspor.</p>

<form action="view.jsp" method="post" class="kel02-pivot">
  <wcf:include id="include01" httpParam="query" prefix="/WEB-INF/queries/" suffix=".jsp"/>
  <c:if test="${query01 == null}"><p class="kel02-error">Query tidak tersedia.</p></c:if>

  <jp:table id="table01" query="#{query01}"/>
  <jp:navigator id="navi01" query="#{query01}" visible="false"/>
  <wcf:form id="sortform01" xmlUri="/WEB-INF/jpivot/table/sortform.xml" model="#{table01}" visible="false"/>
  <wcf:form id="axisform01" xmlUri="/WEB-INF/jpivot/table/axisform.xml" model="#{table01}" visible="false"/>
  <jp:chart id="chart01" query="#{query01}" visible="false"/>
  <wcf:form id="chartform01" xmlUri="/WEB-INF/jpivot/chart/chartpropertiesform.xml" model="#{chart01}" visible="false"/>
  <%-- MDX editor (hanya untuk pengguna terautentikasi role kel02-olap),
       drill-through (tabel detail fakta, bukan data pelanggan mentah) dan
       konfigurasi print. --%>
  <wcf:form id="mdxedit01" xmlUri="/WEB-INF/jpivot/table/mdxedit.xml" model="#{query01}" visible="false"/>
  <wcf:table id="query01.drillthroughtable" visible="false" selmode="none" editable="true"/>
  <jp:print id="print01"/>
  <wcf:form id="printform01" xmlUri="/WEB-INF/jpivot/print/printpropertiesform.xml" model="#{print01}" visible="false"/>

  <div class="kel02-pivot-title"><h2><c:out value="${title01}"/></h2>
    <span class="kel02-filter-note">Filter aktif tampil pada tabel; slicer dapat dihapus dari baris filter.</span></div>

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
    <c:if test="${kel02PrintEnabled}">
      <wcf:scriptbutton id="printPropertiesButton01" tooltip="toolb.print.config" img="print-config" model="#{printform01.visible}"/>
      <wcf:imgbutton id="printpdf" tooltip="toolb.print" img="print" href="Print?cube=01&amp;type=1&amp;source=table01"/>
    </c:if>
    <wcf:imgbutton id="printxls" tooltip="toolb.excel" img="excel" href="export.jsp?query=${kel02AllowedQuery}"/>
  </wcf:toolbar>
  <wcf:render ref="toolbar01" xslUri="/WEB-INF/jpivot/toolbar/htoolbar.xsl" xslCache="true"/>

  <div class="kel02-toolbar-forms">
    <wcf:render ref="sortform01" xslUri="/WEB-INF/wcf/wcf.xsl" xslCache="true"/>
    <wcf:render ref="axisform01" xslUri="/WEB-INF/wcf/wcf.xsl" xslCache="true"/>
    <wcf:render ref="chartform01" xslUri="/WEB-INF/wcf/wcf.xsl" xslCache="true"/>
    <c:if test="${mdxedit01.visible}">
      <div class="kel02-mdx-editor">
        <wcf:render ref="mdxedit01" xslUri="/WEB-INF/wcf/wcf.xsl" xslCache="true"/>
      </div>
    </c:if>
    <c:if test="${kel02PrintEnabled and printform01.visible}">
      <wcf:render ref="printform01" xslUri="/WEB-INF/wcf/wcf.xsl" xslCache="true"/>
    </c:if>
  </div>

  <div class="kel02-navigator" id="navigator"><wcf:render ref="navi01" xslUri="/WEB-INF/jpivot/navi/navigator.xsl" xslCache="true"/></div>

  <div class="kel02-table-scroller">
    <wcf:render ref="table01" xslUri="/WEB-INF/jpivot/table/mdxtable.xsl" xslCache="true"/>
  </div>

  <%-- Slicer: filter yang sedang aktif, terlihat dan bisa dihapus. --%>
  <div class="kel02-slicer" id="slicer">
    <wcf:render ref="table01" xslUri="/WEB-INF/jpivot/table/mdxslicer.xsl" xslCache="true"/>
  </div>

  <%-- Drill-through: detail fakta untuk sel yang dipilih (dibatasi role login). --%>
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
    <a href="index.jsp">Daftar cube dan query Q0-Q7</a>
    <a href="logout.jsp">Keluar</a>
  </p>
</main>
</body>
</html>
