/* Kelompok 02: answers are recomputed after every global filter. No invented numbers.
   Label utama memakai PB (penomoran bisnis); Q adalah alias teknis lama.
   Setiap kartu menautkan ke detail /analysis#pb-0N dan ke JPivot query resmi. */
'use strict';
(() => {
 const n=new Intl.NumberFormat('id-ID');
 const m=new Intl.NumberFormat('id-ID',{minimumFractionDigits:2,maximumFractionDigits:2});
 const money=value=>m.format((Number(value)||0)/10000);
 const percent=value=>new Intl.NumberFormat('id-ID',{maximumFractionDigits:1}).format(value)+'%';
 const ranked=map=>[...(map?.values()||[])].sort((a,b)=>b.revenue-a.revenue||a.label.localeCompare(b.label,'id'));
 const top=map=>ranked(map)[0];
 const amountShare=(a,total)=>percent(total?100*a/total:0);
 // PB (bisnis) -> Q (alias teknis lama) dan query JPivot. Urutan PB, bukan urutan Q.
 const LINKS={
  'PB-01':{q:'Q1',jpivot:'kel02-01_query'},
  'PB-02':{q:'Q2',jpivot:'kel02-02_query'},
  'PB-03':{q:'Q4',jpivot:'kel02-03_query'},
  'PB-04':{q:'Q3',jpivot:'kel02-04_query'},
  'PB-05':{q:'Q5',jpivot:'kel02-05_query'},
  'PB-06':{q:'Q7 / Q7b',jpivot:'kel02-06_query'},
  'PB-07':{q:'Q6',jpivot:'kel02-07_query'}
 };
 function cards(g,rows){
  if(!rows.length)return [['PB-01','Tren','Tidak ada transaksi yang sesuai dengan filter terpilih.'],['PB-02–PB-07','Analisis lainnya','Silakan ubah filter untuk melihat hasil.']];
  const peak=top(g.months),p=top(g.products),cat=top(g.categories),w=top(g.territories),cust=top(g.customersMap),ship=top(g.ships);
  const noRate=g.withoutRate.size,orders=g.orders.size;
  const promoShare=g.revenue?g.taggedRevenue/g.revenue*100:0;
  return [
   ['PB-01','Tren penjualan',`Total ${money(g.revenue)} dari ${n.format(orders)} pesanan. Bulan tertinggi ${peak?.label||'—'} (${money(peak?.revenue||0)}).`],
   ['PB-02','Produk unggulan',`${p?.label||'—'} memimpin dengan nilai ${money(p?.revenue||0)}. Kategori ${cat?.label||'—'} menyumbang ${amountShare(cat?.revenue||0,g.revenue)}.`],
   ['PB-03','Pelanggan teratas',`Pelanggan anonim terbesar menyumbang ${money(cust?.revenue||0)} dari ${n.format(cust?.orders.size||0)} pesanan; ${n.format(g.customers.size)} pelanggan aktif.`],
   ['PB-04','Wilayah utama',`${w?.label||'—'} memiliki nilai terbesar: ${money(w?.revenue||0)} (${amountShare(w?.revenue||0,g.revenue)}).`],
   ['PB-05','Promosi',`${money(g.taggedRevenue)} nilai penjualan terkait penawaran bertingkat diskon positif (${percent(promoShare)}). Estimasi diskon: ${money(g.estimatedDiscount)}; bukan diskon aktual.`],
   ['PB-06','Referensi kurs',`${n.format(noRate)} dari ${n.format(orders)} pesanan (${percent(orders?100*noRate/orders:0)}) tanpa referensi kurs. Ini bukan bukti transaksi USD.`],
   ['PB-07','Pengiriman',`${ship?.label||'—'} digunakan dalam ${n.format(ship?.orders.size||0)} dari ${n.format(orders)} pesanan (${percent(orders?(ship?.orders.size||0)/orders*100:0)}).`]
  ];
 }
 function render(container,list){
   const target=document.getElementById(container);if(!target)return;
   target.replaceChildren();
   for(const [code,heading,description] of list){
      const link=LINKS[code];
      const article=document.createElement('article');article.className='kel02-answer';
      if(link)article.id=`dash-${code.toLowerCase()}`;
      const head=document.createElement('div');head.className='kel02-answer-top';
      const badge=document.createElement('strong');badge.className='kel02-question';badge.textContent=code;
      const title=document.createElement('b');title.textContent=heading;
      head.append(badge,title);const detail=document.createElement('p');detail.textContent=description;
      article.append(head,detail);
      if(link){
         const alias=document.createElement('small');alias.className='pb-legacy';alias.textContent=`alias ${link.q}`;
         head.append(alias);
         const links=document.createElement('div');links.className='pb-links';
         const a=document.createElement('a');a.className='pb-link alt';a.href=`/analysis#pb-${code.slice(3).toLowerCase()}`;a.textContent='Detail di Analysis';
         const j=document.createElement('a');j.className='pb-link';j.href=`/olap/view.jsp?query=${link.jpivot}`;j.textContent='Buka di OLAP (JPivot)';
         links.append(a,j);article.append(links);
      }
      target.append(article);
   }
 }
 document.addEventListener('kel02:render',evt=>{
   const {groups,rows}=evt.detail;const data=cards(groups,rows);
   render('answers-overview',data);
   render('answers-product',[data[1],data[2]].filter(Boolean));
   render('answers-market',[data[3],data[4]].filter(Boolean));
   render('answers-operations',[data[6],data[5]].filter(Boolean));
 });
})();
