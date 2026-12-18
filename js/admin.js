"use strict";

/* ============ Données de base ============ */
const TEAMS = ["TEAM-01","TEAM-02","TEAM-03","TEAM-04","TEAM-05"];
const SHIFTS = [
  {id:"T1",name:"Tranche 1",start:"10:00",end:"12:00"},
  {id:"T2",name:"Tranche 2",start:"13:00",end:"15:00"},
  {id:"T3",name:"Tranche 3",start:"15:15",end:"17:00"},
  {id:"T4",name:"Tranche 4",start:"17:15",end:"19:00"},
];
const ROLES = {MAILING_AGENT:"Agent Mailing",GOLD_CALLER:"Agent Gold Caller"};
const KPI = {
  MAILING_AGENT:{names:["Prospects créés","Premiers contacts","Conversations actives","Relances effectuées","Réponses reçues","Conversions"],target:[5,6,4,5,3,1.5]},
  GOLD_CALLER:{names:["Appels effectués","Appels aboutis","Lives réalisés","Liens de paiement envoyés","Paiements confirmés","Ventes réalisées"],target:[8,5,1.5,2,1.5,1]},
};
const MODULES = [
  {label:"Tableau de bord",href:"#/",icon:"▦"},
  {label:"Gestion des agents",href:"#/agents",icon:"♙"},
  {label:"Gestion des équipes",href:"#/equipes",icon:"♧"},
  {label:"Performances et KPI",href:"#/performances",icon:"▥"},
  {label:"Présences et horaires",href:"#/presences",icon:"◷"},
  {label:"Paramètres",href:"#/parametres",icon:"⚙"},
];
const DEMO = [
  ["Aina","Rakoto","M"],["Hery","Andria","M"],["Lova","Rasoa","G"],
  ["Tiana","Randria","M"],["Fanja","Razafy","M"],["Mamy","Rabe","G"],
  ["Soa","Ravelo","M"],["Toky","Rajao","M"],["Voahirana","Nivo","G"],
  ["Zo","Ranaivo","M"],["Haja","Rakotoarison","M"],["Ony","Rasolo","G"],
  ["Mialy","Rafalimanana","M"],["Njaka","Rabemanana","M"],["Fitia","Raharison","G"],
];
const $ = (s,r=document)=>r.querySelector(s);


/* ============ Connexion API Laravel ============ */

const API_URL =
  location.protocol + String.fromCharCode(47,47) +
  location.hostname + ':8000/api';

async function apiRequest(endpoint, options = {}) {
  const token = sessionStorage.getItem("token");

  if (!token) {
    location.href = "index.html";
    throw new Error("Session expirée. Veuillez vous reconnecter.");
  }

  const response = await fetch(API_URL + endpoint, {
    ...options,
    headers: {
      Accept: "application/json",
      Authorization: `Bearer ${token}`,
      ...(options.body ? {"Content-Type": "application/json"} : {}),
      ...options.headers
    }
  });

  const data = await response.json().catch(() => ({}));

  if (response.status === 401 || response.status === 403) {
    throw new Error("Accès refusé ou session expirée.");
  }

  if (!response.ok) {
    const message = data.message || "Erreur lors de la communication avec le serveur.";
    throw new Error(message);
  }

  return data;
}


const esc = s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const av=(a,c="avatar")=>a.photo?`<img class="${c}" src="${a.photo}" alt="">`:`<div class="${c}">${esc((a.firstName||"?")[0]).toUpperCase()}</div>`;
const pct = n=>Math.round(n)+" %";

/* ============ Stockage ============ */
const KEY="ccm_agents_v1";
function demoAgents(){
  return DEMO.map((d,i)=>({id:i+1,firstName:d[0],lastName:d[1],email:`${d[0]}.${d[1]}@exemple.com`.toLowerCase(),
    role:d[2]==="M"?"MAILING_AGENT":"GOLD_CALLER",team:TEAMS[Math.floor(i/3)],active:true,username:`${d[0]}.${d[1]}`.toLowerCase(),photo:"",pw:null}));
}
let agents, inactiveTeams = new Set();
function load(){ try{ agents=JSON.parse(localStorage.getItem(KEY)); }catch{ agents=null; }
  try{ inactiveTeams=new Set(JSON.parse(localStorage.getItem(KEY+"_off")||"[]")); }catch{} if(!Array.isArray(agents)) agents=demoAgents();
  agents.forEach(a=>{ a.username??=`${a.firstName}.${a.lastName}`.toLowerCase().replace(/[^a-z0-9._-]/g,""); a.photo??=""; a.pw??=null; }); }
function save(){ try{ localStorage.setItem(KEY,JSON.stringify(agents)); localStorage.setItem(KEY+"_off",JSON.stringify([...inactiveTeams])); }catch{} }
load();

/* ============ Données simulées de performance ============ */
function rng(seed){ return ()=>{ seed|=0; seed=seed+0x6D2B79F5|0; let t=Math.imul(seed^seed>>>15,1|seed); t=t+Math.imul(t^t>>>7,61|t)^t; return((t^t>>>14)>>>0)/4294967296; }; }
const DAYS=90, TODAY=new Date(); TODAY.setHours(0,0,0,0);
const dayDate = d=>{ const x=new Date(TODAY); x.setDate(x.getDate()-d); return x; };
const iso = d=>d.toISOString().slice(0,10);
function weekKey(d){ const x=new Date(d); const w=(x.getDay()+6)%7; x.setDate(x.getDate()-w); return iso(x); }
const monthKey = d=>iso(d).slice(0,7);

function records(){
  const out=[];
  agents.filter(a=>a.active).forEach(a=>{
    const r=rng(a.id*7919), skill=.7+r()*.6, t=KPI[a.role].target;
    for(let d=0;d<DAYS;d++){ const date=dayDate(d); if(date.getDay()===0) continue;
      SHIFTS.forEach((s,si)=>{ const f=[1.05,.95,1,.9][si];
        out.push({a,d,date,shift:s.id,vals:t.map(x=>Math.round(x*skill*f*(.55+r()*.9)*10)/10)}); }); }
  });
  return out;
}
function agg(rows,role){ const n=rows.length, t=KPI[role].target, v=t.map((_,i)=>rows.reduce((s,r)=>s+r.vals[i],0));
  const score=n?t.reduce((s,x,i)=>s+Math.min(v[i]/(x*n),1.5),0)/t.length*100:0; return {n,v,score}; }
function level(s){ return s<80?["red","ROUGE","Sous l'objectif"]:s<100?["green","VERT","Objectif atteint"]:s<120?["violet","VIOLET","Très bonne"]:["gold","OR","Exceptionnelle"]; }
const levelTag = s=>{ const l=level(s); return `<span class="tag t-${l[0]}">${l[1]}</span>`; };
const scoreCell = s=>`<div class="score-cell"><strong>${pct(s)}</strong><div class="bar"><span class="lv-${level(s)[0]}" style="width:${Math.min(s/1.5,100)}%"></span></div></div>`;

/* ============ Modal ============ */
function openModal(html,onSubmit){
  const b=document.createElement("div"); b.className="backdrop";
  b.innerHTML=`<form class="modal" role="dialog" aria-modal="true">${html}</form>`; document.body.appendChild(b);
  const close=()=>b.remove(); b.addEventListener("mousedown",e=>{ if(e.target===b) close(); });
  b.querySelectorAll("[data-close]").forEach(x=>x.onclick=close);
  b.querySelector("form").onsubmit=async e=>{ e.preventDefault(); if((await onSubmit(new FormData(e.target)))!==false) close(); };
}
const teamOptions=(sel,blank)=>(blank?`<option value="">Non affecté</option>`:"")+TEAMS.map(t=>`<option ${t===sel?"selected":""}>${t}</option>`).join("");
const head=(eye,title,right="")=>`<header class="admin-header"><div><span class="admin-eyebrow">${eye}</span><h1>${title}</h1></div>${right}</header>`;
const footer=t=>`<footer class="admin-footer">CALL CENTER MANAGER • ${t}</footer>`;
const stat=(i,l,v,d)=>`<article class="admin-stat-card"><span class="admin-stat-icon">${i}</span><span>${l}</span><strong>${v}</strong><small>${d}</small></article>`;

/* ============ Pages ============ */
const pages = {};

pages["/"] = ()=>{
  const rows=records().filter(r=>r.d<7), byTeam=TEAMS.map(t=>[t,agg(rows.filter(r=>r.a.team===t&&r.a.role==="MAILING_AGENT"),"MAILING_AGENT").score,agg(rows.filter(r=>r.a.team===t&&r.a.role==="GOLD_CALLER"),"GOLD_CALLER").score]);
  const mail=agents.filter(a=>a.role==="MAILING_AGENT").length, gold=agents.length-mail;
  return head("ADMINISTRATION","Tableau de bord")+
  `<section class="admin-welcome"><div><span>ESPACE ADMINISTRATEUR</span><h2>Bienvenue</h2><p>Indicateurs essentiels et état général du centre d'appels (données de démonstration).</p></div><div class="admin-welcome-symbol">A</div></section>
  <section class="admin-section"><div class="admin-section-heading"><div><span class="admin-eyebrow">VUE D'ENSEMBLE</span><h2>Indicateurs principaux</h2></div></div>
  <div class="admin-stats-grid">${stat("♧","Équipes actives",TEAMS.length-inactiveTeams.size,"sur "+TEAMS.length)}${stat("♙","Agents Mailing",mail,"inscrits")}${stat("☎","Agents Gold Caller",gold,"inscrits")}</div></section>
  <section class="admin-section"><div class="admin-section-heading"><div><span class="admin-eyebrow">7 DERNIERS JOURS</span><h2>Score par équipe</h2></div><a class="btn" href="#/performances" style="display:grid;place-items:center;text-decoration:none">Voir le détail →</a></div>
  <div class="table-wrap"><table><thead><tr><th>ÉQUIPE</th><th>MAILING</th><th>GOLD CALLER</th></tr></thead><tbody>${byTeam.map(r=>`<tr><td><strong>${r[0]}</strong></td><td>${scoreCell(r[1])}</td><td>${scoreCell(r[2])}</td></tr>`).join("")}</tbody></table></div></section>
  <section class="admin-section"><div class="admin-section-heading"><div><span class="admin-eyebrow">ACCÈS RAPIDE</span><h2>Modules de gestion</h2></div></div>
  <div class="admin-team-grid">${MODULES.slice(1).map(m=>`<a class="admin-team-card" href="${m.href}"><div class="admin-team-top"><span class="admin-stat-icon" style="margin:0">${m.icon}</span><strong>${m.label}</strong></div><div class="admin-team-footer">Ouvrir le module →</div></a>`).join("")}</div></section>`+footer("Tableau de bord Administrateur");
};

/* ---- Agents ---- */
const A={q:"",role:"ALL",team:"ALL",status:"ALL"};
pages["/agents"] = ()=>{
  const q=A.q.toLowerCase();
  const list=agents.filter(a=>(`${a.firstName} ${a.lastName} ${a.email} ${a.username}`.toLowerCase().includes(q))&&(A.role==="ALL"||a.role===A.role)&&(A.team==="ALL"||a.team===A.team)&&(A.status==="ALL"||(A.status==="ACTIVE")===a.active));
  return head("RESSOURCES HUMAINES","Gestion des agents",`<button class="btn primary" data-act="agent-add">+ Ajouter un agent</button>`)+
  `<div class="notice"><strong>Mode aperçu</strong>Les données sont enregistrées dans le navigateur (localStorage), pas dans une base de données.</div>
  <section class="admin-section"><div class="admin-stats-grid">${stat("♙","Total des agents",agents.length,"Aperçu local")}${stat("✉","Agents Mailing",agents.filter(a=>a.role==="MAILING_AGENT").length,"Aperçu local")}${stat("☎","Agents Gold Caller",agents.filter(a=>a.role==="GOLD_CALLER").length,"Aperçu local")}${stat("●","Agents actifs",agents.filter(a=>a.active).length,"Aperçu local")}</div></section>
  <section class="admin-section"><div class="admin-section-heading"><div><span class="admin-eyebrow">ANNUAIRE DU PERSONNEL</span><h2>Liste des agents</h2></div><span class="admin-coming">${list.length} résultat(s)</span></div>
  <div class="toolbar"><input type="search" id="a-q" placeholder="Rechercher un nom, un pseudo ou un e-mail..." value="${esc(A.q)}">
  <select data-f="role"><option value="ALL">Tous les rôles</option><option value="MAILING_AGENT" ${A.role==="MAILING_AGENT"?"selected":""}>Mailing</option><option value="GOLD_CALLER" ${A.role==="GOLD_CALLER"?"selected":""}>Gold Caller</option></select>
  <select data-f="team"><option value="ALL">Toutes les équipes</option>${teamOptions(A.team)}</select>
  <select data-f="status"><option value="ALL">Tous les statuts</option><option value="ACTIVE" ${A.status==="ACTIVE"?"selected":""}>Actifs</option><option value="INACTIVE" ${A.status==="INACTIVE"?"selected":""}>Inactifs</option></select></div>
  <div class="table-wrap"><table><thead><tr><th>AGENT</th><th>PSEUDO / ID</th><th>RÔLE</th><th>ÉQUIPE</th><th>STATUT</th><th>ACTIONS</th></tr></thead><tbody>
  ${list.map(a=>`<tr><td><div class="agent-cell">${av(a)}<div><strong>${esc(a.firstName)} ${esc(a.lastName)}</strong><small>${esc(a.email)}</small></div></div></td><td><code>@${esc(a.username)}</code>${a.pw?"":`<small>Mot de passe non défini</small>`}</td><td>${a.role==="MAILING_AGENT"?"Mailing":"Gold Caller"}</td><td>${esc(a.team)||"Non affecté"}</td><td><span class="tag ${a.active?"t-green":"t-grey"}">${a.active?"Actif":"Inactif"}</span></td>
  <td><div class="row-actions"><button class="btn" data-act="agent-edit" data-id="${a.id}">Modifier</button><button class="btn" data-act="agent-toggle" data-id="${a.id}">${a.active?"Désactiver":"Activer"}</button><button class="btn" data-act="agent-del" data-id="${a.id}">Supprimer</button></div></td></tr>`).join("")||`<tr><td colspan="6" style="text-align:center;padding:30px">Aucun agent à afficher</td></tr>`}
  </tbody></table></div></section>`+footer("Gestion des agents");
};

async function sha256(t){
  try{
    const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(t));
    return [...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,"0")).join("");
  }catch{ return null; }
}
function resizePhoto(file){
  return new Promise((ok,ko)=>{
    const r = new FileReader();
    r.onerror = ko;
    r.onload = ()=>{
      const im = new Image();
      im.onerror = ko;
      im.onload = ()=>{
        const S=160, c=document.createElement("canvas"); c.width=c.height=S;
        const m=Math.min(im.width,im.height);
        c.getContext("2d").drawImage(im,(im.width-m)/2,(im.height-m)/2,m,m,0,0,S,S);
        ok(c.toDataURL("image/jpeg",.82));
      };
      im.src = r.result;
    };
    r.readAsDataURL(file);
  });
}
function agentModal(id){
  const a=agents.find(x=>x.id===id)||{firstName:"",lastName:"",email:"",username:"",role:"MAILING_AGENT",team:"",photo:"",pw:null};
  let photo=a.photo, userTouched=!!a.username;
  openModal(`<div class="modal-head"><div><span class="admin-eyebrow">GESTION DU PERSONNEL</span><h2>${id?"Modifier l'agent":"Ajouter un agent"}</h2></div><button type="button" data-close>×</button></div>
  <div class="photo-row"><div id="ph-prev" class="photo-prev"></div><div><label class="btn" for="ph-file" style="display:inline-grid;place-items:center">Choisir une photo</label><input id="ph-file" type="file" accept="image/*" hidden>
  <button type="button" class="btn" id="ph-del" style="margin-left:6px">Retirer</button><small class="hint">Photo de profil (carrée, JPG/PNG)</small></div></div>
  <label>Prénom</label><input name="firstName" id="f-fn" required value="${esc(a.firstName)}">
  <label>Nom</label><input name="lastName" id="f-ln" required value="${esc(a.lastName)}">
  <label>Pseudo / ID de connexion</label><input name="username" id="f-un" required minlength="3" maxlength="20" pattern="[a-z0-9._\\-]+" placeholder="ex : aina.rakoto" value="${esc(a.username)}"><small class="hint">3 à 20 caractères : lettres minuscules, chiffres, . _ -</small>
  <label>Adresse e-mail</label><input name="email" type="email" required value="${esc(a.email)}">
  <label>Mot de passe ${id?"(laisser vide pour conserver)":""}</label>
  <div class="pw-row"><input name="pw" id="f-pw" type="password" autocomplete="new-password" minlength="8" ${id?"":"required"} placeholder="8 caractères minimum"><button type="button" class="btn" id="pw-show">Afficher</button><button type="button" class="btn" id="pw-gen">Générer</button></div>
  <label>Confirmer le mot de passe</label><input name="pw2" id="f-pw2" type="password" autocomplete="new-password" ${id?"":"required"}>
  <label>Rôle</label><select name="role">${Object.entries(ROLES).map(([k,v])=>`<option value="${k}" ${k===a.role?"selected":""}>${v}</option>`).join("")}</select>
  <label>Équipe</label><select name="team">${teamOptions(a.team,true)}</select>
  <div class="modal-actions"><button type="button" class="btn" data-close>Annuler</button><button class="btn primary">Enregistrer</button></div>`,async fd=>{
    const v=Object.fromEntries(fd); ["firstName","lastName","email"].forEach(k=>v[k]=v[k].trim()); v.username=v.username.trim().toLowerCase();
    if(agents.some(x=>x.id!==id&&x.username===v.username)){ alert("Ce pseudo est déjà utilisé."); return false; }
    if(v.pw||!id){ if(v.pw.length<8){ alert("Le mot de passe doit contenir au moins 8 caractères."); return false; } if(v.pw!==v.pw2){ alert("Les mots de passe ne correspondent pas."); return false; } }
    if(v.team){ const n=agents.filter(x=>x.id!==id&&x.team===v.team&&x.role===v.role).length, lim=v.role==="MAILING_AGENT"?2:1;
      if(n>=lim){ alert("Capacité maximale atteinte pour ce rôle dans "+v.team+"."); return false; } }
    let pw=a.pw; if(v.pw){ pw=await sha256(v.pw); if(!pw){ alert("Le hachage du mot de passe n'est pas disponible ici : ouvrez la page via http://localhost ou https."); return false; } }
    const data={firstName:v.firstName,lastName:v.lastName,email:v.email,username:v.username,role:v.role,team:v.team,photo,pw};
    if(id) Object.assign(agents.find(x=>x.id===id),data); else agents.push({id:Date.now(),active:true,...data});
    save(); render(); });

  const prev=()=>{ $("#ph-prev").innerHTML=photo?`<img src="${photo}" alt="">`:esc(($("#f-fn").value||"?")[0]).toUpperCase(); }; prev();
  $("#ph-file").onchange=async e=>{ const f=e.target.files[0]; if(!f) return; try{ photo=await resizePhoto(f); prev(); }catch{ alert("Image illisible."); } };
  $("#ph-del").onclick=()=>{ photo=""; prev(); };
  $("#f-un").oninput=()=>userTouched=true;
  const sug=()=>{ if(!userTouched&&!id) $("#f-un").value=`${$("#f-fn").value}.${$("#f-ln").value}`.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/[^a-z0-9._-]/g,"").replace(/^\.|\.$/g,"").slice(0,20); prev(); };
  $("#f-fn").oninput=sug; $("#f-ln").oninput=sug;
  $("#pw-show").onclick=e=>{ const h=$("#f-pw").type==="password"; $("#f-pw").type=$("#f-pw2").type=h?"text":"password"; e.target.textContent=h?"Masquer":"Afficher"; };
  $("#pw-gen").onclick=()=>{ const c="abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789!@#$%",r=crypto.getRandomValues(new Uint32Array(12)); $("#f-pw").value=$("#f-pw2").value=[...r].map(x=>c[x%c.length]).join(""); $("#f-pw").type=$("#f-pw2").type="text"; $("#pw-show").textContent="Masquer"; };
}

/* ---- Équipes ---- */
const E={q:"",f:"ALL"};
pages["/equipes"] = ()=>{
  const info=TEAMS.map(t=>{ const m=agents.filter(a=>a.team===t); return {t,m,ml:m.filter(a=>a.role==="MAILING_AGENT"),gd:m.filter(a=>a.role==="GOLD_CALLER")}; })
    .filter(x=>x.t.toLowerCase().includes(E.q.toLowerCase())&&(E.f==="ALL"||(E.f==="COMPLETE")===(x.ml.length===2&&x.gd.length===1)));
  const tm=agents.filter(a=>a.team&&a.role==="MAILING_AGENT").length, tg=agents.filter(a=>a.team&&a.role==="GOLD_CALLER").length;
  return head("ADMINISTRATION / ÉQUIPES","Gestion des équipes")+
  `<section class="admin-welcome"><div><span>ORGANISATION DU CENTRE</span><h2>Gestion des 5 équipes</h2><p>Chaque équipe accueille 2 agents Mailing et 1 agent Gold Caller.</p></div><div class="admin-welcome-symbol">♧</div></section>
  <section class="admin-section"><div class="admin-stats-grid">${stat("♧","Équipes configurées",TEAMS.length,"Équipes prévues")}${stat("♙","Agents Mailing",tm+" / 10","Capacité totale")}${stat("☎","Agents Gold Caller",tg+" / 5","Capacité totale")}${stat("◎","Effectif total",(tm+tg)+" / 15","Places occupées")}</div></section>
  <div class="toolbar"><input type="search" id="e-q" placeholder="Rechercher une équipe..." value="${esc(E.q)}"><select id="e-f"><option value="ALL">Toutes les équipes</option><option value="COMPLETE" ${E.f==="COMPLETE"?"selected":""}>Équipes complètes</option><option value="INCOMPLETE" ${E.f==="INCOMPLETE"?"selected":""}>Équipes incomplètes</option></select></div>
  <div class="teams-grid">${info.map(({t,m,ml,gd})=>{ const off=inactiveTeams.has(t), ok=ml.length===2&&gd.length===1; return `<article class="team-card">
  <div class="team-head"><div><span class="admin-eyebrow">ÉQUIPE</span><h3>${t}</h3></div><span class="tag ${off?"t-grey":"t-green"}">${off?"Inactive":"Active"}</span></div>
  <div class="cap"><span>Agents Mailing</span><strong>${ml.length} / 2</strong></div><div class="bar"><span style="width:${ml.length*50}%"></span></div>
  <div class="cap"><span>Agents Gold Caller</span><strong>${gd.length} / 1</strong></div><div class="bar"><span style="width:${gd.length*100}%"></span></div>
  ${m.map(a=>`<div class="member">${av(a)}<div><strong>${esc(a.firstName)} ${esc(a.lastName)}</strong><small>${ROLES[a.role]}</small></div><button title="Retirer de l'équipe" data-act="member-rm" data-id="${a.id}">×</button></div>`).join("")||`<p style="font-size:12px;color:var(--muted)">Aucun agent affecté.</p>`}
  <div class="team-foot"><span>${ok?"Équipe complète":"Places disponibles"}</span><button class="btn" ${off?"disabled":""} data-act="team-add" data-team="${t}">+ Ajouter un agent</button></div>
  <button class="btn" style="width:100%;margin-top:10px" data-act="team-toggle" data-team="${t}">${off?"Réactiver l'équipe":"Désactiver l'équipe"}</button></article>`; }).join("")}</div>`+footer("Gestion des équipes");
};

function teamAddModal(team){
  openModal(`<div class="modal-head"><div><span class="admin-eyebrow">AFFECTATION</span><h2>Ajouter à ${team}</h2></div><button type="button" data-close>×</button></div>
  <label>Rôle</label><select name="role" id="tm-role">${Object.entries(ROLES).map(([k,v])=>`<option value="${k}">${v}</option>`).join("")}</select>
  <label>Agent non affecté</label><select name="id" id="tm-id"></select>
  <div class="modal-actions"><button type="button" class="btn" data-close>Annuler</button><button class="btn primary">Ajouter</button></div>`,fd=>{
    const a=agents.find(x=>x.id===+fd.get("id")); if(!a){ alert("Aucun agent disponible. Créez-le d'abord dans « Gestion des agents »."); return false; }
    const lim=a.role==="MAILING_AGENT"?2:1; if(agents.filter(x=>x.team===team&&x.role===a.role).length>=lim){ alert("La capacité maximale pour ce rôle est atteinte."); return false; }
    a.team=team; save(); render(); });
  const fill=()=>{ $("#tm-id").innerHTML=agents.filter(a=>!a.team&&a.role===$("#tm-role").value).map(a=>`<option value="${a.id}">${esc(a.firstName)} ${esc(a.lastName)}</option>`).join("")||`<option value="">— aucun —</option>`; };
  $("#tm-role").onchange=fill; fill();
}

/* ---- Performances ---- */
const P={range:7,role:"MAILING_AGENT",team:"ALL",group:"team",bucket:"day",agent:"ALL"};
const RANGES={1:"Aujourd'hui",7:"7 jours",30:"30 jours",90:"90 jours"};
const BUCKETS={shift:"Par tranche",day:"Par jour",week:"Par semaine",month:"Par mois"};
pages["/performances"] = ()=>{
  const all=records().filter(r=>r.a.role===P.role&&r.d<P.range&&(P.team==="ALL"||r.a.team===P.team)&&(P.agent==="ALL"||r.a.id===+P.agent));
  const tot=agg(all,P.role), K=KPI[P.role];
  const groups=new Map(); all.forEach(r=>{ const k=P.group==="team"?r.a.team:r.a.id; (groups.get(k)||groups.set(k,[]).get(k)).push(r); });
  const rows=[...groups].map(([k,rs])=>({name:P.group==="team"?k:`${rs[0].a.firstName} ${rs[0].a.lastName}`,sub:P.group==="agent"?rs[0].a.team:"",...agg(rs,P.role)})).sort((a,b)=>b.score-a.score);
  const bk=new Map(); all.forEach(r=>{ const k=P.bucket==="shift"?r.shift:P.bucket==="day"?iso(r.date):P.bucket==="week"?weekKey(r.date):monthKey(r.date); (bk.get(k)||bk.set(k,[]).get(k)).push(r); });
  const series=[...bk].sort((a,b)=>a[0]<b[0]?-1:1).map(([k,rs])=>({k,...agg(rs,P.role)}));
  const lab=k=>P.bucket==="shift"?k:P.bucket==="month"?k:k.slice(8)+"/"+k.slice(5,7)+(P.bucket==="week"?" (sem.)":"");
  const sel=(id,opts,cur)=>`<select data-p="${id}">${opts.map(([v,l])=>`<option value="${v}" ${String(v)===String(cur)?"selected":""}>${l}</option>`).join("")}</select>`;
  const seg=(key,obj)=>`<div class="seg">${Object.entries(obj).map(([v,l])=>`<button data-p="${key}" data-v="${v}" class="${String(P[key])===v?"on":""}">${l}</button>`).join("")}</div>`;
  const agentOpts=[["ALL","Tous les agents"],...agents.filter(a=>a.role===P.role&&(P.team==="ALL"||a.team===P.team)).map(a=>[a.id,`${a.firstName} ${a.lastName}`])];
  return head("ADMINISTRATION / PERFORMANCE","Performances et KPI")+
  `<div class="notice"><strong>Données de démonstration</strong>Les chiffres sont générés automatiquement. Remplacez la fonction <code>records()</code> par vos données réelles (une ligne par agent × jour × tranche).</div>
  <section class="admin-section"><div class="filters">
   <div class="perf-field"><label>Période</label>${seg("range",RANGES)}</div>
   <div class="perf-field"><label>Catégorie</label>${seg("role",{MAILING_AGENT:"Mailing",GOLD_CALLER:"Gold Caller"})}</div>
   <div class="perf-field"><label>Équipe</label>${sel("team",[["ALL","Toutes les équipes"],...TEAMS.map(t=>[t,t])],P.team)}</div>
   <div class="perf-field"><label>Agent</label>${sel("agent",agentOpts,P.agent)}</div>
   <div class="perf-field"><label>Regrouper par</label>${seg("group",{team:"Équipe",agent:"Agent"})}</div></div></section>
  <section class="admin-section"><div class="admin-section-heading"><div><span class="admin-eyebrow">VUE GÉNÉRALE</span><h2>Résultats – ${RANGES[P.range]}</h2></div>${levelTag(tot.score)}</div>
  <div class="admin-stats-grid">${stat("◎","Score global",pct(tot.score),"Moyenne des 6 KPI vs objectif")}${K.names.map((n,i)=>stat("▥",n,Math.round(tot.v[i]),"Objectif : "+Math.round(K.target[i]*tot.n))).join("")}</div></section>
  <section class="admin-section"><div class="admin-section-heading"><div><span class="admin-eyebrow">ÉVOLUTION</span><h2>Score dans le temps</h2></div>${seg("bucket",BUCKETS)}</div>
  <div class="chart-box">${chart(series,lab)}<div class="legend"><span><i class="lv-red"></i>&lt; 80 % Rouge</span><span><i class="lv-green"></i>80–100 % Vert</span><span><i class="lv-violet"></i>100–120 % Violet</span><span><i class="lv-gold"></i>≥ 120 % Or</span></div></div></section>
  <section class="admin-section"><div class="admin-section-heading"><div><span class="admin-eyebrow">CLASSEMENT</span><h2>Performance par ${P.group==="team"?"équipe":"agent"}</h2></div></div>
  <div class="table-wrap"><table><thead><tr><th>#</th><th>${P.group==="team"?"ÉQUIPE":"AGENT"}</th>${K.names.map(n=>`<th class="num">${esc(n.toUpperCase())}</th>`).join("")}<th>SCORE</th><th>NIVEAU</th></tr></thead><tbody>
  ${rows.map((r,i)=>`<tr><td>${i+1}</td><td><strong>${esc(r.name)}</strong>${r.sub?`<small>${r.sub}</small>`:""}</td>${r.v.map(x=>`<td class="num">${Math.round(x)}</td>`).join("")}<td>${scoreCell(r.score)}</td><td>${levelTag(r.score)}</td></tr>`).join("")||`<tr><td colspan="10" style="text-align:center;padding:30px">Aucune donnée</td></tr>`}</tbody></table></div></section>`+footer("Performances et KPI");
};

function chart(series,lab){
  if(!series.length) return "<p>Aucune donnée.</p>";
  const w=Math.max(560,series.length*46), h=240, pad=30, max=Math.max(130,...series.map(s=>s.score)), bw=(w-pad*2)/series.length;
  const y=v=>h-pad-(v/max)*(h-pad*2);
  const col={red:"#ff8b91",green:"#5fd39a",violet:"#d3a6ff",gold:"#e8bd62"};
  return `<svg viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img" aria-label="Score par période">
  <line x1="${pad}" x2="${w-pad/2}" y1="${y(100)}" y2="${y(100)}" stroke="#823E08" stroke-dasharray="4 4"/><text x="2" y="${y(100)+4}" font-size="10" fill="#823E08">100%</text>
  ${series.map((s,i)=>{ const x=pad+i*bw+bw*.15, bh=h-pad-y(s.score);
   return `<rect x="${x}" y="${y(s.score)}" width="${bw*.7}" height="${bh}" rx="4" fill="${col[level(s.score)[0]]}"><title>${esc(lab(s.k))} : ${pct(s.score)}</title></rect>
   <text x="${x+bw*.35}" y="${y(s.score)-5}" font-size="10" text-anchor="middle" style="fill:var(--fg)">${Math.round(s.score)}</text>
   <text x="${x+bw*.35}" y="${h-10}" font-size="9" text-anchor="middle" style="fill:var(--muted)">${esc(lab(s.k))}</text>`; }).join("")}</svg>`;
}

/* ---- Placeholder (remplacé par le module Paramètres plus bas) ---- */
const placeholder=(eye,t,msg,ic)=>()=>head(eye,t)+`<div class="admin-panel admin-placeholder-panel"><div class="admin-stat-icon" style="margin:0 auto 10px">${ic}</div><strong>Module en préparation</strong><p>${msg}</p></div>`+footer(t);
pages["/parametres"]=placeholder("ADMINISTRATION / PARAMÈTRES","Paramètres","Module en préparation.","⚙");

/* ---- Présences ---- */
const PR={q:"",team:"ALL",shift:"ALL",status:"ALL"};
const STATUS={PRESENT:["Présent","t-green"],LATE:["En retard","t-orange"],ABSENT:["Absent","t-red"],PENDING:["Non pointé","t-grey"]};
function attendance(){
  return agents.filter(a=>a.active&&a.team).map(a=>{ const r=rng(a.id*31+iso(TODAY).replace(/-/g,"")*1), s=SHIFTS[a.id%4], x=r();
    const status=x<.65?"PRESENT":x<.8?"LATE":x<.9?"ABSENT":"PENDING";
    const [hh,mm]=s.start.split(":").map(Number), off=status==="LATE"?5+Math.floor(r()*20):-Math.floor(r()*8), t=hh*60+mm+off;
    return {id:a.id,name:`${a.firstName} ${a.lastName}`,role:ROLES[a.role],team:a.team,shift:s.id,status,
      checkIn:status==="PRESENT"||status==="LATE"?`${String(Math.floor(t/60)).padStart(2,"0")}:${String(t%60).padStart(2,"0")}`:null}; });
}
pages["/presences"] = ()=>{
  const all=attendance(), list=all.filter(i=>i.name.toLowerCase().includes(PR.q.toLowerCase())&&(PR.team==="ALL"||i.team===PR.team)&&(PR.shift==="ALL"||i.shift===PR.shift)&&(PR.status==="ALL"||i.status===PR.status));
  const c=s=>all.filter(i=>i.status===s).length;
  const tot=SHIFTS.reduce((s,x)=>{ const[a,b]=x.start.split(":").map(Number),[c2,d]=x.end.split(":").map(Number); return s+(c2*60+d)-(a*60+b); },0);
  return head("ADMINISTRATION / PRÉSENCES","Présences et horaires")+
  `<section class="admin-section"><div class="admin-section-heading"><div><span class="admin-eyebrow">VUE QUOTIDIENNE</span><h2>État des présences</h2></div><span class="admin-coming">Données simulées</span></div>
  <div class="admin-stats-grid">${stat("✓","Présents",c("PRESENT"),"Agents pointés présents")}${stat("◷","En retard",c("LATE"),"Agents arrivés en retard")}${stat("×","Absents",c("ABSENT"),"Absences enregistrées")}${stat("…","Non pointés",c("PENDING"),"Pointages non disponibles")}</div></section>
  <section class="admin-section"><div class="admin-section-heading"><div><span class="admin-eyebrow">ORGANISATION DU TRAVAIL</span><h2>Planning des tranches horaires</h2></div></div>
  <div class="shift-grid">${SHIFTS.map(s=>`<article class="shift-card"><span>${s.id}</span> <small>${esc(s.name)}</small><strong>${s.start} – ${s.end}</strong><small>Horaire de travail</small></article>`).join("")}</div>
  <div class="shift-total"><div><span>Durée totale journalière</span><strong>${Math.floor(tot/60)} h ${String(tot%60).padStart(2,"0")}</strong></div><p>Les horaires sont répartis en quatre tranches de travail.</p></div></section>
  <section class="admin-section"><div class="admin-section-heading"><div><span class="admin-eyebrow">CONTRÔLE DES POINTAGES</span><h2>Registre des présences</h2></div></div>
  <div class="toolbar"><input type="search" id="pr-q" placeholder="Rechercher un agent..." value="${esc(PR.q)}">
  <select data-pr="team"><option value="ALL">Toutes les équipes</option>${teamOptions(PR.team)}</select>
  <select data-pr="shift"><option value="ALL">Toutes les tranches</option>${SHIFTS.map(s=>`<option ${s.id===PR.shift?"selected":""}>${s.id}</option>`).join("")}</select>
  <select data-pr="status"><option value="ALL">Tous les statuts</option>${Object.entries(STATUS).map(([k,v])=>`<option value="${k}" ${k===PR.status?"selected":""}>${v[0]}</option>`).join("")}</select></div>
  <div class="table-wrap"><table><thead><tr><th>AGENT</th><th>FONCTION</th><th>ÉQUIPE</th><th>TRANCHE</th><th>HEURE D'ARRIVÉE</th><th>STATUT</th></tr></thead><tbody>
  ${list.map(i=>`<tr><td><strong>${esc(i.name)}</strong></td><td>${i.role}</td><td>${i.team}</td><td>${i.shift}</td><td>${i.checkIn||"—"}</td><td><span class="tag ${STATUS[i.status][1]}">${STATUS[i.status][0]}</span></td></tr>`).join("")||`<tr><td colspan="6" style="text-align:center;padding:30px">Aucun pointage disponible</td></tr>`}</tbody></table></div></section>`+footer("Présences et horaires");
};

/* ============ Routeur & événements ============ */
const view=$("#view"), layout=$("#layout");
function render(){
  const route=(location.hash.replace(/^#/,"")||"/"); const page=pages[route]||pages["/"];
  const keep=document.activeElement&&document.activeElement.id; const pos=keep&&document.activeElement.selectionStart;
  view.innerHTML=page();
  $("#nav").innerHTML=MODULES.map(m=>{ const r=m.href.slice(1); const on=r==="/"?route==="/":route.startsWith(r);
    return `<a href="${m.href}" class="${on?"active":""}" title="${m.label}"><span class="admin-nav-icon">${m.icon}</span><span class="admin-nav-text">${m.label}</span></a>`; }).join("");
  layout.classList.remove("admin-mobile-open");
  if(keep&&$("#"+keep)){ const el=$("#"+keep); el.focus(); try{ el.setSelectionRange(pos,pos); }catch{} }
}
addEventListener("hashchange",()=>{ render(); scrollTo(0,0); });
$("#collapse").onclick=()=>{ layout.classList.toggle("admin-collapsed"); $("#collapse").textContent=layout.classList.contains("admin-collapsed")?"»":"«"; };
$("#burger").onclick=()=>layout.classList.add("admin-mobile-open");
$("#overlay").onclick=()=>layout.classList.remove("admin-mobile-open");
$("#reset").onclick=()=>{ if(confirm("Réinitialiser les données de démonstration ?")){ agents=demoAgents(); inactiveTeams=new Set(); save(); render(); } };

view.addEventListener("input",e=>{
  if(e.target.id==="a-q"){ A.q=e.target.value; render(); }
  if(e.target.id==="e-q"){ E.q=e.target.value; render(); }
  if(e.target.id==="pr-q"){ PR.q=e.target.value; render(); }
});
view.addEventListener("change",e=>{
  const t=e.target;
  if(t.dataset.f){ A[t.dataset.f]=t.value; render(); }
  if(t.id==="e-f"){ E.f=t.value; render(); }
  if(t.dataset.pr){ PR[t.dataset.pr]=t.value; render(); }
  if(t.dataset.p){ P[t.dataset.p]=t.value; if(t.dataset.p==="team") P.agent="ALL"; render(); }
});
view.addEventListener("click",e=>{
  const b=e.target.closest("[data-act],[data-p][data-v]"); if(!b) return;
  if(b.dataset.p){ const k=b.dataset.p; P[k]=k==="range"?+b.dataset.v:b.dataset.v; if(k==="role") P.agent="ALL"; return render(); }
  const id=+b.dataset.id, act=b.dataset.act;
  if(act==="agent-add") agentModal();
  if(act==="agent-edit") agentModal(id);
  if(act==="agent-toggle"){ const a=agents.find(x=>x.id===id); a.active=!a.active; save(); render(); }
  if(act==="agent-del"&&confirm("Supprimer définitivement cet agent ?")){ agents=agents.filter(x=>x.id!==id); save(); render(); }
  if(act==="member-rm"&&confirm("Retirer cet agent de cette équipe ?")){ agents.find(x=>x.id===id).team=""; save(); render(); }
  if(act==="team-toggle"){ const t=b.dataset.team; inactiveTeams.has(t)?inactiveTeams.delete(t):inactiveTeams.add(t); save(); render(); }
  if(act==="team-add") teamAddModal(b.dataset.team);
});

/* ============ Thème clair / sombre (classe .dark-mode) ============ */
function applyTheme(dark){
  document.documentElement.classList.toggle("dark-mode", dark);
  try{
    localStorage.setItem("theme", dark ? "dark" : "light");
    localStorage.setItem("ccm_theme", dark ? "dark" : "light");
  }catch{}
  const icon = $("#theme-icon");
  const label = $("#theme-label");
  if (icon) icon.textContent = dark ? "☀" : "☾";
  if (label) label.textContent = dark ? "Mode clair" : "Mode sombre";
}
applyTheme(document.documentElement.classList.contains("dark-mode"));
$("#theme").onclick = () => applyTheme(!document.documentElement.classList.contains("dark-mode"));

/* ============ Déconnexion (redirection vers la page de connexion) ============ */
const LOGIN_URL = "index.html";

function logoutLogo(){
  return `<img src="images/logo.webp" alt="Logo" class="logout-logo"
    onerror="this.onerror=null;this.src='img/logo.webp';this.onerror=function(){this.replaceWith(Object.assign(document.createElement('span'),{className:'logout-logo logo-fallback',textContent:'CC'}))}">`;
}
$("#logout").onclick = () => openModal(
  `<div class="logout-box">
     ${logoutLogo()}
     <h2>Se déconnecter ?</h2>
     <p>Vous allez quitter l'espace administration.</p>
   </div>
   <div class="modal-actions" style="justify-content:center">
     <button type="button" class="btn" data-close>Annuler</button>
     <button class="btn primary">Se déconnecter</button>
   </div>`,
  () => {
    try{ sessionStorage.clear(); localStorage.removeItem("user"); }catch(e){}
    location.href = LOGIN_URL;
  }
);

/* ============ Démarrage ============ */
render();

/* ============================================================
   MODULE PARAMÈTRES (page #/parametres)
   ============================================================ */
/* ============================================================
   Page PARAMÈTRES — à charger APRÈS admin.js
   Réutilise : $, esc, head, footer, openModal, render, agents,
   SHIFTS, KPI, applyTheme, LOGIN_URL, iso, TODAY (définis dans admin.js)
   ============================================================ */
(function(){
const SKEY="ccm_settings_v1";
const clone=o=>JSON.parse(JSON.stringify(o));

/* ---------- Valeurs par défaut ---------- */
const D={
  company:{name:"CALL CENTER MANAGER",email:"",phone:"",timezone:"Indian/Antananarivo",language:"fr",currency:"MGA",logo:""},
  work:{days:[1,2,3,4,5,6],tolerance:10},
  shifts:clone(SHIFTS),
  kpi:{MAILING_AGENT:[...KPI.MAILING_AGENT.target],GOLD_CALLER:[...KPI.GOLD_CALLER.target]},
  levels:[80,100,120],
  security:{minPw:8,timeout:30,lock:5,force:true,twoFA:false},
  notif:{late:true,absent:true,belowGoal:true,daily:false,time:"19:30",channel:"email"},
  theme:"auto",
  log:[]
};
let S=clone(D);
try{
  const r=JSON.parse(localStorage.getItem(SKEY)||"null");
  if(r) for(const k in D){ if(r[k]===undefined) continue;
    S[k]=(D[k]&&typeof D[k]==="object"&&!Array.isArray(D[k]))?{...D[k],...r[k]}:r[k]; }
  if(!Array.isArray(S.shifts)||S.shifts.length!==4) S.shifts=clone(D.shifts);
}catch{}
const persist=()=>{ try{ localStorage.setItem(SKEY,JSON.stringify(S)); }catch{} };
function addLog(m){ S.log.unshift({t:new Date().toLocaleString("fr-FR"),m}); S.log=S.log.slice(0,60); }
const get=k=>k.split(".").reduce((o,x)=>o?.[x],S);
function setPath(o,path,v){ const p=path.split("."); const last=p.pop(); p.reduce((a,x)=>a[x],o)[last]=v; }

/* ---------- Application des réglages à l'interface ---------- */
let idleT;
function idle(){ clearTimeout(idleT); const m=+S.security.timeout; if(!m) return;
  idleT=setTimeout(()=>{ try{ sessionStorage.clear(); }catch{} location.href=LOGIN_URL; },m*60000); }
["click","keydown","scroll","mousemove"].forEach(e=>addEventListener(e,idle,{passive:true}));

function applyThemePref(startup){
  if(S.theme==="auto"){ if(!startup){ applyTheme(matchMedia("(prefers-color-scheme: dark)").matches);
      try{ localStorage.removeItem("theme"); localStorage.removeItem("ccm_theme"); }catch{} } }
  else applyTheme(S.theme==="dark");
}
function apply(startup){
  const c=S.company, w=c.name.trim().split(/\s+/);
  const st=$(".admin-brand-text strong"), sm=$(".admin-brand-text small");
  if(st&&sm){ st.textContent=w.length>1?w.slice(0,-1).join(" "):c.name; sm.textContent=w.length>1?w[w.length-1]:""; }
  document.title=c.name+" – Administration";
  if(c.logo){ let el=$(".admin-brand-logo");
    if(el&&el.tagName!=="IMG"){ const im=document.createElement("img"); im.className="admin-brand-logo"; im.alt="Logo"; el.replaceWith(im); el=im; }
    if(el) el.src=c.logo; }
  S.shifts.forEach((s,i)=>Object.assign(SHIFTS[i],{name:s.name,start:s.start,end:s.end}));
  ["MAILING_AGENT","GOLD_CALLER"].forEach(r=>S.kpi[r].forEach((v,i)=>{ KPI[r].target[i]=v; }));
  window.level=s=>{ const[a,b,c2]=S.levels;
    return s<a?["red","ROUGE","Sous l'objectif"]:s<b?["green","VERT","Objectif atteint"]:s<c2?["violet","VIOLET","Très bonne"]:["gold","OR","Exceptionnelle"]; };
  applyThemePref(startup); idle();
}

/* ---------- Petits constructeurs HTML ---------- */
const f=(label,input,hint="")=>`<div class="set-field"><label>${label}</label>${input}${hint?`<small class="hint">${hint}</small>`:""}</div>`;
const inp=(k,type="text",extra="")=>`<input data-k="${k}" type="${type}" value="${esc(get(k)??"")}" ${extra}>`;
const sel=(k,opts)=>`<select data-k="${k}">${opts.map(([v,l])=>`<option value="${v}" ${String(get(k))===String(v)?"selected":""}>${l}</option>`).join("")}</select>`;
const sw=(k,t,d)=>`<label class="set-switch"><span><strong>${t}</strong><small>${d}</small></span><input type="checkbox" data-k="${k}" ${get(k)?"checked":""}><i></i></label>`;
const mins=t=>{ const[a,b]=String(t).split(":").map(Number); return a*60+b; };
const fmt=m=>`${Math.floor(m/60)} h ${String(m%60).padStart(2,"0")}`;
const DAYS=[[1,"Lun"],[2,"Mar"],[3,"Mer"],[4,"Jeu"],[5,"Ven"],[6,"Sam"],[7,"Dim"]];
const TZ=[["Indian/Antananarivo","Madagascar (UTC+3)"],["Indian/Mauritius","Maurice (UTC+4)"],["Indian/Reunion","La Réunion (UTC+4)"],["Europe/Paris","France (Paris)"],["Africa/Abidjan","UTC (Abidjan)"],["UTC","UTC"]];

/* ---------- Onglets ---------- */
const TABS=[
  ["general","Entreprise","⌂","ENTREPRISE","Informations générales","Identité du centre d'appels, contact, région et logo.","Appliqué immédiatement (nom et logo)"],
  ["hours","Horaires","◷","ORGANISATION DU TRAVAIL","Horaires et tranches","Jours ouvrés, tolérance de retard et plages horaires des 4 tranches.","Tranches appliquées immédiatement"],
  ["kpi","Objectifs & KPI","▥","PERFORMANCE","Objectifs et niveaux","Objectifs par tranche et par agent, seuils des niveaux Rouge / Vert / Violet / Or.","Appliqué immédiatement"],
  ["security","Sécurité","⚿","ACCÈS ET SÉCURITÉ","Sécurité des comptes","Mots de passe, session et verrouillage.","Expiration de session appliquée ; le reste sera appliqué côté serveur"],
  ["notif","Notifications","✉","ALERTES","Notifications et rapports","Choisissez les alertes envoyées à l'administrateur.","Enregistré — envoi après connexion au backend"],
  ["appearance","Apparence","◐","INTERFACE","Apparence","Thème de l'interface et charte de couleurs.","Appliqué immédiatement"],
  ["data","Données","⇅","DONNÉES","Données et sauvegarde","Export, import et réinitialisation.",""],
  ["log","Journal","☰","TRAÇABILITÉ","Journal des modifications","Historique des changements de paramètres.",""],
];
let T="general";

const PANELS={
general:()=>`<div class="set-grid">
  ${f("Nom du centre d'appels",inp("company.name","text",'required maxlength="40"'))}
  ${f("E-mail de contact",inp("company.email","email",'placeholder="contact@exemple.com"'))}
  ${f("Téléphone",inp("company.phone","tel",'placeholder="+261 ..."'))}
  ${f("Fuseau horaire",sel("company.timezone",TZ))}
  ${f("Langue",sel("company.language",[["fr","Français"],["en","English"],["mg","Malagasy"]]),"Préférence enregistrée (interface actuellement en français).")}
  ${f("Devise",sel("company.currency",[["MGA","Ariary (MGA)"],["EUR","Euro (EUR)"],["USD","Dollar (USD)"]]))}
  </div>
  <div class="set-logo-row"><div class="set-logo">${S.company.logo?`<img src="${S.company.logo}" alt="Logo">`:"CC"}</div>
  <div><strong>Logo de l'entreprise</strong><small class="hint">PNG, JPG ou WEBP — affiché dans le menu latéral.</small>
  <div class="set-btns"><label class="btn" for="st-logo">Choisir un logo</label><input type="file" id="st-logo" accept="image/*" hidden><button type="button" class="btn" data-sa="logo-del">Retirer</button></div></div></div>`,

hours:()=>{ const tot=S.shifts.reduce((s,x)=>s+Math.max(0,mins(x.end)-mins(x.start)),0);
  return `<div class="set-block"><h3>Jours ouvrés</h3><div class="set-days">${DAYS.map(([n,l])=>`<label class="chip"><input type="checkbox" data-day="${n}" ${S.work.days.includes(n)?"checked":""}><span>${l}</span></label>`).join("")}</div></div>
  <div class="set-grid">${f("Tolérance de retard (minutes)",inp("work.tolerance","number",'min="0" max="60"'),"Au-delà, l'agent est marqué « En retard ».")}</div>
  <div class="set-block"><h3>Tranches horaires</h3>
  <div class="table-wrap"><table class="set-table"><thead><tr><th>CODE</th><th>LIBELLÉ</th><th>DÉBUT</th><th>FIN</th><th>DURÉE</th></tr></thead><tbody>
  ${S.shifts.map((s,i)=>`<tr><td><strong>${esc(s.id)}</strong></td><td><input data-k="shifts.${i}.name" value="${esc(s.name)}"></td><td><input type="time" data-k="shifts.${i}.start" value="${s.start}"></td><td><input type="time" data-k="shifts.${i}.end" value="${s.end}"></td><td>${fmt(Math.max(0,mins(s.end)-mins(s.start)))}</td></tr>`).join("")}</tbody></table></div>
  <div class="shift-total"><div><span>Durée totale journalière</span><strong>${fmt(tot)}</strong></div><p>Les tranches ne doivent pas se chevaucher.</p></div></div>`; },

kpi:()=>{ const card=(role,title,tag)=>`<div class="set-kpi"><div class="set-kpi-head"><strong>${title}</strong><span class="tag ${tag}">${role==="MAILING_AGENT"?"MAILING":"GOLD CALLER"}</span></div>
  <table class="set-table"><thead><tr><th>INDICATEUR</th><th>OBJECTIF / TRANCHE</th><th>OBJECTIF / JOUR</th></tr></thead><tbody>
  ${KPI[role].names.map((n,i)=>`<tr><td>${esc(n)}</td><td><input type="number" step="0.5" min="0.5" data-k="kpi.${role}.${i}" value="${S.kpi[role][i]}"></td><td>${+(S.kpi[role][i]*S.shifts.length).toFixed(1)}</td></tr>`).join("")}</tbody></table></div>`;
  const L=S.levels;
  return `<div class="set-two">${card("MAILING_AGENT","Agents Mailing","t-violet")}${card("GOLD_CALLER","Agents Gold Caller","t-gold")}</div>
  <div class="set-block"><h3>Seuils des niveaux (en % de l'objectif)</h3>
  <div class="set-grid">${f("Vert à partir de",inp("levels.0","number",'min="1" max="300"'),"En dessous : ROUGE")}${f("Violet à partir de",inp("levels.1","number",'min="1" max="300"'))}${f("Or à partir de",inp("levels.2","number",'min="1" max="300"'))}</div>
  <div class="set-levels"><div class="lv-red"><b>ROUGE</b>&lt; ${L[0]} %</div><div class="lv-green"><b>VERT</b>${L[0]} – ${L[1]} %</div><div class="lv-violet"><b>VIOLET</b>${L[1]} – ${L[2]} %</div><div class="lv-gold"><b>OR</b>≥ ${L[2]} %</div></div></div>`; },

security:()=>`<div class="set-grid">
  ${f("Longueur minimale du mot de passe",inp("security.minPw","number",'min="6" max="32"'))}
  ${f("Expiration de session (minutes)",inp("security.timeout","number",'min="0" max="480"'),"0 = jamais. Déconnexion automatique après inactivité.")}
  ${f("Verrouillage après N échecs",inp("security.lock","number",'min="3" max="10"'))}</div>
  ${sw("security.force","Changement de mot de passe obligatoire","Demander un nouveau mot de passe à la première connexion d'un agent.")}
  ${sw("security.twoFA","Authentification à deux facteurs (administrateurs)","Code de vérification supplémentaire à la connexion.")}`,

notif:()=>`${sw("notif.late","Alerte de retard","Prévenir quand un agent dépasse la tolérance de retard.")}
  ${sw("notif.absent","Alerte d'absence","Prévenir quand un agent n'a pas pointé sa tranche.")}
  ${sw("notif.belowGoal","Objectif non atteint","Prévenir quand une équipe passe au niveau ROUGE.")}
  ${sw("notif.daily","Rapport quotidien","Envoyer un résumé des performances et des présences.")}
  <div class="set-grid" style="margin-top:16px">${f("Canal d'envoi",sel("notif.channel",[["email","E-mail"],["app","Dans l'application"],["both","E-mail + application"]]))}${f("Heure du rapport",inp("notif.time","time"))}</div>`,

appearance:()=>`<div class="set-block"><h3>Thème</h3><div class="set-themes">
  ${[["light","Clair","☀"],["dark","Sombre","☾"],["auto","Automatique","◐"]].map(([v,l,i])=>`<label class="set-theme"><input type="radio" name="theme" data-k="theme" value="${v}" ${S.theme===v?"checked":""}><span><i>${i}</i>${l}</span></label>`).join("")}</div></div>
  <div class="set-block"><h3>Charte de couleurs</h3><div class="set-palette">
  ${[["--p","Violet principal"],["--a","Marron accent"],["--gold","Or / pêche"],["--hl","Surbrillance"],["--soft","Fond doux"],["--line","Bordures"]].map(([v,l])=>`<div><span style="background:var(${v})"></span><b>${l}</b><small>${v}</small></div>`).join("")}</div></div>`,

data:()=>{ let kb=0; try{ kb=Math.round(JSON.stringify(localStorage).length/1024); }catch{}
  return `<div class="admin-stats-grid" style="margin-bottom:18px">
  <article class="admin-stat-card"><span class="admin-stat-icon">♙</span><span>Agents enregistrés</span><strong>${agents.length}</strong><small>Stockage local</small></article>
  <article class="admin-stat-card"><span class="admin-stat-icon">⇅</span><span>Espace utilisé</span><strong>${kb} Ko</strong><small>localStorage</small></article></div>
  <div class="set-actions">
   <div><strong>Exporter une sauvegarde</strong><small>Fichier JSON avec paramètres et agents (contient les empreintes des mots de passe : à conserver en lieu sûr).</small><button type="button" class="btn primary" data-sa="export">Télécharger</button></div>
   <div><strong>Importer une sauvegarde</strong><small>Remplace les paramètres et les agents actuels.</small><button type="button" class="btn" data-sa="import">Choisir un fichier</button><input type="file" id="st-import" accept="application/json" hidden></div>
   <div><strong>Réinitialiser les paramètres</strong><small>Rétablit toutes les valeurs par défaut (agents conservés).</small><button type="button" class="btn danger" data-sa="reset-all">Réinitialiser</button></div>
   <div><strong>Réinitialiser les agents de démonstration</strong><small>Recharge les 15 agents d'exemple.</small><button type="button" class="btn danger" data-sa="reset-demo">Réinitialiser</button></div></div>`; },

log:()=>`<div class="table-wrap"><table><thead><tr><th>DATE</th><th>MODIFICATION</th></tr></thead><tbody>
  ${S.log.map(l=>`<tr><td>${esc(l.t)}</td><td>${esc(l.m)}</td></tr>`).join("")||`<tr><td colspan="2" style="text-align:center;padding:30px">Aucune modification enregistrée</td></tr>`}</tbody></table></div>
  <div class="set-foot"><button type="button" class="btn danger" data-sa="log-clear" ${S.log.length?"":"disabled"}>Vider le journal</button></div>`,
};

/* ---------- Page ---------- */
pages["/parametres"]=()=>{
  const t=TABS.find(x=>x[0]===T)||TABS[0], editable=!["data","log"].includes(t[0]);
  return head("ADMINISTRATION / PARAMÈTRES","Paramètres")+
  `<div class="set-layout"><nav class="set-tabs" aria-label="Sections des paramètres">
  ${TABS.map(x=>`<button type="button" class="set-tab ${x[0]===t[0]?"on":""}" data-st="${x[0]}"><i>${x[2]}</i><span>${x[1]}</span></button>`).join("")}</nav>
  <section class="set-panel" id="st-panel"><div class="set-panel-head"><div><span class="admin-eyebrow">${t[3]}</span><h2>${t[4]}</h2><p>${t[5]}</p></div>${t[6]?`<span class="admin-coming">${t[6]}</span>`:""}</div>
  ${PANELS[t[0]]()}
  ${editable?`<div class="set-foot"><button type="button" class="btn" data-sa="reset-tab">Valeurs par défaut</button><button type="button" class="btn primary" data-sa="save">Enregistrer</button></div>`:""}</section></div>`+footer("Paramètres");
};

/* ---------- Enregistrement & validation ---------- */
function toast(msg,err){ const d=document.createElement("div"); d.className="toast"+(err?" err":""); d.textContent=msg; document.body.appendChild(d); setTimeout(()=>d.remove(),2800); }
function validate(tab,d){
  const num=v=>typeof v==="number"&&isFinite(v);
  if(tab==="general"){ if(!d.company.name.trim()) return "Le nom du centre est obligatoire."; if(d.company.email&&!/^\S+@\S+\.\S+$/.test(d.company.email)) return "Adresse e-mail invalide."; }
  if(tab==="hours"){ if(!d.work.days.length) return "Sélectionnez au moins un jour ouvré.";
    if(!num(d.work.tolerance)||d.work.tolerance<0||d.work.tolerance>60) return "La tolérance doit être comprise entre 0 et 60 minutes.";
    for(let i=0;i<d.shifts.length;i++){ const s=d.shifts[i];
      if(!/^\d{2}:\d{2}$/.test(s.start)||!/^\d{2}:\d{2}$/.test(s.end)) return `Horaires incomplets pour ${s.id}.`;
      if(mins(s.start)>=mins(s.end)) return `${s.id} : l'heure de fin doit suivre l'heure de début.`;
      if(!s.name.trim()) return `${s.id} : libellé obligatoire.`;
      if(i&&mins(s.start)<mins(d.shifts[i-1].end)) return `${s.id} chevauche ${d.shifts[i-1].id}.`; } }
  if(tab==="kpi"){ for(const r in d.kpi) if(d.kpi[r].some(v=>!num(v)||v<=0)) return "Tous les objectifs doivent être supérieurs à 0.";
    const L=d.levels; if(L.some(v=>!num(v)||v<=0)||!(L[0]<L[1]&&L[1]<L[2])) return "Les seuils doivent être croissants (Vert < Violet < Or)."; }
  if(tab==="security"){ const s=d.security;
    if(!num(s.minPw)||s.minPw<6||s.minPw>32) return "Longueur de mot de passe : entre 6 et 32.";
    if(!num(s.timeout)||s.timeout<0||s.timeout>480) return "Expiration de session : entre 0 et 480 minutes.";
    if(!num(s.lock)||s.lock<3||s.lock>10) return "Verrouillage : entre 3 et 10 échecs."; }
  if(tab==="notif"&&!/^\d{2}:\d{2}$/.test(d.notif.time)) return "Heure du rapport invalide.";
  return "";
}
function saveTab(tab){
  const p=$("#st-panel"), d=clone(S);
  p.querySelectorAll("[data-k]").forEach(el=>{
    if(el.type==="radio"&&!el.checked) return;
    setPath(d,el.dataset.k,el.type==="checkbox"?el.checked:el.type==="number"?parseFloat(el.value):el.value); });
  if(tab==="hours") d.work.days=[...p.querySelectorAll("[data-day]:checked")].map(x=>+x.dataset.day);
  const err=validate(tab,d); if(err){ toast(err,true); return; }
  if(tab==="general") d.company.name=d.company.name.trim();
  S=d; addLog(`Paramètres « ${TABS.find(x=>x[0]===tab)[1]} » enregistrés`); persist();
  apply(false); toast("Paramètres enregistrés"); render();
}
const TAB_KEYS={general:["company"],hours:["work","shifts"],kpi:["kpi","levels"],security:["security"],notif:["notif"],appearance:["theme"]};

function readLogo(file){ return new Promise((ok,ko)=>{ const r=new FileReader(); r.onerror=ko;
  r.onload=()=>{ const im=new Image(); im.onerror=ko; im.onload=()=>{ const k=Math.min(1,256/Math.max(im.width,im.height)), c=document.createElement("canvas");
    c.width=Math.round(im.width*k); c.height=Math.round(im.height*k); c.getContext("2d").drawImage(im,0,0,c.width,c.height); ok(c.toDataURL("image/png")); }; im.src=r.result; };
  r.readAsDataURL(file); }); }

/* ---------- Événements (délégation sur #view) ---------- */
view.addEventListener("click",e=>{
  const tb=e.target.closest("[data-st]"); if(tb){ T=tb.dataset.st; render(); return; }
  const b=e.target.closest("[data-sa]"); if(!b) return; const a=b.dataset.sa;
  if(a==="save") saveTab(T);
  if(a==="reset-tab"&&confirm("Rétablir les valeurs par défaut de cet onglet ?")){
    (TAB_KEYS[T]||[]).forEach(k=>{ S[k]=clone(D[k]); }); addLog(`Valeurs par défaut rétablies (${TABS.find(x=>x[0]===T)[1]})`); persist(); apply(false); toast("Valeurs par défaut rétablies"); render(); }
  if(a==="logo-del"){ S.company.logo=""; const el=$(".admin-brand-logo"); if(el&&el.tagName==="IMG") el.src="images/logo.webp"; addLog("Logo retiré"); persist(); render(); }
  if(a==="export"){ const blob=new Blob([JSON.stringify({version:1,exportedAt:new Date().toISOString(),settings:S,agents,inactiveTeams:[...inactiveTeams]},null,2)],{type:"application/json"});
    const l=document.createElement("a"); l.href=URL.createObjectURL(blob); l.download="ccm-sauvegarde-"+iso(TODAY)+".json"; l.click(); setTimeout(()=>URL.revokeObjectURL(l.href),1000); addLog("Sauvegarde exportée"); persist(); }
  if(a==="import") $("#st-import").click();
  if(a==="reset-all"&&confirm("Réinitialiser tous les paramètres ?")){ S=clone(D); addLog("Tous les paramètres réinitialisés"); persist(); apply(false); toast("Paramètres réinitialisés"); render(); }
  if(a==="reset-demo"&&confirm("Remplacer les agents actuels par les agents de démonstration ?")){ agents=demoAgents(); inactiveTeams=new Set(); save(); addLog("Agents de démonstration rechargés"); persist(); toast("Agents réinitialisés"); render(); }
  if(a==="log-clear"&&confirm("Vider le journal ?")){ S.log=[]; persist(); render(); }
});
view.addEventListener("change",async e=>{
  const t=e.target;
  if(t.id==="st-logo"&&t.files[0]){ try{ S.company.logo=await readLogo(t.files[0]); addLog("Logo mis à jour"); persist(); apply(false); toast("Logo mis à jour"); render(); }catch{ toast("Image illisible.",true); } }
  if(t.id==="st-import"&&t.files[0]){ try{
      const d=JSON.parse(await t.files[0].text());
      if(!Array.isArray(d.agents)&&!d.settings) throw 0;
      if(!confirm("Importer cette sauvegarde ? Les données actuelles seront remplacées.")) return;
      if(d.settings) S={...clone(D),...d.settings};
      if(Array.isArray(d.agents)){ agents=d.agents; inactiveTeams=new Set(d.inactiveTeams||[]); save(); }
      addLog("Sauvegarde importée"); persist(); apply(false); toast("Sauvegarde importée"); render();
    }catch{ toast("Fichier de sauvegarde invalide.",true); } }
});
/* Le bouton thème de la sidebar met à jour la préférence */
$("#theme").addEventListener("click",()=>{ S.theme=document.documentElement.classList.contains("dark-mode")?"dark":"light"; persist(); });

apply(true);
render();
})();