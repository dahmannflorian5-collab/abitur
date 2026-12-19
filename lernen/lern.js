/* Lernseiten Road to Abitur: gemeinsame Helfer. Jede Seite ruft L.init(render) auf. */
(function(){
'use strict';
const $=id=>document.getElementById(id);
const fmt=(v,d=2)=>(isFinite(v)?v:0).toLocaleString('de-DE',{minimumFractionDigits:d,maximumFractionDigits:d});
const L=window.L={
  $,
  num:fmt,
  eur:(v,d=2)=>fmt(v,d)+' €',
  pct:(v,d=2)=>fmt(v,d)+' %',
  val:id=>{const e=$(id);const v=e?parseFloat(String(e.value).replace(',','.')):NaN;return isFinite(v)?v:0},
  esc:s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])),
  state:{},
  /* SVG-Helfer: Achsen und Skalen */
  scale:(d0,d1,r0,r1)=>v=>r0+(v-d0)/((d1-d0)||1)*(r1-r0),
  nice:m=>{if(m<=0)return 1;const p=10**Math.floor(Math.log10(m)),f=m/p;return (f<=1?1:f<=2?2:f<=5?5:10)*p},
  init(render){
    const key='lern:'+location.pathname.split('/').pop();
    let st={};try{st=JSON.parse(localStorage.getItem(key)||'{}')}catch(e){}
    const save=()=>{try{localStorage.setItem(key,JSON.stringify({seg:L.state,ok:!!($('ok')&&$('ok').checked)}))}catch(e){}};
    document.querySelectorAll('.seg[data-g]').forEach(s=>{
      const g=s.dataset.g;if(!(g in L.state))L.state[g]=(st.seg&&st.seg[g])||s.dataset.d||s.querySelector('button').dataset.v;
      if(st.seg&&st.seg[g])L.state[g]=st.seg[g];
      s.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;L.state[g]=b.dataset.v;paint();save();render&&render()});
    });
    const paint=()=>document.querySelectorAll('.seg[data-g]').forEach(s=>s.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(L.state[s.dataset.g]===b.dataset.v))));
    paint();
    const ok=$('ok');if(ok){ok.checked=!!st.ok;ok.addEventListener('change',save)}
    document.addEventListener('input',e=>{if(e.target.matches('input,select'))render&&render()});
    const lab=()=>{for(const c of document.querySelectorAll('.stack td:not([data-l])')){let i=0,p=c;while(p=p.previousElementSibling)i+=p.colSpan;const t=c.closest('table');c.dataset.l=(t.tHead&&t.tHead.rows[0].cells[i]?.textContent)||''}};
    new MutationObserver(lab).observe(document.body,{childList:true,subtree:true});
    render&&render();lab();
  }
};
})();
