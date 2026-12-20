<%@ page session="true" contentType="text/html; charset=UTF-8" pageEncoding="UTF-8" %>
<%@ taglib prefix="c" uri="http://java.sun.com/jsp/jstl/core" %>
<%-- Daftar cube dan analisis Q0-Q7. Halaman pivot utama ada di view.jsp. --%>
<!doctype html>
<html lang="id">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Daftar Cube - Kelompok 02 OLAP</title>
  <link rel="icon" href="data:,">
  <link rel="stylesheet" href="kel02-theme.css">
</head>
<body class="kel02-olap">
<header class="kel02-header">
  <div class="kel02-brand"><span class="kel02-cube" aria-hidden="true">&#9638;</span>
    <div><h1>AdventureWorks Online Sales</h1><p>Kelompok 2 &middot; Daftar cube dan analisis</p></div>
  </div>
  <nav class="kel02-nav" aria-label="Navigasi utama">
    <a href="/">Dashboard</a>
    <a href="/analysis">Analysis</a>
    <a href="/eksplorasi">Eksplorasi</a>
    <a href="/olap/">OLAP View</a>
    <a href="index.jsp" class="active" aria-current="page">Daftar cube</a>
  </nav>
</header>
<main class="kel02-main">
  <section class="kel02-card">
    <h2>Cube tersedia</h2>
    <table class="kel02-list">
      <thead><tr><th>Cube</th><th>Dimensi</th><th>Ukuran</th><th>Aksi</th></tr></thead>
      <tbody>
        <tr>
          <td><strong>OnlineSalesCube</strong><br><small>adventureworks_dw_haura_bersih</small></td>
          <td>Tanggal, Produk, Pelanggan, Wilayah, Promosi, Kurs, Pengiriman</td>
          <td>Sales Amount, Order Quantity, Distinct Orders, Active Customers, Total Rows, Average Order Value, Average Unit Price</td>
          <td><a class="kel02-button" href="view.jsp?query=mondrian">Buka pivot</a></td>
        </tr>
      </tbody>
    </table>
  </section>

  <section class="kel02-card" id="semua-analisis">
    <h2>Semua analisis (Q0-Q7)</h2>
    <p>Kartu query terpisah; pivot awal tetap tersedia di <a href="view.jsp?query=mondrian">OLAP View</a>.</p>
    <ul class="kel02-query-cards">
      <li><a href="view.jsp?query=kel02-00_query"><b>Q0</b> Ringkasan ukuran utama</a></li>
      <li><a href="view.jsp?query=kel02-01_query"><b>Q1</b> Tren penjualan per waktu</a></li>
      <li><a href="view.jsp?query=kel02-02_query"><b>Q2</b> Kinerja produk</a></li>
      <li><a href="view.jsp?query=kel02-03_query"><b>Q3</b> Profil pelanggan</a></li>
      <li><a href="view.jsp?query=kel02-04_query"><b>Q4</b> Sebaran wilayah</a></li>
      <li><a href="view.jsp?query=kel02-05_query"><b>Q5</b> Efek promosi</a></li>
      <li><a href="view.jsp?query=kel02-06_query"><b>Q6</b> Status kurs</a></li>
      <li><a href="view.jsp?query=kel02-07_query"><b>Q7</b> Metode pengiriman</a></li>
    </ul>
  </section>

  <p class="kel02-actions"><a href="logout.jsp">Keluar dari sesi OLAP</a></p>
</main>
</body>
</html>
