<%@ page session="true" contentType="text/html; charset=UTF-8" %>
<%@ taglib uri="http://www.tonbeller.com/jpivot" prefix="jp" %>
<%@ taglib prefix="c" uri="http://java.sun.com/jstl/core" %>

<%-- Query Mondrian Live ke adventureworks_dw mengacu ke schema.xml (akun read-only, tanpa root) --%>
<%
  String kel02DbUser = System.getProperty("kel02.db.user",
      System.getenv("KEL02_DB_USER") != null ? System.getenv("KEL02_DB_USER") : "dashboard_ro");
  String kel02DbPass = System.getProperty("kel02.db.password",
      System.getenv("KEL02_DB_PASSWORD") != null ? System.getenv("KEL02_DB_PASSWORD") : "");
%>
<jp:mondrianQuery id="query01" jdbcDriver="com.mysql.jdbc.Driver"
   jdbcUrl="jdbc:mysql://127.0.0.1:3306/adventureworks_dw?useSSL=false&serverTimezone=UTC"
   catalogUri="/WEB-INF/queries/schema.xml"
   jdbcUser="<%= kel02DbUser %>" jdbcPassword="<%= kel02DbPass %>" connectionPooling="false">
select
  {
    [Measures].[Sales Amount],
    [Measures].[Order Quantity],
    [Measures].[Distinct Orders],
    [Measures].[Active Customers],
    [Measures].[Total Rows],
    [Measures].[Average Order Value],
    [Measures].[Average Unit Price]
  } ON COLUMNS,
  NON EMPTY Crossjoin(
    {[Waktu].[Semua Waktu], [Waktu].[Semua Waktu].Children},
    {[Produk].[Semua Produk], [Produk].[Semua Produk].Children}
  ) ON ROWS
from [OnlineSalesCube]
</jp:mondrianQuery>

<c:set var="title01" scope="session">AdventureWorks Online Sales - Kelompok 2</c:set>
