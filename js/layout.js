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

// Barre latérale des indicateurs, commune aux 3 utilisateurs
function layout(role, indicators) {
  const user = currentUser();
  // Si un utilisateur est connecté, on affiche son nom à la place du rôle par défaut
  const displayRole = user ? `${user} — ${role}` : role;

  const items = indicators.map(([cls, label, color, value, width]) =>
    `<li class="${cls}"><span>${label}<em>${color}</em></span><b>${value}</b><i style="--w:${width}"></i></li>`).join('');
  $('.view').insertAdjacentHTML('afterbegin', `<aside class="side"><img class="logo" src="img/logo.webp" alt="Logo">
    <strong>Call Center Manager</strong><p>${displayRole}</p><h2>Indicateurs de<br>performance</h2><ul>${items}</ul></aside>`);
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