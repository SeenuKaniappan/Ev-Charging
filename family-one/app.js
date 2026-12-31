'use strict';
const KEY='familyOneV1';
const seed={version:1,
money:[
{id:'m1',type:'income',name:'TATA credit',amount:69992,date:'2026-12-31'},
{id:'m2',type:'income',name:'Olympia Opaline rent',amount:17600,date:'2026-12-31'},
{id:'m3',type:'income',name:'Car shed Saravana Avenue',amount:10000,date:'2026-12-31'},
{id:'m4',type:'expense',name:'SBI home loan EMI',amount:28500,date:'2026-12-31',emi:true,dueDay:1},
{id:'m5',type:'expense',name:'Indian Bank car EMI',amount:17833,date:'2026-12-31',emi:true,dueDay:1},
{id:'m6',type:'expense',name:'Tata Capital EMI',amount:12450,date:'2026-12-03',emi:true,dueDay:3},
{id:'m7',type:'expense',name:'Axis personal loan EMI',amount:8279,date:'2026-12-05',emi:true,dueDay:5},
{id:'m8',type:'expense',name:'MyGate maintenance',amount:3500,date:'2026-12-16'},
{id:'m9',type:'expense',name:'Tata AIA premium',amount:3223,date:'2026-12-11'}],
people:[{id:'p1',name:'Seenu',note:'Father'},{id:'p2',name:'Yasodha',note:'Mother'},
{id:'p3',name:'Harini',note:'7 years · Class 2'},{id:'p4',name:'Pranava Vel',note:'1 year'}],
docs:[{id:'d1',name:'Car RC / Insurance',note:'Insurance expiry 25 Jun 2027'},
{id:'d2',name:'House papers',note:'Drive link add later'},{id:'d3',name:'Aadhaar / PAN',note:'Private, family only'}],
reminders:[{id:'r1',name:'Harini leg ointment',when:'Daily 9:00 PM',done:false},
{id:'r2',name:'Harini English words',when:'Daily 10:30 AM',done:false},
{id:'r3',name:'Tata Capital EMI ₹12,450',when:'3rd monthly',done:false},
{id:'r4',name:'Axis EMI ₹8,279',when:'5th monthly',done:false}],
medical:[{id:'md1',name:'Harini',note:'Leg ointment nightly 9 PM'}],
school:[{id:'s1',name:'Harini Class 2',note:'5 English words daily · Bharatanatyam · drawing'}]};
const clone=o=>JSON.parse(JSON.stringify(o));
let db;try{db=JSON.parse(localStorage.getItem(KEY))||clone(seed)}catch{db=clone(seed)}
for(const k of Object.keys(seed)) if(!Array.isArray(db[k])&&k!=='version')db[k]=clone(seed[k]);
const save=()=>localStorage.setItem(KEY,JSON.stringify(db));
const fmt=n=>'₹'+Math.round(n).toLocaleString('en-IN');
const esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,6);
let screen='home';
const screens=[['home','🏠','Home'],['money','💰','Money'],['family','👨‍👩‍👧','Family'],['docs','📁','Documents'],['reminders','🔔','Reminders'],['medical','🏥','Medical'],['school','🎒','School']];
const totals=()=>{let i=0,e=0;db.money.forEach(m=>m.type==='income'?i+=+m.amount:e+=+m.amount);return{i,e,b:i-e}};
function toast(t){const el=document.getElementById('toast');el.textContent=t;el.hidden=false;setTimeout(()=>el.hidden=true,2200)}
function rows(list,fn){return list.length?list.map(fn).join(''):'<div class="row">Nothing yet</div>'}
function render(){
 document.getElementById('subtitle').textContent=screens.find(s=>s[0]===screen)[2];
 const t=totals(),app=document.getElementById('app');let h='';
 if(screen==='home'){h=`<div class="hero"><small>Balance</small><b>${fmt(t.b)}</b><span>Income ${fmt(t.i)} · Expense ${fmt(t.e)}</span></div>
 <h3>Today / reminders</h3>${rows(db.reminders.filter(r=>!r.done).slice(0,4),r=>`<div class="row"><span>${esc(r.name)}<small>${esc(r.when)}</small></span><em>›</em></div>`)}
 <div class="tiles">${screens.slice(1).map(s=>`<button data-go="${s[0]}">${s[1]}<span>${s[2]}</span></button>`).join('')}</div>
 <button class="primary" data-add="money">+ Add income / expense</button>`}
 if(screen==='money'){h=`<div class="hero"><small>Balance</small><b>${fmt(t.b)}</b><span>Income ${fmt(t.i)} · Expense ${fmt(t.e)}</span></div>
 <button class="primary" data-add="money">+ Add income / expense</button><h3>EMI list</h3>
 ${rows(db.money.filter(m=>m.emi),m=>`<div class="row"><span>${esc(m.name)}<small>Due day ${m.dueDay||'-'} monthly</small></span><em>${fmt(m.amount)}</em></div>`)}
 <h3>All entries (tap to delete)</h3>${rows([...db.money].reverse(),m=>`<button class="row" data-del-money="${m.id}"><span>${m.type==='income'?'⬆':'⬇'} ${esc(m.name)}<small>${esc(m.date)}</small></span><em class="${m.type==='expense'?'neg':''}">${m.type==='income'?'+':'−'}${fmt(m.amount)}</em></button>`)}`}
 if(screen==='family'){h=`<button class="primary" data-add="people">+ Add family member</button>`+
  rows(db.people,p=>`<div class="person"><i>${esc(p.name[0]||'?')}</i><div><b>${esc(p.name)}</b><span>${esc(p.note)}</span></div></div>`)+
  `<div class="alert">🚨 Emergency: keep family phone numbers here later.</div>`}
 if(screen==='docs'){h=`<button class="primary" data-add="docs">+ Add document</button>`+
  rows(db.docs,d=>`<div class="row"><span>📄 ${esc(d.name)}<small>${esc(d.note)}</small></span><em>›</em></div>`)+
  `<div class="alert">Private. Only family. Files stay in Drive, link can be saved in note.</div>`}
 if(screen==='reminders'){h=`<button class="primary" data-add="reminders">+ Add reminder</button>`+
  rows(db.reminders,r=>`<button class="row ${r.done?'done':''}" data-toggle="${r.id}"><span>${r.done?'✅':'🔔'} ${esc(r.name)}<small>${esc(r.when)}</small></span><em>${r.done?'Done':'Tap done'}</em></button>`)}
 if(screen==='medical'){h=`<button class="primary" data-add="medical">+ Add medical note</button>`+
  rows(db.medical,m=>`<div class="row"><span>🏥 ${esc(m.name)}<small>${esc(m.note)}</small></span></div>`)}
 if(screen==='school'){h=`<button class="primary" data-add="school">+ Add school note</button>`+
  rows(db.school,m=>`<div class="row"><span>🎒 ${esc(m.name)}<small>${esc(m.note)}</small></span></div>`)}
 app.innerHTML=h;
 document.getElementById('nav').innerHTML=
  `<button data-go="home" class="${screen==='home'?'on':''}">🏠<span>Home</span></button>
   <button data-go="money" class="${screen==='money'?'on':''}">💰<span>Money</span></button>
   <button class="plus" data-add="money" aria-label="Add">+</button>
   <button data-go="reminders" class="${screen==='reminders'?'on':''}">🔔<span>Remind</span></button>
   <button data-go="family" class="${screen==='family'?'on':''}">👨‍👩‍👧<span>Family</span></button>`;
 document.querySelectorAll('[data-go]').forEach(b=>b.onclick=()=>{screen=b.dataset.go;render();scrollTo(0,0)});
 document.querySelectorAll('[data-add]').forEach(b=>b.onclick=()=>openAdd(b.dataset.add));
 document.querySelectorAll('[data-toggle]').forEach(b=>b.onclick=()=>{const r=db.reminders.find(x=>x.id===b.dataset.toggle);r.done=!r.done;save();render()});
 document.querySelectorAll('[data-del-money]').forEach(b=>b.onclick=()=>{if(confirm('Delete this entry?')){db.money=db.money.filter(x=>x.id!==b.dataset.delMoney);save();render();toast('Deleted')}});
}
function openAdd(kind){
 const sheet=document.getElementById('sheet');let type='expense';
 const titles={money:'Add money',people:'Add family member',docs:'Add document',reminders:'Add reminder',medical:'Add medical note',school:'Add school note'};
 sheet.innerHTML=`<div class="panel"><h2>${titles[kind]}</h2>
 ${kind==='money'?`<div class="seg"><button id="segE" class="on">Expense</button><button id="segI">Income</button></div>
 <label>Name</label><input id="fName" placeholder="e.g. EB bill"><label>Amount ₹</label><input id="fAmt" type="number" inputmode="numeric">
 <label>Date</label><input id="fDate" type="date" value="${new Date().toISOString().slice(0,10)}">
 <label><input id="fEmi" type="checkbox" style="width:auto"> Monthly EMI</label>`
 :`<label>Name</label><input id="fName"><label>${kind==='reminders'?'When':'Note'}</label><input id="fNote">`}
 <button class="primary" id="fSave">Save</button><button class="ghost" id="fCancel">Cancel</button></div>`;
 sheet.hidden=false;
 const close=()=>sheet.hidden=true;
 document.getElementById('fCancel').onclick=close;
 if(kind==='money'){const e=document.getElementById('segE'),i=document.getElementById('segI');
  e.onclick=()=>{type='expense';e.classList.add('on');i.classList.remove('on')};
  i.onclick=()=>{type='income';i.classList.add('on');e.classList.remove('on')}}
 document.getElementById('fSave').onclick=()=>{
  const name=document.getElementById('fName').value.trim();if(!name)return toast('Enter name');
  if(kind==='money'){const amt=+document.getElementById('fAmt').value;if(!amt)return toast('Enter amount');
   db.money.push({id:uid(),type,name,amount:amt,date:document.getElementById('fDate').value,emi:document.getElementById('fEmi').checked,dueDay:+document.getElementById('fDate').value.slice(8)||1})}
  else if(kind==='reminders')db.reminders.push({id:uid(),name,when:document.getElementById('fNote').value,done:false});
  else db[kind].push({id:uid(),name,note:document.getElementById('fNote').value});
  save();close();render();toast('Saved ✓')};
}
document.getElementById('backupBtn').onclick=()=>{
 const sheet=document.getElementById('sheet');
 sheet.innerHTML=`<div class="panel"><h2>Backup</h2>
 <button class="primary" id="exp">Export backup JSON</button>
 <label>Import backup (merges, keeps current data)</label><input id="imp" type="file" accept=".json,application/json">
 <button class="ghost" id="cls">Close</button><p style="color:#9fd8c9">Data saved on this phone. Export regularly to Drive.</p></div>`;
 sheet.hidden=false;document.getElementById('cls').onclick=()=>sheet.hidden=true;
 document.getElementById('exp').onclick=()=>{const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob([JSON.stringify(db,null,2)],{type:'application/json'}));
  a.download='family-one-backup.json';a.click();toast('Backup downloaded')};
 document.getElementById('imp').onchange=async e=>{try{const incoming=JSON.parse(await e.target.files[0].text());
  for(const k of['money','people','docs','reminders','medical','school'])if(Array.isArray(incoming[k])){
   const ids=new Set(db[k].map(x=>x.id));incoming[k].forEach(x=>{if(!ids.has(x.id))db[k].push(x)})}
  save();sheet.hidden=true;render();toast('Backup imported ✓')}catch{toast('Import failed')}};
};
save();render();
if('serviceWorker'in navigator)navigator.serviceWorker.register('sw.js').catch(()=>{});
