<%@ page session="true" contentType="text/html; charset=UTF-8" pageEncoding="UTF-8" %>
<%@ taglib uri="http://www.tonbeller.com/jpivot" prefix="jp" %>
<%@ include file="/WEB-INF/jspf/runtime-config.jspf" %>
<jp:mondrianQuery id="query01" jdbcDriver="com.mysql.cj.jdbc.Driver"
  jdbcUrl="<%= jdbcUrl %>" jdbcUser="<%= dbUser %>" jdbcPassword="<%= dbPassword %>"
  catalogUri="/WEB-INF/queries/adventureworks_online_sales.xml" connectionPooling="false">
SELECT {[Measures].[Distinct Orders], [Measures].[Sales Amount]} ON COLUMNS, NON EMPTY [Mata Uang].[ID Kurs].Members PROPERTIES [Mata Uang].[ID Kurs].[Status Kurs] ON ROWS FROM [OnlineSalesCube]
</jp:mondrianQuery>
<% session.setAttribute("title01", "Kelompok 02 - PB-06 mata uang dan kurs (Q7 / Q7b)"); session.setAttribute("kel02Query", "kel02-06_query"); %>