<%@ page session="true" contentType="text/html; charset=UTF-8" pageEncoding="UTF-8" %>
<%@ taglib uri="http://www.tonbeller.com/jpivot" prefix="jp" %>
<%@ include file="/WEB-INF/jspf/runtime-config.jspf" %>
<jp:mondrianQuery id="query01" jdbcDriver="com.mysql.cj.jdbc.Driver"
  jdbcUrl="<%= jdbcUrl %>" jdbcUser="<%= dbUser %>" jdbcPassword="<%= dbPassword %>"
  catalogUri="/WEB-INF/queries/adventureworks_online_sales.xml" connectionPooling="false">
SELECT {[Measures].[Sales Amount], [Measures].[Distinct Orders], [Measures].[Active Customers], [Measures].[Order Quantity], [Measures].[Estimated Promo Discount], [Measures].[Orders Without CurrencyRate]} ON COLUMNS FROM [OnlineSalesCube]
</jp:mondrianQuery>
<% session.setAttribute("title01", "Kelompok 02 - OnlineSalesCube - 00_query"); session.setAttribute("kel02Query", "kel02-00_query"); %>