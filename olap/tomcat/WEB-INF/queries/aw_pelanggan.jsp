<%@ page session="true" contentType="text/html; charset=UTF-8" %>
<%@ taglib uri="http://www.tonbeller.com/jpivot" prefix="jp" %>
<%@ taglib prefix="c" uri="http://java.sun.com/jstl/core" %>

<jp:mondrianQuery id="query01" jdbcDriver="com.mysql.jdbc.Driver"
   jdbcUrl="jdbc:mysql://127.0.0.1:3306/adventureworks_dw?useSSL=false&serverTimezone=UTC"
   catalogUri="/WEB-INF/queries/schema.xml"
   jdbcUser="root" jdbcPassword="" connectionPooling="false">
 select
   {
     [Measures].[Sales Amount],
     [Measures].[Distinct Orders],
     [Measures].[Average Order Value]
   } ON COLUMNS,
   TOPCOUNT(
     [Pelanggan].[Pelanggan].Members,
     10,
     [Measures].[Sales Amount]
   ) ON ROWS
 from [OnlineSalesCube]
</jp:mondrianQuery>

<c:set var="title01" scope="session">OLAP Top 10 Pelanggan VIP (PB-03) — AdventureWorks Online Sales</c:set>
