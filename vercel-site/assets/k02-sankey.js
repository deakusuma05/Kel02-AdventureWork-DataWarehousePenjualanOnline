/* Kelompok 02 — Sankey Region Group → Product Category → Ship Method, weight = SUM(line_total).
   Recomputed on every kel02:render event. No fabricated data. Flow conservation checked explicitly. */
'use strict';
(() => {
  const $ = (id) => document.getElementById(id);
  const SCALE = 10000;
  const number = new Intl.NumberFormat('id-ID');
  const decimal = new Intl.NumberFormat('id-ID', {minimumFractionDigits: 2, maximumFractionDigits: 2});
  const amount = (scaled) => decimal.format(scaled / SCALE);
  const percent = (value) => `${new Intl.NumberFormat('id-ID', {maximumFractionDigits: 1}).format(value)}%`;
  const element = (tag, value, className) => { const n = document.createElement(tag); if (value !== undefined) n.textContent = String(value); if (className) n.className = className; return n; };
  const svgElement = (tag, attributes = {}, value) => { const n = document.createElementNS('http://www.w3.org/2000/svg', tag); Object.entries(attributes).forEach(([key, val]) => n.setAttribute(key, String(val))); if (value !== undefined) n.textContent = String(value); return n; };
  const COLORS = {region: '#1D4ED8', category: '#0D9488', ship: '#D97706'};
  const STAGES = [
    {key: 'region', label: 'Grup Wilayah', color: COLORS.region},
    {key: 'category', label: 'Kategori Produk', color: COLORS.category},
    {key: 'ship', label: 'Metode Pengiriman', color: COLORS.ship}
  ];
  const FILTERS = ['sankey-category','sankey-region','sankey-ship','sankey-measure'];
  let chart = null;
  let tooltip = null;
  let state = null;

  function ensureTooltip() {
    if (tooltip) return tooltip;
    tooltip = element('div', undefined, 'sankey-tooltip');
    tooltip.setAttribute('role', 'tooltip');
    document.body.append(tooltip);
    return tooltip;
  }

  function stageKey(stage, row) {
    if (stage === 'region') return row.refs.dim_territory.territory_group || 'Tidak diketahui';
    if (stage === 'category') return row.category || 'Tidak diketahui';
    return row.refs.dim_ship_method.ship_method_name || 'Tidak diketahui';
  }

  function computeFlows(rows, filters) {
    const flows = new Map();
    const totalOrders = new Set();
    for (const row of rows) {
      if (filters.category && (row.category || 'Tidak diketahui') !== filters.category) continue;
      if (filters.region && (row.refs.dim_territory.territory_group || 'Tidak diketahui') !== filters.region) continue;
      if (filters.ship && (row.refs.dim_ship_method.ship_method_name || 'Tidak diketahui') !== filters.ship) continue;
      const key = STAGES.map(stage => stageKey(stage.key, row)).join(' → ');
      let flow = flows.get(key);
      if (!flow) { flow = {path: STAGES.map(stage => stageKey(stage.key, row)), revenue: 0, units: 0, details: 0, orders: new Set()}; flows.set(key, flow); }
      flow.revenue += row.line_total_scaled;
      flow.units += row.order_qty;
      flow.details += 1;
      flow.orders.add(row.sales_order_id);
      totalOrders.add(row.sales_order_id);
    }
    return {
      items: [...flows.values()].map(flow => ({...flow, orders: flow.orders.size, orderIds: [...flow.orders]})),
      totalOrders: totalOrders.size
    };
  }

  function populateOptions(rows) {
    const sources = [
      {select: 'sankey-category', values: rows.map(row => row.category || 'Tidak diketahui')},
      {select: 'sankey-region', values: rows.map(row => row.refs.dim_territory.territory_group || 'Tidak diketahui')},
      {select: 'sankey-ship', values: rows.map(row => row.refs.dim_ship_method.ship_method_name || 'Tidak diketahui')}
    ];
    for (const source of sources) {
      const select = $(source.select);
      const old = select.value;
      const options = [...new Set(source.values)].sort((a, b) => a.localeCompare(b, 'id'));
      select.replaceChildren(new Option(select.tagName === 'SELECT' && select.id === 'sankey-category' ? 'Seluruh kategori' : select.id === 'sankey-region' ? 'Seluruh grup wilayah' : 'Seluruh metode', ''));
      for (const value of options) select.add(new Option(value, value));
      if (options.includes(old)) select.value = old;
    }
  }

  function renderSankey(rows, filters) {
    const target = $('sankey-chart');
    const activeFilters = {
      category: $('sankey-category').value,
      region: $('sankey-region').value,
      ship: $('sankey-ship').value
    };
    const measure = $('sankey-measure').value;
    const flowResult = computeFlows(rows, activeFilters);
    const flows = flowResult.items;
    target.replaceChildren();
    const summary = $('sankey-summary');
    if (summary) summary.replaceChildren();
    if (!flows.length) {
      target.append(svgElement('text', {x: 600, y: 360, 'text-anchor': 'middle', fill: '#597494', 'font-size': 16}, 'Tidak ada transaksi pada kombinasi filter ini.'));
      $('sankey-total').textContent = '—';
      const body = $('sankey-table');
      if (body) body.replaceChildren();
      return {flows, measure, activeFilters, total: 0};
    }
    const totalRevenue = flows.reduce((sum, flow) => sum + flow.revenue, 0);
    const totalOrders = flowResult.totalOrders;
    const totalUnits = flows.reduce((sum, flow) => sum + flow.units, 0);
    const totalDetails = flows.reduce((sum, flow) => sum + flow.details, 0);
    $('sankey-total').textContent = measure === 'units' ? number.format(totalUnits) : measure === 'details' ? number.format(totalDetails) : amount(totalRevenue);
    const chartAudit = renderChart(target, flows, measure);
    if (summary) {
      summary.replaceChildren();
      const addItem = (label, value) => { const wrap = element('div'); wrap.append(element('span', label), element('b', value)); summary.append(wrap); };
      addItem('Total nilai penjualan', amount(totalRevenue));
      addItem('Total unit terjual', number.format(totalUnits));
      addItem('Pesanan unik (union)', number.format(totalOrders));
      addItem('Baris detail', number.format(totalDetails));
      addItem('Baris aliran', number.format(flows.length));
      addItem('Konservasi 3 tahap', chartAudit && chartAudit.conserved ? '100% Sama (Selisih 0,00)' : 'Perlu cek');
    }
    renderTable(flows);
    return {flows, measure, activeFilters, totalRevenue, totalOrders, totalUnits, totalDetails};
  }

  function renderTable(flows) {
    const body = $('sankey-table');
    if (!body) return;
    body.replaceChildren();
    const total = flows.reduce((sum, flow) => sum + flow.revenue, 0);
    const sorted = [...flows].sort((a, b) => b.revenue - a.revenue);
    const fragment = document.createDocumentFragment();
    for (const flow of sorted) {
      const tr = element('tr');
      const cells = [
        flow.path[0], flow.path[1], flow.path[2],
        amount(flow.revenue),
        percent(total ? flow.revenue / total * 100 : 0),
        number.format(flow.orders),
        number.format(flow.units)
      ];
      cells.forEach((value, index) => tr.append(element('td', value, index >= 3 ? 'numeric' : undefined)));
      fragment.append(tr);
    }
    body.append(fragment);
  }

  function renderChart(target, flows, measure) {
    const width = 1500;
    const columnWidth = 176;
    const gap = 270;
    const top = 48, bottom = 40;
    const nodes = STAGES.map(() => new Map());
    const pairMaps = [new Map(), new Map()];
    const measureOf = (x) => (measure === 'units' ? x.units : measure === 'details' ? x.details : x.revenue);

    for (const flow of flows) {
      for (let stage = 0; stage < STAGES.length; stage++) {
        const id = flow.path[stage];
        let node = nodes[stage].get(id);
        if (!node) { node = {id, label: id, revenue: 0, units: 0, details: 0, orders: new Set()}; nodes[stage].set(id, node); }
        node.revenue += flow.revenue;
        node.units += flow.units;
        node.details += flow.details;
        flow.orderIds.forEach(order => node.orders.add(order));
      }
      // Aggregate links strictly per (source, target) pair with distinct order union — ZERO duplicate parallel ribbons!
      const addLink = (stageIdx, srcNode, dstNode) => {
        const key = `${srcNode.id}\u0000${dstNode.id}`;
        let lnk = pairMaps[stageIdx].get(key);
        if (!lnk) {
          lnk = {source: srcNode, target: dstNode, revenue: 0, units: 0, details: 0, orderSet: new Set(), stage: stageIdx + 1};
          pairMaps[stageIdx].set(key, lnk);
        }
        lnk.revenue += flow.revenue;
        lnk.units += flow.units;
        lnk.details += flow.details;
        flow.orderIds.forEach(order => lnk.orderSet.add(order));
      };
      addLink(0, nodes[0].get(flow.path[0]), nodes[1].get(flow.path[1]));
      addLink(1, nodes[1].get(flow.path[1]), nodes[2].get(flow.path[2]));
    }

    const stageSums = nodes.map(col => [...col.values()].reduce((s, n) => s + measureOf(n), 0));
    const conserved = stageSums[0] === stageSums[1] && stageSums[1] === stageSums[2];
    const maxTotal = Math.max(1, stageSums[0]);
    const largestColumn = Math.max(1, ...nodes.map(column => column.size));
    const height = Math.max(540, top + bottom + largestColumn * 88 + 24);
    target.setAttribute('viewBox', `0 0 ${width} ${height}`);
    target.setAttribute('preserveAspectRatio', 'xMinYMin meet');
    const innerHeight = height - top - bottom;
    const nodeGap = largestColumn > 1 ? Math.min(26, Math.max(14, innerHeight / (largestColumn * 3.2))) : 0;
    const availableHeight = Math.max(120, innerHeight - nodeGap * (largestColumn - 1));

    nodes.forEach((column, index) => {
      const sorted = [...column.values()].sort((a, b) => measureOf(b) - measureOf(a));
      const columnTotal = sorted.reduce((sum, node) => sum + measureOf(node), 0) || 1;
      const rawH = sorted.map(n => Math.max(14, (measureOf(n) / columnTotal) * availableHeight));
      const rawSum = rawH.reduce((s, v) => s + v, 0);
      const scaleH = rawSum > availableHeight ? availableHeight / rawSum : 1;
      let y = top;
      sorted.forEach((node, idx) => {
        const heightPx = Math.max(8, rawH[idx] * scaleH);
        node.y = y; node.height = heightPx; node.x = 240 + index * (columnWidth + gap);
        y += heightPx + nodeGap;
      });
    });

    const defs = svgElement('defs');
    const mkGrad = (id, c1, c2) => {
      const g = svgElement('linearGradient', {id, x1: '0%', y1: '0%', x2: '100%', y2: '0%'});
      g.append(
        svgElement('stop', {offset: '0%', 'stop-color': c1, 'stop-opacity': '0.52'}),
        svgElement('stop', {offset: '100%', 'stop-color': c2, 'stop-opacity': '0.52'})
      );
      defs.append(g);
    };
    mkGrad('k02DashSk01', STAGES[0].color, STAGES[1].color);
    mkGrad('k02DashSk12', STAGES[1].color, STAGES[2].color);
    target.append(defs);

    const tooltipNode = ensureTooltip();
    const showTooltip = (event, payload) => {
      const node = tooltipNode;
      node.replaceChildren();
      node.append(element('b', payload.title));
      node.append(element('div', `Nilai penjualan: ${amount(payload.revenue)} · SUM(line_total)`));
      node.append(element('div', `Unit terjual: ${number.format(payload.units)}`));
      node.append(element('div', `Baris detail: ${number.format(payload.details)}`));
      node.append(element('div', `Pesanan unik: ${number.format(payload.orders)}`));
      if (payload.percentLabel) node.append(element('small', payload.percentLabel));
      const host = $('view-sankey').getBoundingClientRect();
      const x = event.clientX - host.left + 14;
      const y = event.clientY - host.top + 14;
      node.style.left = `${Math.min(x, host.width - 280)}px`;
      node.style.top = `${y}px`;
      node.classList.add('show');
    };
    const hideTooltip = () => tooltipNode.classList.remove('show');

    // Draw normalized ribbons (sum of outgoing === src.height AND sum of incoming === dst.height — ZERO spillover!)
    for (let stageIdx = 0; stageIdx < 2; stageIdx++) {
      const stageLinks = [...pairMaps[stageIdx].values()].sort((a, b) => (a.source.y - b.source.y) || (a.target.y - b.target.y));
      const outRaw = new Map(), inRaw = new Map();
      for (const link of stageLinks) {
        const val = measureOf(link);
        link._val = val;
        link._rawSrc = Math.max(1.5, (val / (measureOf(link.source) || 1)) * link.source.height);
        link._rawDst = Math.max(1.5, (val / (measureOf(link.target) || 1)) * link.target.height);
        outRaw.set(link.source.id, (outRaw.get(link.source.id) || 0) + link._rawSrc);
        inRaw.set(link.target.id, (inRaw.get(link.target.id) || 0) + link._rawDst);
      }
      const leftOffset = new Map(), rightOffset = new Map();
      const gradId = stageIdx === 0 ? 'k02DashSk01' : 'k02DashSk12';
      for (const link of stageLinks) {
        if (!leftOffset.has(link.source.id)) leftOffset.set(link.source.id, link.source.y);
        if (!rightOffset.has(link.target.id)) rightOffset.set(link.target.id, link.target.y);
        const hSrc = link._rawSrc * (link.source.height / (outRaw.get(link.source.id) || 1));
        const hDst = link._rawDst * (link.target.height / (inRaw.get(link.target.id) || 1));
        const sy0 = leftOffset.get(link.source.id);
        const ty0 = rightOffset.get(link.target.id);
        leftOffset.set(link.source.id, sy0 + hSrc);
        rightOffset.set(link.target.id, ty0 + hDst);

        const x0 = link.source.x + columnWidth;
        const x1 = link.target.x;
        const mx = (x0 + x1) / 2;
        const path = svgElement('path', {
          class: 'sankey-link',
          d: `M${x0},${sy0} C${mx},${sy0} ${mx},${ty0} ${x1},${ty0} L${x1},${ty0 + hDst} C${mx},${ty0 + hDst} ${mx},${sy0 + hSrc} ${x0},${sy0 + hSrc} Z`,
          fill: `url(#${gradId})`
        });
        const label = `${link.source.label} → ${link.target.label}`;
        path.append(svgElement('title', {}, `${label}\nNilai: ${amount(link.revenue)} · Unit: ${number.format(link.units)} · Detail: ${number.format(link.details)} · Pesanan unik: ${number.format(link.orderSet.size)}`));
        const linkTooltip = event => showTooltip(event, {
          title: label, revenue: link.revenue, units: link.units, details: link.details, orders: link.orderSet.size,
          percentLabel: `${percent(maxTotal ? link._val / maxTotal * 100 : 0)} dari total terpilih`
        });
        path.addEventListener('pointerenter', linkTooltip);
        path.addEventListener('pointermove', linkTooltip);
        path.addEventListener('pointerleave', hideTooltip);
        target.append(path);
      }
    }

    nodes.forEach((column, index) => {
      const columnTotal = [...column.values()].reduce((sum, node) => sum + measureOf(node), 0) || 1;
      for (const node of column.values()) {
        const group = svgElement('g', {class: 'sankey-node', tabindex: '0', role: 'group'});
        group.append(svgElement('title', {}, `${node.label}\nNilai penjualan: ${amount(node.revenue)}\nUnit: ${number.format(node.units)}\nBaris detail: ${number.format(node.details)}\nPesanan unik: ${number.format(node.orders.size)}\n${percent(measureOf(node) / columnTotal * 100)} dari tahap ${STAGES[index].label.toLowerCase()}`));
        const rect = svgElement('rect', {x: node.x, y: node.y, width: columnWidth, height: node.height, fill: STAGES[index].color, rx: '6', 'aria-label': `${STAGES[index].label}: ${node.label}, ${amount(node.revenue)}`});
        rect.append(svgElement('title', {}, `${node.label} · ${amount(node.revenue)}`));
        group.append(rect);
        const labelX = index === 0 ? node.x - 14 : index === STAGES.length - 1 ? node.x + columnWidth + 14 : node.x + columnWidth / 2;
        const anchor = index === 0 ? 'end' : index === STAGES.length - 1 ? 'start' : 'middle';
        const label = svgElement('text', {x: labelX, y: node.y + node.height / 2, 'text-anchor': anchor, 'dominant-baseline': 'middle', fill: index === 1 ? '#fff' : '#102543', 'font-weight': '700', 'font-size': '13'}, node.label);
        label.style.fill = index === 1 ? '#fff' : '#102543';
        group.append(label);
        const nodeTooltip = event => showTooltip(event, {
          title: `${STAGES[index].label}: ${node.label}`, revenue: node.revenue, units: node.units, details: node.details,
          orders: node.orders.size, percentLabel: `${percent(measureOf(node) / columnTotal * 100)} dari tahap`
        });
        group.addEventListener('pointerenter', nodeTooltip);
        group.addEventListener('pointermove', nodeTooltip);
        group.addEventListener('pointerleave', hideTooltip);
        target.append(group);
      }
      const stageLabel = svgElement('text', {x: 240 + index * (columnWidth + gap) + columnWidth / 2, y: 26, 'text-anchor': 'middle', 'font-weight': '800', fill: '#102543'}, STAGES[index].label);
      target.append(stageLabel);
    });
    const measureLabel = measure === 'units' ? 'unit terjual' : measure === 'details' ? 'baris detail' : 'nilai penjualan';
    target.setAttribute('aria-label', `Diagram Sankey: ${nodes[0].size} grup wilayah, ${nodes[1].size} kategori, ${nodes[2].size} metode pengiriman; bobot ${measureLabel}.`);
    return {maxTotal, conserved, stageSums};
  }

  function exportCsv(flows) {
    if (!flows || !flows.length) return;
    const header = ['grup_wilayah', 'kategori', 'metode_kirim', 'nilai_penjualan', 'persen_total', 'pesanan_unik', 'unit_terjual', 'baris_detail'];
    const total = flows.reduce((sum, flow) => sum + flow.revenue, 0);
    const csvCell = (value) => { let out = String(value ?? ''); if (/^[\s\u0000-\u001f]*[=+@-]/.test(out) || /^[\t\r\n]/.test(out)) out = "'" + out; return '"' + out.replaceAll('"', '""') + '"'; };
    const lines = [header.map(csvCell).join(',')];
    for (const flow of [...flows].sort((a, b) => b.revenue - a.revenue)) {
      lines.push([flow.path[0], flow.path[1], flow.path[2], amount(flow.revenue), percent(total ? flow.revenue / total * 100 : 0), number.format(flow.orders), number.format(flow.units), number.format(flow.details)].map(csvCell).join(','));
    }
    const blob = new Blob(['\uFEFF' + lines.join('\r\n') + '\r\n'], {type: 'text/csv;charset=utf-8'});
    const link = element('a');
    link.href = URL.createObjectURL(blob);
    link.download = 'kelompok-02-sankey-aliran-penjualan.csv';
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  }

  function resetFilters() {
    FILTERS.forEach(id => { if (id.endsWith('-measure')) $(id).value = 'revenue'; else $(id).value = ''; });
    if (state) renderSankey(state.rows, state.activeFilters);
  }

  document.addEventListener('kel02:render', event => {
    const {rows} = event.detail;
    state = {rows};
    populateOptions(rows);
    renderSankey(rows, null);
  });
  FILTERS.forEach(id => $(id).addEventListener('change', () => { if (state) renderSankey(state.rows, null); }));
  $('sankey-reset').addEventListener('click', resetFilters);
  $('sankey-export').addEventListener('click', () => {
    if (!state) return;
    const activeFilters = {category: $('sankey-category').value, region: $('sankey-region').value, ship: $('sankey-ship').value};
    exportCsv(computeFlows(state.rows, activeFilters).items);
  });
})();
