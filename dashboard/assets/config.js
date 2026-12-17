/**
 * Konfigurasi alamat API backend dan OLAP View (Tomcat 9 / Mondrian JPivot).
 * Dipakai bersama oleh wireframe-dashboard.html dan analysis.html.
 */
window.APP = {
  kelompok: 'Kelompok 2 — AdventureWorks Online Sales DW',
  apiUrl: 'api/api.php',
  dashboardUrl: 'wireframe-dashboard.html',
  analysisUrl: 'analysis.html',
  olapBaseUrl: 'http://localhost:8080/mondrian/testpage.jsp',
  olapDefaultQuery: 'adventureworks',
  olapQueries: {
    ringkasan: 'adventureworks',
    waktu: 'aw_waktu',
    produk: 'aw_produk',
    wilayah: 'aw_wilayah',
    promosi: 'aw_promosi',
    kurs: 'aw_kurs',
    kirim: 'aw_kirim'
  }
};
