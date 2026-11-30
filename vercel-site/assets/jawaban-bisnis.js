/* Kelompok 02: answers are recomputed after every global filter. No invented numbers. */
'use strict';
(() => {
 const n=new Intl.NumberFormat('id-ID');
 const m=new Intl.NumberFormat('id-ID',{minimumFractionDigits:2,maximumFractionDigits:2});
 const money=value=>m.format((Number(value)||0)/10000);
 const percent=value=>new Intl.NumberFormat('id-ID',{maximumFractionDigits:1}).format(value)+'%';
 const ranked=map=>[...(map?.values()||[])].sort((a,b)=>b.revenue-a.revenue||a.label.localeCompare(b.label,'id'));
 const top=map=>ranked(map)[0];
 const amountShare=(a,total)=>percent(total?100*a/total:0);
 function cards(g,rows){
  if(!rows.length)return [['Q1','Tren','Tidak ada transaksi yang sesuai dengan filter terpilih.'],['Q2–Q7','Analisis lainnya','Silakan ubah filter untuk melihat hasil.']];
  const peak=top(g.months),p=top(g.products),cat=top(g.categories),w=top(g.territories),cust=top(g.customersMap),ship=top(g.ships);
  const noRate=g.withoutRate.size,orders=g.orders.size;
  const promoShare=g.revenue?g.taggedRevenue/g.revenue*100:0;
  return [
   ['Q1','Tren penjualan',`Total ${money(g.revenue)} dari ${n.format(orders)} pesanan. Bulan tertinggi ${peak?.label||'—'} (${money(peak?.revenue||0)}).`],
   ['Q2','Produk unggulan',`${p?.label||'—'} memimpin dengan nilai ${money(p?.revenue||0)}. Kategori ${cat?.label||'—'} menyumbang ${amountShare(cat?.revenue||0,g.revenue)}.`],
   ['Q3','Wilayah utama',`${w?.label||'—'} memiliki nilai terbesar: ${money(w?.revenue||0)} (${amountShare(w?.revenue||0,g.revenue)}).`],
   ['Q4','Pelanggan teratas',`Pelanggan anonim terbesar menyumbang ${money(cust?.revenue||0)} dari ${n.format(cust?.orders.size||0)} pesanan; ${n.format(g.customers.size)} pelanggan aktif.`],
   ['Q5','Promosi',`${money(g.taggedRevenue)} nilai penjualan terkait penawaran bertingkat diskon positif (${percent(promoShare)}). Estimasi diskon: ${money(g.estimatedDiscount)}; bukan diskon aktual.`],
   ['Q6','Pengiriman',`${ship?.label||'—'} digunakan dalam ${n.format(ship?.orders.size||0)} dari ${n.format(orders)} pesanan (${percent(orders?(ship?.orders.size||0)/orders*100:0)}).`],
   ['Q7','Referensi kurs',`${n.format(noRate)} dari ${n.format(orders)} pesanan (${percent(orders?100*noRate/orders:0)}) tanpa referensi kurs. Ini bukan bukti transaksi USD.`]
  ];
 }
 function render(container,list){
   const target=document.getElementById(container);if(!target)return;
   target.replaceChildren();
   for(const [code,heading,description] of list){
      const article=document.createElement('article');article.className='kel02-answer';
      const top=document.createElement('div');top.className='kel02-answer-top';
      const badge=document.createElement('strong');badge.className='kel02-question';badge.textContent=code;
      const title=document.createElement('b');title.textContent=heading;
      top.append(badge,title);const detail=document.createElement('p');detail.textContent=description;
      article.append(top,detail);target.append(article);
   }
 }
 document.addEventListener('kel02:render',evt=>{
   const {groups,rows}=evt.detail;const data=cards(groups,rows);
   render('answers-overview',data);
   render('answers-product',[data[1],data[3]].filter(Boolean));
   render('answers-market',[data[2],data[4]].filter(Boolean));
   render('answers-operations',[data[5],data[6]].filter(Boolean));
 });
})();
