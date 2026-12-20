/* Kelompok 02 — What-if Analysis module.
   Baseline is read directly from the filtered snapshot facts (historical data).
   Scenario = Baseline × (1 + volume%) × (1 + price%).
   Scenario results are arithmetic and never written back. */
'use strict';
(() => {
  const $ = (id) => document.getElementById(id);
  const SCALE = 10000;
  const number = new Intl.NumberFormat('id-ID');
  const decimal = new Intl.NumberFormat('id-ID', {minimumFractionDigits: 2, maximumFractionDigits: 2});
  const amount = (scaled) => decimal.format(scaled / SCALE);
  const percentFmt = (value) => `${new Intl.NumberFormat('id-ID', {maximumFractionDigits: 1}).format(value)}%`;
  const element = (tag, value, className) => { const n = document.createElement(tag); if (value !== undefined) n.textContent = String(value); if (className) n.className = className; return n; };
  const svgElement = (tag, attributes = {}, value) => { const n = document.createElementNS('http://www.w3.org/2000/svg', tag); Object.entries(attributes).forEach(([key, val]) => n.setAttribute(key, String(val))); if (value !== undefined) n.textContent = String(value); return n; };
  const SLIDER_VOLUME = 'whatif-volume';
  const SLIDER_PRICE = 'whatif-price';
  const FILTERS = ['whatif-year','whatif-region','whatif-category', SLIDER_VOLUME, SLIDER_PRICE];
  let state = null;

  function currentScenario() {
    return {volume: Number($(SLIDER_VOLUME).value) / 100, price: Number($(SLIDER_PRICE).value) / 100};
  }

  function computeBaseline(rows, filters) {
    const baseline = new Map();
    for (const row of rows) {
      const category = row.category || 'Tidak diketahui';
      if (filters.year && row.year !== filters.year) continue;
      if (filters.region && (row.refs.dim_territory.territory_name || 'Tidak diketahui') !== filters.region) continue;
      if (filters.category && category !== filters.category) continue;
      let item = baseline.get(category);
      if (!item) { item = {category, revenue: 0, orders: new Set(), units: 0, details: 0}; baseline.set(category, item); }
      item.revenue += row.line_total_scaled;
      item.units += row.order_qty;
      item.details += 1;
      item.orders.add(row.sales_order_id);
    }
    return [...baseline.values()].map(item => ({...item, orders: item.orders.size}));
  }

  function applyScenario(baseline, scenario) {
    return baseline.map(item => {
      const scenarioRevenue = item.revenue * (1 + scenario.volume) * (1 + scenario.price);
      const delta = scenarioRevenue - item.revenue;
      return {...item, scenarioRevenue, delta, deltaPct: item.revenue ? delta / item.revenue * 100 : 0};
    });
  }

  function populateOptions(rows) {
    const sources = [
      {select: 'whatif-year', placeholder: 'Semua tahun', values: [...new Set(rows.map(row => row.year))].sort((a, b) => a.localeCompare(b, 'id', {numeric: true}))},
      {select: 'whatif-region', placeholder: 'Seluruh wilayah', values: [...new Set(rows.map(row => row.refs.dim_territory.territory_name || 'Tidak diketahui'))].sort((a, b) => a.localeCompare(b, 'id'))},
      {select: 'whatif-category', placeholder: 'Seluruh kategori', values: [...new Set(rows.map(row => row.category || 'Tidak diketahui'))].sort((a, b) => a.localeCompare(b, 'id'))}
    ];
    for (const source of sources) {
      const select = $(source.select);
      const old = select.value;
      select.replaceChildren(new Option(source.placeholder, ''));
      for (const value of source.values) select.add(new Option(value, value));
      if (source.values.includes(old)) select.value = old;
    }
  }

  function updateOutputs(scenario) {
    $('whatif-volume-out').textContent = `${scenario.volume > 0 ? '+' : ''}${Math.round(scenario.volume * 100)}%`;
    $('whatif-price-out').textContent = `${scenario.price > 0 ? '+' : ''}${Math.round(scenario.price * 100)}%`;
  }

  function renderKpis(baseline, scenario, items) {
    const totalBaseline = items.reduce((sum, item) => sum + item.revenue, 0);
    const totalScenario = items.reduce((sum, item) => sum + item.scenarioRevenue, 0);
    const delta = totalScenario - totalBaseline;
    const deltaPct = totalBaseline ? delta / totalBaseline * 100 : 0;
    $('whatif-baseline').textContent = amount(totalBaseline);
    $('whatif-baseline').dataset.scaled = String(totalBaseline);
    $('whatif-scenario').textContent = amount(totalScenario);
    $('whatif-scenario').dataset.scaled = String(totalScenario);
    $('whatif-delta').textContent = `${delta >= 0 ? '+' : ''}${amount(delta)}`;
    $('whatif-delta').dataset.scaled = String(delta);
    $('whatif-delta-pct').textContent = `${deltaPct >= 0 ? '+' : ''}${percentFmt(deltaPct)}`;
    $('whatif-delta-pct').dataset.value = String(deltaPct);
    return {totalBaseline, totalScenario, delta, deltaPct};
  }

  function renderChart(items, scenario) {
    const target = $('whatif-chart');
    target.replaceChildren();
    const width = 900, height = 340;
    const left = 80, right = width - 40, top = 30, bottom = height - 50;
    if (!items.length) {
      target.append(svgElement('text', {x: width / 2, y: height / 2, 'text-anchor': 'middle', fill: '#597494', 'font-size': 16}, 'Tidak ada kategori pada filter aktif.'));
      return;
    }
    const sorted = [...items].sort((a, b) => Math.max(a.revenue, a.scenarioRevenue) - Math.max(b.revenue, b.scenarioRevenue));
    const max = Math.max(1, ...sorted.flatMap(item => [item.revenue, item.scenarioRevenue]));
    const groupCount = sorted.length;
    const groupWidth = (right - left) / groupCount;
    const barWidth = Math.max(6, groupWidth * 0.32);
    const scale = (bottom - top) / max;
    target.append(svgElement('text', {x: 4, y: top + 8, 'font-size': 10, fill: '#3c6281'}, 'Nilai penjualan (satuan sumber)'));
    for (let i = 0; i <= 4; i++) {
      const value = (max * i) / 4;
      const y = bottom - (value - 0) * scale;
      target.append(svgElement('line', {x1: left, y1: y, x2: right, y2: y, stroke: '#e2ebf6', 'stroke-width': '1'}));
      target.append(svgElement('text', {x: left - 8, y: y + 4, 'text-anchor': 'end', fill: '#597494', 'font-size': '10'}, new Intl.NumberFormat('id-ID', {notation: 'compact', maximumFractionDigits: 1}).format(value / SCALE)));
    }
    target.append(svgElement('line', {x1: left, y1: bottom, x2: right, y2: bottom, stroke: '#95a9c3', 'stroke-width': '1'}));
    sorted.forEach((item, index) => {
      const baseX = left + index * groupWidth + (groupWidth - barWidth * 2 - 6) / 2;
      const baseHeight = item.revenue * scale;
      const scenarioHeight = item.scenarioRevenue * scale;
      target.append(svgElement('rect', {x: baseX, y: bottom - baseHeight, width: barWidth, height: baseHeight, fill: '#1e6fd9', rx: '3'}, `${item.category} · Baseline: ${amount(item.revenue)}`));
      target.append(svgElement('rect', {x: baseX + barWidth + 6, y: bottom - scenarioHeight, width: barWidth, height: scenarioHeight, fill: '#0e9e8c', rx: '3'}, `${item.category} · Skenario (hipotetis): ${amount(item.scenarioRevenue)}`));
      target.append(svgElement('text', {x: baseX + barWidth + 3, y: bottom + 18, 'text-anchor': 'middle', fill: '#597494', 'font-size': '10'}, item.category));
      if (scenario.volume !== 0 || scenario.price !== 0) {
        target.append(svgElement('text', {x: baseX + barWidth + 3, y: bottom - scenarioHeight - 6, 'text-anchor': 'middle', fill: '#0b7f71', 'font-size': '10'}, `${item.deltaPct >= 0 ? '+' : ''}${percentFmt(item.deltaPct)}`));
      }
    });
    target.setAttribute('aria-label', `Grafik perbandingan baseline dan skenario untuk ${sorted.length} kategori; skenario menggunakan volume ${(scenario.volume * 100).toFixed(0)}% dan harga ${(scenario.price * 100).toFixed(0)}%.`);
  }

  function renderTable(items, scenario) {
    const body = $('whatif-table');
    if (!body) return;
    body.replaceChildren();
    const fragment = document.createDocumentFragment();
    for (const item of [...items].sort((a, b) => b.revenue - a.revenue)) {
      const tr = element('tr');
      const category = element('td', item.category);
      const deltaClass = item.delta >= 0 ? 'numeric delta-up' : 'numeric delta-down';
      const cells = [
        category,
        element('td', `${amount(item.revenue)} (historis)`, 'numeric'),
        element('td', `× ${new Intl.NumberFormat('id-ID', {maximumFractionDigits: 2}).format(1 + scenario.volume)}`, 'numeric'),
        element('td', `× ${new Intl.NumberFormat('id-ID', {maximumFractionDigits: 2}).format(1 + scenario.price)}`, 'numeric'),
        element('td', `${amount(item.scenarioRevenue)} (hipotetis)`, 'numeric sim'),
        element('td', `${item.delta >= 0 ? '+' : ''}${amount(item.delta)}`, deltaClass),
        element('td', `${item.deltaPct >= 0 ? '+' : ''}${percentFmt(item.deltaPct)}`, deltaClass)
      ];
      cells.forEach(cell => tr.append(cell));
      fragment.append(tr);
    }
    if (!items.length) {
      const tr = element('tr');
      const td = element('td', 'Tidak ada kategori pada filter aktif.');
      td.colSpan = 7;
      tr.append(td);
      fragment.append(tr);
    }
    body.append(fragment);
  }

  function render() {
    if (!state) return;
    const filters = {year: $('whatif-year').value, region: $('whatif-region').value, category: $('whatif-category').value};
    const scenario = currentScenario();
    updateOutputs(scenario);
    const baseline = computeBaseline(state.rows, filters);
    const items = applyScenario(baseline, scenario);
    renderKpis(baseline, scenario, items);
    renderChart(items, scenario);
    renderTable(items, scenario);
    return items;
  }

  function exportCsv(items, scenario) {
    if (!items) return;
    const header = ['kategori', 'baseline_historis', 'faktor_volume', 'faktor_harga', 'skenario_hipotetis', 'selisih', 'selisih_persen'];
    const csvCell = (value) => { let out = String(value ?? ''); if (/^[\s\u0000-\u001f]*[=+@-]/.test(out) || /^[\t\r\n]/.test(out)) out = "'" + out; return '"' + out.replaceAll('"', '""') + '"'; };
    const lines = [
      ['catatan', 'Baseline dari snapshot publik anonim; skenario adalah hasil aritmetika dan bukan transaksi nyata.', '', '', '', '', ''].map(csvCell).join(','),
      ['parameter_volume', `${scenario.volume * 100}%`, 'parameter_harga', `${scenario.price * 100}%`, '', '', ''].map(csvCell).join(','),
      header.map(csvCell).join(',')
    ];
    for (const item of [...items].sort((a, b) => b.revenue - a.revenue)) {
      lines.push([item.category, amount(item.revenue), new Intl.NumberFormat('id-ID', {maximumFractionDigits: 2}).format(1 + scenario.volume), new Intl.NumberFormat('id-ID', {maximumFractionDigits: 2}).format(1 + scenario.price), amount(item.scenarioRevenue), amount(item.delta), `${item.deltaPct >= 0 ? '+' : ''}${percentFmt(item.deltaPct)}`].map(csvCell).join(','));
    }
    const blob = new Blob(['\uFEFF' + lines.join('\r\n') + '\r\n'], {type: 'text/csv;charset=utf-8'});
    const link = element('a');
    link.href = URL.createObjectURL(blob);
    link.download = 'kelompok-02-whatif-skenario.csv';
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  }

  document.addEventListener('kel02:render', event => {
    state = {rows: event.detail.rows};
    populateOptions(state.rows);
    render();
  });
  FILTERS.forEach(id => {
    const node = $(id);
    if (!node) return;
    node.addEventListener('input', render);
    node.addEventListener('change', render);
  });
  $('whatif-reset').addEventListener('click', () => {
    $(SLIDER_VOLUME).value = 0;
    $(SLIDER_PRICE).value = 0;
    ['whatif-year','whatif-region','whatif-category'].forEach(id => { $(id).value = ''; });
    render();
  });
  $('whatif-export').addEventListener('click', () => exportCsv(render(), currentScenario()));
})();
