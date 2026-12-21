<%@ page session="true" contentType="text/html; charset=UTF-8" pageEncoding="UTF-8" %>
<%@ taglib uri="http://www.tonbeller.com/jpivot" prefix="jp" %>
<%@ include file="/WEB-INF/jspf/runtime-config.jspf" %>
<%--
  Halaman pivot awal AdventureWorks (query=mondrian).
  - Kontrak id tetap query01, judul dari session title01.
  - Nama dimensi mengikuti schema rilis yang benar-benar dipakai:
    [Tanggal.Kalender] dan [Produk.Katalog] (bukan [Waktu]/[Produk]).
  - Tujuh measure sesuai urutan yang diminta. Total Rows dan Average Unit
    Price adalah calculated member kompatibel yang didefinisikan di schema.
--%>
<jp:mondrianQuery id="query01" jdbcDriver="com.mysql.cj.jdbc.Driver"
  jdbcUrl="<%= jdbcUrl %>" jdbcUser="<%= dbUser %>" jdbcPassword="<%= dbPassword %>"
  catalogUri="/WEB-INF/queries/adventureworks_online_sales.xml" connectionPooling="false">
SELECT
    NON EMPTY {
        [Measures].[Sales Amount],
        [Measures].[Order Quantity],
        [Measures].[Distinct Orders],
        [Measures].[Active Customers],
        [Measures].[Total Rows],
        [Measures].[Average Order Value],
        [Measures].[Average Unit Price]
    } ON COLUMNS,

    NON EMPTY CrossJoin(
        Union(
            {[Tanggal.Kalender].[Semua Tanggal]},
            [Tanggal.Kalender].[Tahun].Members
        ),
        Union(
            {[Produk.Katalog].[Semua Produk]},
            [Produk.Katalog].[Kategori].Members
        )
    ) ON ROWS

FROM [OnlineSalesCube]
</jp:mondrianQuery>
<% session.setAttribute("title01", "AdventureWorks Online Sales - Kelompok 2"); session.setAttribute("kel02Query", "mondrian"); %>
