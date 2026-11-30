/* Kelompok 02 — visual details; all values are derived from the current filtered snapshot. */
'use strict';
(() => {
  const $ = id => document.getElementById(id);
  const n = new Intl.NumberFormat('id-ID');
  const money = new Intl.NumberFormat('id-ID',{minimumFractionDigits:2,maximumFractionDigits:2});
  const fmt = scaled => money.format(scaled/10000);
  const pct = v => new Intl.NumberFormat('id-ID',{maximumFractionDigits:1}).format(v) + '%';
  const put = (id,text) => { const node=$(id); if(node) node.textContent=String(text); };
  const yearButtons=[...document.querySelectorAll('[data-year]')];
  yearButtons.forEach(button=>button.addEventListener('click',()=>{
    const select=$('year-filter');
    if(!select || ![...select.options].some(o=>o.value===button.dataset.year))return;
    select.value=button.dataset.year;
    select.dispatchEvent(new Event('change',{bubbles:true}));
  }));
  document.addEventListener('kel02:render',({detail:{rows,groups,filters}})=>{
    yearButtons.forEach(button=>{
      const active=button.dataset.year===filters.year;
      button.classList.toggle('active',active);button.setAttribute('aria-pressed',String(active));
    });
    const orderMap=new Map();
    // One business order may have several fact details. Distinct order classification is calculated once.
    for(const row of rows){
      let group=orderMap.get(row.sales_order_id);
      if(!group){group={hasUnknown:false,revenue:0,details:0};orderMap.set(row.sales_order_id,group);}
      if(!row.hasRate)group.hasUnknown=true;
      group.revenue+=row.line_total_scaled;group.details++;
    }
    let unknownOrders=0,knownOrders=0,unknownRevenue=0,knownRevenue=0;
    for(const o of orderMap.values()){
      if(o.hasUnknown){unknownOrders++;unknownRevenue+=o.revenue;}
      else{knownOrders++;knownRevenue+=o.revenue;}
    }
    const total=orderMap.size;
    const noPercent=total?unknownOrders/total*100:0;
    const yesPercent=total?knownOrders/total*100:0;
    put('ops-order-total',`${n.format(total)} pesanan unik`);
    put('ops-no-rate-orders',`${n.format(unknownOrders)} pesanan (${pct(noPercent)})`);
    put('ops-with-rate-orders',`${n.format(knownOrders)} pesanan (${pct(yesPercent)})`);
    put('ops-no-rate-sales',`${n.format(rows.filter(x=>!x.hasRate).length)} detail tanpa kurs · nilai pesanan ${fmt(unknownRevenue)}`);
    put('ops-with-rate-sales',`${n.format(rows.filter(x=>x.hasRate).length)} detail dengan kurs · nilai pesanan ${fmt(knownRevenue)}`);
    const no=$('ops-rate-no'),yes=$('ops-rate-yes');
    if(no){no.style.width=noPercent+'%';no.setAttribute('aria-label',`Tanpa kurs: ${pct(noPercent)}`);}
    if(yes){yes.style.width=yesPercent+'%';yes.setAttribute('aria-label',`Dengan kurs: ${pct(yesPercent)}`);}
    put('ops-rate-no-label',noPercent>=18?`Tanpa kurs ${pct(noPercent)}`:'');
    put('ops-rate-yes-label',yesPercent>=18?`Dengan kurs ${pct(yesPercent)}`:'');
    put('ops-rate-note',`Klasifikasi pesanan: jika salah satu detail tidak mempunyai referensi kurs, pesanannya termasuk kelompok tanpa kurs. Nilai merupakan nilai pesanan, bukan nilai yang dikonversi.`);
    const ship=[...groups.ships.values()].sort((a,b)=>b.orders.size-a.orders.size);
    put('ops-dominant-ship',ship[0]?.label||'—');
    put('ops-ship-details',n.format(rows.length));
  });
})();
