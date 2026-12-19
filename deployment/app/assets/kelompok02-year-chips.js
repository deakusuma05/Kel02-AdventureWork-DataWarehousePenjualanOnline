
/* Kelompok 02: sync the visible year chips with the original hidden select. */
'use strict';
(() => {
  const select=document.getElementById('year-filter');
  const reset=document.getElementById('reset-button');
  const chips=[...document.querySelectorAll('.year-pill')];
  if(!select || !chips.length) return;
  function update(){
    const value=select.value;
    for(const chip of chips){
      const active=chip.dataset.year===value;
      chip.classList.toggle('active',active);
      chip.setAttribute('aria-pressed',String(active));
    }
  }
  chips.forEach(chip=>chip.addEventListener('click',()=>{
    select.value=chip.dataset.year||'';
    select.dispatchEvent(new Event('change',{bubbles:true}));
    update();
  }));
  select.addEventListener('change',update);
  reset?.addEventListener('click',()=>setTimeout(update,0));
  document.getElementById('sidebar-reset')?.addEventListener('click',()=>setTimeout(update,0));
  update();
})();
