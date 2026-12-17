// ============================================================
// Page Mailing — liste prospects + chat + notifications
// ============================================================

if (typeof layout !== 'function') {
  console.error('[mailing.js] layout() introuvable — vérifiez l’ordre des scripts dans mailing.html');
} else {
  layout('Agent Mailing, Team 1', [
    ['rouge', 'Relances faites', 'Rouge', '12', '57%'],
    ['vert', 'Conversations', 'Vert', '34', '80%'],
    ['violet', 'Ventes', 'Violet', '6', '92%'],
    ['gold', 'Prospects traités', 'Gold', '41', '100%']
  ]);
}

// ---------- Tranche horaire automatique ----------
(function setTranche() {
  const p = $('#tranche');
  if (!p) return;
  const now = new Date();
  const h = now.getHours();
  const tranches = [
    { from: 8,  to: 10, label: 'T1', start: '08 h 00', end: '10 h 00' },
    { from: 10, to: 12, label: 'T2', start: '10 h 00', end: '12 h 00' },
    { from: 12, to: 14, label: 'T3', start: '12 h 00', end: '14 h 00' },
    { from: 14, to: 16, label: 'T4', start: '14 h 00', end: '16 h 00' },
    { from: 16, to: 18, label: 'T5', start: '16 h 00', end: '18 h 00' },
    { from: 18, to: 20, label: 'T6', start: '18 h 00', end: '20 h 00' }
  ];
  const currentT = tranches.find(t => h >= t.from && h < t.to);
  p.textContent = currentT
    ? `Tranche ${currentT.label}, ${currentT.start} – ${currentT.end}`
    : 'Hors tranche horaire — ' + now.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
  setTimeout(setTranche, 60 * 1000);
})();

// ---------- Utilitaires de temps ----------
function nowTime() {
  const d = new Date();
  return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
}

// ---------- Données des prospects ----------
const now = Date.now();
const prospects = [
  { name: 'Hery Andria', time: '10:42', lastAt: now - 30 * 60 * 1000, unread: 0, typing: false, msgs: [
    ['them', 'Bonjour, pouvez-vous m’envoyer les tarifs ?', '10:40'],
    ['me', 'Bonjour Hery, voici nos formules. Laquelle vous intéresse ?', '10:41'],
    ['them', 'La formule mensuelle, je pense.', '10:42']] },
  { name: 'Miora Rakoto', time: 'Hier', lastAt: now - 24 * 3600 * 1000, unread: 0, typing: false, msgs: [
    ['them', 'Je vais réfléchir, rappelez-moi demain.', 'Hier']] },
  { name: 'Tojo Randria', time: 'Lun.', lastAt: now - 7 * 24 * 3600 * 1000, unread: 0, typing: false, msgs: [
    ['them', 'Je suis intéressé par la formule annuelle.', 'Lun.']] },
  { name: 'Fara Rabe', time: 'Lun.', lastAt: now - 7 * 24 * 3600 * 1000 - 1000, unread: 0, typing: false, msgs: [] }
];

let current = prospects[0];

// ---------- Helpers ----------
function avatarHTML(name, cls = '') {
  return `<span class="msg-avatar ${cls}">${initialsOf(name)}</span>`;
}

function lastMessageOf(p) {
  if (!p.msgs || !p.msgs.length) return null;
  return p.msgs[p.msgs.length - 1];
}

function previewOf(text) {
  if (!text) return '';
  const clean = text.replace(/\s+/g, ' ').trim();
  return clean.length > 32 ? clean.slice(0, 32) + '…' : clean;
}

function escapeHTML(s) {
  return String(s).replace(/[&<>"']/g, c =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

// ---------- Rendu de la liste (triée par dernier message) ----------
function renderList() {
  const searchEl = $('#search');
  const listEl = $('#prospects');
  if (!searchEl || !listEl) return;

  const q = searchEl.value.toLowerCase();
  const sorted = [...prospects]
    .filter(p => p.name.toLowerCase().includes(q))
    .sort((a, b) => (b.lastAt || 0) - (a.lastAt || 0));

  listEl.replaceChildren(...sorted.map(p => {
    const li = document.createElement('li');
    const b = el('button', '', p === current ? 'on' : '');

    const strong = el('strong', p.name);
    if (p.unread > 0) strong.append(el('span', String(p.unread), 'badge'));

    const previewEl = document.createElement('small');
    if (p.typing) {
      previewEl.className = 'typing-preview';
      previewEl.innerHTML = '<span class="dot"></span><span class="dot"></span><span class="dot"></span> en train d’écrire…';
    } else {
      const last = lastMessageOf(p);
      previewEl.textContent = last ? previewOf(last[1]) : (p.note || 'Aucun message');
    }

    const last = lastMessageOf(p);
    const timeTxt = p.typing ? '…' : (last ? last[2] : p.time);

    b.append(strong, el('small', timeTxt), previewEl);

    b.onclick = () => {
      current = p;
      p.unread = 0;
      renderList();
      renderChat();
    };
    li.append(b);
    return li;
  }));
}

// ---------- Rendu du chat ----------
function renderChat() {
  const nameEl = $('#chatName');
  const box = $('#messages');
  if (!nameEl || !box) return;

  nameEl.textContent = current.name;
  box.replaceChildren();

  if (!current.msgs.length) {
    box.append(el('p', 'Aucun message. Écrivez le premier ci-dessous.'));
    return;
  }

  const meName = (typeof currentUser === 'function' ? currentUser() : '') || 'Moi';

  current.msgs.forEach(([who, text, time]) => {
    const row = document.createElement('div');
    row.className = 'msg ' + (who === 'me' ? 'me' : 'them');
    if (who === 'me') {
      row.innerHTML = avatarHTML(meName, 'me') +
        `<div class="bubble me"><small>${time || ''}</small><span>${escapeHTML(text)}</span></div>`;
    } else {
      row.innerHTML = avatarHTML(current.name, 'them') +
        `<div class="bubble them"><small>${time || ''}</small><span>${escapeHTML(text)}</span></div>`;
    }
    box.append(row);
  });
  box.scrollTop = box.scrollHeight;
}

// ---------- Indicateur d'écriture dans le chat ----------
function showTyping() {
  const box = $('#messages');
  if (!box || box.querySelector('.typing-row')) return;
  const row = document.createElement('div');
  row.className = 'msg them typing-row';
  row.innerHTML = avatarHTML(current.name, 'them') +
    `<div class="bubble them typing"><span></span><span></span><span></span></div>`;
  box.append(row);
  box.scrollTop = box.scrollHeight;
}

function hideTyping() {
  const row = $('#messages')?.querySelector('.typing-row');
  if (row) row.remove();
}

function setTyping(prospect, on) {
  prospect.typing = on;
  renderList();
}

// ---------- Réception d'un message ----------
function receiveMessage(prospect, text) {
  const time = nowTime();
  prospect.msgs.push(['them', text, time]);
  prospect.time = time;
  prospect.typing = false;
  prospect.lastAt = Date.now();

  // Annule la relance si le client répond
  if (prospect.followUp && !prospect.followUp.done) {
    prospect.followUp.done = true;
    if (typeof toast === 'function')
      toast('✅ ' + prospect.name + ' a répondu — relance annulée');
  }

  if (prospect !== current) {
    prospect.unread = (prospect.unread || 0) + 1;
    if (typeof toast === 'function') toast('💬 Nouveau message de ' + prospect.name + ' : ' + previewOf(text));
  } else {
    showTyping();
    setTimeout(() => {
      hideTyping();
      renderChat();
      if (typeof toast === 'function') toast('💬 ' + prospect.name + ' : ' + previewOf(text));
    }, 1200);
  }

  renderList();
  if (prospect === current) renderChat();
}

// ---------- Auto-réponse simulée ----------
function scheduleAutoReply() {
  const replies = [
    'Très bien, je vais réfléchir.',
    'Quels sont les moyens de paiement ?',
    'Vous pouvez m’envoyer plus de détails ?',
    'D’accord, merci pour l’information.',
    'Je suis intéressé(e), on continue ?'
  ];
  const delay = 2000 + Math.random() * 2000;
  setTimeout(() => {
    const target = prospects[Math.floor(Math.random() * prospects.length)];
    if (!target) return;
    setTyping(target, true);
    setTimeout(() => {
      setTyping(target, false);
      receiveMessage(target, replies[Math.floor(Math.random() * replies.length)]);
    }, 1500);
    scheduleAutoReply();
  }, delay);
}

// ---------- Écouteurs ----------
const searchEl = $('#search');
if (searchEl) searchEl.oninput = renderList;

const formEl = $('#msgForm');
if (formEl) {
  formEl.onsubmit = e => {
    e.preventDefault();
    const input = e.target.querySelector('input');
    const text = input.value.trim();
    if (text) {
      const time = nowTime();
      current.msgs.push(['me', text, time]);
      current.time = time;
      current.lastAt = Date.now();

      if (current.followUp && !current.followUp.done) {
        current.followUp.done = true;
        if (typeof toast === 'function')
          toast('✅ Relance annulée — vous avez envoyé un message');
      }

      renderChat();
      renderList();
      if (typeof toast === 'function') toast('Message envoyé à ' + current.name);
    }
    input.value = '';
  };
}

// ---------- Démarrage ----------
renderList();
renderChat();
scheduleAutoReply();