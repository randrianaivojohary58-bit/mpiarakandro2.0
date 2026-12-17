const $ = s => document.querySelector(s);
const $$ = s => document.querySelectorAll(s);

const prospects = [
  { name: 'Hery Andria', note: 'Demande les tarifs', time: '10:42', msgs: [
    ['them', 'Bonjour, pouvez-vous m’envoyer les tarifs ?'],
    ['me', 'Bonjour Hery, voici nos formules. Laquelle vous intéresse ?'],
    ['them', 'La formule mensuelle, je pense.']] },
  { name: 'Miora Rakoto', note: 'Relance en retard', time: 'Hier', msgs: [] },
  { name: 'Tojo Randria', note: 'Intéressé', time: 'Lun.', msgs: [] },
  { name: 'Fara Rabe', note: 'Nouveau prospect', time: 'Lun.', msgs: [] }
];
let current = prospects[0];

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

function renderList() {
  const q = $('#search').value.toLowerCase();
  $('#prospects').replaceChildren(...prospects
    .filter(p => p.name.toLowerCase().includes(q))
    .map(p => {
      const li = document.createElement('li');
      const b = el('button', '', p === current ? 'on' : '');
      b.append(el('strong', p.name), el('small', p.time), el('small', p.note));
      b.onclick = () => { current = p; renderList(); renderChat(); };
      li.append(b);
      return li;
    }));
}

function renderChat() {
  $('#chatName').textContent = current.name;
  const box = $('#messages');
  box.replaceChildren(...current.msgs.map(([who, text]) => el('div', text, who)));
  if (!current.msgs.length) box.append(el('p', 'Aucun message. Écrivez le premier ci-dessous.'));
  box.scrollTop = box.scrollHeight;
}

function show(view) {
  $('#login').hidden = true;
  $('#app').hidden = false;
  $$('.view').forEach(v => v.hidden = v.id !== view);
  }

$('#loginForm').onsubmit = e => {
  e.preventDefault();
  const u = e.target.user.value.toLowerCase();
  show(u.includes('admin') ? 'admin' : u.includes('gold') ? 'gold' : 'agent');
};
$('#search').oninput = renderList;

function onSubmit(form, action) {
  $(form).onsubmit = e => {
    e.preventDefault();
    const input = e.target.querySelector('input');
    const text = input.value.trim();
    if (text) action(text);
    input.value = '';
  };
}
onSubmit('#msgForm', t => { current.msgs.push(['me', t]); renderChat(); });
onSubmit('#comForm', t => {
  const li = el('li', '', 'me');
  li.append(el('b', 'Moi'), t);
  $('#comments').append(li);
});

$('#teams').append(...[
  [1, 75, 18, 11, 'Gold'], [2, 62, 21, 18, 'Violet'], [3, 58, 16, 7, 'Vert'],
  [4, 31, 9, 3, 'Rouge'], [5, 54, 15, 6, 'Vert']
].map(([n, ...cells]) => {
  const tr = document.createElement('tr');
  tr.append(el('td', 'Équipe ' + n), ...cells.map(c => el('td', c)));
  tr.lastChild.className = tr.lastChild.textContent.toLowerCase();
  return tr;
}));

// Boutons d'action (démonstration, sans serveur)
$$('.actions button').forEach(b => {
  const initial = b.textContent;
  b.onclick = () => {
    if (b.classList.contains('logout')) {
      $('#app').hidden = true;
      $('#login').hidden = false;
      $('#loginForm').reset();
    } else if (b.dataset.toggle) {
      b.textContent = b.textContent === initial ? b.dataset.toggle : initial;
    } else if (b.classList.contains('result')) {
      $$('.result').forEach(r => r.classList.toggle('on', r === b));
      toast('Résultat enregistré : ' + initial);
    } else if (b.id === 'auto') {
      const on = b.getAttribute('aria-pressed') !== 'true';
      b.setAttribute('aria-pressed', on);
      const state = on ? 'activé' : 'désactivé';
      b.textContent = 'Rejoindre auto : ' + state;
      $('.autoState').textContent = state;
    } else if (b.id === 'hangup') {
      clearInterval(clock);
      $('#callTitle').textContent = 'Appel terminé';
      toast('Choisissez le résultat de l’appel');
    } else if (b.id === 'export') {
      const csv = [...$$('#admin tr')].map(r => [...r.cells].map(c => c.textContent).join(';')).join('\n');
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob(['\ufeff' + csv], { type: 'text/csv' }));
      a.download = 'rapport.csv';
      a.click();
    } else {
      toast(initial + ' : à relier au serveur');
    }
  };
});

let seconds = 252;
const clock = setInterval(() => {
  seconds++;
  $('#timer').textContent = [seconds / 60, seconds % 60]
    .map(n => String(Math.floor(n)).padStart(2, '0')).join(':');
}, 1000);

renderList();
renderChat();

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