<%@ page session="true" contentType="text/html; charset=UTF-8" pageEncoding="UTF-8" import="java.io.StringWriter,javax.xml.transform.Transformer,javax.xml.transform.dom.DOMSource,javax.xml.transform.stream.StreamResult,com.tonbeller.wcf.controller.RequestContext,com.tonbeller.wcf.controller.RequestContextFactoryFinder,com.tonbeller.wcf.component.RendererParameters,com.tonbeller.wcf.utils.XmlUtils,com.tonbeller.jpivot.table.TableComponent,org.w3c.dom.Document" %><%
  // Kelompok 02 safe Print / Save-as-PDF view from authenticated JPivot table01 session.
  // Zero legacy PDF library vulnerabilities: renders live OLAP pivot table to print-ready HTML.
  String q = request.getParameter("query");
  boolean allowed = q != null && q.matches("(?:mondrian|kel02-0[0-7]_query)");
  if (!allowed || !q.equals(session.getAttribute("kel02Query"))) {
    response.setStatus(400);
    response.setContentType("text/plain; charset=UTF-8");
    out.print("Cetak tidak diizinkan. Buka query resmi Kelompok 02 terlebih dahulu.");
    return;
  }
  String title = String.valueOf(session.getAttribute("title01") != null ? session.getAttribute("title01") : "AdventureWorks Online Sales - Kelompok 2");
  String tableHtml = "";
  RequestContext ctx = RequestContextFactoryFinder.createContext(request, response, true);
  try {
    Object model = ctx.getModelReference("table01");
    if (!(model instanceof TableComponent)) {
      response.setStatus(409);
      response.setContentType("text/plain; charset=UTF-8");
      out.print("Tabel belum tersedia pada sesi ini. Muat ulang halaman pivot lalu coba cetak kembali.");
      return;
    }
    TableComponent table = (TableComponent) model;
    RendererParameters.setParameter(request, "mode", "excel", "request");
    table.setDirty(true);
    Document doc = table.render(ctx);
    table.setDirty(true);
    Transformer tr = XmlUtils.getTransformer(session, "/WEB-INF/jpivot/table/xls_mdxtable.xsl", false);
    tr.setParameter("renderId", "table01");
    tr.setParameter("context", request.getContextPath());
    tr.setParameter("chartimage", "");
    StringWriter sw = new StringWriter();
    tr.transform(new DOMSource(doc), new StreamResult(sw));
    RendererParameters.removeParameter(request, "mode", "excel", "request");
    tableHtml = sw.toString();
  } catch (Exception e) {
    RendererParameters.removeParameter(request, "mode", "excel", "request");
    response.setStatus(500);
    response.setContentType("text/plain; charset=UTF-8");
    out.print("Gagal menyiapkan halaman cetak.");
    return;
  } finally {
    ctx.invalidate();
  }
%><!doctype html>
<html lang="id">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Cetak / Simpan PDF — <%= title.replace("<", "&lt;").replace(">", "&gt;") %></title>
  <link rel="icon" href="data:,">
  <style>
    body { font-family: "Segoe UI", Inter, system-ui, sans-serif; color: #17253B; margin: 24px; background: #fff; }
    .print-bar { display: flex; justify-content: space-between; align-items: center; gap: 12px; padding-bottom: 14px; margin-bottom: 18px; border-bottom: 2px solid #102543; }
    .print-bar h1 { margin: 0; font-size: 18px; color: #102543; }
    .print-bar p { margin: 3px 0 0; font-size: 12px; color: #64748B; }
    .print-actions { display: flex; gap: 8px; }
    .btn { padding: 8px 14px; border-radius: 8px; font-size: 12.5px; font-weight: 700; text-decoration: none; border: 1px solid #DCE5F1; cursor: pointer; }
    .btn-primary { background: #2563EB; color: #fff; border-color: #2563EB; }
    .btn-back { background: #F5F7FB; color: #102543; }
    table { border-collapse: collapse; width: 100%; font-size: 12px; margin-top: 8px; }
    th, td { border: 1px solid #CBD5E1; padding: 6px 8px; }
    th { background: #EFF6FF; color: #102543; font-weight: 700; }
    @media print { .print-actions { display: none; } body { margin: 8mm; } }
  </style>
</head>
<body>
  <div class="print-bar">
    <div>
      <h1><%= title.replace("<", "&lt;").replace(">", "&gt;") %></h1>
      <p>AdventureWorks Online Sales Data Warehouse · Kelompok 02 · Query: <%= q %> · Gunakan Print &rarr; Save as PDF di browser</p>
    </div>
    <div class="print-actions">
      <a class="btn btn-back" href="view.jsp?query=<%= q %>">Kembali ke Pivot</a>
      <button class="btn btn-primary" type="button" onclick="window.print()">Cetak / Simpan PDF</button>
    </div>
  </div>
  <div class="print-table"><%= tableHtml %></div>
</body>
</html>
