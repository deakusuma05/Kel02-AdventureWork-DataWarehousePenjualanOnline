/* Kelompok 02 — client aggregation of all source fact rows. No transaction samples. */
'use strict';
(() => {
  const SNAPSHOT_URL = 'assets/data/snapshot-anonymized.json';
  const LIVE_URL = 'api/dashboard.php';
  const ORDERS_URL = 'api/orders.php';
  const LIVE_TIMEOUT_MS = 8000;
  const SCALE = 10000;
  const $ = (id) => document.getElementById(id);
  const number = new Intl.NumberFormat('id-ID');
  const decimal = new Intl.NumberFormat('id-ID', {minimumFractionDigits: 2, maximumFractionDigits: 2});
  const percent = (value) => `${new Intl.NumberFormat('id-ID', {maximumFractionDigits: 1}).format(value)}%`;
  const amount = (scaled) => decimal.format(scaled / SCALE);
  const text = (id, value) => { $(id).textContent = String(value); };
  const element = (tag, value, className) => { const n = document.createElement(tag); if (value !== undefined) n.textContent = String(value); if (className) n.className = className; return n; };
  const svgElement = (tag, attributes = {}, value) => { const n = document.createElementNS('http://www.w3.org/2000/svg', tag); Object.entries(attributes).forEach(([key, val]) => n.setAttribute(key, String(val))); if (value !== undefined) n.textContent = String(value); return n; };
  const names = {overview:'Ringkasan Penjualan', product:'Produk dan Pelanggan', market:'Wilayah dan Promosi', operations:'Kurs dan Pengiriman', sankey:'Alur Penjualan (Sankey)', whatif:'What-if Analysis', orders:'Daftar Pesanan', olap:'Jelajahi Data (OLAP)', audit:'Pemeriksaan Data'};
  const dimensions = [['dim_tanggal','tanggal_key'],['dim_product','product_key'],['dim_customer','customer_key'],['dim_territory','territory_key'],['dim_promotion','promotion_key'],['dim_currency','currency_key'],['dim_ship_method','ship_method_key']];
  const state = {data:null,mode:null,rows:[],filtered:[],groups:null,view:'overview',path:[],selected:null,customerPage:0,olapPage:0,request:0};
  const orders = {request:0, controller:null, page:1, pageSize:25, sig:'', items:[], total:0, pages:1, timer:null};
  const emit = (detail) => document.dispatchEvent(new CustomEvent('kel02:render', {detail}));
  const EMPTY = 'Tidak ada data untuk pilihan ini.';
  let controller;
  function empty(parent) { parent.replaceChildren(element('p', EMPTY, 'empty-state')); }
  function measureValue(group, measure) { return measure === 'orders' ? group.orders.size : measure === 'units' ? group.units : group.revenue; }
  function newGroup(label, id, row) { return {label:String(label ?? 'Tidak diketahui'), id:String(id), row, revenue:0, units:0, details:0, orders:new Set()}; }
  function add(map, id, label, row) { const key = String(id); let item = map.get(key); if (!item) { item = newGroup(label,key,row); map.set(key,item); } item.revenue += row.line_total_scaled; item.units += row.order_qty; item.details++; item.orders.add(row.sales_order_id); return item; }
  function ranked(map, measure='revenue') { return [...map.values()].sort((a,b) => measureValue(b,measure) - measureValue(a,measure) || a.label.localeCompare(b.label)); }
  function anonymizeCustomers(payload) {
    // Defence in depth: the PHP API already pseudonymises dim_customer on the
    // server (Pelanggan 00001.. and 700001..). Re-applying the same mapping is
    // idempotent and also protects older API builds or cached payloads.
    const dim = payload && payload.dimensions && payload.dimensions.dim_customer;
    if (!dim || typeof dim !== 'object') return payload;
    const keys = Object.keys(dim).filter(key => key !== '-1' && Number(dim[key] && dim[key].customer_id) > 0)
      .sort((a, b) => Number(a) - Number(b));
    keys.forEach((key, index) => {
      const row = dim[key];
      row.customer_name = `Pelanggan ${String(index + 1).padStart(5, '0')}`;
      row.customer_id = 700000 + index + 1;
      delete row.account_number;
    });
    return payload;
  }
  function validate(payload) {
    if (!payload || payload.schema_version !== 1 || payload.meta?.money_scale !== SCALE || !Array.isArray(payload.fact_columns) || !Array.isArray(payload.facts) || !payload.dimensions) throw new Error('Format snapshot tidak sesuai kontrak data.');
    const required = ['sales_detail_key','sales_order_id','order_qty','line_total_scaled','unit_price_scaled','unit_price_discount_scaled',...dimensions.map(([,key])=>key)];
    if (new Set(payload.fact_columns).size !== payload.fact_columns.length || required.some(key=>!payload.fact_columns.includes(key))) throw new Error('Kolom fakta wajib tidak lengkap.');
    for (const [table] of dimensions) if (!payload.dimensions[table] || typeof payload.dimensions[table] !== 'object') throw new Error('Referensi dimensi tidak lengkap.');
    let total = 0; const seenDetails = new Set();
    const rows = payload.facts.map(values => {
      if (!Array.isArray(values) || values.length !== payload.fact_columns.length || values.some(value=>!Number.isSafeInteger(value))) throw new Error('Nilai fakta bukan integer yang aman.');
      const row = Object.fromEntries(payload.fact_columns.map((key,index)=>[key,values[index]]));
      if (seenDetails.has(row.sales_detail_key)) throw new Error('Ada identitas detail transaksi yang duplikat.');
      seenDetails.add(row.sales_detail_key); total += row.line_total_scaled;
      row.refs = {}; row.missing = []; row.unknown = [];
      for (const [table,key] of dimensions) { const dim = payload.dimensions[table][row[key]]; row.refs[table] = dim || {}; if (!dim) row.missing.push(table); else if (row[key] === -1 || Number(dim[({dim_product:'product_id',dim_customer:'customer_id',dim_territory:'territory_id',dim_promotion:'special_offer_id',dim_currency:'currency_rate_id',dim_ship_method:'ship_method_id'})[table]]) === -1) row.unknown.push(table); }
      const d=row.refs.dim_tanggal, p=row.refs.dim_product, c=row.refs.dim_customer, t=row.refs.dim_territory, currency=row.refs.dim_currency;
      row.date = d.tanggal || 'Tidak diketahui'; row.year = d.tahun == null ? 'Tidak diketahui' : String(d.tahun); row.month = d.tanggal ? String(d.tanggal).slice(0,7) : 'Tidak diketahui';
      row.category=p.category_name || 'Tidak diketahui'; row.territory=t.territory_name || 'Tidak diketahui'; row.customerId = c.customer_id > 0 ? String(c.customer_id) : null;
      row.hasRate = Number(currency.currency_rate_id) > 0; row.currency = row.hasRate ? (currency.to_currency_code || 'Kode tujuan tidak diketahui') : 'Tanpa referensi kurs';
      return row;
    });
    if (!Number.isSafeInteger(total)) throw new Error('Total penjualan melebihi ketelitian integer browser.');
    if (payload.meta?.metrics && (payload.meta.metrics.details !== rows.length || payload.meta.metrics.revenue_scaled !== total)) throw new Error('Metrik snapshot tidak cocok dengan jumlah baris atau penjualan.');
    return rows;
  }
  function populateFilters() {
    const lists = [['year-filter','Semua tahun',r=>r.year],['region-filter','Seluruh wilayah',r=>r.territory],['category-filter','Seluruh kategori',r=>r.category]];
    for (const [id,label,get] of lists) { const select=$(id); const old=select.value; select.replaceChildren(new Option(label,'')); [...new Set(state.rows.map(get))].sort((a,b)=>a.localeCompare(b,undefined,{numeric:true})).forEach(value=>select.add(new Option(value,value))); if ([...select.options].some(option=>option.value===old)) select.value=old; }
  }
  function summarize(rows) {
    const g={orders:new Set(),customers:new Set(),details:new Set(),withRate:new Set(),withoutRate:new Set(),revenue:0,units:0,discountRows:0,estimatedDiscount:0,taggedRevenue:0,missing:0,unknown:0,missingBy:new Map(),unknownBy:new Map()};
    for (const key of ['months','products','categories','customersMap','territories','regions','promotions','currencies','ships']) g[key]=new Map();
    for (const row of rows) {
      const {dim_product:p,dim_customer:c,dim_territory:t,dim_promotion:promo,dim_ship_method:ship}=row.refs;
      g.orders.add(row.sales_order_id); g.details.add(row.sales_detail_key); if (row.customerId) g.customers.add(row.customerId); g.revenue+=row.line_total_scaled; g.units+=row.order_qty;
      (row.hasRate?g.withRate:g.withoutRate).add(row.sales_order_id); if(row.unit_price_discount_scaled>0)g.discountRows++;
      const rate=Number(promo.discount_pct)||0; g.estimatedDiscount+=row.line_total_scaled*rate; if(rate>0)g.taggedRevenue+=row.line_total_scaled;
      if(row.missing.length)g.missing++; if(row.unknown.length)g.unknown++;
      row.missing.forEach(key=>g.missingBy.set(key,(g.missingBy.get(key)||0)+1)); row.unknown.forEach(key=>g.unknownBy.set(key,(g.unknownBy.get(key)||0)+1));
      add(g.months,row.month,row.month,row); add(g.products,p.product_id ?? row.product_key,p.product_name || 'Produk tidak diketahui',row); add(g.categories,row.category,row.category,row);
      add(g.customersMap,row.customerId || 'unknown',`${c.customer_name || 'Tidak diketahui'} · ${row.customerId || 'Unknown'}`,row);
      add(g.territories,t.territory_id ?? row.territory_key,row.territory,row); add(g.regions,t.territory_group || 'Tidak diketahui',t.territory_group || 'Tidak diketahui',row);
      add(g.promotions,promo.special_offer_id ?? row.promotion_key,promo.description || 'Promosi tidak diketahui',row);
      add(g.currencies,row.currency,row.currency,row); add(g.ships,ship.ship_method_id ?? row.ship_method_key,ship.ship_method_name || 'Metode tidak diketahui',row);
    }
    return g;
  }
  function renderBars(id,groups,total,measure='revenue',limit=10) {
    const parent=$(id);parent.replaceChildren(); const sorted=ranked(groups,measure); if(!sorted.length){empty(parent);return;}
    const largest=measureValue(sorted[0],measure)||1;
    for(const item of sorted.slice(0,limit)) { const value=measureValue(item,measure);const wrap=element('div',undefined,'bar-item');const top=element('div',undefined,'bar-top');top.append(element('span',item.label),element('strong',measure==='revenue'?amount(value):number.format(value)));const track=element('div',undefined,'bar-track');const fill=element('div',undefined,'bar-fill');fill.style.width=`${Math.max(0,value/largest*100)}%`;track.append(fill);const meta=element('div',undefined,'bar-meta');meta.append(element('span',percent(total?value/total*100:0)),element('span',`${number.format(item.units)} unit · ${number.format(item.orders.size)} pesanan`));wrap.append(top,track,meta);parent.append(wrap); }
  }
  function renderMix(id,groups) { const parent=$(id);parent.replaceChildren(); if(!groups.size){empty(parent);return;}for(const item of ranked(groups)){const wrap=element('div',undefined,'mix-item'),left=element('div'),right=element('div');left.append(element('b',item.label),element('small',`${number.format(item.orders.size)} pesanan`));right.append(element('strong',amount(item.revenue)),element('small',`${number.format(item.units)} unit`));wrap.append(left,right);parent.append(wrap);} }
  function tableRows(id,rows) { const body=$(id);body.replaceChildren(); if(!rows.length){const tr=element('tr'),td=element('td',EMPTY);td.colSpan=body.closest('table').querySelectorAll('thead th').length;tr.append(td);body.append(tr);return;}const fragment=document.createDocumentFragment();for(const row of rows){const tr=element('tr');row.forEach((value,i)=>tr.append(element('td',value,i>=2?'numeric':undefined)));fragment.append(tr);}body.append(fragment); }
  function renderTrend(g) {
    const chart = $('sales-chart');chart.replaceChildren();
    const months=[...g.months.values()].sort((a,b)=>a.id.localeCompare(b.id));
    text('trend-months',number.format(months.length));
    let detail=$('trend-data');
    if(!detail){
      detail=element('details',undefined,'trend-table');detail.id='trend-data';
      detail.append(element('summary','Buka angka penjualan & unit per bulan'));
      const wrap=element('div',undefined,'table-scroller'),table=element('table'),head=element('thead'),tr=element('tr');
      ['Bulan','Nilai penjualan','Pesanan unik','Unit'].forEach(name=>tr.append(element('th',name)));
      head.append(tr);const body=element('tbody');body.id='trend-table';table.append(head,body);wrap.append(table);detail.append(wrap);chart.parentElement.after(detail);
    }
    tableRows('trend-table',months.map(m=>[m.label,amount(m.revenue),number.format(m.orders.size),number.format(m.units)]));
    if(!months.length){ chart.append(svgElement('text',{x:480,y:154,'text-anchor':'middle',fill:'#617da1','font-size':16},EMPTY));text('trend-peak','Puncak penjualan: —');text('trend-total-qty','0 unit');return; }
    const maxSales=Math.max(1,...months.map(m=>m.revenue)),maxUnit=Math.max(1,...months.map(m=>m.units));
    const left=85,right=875,top=26,bottom=250;
    const priceAxis=n=>new Intl.NumberFormat('id-ID',{notation:'compact',maximumFractionDigits:1}).format(n/SCALE);
    const unitAxis=n=>new Intl.NumberFormat('id-ID',{notation:'compact',maximumFractionDigits:1}).format(n);
    for(let n=0;n<=4;n++){
      const y=bottom-(bottom-top)*n/4;
      chart.append(svgElement('line',{x1:left,y1:y,x2:right,y2:y,stroke:'#e1eaf8','stroke-width':1}));
      chart.append(svgElement('text',{x:left-12,y:y+4,'text-anchor':'end',fill:'#66809f','font-size':11},priceAxis(maxSales*n/4)));
      chart.append(svgElement('text',{x:right+12,y:y+4,'text-anchor':'start',fill:'#6989b8','font-size':11},unitAxis(maxUnit*n/4)+' u'));
    }
    const x=i=>months.length===1?(left+right)/2:left+i*(right-left)/(months.length-1);
    const sales=months.map((m,i)=>[x(i),bottom-m.revenue/maxSales*(bottom-top)]);
    const units=months.map((m,i)=>[x(i),bottom-m.units/maxUnit*(bottom-top)]);
    chart.append(svgElement('polygon',{points:`${sales[0][0]},${bottom} ${sales.map(v=>v.join(',')).join(' ')} ${sales.at(-1)[0]},${bottom}`,fill:'#eaf2ff'}));
    chart.append(svgElement('polyline',{points:sales.map(v=>v.join(',')).join(' '),fill:'none',stroke:'#2478fa','stroke-width':3.6,'stroke-linejoin':'round','stroke-linecap':'round'}));
    chart.append(svgElement('polyline',{points:units.map(v=>v.join(',')).join(' '),fill:'none',stroke:'#6398ff','stroke-width':2.8,'stroke-dasharray':'7 6','stroke-linejoin':'round','stroke-linecap':'round'}));
    const peak=months.reduce((a,b)=>b.revenue>a.revenue?b:a,months[0]);
    text('trend-peak',`Puncak penjualan: ${peak.label} · ${amount(peak.revenue)}`);
    text('trend-total-qty',`${number.format(g.units)} unit terjual pada filter aktif`);
    for(const [i,m] of months.entries()){
      const [sx,sy]=sales[i];const [ux,uy]=units[i];
      const dot=svgElement('circle',{cx:sx,cy:sy,r:m.id===peak.id?5.2:3,fill:'#fff',stroke:'#2478fa','stroke-width':2,tabindex:0,'aria-label':`${m.label}: nilai ${amount(m.revenue)}, ${number.format(m.units)} unit`});
      dot.append(svgElement('title',{},`${m.label} · Nilai ${amount(m.revenue)} · ${number.format(m.units)} unit · ${number.format(m.orders.size)} pesanan`));chart.append(dot);
      if(i%Math.max(1,Math.ceil(months.length/7))===0 || (i===months.length-1 && i%Math.max(1,Math.ceil(months.length/7))>=Math.max(2,Math.ceil(Math.ceil(months.length/7)/2)))){
        const label=m.label.slice(0,7);chart.append(svgElement('text',{x:sx,y:285,'text-anchor':'middle',fill:'#607b9f','font-size':11},label));
      }
      const unitTip=svgElement('circle',{cx:ux,cy:uy,r:2.2,fill:'#6398ff',tabindex:0,'aria-label':`${m.label}: ${number.format(m.units)} unit`});
      unitTip.append(svgElement('title',{},`${m.label}: ${number.format(m.units)} unit (sumbu kanan)`));chart.append(unitTip);
    }
    chart.setAttribute('aria-label',`Grafik dua metrik: nilai penjualan dan unit terjual selama ${months.length} bulan. Data lengkap tersedia pada tabel di bawahnya.`);
  }
  function renderCustomers() {
    if(!state.groups)return;const query=$('customer-search').value.trim().toLocaleLowerCase('id');const items=ranked(state.groups.customersMap).filter(item=>item.label.toLocaleLowerCase('id').includes(query));
    const pages=Math.max(1,Math.ceil(items.length/25));state.customerPage=Math.min(state.customerPage,pages-1);const start=state.customerPage*25;
    tableRows('customers-table',items.slice(start,start+25).map((item,i)=>[number.format(start+i+1),item.label,number.format(item.orders.size),amount(item.revenue)]));
    text('customer-search-count',`${number.format(items.length)} pelanggan cocok · pencarian mencakup seluruh hasil filter`);
    let pagination=$('customer-pagination');if(!pagination){pagination=element('div',undefined,'customer-pagination');pagination.id='customer-pagination';const prev=element('button','Sebelumnya');prev.id='customer-prev';prev.type='button';const info=element('span');info.id='customer-page-info';const next=element('button','Berikutnya');next.id='customer-next';next.type='button';prev.addEventListener('click',()=>{state.customerPage--;renderCustomers();});next.addEventListener('click',()=>{state.customerPage++;renderCustomers();});pagination.append(prev,info,next);$('customers-table').closest('.table-scroller').after(pagination);}
    $('customer-prev').disabled=state.customerPage===0;$('customer-next').disabled=state.customerPage>=pages-1;text('customer-page-info',`Halaman ${state.customerPage+1} dari ${pages} · 25 pelanggan per halaman`);
  }
  const hierarchy = {
    time:[['Tahun',r=>r.year],['Kuartal',r=>`${r.year} · Q${r.refs.dim_tanggal.kuartal ?? '?'}`],['Bulan',r=>r.month],['Tanggal',r=>r.date]],
    product:[['Kategori',r=>r.category],['Subkategori',r=>r.refs.dim_product.subcategory_name||'Tidak diketahui'],['Produk',r=>`${r.refs.dim_product.product_name||'Tidak diketahui'} · ${r.refs.dim_product.product_id??r.product_key}`]],
    geo:[['Grup wilayah',r=>r.refs.dim_territory.territory_group||'Tidak diketahui'],['Negara',r=>r.refs.dim_territory.country_code||'Tidak diketahui'],['Wilayah',r=>r.territory]],
    customer:[['Tipe pelanggan',r=>r.refs.dim_customer.customer_type||'Tidak diketahui'],['Pelanggan',r=>`${r.refs.dim_customer.customer_name||'Tidak diketahui'} · ${r.customerId||'Unknown'}`]],
    promo:[['Tipe promosi',r=>r.refs.dim_promotion.type||'Tidak diketahui'],['Program',r=>r.refs.dim_promotion.description||'Tidak diketahui']],
    currency:[['Referensi kurs',r=>r.hasRate?'Dengan referensi kurs':'Tanpa referensi kurs'],['Kode tujuan',r=>r.currency]],
    ship:[['Metode kirim',r=>r.refs.dim_ship_method.ship_method_name||'Tidak diketahui']]
  };
  function renderOlap() {
    if (!state.groups) return;
    const levels=hierarchy[$('olap-hierarchy').value],depth=state.path.length,measure=$('olap-measure').value;
    const rows=state.filtered.filter(row=>state.path.every((member,i)=>levels[i][1](row)===member));
    const groups=new Map(); rows.forEach(row=>{const label=levels[depth][1](row);add(groups,label,label,row);});
    const query=$('olap-search').value.trim().toLocaleLowerCase('id');
    const full=ranked(groups,measure);
    const items=full.filter(item=>item.label.toLocaleLowerCase('id').includes(query));
    if (!full.some(item=>item.id===state.selected)) state.selected=null;
    const pageSize=60,pages=Math.max(1,Math.ceil(items.length/pageSize));
    state.olapPage=Math.max(0,Math.min(state.olapPage,pages-1));
    const visible=items.slice(state.olapPage*pageSize,(state.olapPage+1)*pageSize);
    const parent=$('olap-bars');parent.replaceChildren();
    const crumb=$('drill-steps');crumb.replaceChildren(element('span','Semua data'),...state.path.map(value=>element('span',value)),element('span',levels[depth][0]));
    const max=items.length?measureValue(items[0],measure)||1:1;
    if(!items.length)empty(parent);
    const fragment=document.createDocumentFragment();
    for(const item of visible){
      const button=element('button',undefined,'olap-member');button.type='button';button.dataset.member=item.id;
      button.setAttribute('aria-pressed',String(state.selected===item.id));button.classList.toggle('selected',state.selected===item.id);
      const top=element('span',undefined,'bar-top');top.append(element('span',item.label),element('strong',measure==='revenue'?amount(item.revenue):number.format(measureValue(item,measure))));
      const track=element('span',undefined,'bar-track');track.style.display='block';
      const fill=element('span',undefined,'bar-fill');fill.style.display='block';fill.style.width=`${Math.max(0,measureValue(item,measure)/max*100)}%`;
      track.append(fill);button.append(top,track);
      button.addEventListener('click',()=>{state.selected=item.id;parent.querySelectorAll('.olap-member').forEach(member=>{const selected=member.dataset.member===item.id;member.classList.toggle('selected',selected);member.setAttribute('aria-pressed',String(selected));});$('drill-next').disabled=depth>=levels.length-1;text('olap-note',`${levels[depth][0]} dipilih: ${item.label}. ${depth<levels.length-1?'Tekan Drill down untuk melihat rinciannya.':'Ini tingkat paling rinci.'}`);});
      fragment.append(button);
    }
    parent.append(fragment);
    $('olap-prev').disabled=state.olapPage===0;$('olap-next').disabled=state.olapPage>=pages-1;
    text('olap-page-info',`Halaman ${state.olapPage+1} dari ${pages} · maks. ${pageSize} anggota`);
    text('olap-result-count',`${number.format(items.length)} dari ${number.format(full.length)} anggota cocok`);
    $('drill-back').disabled=depth===0;$('drill-next').disabled=depth>=levels.length-1||state.selected===null;
    text('olap-note',`${number.format(rows.length)} detail · ${number.format(full.length)} anggota · ${levels[depth][0]}. ${depth<levels.length-1?'Pilih anggota lalu tekan Drill down.':'Tingkat paling rinci.'} Pesanan unik dihitung per kelompok; jangan menjumlahkannya lintas kelompok.`);
  }

  function setSource(mode) {
    const labels = {live: 'LIVE MYSQL', snapshot: 'SNAPSHOT FALLBACK', auth: 'AUTHENTICATION REQUIRED', unavailable: 'SERVICE UNAVAILABLE'};
    const label = labels[mode] || labels.unavailable;
    const meta = (state.data && state.data.meta) || {};
    const rows = state.rows || [];
    const chip = $('mode-chip');
    text('status-text', label);
    text('sidebar-source', `SUMBER: ${label}`);
    text('source-title', label);
    if (mode === 'unavailable') {
      text('source-description', 'Data live dan snapshot publik tidak dapat dimuat.');
      text('hero-source', label);
      text('footer-source', label);
      text('source-file', 'Sumber tidak tersedia');
      if (chip) chip.textContent = label;
      return;
    }
    const dates = rows.map(row => row.date).filter(value => /^\d{4}-\d{2}-\d{2}$/.test(value)).sort();
    const metaFirst = meta.dataset_first_date || meta.metrics?.first_date || '';
    const metaLast = meta.dataset_last_date || meta.metrics?.last_date || '';
    const first = /^\d{4}-\d{2}-\d{2}$/.test(metaFirst) ? metaFirst : (dates[0] || '—');
    const last = /^\d{4}-\d{2}-\d{2}$/.test(metaLast) ? metaLast : (dates.at(-1) || '—');
    const range = first === '—' || last === '—' ? 'tanggal dataset tidak diketahui' : `${first} s.d. ${last}`;
    const sourceName = meta.source_file || (mode === 'live' ? 'Data Warehouse MySQL lokal' : 'Data Warehouse lokal');
    const rangeTitle = mode === 'live' ? `LIVE MYSQL · ${range}` : mode === 'snapshot' ? `SNAPSHOT FALLBACK · ${range}` : `AUTHENTICATION REQUIRED · SNAPSHOT FALLBACK · ${range}`;
    text('source-description', mode === 'auth'
      ? `API live memerlukan autentikasi · menampilkan snapshot: ${sourceName} · dataset ${range}`
      : `${sourceName} · dataset ${range} · relasi melalui surrogate key`);
    text('hero-source', rangeTitle);
    text('footer-source', rangeTitle);
    text('source-file', `Sumber: ${sourceName} · dataset ${range}`);
    if (chip) chip.textContent = rangeTitle;
    text('hero-months', `${number.format(new Set(rows.map(row => row.month)).size)} bulan transaksi`);
    const years = [...new Set(rows.map(row => row.year))].sort();
    text('top-period', `PERIODE DATA · ${years[0] || '—'}–${years.at(-1) || '—'}`);
    text('audit-source-notes', Array.isArray(meta.notes) ? meta.notes.join(' ') : 'Catatan sumber tidak tersedia.');
  }
  function resetOrders() {
    orders.request++;
    orders.page = 1; orders.items = []; orders.total = 0; orders.pages = 1;
    if (orders.controller) { orders.controller.abort(); orders.controller = null; }
    if (orders.timer) { clearTimeout(orders.timer); orders.timer = null; }
    const body = $('orders-table');
    if (body) body.replaceChildren();
    if ($('orders-total')) text('orders-total', '—');
    if ($('orders-page-info')) text('orders-page-info', '—');
    if ($('orders-prev')) $('orders-prev').disabled = true;
    if ($('orders-next')) $('orders-next').disabled = true;
    if ($('orders-status')) text('orders-status', 'Pilih filter global lalu buka halaman ini untuk memuat daftar pesanan dari MySQL live.');
  }
  function openOrderItems(orderId) {
    if (!window.K02 || !window.K02.shell || !window.K02.shell.openOrderDrawer) return;
    const idNum = Number(orderId);
    const items = state.rows
      .filter((r) => Number(r.sales_order_id) === idNum)
      .map((r) => {
        const p = r.refs.dim_product || {};
        const c = r.refs.dim_customer || {};
        const t = r.refs.dim_territory || {};
        const pr = r.refs.dim_promotion || {};
        const sh = r.refs.dim_ship_method || {};
        return {
          date: r.date,
          customerLabel: `${c.customer_name || 'Pelanggan Anonim'} (#${r.customerId || 'Unknown'})`,
          territory: r.territory,
          regionGroup: t.territory_group || '—',
          currency: r.currency,
          shipMethod: sh.ship_method_name || '—',
          product: p.product_name || 'Produk tidak diketahui',
          category: r.category,
          qty: r.order_qty,
          unitPrice: r.unit_price_scaled,
          lineTotal: r.line_total_scaled,
          promo: pr.description || 'No Discount'
        };
      });
    window.K02.shell.openOrderDrawer(orderId, items);
  }
  function renderOrderRows(rows) {
    const body = $('orders-table'); body.replaceChildren();
    if (!rows.length) { const tr = element('tr'), td = element('td', EMPTY); td.colSpan = 6; tr.append(td); body.append(tr); return; }
    const fragment = document.createDocumentFragment();
    for (const row of rows) {
      const tr = element('tr', undefined, 'order-clickable');
      tr.dataset.orderId = String(row[1]);
      tr.title = `Klik untuk membuka rincian item pesanan #${row[1]}`;
      row.forEach((value, index) => tr.append(element('td', value, index === 0 || index >= 3 ? 'numeric' : undefined)));
      tr.addEventListener('click', () => openOrderItems(row[1]));
      fragment.append(tr);
    }
    body.append(fragment);
  }
  function ordersParams() {
    const params = new URLSearchParams();
    const q = ($('orders-search').value || '').replace(/[^0-9]/g, '').slice(0, 20);
    if (q) params.set('q', q);
    params.set('page', String(orders.page));
    params.set('page_size', String(orders.pageSize));
    const year = $('year-filter').value, region = $('region-filter').value, category = $('category-filter').value;
    if (year) params.set('year', year);
    if (region) params.set('region', region);
    if (category) params.set('category', category);
    return params;
  }
  function loadSnapshotOrders() {
    const q = ($('orders-search').value || '').replace(/[^0-9]/g, '').slice(0, 20);
    const map = new Map();
    for (const r of state.filtered) {
      const idStr = String(r.sales_order_id);
      if (q && !idStr.includes(q)) continue;
      let o = map.get(r.sales_order_id);
      if (!o) {
        o = { id: r.sales_order_id, date: r.date, details: 0, units: 0, revenue_scaled: 0 };
        map.set(r.sales_order_id, o);
      }
      o.details += 1;
      o.units += r.order_qty;
      o.revenue_scaled += r.line_total_scaled;
    }
    const all = [...map.values()].sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id);
    orders.total = all.length;
    orders.pages = Math.max(1, Math.ceil(all.length / orders.pageSize));
    orders.page = Math.max(1, Math.min(orders.page, orders.pages));
    const start = (orders.page - 1) * orders.pageSize;
    orders.items = all.slice(start, start + orders.pageSize);
    renderOrderRows(orders.items.map((order, index) => [
      number.format(start + index + 1),
      String(order.id),
      String(order.date),
      number.format(order.details),
      number.format(order.units),
      amount(order.revenue_scaled)
    ]));
    text('orders-total', number.format(orders.total));
    text('orders-page-info', `Halaman ${number.format(orders.page)} dari ${number.format(orders.pages)} · ${number.format(orders.total)} pesanan cocok · ${orders.pageSize} per halaman`);
    $('orders-prev').disabled = orders.page <= 1;
    $('orders-next').disabled = orders.page >= orders.pages;
    if ($('orders-source-note')) text('orders-source-note', 'Snapshot anonim · non-PII · klik baris untuk detail');
    text('orders-status', `${q ? `Pencarian nomor pesanan ${q}` : 'Seluruh pesanan terfilter'} · mode SNAPSHOT ANONIM (non-PII). Klik baris pesanan untuk rincian produk.`);
  }
  async function loadOrders() {
    const request = ++orders.request;
    if (orders.controller) orders.controller.abort();
    orders.controller = new AbortController();
    if (state.mode === 'snapshot') {
      loadSnapshotOrders();
      return;
    }
    if (state.mode !== 'live') {
      orders.items = []; orders.total = 0; orders.pages = 1;
      renderOrderRows([]);
      text('orders-total', '—'); text('orders-page-info', '—');
      $('orders-prev').disabled = true; $('orders-next').disabled = true;
      text('orders-status', state.mode === 'auth'
        ? 'AUTHENTICATION REQUIRED — daftar pesanan memerlukan sesi terautentikasi dan API MySQL live.'
        : 'SERVICE UNAVAILABLE — daftar pesanan tidak tersedia karena sumber data belum termuat.');
      return;
    }
    const params = ordersParams();
    text('orders-status', 'Memuat daftar pesanan dari MySQL live…');
    const timer = setTimeout(() => { if (orders.controller) orders.controller.abort(); }, 15000);
    try {
      const response = await fetch(`${ORDERS_URL}?${params.toString()}`, {cache: 'no-store', credentials: 'same-origin', headers: {Accept: 'application/json'}, signal: orders.controller.signal});
      if (request !== orders.request) return;
      if (!response.ok) {
        renderOrderRows([]);
        text('orders-total', '—'); text('orders-page-info', '—');
        $('orders-prev').disabled = true; $('orders-next').disabled = true;
        text('orders-status', (response.status === 401 || response.status === 403)
          ? 'AUTHENTICATION REQUIRED — sesi tidak diizinkan memuat daftar pesanan.'
          : `SERVICE UNAVAILABLE — API daftar pesanan merespons HTTP ${response.status}.`);
        return;
      }
      const payload = await response.json();
      if (request !== orders.request) return;
      if (!payload || !Array.isArray(payload.orders) || !Number.isSafeInteger(payload.total) || !Number.isSafeInteger(payload.pages) || !Number.isSafeInteger(payload.page)) throw new Error('Format respons daftar pesanan tidak sesuai.');
      const valid = payload.orders.every(order => order && Number.isSafeInteger(order.id) && Number.isSafeInteger(order.details) && Number.isSafeInteger(order.units) && Number.isSafeInteger(order.revenue_scaled) && /^\d{4}-\d{2}-\d{2}$/.test(String(order.date)));
      if (!valid) throw new Error('Baris daftar pesanan tidak valid.');
      orders.items = payload.orders; orders.total = payload.total; orders.pages = Math.max(1, payload.pages); orders.page = Math.max(1, payload.page);
      const start = (orders.page - 1) * orders.pageSize;
      renderOrderRows(orders.items.map((order, index) => [number.format(start + index + 1), String(order.id), String(order.date), number.format(order.details), number.format(order.units), amount(order.revenue_scaled)]));
      text('orders-total', number.format(orders.total));
      text('orders-page-info', `Halaman ${number.format(orders.page)} dari ${number.format(orders.pages)} · ${number.format(orders.total)} pesanan cocok · ${orders.pageSize} per halaman`);
      $('orders-prev').disabled = orders.page <= 1;
      $('orders-next').disabled = orders.page >= orders.pages;
      const searched = params.get('q');
      text('orders-status', `${searched ? `Pencarian nomor pesanan ${searched}` : 'Semua pesanan'} · filter global diterapkan · hanya kolom non-pelanggan yang ditampilkan.`);
    } catch (error) {
      if (request !== orders.request) return;
      if (error.name === 'AbortError') { text('orders-status', 'SERVICE UNAVAILABLE — pemuatan daftar pesanan melewati batas waktu atau dibatalkan.'); return; }
      renderOrderRows([]);
      text('orders-total', '—'); text('orders-page-info', '—');
      $('orders-prev').disabled = true; $('orders-next').disabled = true;
      text('orders-status', `SERVICE UNAVAILABLE — daftar pesanan gagal dimuat: ${error.message || 'kesalahan tidak diketahui'}.`);
    } finally {
      clearTimeout(timer);
    }
  }
  function render() {
    const g=state.groups;const orders=g.orders.size;
    text('kpi-revenue',amount(g.revenue));$('kpi-revenue').dataset.scaled=String(g.revenue);text('kpi-orders',number.format(orders));$('kpi-orders').dataset.value=String(orders);text('kpi-customers',number.format(g.customers.size));$('kpi-customers').dataset.value=String(g.customers.size);text('kpi-aov',amount(orders?g.revenue/orders:0));text('kpi-units-foot',number.format(g.units));text('kpi-orders-per-customer',(g.customers.size?orders/g.customers.size:0).toLocaleString('id-ID',{minimumFractionDigits:2,maximumFractionDigits:2}));text('kpi-discount-estimate',amount(g.estimatedDiscount));text('kpi-promo-details',number.format(state.filtered.filter(r=>Number(r.refs.dim_promotion.discount_pct)>0).length));
    const dates=state.filtered.map(row=>row.date).filter(value=>/^\d{4}-\d{2}-\d{2}$/.test(value)).sort();text('date-range',dates.length?`${dates[0]} — ${dates.at(-1)}`:EMPTY);
    renderTrend(g);renderBars('overview-categories',g.categories,g.revenue);renderBars('overview-territories',g.territories,g.revenue,'revenue',5);renderBars('product-bars',g.products,g.revenue,'revenue',10);renderMix('category-mix',g.categories);
    text('products-units',number.format(g.units));$('products-units').dataset.value=String(g.units);text('products-category-count',g.categories.size);text('products-leading',ranked(g.products)[0]?.label||'—');renderCustomers();
    renderBars('market-territories',g.territories,g.revenue);renderMix('region-mix',g.regions);text('tagged-sales',amount(g.taggedRevenue));text('promo-estimate',amount(g.estimatedDiscount));text('vip-count',number.format([...g.customersMap.values()].filter(item=>item.id!=='unknown'&&item.revenue>10000*SCALE).length));text('repeat-count',number.format([...g.customersMap.values()].filter(item=>item.id!=='unknown'&&item.orders.size>=2).length));
    tableRows('promos-table',ranked(g.promotions).map(item=>[item.label,item.row.refs.dim_promotion.type||'Tidak diketahui',percent(Number(item.row.refs.dim_promotion.discount_pct||0)*100),number.format(item.details),number.format(item.orders.size),amount(item.revenue)]));
    const pct=orders?g.withRate.size/orders*100:0;text('rate-pct',percent(pct));$('rate-donut').style.background=`conic-gradient(#0795e2 ${pct}%, #e2f1ff ${pct}% 100%)`;
    $('rate-legend').replaceChildren();for(const [label,value] of [['Dengan referensi kurs',g.withRate.size],['Tanpa referensi kurs',g.withoutRate.size]]){const div=element('div',label);div.append(element('strong',number.format(value)));$('rate-legend').append(div);}
    renderBars('shipping-bars',g.ships,orders,'orders');text('shipping-note',`${number.format(g.ships.size)} metode pengiriman pada ${number.format(orders)} pesanan terpilih.`);text('unknown-rate-percent',percent(orders?g.withoutRate.size/orders*100:0));
    tableRows('currencies-table',ranked(g.currencies,'orders').map(item=>[item.label,number.format(item.orders.size),amount(item.revenue),percent(orders?item.orders.size/orders*100:0)]));
    text('audit-rows',`${number.format(state.filtered.length)} / ${number.format(g.details.size)}`);text('audit-orders',number.format(orders));text('audit-rate',number.format(g.withoutRate.size));text('audit-discount',number.format(g.discountRows));
    text('audit-references',`${number.format(g.missing)} detail memiliki referensi dimensi yang tidak ditemukan; ${number.format(state.filtered.length-g.missing)} detail memiliki tujuh referensi lengkap.`);
    text('audit-unknown',`${number.format(g.unknown)} detail memiliki anggota Unknown. ${[...g.unknownBy].map(([key,value])=>`${key}: ${number.format(value)} detail`).join('; ') || 'Tidak ada anggota Unknown pada detail terpilih.'} Pemeriksaan mencakup ID bisnis negatif, termasuk currency_rate_id=-1 dengan surrogate key positif.`);
    renderOlap();$('data-content').dataset.details=String(state.filtered.length);$('data-content').dataset.orders=String(orders);$('data-content').dataset.revenueScaled=String(g.revenue);$('data-content').dataset.units=String(g.units);$('data-content').dataset.customers=String(g.customers.size);$('data-content').dataset.source=state.mode==='live'?'live':state.mode==='auth'?'auth':state.mode==='snapshot'?'snapshot':'unavailable';document.dispatchEvent(new CustomEvent('kel02:render',{detail:{rows:state.filtered,allRows:state.rows,groups:g,filters:{year:$('year-filter').value,region:$('region-filter').value,category:$('category-filter').value}}}));
  }
  function applyFilters() {
    if(!state.data)return;const year=$('year-filter').value,region=$('region-filter').value,category=$('category-filter').value;state.filtered=state.rows.filter(row=>(!year||row.year===year)&&(!region||row.territory===region)&&(!category||row.category===category));state.groups=summarize(state.filtered);state.path=[];state.selected=null;state.customerPage=0;state.olapPage=0;
    text('active-filter-count',[year,region,category].filter(Boolean).join(' · ')||'Semua data · tanpa filter');render();if(state.view==='orders'){orders.page=1;loadOrders();}
  }
  function resetFilters(){['year-filter','region-filter','category-filter'].forEach(id=>{$(id).value='';});$('customer-search').value='';applyFilters();}
  function closeMenu(focus=false){$('sidebar').classList.remove('open');$('sidebar-overlay').hidden=true;$('menu-toggle').setAttribute('aria-expanded','false');if(matchMedia('(max-width: 900px)').matches)$('sidebar').inert=true;if(focus)$('menu-toggle').focus();}
  function navigate(view){if(!names[view])return;state.view=view;document.body.classList.toggle('olap-native-mode',view==='olap');for(const key of Object.keys(names))$('view-'+key).hidden=key!==view;document.querySelectorAll('[data-view]').forEach(button=>{const selected=button.dataset.view===view;button.classList.toggle('active',selected);if(selected)button.setAttribute('aria-current','page');else button.removeAttribute('aria-current');});text('crumb-current',names[view].toUpperCase());document.title=`Kelompok 02 | ${names[view]}`;closeMenu();if(view==='olap')renderOlap();if(view==='orders')loadOrders();}
  function fixed(scaled){const sign=scaled<0?'-':'';const value=Math.abs(scaled);return `${sign}${Math.floor(value/SCALE)}.${String(value%SCALE).padStart(4,'0')}`;}
  function csvCell(value){let out=String(value??'');if(/^[\s\u0000-\u001f]*[=+@-]/.test(out)||/^[\t\r\n]/.test(out))out="'"+out;return '"'+out.replaceAll('"','""')+'"';}
  function exportCsv(){if(!state.data)return;const header=['sales_detail_key','sales_order_id','tanggal','tahun','produk','kategori','customer_id','pelanggan','wilayah','promosi','referensi_kurs','metode_kirim','order_qty','unit_price','unit_price_discount','line_total'];const lines=[header.map(csvCell).join(',')];for(const row of state.filtered)lines.push([row.sales_detail_key,row.sales_order_id,row.date,row.year,row.refs.dim_product.product_name,row.category,row.customerId||'Unknown',row.refs.dim_customer.customer_name,row.territory,row.refs.dim_promotion.description,row.currency,row.refs.dim_ship_method.ship_method_name,row.order_qty,fixed(row.unit_price_scaled),fixed(row.unit_price_discount_scaled),fixed(row.line_total_scaled)].map(csvCell).join(','));const blob=new Blob(['\uFEFF'+lines.join('\r\n')+'\r\n'],{type:'text/csv;charset=utf-8'});const link=element('a');link.href=URL.createObjectURL(blob);link.download='kelompok-2-penjualan-terfilter.csv';document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(link.href),1000);}
  async function fetchPayload(url, request, timeoutMs, cache, transform) {
    const local = new AbortController();
    const timer = setTimeout(() => local.abort(), timeoutMs);
    let abortedByParent = false;
    const parentSignal = controller.signal;
    const onParentAbort = () => { abortedByParent = true; local.abort(); };
    if (parentSignal.aborted) local.abort(); else parentSignal.addEventListener('abort', onParentAbort, {once: true});
    try {
      const response = await fetch(url, {cache, credentials: 'same-origin', headers: {Accept: 'application/json'}, signal: local.signal});
      if (!response.ok) { const error = new Error(`HTTP ${response.status}`); error.status = response.status; throw error; }
      const payload = await response.json();
      if (request !== state.request) return null;
      let out = payload;
      if (transform) { state.data = payload; state.rows = []; out = transform(payload); state.data = null; }
      return out;
    } catch (error) {
      if (abortedByParent && parentSignal.aborted) { const cancel = new Error('cancelled'); cancel.cancelled = true; throw cancel; }
      throw error;
    } finally {
      clearTimeout(timer);
      parentSignal.removeEventListener('abort', onParentAbort);
    }
  }
  async function load(){
    const request=++state.request;if(controller)controller.abort();controller=new AbortController();
    resetOrders();state.mode=null;state.data=null;state.rows=[];state.filtered=[];state.groups=null;
    $('data-content').hidden=true;$('error-banner').hidden=true;$('data-content').setAttribute('aria-busy','true');['export-button','sidebar-export'].forEach(id=>{$(id).disabled=true;});text('status-text','MEMUAT DATA');
    let mode='unavailable', payload=null, rows=null, liveFailure='none';
    try {
      try {
        const live=await fetchPayload(LIVE_URL,request,LIVE_TIMEOUT_MS,'no-store',data=>{anonymizeCustomers(data);return {data,rows:validate(data)};});
        if(request!==state.request)return;
        if(live){payload=live.data;rows=live.rows;mode='live';}
      } catch(error) {
        if(request!==state.request)return;
        if(error.cancelled)return;
        liveFailure=(error && error.status===401)?'auth':'unavailable';
      }
      if(!payload){
        try {
          const snap=await fetchPayload(SNAPSHOT_URL,request,60000,'no-cache',null);
          if(request!==state.request)return;
          if(snap){payload=snap;rows=validate(snap);mode=liveFailure==='auth'?'auth':'snapshot';}
        } catch(error) {
          if(request!==state.request)return;
          if(error.cancelled)return;
          const detail=error.name==='AbortError'?'Pemuatan snapshot melewati batas waktu. Periksa koneksi lalu coba lagi.':error instanceof SyntaxError?'Respons sumber bukan JSON yang valid. Coba muat ulang halaman atau periksa file snapshot publik.':`Sumber data tidak tersedia (${error.message||'kesalahan tidak diketahui'}).`;
          state.mode='unavailable';setSource('unavailable');
          text('error-message',detail);$('error-banner').hidden=false;
          return;
        }
      }
      state.mode=mode;state.data=payload;state.rows=rows;
      populateFilters();applyFilters();
      setSource(mode);
      $('data-content').hidden=false;['export-button','sidebar-export'].forEach(id=>{$(id).disabled=false;});
      if(mode==='live'||mode==='auth')text('source-hash',`Sumber live: ${(payload.meta&&payload.meta.source_file)||'Data Warehouse MySQL lokal'} · mode ${mode.toUpperCase()}`);
      else text('source-hash','Nama dan nomor akun pelanggan tidak dipublikasikan');
    } catch(error) {
      if(request!==state.request||error.cancelled)return;
      state.mode='unavailable';setSource('unavailable');
      text('error-message',error.message||'Pemuatan data gagal. Periksa server lokal.');$('error-banner').hidden=false;
    } finally {
      if(request===state.request)$('data-content').setAttribute('aria-busy','false');
    }
  }
  document.querySelectorAll('[data-view]').forEach(button=>button.addEventListener('click',()=>navigate(button.dataset.view)));
  document.querySelectorAll('[data-jump]').forEach(button=>button.addEventListener('click',()=>navigate(button.dataset.jump)));
  ['year-filter','region-filter','category-filter'].forEach(id=>$(id).addEventListener('change',applyFilters));['reset-button','sidebar-reset'].forEach(id=>$(id).addEventListener('click',resetFilters));['export-button','sidebar-export'].forEach(id=>$(id).addEventListener('click',exportCsv));
  $('customer-search').addEventListener('input',()=>{state.customerPage=0;renderCustomers();});$('olap-hierarchy').addEventListener('change',()=>{state.path=[];state.selected=null;state.olapPage=0;$('olap-search').value='';renderOlap();});$('olap-measure').addEventListener('change',()=>{state.olapPage=0;renderOlap();});$('olap-search').addEventListener('input',()=>{state.olapPage=0;renderOlap();});$('olap-prev').addEventListener('click',()=>{state.olapPage--;renderOlap();});$('olap-next').addEventListener('click',()=>{state.olapPage++;renderOlap();});$('drill-next').addEventListener('click',()=>{if(state.selected===null)return;state.path.push(state.selected);state.selected=null;state.olapPage=0;$('olap-search').value='';renderOlap();});$('drill-back').addEventListener('click',()=>{state.selected=state.path.pop()??null;state.olapPage=0;$('olap-search').value='';renderOlap();});
  $('menu-toggle').setAttribute('aria-controls','sidebar');$('menu-toggle').setAttribute('aria-expanded','false');$('menu-toggle').addEventListener('click',()=>{const open=!$('sidebar').classList.contains('open');if(open){$('sidebar').inert=false;$('sidebar').classList.add('open');$('sidebar-overlay').hidden=false;$('menu-toggle').setAttribute('aria-expanded','true');$('sidebar').querySelector('button').focus();}else closeMenu(true);});$('sidebar-overlay').addEventListener('click',()=>closeMenu(true));
  document.addEventListener('keydown',event=>{if(!$('sidebar').classList.contains('open'))return;if(event.key==='Escape'){event.preventDefault();closeMenu(true);}if(event.key==='Tab'){const controls=[...$('sidebar').querySelectorAll('button:not(:disabled),a[href]')];const first=controls[0],last=controls.at(-1);if(event.shiftKey&&document.activeElement===first){event.preventDefault();last.focus();}else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first.focus();}}});
  const mobile=matchMedia('(max-width: 900px)');const syncMobile=()=>{if(!mobile.matches){$('sidebar').inert=false;closeMenu();}else if(!$('sidebar').classList.contains('open'))$('sidebar').inert=true;};mobile.addEventListener('change',syncMobile);syncMobile();
  $('retry-button').addEventListener('click',()=>load());$('orders-search').addEventListener('keydown',event=>{if(event.key==='Enter'){event.preventDefault();if(orders.timer)clearTimeout(orders.timer);orders.page=1;loadOrders();}});$('orders-search').addEventListener('input',()=>{const input=$('orders-search');const clean=input.value.replace(/[^0-9]/g,'').slice(0,20);if(input.value!==clean)input.value=clean;if(orders.timer)clearTimeout(orders.timer);orders.timer=setTimeout(()=>{orders.page=1;if(state.view==='orders')loadOrders();},220);});$('orders-prev').addEventListener('click',()=>{if(orders.page>1){orders.page--;loadOrders();}});$('orders-next').addEventListener('click',()=>{if(orders.page<orders.pages){orders.page++;loadOrders();}});document.querySelectorAll('.table-scroller').forEach(node=>{node.tabIndex=0;node.setAttribute('role','region');node.setAttribute('aria-label','Tabel dapat digulir horizontal');});
  const note=element('p','Nilai penjualan dalam satuan sumber; tidak dikonversi ke mata uang lain.','summary-note');$('kpi-revenue').closest('.kpi-grid').after(note);
  navigate('overview');load();
})();
