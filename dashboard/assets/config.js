/**
 * Konfigurasi alamat API backend dan OLAP View (Tomcat 9 / Mondrian JPivot).
 * Otomatis menyesuaikan host & mode Virtual Host (port 80/443) maupun dev lokal (PHP + Tomcat 8080).
 * Dipakai bersama oleh wireframe-dashboard.html dan analysis.html.
 */
(function () {
  var isVirtualHost = location.port === '' || location.port === '80' || location.port === '443';
  var defaultOlapUrl = isVirtualHost
    ? '/mondrian/testpage.jsp'
    : (location.protocol + '//' + location.hostname + ':8080/mondrian/testpage.jsp');

  window.APP = {
    kelompok: 'Kelompok 2 — AdventureWorks Online Sales DW',
    apiUrl: 'api/api.php',
    dashboardUrl: 'wireframe-dashboard.html',
    analysisUrl: 'analysis.html',
    eksplorasiUrl: 'eksplorasi.html',
    olapViewUrl: 'olap-view.html',
    olapBaseUrl: defaultOlapUrl,
    olapDefaultQuery: 'aw_waktu',
    olapQueries: {
      ringkasan: 'adventureworks',
      waktu: 'aw_waktu',
      produk: 'aw_produk',
      pelanggan: 'aw_pelanggan',
      wilayah: 'aw_wilayah',
      promosi: 'aw_promosi',
      kurs: 'aw_kurs',
      kirim: 'aw_kirim'
    }
  };
})();
