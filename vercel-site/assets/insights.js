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
    const step=Math.max(1,Math.ceil(periods.length/7));
    for (let i=0;i<periods.length;i++){
      const isLast=i===periods.length-1;
      const isRegular=i%step===0&&(periods.length-1-i)>=Math.ceil(step/2);
      if(i===0||isLast||isRegular)
        plot.append(svg('text',{x:xpos(i),y:275,'text-anchor':isLast?'end':i===0?'start':'middle',fill:'#647f9e','font-size':11},periods[i]));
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
    // Yearly MDX evidence intentionally withheld until corresponding runtime screenshots exist.
  });

  // The live integration is **disabled unless a secure remote XMLA endpoint is configured**.
  // A Vercel function is the intermediary; never send XMLA credentials to the browser.
  const live={configured:false,local:false,busy:false};
  const status=$('olap-live-state'), message=$('olap-live-message'), result=$('olap-live-results');
  const setState=(label,explain,active)=>{status.textContent=label;status.classList.toggle('connected',Boolean(active));message.textContent=explain;};
  const localName=node=>(node.localName||node.nodeName||'').replace(/^.*:/,'');
  const children=(node,name)=>[...(node?.children||[])].filter(child=>localName(child)===name);
  const first=(node,name)=>children(node,name)[0];
  const descendants=(node,name)=>[...(node?.getElementsByTagName('*')||[])].filter(child=>localName(child)===name);
  async function checkLive(){
    $('olap-live-run').disabled=true;
    live.configured=false;
    setState('MEMERIKSA','Memeriksa konfigurasi gateway OLAP ...',false);
    try{
      const res=await fetch('/api/olap/status',{credentials:'same-origin',cache:'no-store',signal:AbortSignal.timeout(8000)});
      if(!res.ok)throw Error('Endpoint gateway OLAP belum diterbitkan');
      const info=await res.json();
      if(info.mode!=='mondrian-xmla'||info.configured!==true)throw Error('Gateway belum memiliki koneksi XMLA HTTPS yang lengkap');
      live.configured=true;live.local=info.local===true;
      $('olap-live-run').disabled=false;
      setState('SIAP DIUJI',live.local?'Gateway lokal tersedia. Klik Jalankan MDX untuk menguji Mondrian.':'Konfigurasi gateway HTTPS tersedia. Jalankan MDX untuk membuktikan koneksi dan hasil server.',false);
    }catch(error){
      setState('SNAPSHOT SAJA',`${error.message}. Eksplorasi snapshot tetap dapat digunakan.`,false);
    }
  }
  function parseXmla(xml){
    const documentXML=new DOMParser().parseFromString(xml,'application/xml');
    if(descendants(documentXML,'parsererror').length)throw Error('XMLA tidak mengembalikan dokumen XML yang valid');
    const fault=descendants(documentXML,'Fault')[0];
    if(fault)throw Error('Server XMLA mengembalikan kesalahan saat menjalankan MDX');
    const axes=descendants(documentXML,'Axis');
    const axis0=axes.find(x=>x.getAttribute('name')==='Axis0');
    const axis1=axes.find(x=>x.getAttribute('name')==='Axis1');
    const axisTuples=axis=>axis?descendants(first(axis,'Tuples')||axis,'Tuple'):[];
    const label=tuple=>descendants(tuple,'Caption').map(e=>e.textContent).filter(Boolean).join(' / ')||descendants(tuple,'UName').map(e=>e.textContent).join(' / ')||'Ukuran';
    const cols=axisTuples(axis0).map(label);
    const rows=axisTuples(axis1).map(label);
    if(!cols.length)throw Error('Tidak ditemukan anggota ukuran pada Axis0 XMLA');
    if(!rows.length)rows.push('Total cube');
    const cells=new Map();
    for(const cell of descendants(documentXML,'Cell')){
      const ord=Number(cell.getAttribute('CellOrdinal'));
      const value=first(cell,'FmtValue')?.textContent || first(cell,'Value')?.textContent || '—';
      if(Number.isInteger(ord))cells.set(ord,value);
    }
    if(!cells.size)throw Error('XMLA tidak mengembalikan CellData hasil MDX');
    return {cols,rows,cells};
  }
  async function executeLive(){
    if(!live.configured||live.busy)return;
    live.busy=true;$('olap-live-run').disabled=true;result.hidden=true;
    setState('MENJALANKAN','Mengambil hasil MDX melalui gateway XMLA terproteksi ...',false);
    try{
      const token=$('olap-live-token').value;
      if(!token && !live.local)throw Error('Masukkan kunci akses demo OLAP terlebih dahulu');
      const res=await fetch('/api/olap/query',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json','X-OLAP-Viewer-Token':token},body:JSON.stringify({queryId:$('olap-live-query').value}),cache:'no-store',signal:AbortSignal.timeout(17000)});
      const body=await res.json().catch(()=>({error:'Respons gateway tidak dapat diproses'}));
      if(!res.ok)throw Error(body.error||`Gateway mengembalikan HTTP ${res.status}`);
      if(body.mode!=='mondrian-xmla'||typeof body.xml!=='string')throw Error('Respons bukan hasil Mondrian XMLA yang diharapkan');
      const parsed=parseXmla(body.xml);
      const head=$('olap-live-head'),table=$('olap-live-body');head.replaceChildren();table.replaceChildren();
      const tr=el('tr');tr.append(el('th','Dimensi / Level'));parsed.cols.forEach(c=>tr.append(el('th',c)));head.append(tr);
      for(const [ri,r] of parsed.rows.entries()){
        const row=el('tr');row.append(el('td',r));for(let ci=0;ci<parsed.cols.length;ci++)row.append(el('td',parsed.cells.get(ri*parsed.cols.length+ci)||'—','numeric'));table.append(row);
      }
      result.hidden=false;
      setState('MDX LIVE · BERHASIL',`${parsed.rows.length} baris hasil langsung dari Mondrian XMLA. Query global cube tanpa filter snapshot.`,true);
    }catch(error){
      setState('GAGAL DIUJI',`${error.message}. Data snapshot di halaman lain tidak berubah.`,false);
    }finally{live.busy=false;$('olap-live-run').disabled=!live.configured;}
  }
  $('olap-live-check').addEventListener('click',checkLive);
  $('olap-live-run').addEventListener('click',executeLive);
})();
