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

// Récupère le nom d'utilisateur mémorisé à la connexion
function currentUser() {
  try { return localStorage.getItem('user') || ''; } catch (e) { return ''; }
}

// Génère les initiales : "RANDRIANAIVO Johary" → "RJ"
function initialsOf(name) {
  const clean = (name || '').trim();
  if (!clean) return '?';
  const parts = clean.split(/\s+/).filter(Boolean);
  if (parts.length === 1) return parts[0][0].toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function userAvatar(name) {
  return `<span class="avatar">${initialsOf(name)}</span>`;
}

function userIcon(role) {
  const r = (role || '').toLowerCase();
  if (r.includes('admin')) return '🛡️';
  if (r.includes('gold'))  return '⭐';
  if (r.includes('mailing')) return '💬';
  return '👤';
}

function layout(role, indicators) {
  const user = currentUser();
  const displayRole = user
    ? `${userAvatar(user)} <span>${user}</span> — <span style="opacity:.85">${role}</span>`
    : `${userIcon(role)} <span>${role}</span>`;

  const items = indicators.map(([cls, label, color, value, width]) =>
    `<li class="${cls}"><span>${label}<em>${color}</em></span><b>${value}</b><i style="--w:${width}"></i></li>`).join('');
  $('.view').insertAdjacentHTML('afterbegin', `<aside class="side">
    <img class="logo" src="img/logo.webp" alt="Logo">
    <strong>Call Center Manager</strong>
    <p class="user-line">${displayRole}</p>
    <h2>Indicateurs de<br>performance</h2>
    <ul>${items}</ul>
  </aside>`);
}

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

/* ============================================================
   ✅ Modale de déconnexion avec logo — DÉDIÉE (ne dépend pas de openModal)
   ============================================================ */

function logoutLogo() {
  return `<img src="images/logo.webp" alt="Logo" class="logout-logo"
    onerror="this.onerror=null;this.src='img/logo.webp';this.onerror=function(){this.replaceWith(Object.assign(document.createElement('span'),{className:'logout-logo logo-fallback',textContent:'CC'}))}">`;
}

function openLogoutModal() {
  // Supprime une éventuelle modale déjà ouverte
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
    try {
      sessionStorage.clear();
      localStorage.removeItem("user");
    } catch (e) {}
    location.href = "index.html";
  };

  // Focus sur le bouton "Se déconnecter"
  const confirmBtn = overlay.querySelector('.logout-confirm');
  if (confirmBtn) confirmBtn.focus();

  // Échap pour fermer
  const onEsc = e => {
    if (e.key === 'Escape') {
      close();
      document.removeEventListener('keydown', onEsc);
    }
  };
  document.addEventListener('keydown', onEsc);
}

// ✅ Bind UNIQUE sur tous les boutons .logout (après chargement complet)
document.addEventListener('DOMContentLoaded', () => {
  $$('.logout').forEach(b => {
    b.onclick = (e) => {
      e.preventDefault();
      openLogoutModal();
    };
  });
});