<%@ page session="true" trimDirectiveWhitespaces="true" contentType="application/vnd.ms-excel; charset=UTF-8" pageEncoding="UTF-8" import="java.io.StringWriter,java.util.HashMap,javax.xml.transform.Transformer,javax.xml.transform.dom.DOMSource,javax.xml.transform.stream.StreamResult,com.tonbeller.wcf.controller.RequestContext,com.tonbeller.wcf.controller.RequestContextFactoryFinder,com.tonbeller.wcf.component.RendererParameters,com.tonbeller.wcf.utils.XmlUtils,com.tonbeller.jpivot.table.TableComponent,org.w3c.dom.Document" %><%
  // Kelompok 02 spreadsheet export (JPivot XLS stylesheet only).
  // The legacy PDF "/Print" servlet (Apache FOP 0.94, CVE-2017-5661) was
  // removed from web.xml. This page renders the already-authenticated session
  // pivot table for one of the eight allowlisted queries to an Excel-readable
  // HTML workbook. It accepts no MDX, no path and no free-form parameters.
  String q = request.getParameter("query");
  boolean allowed = q != null && q.matches("(?:mondrian|kel02-0[0-7]_query)");
  if (!allowed || !q.equals(session.getAttribute("kel02Query"))) {
    response.reset();
    response.setStatus(400);
    response.setContentType("text/plain; charset=UTF-8");
    out.print("Ekspor tidak diizinkan. Buka query resmi Kelompok 02 terlebih dahulu.");
    return;
  }
  RequestContext ctx = RequestContextFactoryFinder.createContext(request, response, true);
  try {
    Object model = ctx.getModelReference("table01");
    if (!(model instanceof TableComponent)) {
      response.reset();
      response.setStatus(409);
      response.setContentType("text/plain; charset=UTF-8");
      out.print("Tabel belum tersedia pada sesi ini. Muat ulang halaman query lalu ekspor kembali.");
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
    String body = sw.toString();
    byte[] bytes = body.getBytes("UTF-8");
    response.setHeader("Content-Disposition", "attachment; filename=kelompok02-" + q + ".xls");
    response.setContentLength(bytes.length);
    out.clear();
    response.getOutputStream().write(bytes);
    response.getOutputStream().flush();
  } catch (Exception e) {
    RendererParameters.removeParameter(request, "mode", "excel", "request");
    if (!response.isCommitted()) {
      response.reset();
      response.setStatus(500);
      response.setContentType("text/plain; charset=UTF-8");
      out.print("Ekspor gagal diproses.");
    }
  } finally {
    ctx.invalidate();
  }
%>
