/* Kelompok 02 - halaman /analysis: satu anchor per pertanyaan bisnis (pb-01..pb-07),
   dibangun dari registry PB yang sama dan jawaban snapshot yang dihitung.
   Mendukung #pb-0N langsung (scroll ke kartu) tanpa memuat ulang data. */
'use strict';
(() => {
  const K02 = (window.K02 = window.K02 || {});
  const mount = document.getElementById('analysis-answers');
  if (!mount) return;

  function showAnchor() {
    const id = (location.hash || '').replace('#', '');
    if (!id) return;
    const target = document.getElementById(id);
    if (target) target.scrollIntoView({block: 'start'});
  }

  K02.pbAnswers.render();
  document.addEventListener('kel02:pb-ready', showAnchor);
  window.addEventListener('hashchange', showAnchor);
})();
