/* Kelompok 02: enhancements to snapshot analytics + optional secured Mondrian XMLA. */
'use strict';
(() => {
  const $ = id => document.getElementById(id);
  const SCALE = 10000;
  const fmt = new Intl.NumberFormat('id-ID', {minimumFractionDigits: 2, maximumFractionDigits: 2});
  const count = new Intl.NumberFormat('id-ID');
  const compact = new Intl.NumberFormat('id-ID', {notation: 'compact', maximumFractionDigits: 1});
  const amount = scaled => fmt.format(scaled/SCALE);
  const pct = value => new Intl.NumberFormat('id-ID', {minimumFractionDigits: 1, maximumFractionDigits: 1}).format(value)+'%';
  const svgNS = 'http://www.w3.org/2000/svg';
  const colors = ['#087fd0','#03a995','#e59420','#8054ce','#cb5277','#465f9d'];
  let latest = null;
  let hiddenCategories = new Set();
  const safe = (value, empty = '—') => value == null ? empty : String(value);
  function el(tag, value, className) {
    const node = document.createElement(tag);
    if (value !== undefined) node.textContent = safe(value);
    if (className) node.className = className;
    return node;
  }
  function svg(tag, attrs = {}, label) {
    const node = document.createElementNS(svgNS, tag);
    Object.entries(attrs).forEach(([key,value])=>node.setAttribute(key,String(value)));
    if (label !== undefined) node.textContent=String(label);
    return node;
  }
  function groupedOrders(rows) {
    const orderSet=new Set(), customers=new Set();let revenue=0;
    rows.forEach(row=>{orderSet.add(row.sales_order_id);revenue+=row.line_total_scaled;if(row.customerId)customers.add(row.customerId);});
    return {orders:orderSet.size, customers:customers.size, revenue};
  }
  function growth(now, previous) {
    if(!previous || !Number.isFinite(now)) return '—';
    const delta=(now-previous)/previous*100;
    return `${delta>0?'+':''}${pct(delta)}`;
  }
  function renderGrowth({allRows,rows,groups,filters}) {
    const latestYears=allRows.map(r=>+r.year).filter(Number.isFinite);
    const year=filters.year ? +filters.year : Math.max(...latestYears);
    const local = r=>(!filters.region||r.territory===filters.region)&&(!filters.category||r.category===filters.category);
    const current=allRows.filter(r=>+r.year===year && local(r));
    const months=new Set(current.map(r=>+r.month.slice(5,7)).filter(Number.isFinite));
    const prior=allRows.filter(r=>+r.year===year-1&&months.has(+r.month.slice(5,7))&&local(r));
    const currAgg=groupedOrders(current),prevAgg=groupedOrders(prior);
    const comparable=months.size>0 && prevAgg.orders>0 && currAgg.orders>0;
    $('upgrade-growth-sales').textContent=comparable?growth(currAgg.revenue,prevAgg.revenue):'Tidak tersedia';
    $('upgrade-growth-orders').textContent=comparable?growth(currAgg.orders,prevAgg.orders):'Tidak tersedia';
    const ordered=[...months].sort((a,b)=>a-b);
    const monthText=ordered.length===12?'Jan–Des':ordered.length?ordered.map(x=>String(x).padStart(2,'0')).join(', '):'tanpa data';
    $('upgrade-period').textContent=comparable?`${year} vs ${year-1} · bulan sepadan: ${monthText}`:`Tidak ada pembanding tahun ${year-1} pada bulan yang sama`;
    $('upgrade-orders-note').textContent=comparable?`${count.format(currAgg.orders)} vs ${count.format(prevAgg.orders)} pesanan unik`:'Data pembanding tidak lengkap';
    $('upgrade-promo-revenue').textContent=amount(groups.taggedRevenue);
    $('upgrade-promo-note').textContent=`${pct(groups.revenue?groups.taggedRevenue/groups.revenue*100:0)} dari total nilai penjualan terpilih`;
    $('upgrade-promo-estimate').textContent=amount(groups.estimatedDiscount);
  }
  function renderCategoryChart(rows) {
    const plot=$('upgrade-category-chart'),legend=$('upgrade-category-legend'),body=$('upgrade-category-table');
    plot.replaceChildren();legend.replaceChildren();body.replaceChildren();
    const categories=[...new Set(rows.map(row=>row.category))].sort((a,b)=>a.localeCompare(b,'id'));
    const periods=[...new Set(rows.map(row=>row.month))].sort();
    if(!periods.length){plot.append(svg('text',{x:450,y:145,'text-anchor':'middle',fill:'#597494'},'Tidak ada data untuk filter ini'));return;}
    const sums=new Map(), totals=new Map();
    for (const row of rows) {
      const key=`${row.month}|${row.category}`;
      sums.set(key,(sums.get(key)||0)+row.line_total_scaled);
      totals.set(row.category,(totals.get(row.category)||0)+row.line_total_scaled);
    }
    const sortedCats=categories.sort((a,b)=>totals.get(b)-totals.get(a));
    // At most six visible categories; others are still represented in the expandable detailed table.
    const visibleCats=sortedCats.slice(0,6);
    const active=visibleCats.filter(cat=>!hiddenCategories.has(cat));
    const max=Math.max(1,...active.flatMap(cat=>periods.map(month=>sums.get(`${month}|${cat}`)||0)));
    const left=80,right=878,top=26,bottom=245;
    for (let i=0;i<=4;i++) {
      const y=bottom-(bottom-top)*i/4;
      plot.append(svg('line',{x1:left,y1:y,x2:right,y2:y,stroke:'#dceaf8'}));
      plot.append(svg('text',{x:left-9,y:y+4,'text-anchor':'end',fill:'#647f9e','font-size':11},compact.format(max*i/4/SCALE)));
    }
    const xpos=i=>periods.length===1?(left+right)/2:left+(right-left)*i/(periods.length-1);
    for (let i=0;i<periods.length;i++){
      if(i===0||i===periods.length-1||i%Math.max(1,Math.ceil(periods.length/7))===0)
        plot.append(svg('text',{x:xpos(i),y:275,'text-anchor':'middle',fill:'#647f9e','font-size':11},periods[i]));
    }
    for (const [index,cat] of visibleCats.entries()) {
      const label=el('label',undefined,'upgrade-legend-item');
      const cb=el('input');cb.type='checkbox';cb.checked=!hiddenCategories.has(cat);cb.setAttribute('aria-label',`Tampilkan ${cat}`);
      cb.addEventListener('change',()=>{if(cb.checked)hiddenCategories.delete(cat);else hiddenCategories.add(cat);renderCategoryChart(rows);});
      const swatch=el('span',undefined,'upgrade-swatch');swatch.style.background=colors[index];
      label.append(cb,swatch,el('span',cat));legend.append(label);
      if(hiddenCategories.has(cat))continue;
      const pointValues=periods.map((month,i)=>({x:xpos(i),y:bottom-(sums.get(`${month}|${cat}`)||0)/max*(bottom-top),value:sums.get(`${month}|${cat}`)||0,month}));
      plot.append(svg('polyline',{points:pointValues.map(p=>`${p.x},${p.y}`).join(' '),fill:'none',stroke:colors[index],'stroke-width':2.8,'stroke-linecap':'round','stroke-linejoin':'round'}));
      for (const p of pointValues){const dot=svg('circle',{cx:p.x,cy:p.y,r:3.6,fill:colors[index],tabindex:0,'aria-label':`${cat}, ${p.month}, ${amount(p.value)}`});dot.append(svg('title',{},`${cat} · ${p.month}: ${amount(p.value)}`));plot.append(dot);}
    }
    const fragment=document.createDocumentFragment();
    for(const month of periods) for(const cat of sortedCats){
      const tr=el('tr');[month,cat,amount(sums.get(`${month}|${cat}`)||0)].forEach((v,i)=>tr.append(el('td',v,i===2?'numeric':undefined)));
      fragment.append(tr);
    }
    body.append(fragment);
    plot.setAttribute('aria-label',`Tren ${active.length} kategori selama ${periods.length} bulan. Data lengkap ada di tabel bawah grafik.`);
  }
  function renderPromo(rows) {
    const map=new Map();
    for (const row of rows){
      const promo=row.refs.dim_promotion || {};
      const id=String(promo.special_offer_id ?? row.promotion_key);
      if(!map.has(id))map.set(id,{name:promo.description||'Tidak diketahui',orders:new Set(),details:0,revenue:0,actual:0,estimate:0});
      const g=map.get(id);
      g.orders.add(row.sales_order_id);g.details++;g.revenue+=row.line_total_scaled;
      g.actual+=Math.round(row.order_qty*row.unit_price_scaled*row.unit_price_discount_scaled/SCALE);
      g.estimate+=row.line_total_scaled*(Number(promo.discount_pct)||0);
    }
    const body=$('upgrade-promo-table');body.replaceChildren();
    if(!map.size){const tr=el('tr'),td=el('td','Tidak ada transaksi yang cocok');td.colSpan=6;tr.append(td);body.append(tr);return;}
    const fragment=document.createDocumentFragment();
    const items=[...map.values()].sort((a,b)=>b.revenue-a.revenue);
    for(const x of items){const tr=el('tr');[x.name,count.format(x.details),count.format(x.orders.size),amount(x.revenue),amount(x.actual),amount(x.estimate)].forEach((v,i)=>tr.append(el('td',v,i>=1?'numeric':'')));fragment.append(tr);}
    body.append(fragment);
  }
  function renderInsights({groups,rows}){
    const ul=$('upgrade-insights-list');ul.replaceChildren();
    if(!rows.length){ul.append(el('li','Tidak ada data yang cocok dengan kombinasi filter ini.'));return;}
    const cat=[...groups.categories.values()].sort((a,b)=>b.revenue-a.revenue)[0];
    const product=[...groups.products.values()].sort((a,b)=>b.revenue-a.revenue)[0];
    const region=[...groups.regions.values()].sort((a,b)=>b.revenue-a.revenue)[0];
    const months=[...groups.months.values()].sort((a,b)=>a.id.localeCompare(b.id));
    const pair=months.length>=2?[months.at(-2),months.at(-1)]:null;
    const statements=[
      `Kategori ${cat?.label||'tidak diketahui'} menyumbang ${pct(groups.revenue?cat.revenue/groups.revenue*100:0)} dari penjualan pada filter aktif.`,
      `Produk teratas adalah ${product?.label||'tidak diketahui'} dengan nilai penjualan ${amount(product?.revenue||0)} (satuan sumber).`,
      `Grup wilayah dengan kontribusi tertinggi adalah ${region?.label||'tidak diketahui'} (${amount(region?.revenue||0)}).`,
      pair?`Perubahan bulan terakhir ${pair[1].label} terhadap ${pair[0].label} sebesar ${growth(pair[1].revenue,pair[0].revenue)} (bulan-ke-bulan; periksa kelengkapan periode sebelum menyimpulkan tren).`:'Data bulanan belum cukup untuk membandingkan dua bulan.',
      `Sebanyak ${count.format(groups.withoutRate.size)} dari ${count.format(groups.orders.size)} pesanan tidak mempunyai referensi kurs; tidak otomatis berarti USD.`
    ];
    statements.forEach(line=>ul.append(el('li',line)));
  }
  document.addEventListener('kel02:render',event=>{
    latest=event.detail;
    renderGrowth(latest);
    renderCategoryChart(latest.rows);
    renderPromo(latest.rows);
    renderInsights(latest);
    if(!live.connected)renderSnapshotQuery();
    // Yearly MDX evidence intentionally withheld until corresponding runtime screenshots exist.
  });

  // Per-query snapshot materialization. This runs even when Mondrian XMLA is not configured.
  // These are browser aggregations of the fact snapshot, never mislabeled as executed MDX.
  const QUERY_SPECS=Object.freeze({
    summary:{title:'Q0 — Ringkasan cube',label:'Keseluruhan filter aktif'},
    year:{title:'Q1 — Penjualan per tahun',label:'Tahun'},
    category:{title:'Q2 — Penjualan per kategori',label:'Kategori'},
    top_products:{title:'Q2 — 10 produk dengan penjualan tertinggi',label:'Produk'},
    customer_type:{title:'Q4 — Pelanggan berdasarkan tipe',label:'Tipe pelanggan'},
    region:{title:'Q3 — Penjualan per grup wilayah',label:'Grup wilayah'},
    promo:{title:'Q5 — Penjualan menurut kategori promosi',label:'Kategori promosi'},
    currency:{title:'Q7 — Kelengkapan referensi kurs',label:'Status kurs'},
    ship:{title:'Q6 — Penjualan per metode pengiriman',label:'Metode pengiriman'}
  });
  function groupedForQuery(rows, queryId){
    const groups=new Map();
    const getKey=(r)=>{
      switch(queryId){
        case 'year': return [r.year,r.year];
        case 'category':return [r.category,r.category];
        case 'top_products':return [String(r.refs.dim_product.product_id??r.product_key),r.refs.dim_product.product_name||'Produk tidak diketahui'];
        case 'customer_type':return [r.refs.dim_customer.customer_type||'Tidak diketahui',r.refs.dim_customer.customer_type||'Tidak diketahui'];
        case 'region':return [r.refs.dim_territory.territory_group||'Tidak diketahui',r.refs.dim_territory.territory_group||'Tidak diketahui'];
        case 'promo':return [r.refs.dim_promotion.category||'Tidak diketahui',r.refs.dim_promotion.category||'Tidak diketahui'];
        case 'currency':return [r.hasRate?'yes':'no',r.hasRate?'Dengan referensi kurs':'Tanpa referensi kurs'];
        case 'ship':return [String(r.refs.dim_ship_method.ship_method_id??r.ship_method_key),r.refs.dim_ship_method.ship_method_name||'Tidak diketahui'];
        default:return ['all','Seluruh data terpilih'];
      }
    };
    for(const r of rows){
      const [key,label]=getKey(r);let g=groups.get(key);
      if(!g){g={label,orders:new Set(),customers:new Set(),missingRate:new Set(),revenue:0,units:0,details:0,promoEstimate:0};groups.set(key,g);}
      g.orders.add(r.sales_order_id);
      if(r.customerId)g.customers.add(r.customerId);
      if(!r.hasRate)g.missingRate.add(r.sales_order_id);
      g.revenue+=r.line_total_scaled;
      g.units+=r.order_qty;
      g.details++;
      // Program-discount estimate, NOT the actual discount applied at checkout.
      g.promoEstimate+=r.line_total_scaled*(Number(r.refs.dim_promotion.discount_pct)||0);
    }
    let values=[...groups.values()];
    if(queryId==='year')values.sort((a,b)=>a.label.localeCompare(b.label,'id',{numeric:true}));
    else values.sort((a,b)=>b.revenue-a.revenue || a.label.localeCompare(b.label,'id'));
    if(queryId==='top_products')values=values.slice(0,10);
    return values;
  }
  function snapshotSpec(queryId){
    switch(queryId){
      case 'summary':return [['Detail fakta',g=>count.format(g.details)],['Pesanan unik',g=>count.format(g.orders.size)],['Unit terjual',g=>count.format(g.units)],['Nilai penjualan',g=>amount(g.revenue)]];
      case 'year':case 'region':case 'ship':return [['Nilai penjualan',g=>amount(g.revenue)],['Pesanan unik',g=>count.format(g.orders.size)]];
      case 'category':case 'top_products':return [['Nilai penjualan',g=>amount(g.revenue)],['Unit terjual',g=>count.format(g.units)]];
      case 'customer_type':return [['Nilai penjualan',g=>amount(g.revenue)],['Pelanggan aktif',g=>count.format(g.customers.size)]];
      case 'promo':return [['Nilai penjualan',g=>amount(g.revenue)],['Estimasi diskon program',g=>amount(g.promoEstimate)]];
      case 'currency':return [['Pesanan unik',g=>count.format(g.orders.size)],['Tanpa referensi kurs',g=>count.format(g.missingRate.size)]];
      default:return [];
    }
  }
  function renderSnapshotQuery(){
    const queryId=$('olap-live-query').value;
    const spec=QUERY_SPECS[queryId];
    const rows=latest?.rows;
    if(!spec)return;
    $('olap-query-result-title').textContent=spec.title;
    const head=$('olap-live-head'),body=$('olap-live-body');
    head.replaceChildren();body.replaceChildren();
    const columns=snapshotSpec(queryId);
    const header=el('tr');
    header.append(el('th',spec.label));
    for(const [label] of columns)header.append(el('th',label));
    head.append(header);
    if(!rows){
      const tr=el('tr'),td=el('td','Menunggu data snapshot...');td.colSpan=columns.length+1;tr.append(td);body.append(tr);
      $('olap-query-result-meta').textContent='Data belum selesai dimuat.';
    }else{
      const groups=groupedForQuery(rows,queryId);
      if(!groups.length){const tr=el('tr'),td=el('td','Tidak ada transaksi yang cocok dengan filter.');td.colSpan=columns.length+1;tr.append(td);body.append(tr);}
      for(const group of groups){
        const tr=el('tr');tr.append(el('td',group.label));
        for(const [,fn] of columns)tr.append(el('td',fn(group),'numeric'));
        body.append(tr);
      }
      const filters=latest.filters||{};
      const active=[filters.year,filters.region,filters.category].filter(Boolean);
      $('olap-query-result-meta').textContent=`${count.format(groups.length)} baris hasil · ${count.format(rows.length)} detail · Filter: ${active.join(' / ')||'Semua data'} · Dihitung dari snapshot anonim, bukan eksekusi MDX.`;
    }
    result.hidden=false;
    result.dataset.source='snapshot';
    live.connected=false;
  }

  // Auto-OLAP: snapshot works without infrastructure. Live MDX is optional and verified by executing a whitelisted aggregate query.
  const live={configured:false,connected:false,statusAt:0,seq:0,busy:false};
  const status=$('olap-live-state'), message=$('olap-live-message'), result=$('olap-live-results'), source=$('olap-auto-source');
  const setState=(label,detail,connected=false)=>{status.textContent=label;status.classList.toggle('connected',connected);message.textContent=detail;source.textContent=connected?'Sumber hasil tabel ini: server Mondrian XMLA':'Sumber eksplorasi: snapshot anonim (otomatis)';};
  const localName=node=>(node.localName||node.nodeName||'').replace(/^.*:/,'');
  const children=(node,name)=>[...(node?.children||[])].filter(child=>localName(child)===name);
  const first=(node,name)=>children(node,name)[0];
  const descendants=(node,name)=>[...(node?.getElementsByTagName('*')||[])].filter(child=>localName(child)===name);
  function parseXmla(xml){
    const doc=new DOMParser().parseFromString(xml,'application/xml');
    if(descendants(doc,'parsererror').length||descendants(doc,'Fault').length)throw Error('Hasil server MDX tidak valid');
    const axes=descendants(doc,'Axis');
    const tuples=axis=>axis?descendants(first(axis,'Tuples')||axis,'Tuple'):[];
    const label=t=>descendants(t,'Caption').map(n=>n.textContent).filter(Boolean).join(' / ')||descendants(t,'UName').map(n=>n.textContent).join(' / ')||'Nilai';
    const cols=tuples(axes.find(a=>a.getAttribute('name')==='Axis0')).map(label);
    const rows=tuples(axes.find(a=>a.getAttribute('name')==='Axis1')).map(label);
    if(!cols.length)throw Error('Tidak ada measure pada Axis0');
    if(!rows.length)rows.push('Total cube');
    const cells=new Map();
    for(const cell of descendants(doc,'Cell')){const ord=Number(cell.getAttribute('CellOrdinal'));const val=first(cell,'FmtValue')?.textContent||first(cell,'Value')?.textContent||'—';if(Number.isInteger(ord))cells.set(ord,val);}
    if(!cells.size)throw Error('Hasil MDX tidak memiliki CellData');
    return {cols,rows,cells};
  }
  function showTable(parsed){
    const head=$('olap-live-head'),body=$('olap-live-body');head.replaceChildren();body.replaceChildren();
    const heading=el('tr');heading.append(el('th','Dimensi / Level'));parsed.cols.forEach(c=>heading.append(el('th',c)));head.append(heading);
    for(const [ri,r] of parsed.rows.entries()){
      const tr=el('tr');tr.append(el('td',r));for(let ci=0;ci<parsed.cols.length;ci++)tr.append(el('td',parsed.cells.get(ri*parsed.cols.length+ci)||'—','numeric'));body.append(tr);
    }
    result.hidden=false;result.dataset.source='mondrian';live.connected=true;
    $('olap-query-result-title').textContent=QUERY_SPECS[$('olap-live-query').value]?.title||'Hasil MDX';
    $('olap-query-result-meta').textContent=`${parsed.rows.length} baris · Dieksekusi pada cube Mondrian global (tidak mengikuti filter dashboard).`;
  }
  async function executeLive(){
    if(!live.configured)return;
    const seq=++live.seq;live.busy=true;live.connected=false;renderSnapshotQuery();
    setState('MENGAMBIL MDX','Mengambil agregasi dari cube Mondrian secara otomatis...',false);
    try{
      const res=await fetch('/api/olap/query',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({queryId:$('olap-live-query').value}),cache:'no-store',signal:AbortSignal.timeout(15000)});
      const body=await res.json().catch(()=>({error:'Respons server bukan JSON'}));
      if(seq!==live.seq)return;
      if(!res.ok)throw Error(body.error||`HTTP ${res.status}`);
      if(body.mode!=='mondrian-xmla'||body.verified!==true||typeof body.xml!=='string')throw Error('Respons bukan hasil XMLA yang tervalidasi');
      const parsed=parseXmla(body.xml);showTable(parsed);
      setState('MDX LIVE',`Berhasil otomatis: ${parsed.rows.length} baris hasil dari Mondrian. Tabel ini menampilkan agregasi global cube.`,true);
    }catch(error){
      if(seq!==live.seq)return;
      live.connected=false;renderSnapshotQuery();setState('SNAPSHOT AKTIF',`Server MDX belum tersedia (${error.message}). Drill-down snapshot tetap otomatis berjalan.`,false);
    }finally{if(seq===live.seq)live.busy=false;}
  }
  async function checkLive(force=false){
    const now=Date.now();
    if(!force && now-live.statusAt<45000){if(live.configured)await executeLive();return;}
    live.statusAt=now;live.configured=false;live.seq++;
    live.connected=false;renderSnapshotQuery();setState('MEMERIKSA','Mencari koneksi Mondrian otomatis; tidak perlu memasukkan kunci akses.',false);
    try{
      const res=await fetch('/api/olap/status',{credentials:'same-origin',cache:'no-store',signal:AbortSignal.timeout(6000)});
      if(!res.ok)throw Error('Backend tidak tersedia');
      const info=await res.json();
      if(info.configured!==true){renderSnapshotQuery();setState('SNAPSHOT AKTIF','OLAP snapshot siap; server Mondrian live belum dikonfigurasi. Semua filter dan drill-down tetap berfungsi.',false);return;}
      live.configured=true;await executeLive();
    }catch(error){renderSnapshotQuery();setState('SNAPSHOT AKTIF','Mode snapshot berjalan otomatis. Koneksi Mondrian HTTPS belum dapat diverifikasi.',false);}
  }
  document.addEventListener('kel02:view-change',event=>{if(event.detail?.view==='olap')checkLive();});
  $('olap-live-query').addEventListener('change',()=>{live.seq++;live.connected=false;renderSnapshotQuery();if(live.configured)executeLive();});

})();
