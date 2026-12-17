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
  t.textContent = text;
  t.classList.add('show');
  clearTimeout(toast.id);
  toast.id = setTimeout(() => t.classList.remove('show'), 2200);
}

// ✅ Récupère le nom d'utilisateur mémorisé à la connexion
function currentUser() {
  try { return localStorage.getItem('user') || ''; } catch (e) { return ''; }
}

// ✅ Génère les initiales à partir du nom complet
// Ex. : "RANDRIANAIVO Johary" → "RJ"
function initialsOf(name) {
  const clean = (name || '').trim();
  if (!clean) return '?';
  const parts = clean.split(/\s+/).filter(Boolean);
  if (parts.length === 1) return parts[0][0].toUpperCase();
  // 1re lettre du 1er mot + 1re lettre du dernier mot
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

// ✅ Avatar circulaire avec initiales
function userAvatar(name) {
  return `<span class="avatar">${initialsOf(name)}</span>`;
}

// ✅ Icône selon le rôle de la page (utilisée si pas de nom)
function userIcon(role) {
  const r = (role || '').toLowerCase();
  if (r.includes('admin')) return '🛡️';
  if (r.includes('gold'))  return '⭐';
  if (r.includes('mailing')) return '💬';
  return '👤';
}

// Barre latérale des indicateurs, commune aux 3 utilisateurs
function layout(role, indicators) {
  const user = currentUser();

  // Si un nom est saisi → avatar + nom + rôle
  // Sinon → icône + rôle par défaut
  const displayRole = user
    ? `${userAvatar(user)} <span>${user}</span> — <span style="opacity:.85">${role}</span>`
    : `${userIcon(role)} <span>${role}</span>`;

  const items = indicators.map(([cls, label, color, value, width]) =>
    `<li class="${cls}"><span>${label}<em>${color}</em></span><b>${value}</b><i style="--w:${width}"></i></li>`).join('');
  $('.view').insertAdjacentHTML('afterbegin', `<aside class="side"><img class="logo" src="img/logo.webp" alt="Logo">
    <strong>Call Center Manager</strong><p class="user-line">${displayRole}</p><h2>Indicateurs de<br>performance</h2><ul>${items}</ul></aside>`);
}

document.body.insertAdjacentHTML('beforeend', '<button id="theme" type="button"></button><p id="toast" role="status"></p>');

// Boutons d'action : comportement par défaut (chaque page peut le remplacer)
$$('.actions button').forEach(b => {
  b.onclick = () => toast(b.textContent + ' : à relier au serveur');
});
$$('.logout').forEach(b => b.onclick = () => {
  try { localStorage.removeItem('user'); } catch (e) {}
  location.href = 'index.html';
});

// Mode sombre : le choix est mémorisé dans le navigateur
function syncTheme() {
  const dark = document.documentElement.classList.contains('dark-mode');
  $('#theme').textContent = dark ? 'Mode clair' : 'Mode sombre';
}
$('#theme').onclick = () => {
  const dark = document.documentElement.classList.toggle('dark-mode');
  try { localStorage.setItem('theme', dark ? 'dark' : 'light'); } catch (e) {}
  syncTheme();
};
syncTheme();

// ✅ Ajoute le nom de l'utilisateur dans le titre de l'onglet
const user = currentUser();
if (user) document.title = user + ' | ' + document.title;