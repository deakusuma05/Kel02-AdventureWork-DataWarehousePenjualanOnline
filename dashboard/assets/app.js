/**
 * Aset JavaScript bersama untuk Laman Dashboard (wireframe-dashboard.html) dan Laman Analysis (analysis.html).
 * Menyediakan: format angka, pemanggil API aman, navigasi 3 laman 1-klik, helper Chart.js, dan escape HTML.
 */
'use strict';

const BULAN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
const BULAN_PENUH = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
const WARNA = ['#2379F5', '#159C86', '#D99A32', '#639DF5', '#7C3AED', '#D96870', '#0EA5E9'];

const esc = (s) => String(s ?? '')
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;')
  .replace(/'/g, '&#39;');

const fmt = {
  rp(v) {
    if (v == null || Number.isNaN(Number(v))) return '–';
    return '$' + Number(v).toLocaleString('id-ID', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  },
  jt(v) {
    if (v == null || Number.isNaN(Number(v))) return '–';
    const n = Number(v);
    if (Math.abs(n) >= 1e6) return '$' + (n / 1e6).toLocaleString('id-ID', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' juta';
    if (Math.abs(n) >= 1e3) return '$' + (n / 1e3).toLocaleString('id-ID', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + ' ribu';
    return fmt.rp(n);
  },
  bil(v) {
    if (v == null || Number.isNaN(Number(v))) return '–';
    return Math.round(Number(v)).toLocaleString('id-ID');
  },
  pct(v) {
    if (v == null || Number.isNaN(Number(v))) return '–';
    return (Number(v) * 100).toLocaleString('id-ID', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + '%';
  },
  th(v) {
    return v == null ? '–' : String(v);
  },
  tgl(v) {
    if (!v) return '–';
    const parts = String(v).slice(0, 10).split('-');
    if (parts.length !== 3) return String(v);
    const m = parseInt(parts[1], 10);
    return `${parseInt(parts[2], 10)} ${BULAN[m - 1] || parts[1]} ${parts[0]}`;
  },
  bln(v) {
    if (!v) return '–';
    const parts = String(v).slice(0, 7).split('-');
    if (parts.length < 2) return String(v);
    const m = parseInt(parts[1], 10);
    return `${BULAN_PENUH[m - 1] || parts[1]} ${parts[0]}`;
  },
  teks(v) {
    return v == null || v === '' ? '–' : String(v);
  }
};

function olapLink(bagian) {
  const qName = (window.APP && APP.olapQueries && APP.olapQueries[bagian]) || (window.APP ? APP.olapDefaultQuery : 'adventureworks');
  const base = (window.APP && APP.olapBaseUrl) || 'http://localhost:8080/mondrian/testpage.jsp';
  return `${base}?query=${encodeURIComponent(qName)}`;
}

async function api(q, params = {}) {
  const base = (window.APP && APP.apiUrl) || 'api/api.php';
  const sp = new URLSearchParams({ q });
  Object.entries(params).forEach(([k, v]) => {
    if (v !== '' && v !== null && v !== undefined) sp.set(k, String(v));
  });
  const res = await fetch(`${base}?${sp.toString()}`, { cache: 'no-store' });
  let data;
  try {
    data = await res.json();
  } catch {
    throw new Error(`Respons API bukan JSON valid (HTTP ${res.status}). Pastikan server PHP aktif.`);
  }
  if (!res.ok || (data && data.error)) {
    throw new Error((data && data.error) || `Permintaan API gagal (HTTP ${res.status}).`);
  }
  return data;
}

function tampilkanError(el, err) {
  if (!el) return;
  el.hidden = false;
  el.textContent = 'Gagal memuat data dari API: ' + (err && err.message ? err.message : String(err));
}

const _charts = new Map();
function gambar(canvasId, type, data, extraOptions = {}) {
  const canvas = document.getElementById(canvasId);
  if (!canvas || typeof Chart === 'undefined') return null;
  if (_charts.has(canvasId)) {
    _charts.get(canvasId).destroy();
  }
  const options = Object.assign({
    responsive: true,
    maintainAspectRatio: false,
    interaction: { mode: 'index', intersect: false },
    plugins: {
      legend: {
        labels: {
          font: { family: "'Plus Jakarta Sans', system-ui, sans-serif", size: 12, weight: '600' },
          color: '#17324F'
        }
      }
    }
  }, extraOptions);
  const chart = new Chart(canvas.getContext('2d'), { type, data, options });
  _charts.set(canvasId, chart);
  return chart;
}

/**
 * Navigasi 3 Laman Utama (IDENTIK di Dashboard, Analysis, dan OLAP View Tomcat):
 * Dashboard <-> Analysis <-> OLAP View (1 klik di tab yang sama)
 */
function renderNav(aktif) {
  const host = document.getElementById('appnav');
  if (!host) return;
  const dashHref = (window.APP && APP.dashboardUrl) || 'wireframe-dashboard.html';
  const anaHref  = (window.APP && APP.analysisUrl)  || 'analysis.html';
  // OLAP View adalah halaman terpisah seperti Analysis, dengan header yang sama.
  const olapHref = (window.APP && APP.olapViewUrl) || 'olap-view.html';

  host.innerHTML = `
    <nav class="app-topnav" aria-label="Navigasi tiga laman utama">
      <div class="app-topnav-inner">
        <a href="${dashHref}" class="app-brand">
          <strong>AdventureWorks<span class="brand-dot">.</span></strong>
          <span class="brand-sub">Online Sales DW · Kelompok 02</span>
        </a>
        <div class="app-nav-links">
          <a href="${dashHref}" class="app-nav-link ${aktif === 'dashboard' ? 'active' : ''}">Dashboard</a>
          <a href="${anaHref}" class="app-nav-link ${aktif === 'analysis' ? 'active' : ''}">Analysis</a>
          <a href="https://kel02-online-sales-dashboard.vercel.app/eksplorasi" target="_blank" rel="noopener" class="app-nav-link" title="Buka Eksplorasi Sankey & What-If (Vercel 24/7)">Eksplorasi ↗</a>
          <a href="${olapHref}" class="app-nav-link ${aktif === 'olap' ? 'active' : ''}">OLAP View</a>
        </div>
        <div class="app-nav-badges">
          <span class="app-pill-dark" id="api-status-pill">● MySQL PDO Live</span>
          <span class="app-pill-blue">2011–2014</span>
        </div>
      </div>
    </nav>
  `;
}
