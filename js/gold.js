// ============================================================
// Page Gold Caller — appels live, commentaires, actions
// ============================================================

layout('Gold Caller, Team 1', [
  ['rouge', 'Taux de réponse', 'Rouge', '44 %', '44%'],
  ['vert', 'Appels', 'Vert', '18', '72%'],
  ['violet', 'Durée totale', 'Violet', '1 h 26', '90%'],
  ['gold', 'Ventes', 'Gold', '5', '100%']
]);

// ---------- Utilitaires ----------
function nowTime() {
  const d = new Date();
  return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
}

function addComment(author, text, isMe = false) {
  const ul = $('#comments');
  if (!ul) return;
  const li = el('li', '', isMe ? 'me' : '');
  li.append(el('b', author), text);
  ul.append(li);
  ul.scrollTop = ul.scrollHeight;
}

// ============================================================
// 1. Démarrer / Couper le live
// ============================================================
let liveActive = false;
let liveTimer = null;
let liveSeconds = 0;

function startLive() {
  liveActive = true;
  liveSeconds = 0;

  // Met à jour le bouton
  const btn = $('#liveBtn');
  btn.textContent = 'Couper le live';
  btn.classList.remove('accent');
  btn.classList.add('danger');

  // Met à jour le bandeau
  const title = $('#callTitle');
  if (title) title.textContent = 'Live en cours';

  // Démarre le chrono du live
  liveTimer = setInterval(() => {
    liveSeconds++;
    const timer = $('#timer');
    if (timer) {
      timer.textContent = [liveSeconds / 60, liveSeconds % 60]
        .map(n => String(Math.floor(n)).padStart(2, '0')).join(':');
    }
  }, 1000);

  toast('🔴 Live démarré');
  addComment('Moi', '🔴 Live démarré', true);
}

function stopLive() {
  liveActive = false;
  if (liveTimer) { clearInterval(liveTimer); liveTimer = null; }

  const btn = $('#liveBtn');
  btn.textContent = 'Démarrer le live';
  btn.classList.add('accent');
  btn.classList.remove('danger');

  const title = $('#callTitle');
  if (title) title.textContent = 'Appel terminé';

  toast('⏹ Live coupé — durée : ' + formatDuration(liveSeconds));
  addComment('Moi', '⏹ Live coupé', true);
}

function formatDuration(s) {
  const m = Math.floor(s / 60);
  const sec = s % 60;
  return m + ' min ' + sec + ' s';
}

document.addEventListener('DOMContentLoaded', () => {
  const btn = $('#liveBtn');
  if (btn) {
    btn.onclick = () => {
      if (liveActive) stopLive();
      else startLive();
    };
  }
});

// ============================================================
// 2. Envoyer un lien bancaire
// ============================================================
function sendBankLink() {
  const link = 'https://paiement.exemple.com/' + Math.random().toString(36).slice(2, 10);
  addComment('Moi', `🔗 Lien bancaire envoyé : ${link}`, true);
  toast('Lien bancaire envoyé à Miora Rakoto');
}

// ============================================================
// 3. Envoyer des photos
// ============================================================
function sendPhotos() {
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = 'image/*';
  input.multiple = true;
  input.onchange = () => {
    const files = [...input.files];
    if (!files.length) return;
    files.forEach(f => {
      addComment('Moi', `📷 Photo envoyée : ${f.name}`, true);
    });
    toast(files.length + ' photo(s) envoyée(s) à Miora Rakoto');
  };
  input.click();
}

// ============================================================
// 4. Envoyer des vidéos
// ============================================================
function sendVideos() {
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = 'video/*';
  input.multiple = true;
  input.onchange = () => {
    const files = [...input.files];
    if (!files.length) return;
    files.forEach(f => {
      addComment('Moi', `🎬 Vidéo envoyée : ${f.name}`, true);
    });
    toast(files.length + ' vidéo(s) envoyée(s) à Miora Rakoto');
  };
  input.click();
}

// ============================================================
// 5. Micro et caméra
// ============================================================
$$('[data-toggle]').forEach(b => {
  const initial = b.textContent;
  b.onclick = () => {
    const isOff = b.textContent === initial;
    b.textContent = isOff ? b.dataset.toggle : initial;
    b.classList.toggle('danger', isOff);
    const label = initial.toLowerCase().includes('micro') ? 'Micro' : 'Caméra';
    toast(label + (isOff ? ' coupé' : ' réactivé'));
  };
});

// ============================================================
// 6. Commentaires
// ============================================================
function onSubmit(form, action) {
  $(form).onsubmit = e => {
    e.preventDefault();
    const input = e.target.querySelector('input');
    const text = input.value.trim();
    if (text) action(text);
    input.value = '';
  };
}
onSubmit('#comForm', t => {
  addComment('Moi', t, true);
});

// ============================================================
// 7. Liaison des boutons du panneau .actions
// ============================================================
document.addEventListener('DOMContentLoaded', () => {
  const actions = $('.actions');
  if (!actions) return;

  const bind = (label, fn) => {
    const btn = [...actions.querySelectorAll('button')]
      .find(b => b.textContent.trim() === label);
    if (btn) btn.onclick = () => fn(btn);
  };

  bind('Envoyer un lien bancaire', sendBankLink);
  bind('Envoyer des photos', sendPhotos);
  bind('Envoyer des vidéos', sendVideos);
});

// ============================================================
// 8. Déconnexion avec confirmation
// ============================================================
$$('.logout').forEach(b => {
  b.onclick = () => {
    if (confirm('Voulez-vous vraiment quitter la session ?')) {
      try { localStorage.removeItem('user'); } catch (e) {}
      location.href = 'index.html';
    }
  };
});