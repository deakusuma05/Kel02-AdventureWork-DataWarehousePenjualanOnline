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
  <link rel="stylesheet" href="css/k02-enterprise.css">
  <link rel="stylesheet" href="css/k02-transitions.css">
  <link rel="stylesheet" href="kel02-theme.css">
</head>
<body class="kel02-olap">
  <header class="topbar">
    <div class="topbar-brand-group">
      <span class="brand-pixel-badge" aria-hidden="true">
        <svg viewBox="0 0 20 20" width="18" height="18" shape-rendering="crispEdges">
          <rect x="3" y="10" width="3" height="7" fill="#1D5CE0"/>
          <rect x="8" y="6" width="3" height="11" fill="#3B82F6"/>
          <rect x="13" y="3" width="4" height="14" fill="#102543"/>
          <rect x="2" y="17" width="16" height="1" fill="#102543"/>
        </svg>
      </span>
      <a class="editorial-brand" href="/">AdventureWorks<span class="dot">.</span></a>
      <span class="brand-divider" aria-hidden="true"></span>
      <span class="brand-meta">Online Sales DW · Kelompok 02</span>
    </div>
    <nav aria-label="Navigasi utama" class="top-primary-nav">
      <a class="top-nav-link" href="/"><span class="nav-step-num">1</span>Dashboard</a>
      <a class="top-nav-link" href="/analysis"><span class="nav-step-num">2</span>Analysis</a>
      <a class="top-nav-link" href="/eksplorasi"><span class="nav-step-num">3</span>Eksplorasi</a>
      <a class="top-nav-link active" href="/olap/" aria-current="page"><span class="nav-step-num">4</span>OLAP View</a>
    </nav>
    <div class="topbar-right">
      <span class="schema-pill">Daftar cube &amp; analisis</span>
    </div>
  </header>

  <main class="kel02-olap-body">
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
      <h2>Semua analisis (PB-01–PB-07)</h2>
      <p>Label PB adalah penomoran bisnis utama; Q adalah alias teknis lama. Pivot awal tetap tersedia di <a href="view.jsp?query=mondrian">OLAP View</a>. Ringkasan tiap pertanyaan ada di <a href="/analysis">Analysis</a>.</p>
      <ul class="kel02-query-cards">
        <li><a href="view.jsp?query=kel02-00_query"><b>Q0</b> Ringkasan ukuran utama (baseline, bukan PB)</a></li>
        <li><a href="view.jsp?query=kel02-01_query"><b>PB-01</b> Tren penjualan per waktu <small>(Q1)</small></a> · <a href="/analysis#pb-01">detail</a></li>
        <li><a href="view.jsp?query=kel02-02_query"><b>PB-02</b> Kinerja produk <small>(Q2)</small></a> · <a href="/analysis#pb-02">detail</a></li>
        <li><a href="view.jsp?query=kel02-03_query"><b>PB-03</b> Profil pelanggan <small>(Q4)</small></a> · <a href="/analysis#pb-03">detail</a></li>
        <li><a href="view.jsp?query=kel02-04_query"><b>PB-04</b> Sebaran wilayah <small>(Q3)</small></a> · <a href="/analysis#pb-04">detail</a></li>
        <li><a href="view.jsp?query=kel02-05_query"><b>PB-05</b> Efek promosi <small>(Q5)</small></a> · <a href="/analysis#pb-05">detail</a></li>
        <li><a href="view.jsp?query=kel02-06_query"><b>PB-06</b> Status kurs <small>(Q7 · Q7b)</small></a> · <a href="/analysis#pb-06">detail</a></li>
        <li><a href="view.jsp?query=kel02-07_query"><b>PB-07</b> Metode pengiriman <small>(Q6)</small></a> · <a href="/analysis#pb-07">detail</a></li>
      </ul>
    </section>

    <p class="kel02-actions"><a href="logout.jsp">Keluar dari sesi OLAP</a></p>
  </main>
</body>
</html>
