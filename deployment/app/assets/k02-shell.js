/* Kelompok 02 — Shared Enterprise BI Shell Utilities
   Collapsible sidebar, mobile drawer, floating tooltip, sortable tables, data loader. */
'use strict';
(() => {
  const K02 = (window.K02 = window.K02 || {});

  // 1. Floating BI Tooltip (single shared instance across all charts)
  let tipNode = null;
  function getTooltip() {
    if (tipNode) return tipNode;
    tipNode = document.createElement('div');
    tipNode.className = 'bi-tooltip';
    tipNode.setAttribute('role', 'tooltip');
    document.body.appendChild(tipNode);
    return tipNode;
  }

  function showTooltip(evt, title, rows, foot) {
    const node = getTooltip();
    node.replaceChildren();
    if (title) {
      const b = document.createElement('b');
      b.textContent = String(title);
      node.appendChild(b);
    }
    for (const [k, v] of rows || []) {
      const div = document.createElement('div');
      div.className = 'tt-row';
      const sk = document.createElement('span'); sk.textContent = String(k);
      const sv = document.createElement('strong'); sv.textContent = String(v);
      div.append(sk, sv);
      node.appendChild(div);
    }
    if (foot) {
      const sm = document.createElement('small');
      sm.textContent = String(foot);
      node.appendChild(sm);
    }
    node.classList.add('show');
    const pad = 14;
    const rect = node.getBoundingClientRect();
    let x = (evt.clientX || 0) + pad;
    let y = (evt.clientY || 0) + pad;
    if (x + rect.width > window.innerWidth - 10) x = Math.max(10, (evt.clientX || 0) - rect.width - pad);
    if (y + rect.height > window.innerHeight - 10) y = Math.max(10, (evt.clientY || 0) - rect.height - pad);
    node.style.left = `${x}px`;
    node.style.top = `${y}px`;
  }

  function hideTooltip() {
    if (tipNode) tipNode.classList.remove('show');
  }

  // 2. Shared Data Loader (LIVE MySQL PDO first -> clean labeled Snapshot Fallback)
  let liveLoadPromise = null;
  function anonymize(payload) {
    const dim = payload && payload.dimensions && payload.dimensions.dim_customer;
    if (!dim || typeof dim !== 'object') return payload;
    const keys = Object.keys(dim)
      .filter((k) => k !== '-1' && Number(dim[k] && dim[k].customer_id) > 0)
      .sort((a, b) => Number(a) - Number(b));
    keys.forEach((k, idx) => {
      const r = dim[k];
      r.customer_name = `Pelanggan ${String(idx + 1).padStart(5, '0')}`;
      r.customer_id = 700000 + idx + 1;
      delete r.account_number;
    });
    return payload;
  }

  async function loadWarehouseData() {
    if (liveLoadPromise) return liveLoadPromise;
    liveLoadPromise = (async () => {
      try {
        const res = await fetch('/api/dashboard.php', {
          cache: 'no-store',
          credentials: 'same-origin',
          headers: { Accept: 'application/json' },
          signal: AbortSignal.timeout(9000)
        });
        if (res.ok) {
          const data = anonymize(await res.json());
          return { data, mode: 'live' };
        }
      } catch {
        // fallback cleanly to snapshot
      }
      const snapRes = await fetch('/assets/data/snapshot-anonymized.json', {
        cache: 'no-cache',
        credentials: 'same-origin',
        headers: { Accept: 'application/json' },
        signal: AbortSignal.timeout(60000)
      });
      if (!snapRes.ok) throw new Error(`Snapshot HTTP ${snapRes.status}`);
      const data = await snapRes.json();
      return { data, mode: 'snapshot' };
    })().catch((err) => {
      liveLoadPromise = null;
      throw err;
    });
    return liveLoadPromise;
  }

  // 3. Sortable Table Helper
  function makeSortable(tableEl, getData, renderBody) {
    if (!tableEl) return;
    let sortCol = null;
    let sortDir = 'desc';
    const ths = [...tableEl.querySelectorAll('thead th[data-key]')];
    ths.forEach((th) => {
      th.classList.add('sortable');
      th.addEventListener('click', () => {
        const key = th.dataset.key;
        const type = th.dataset.type || 'string';
        if (sortCol === key) sortDir = sortDir === 'desc' ? 'asc' : 'desc';
        else { sortCol = key; sortDir = type === 'number' ? 'desc' : 'asc'; }
        ths.forEach((h) => h.removeAttribute('data-sort'));
        th.setAttribute('data-sort', sortDir);
        const list = [...getData()];
        list.sort((a, b) => {
          const va = a[key], vb = b[key];
          let cmp = 0;
          if (type === 'number') cmp = (Number(va) || 0) - (Number(vb) || 0);
          else cmp = String(va ?? '').localeCompare(String(vb ?? ''), 'id');
          return sortDir === 'asc' ? cmp : -cmp;
        });
        renderBody(list);
      });
    });
  }

  // 4. Shared Sidebar Drawer + Desktop Collapse Controller
  function initShell() {
    const sidebar = document.getElementById('sidebar');
    const overlay = document.getElementById('sidebar-overlay');
    const menuBtn = document.getElementById('menu-toggle');
    const collapseBtn = document.getElementById('sidebar-collapse-btn');

    if (collapseBtn && sidebar) {
      try {
        if (localStorage.getItem('k02_sidebar_collapsed') === '1') {
          document.body.classList.add('sidebar-collapsed');
        }
      } catch {}
      collapseBtn.addEventListener('click', () => {
        const collapsed = document.body.classList.toggle('sidebar-collapsed');
        collapseBtn.setAttribute('aria-pressed', String(collapsed));
        try { localStorage.setItem('k02_sidebar_collapsed', collapsed ? '1' : '0'); } catch {}
      });
    }

    // Only attach mobile drawer here if dashboard.js hasn't bound it (Analysis & Eksplorasi pages)
    if (sidebar && menuBtn && overlay && !document.getElementById('view-overview')) {
      const close = (refocus = false) => {
        sidebar.classList.remove('open');
        overlay.hidden = true;
        menuBtn.setAttribute('aria-expanded', 'false');
        if (refocus) menuBtn.focus();
      };
      menuBtn.setAttribute('aria-controls', 'sidebar');
      menuBtn.setAttribute('aria-expanded', 'false');
      menuBtn.addEventListener('click', () => {
        const open = !sidebar.classList.contains('open');
        if (open) {
          sidebar.classList.add('open');
          overlay.hidden = false;
          menuBtn.setAttribute('aria-expanded', 'true');
        } else close(true);
      });
      overlay.addEventListener('click', () => close(true));
      document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && sidebar.classList.contains('open')) close(true);
      });
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initShell);
  else initShell();

  K02.shell = { showTooltip, hideTooltip, loadWarehouseData, makeSortable };
})();
