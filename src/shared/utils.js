// Shared helpers used by both the PWA (index.html) and the Electron shell (src/index.html).

// ── DOM ──────────────────────────────────────────────────────
const el=id=>document.getElementById(id);
const setText=(id,v)=>{const e=el(id);if(e)e.textContent=v;};
const val=id=>(el(id)?.value||'').trim();
const numVal=id=>parseFloat(el(id)?.value||0)||0;
const show=(id,v)=>{const e=el(id);if(e)e.style.display=v;};
const setHTML=(id,html)=>{const e=el(id);if(e)e.innerHTML=html;};

// ── Language ─────────────────────────────────────────────────
// Inline bilingual string: L('Saved','تم الحفظ')
const L=(en,ar)=>window._lang==='en'?en:ar;

// ── Formatting ───────────────────────────────────────────────
const fmt=n=>Number(n||0).toLocaleString('ar-EG');
const bdg=s=>`<span class="badge" style="background:${SB2(s)};color:${SC2(s)};">${s||''}</span>`;

// ── Markup builders ──────────────────────────────────────────
// <option> list; label(v) defaults to the value itself
const opts=(list,selected,label)=>list.map(v=>`<option value="${v}" ${selected===v?'selected':''}>${label?label(v):v}</option>`).join('');
// <option> list prefixed with an "all" entry used by the record filters
const filterOpts=(list,selected,allLabel,label)=>`<option value="الكل" ${selected==='الكل'?'selected':''}>${allLabel}</option>${opts(list,selected,label)}`;
const barRow=(label,value,max,gradient,valueColor)=>`<div class="bar-row"><div class="bar-label"><span style="color:#e2e8f0;font-weight:600;max-width:60%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${label}</span><span style="color:${valueColor};font-weight:800;">${window._m(value)}</span></div><div class="bar-track"><div class="bar-fill" style="width:${max?Math.round(value/max*100):0}%;background:${gradient};"></div></div></div>`;
const expBar=(label,value,max)=>barRow(label,value,max,'linear-gradient(90deg,#3b82f6,#6366f1)','#3b82f6');
const eqBar=(label,value,max)=>barRow(label,value,max,'linear-gradient(90deg,#22c55e,#16a34a)','#22c55e');
const sectionHead=(icon,gradient,title)=>`<div style="display:flex;align-items:center;gap:10px;margin-bottom:14px;padding-bottom:11px;border-bottom:1px solid #334155;"><div style="width:28px;height:28px;border-radius:8px;background:${gradient};display:flex;align-items:center;justify-content:center;">${icon}</div><span style="font-weight:800;font-size:14px;color:#f1f5f9;">${title}</span></div>`;
// Page title + subtitle, optionally with right aligned actions
const pageHead=(title,sub,actions='',mb='18px')=>{
  const head=`<h2 style="font-size:20px;font-weight:900;color:#f1f5f9;">${title}</h2><p style="color:#64748b;font-size:12px;">${sub}</p>`;
  return actions
    ? `<div style="margin-bottom:${mb};display:flex;justify-content:space-between;align-items:center;"><div>${head}</div>${actions}</div>`
    : `<div style="margin-bottom:${mb};">${head}</div>`;
};
const cardTitle=t=>`<div style="font-size:14px;font-weight:900;color:#f1f5f9;margin-bottom:14px;">${t}</div>`;
// KPI tile; pass ic/bg for the icon variant used on the dashboard
const kpiCard=k=>`<div class="card" style="padding:${k.ic?'16px':'14px'};${k.ic?'display:flex;align-items:center;gap:12px;':''}">
  ${k.ic?`<div style="width:46px;height:46px;border-radius:12px;background:${k.bg};display:flex;align-items:center;justify-content:center;font-size:21px;flex-shrink:0;">${k.ic}</div>`:''}
  <div><div style="font-size:11px;color:#64748b;margin-bottom:${k.ic?'2px':'3px'};">${k.l}</div><div style="font-size:${k.ic?'18px':'16px'};font-weight:900;color:${k.c};">${k.v}</div></div>
</div>`;
// Edit / delete buttons for a record row or card
const rowActions=(r,canE,canD,pad)=>(canE||canD)?`<div style="display:flex;gap:5px;" onclick="event.stopPropagation()">
  ${canE?`<button onclick="editForm(${r.id})" style="background:#1e3a5f;border:none;border-radius:7px;padding:${pad};color:#3b82f6;cursor:pointer;">✏️</button>`:''}
  ${canD?`<button onclick="confirmDel(${r.id},'${r._fbKey||''}')" style="background:#7f1d1d;border:none;border-radius:7px;padding:${pad};color:#ef4444;cursor:pointer;">🗑</button>`:''}
</div>`:'';
const kpiGrid=(cards,style)=>`<div class="kgrid"${style?` style="${style}"`:''}>${cards.map(kpiCard).join('')}</div>`;

// ── Overlays / toasts ────────────────────────────────────────
let _tt;
function toast(m,t='ok'){
  const e=el('toast');
  if(!e)return;
  e.textContent=m;e.style.background=t==='ok'?'#14532d':'#7f1d1d';
  e.style.border=`1px solid ${t==='ok'?'#22c55e':'#ef4444'}`;
  e.style.color=t==='ok'?'#86efac':'#fca5a5';
  e.style.display='block';clearTimeout(_tt);_tt=setTimeout(()=>e.style.display='none',3000);
}
// Full screen dimmed overlay holding `html`; returns the overlay element
function overlay(html,bg='rgba(0,0,0,.72)'){
  const div=document.createElement('div');
  div.style.cssText=`position:fixed;inset:0;background:${bg};z-index:500;display:flex;align-items:center;justify-content:center;padding:16px;`;
  div.innerHTML=html;
  document.body.appendChild(div);
  return div;
}

// ── Permissions ──────────────────────────────────────────────
// Returns true when allowed, otherwise toasts and returns false
function requirePerm(perm){
  if(window._can(perm))return true;
  toast(L('No permission','ليس لديك صلاحية'),'err');
  return false;
}

// ── Record aggregation ───────────────────────────────────────
const totalOf=recs=>recs.reduce((s,r)=>s+Number(r.total||0),0);
// Sum `total` per key; label(rec) names each bucket. Skips records without a key.
function sumByKey(key,label){
  const m=new Map();
  window._recs.forEach(r=>{
    const k=typeof key==='function'?key(r):r[key];
    if(!k)return;
    const c=m.get(k)||{k,n:label?label(r,k):k,v:0};
    c.v+=Number(r.total||0);
    m.set(k,c);
  });
  return[...m.values()].sort((a,b)=>b.v-a.v);
}
const statusCounts=()=>STATUSES.map(s=>({s,n:window._recs.filter(r=>r.status===s).length}));
const currentPage=()=>PAGES.find(p=>el('pg-'+p)?.style.display!=='none');
