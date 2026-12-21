/* Kelompok 02 — Shared Enterprise BI Shell Utilities
   Collapsible sidebar, mobile drawer, floating tooltip, sortable tables,
   SQL/MDX inspection modal, slide-over Order Detail Drawer, and warehouse loader. */
'use strict';
(() => {
  const K02 = (window.K02 = window.K02 || {});
  const SCALE = 10000;
  const nf = new Intl.NumberFormat('id-ID');
  const dec2 = new Intl.NumberFormat('id-ID', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const fmtMoney = (s) => dec2.format((Number(s) || 0) / SCALE);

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
          signal: AbortSignal.timeout(8000)
        });
        if (res.ok) {
          const data = await res.json();
          if (data && data.schema_version === 1 && Array.isArray(data.facts)) {
            return { data: anonymize(data), mode: 'live' };
          }
        }
      } catch {
        // fallback cleanly to public anonymized snapshot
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

  // 3. SQL & MDX Verification Modal (triggered from [SQL] pills on KPIs & Charts)
  function openQueryModal({ title, pb, sql, mdx, note, olapQuery }) {
    document.getElementById('k02-sql-modal-backdrop')?.remove();
    const back = document.createElement('div');
    back.id = 'k02-sql-modal-backdrop';
    back.className = 'k02-modal-backdrop';
    back.setAttribute('role', 'dialog');
    back.setAttribute('aria-modal', 'true');

    const modal = document.createElement('div');
    modal.className = 'k02-modal';

    const head = document.createElement('div');
    head.className = 'k02-modal-head';
    const hLeft = document.createElement('div');
    const ey = document.createElement('span');
    ey.className = 'section-index';
    ey.textContent = pb ? `SPESIFIKASI QUERY · ${pb}` : 'SPESIFIKASI QUERY DATA WAREHOUSE';
    const h3 = document.createElement('h3');
    h3.textContent = title || 'Query Pembanding SQL & MDX';
    hLeft.append(ey, h3);

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'btn btn-outline btn-sm';
    closeBtn.textContent = 'Tutup';
    const close = () => back.remove();
    closeBtn.addEventListener('click', close);
    head.append(hLeft, closeBtn);

    const body = document.createElement('div');
    body.className = 'k02-modal-body';

    const tabRow = document.createElement('div');
    tabRow.style.display = 'flex';
    tabRow.style.justifyContent = 'space-between';
    tabRow.style.alignItems = 'center';
    tabRow.style.gap = '8px';
    tabRow.style.flexWrap = 'wrap';

    const seg = document.createElement('div');
    seg.className = 'segmented';
    const bSql = document.createElement('button'); bSql.type = 'button'; bSql.className = 'active'; bSql.textContent = 'SQL (MySQL DW)';
    const bMdx = document.createElement('button'); bMdx.type = 'button'; bMdx.textContent = 'MDX (OnlineSalesCube)';
    seg.append(bSql);
    if (mdx) seg.append(bMdx);

    const actions = document.createElement('div');
    actions.style.display = 'flex'; actions.style.gap = '8px';
    const copyBtn = document.createElement('button');
    copyBtn.type = 'button'; copyBtn.className = 'btn btn-outline btn-sm'; copyBtn.textContent = 'Salin Query';
    actions.append(copyBtn);
    if (olapQuery) {
      const a = document.createElement('a');
      a.className = 'btn btn-primary btn-sm';
      a.href = `/olap/view.jsp?query=${encodeURIComponent(olapQuery)}`;
      a.textContent = 'Jalankan di OLAP View';
      actions.append(a);
    }
    tabRow.append(seg, actions);

    const pre = document.createElement('pre');
    pre.className = 'k02-code-block';
    let activeText = sql || '';
    pre.textContent = activeText;

    bSql.addEventListener('click', () => {
      bSql.classList.add('active'); bMdx.classList.remove('active');
      activeText = sql || ''; pre.textContent = activeText;
    });
    bMdx.addEventListener('click', () => {
      bMdx.classList.add('active'); bSql.classList.remove('active');
      activeText = mdx || ''; pre.textContent = activeText;
    });
    copyBtn.addEventListener('click', () => {
      navigator.clipboard?.writeText(activeText).then(() => {
        copyBtn.textContent = 'Tersalin!';
        setTimeout(() => { copyBtn.textContent = 'Salin Query'; }, 1400);
      }).catch(() => {});
    });

    body.append(tabRow, pre);
    if (note) {
      const p = document.createElement('p');
      p.className = 'small-note';
      p.style.margin = '0';
      p.textContent = note;
      body.append(p);
    }

    modal.append(head, body);
    back.append(modal);
    back.addEventListener('click', (e) => { if (e.target === back) close(); });
    const onKey = (e) => { if (e.key === 'Escape') { close(); document.removeEventListener('keydown', onKey); } };
    document.addEventListener('keydown', onKey);
    document.body.appendChild(back);
  }

  // 4. Slide-Over Order Line-Item Detail Drawer (non-PII, works on Live & Snapshot)
  function openOrderDrawer(orderId, items) {
    document.getElementById('k02-order-drawer-backdrop')?.remove();
    const back = document.createElement('div');
    back.id = 'k02-order-drawer-backdrop';
    back.className = 'k02-drawer-backdrop';
    back.setAttribute('role', 'dialog');
    back.setAttribute('aria-modal', 'true');

    const drawer = document.createElement('aside');
    drawer.className = 'k02-drawer';

    const close = () => back.remove();
    const head = document.createElement('div');
    head.className = 'k02-drawer-head';
    const hl = document.createElement('div');
    const sm = document.createElement('small'); sm.textContent = 'DEGENERATE DIMENSION · DETAIL FAKTA';
    const h3 = document.createElement('h3'); h3.textContent = `Pesanan SO${String(orderId).replace(/^SO/i, '')}`;
    hl.append(sm, h3);
    const xBtn = document.createElement('button');
    xBtn.type = 'button'; xBtn.className = 'btn btn-outline btn-sm'; xBtn.textContent = 'Tutup';
    xBtn.addEventListener('click', close);
    head.append(hl, xBtn);

    const body = document.createElement('div');
    body.className = 'k02-drawer-body';

    if (!items || !items.length) {
      const p = document.createElement('p');
      p.className = 'empty-state';
      p.textContent = 'Rincian baris fakta pesanan tidak tersedia.';
      body.append(p);
    } else {
      const first = items[0];
      const totalRev = items.reduce((s, r) => s + r.lineTotal, 0);
      const totalUnits = items.reduce((s, r) => s + r.qty, 0);

      const grid = document.createElement('div');
      grid.className = 'drawer-meta-grid';
      const mkBox = (k, v) => {
        const d = document.createElement('div'); d.className = 'drawer-meta-box';
        const sp = document.createElement('span'); sp.textContent = k;
        const st = document.createElement('strong'); st.textContent = v;
        d.append(sp, st); return d;
      };
      grid.append(
        mkBox('Tanggal Pesanan', first.date),
        mkBox('Total Nilai Pesanan', `${fmtMoney(totalRev)} (${nf.format(totalUnits)} unit)`),
        mkBox('Pelanggan (Anonim)', first.customerLabel),
        mkBox('Wilayah Penjualan', `${first.territory} (${first.regionGroup})`),
        mkBox('Status Kurs', first.currency),
        mkBox('Metode Pengiriman', first.shipMethod)
      );
      body.append(grid);

      const lbl = document.createElement('div');
      lbl.className = 'section-index';
      lbl.textContent = `RINCIAN ITEM PRODUK (${items.length} BARIS FAKTA)`;
      body.append(lbl);

      const scroller = document.createElement('div');
      scroller.className = 'table-scroller';
      const tbl = document.createElement('table');
      const thead = document.createElement('thead');
      const trh = document.createElement('tr');
      ['Produk', 'Kategori', 'Qty', 'Harga', 'Subtotal'].forEach((h, i) => {
        const th = document.createElement('th');
        th.textContent = h;
        if (i >= 2) th.className = 'right';
        trh.append(th);
      });
      thead.append(trh);
      const tbody = document.createElement('tbody');
      for (const it of items) {
        const tr = document.createElement('tr');
        [it.product, it.category, nf.format(it.qty), fmtMoney(it.unitPrice), fmtMoney(it.lineTotal)].forEach((val, i) => {
          const td = document.createElement('td');
          td.textContent = val;
          if (i >= 2) td.className = 'numeric';
          tr.append(td);
        });
        tbody.append(tr);
      }
      tbl.append(thead, tbody);
      scroller.append(tbl);
      body.append(scroller);

      const foot = document.createElement('p');
      foot.className = 'small-note';
      foot.textContent = `Promosi tercatat: ${[...new Set(items.map((x) => x.promo))].join(', ')}. Identitas pelanggan dipseudonimkan (non-PII).`;
      body.append(foot);
    }

    drawer.append(head, body);
    back.append(drawer);
    back.addEventListener('click', (e) => { if (e.target === back) close(); });
    const onKey = (e) => { if (e.key === 'Escape') { close(); document.removeEventListener('keydown', onKey); } };
    document.addEventListener('keydown', onKey);
    document.body.appendChild(back);
  }

  // 5. Sortable Table Helper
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

  // 6. Shared Sidebar Drawer + Desktop Collapse Controller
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

  K02.shell = { showTooltip, hideTooltip, loadWarehouseData, makeSortable, openQueryModal, openOrderDrawer };
})();
