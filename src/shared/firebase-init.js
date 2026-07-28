import{initializeApp}from"https://www.gstatic.com/firebasejs/10.12.0/firebase-app.js";
import{getAuth,signInWithEmailAndPassword,createUserWithEmailAndPassword,signOut,onAuthStateChanged,browserSessionPersistence,setPersistence}from"https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js";
import{getDatabase,ref,set,get,update,remove,onValue,push}from"https://www.gstatic.com/firebasejs/10.12.0/firebase-database.js";

const fbApp=initializeApp({apiKey:"AIzaSyA1gyFs8dvV2yTXzfns-vkAJTtxwq5pcyY",authDomain:"elamar-equipment.firebaseapp.com",databaseURL:"https://elamar-equipment-default-rtdb.firebaseio.com",projectId:"elamar-equipment",storageBucket:"elamar-equipment.firebasestorage.app",messagingSenderId:"219130515363",appId:"1:219130515363:web:f6bf5e4898e8d0a9791416"});
const auth=getAuth(fbApp),db=getDatabase(fbApp);
window._fb={auth,db,ref,set,get,update,remove,onValue,push};
await setPersistence(auth,browserSessionPersistence);

onAuthStateChanged(auth,async user=>{
  if(user){
    let ud={};
    try{const s=await get(ref(db,`users/${user.uid}`));ud=s.val()||{};}catch(e){}
    window._cu={uid:user.uid,email:user.email,...ud};
    window._role=ud.role||'viewer';
    const rl={admin:'👑',editor:'✏️',viewer:'👁️'};
    const info=`${ud.name||user.email} ${rl[ud.role]||''}`;
    setText('uinfo',info);
    setText('uinfo-m',info);
    if(window._can('canManageUsers')){
      show('snav-u','flex');
      show('notif-btn','block');
    }
    show('login-screen','none');
    show('app','flex');
    applyLang();
    window._pg='d';
    loadData();
    loadNotifs();
  }else{
    show('login-screen','flex');
    show('app','none');
  }
});

function loadData(){
  setSS('s-sync');
  onValue(ref(db,'records'),snap=>{
    const d=snap.val();
    if(d){window._recs=Object.entries(d).map(([k,v])=>({...v,_fbKey:k}));}
    else{uploadSeed();}
    setSS('s-on');
    if(window._pg){goto(window._pg);window._pg=null;}
  },()=>{
    setSS('s-off');
    if(!window._recs?.length)window._recs=JSON.parse(JSON.stringify(window._SEED));
    if(window._pg){goto(window._pg);window._pg=null;}
  });
}

async function uploadSeed(){
  const b={};window._SEED.forEach((r,i)=>{b[`rec_${String(i+1).padStart(4,'0')}`]=r;});
  await set(ref(db,'records'),b);
  toast('✓');
}

window._saveFB=async r=>{if(r._fbKey)await update(ref(db,`records/${r._fbKey}`),r);else{const n=push(ref(db,'records'));r._fbKey=n.key;await set(n,r);}};
window._delFB=async k=>await remove(ref(db,`records/${k}`));
window._saveUser=async(uid,d)=>await set(ref(db,`users/${uid}`),d);
window._getUsers=async()=>{const s=await get(ref(db,'users'));return s.val()||{};};
window._updRole=async(uid,role)=>await update(ref(db,`users/${uid}`),{role});
window._delUser=async uid=>await remove(ref(db,`users/${uid}`));

window._sendNotif=async msg=>{
  const r=push(ref(db,'notifications'));
  await set(r,{msg,time:new Date().toISOString(),read:false});
  try{await fetch('https://api.emailjs.com/api/v1.0/email/send',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({service_id:'YOUR_EMAILJS_SERVICE',template_id:'YOUR_EMAILJS_TEMPLATE',user_id:'YOUR_EMAILJS_KEY',template_params:{to_email:'mohamedshemis348@gmail.com',message:msg,time:new Date().toLocaleString('ar-EG')}})});}catch(e){}
};

function loadNotifs(){
  if(!window._can('canManageUsers'))return;
  onValue(ref(db,'notifications'),snap=>{
    const d=snap.val()||{};
    window._notifs=d;
    const u=Object.values(d).filter(n=>!n.read).length;
    setText('nbadge',u);
    show('nbadge',u>0?'flex':'none');
  });
}

// Shows (or with msg=null hides) one of the login/register inline messages
function formMsg(id,msg){
  setText(id,msg||'');
  show(id,msg?'block':'none');
}

window.doLogin=async()=>{
  const email=val('l-email'),pass=el('l-pass').value;
  formMsg('l-err',null);
  if(!email||!pass){formMsg('l-err',L('Enter email and password','ادخل البريد وكلمة المرور'));return;}
  try{await signInWithEmailAndPassword(auth,email,pass);}
  catch(e){
    formMsg('l-err',e.code==='auth/invalid-credential'?L('Wrong email or password','البريد أو كلمة المرور غلط'):e.message);
  }
};

window.doRegister=async()=>{
  const name=val('r-name'),email=val('r-email'),pass=el('r-pass').value,phone=val('r-phone');
  formMsg('r-err',null);formMsg('r-ok',null);
  if(!name||!email||!pass){formMsg('r-err',L('Fill all required fields','ادخل كل البيانات'));return;}
  if(pass.length<6){formMsg('r-err',L('Password min 6 chars','كلمة المرور 6 أحرف+'));return;}
  try{
    const c=await createUserWithEmailAndPassword(auth,email,pass);
    await window._saveUser(c.user.uid,{name,email,phone,role:'viewer',createdAt:new Date().toISOString()});
    await window._sendNotif(`👤 ${name} | ${email} | ${phone||'—'}`);
    formMsg('r-ok',L('✅ Account created! Waiting for admin approval.','✅ تم إنشاء الحساب! في انتظار تفعيل الصلاحيات.'));
    await signOut(auth);
    setTimeout(()=>switchForm('login'),3000);
  }catch(e){
    formMsg('r-err',e.code==='auth/email-already-in-use'?L('Email already used','البريد مستخدم بالفعل'):e.message);
  }
};

window.doLogout=async()=>await signOut(auth);

// Google Sheets sync
const b64url=s=>btoa(s).replace(/=/g,'').replace(/\+/g,'-').replace(/\//g,'_');

window._getToken=async()=>{
  const now=Math.floor(Date.now()/1000);
  const h=b64url(JSON.stringify({alg:'RS256',typ:'JWT'}));
  const c=b64url(JSON.stringify({iss:'sheets-sync@elamar-equipment.iam.gserviceaccount.com',scope:'https://www.googleapis.com/auth/spreadsheets',aud:'https://oauth2.googleapis.com/token',exp:now+3600,iat:now}));
  const pk=`-----BEGIN PRIVATE KEY-----\nMIIEvAIBADANBgkqhkiG9w0BAQEFAASCBKYwggSiAgEAAoIBAQDhtJNv+n56S1rr\nvtuhrVZCQN53HY/aYasRi314BeHC/X4YLNQsR4QU3LkszzqN0rOaNgh4OIjT7goB\nxIXcmMdaJ88NgZz64zPoHxZ2ex4XJliAg+p6j2iSGfjvhbJhkUGHmOeOxglj75DD\naPr1O5zeOO8Nz68NvOTijf3PDwMPwoVyvWHwunLHhfs9Mr6Afn+EWqkJnuvirwpe\nL692qxhgCKPZS5ZDvldAN03d5zU0a8yDuaXFax4oylLIKylYX1d/bIxfgt8WjoAu\niIXXEdsVUTo6EanIwx8gIgm72KXC2EBLxky6TsjKAcEAvwGVLPM6nvNTutS4vbud\naDFY1ws1AgMBAAECggEACLeZNCt4DrrHVbCRj1fVq4m8LdyPQu91FHXkkCn7U1/I\nACCxxyNcohOjoUFAW9w7QeWmrmynODbgMxDx3JhtUU7qoR++6N+1OwNXB5dvYj8s\nZDZJbEIKrLiNE+8qzw2K+t+NyJwJySQmXVhkzOuS/kWI/L8R3erMP5sdUOMdtVI1\nj/6A6JmH7EK7KLrbwftjFN8ZPX199Z84oaD9PUPed6YAFe+XDbOJFGUJjAHjb3+U\n3ZmftZEE2jLUNwUYGSd9ruGYpbcm+IL1hWwE+brv+0vsgC0q2bLtEAG4btprpZBS\ncT58FpqAQSUhMXebn/L+dIGMORlul/ByZ/oUFG329wKBgQD7g79YBX7oafebIrAT\ntgilHzy1lzAXATls9bhAgk/aWXGFUWgZaVocAe8jvXsDVUzwlCkfYTSJXWY2ggyM\nV0emvgir8Kvjjb3YeZs3WSYHzZ2GOUo5VvnJLjOXcrbqmkhB6s3uk2LDIWdUztXJ\nzFrTxeAJRPJovPmiXHfSeZCJewKBgQDluwAJo4OiMBy8ogj7LcxNxMJxRZ8lvyv+\nYcd289b6t0RL3Uy5Wvsek9EhNH0KTcx6a1fSchjFLzbCH6fL7K/niQKyKfv7C78r\n7KraCePDaUorCJ4A0TeNCflTMd4i7cUkQ/v99bVwLVOKW7w8QzQ4fOu/DwlznZn0\nxFqcjKPnDwKBgEP8WdV+Ls6+DhsWJkg9tVqE9hET3ADr6MzmIrb1QoaAFOp3lc8A\npkXZ0/1yM3U0Mob5VaBQ0zWqVH25a5Dn6stMpOVtOdlZsA562JT+eQQ09TaZ99FG\nDGDwJyvx6zXBHHUM9jteBZ0/Q0IuYqWYopiJ7UQ0Kd5b7pKPsifnikVPAoGAHtKV\nMbXfnm4oHOL8o37Ej5abpAj8Tls08t95nKsgp+jY3/jkJ2ZelP6uK29Ya35+tdob\nIWAvlJ0+EpOetsyd2UnXs8HQTiGIV8NcNP7osTo6OkXgtSlc865n5lKlhDg0oCYC\n9FL4MgHS2JhwTAGUSxPvqWXCFeIKWv3RTnnML98CgYBcOGtHMOL8n9JMkTf5xsHJ\npBwW+YUhRrJ+D6o+1hUIEU2jc6GFnLeLE+63qu/HTKVuBOru97k9tg9cAlTyX8t5\nzQaztK5ixLD42qn7IohZZXtkCioyNbzp4MDuxFhIeUaa51OjTWEeCDkzlmwQt44f\n4wBSlrZMHg19+wd6YZ+N+Q==\n-----END PRIVATE KEY-----`.replace(/\\n/g,'\n');
  const body=pk.replace('-----BEGIN PRIVATE KEY-----','').replace('-----END PRIVATE KEY-----','').replace(/\s/g,'');
  const bin=Uint8Array.from(atob(body),c=>c.charCodeAt(0));
  const key=await crypto.subtle.importKey('pkcs8',bin.buffer,{name:'RSASSA-PKCS1-v1_5',hash:'SHA-256'},false,['sign']);
  const sig=await crypto.subtle.sign('RSASSA-PKCS1-v1_5',key,new TextEncoder().encode(`${h}.${c}`));
  const sb64=b64url(String.fromCharCode(...new Uint8Array(sig)));
  const r=await fetch('https://oauth2.googleapis.com/token',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:`grant_type=urn%3Aietf%3Aparams%3Aoauth%3Agrant-type%3Ajwt-bearer&assertion=${h}.${c}.${sb64}`});
  return(await r.json()).access_token;
};
const SID='1zoRc6eI_wS8USQBMq-z663b70GnAR1w4XgY2NGGge0M';
const SHEET_TAB='كارته معدات';
// Sheets API call against the configured spreadsheet
const sheetsFetch=(token,path,init={})=>fetch(`https://sheets.googleapis.com/v4/spreadsheets/${SID}/${path}`,
  {...init,headers:{Authorization:`Bearer ${token}`,'Content-Type':'application/json',...(init.headers||{})}});
const HDRS=['id','equipmentCode','equipmentName','description','unit','qty','unitPrice','total','expenseType','status','location','date','invoiceNo','supplier','custodian','approval','updatedBy','updatedAt'];

window.syncToSheets=async()=>{
  setSS('s-sync');
  try{
    const token=await window._getToken();
    const rows=[HDRS,...window._recs.map(r=>HDRS.map(h=>r[h]||''))];
    const tab=encodeURIComponent(SHEET_TAB);
    await sheetsFetch(token,`values/${tab}!A1:Z10000:clear`,{method:'POST'});
    await sheetsFetch(token,`values/${tab}!A1?valueInputOption=RAW`,{method:'PUT',body:JSON.stringify({values:rows})});
    setSS('s-on');toast(L('Synced to Google Sheets ✓','تم الرفع لـ Google Sheets ✓'));
  }catch(e){setSS('s-off');toast(L('Sync error','خطأ في المزامنة'),'err');}
};

window.syncFromSheets=async()=>{
  setSS('s-sync');
  try{
    const token=await window._getToken();
    if(!token){toast('فشل الحصول على Token','err');setSS('s-off');return;}

    // Map Arabic headers to English field names
    const AR_MAP={
      'كود المعدة':'equipmentCode','اسم المعدة':'equipmentName','البيان':'description',
      'الوحدة':'unit','الكمية':'qty','سعر الوحدة':'unitPrice','الإجمالي':'total',
      'نوع المصروف':'expenseType','حالة المعدة':'status','الموقع':'location',
      'التاريخ':'date','رقم الفاتوره':'invoiceNo','رقم الفاتورة':'invoiceNo',
      'المورد':'supplier','من عهده':'custodian','الاعتماد':'approval',
      // English headers (if already uploaded by app)
      'id':'id','equipmentCode':'equipmentCode','equipmentName':'equipmentName',
      'description':'description','unit':'unit','qty':'qty','unitPrice':'unitPrice',
      'total':'total','expenseType':'expenseType','status':'status','location':'location',
      'date':'date','invoiceNo':'invoiceNo','supplier':'supplier','custodian':'custodian',
      'approval':'approval','updatedBy':'updatedBy','updatedAt':'updatedAt',
    };

    // Try sheet by name first, then the first sheet
    let d = await (await sheetsFetch(token,`values/${encodeURIComponent(SHEET_TAB)}!A1:Z5000`)).json();
    if(!d.values || d.values.length < 2) d = await (await sheetsFetch(token,'values/A1:Z5000')).json();

    const rows = d.values||[];
    if(rows.length < 2){
      const errMsg = d.error ? `خطأ: ${d.error.message}` : L('Sheet is empty or cannot be read','الشيت فاضي أو لا يمكن قراءته');
      toast(errMsg,'err');
      setSS('s-off');
      return;
    }

    const hdrs = rows[0];
    window._recs = rows.slice(1).filter(row=>row.some(c=>c)).map((row,i)=>{
      const o={_fbKey:null};
      hdrs.forEach((h,j)=>{
        const key = AR_MAP[h] || h;
        o[key] = row[j]||'';
      });
      o.id = o.id || i+1;
      o.qty = parseFloat(o.qty)||0;
      o.unitPrice = parseFloat(o.unitPrice)||0;
      o.total = parseFloat(o.total)||0;
      if(!o.status) o.status='جاهزة للعمل';
      if(!o.expenseType) o.expenseType='أخرى';
      return o;
    });

    setSS('s-on');
    toast(`${window._recs.length} ${L('records imported ✓','سجل تم استيراده ✓')}`);
    goto(window._pg||'d');
  }catch(e){
    console.error('Sync error:',e);
    setSS('s-off');
    toast(L('Import error: ','خطأ: ')+e.message,'err');
  }
};

function setSS(cls){
  ['sdot','sdot-m'].forEach(id=>{const e=el(id);if(e){e.className='sdot';e.classList.add(cls);}});
  setText('stxt',{s_on:T('connected'),s_off:T('offline'),s_sync:T('loading')}[cls.replace('-','_')]||T('connected'));
}
