function closeModal(){show('modal-ov','none');}
function confirmDel(id,key){delId=id;delKey=key;show('modal-ov','flex');}
async function doDelete(){
  if(!requirePerm('canDelete')){closeModal();return;}
  window._recs=window._recs.filter(r=>r.id!==delId);
  if(delKey&&window._delFB)await window._delFB(delKey);
  closeModal();toast(L('Deleted','تم الحذف'),'err');
  renderL();
  if(window._can('canSync'))window.syncToSheets();
}
function switchForm(f){
  show('form-login',f==='login'?'block':'none');
  show('form-reg',f==='reg'?'block':'none');
}
const PGKEYS={d:'navDash',l:'navRecs',f:'addTitle',r:'repTitle',u:'usersTitle'};
function goto(p){
  PAGES.forEach(x=>show('pg-'+x,x===p?'block':'none'));
  ['d','l','r'].forEach(x=>{el('bnav-'+x)?.classList.toggle('active',x===p);el('snav-'+x)?.classList.toggle('active',x===p);});
  el('snav-f')?.classList.remove('active');
  setText('ptitle',T(PGKEYS[p]||'navDash'));
  if(p==='l')pn=1;
  if(p!=='f')renderPage(p);
  window.scrollTo(0,0);
}
function newForm(){if(!requirePerm('canEdit'))return;editId=null;goto('f');renderF(null);}
function editForm(id){editId=id;goto('f');renderF(window._recs.find(r=>r.id===id));}
// spend aggregations (each entry: {k,n,v})
const getByEq =()=>sumByKey(r=>r.equipmentCode||'?',(r,k)=>r.equipmentName||k);
const getByExp=()=>sumByKey(r=>r.expenseType||'أخرى');
const getBySup=()=>sumByKey('supplier');

// DASHBOARD
function renderD(){
  const recs=window._recs,total=totalOf(recs);
  const underM=recs.filter(r=>r.status==='تحت الصيانة').length,uniq=new Set(recs.map(r=>r.equipmentCode).filter(Boolean)).size;
  const byEq=getByEq(),byExp=getByExp(),recent=[...recs].slice(-8).reverse();
  const bySt=statusCounts();
  setHTML('pg-d',`<div class="fade">
  ${pageHead(T('navDash'),`${recs.length.toLocaleString()} ${T('totalRecs')}`,window._can('canSync')?`<button class="btn btn-ghost btn-sm" onclick="showSyncMenu()">${T('syncSheet')}</button>`:'')}
  ${kpiGrid([
    {l:T('totalSpend'),v:window._m(total),ic:'💰',c:'#3b82f6',bg:'#1e3a5f'},
    {l:T('totalRecs'),v:recs.length.toLocaleString(),ic:'📄',c:'#22c55e',bg:'#14532d'},
    {l:T('totalEquip'),v:uniq,ic:'⚙️',c:'#f59e0b',bg:'#78350f'},
    {l:T('underMaint'),v:underM,ic:'🔧',c:'#ef4444',bg:'#7f1d1d'},
  ])}
  <div class="rep2" style="margin-bottom:16px;">
    <div class="card" style="padding:18px;">
      ${cardTitle(T('equipStatus'))}
      ${bySt.filter(x=>x.n>0).map(x=>`<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">
        <span style="font-size:13px;font-weight:600;color:${SC2(x.s)};">${x.s}</span>
        <div style="display:flex;align-items:center;gap:8px;">
          <div style="width:90px;height:7px;background:#0f172a;border-radius:4px;overflow:hidden;"><div style="width:${Math.round(x.n/recs.length*100)}%;height:100%;background:${SC2(x.s)};border-radius:4px;"></div></div>
          <span style="font-size:13px;font-weight:800;color:#f1f5f9;">${x.n}</span>
        </div>
      </div>`).join('')}
    </div>
    <div class="card" style="padding:18px;">
      ${cardTitle(T('expTypes'))}
      ${byExp.slice(0,6).map(e=>expBar(e.n,e.v,byExp[0]?.v)).join('')}
    </div>
  </div>
  <div class="card" style="padding:18px;margin-bottom:16px;">
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;">
      <div style="font-size:14px;font-weight:900;color:#f1f5f9;">${T('lastRecs')}</div>
      <button class="btn btn-blue btn-sm" onclick="goto('l')">${T('viewAll')}</button>
    </div>
    ${recent.map(r=>`<div onclick="editForm(${r.id})" style="display:flex;justify-content:space-between;align-items:center;padding:10px 0;border-bottom:1px solid #1e293b;cursor:pointer;">
      <div style="flex:1;min-width:0;"><div style="font-weight:700;color:#f1f5f9;font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${r.equipmentName||''}</div><div style="font-size:11px;color:#64748b;">${r.date||''} · ${r.expenseType||''}</div></div>
      <div style="text-align:left;flex-shrink:0;margin-right:10px;margin-left:10px;"><div style="font-weight:800;color:#22c55e;font-size:14px;">${window._m(r.total)}</div>${bdg(r.status)}</div>
    </div>`).join('')}
  </div>
  <div class="card" style="padding:18px;">
    ${cardTitle(T('topEquip'))}
    ${byEq.slice(0,8).map(e=>eqBar(e.n,e.v,byEq[0]?.v)).join('')}
  </div>
</div>`);
}

// LIST
function getFilt(){return window._recs.filter(r=>{const q=sv.trim().toLowerCase();if(q&&!([r.equipmentCode,r.equipmentName,r.description,r.supplier,r.invoiceNo].join(' ').toLowerCase().includes(q)))return false;if(fs!=='الكل'&&r.status!==fs)return false;if(fe!=='الكل'&&r.expenseType!==fe)return false;if(fq!=='الكل'&&r.equipmentCode!==fq)return false;return true;});}

function renderL(){
  const filt=getFilt(),tp=Math.max(1,Math.ceil(filt.length/PS));pn=Math.min(pn,tp);
  const page=filt.slice((pn-1)*PS,pn*PS),tot=totalOf(filt);
  const canE=window._can('canEdit'),canD=window._can('canDelete');
  setHTML('pg-l',`<div class="fade">
  ${pageHead(T('navRecs'),`${filt.length.toLocaleString()} / ${window._recs.length.toLocaleString()}`,`<div style="display:flex;gap:8px;">
      ${window._can('canSync')?`<button class="btn btn-ghost btn-sm" onclick="showSyncMenu()">${T('syncBtn')}</button>`:''}
      ${canE?`<button class="btn btn-blue btn-sm" onclick="newForm()">${T('addBtn')}</button>`:''}
    </div>`,'14px')}
  <div class="card" style="padding:14px;margin-bottom:12px;">
    <div style="display:flex;flex-direction:column;gap:9px;">
      <input class="field" id="srch" placeholder="${T('searchPlh')}" value="${sv}" oninput="sv=this.value;pn=1;renderL()"/>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
        <select class="field" onchange="fs=this.value;pn=1;renderL()">${filterOpts(STATUSES,fs,T('allStatus'))}</select>
        <select class="field" onchange="fe=this.value;pn=1;renderL()">${filterOpts(EXP,fe,T('allExpense'))}</select>
      </div>
      <select class="field" onchange="fq=this.value;pn=1;renderL()">${filterOpts(EQ_CODES,fq,T('allEquip'),c=>`${c} – ${EQ_MAP[c]||''}`)}</select>
      <div style="display:flex;justify-content:space-between;align-items:center;">
        <span style="font-size:12px;color:#64748b;">P${pn}/${tp} | <strong style="color:#3b82f6;">${window._m(tot)}</strong></span>
        ${(sv||fs!=='الكل'||fe!=='الكل'||fq!=='الكل')?`<button class="btn btn-ghost btn-sm" onclick="sv='';fs='الكل';fe='الكل';fq='الكل';pn=1;renderL()">${T('clearBtn')}</button>`:''}
      </div>
    </div>
  </div>
  <div class="card" style="overflow:hidden;margin-bottom:10px;">
    <div class="tbl-wrap"><table class="dtbl">
      <thead><tr><th>#</th><th>${T('thCode')}</th><th>${T('thEquip')}</th><th>${T('thDesc')}</th><th>${T('thExp')}</th><th>${T('thStatus')}</th><th>${T('thQty')}</th><th>${T('thTotal')}</th><th>${T('thDate')}</th><th>${T('thSup')}</th>${(canE||canD)?`<th>${T('thAction')}</th>`:''}</tr></thead>
      <tbody>
        ${page.length===0?`<tr><td colspan="11" style="text-align:center;padding:36px;color:#64748b;">${T('noRecs')}</td></tr>`:''}
        ${page.map((r,i)=>`<tr onclick="editForm(${r.id})" style="cursor:pointer;">
          <td style="color:#475569;font-size:11px;">${(pn-1)*PS+i+1}</td>
          <td style="color:#3b82f6;font-weight:700;white-space:nowrap;">${r.equipmentCode||''}</td>
          <td style="color:#f1f5f9;font-weight:600;white-space:nowrap;">${r.equipmentName||''}</td>
          <td style="color:#94a3b8;max-width:150px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${r.description||''}</td>
          <td><span style="font-size:11px;background:#0f172a;border:1px solid #334155;border-radius:6px;padding:2px 7px;color:#94a3b8;">${r.expenseType||''}</span></td>
          <td>${bdg(r.status)}</td>
          <td style="color:#e2e8f0;text-align:center;white-space:nowrap;">${r.qty} ${r.unit||''}</td>
          <td style="color:#22c55e;font-weight:700;white-space:nowrap;">${window._m(r.total)}</td>
          <td style="color:#64748b;white-space:nowrap;">${r.date||''}</td>
          <td style="color:#94a3b8;white-space:nowrap;">${r.supplier||''}</td>
          ${(canE||canD)?`<td>${rowActions(r,canE,canD,'5px 9px')}</td>`:''}
        </tr>`).join('')}
      </tbody>
    </table></div>
    <div style="padding:11px 16px;background:#0f172a;display:flex;justify-content:space-between;border-top:1px solid #334155;">
      <span style="font-size:12px;color:#64748b;">${filt.length.toLocaleString()}</span>
      <span style="font-size:13px;font-weight:800;color:#3b82f6;">${window._m(tot)}</span>
    </div>
  </div>
  <div class="rcards">
    ${page.map(r=>`<div class="card" onclick="editForm(${r.id})" style="padding:14px;margin-bottom:9px;cursor:pointer;">
      <div style="display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:6px;">
        <div style="flex:1;min-width:0;"><div style="font-weight:800;color:#f1f5f9;font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${r.equipmentName||''}</div><div style="font-size:11px;color:#3b82f6;font-weight:600;">${r.equipmentCode||''}</div></div>
        <div style="font-size:15px;font-weight:900;color:#22c55e;flex-shrink:0;">${window._m(r.total)}</div>
      </div>
      <div style="font-size:11px;color:#94a3b8;margin-bottom:7px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${r.description||''}</div>
      <div style="display:flex;justify-content:space-between;align-items:center;">
        <div style="display:flex;gap:5px;">${bdg(r.status)}<span style="font-size:10px;background:#0f172a;border:1px solid #334155;color:#94a3b8;border-radius:6px;padding:2px 6px;">${r.expenseType||''}</span></div>
        ${rowActions(r,canE,canD,'5px 10px')}
      </div>
      <div style="font-size:11px;color:#475569;margin-top:5px;">${r.date||''} · ${r.supplier||''}</div>
    </div>`).join('')}
  </div>
  ${tp>1?`<div class="pager"><button class="pgbtn" onclick="pn=1;renderL()" ${pn===1?'disabled':''}>«</button><button class="pgbtn" onclick="pn--;renderL()" ${pn===1?'disabled':''}>‹</button>${Array.from({length:Math.min(5,tp)},(_,i)=>{let p;const h=2;if(tp<=5)p=i+1;else if(pn<=h+1)p=i+1;else if(pn>=tp-h)p=tp-4+i;else p=pn-h+i;return`<button class="pgbtn ${p===pn?'cur':''}" onclick="pn=${p};renderL()">${p}</button>`;}).join('')}<button class="pgbtn" onclick="pn++;renderL()" ${pn===tp?'disabled':''}>›</button><button class="pgbtn" onclick="pn=${tp};renderL()" ${pn===tp?'disabled':''}>»</button></div>`:''}
</div>`);
}

// FORM
function renderF(rec){
  if(!window._can('canEdit')&&!rec){goto('l');return;}
  const v=rec||{equipmentCode:'',equipmentName:'',description:'',unit:'عدد',qty:1,unitPrice:0,total:0,expenseType:'صيانة',status:'جاهزة للعمل',location:'بيلاميرا',date:new Date().toISOString().slice(0,10),invoiceNo:'',supplier:'',custodian:'',approval:''};
  const ro=!window._can('canEdit')?'readonly disabled':'';
  const EQ_OPTS=opts(EQ_CODES,null,c=>EQ_MAP[c]||'');
  const ST_OPTS=opts(STATUSES,v.status);
  const LO_OPTS=opts(LOCS,v.location);
  const UN_OPTS=opts(UNITS,v.unit);
  const EX_OPTS=opts(EXP,v.expenseType);
  const SU_OPTS=opts(SUPS,null,()=>'');
  setHTML('pg-f',`<div class="fade"><div style="max-width:700px;margin:0 auto;">
  <div style="margin-bottom:16px;display:flex;align-items:center;gap:12px;">
    <button class="btn btn-ghost btn-sm" onclick="goto('l')">${T('backBtn')}</button>
    <h2 style="font-size:17px;font-weight:900;color:#f1f5f9;">${editId?T('editTitle'):T('addTitle')}</h2>
    ${!window._can('canEdit')?`<span style="background:#1e3a5f;color:#60a5fa;font-size:11px;padding:3px 10px;border-radius:6px;">${T('viewOnly')}</span>`:''}
  </div>
  <div class="card" style="padding:20px;margin-bottom:12px;">
    ${sectionHead('⚙️','linear-gradient(135deg,#3b82f6,#1d4ed8)',T('secEquip'))}
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;">
      <div><label>${T('lCode')}</label><input class="field" id="fc" list="eql" value="${v.equipmentCode||''}" oninput="autoN()" ${ro}/><datalist id="eql">${EQ_OPTS}</datalist></div>
      <div><label>${T('lName')}</label><input class="field" id="fn" value="${v.equipmentName||''}" ${ro}/></div>
      <div style="grid-column:1/-1;"><label>${T('lDesc')}</label><textarea class="field" id="fd" rows="2" style="resize:vertical;" ${ro}>${v.description||''}</textarea></div>
      <div><label>${T('lStatus')}</label><select class="field" id="fst" ${ro}>${ST_OPTS}</select></div>
      <div><label>${T('lLoc')}</label><select class="field" id="flo" ${ro}>${LO_OPTS}</select></div>
    </div>
  </div>
  <div class="card" style="padding:20px;margin-bottom:12px;">
    ${sectionHead('💰','linear-gradient(135deg,#22c55e,#15803d)',T('secFin'))}
    <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:12px;">
      <div><label>${T('lUnit')}</label><select class="field" id="fu" ${ro}>${UN_OPTS}</select></div>
      <div><label>${T('lQty')}</label><input class="field" id="fq2" type="number" min="0" step="0.01" value="${v.qty||0}" oninput="calcT()" ${ro}/></div>
      <div><label>${T('lPrice')}</label><input class="field" id="fp" type="number" min="0" step="0.01" value="${window._can('seeMoney')?v.unitPrice||0:''}" oninput="calcT()" ${ro} ${!window._can('seeMoney')?'placeholder=—':''}/></div>
    </div>
    <div style="margin-top:12px;background:linear-gradient(135deg,#1e3a5f,#172554);border:1px solid #3b82f6;border-radius:11px;padding:12px 16px;display:flex;justify-content:space-between;align-items:center;">
      <span style="color:#94a3b8;font-size:13px;">${T('lTotal')}</span>
      <span id="td" style="color:#3b82f6;font-size:22px;font-weight:900;">${window._m(v.total)}</span>
    </div>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-top:12px;">
      <div><label>${T('lExp')}</label><select class="field" id="fe2" ${ro}>${EX_OPTS}</select></div>
      <div><label>${T('lInv')}</label><input class="field" id="fi" value="${v.invoiceNo||''}" ${ro}/></div>
    </div>
  </div>
  <div class="card" style="padding:20px;margin-bottom:14px;">
    ${sectionHead('📋','linear-gradient(135deg,#f59e0b,#b45309)',T('secAdmin'))}
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;">
      <div><label>${T('lDate')}</label><input class="field" id="fdate" type="date" value="${v.date||''}" ${ro}/></div>
      <div><label>${T('lSup')}</label><input class="field" id="fsup" list="supl" value="${v.supplier||''}" ${ro}/><datalist id="supl">${SU_OPTS}</datalist></div>
      <div><label>${T('lCust')}</label><input class="field" id="fcust" value="${v.custodian||''}" ${ro}/></div>
      <div><label>${T('lApproval')}</label><input class="field" id="fapp" value="${v.approval||''}" ${ro}/></div>
    </div>
  </div>
  <div style="display:flex;gap:10px;">
    <button class="btn btn-ghost" style="flex:1;padding:13px;" onclick="goto('l')">${T('cancelBtn')}</button>
    ${window._can('canEdit')?`<button class="btn btn-blue" style="flex:2;padding:13px;font-size:15px;" onclick="saveRec()">${editId?T('updateBtn'):T('saveBtn')}</button>`:''}
  </div>
</div></div>`);
}
function autoN(){const c=val('fc');const n=el('fn');if(c&&EQ_MAP[c]&&n&&!n.value)n.value=EQ_MAP[c];}
function calcT(){setText('td',window._m(numVal('fq2')*numVal('fp')));}
async function saveRec(){
  if(!requirePerm('canEdit'))return;
  const code=val('fc'),name=val('fn');
  if(!code||!name){toast(L('Code and name required','الكود والاسم مطلوبان'),'err');return;}
  const qty=numVal('fq2'),price=numVal('fp');
  const ex=editId?window._recs.find(r=>r.id===editId):null;
  const rec={id:editId||(++nid),_fbKey:ex?._fbKey||null,
    equipmentCode:code,equipmentName:name,
    description:val('fd'),
    unit:val('fu')||'عدد',qty,unitPrice:price,total:qty*price,
    expenseType:val('fe2'),status:val('fst'),
    location:val('flo'),date:val('fdate'),
    invoiceNo:val('fi'),supplier:val('fsup'),
    custodian:val('fcust'),approval:val('fapp'),
    updatedBy:window._cu?.email||'',updatedAt:new Date().toISOString(),
  };
  if(editId)window._recs=window._recs.map(r=>r.id===editId?rec:r);
  else{window._recs.push(rec);if(code)EQ_MAP[code]=name;}
  toast(L('Saved ✓','تم الحفظ ✓'));
  if(window._saveFB)await window._saveFB(rec);
  if(window._can('canSync'))window.syncToSheets();
  goto('l');
}

// REPORTS
function renderR(){
  const recs=window._recs,total=totalOf(recs);
  const byExp=getByExp(),byEq=getByEq(),bySup=getBySup();
  const maxE=byExp[0]?.v||1,maxQ=byEq[0]?.v||1;
  const bySt=statusCounts();
  setHTML('pg-r',`<div class="fade">
  ${pageHead(T('repTitle'),recs.length.toLocaleString())}
  ${kpiGrid([
    {l:T('totalSpend'),v:window._m(total),c:'#3b82f6'},
    {l:T('avgInv'),v:window._m(Math.round(total/Math.max(recs.length,1))),c:'#f59e0b'},
    {l:T('maxInv'),v:window._m(Math.max(...recs.map(r=>Number(r.total||0)))),c:'#ef4444'},
    {l:T('supCount'),v:new Set(recs.map(r=>r.supplier).filter(Boolean)).size,c:'#22c55e'},
  ],'margin-bottom:16px;')}
  <div class="rep2">
    <div class="card" style="padding:18px;">${cardTitle(T('expByType'))}${byExp.map(e=>expBar(e.n,e.v,maxE)).join('')}</div>
    <div class="card" style="padding:18px;">${cardTitle(T('statusDist'))}<div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">${bySt.map(x=>`<div style="background:#0f172a;border-radius:12px;padding:14px;border:1px solid ${SC2(x.s)}44;text-align:center;"><div style="font-size:26px;font-weight:900;color:${SC2(x.s)};">${x.n}</div><div style="font-size:11px;color:#94a3b8;margin-top:2px;">${x.s}</div><div style="font-size:10px;color:#64748b;">${recs.length>0?Math.round(x.n/recs.length*100):0}%</div></div>`).join('')}</div></div>
    <div class="card" style="padding:18px;">${cardTitle(T('topEquip15'))}${byEq.slice(0,15).map(e=>eqBar(e.n,e.v,maxQ)).join('')}</div>
    <div class="card" style="padding:18px;">${cardTitle(T('topSup'))}${bySup.slice(0,10).map((e,i)=>`<div style="display:flex;justify-content:space-between;align-items:center;padding:9px 0;border-bottom:1px solid #1e293b;"><div style="display:flex;align-items:center;gap:9px;"><span style="width:22px;height:22px;border-radius:50%;background:#334155;display:flex;align-items:center;justify-content:center;font-size:11px;font-weight:700;color:#94a3b8;">${i+1}</span><span style="font-size:13px;color:#e2e8f0;font-weight:600;">${e.n}</span></div><span style="font-size:13px;color:#f59e0b;font-weight:800;">${window._m(e.v)}</span></div>`).join('')}</div>
  </div>
</div>`);
}

// USERS
async function renderU(){
  if(!requirePerm('canManageUsers')){goto('d');return;}
  setHTML('pg-u',`<div class="fade">
  ${pageHead(T('usersTitle'),T('usersDesc'))}
  <div class="card" style="padding:16px;margin-bottom:16px;">
    <div style="font-weight:800;color:#f1f5f9;font-size:13px;margin-bottom:12px;">${T('permTable')}</div>
    <div style="overflow-x:auto;"><table style="width:100%;border-collapse:collapse;font-size:12px;">
      <thead><tr style="background:#0f172a;">
        <th style="padding:8px 12px;text-align:right;color:#64748b;border-bottom:1px solid #334155;">${T('permCol')}</th>
        <th style="padding:8px 12px;text-align:center;color:#f59e0b;border-bottom:1px solid #334155;">${T('adminCol')}</th>
        <th style="padding:8px 12px;text-align:center;color:#3b82f6;border-bottom:1px solid #334155;">${T('editorCol')}</th>
        <th style="padding:8px 12px;text-align:center;color:#94a3b8;border-bottom:1px solid #334155;">${T('viewerCol')}</th>
      </tr></thead>
      <tbody>
        ${[[T('totalRecs'),'✅','✅','✅'],[T('totalSpend'),'✅','✅','0'],[T('addBtn'),'✅','✅','❌'],[T('delOk'),'✅','❌','❌'],[T('syncBtn'),'✅','❌','❌'],[T('usersTitle'),'✅','❌','❌']].map(([p,a,e,v])=>`
          <tr style="border-bottom:1px solid #1e293b;">
            <td style="padding:8px 12px;color:#e2e8f0;">${p}</td>
            <td style="padding:8px 12px;text-align:center;">${a}</td>
            <td style="padding:8px 12px;text-align:center;">${e}</td>
            <td style="padding:8px 12px;text-align:center;">${v}</td>
          </tr>`).join('')}
      </tbody>
    </table></div>
  </div>
  <div id="ulist" style="text-align:center;padding:30px;color:#64748b;">
    <div style="font-size:24px;margin-bottom:8px;">⏳</div>
    <div>جاري تحميل المستخدمين...</div>
  </div>
  </div>`);

  try{
    const entries=Object.entries(await window._getUsers()||{});
    if(entries.length===0){
      setHTML('ulist',`<div style="color:#64748b;text-align:center;padding:40px;">${T('noRecs')}</div>`);
      return;
    }
    const RC={admin:'#f59e0b',editor:'#3b82f6',viewer:'#94a3b8'},RB={admin:'#78350f',editor:'#1e3a5f',viewer:'#1e293b'};
    const ICON={admin:'👑',editor:'✏️',viewer:'👁️'};
    setHTML('ulist',entries.map(([uid,u])=>{
      const role=u.role||'viewer',bg=RB[role]||'#1e293b',color=RC[role]||'#94a3b8';
      const name=(u.name||'—').replace(/'/g,'"');
      const tag=(t,c)=>`<span style="font-size:11px;background:#1e293b;border:1px solid #334155;border-radius:6px;padding:2px 8px;color:${c};">${t}</span>`;
      return `<div class="card" style="padding:18px;margin-bottom:10px;">
        <div style="display:flex;justify-content:space-between;align-items:flex-start;flex-wrap:wrap;gap:12px;">
          <div style="flex:1;min-width:0;">
            <div style="display:flex;align-items:center;gap:8px;margin-bottom:6px;">
              <div style="width:36px;height:36px;border-radius:50%;background:${bg};border:2px solid ${color};display:flex;align-items:center;justify-content:center;font-size:16px;flex-shrink:0;">${ICON[role]||ICON.viewer}</div>
              <div>
                <div style="font-weight:800;color:#f1f5f9;font-size:14px;">${u.name||'—'}</div>
                <div style="font-size:11px;color:#64748b;">${u.email||''}</div>
              </div>
            </div>
            <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:4px;">
              ${u.phone?tag(`📱 ${u.phone}`,'#94a3b8'):''}
              ${u.createdAt?tag(`📅 ${u.createdAt.slice(0,10)}`,'#64748b'):''}
              <span style="font-size:11px;font-weight:700;background:${bg};color:${color};border-radius:6px;padding:2px 8px;">${role}</span>
            </div>
          </div>
          <div style="display:flex;flex-direction:column;gap:8px;min-width:200px;">
            <label style="margin-bottom:0;">${T('changeRole')}</label>
            <select class="field" data-uid="${uid}" data-name="${name}" onchange="changeRole(this.dataset.uid,this.value,this.dataset.name)">${opts(ROLES,role,r=>T(ROLE_OPT[r]))}</select>
            ${uid===window._cu?.uid
              ? `<div style="font-size:11px;color:#475569;text-align:center;">${T('myAccount')}</div>`
              : `<button data-uid="${uid}" data-name="${name}" onclick="confirmDelUser(this.dataset.uid,this.dataset.name)" style="background:#7f1d1d;border:none;border-radius:8px;padding:7px;color:#ef4444;cursor:pointer;font-family:var(--ff);font-size:12px;font-weight:700;">${T('delUser')}</button>`
            }
          </div>
        </div>
      </div>`;
    }).join(''));
  }catch(e){
    console.error('renderU error:',e);
    setHTML('ulist',`<div style="color:#ef4444;text-align:center;padding:20px;">❌ ${L('Load error: ','خطأ في التحميل: ')}${e.message}</div>`);
  }
}
async function changeRole(uid,role,name){await window._updRole(uid,role);toast(`${name} → ${role} ✓`);setTimeout(renderU,500);}
function confirmDelUser(uid,name){if(!confirm(`Delete "${name}"?`))return;window._delUser(uid).then(()=>{toast(`Deleted ${name} ✓`);renderU();});}

// NOTIFICATIONS
function showNotif(){
  const data=window._notifs||{},entries=Object.entries(data).sort((a,b)=>(b[1].time||'').localeCompare(a[1].time||'')).slice(0,20);
  overlay(`<div class="card" style="max-width:480px;width:100%;max-height:80vh;overflow-y:auto;">
    <div style="padding:18px;border-bottom:1px solid #334155;display:flex;justify-content:space-between;align-items:center;position:sticky;top:0;background:#1e293b;">
      <div style="font-weight:900;font-size:16px;color:#f1f5f9;">${T('notifTitle')}</div>
      <button onclick="this.closest('div[style]').remove()" style="background:none;border:none;color:#64748b;cursor:pointer;font-size:20px;">✕</button>
    </div>
    ${entries.length===0?`<div style="padding:40px;text-align:center;color:#64748b;">${T('noNotif')}</div>`:
      entries.map(([k,n])=>`<div style="padding:14px 18px;border-bottom:1px solid #1e293b;display:flex;gap:12px;align-items:flex-start;">
        <span style="font-size:20px;flex-shrink:0;">👤</span>
        <div style="flex:1;"><div style="font-size:13px;color:#e2e8f0;font-weight:600;">${n.msg||''}</div><div style="font-size:11px;color:#64748b;margin-top:3px;">${n.time?new Date(n.time).toLocaleString():''}</div></div>
        ${n.read?'':'<span style="width:8px;height:8px;border-radius:50%;background:#3b82f6;flex-shrink:0;margin-top:4px;"></span>'}
      </div>`).join('')}
    <div style="padding:14px 18px;"><button onclick="markRead();this.closest('div[style]').remove()" class="btn btn-blue" style="width:100%;">${T('markRead')}</button></div>
  </div>`);
}
async function markRead(){
  const data=window._notifs||{},updates={};
  Object.keys(data).forEach(k=>updates[`notifications/${k}/read`]=true);
  if(Object.keys(updates).length&&window._fb)await window._fb.update(window._fb.ref(window._fb.db,'/'),updates);
}

// SYNC MENU
function showSyncMenu(){
  if(!requirePerm('canSync'))return;
  const div=overlay(`<div class="card" style="padding:24px;max-width:340px;width:100%;text-align:center;">
    <div style="font-size:28px;margin-bottom:12px;">🔄</div>
    <div style="font-weight:900;font-size:16px;color:#f1f5f9;margin-bottom:18px;">${T('syncTitle')}</div>
    <div style="display:flex;flex-direction:column;gap:10px;">
      <button class="btn btn-blue" id="sTo">${T('syncTo')}</button>
      <button class="btn btn-green" id="sFr">${T('syncFrom')}</button>
      <button class="btn btn-ghost" id="sCl">${T('syncCancel')}</button>
    </div>
  </div>`,'rgba(0,0,0,.7)');
  div.querySelector('#sTo').onclick=()=>{document.body.removeChild(div);window.syncToSheets();};
  div.querySelector('#sFr').onclick=()=>{document.body.removeChild(div);window.syncFromSheets();};
  div.querySelector('#sCl').onclick=()=>document.body.removeChild(div);
}
