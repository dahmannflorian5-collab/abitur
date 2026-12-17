/* Aufgabentexte aus den PDFs lesbar darstellen: Tabellen, Unterpunkte, Arbeitsaufträge, Grafikreste. */
(function(root){
  const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  const OPS='Berechnen|Ermitteln|Bestimmen|Begründen|Beurteilen|Bewerten|Erläutern|Erklären|Nennen|Beschreiben|Analysieren|Interpretieren|Vergleichen|Prüfen|Untersuchen|Diskutieren|Entscheiden|Skizzieren|Zeigen|Stellen|Leiten|Ordnen|Erstellen|Entwickeln|Nehmen|Geben|Unterscheiden|Definieren|Charakterisieren|Erörtern|Formulieren|Zeichnen|Ergänzen|Kennzeichnen|Erarbeiten|Ableiten|Berechnen|Ziehen|Erkennen|Überprüfen|Stellen|Weisen|Gehen|Erstellen|Führen|Entwerfen|Belegen|Bilden|Ermitteln';
  const opRe=new RegExp('\\b('+OPS+')\\s+Sie\\b','g');
  const numish=c=>c.length<=24&&/^[^A-Za-zäöüÄÖÜ\d]*\d[\d.,\s]*[^A-Za-zäöüÄÖÜ\d]*(?:[A-Za-zäöüÄÖÜ.]{1,10}[^A-Za-zäöüÄÖÜ\d]*)?$/.test(c);
  const cellsOf=l=>l.trim().split(/\s{2,}/);
  const AUF=/^Aufgabe\s+[\d.]+(\s+\d+\s*BE)?\s*$/;
const isRow=l=>{if(AUF.test(l.trim()))return false;const c=cellsOf(l);return c.length>=2&&c.slice(1).every(numish)};
  const isHead=(l,next)=>{if(next==null||!isRow(next))return false;const c=cellsOf(l);const n=cellsOf(next).length;return c.length>=2&&c.length>=n-1&&c.length<=n&&c.every(x=>x.length<=34)&&(!isRow(l)||c.every(x=>/^(19|20)\d\d\*?$/.test(x)))};
  const isSection=(l,prev,next)=>l.trim()!==''&&prev!=null&&next!=null&&isRow(prev)&&isRow(next)&&cellsOf(l).length===1&&l.trim().length<=48&&!/[.?!]$/.test(l.trim());
  const garbled=p=>{const t=p.split(/\s+/).filter(Boolean);if(t.length<6)return false;
    const short=t.filter(x=>x.length<=2||/^[\d.,%€]+$/.test(x)).length;const long=t.filter(x=>/^[A-Za-zäöüÄÖÜß]{5,}[.,;:]?$/.test(x)).length;
    return short/t.length>=.6&&long<=3};
  const inline=s=>esc(s).replace(opRe,'<span class="op">$&</span>');

  function table(rows,head){
    let n=Math.max(...rows.map(r=>r.length),head?head.length:0);
    const pad=(r,left)=>{r=r.slice();while(r.length<n)left?r.unshift(''):r.push('');return r};
    let h='<div class="tw"><table class="tt">';
    if(head)h+='<thead><tr>'+pad(head,true).map((c,i)=>'<th'+(i?' class="num"':'')+'>'+inline(c)+'</th>').join('')+'</tr></thead>';
    h+='<tbody>'+rows.map(r=>r.note?'<tr class="nt"><td>'+inline(r.note[0])+'</td><td colspan="'+Math.max(1,n-1)+'">'+inline(r.note[1])+'</td></tr>':r.sec?'<tr class="sec"><td colspan="'+n+'">'+inline(r.sec)+'</td></tr>':'<tr>'+pad(r,false).map((c,i)=>'<td'+(i?' class="num"':'')+'>'+inline(c)+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';
    return h;
  }

  function fmtText(raw){
    const lines=String(raw||'').replace(/\r/g,'').split('\n');
    const out=[];let para=null,list=null;
    const chartish=t=>garbled(t)||(t.split(/\s+/).length>=2&&t.split(/\s+/).filter(x=>/^[\d.,%€*]+$/.test(x)).length/t.split(/\s+/).length>=.5)||(t.length<=45&&!/[.?!:;]$/.test(t)&&t.split(/\s+/).length<=4);
    const flushPara=()=>{if(para!=null){const t=para.trim();if(t)out.push({t});para=null}};
    const flushList=()=>{if(list){out.push('<ol class="sub">'+list.map(i=>'<li><b>'+esc(i[0])+'</b><span>'+inline(i[1])+'</span></li>').join('')+'</ol>');list=null}};
    const flush=()=>{flushPara();flushList()};
    for(let i=0;i<lines.length;i++){
      const l=lines[i];
      if(!l.trim()){flush();continue}
      // Tabelle erkennen (mit optionaler Kopfzeile und Zwischenüberschriften)
      let j=i,head=null;
      if(isHead(l,lines[i+1]))head=cellsOf(l),j=i+1;
      if(isRow(lines[j]||'')){
        flush();const rows=[];let k=j;
        while(k<lines.length){const x=lines[k];
          if(isRow(x)){rows.push(cellsOf(x));k++}
          else if(!x.trim()&&isRow(lines[k+1]||'')){k++}
          else if(isSection(x,lines[k-1],lines[k+1])){rows.push(Object.assign([],{sec:x.trim()}));k++}
          else break}
        // zweispaltiger Fließtext direkt unter der Tabelle (verbundene Zelle)
        const A=[],B=[];let q=k;
        while(q<lines.length&&lines[q].trim()&&!isRow(lines[q])&&!AUF.test(lines[q].trim())&&cellsOf(lines[q]).length===2){const c=cellsOf(lines[q]);A.push(c[0]);B.push(c[1]);q++}
        if(A.length){while(q<lines.length&&/^[a-zäöüß*]/.test((lines[q]||'').trim())&&cellsOf(lines[q]).length===1){B.push(lines[q].trim());q++}
          rows.push(Object.assign([],{note:[A.join(' '),B.join(' ')]}));k=q}
        if(rows.length>=2||head){out.push(table(rows,head));i=k-1;continue}
      }
      if(AUF.test(l.trim())){flush();const mm=l.trim().match(/^(Aufgabe\s+[\d.]+)\s*(\d+\s*BE)?/);out.push('<h4 class="ah">'+esc(mm[1])+(mm[2]?' <small>'+esc(mm[2])+'</small>':'')+'</h4>');continue}
      // Unterpunkte a) b) 1. •
      const m=l.trim().match(/^([a-z]\)|\d{1,2}\.|[•·–-])\s+(.*)$/);
      if(m&&(m[1]!=='-'||m[2].length>2)){flushPara();(list=list||[]).push([m[1].length===1?'•':m[1],m[2]]);continue}
      if(list&&/^\s{2,}\S/.test(l)){list[list.length-1][1]+=' '+l.trim();continue}
      flushList();
      const t=l.trim();
      // umgebrochene Zeile an die vorige hängen
      if(para!=null&&!/[.:?!;)"“]$/.test(para.trim())&&/^[a-zäöüß(]/.test(t))para+=' '+t;
      else{flushPara();para=t}
    }
    flush();
    // Reihen aus Grafikresten zusammenfassen
    const res=[];let run=[];
    const dump=()=>{if(run.length>=2||(run.length===1&&garbled(run[0])))res.push('<details class="gr" open><summary>Aus einer Grafik oder Tabelle (genau nur im PDF)</summary><pre>'+esc(run.join('\n'))+'</pre></details>');else run.forEach(t=>res.push('<p>'+inline(t)+'</p>'));run=[]};
    for(const o of out){if(typeof o==='string'){dump();res.push(o)}else if(chartish(o.t))run.push(o.t);else{dump();res.push('<p>'+inline(o.t)+'</p>')}}
    dump();
    return res.join('');
  }
  root.fmtText=fmtText;
  if(typeof module!=='undefined')module.exports={fmtText};
})(typeof window!=='undefined'?window:globalThis);
