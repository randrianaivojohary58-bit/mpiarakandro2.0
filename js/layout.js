const $ = s => document.querySelector(s);
const $$ = s => document.querySelectorAll(s);

function el(tag, text, cls) {
  const e = document.createElement(tag);
  e.textContent = text;
  if (cls) e.className = cls;
  return e;
}

function toast(text) {
  const t = $('#toast');
  if (!t) return;
  t.textContent = text;
  t.classList.add('show');
  clearTimeout(toast.id);
  toast.id = setTimeout(() => t.classList.remove('show'), 2200);
}

function currentUser() {
  try { return localStorage.getItem('user') || ''; } catch (e) { return ''; }
}

function initialsOf(name) {
  const clean = (name || '').trim();
  if (!clean) return '?';
  const parts = clean.split(/\s+/).filter(Boolean);
  if (parts.length === 1) return parts[0][0].toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function userAvatar(name) { return `<span class="avatar">${initialsOf(name)}</span>`; }

function userIcon(role) {
  const r = (role || '').toLowerCase();
  if (r.includes('admin')) return '🛡️';
  if (r.includes('gold'))  return '⭐';
  if (r.includes('mailing')) return '💬';
  return '👤';
}

// ---------- Construction du header ----------
function buildAsideHTML(role, indicators) {
  const user = currentUser();
  const displayRole = user
    ? `${userAvatar(user)} <span>${user}</span> — <span style="opacity:.85">${role}</span>`
    : `${userIcon(role)} <span>${role}</span>`;

  const items = indicators.map(([cls, label, color, value, width]) =>
    `<li class="${cls}" data-kpi="${label}">
       <span>${label}<em>${color}</em></span>
       <b>${value}</b>
       <i style="--w:${width}"></i>
     </li>`).join('');

  return `<aside class="side" data-role="${role}">
    <img class="logo" src="img/logo.webp" alt="Logo">
    <strong>Call Center Manager</strong>
    <p class="user-line">${displayRole}</p>
    <h2>Indicateurs de<br>performance</h2>
    <ul>${items}</ul>
  </aside>`;
}

// ---------- layout() : crée ou remplace (pas de doublon) ----------
function layout(role, indicators) {
  const existing = $('.side');
  const html = buildAsideHTML(role, indicators);
  if (existing) existing.outerHTML = html;
  else {
    const view = $('.view');
    if (view) view.insertAdjacentHTML('afterbegin', html);
  }
}

// ---------- updateStats() robuste ----------
window.updateStats = function (stats, teamName) {
  const s = stats || {};
  const side = $('.side');
  if (!side) { console.warn('[layout] updateStats: .side introuvable'); return; }

  const keyMap = {
    'Relances faites':   'relances_faites',
    'Conversations':     'conversations',
    'Ventes':            'ventes',
    'Prospects traités': 'prospects_traites',
  };

  let updated = 0;

  // Stratégie 1 : par data-kpi
  side.querySelectorAll('li').forEach(li => {
    const kpi = li.dataset.kpi || li.querySelector('span')?.textContent?.trim();
    if (!kpi) return;
    // Normalise le libellé (retire la partie "Rouge/Vert/...")
    const cleanLabel = Object.keys(keyMap).find(k => kpi.startsWith(k));
    if (!cleanLabel) return;

    const key = keyMap[cleanLabel];
    const stat = s[key];
    if (!stat) return;

    const raw    = stat.raw ?? 0;
    const points = stat.points ?? stat.value ?? 0;
    const color  = stat.color || 'rouge';

    const b = li.querySelector('b');
    if (b) {
      const pts = (Math.round(points * 100) / 100).toString();
      b.textContent = raw > 0 ? `${pts} pts (${raw})` : `${pts} pts`;
    }

    li.classList.remove('rouge', 'vert', 'violet', 'gold');
    li.classList.add(color);

    const em = li.querySelector('em');
    if (em) em.textContent = color.charAt(0).toUpperCase() + color.slice(1);

    updated++;
  });

  console.log(`[layout] updateStats: ${updated} KPI mis à jour`);
};

window.renderStats = function (stats, teamName) {
  layout(`Agent Mailing${teamName ? ', ' + teamName : ''}`, [
    ['rouge',  'Relances faites',   'Rouge',  '0 pts', '0%'],
    ['vert',   'Conversations',     'Vert',   '0 pts', '0%'],
    ['violet', 'Ventes',            'Violet', '0 pts', '0%'],
    ['gold',   'Prospects traités', 'Gold',   '0 pts', '0%'],
  ]);
  window.updateStats(stats, teamName);
};

document.body.insertAdjacentHTML('beforeend',
  '<button id="theme" type="button"></button><p id="toast" role="status"></p>');

$$('.actions button').forEach(b => {
  b.onclick = () => toast(b.textContent + ' : à relier au serveur');
});

function syncTheme() {
  const dark = document.documentElement.classList.contains('dark-mode');
  const btn = $('#theme');
  if (btn) btn.textContent = dark ? 'Mode clair' : 'Mode sombre';
}
const themeBtn = $('#theme');
if (themeBtn) {
  themeBtn.onclick = () => {
    const dark = document.documentElement.classList.toggle('dark-mode');
    try { localStorage.setItem('theme', dark ? 'dark' : 'light'); } catch (e) {}
    syncTheme();
  };
}
syncTheme();

const user = currentUser();
if (user) document.title = user + ' | ' + document.title;

/* Modale déconnexion */
function logoutLogo() {
  return `<img src="images/logo.webp" alt="Logo" class="logout-logo"
    onerror="this.onerror=null;this.src='img/logo.webp';this.onerror=function(){this.replaceWith(Object.assign(document.createElement('span'),{className:'logout-logo logo-fallback',textContent:'CC'}))}">`;
}

function openLogoutModal() {
  const old = document.querySelector('#logoutOverlay');
  if (old) old.remove();

  const overlay = document.createElement('div');
  overlay.id = 'logoutOverlay';
  overlay.className = 'logout-overlay';
  overlay.innerHTML = `
    <div class="logout-modal" role="dialog" aria-modal="true" aria-labelledby="logoutTitle">
      <div class="logout-box">
        ${logoutLogo()}
        <h2 id="logoutTitle">Se déconnecter ?</h2>
        <p>Vous allez quitter la session.</p>
      </div>
      <div class="logout-actions">
        <button type="button" class="btn logout-cancel">Annuler</button>
        <button type="button" class="btn primary logout-confirm">Se déconnecter</button>
      </div>
    </div>`;
  document.body.append(overlay);

  const close = () => overlay.remove();
  overlay.querySelector('.logout-cancel').onclick = close;
  overlay.onclick = e => { if (e.target === overlay) close(); };
  overlay.querySelector('.logout-confirm').onclick = () => {
    try { sessionStorage.clear(); localStorage.removeItem("user"); } catch (e) {}
    location.href = "index.html";
  };

  const confirmBtn = overlay.querySelector('.logout-confirm');
  if (confirmBtn) confirmBtn.focus();

  const onEsc = e => {
    if (e.key === 'Escape') { close(); document.removeEventListener('keydown', onEsc); }
  };
  document.addEventListener('keydown', onEsc);
}

document.addEventListener('DOMContentLoaded', () => {
  $$('.logout').forEach(b => {
    b.onclick = (e) => { e.preventDefault(); openLogoutModal(); };
  });
});