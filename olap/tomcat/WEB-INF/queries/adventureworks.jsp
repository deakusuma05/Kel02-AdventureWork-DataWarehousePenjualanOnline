<%@ page session="true" contentType="text/html; charset=UTF-8" %>
<%@ taglib uri="http://www.tonbeller.com/jpivot" prefix="jp" %>
<%@ taglib prefix="c" uri="http://java.sun.com/jstl/core" %>

<%-- Query Mondrian Live ke adventureworks_dw mengacu ke schema.xml --%>
<jp:mondrianQuery id="query01" jdbcDriver="com.mysql.cj.jdbc.Driver"
   jdbcUrl="jdbc:mysql://localhost:3306/adventureworks_dw?useSSL=false&serverTimezone=UTC"
   catalogUri="file:///C:/Mata Kuliah/DWO/Final Project/AdventureWork-DataWarehousePenjualanOnline-main/olap/schema.xml"
   jdbcUser="root" jdbcPassword="" connectionPooling="false">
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
