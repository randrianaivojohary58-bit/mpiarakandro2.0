// ============================================================
// Page Mailing — liste prospects + chat (API réelle)
// ============================================================

// ---------- Layout + stats dynamiques ----------
let layoutRendered = false;

function renderStats(stats, teamName) {
  if (typeof layout !== 'function') return;

  const s = stats || {};

  const mk = (color, title, stat) => {
    const raw = stat?.raw ?? 0;
    const pts = (Math.round((stat?.points ?? stat?.value ?? 0) * 100) / 100).toString();
    return [
      color,
      title,
      color.charAt(0).toUpperCase() + color.slice(1),
      raw > 0 ? `${pts} pts (${raw})` : `${pts} pts`,
      '',
    ];
  };

  layout(`Agent Mailing${teamName ? ', ' + teamName : ''}`, [
    mk(s.relances_faites?.color   ?? 'rouge', 'Relances faites',   s.relances_faites),
    mk(s.conversations?.color     ?? 'rouge', 'Conversations',     s.conversations),
    mk(s.ventes?.color            ?? 'rouge', 'Ventes',            s.ventes),
    mk(s.prospects_traites?.color ?? 'rouge', 'Prospects traités', s.prospects_traites),
  ]);

  layoutRendered = true;
  console.log('[mailing] header créé avec stats initiales');
}

/**
 * Charge les stats :
 * - 1re fois : crée le header (via layout())
 * - fois suivantes : met à jour via updateStats() sans dupliquer
 */
async function loadStats() {
  try {
    const data = await MailingAPI.getStats();
    console.log('[mailing] stats reçues:', data.stats);

    if (!layoutRendered) {
      renderStats(data.stats, data.team?.name);
    } else if (typeof window.updateStats === 'function') {
      window.updateStats(data.stats, data.team?.name);
      console.log('[mailing] stats mises à jour via updateStats');
    } else {
      console.warn('[mailing] window.updateStats absent dans layout.js !');
    }
  } catch (err) {
    console.error('[mailing] loadStats:', err);
    if (!layoutRendered) renderStats({}, null);
  }
}

let prospects = [];
let current   = null;
let currentTeam = null;
let pollingTimer = null;
let statsTimer   = null;

// ---------- Tranche horaire ----------
(function setTranche() {
  const p = $('#tranche');
  if (!p) return;
  const now = new Date();
  const h   = now.getHours();
  const tranches = [
    { from: 8,  to: 10, label: 'T1', start: '08 h 00', end: '10 h 00' },
    { from: 10, to: 12, label: 'T2', start: '10 h 00', end: '12 h 00' },
    { from: 12, to: 14, label: 'T3', start: '12 h 00', end: '14 h 00' },
    { from: 14, to: 16, label: 'T4', start: '14 h 00', end: '16 h 00' },
    { from: 16, to: 18, label: 'T5', start: '16 h 00', end: '18 h 00' },
    { from: 18, to: 20, label: 'T6', start: '18 h 00', end: '20 h 00' },
  ];
  const currentT = tranches.find(t => h >= t.from && h < t.to);
  p.textContent = currentT
    ? `Tranche ${currentT.label}, ${currentT.start} – ${currentT.end}`
    : 'Hors tranche horaire — ' + now.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
  setTimeout(setTranche, 60 * 1000);
})();

// ---------- Utilitaires ----------
function nowTime() {
  const d = new Date();
  return String(d.getHours()).padStart(2, '0') + ':' +
         String(d.getMinutes()).padStart(2, '0');
}

function escapeHTML(s) {
  return String(s).replace(/[&<>"']/g, c =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function avatarHTML(name, cls = '') {
  const n = (typeof initialsOf === 'function'
    ? initialsOf(name || '?')
    : (name || '?').slice(0, 2).toUpperCase());
  return `<span class="msg-avatar ${cls}">${n}</span>`;
}

function previewOf(text) {
  if (!text) return '';
  const clean = text.replace(/\s+/g, ' ').trim();
  return clean.length > 32 ? clean.slice(0, 32) + '…' : clean;
}

function formatRelative(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  const diff = Date.now() - d.getTime();
  const day = Math.floor(diff / 86400000);
  if (day >= 7) return d.toLocaleDateString('fr-FR', { day: '2-digit', month: 'short' });
  if (day >= 1) return day + ' j';
  const h = Math.floor(diff / 3600000);
  if (h >= 1) return h + ' h';
  const m = Math.floor(diff / 60000);
  if (m >= 1) return m + ' min';
  return 'à l’instant';
}

function formatMsgTime(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  const today = new Date();
  if (d.toDateString() === today.toDateString()) {
    return String(d.getHours()).padStart(2, '0') + ':' +
           String(d.getMinutes()).padStart(2, '0');
  }
  return d.toLocaleDateString('fr-FR', { day: '2-digit', month: 'short' });
}

// ---------- Normalisation d'un prospect ----------
function normalizeProspect(p) {
  const live = p.live || {};
  const conv = p.conversation || null;
  const lastMsg = conv && conv.messages && conv.messages[0] ? conv.messages[0] : null;

  return {
    id:               p.id,
    name:             p.name || `Prospect #${p.id}`,
    liveTitle:        live.title || '',
    goldCaller:       live.gold_caller ? (live.gold_caller.name || '') : '',
    conversationId:   conv ? conv.id : null,
    lastMessage:      lastMsg ? lastMsg.content : null,
    lastMessageAt:    lastMsg ? lastMsg.sent_at : (conv ? conv.last_message_at : null),
    msgs:             [],
    loaded:           false,
    unread:           0,
    typing:           false,
    note:             p.notes || null,
  };
}

// ---------- Détection auteur (sender_type prioritaire) ----------
function isMeMessage(m) {
  if (m.sender_type === 'PROSPECT') return false;
  if (m.sender_type === 'AGENT' || m.sender_type === 'SYSTEM') return true;

  if (!m.author) return false;
  const me = (typeof currentUser === 'function' ? currentUser() : '') || '';
  return me && m.author.name === me;
}

// ---------- Chargement initial ----------
async function loadInbox() {
  try {
    const data = await MailingAPI.getInbox();
    currentTeam = data.team;
    prospects   = (data.prospects || []).map(normalizeProspect);

    renderList();

    if (prospects.length) await selectProspect(prospects[0]);
    else { current = null; renderChat(); }

    startPolling();
    loadStats();

    // 📊 Polling des stats toutes les 30 s
    if (statsTimer) clearInterval(statsTimer);
    statsTimer = setInterval(loadStats, 30 * 1000);
  } catch (err) {
    console.error('[mailing] loadInbox:', err);
    if (typeof toast === 'function') toast('❌ ' + err.message);
    const listEl = $('#prospects');
    if (listEl) listEl.replaceChildren(el('li','Aucun prospect (ou accès refusé).'));
  }
}

// ---------- Rendu liste ----------
function renderList() {
  const listEl   = $('#prospects');
  const searchEl = $('#search');
  if (!listEl) return;

  const q = (searchEl?.value || '').toLowerCase();
  const sorted = [...prospects]
    .filter(p =>
      p.name.toLowerCase().includes(q) ||
      (p.liveTitle || '').toLowerCase().includes(q) ||
      (p.goldCaller || '').toLowerCase().includes(q)
    )
    .sort((a, b) => {
      const ta = a.lastMessageAt ? new Date(a.lastMessageAt).getTime() : 0;
      const tb = b.lastMessageAt ? new Date(b.lastMessageAt).getTime() : 0;
      return tb - ta;
    });

  listEl.replaceChildren(...sorted.map(p => {
    const li = document.createElement('li');
    const b  = el('button', '', p === current ? 'on' : '');

    const strong = el('strong', p.name);
    if (p.unread > 0) strong.append(el('span', String(p.unread), 'badge'));

    const previewEl = document.createElement('small');
    if (p.typing) {
      previewEl.className = 'typing-preview';
      previewEl.innerHTML =
        '<span class="dot"></span><span class="dot"></span><span class="dot"></span> en train d’écrire…';
    } else {
      previewEl.textContent = p.lastMessage
        ? previewOf(p.lastMessage)
        : (p.note || 'Aucun message');
    }

    const timeTxt = p.typing
      ? '…'
      : (p.lastMessageAt ? formatRelative(p.lastMessageAt) : '');

    b.append(strong, el('small', timeTxt), previewEl);

    b.onclick = () => selectProspect(p);
    li.append(b);
    return li;
  }));
}

// ---------- Sélection + chargement messages ----------
async function selectProspect(p) {
  current = p;
  p.unread = 0;
  renderList();
  renderChat();

  if (p.loaded) return;

  try {
    const data = await MailingAPI.getMessages(p.id);
    p.msgs = (data.messages || []).map(m => ({
      who:  isMeMessage(m) ? 'me' : 'them',
      text: m.content,
      time: formatMsgTime(m.sent_at),
      raw:  m,
    }));
    p.loaded = true;
    renderChat();
  } catch (err) {
    console.error('[mailing] getMessages:', err);
    if (typeof toast === 'function') toast('❌ ' + err.message);
  }
}

// ---------- Rendu chat (avatar par auteur réel) ----------
function renderChat() {
  const nameEl = $('#chatName');
  const box    = $('#messages');
  if (!nameEl || !box) return;

  if (!current) {
    nameEl.textContent = '';
    box.replaceChildren(el('p', 'Sélectionnez un prospect.'));
    return;
  }

  nameEl.textContent = current.name;
  box.replaceChildren();

  if (!current.msgs.length) {
    box.append(el('p', 'Aucun message. Écrivez le premier ci-dessous.'));
    return;
  }

  current.msgs.forEach(m => {
    const row = document.createElement('div');
    row.className = 'msg ' + (m.who === 'me' ? 'me' : 'them');

    const authorName = (m.who === 'me')
      ? (m.raw?.author?.name || (typeof currentUser === 'function' ? currentUser() : '') || 'Agent')
      : current.name;

    const avatar = avatarHTML(authorName, m.who === 'me' ? 'me' : 'them');
    const bubbleClass = m.who === 'me' ? 'bubble me' : 'bubble them';
    const safeText    = escapeHTML(m.text);
    const time        = m.time || '';

    const meLabel = (m.who === 'me' && m.raw?.author?.name)
      ? `<em class="msg-author">${escapeHTML(m.raw.author.name)}</em>`
      : '';

    row.innerHTML = avatar +
      `<div class="${bubbleClass}">
         <small>${time}</small>
         <span>${safeText}</span>
         ${meLabel}
       </div>`;

    box.append(row);
  });

  box.scrollTop = box.scrollHeight;
}

// ---------- Envoi message (POST réel) + déclenche bot + refresh stats ----------
const formEl = $('#msgForm');
if (formEl) {
  formEl.onsubmit = async e => {
    e.preventDefault();
    if (!current) return;

    const input = e.target.querySelector('input');
    const text  = input.value.trim();
    if (!text) return;

    input.value = '';
    try {
      const res = await MailingAPI.sendMessage(current.id, text);
      const m   = res.sent_message;

      current.msgs.push({
        who:  'me',
        text: m.content,
        time: formatMsgTime(m.sent_at),
        raw:  m,
      });
      current.lastMessage   = m.content;
      current.lastMessageAt = m.sent_at;
      current.loaded        = true;

      renderChat();
      renderList();
      if (typeof toast === 'function') toast('Message envoyé à ' + current.name);

      simulateBotReply(current, text);

      // 📊 Rafraîchit les stats en place
      setTimeout(loadStats, 500);

    } catch (err) {
      console.error('[mailing] sendMessage:', err);
      if (typeof toast === 'function') toast('❌ ' + err.message);
      input.value = text;
    }
  };
}

// ---------- Polling 5 s ----------
function startPolling() {
  if (pollingTimer) clearInterval(pollingTimer);
  pollingTimer = setInterval(async () => {
    if (!current || !current.loaded) return;
    try {
      const data = await MailingAPI.getMessages(current.id);
      const serverMsgs = (data.messages || []).map(m => ({
        who:  isMeMessage(m) ? 'me' : 'them',
        text: m.content,
        time: formatMsgTime(m.sent_at),
        raw:  m,
      }));

      const existingIds = new Set(current.msgs.map(m => m.raw?.id).filter(Boolean));
      const newOnes     = serverMsgs.filter(m => m.raw?.id && !existingIds.has(m.raw.id));

      if (newOnes.length) {
        current.msgs = serverMsgs;
        const last   = serverMsgs[serverMsgs.length - 1];
        current.lastMessage   = last ? last.text : null;
        current.lastMessageAt = last ? last.raw.sent_at : null;
        renderChat();
        renderList();
        newOnes.forEach(m => {
          if (m.who !== 'me' && typeof toast === 'function') {
            toast('💬 ' + current.name + ' : ' + previewOf(m.text));
          }
        });
      }
    } catch (_) { /* silencieux */ }
  }, 5000);
}

// ---------- Recherche ----------
const searchEl = $('#search');
if (searchEl) searchEl.oninput = renderList;

// ============================================================
// 🤖 Bot IA simulé — répond automatiquement au nom du prospect
// ============================================================

function showTypingIndicator(p) {
  if (p !== current) return;
  const box = $('#messages');
  if (!box || box.querySelector('.typing-row')) return;

  const row = document.createElement('div');
  row.className = 'msg them typing-row';
  row.innerHTML =
    avatarHTML(p.name, 'them') +
    '<div class="bubble them typing"><span></span><span></span><span></span></div>';
  box.append(row);
  box.scrollTop = box.scrollHeight;
}

function hideTypingIndicator() {
  const row = $('#messages')?.querySelector('.typing-row');
  if (row) row.remove();
}

function botReplyFor(agentText) {
  const t = agentText.toLowerCase();

  if (/(tarif|prix|combien|coût|cout)/.test(t))
    return "Quels sont vos tarifs exactement ?";
  if (/(lien|paiement|banque|payer)/.test(t))
    return "D'accord, envoyez-moi le lien de paiement, je vais régler.";
  if (/(photo|image)/.test(t))
    return "J'ai bien reçu la photo, merci.";
  if (/(vidéo|video)/.test(t))
    return "Merci pour la vidéo, je vais la regarder.";
  if (/(bonjour|salut|bonsoir)/.test(t))
    return "Bonjour, oui je suis disponible.";
  if (/(merci)/.test(t))
    return "Avec plaisir !";
  if (/(gold|appel|téléphone|telephone)/.test(t))
    return "Oui, appelez-moi quand vous voulez.";
  if (/(rendez-vous|rdv|demain)/.test(t))
    return "Demain après-midi c'est possible.";
  if (/(\?|comment|pourquoi|quand|où|ou)/.test(t))
    return "Bonne question, laissez-moi vérifier et je reviens vers vous.";

  const fallbacks = [
    "D'accord, je note.",
    "Très bien, merci pour l'information.",
    "Je vais réfléchir et je vous redis.",
    "Pouvez-vous m'en dire plus ?",
    "Ok, ça me convient.",
  ];
  return fallbacks[Math.floor(Math.random() * fallbacks.length)];
}

async function simulateBotReply(prospect, agentText) {
  if (!prospect || !prospect.loaded) return;

  showTypingIndicator(prospect);

  const delay = 1500 + Math.random() * 1500;
  await new Promise(r => setTimeout(r, delay));

  hideTypingIndicator();

  const replyText = botReplyFor(agentText);

  try {
    const res = await MailingAPI.sendBotMessage(prospect.id, replyText);
    const m   = res.sent_message;

    prospect.msgs.push({
      who:  'them',
      text: m.content,
      time: formatMsgTime(m.sent_at),
      raw:  m,
    });
    prospect.lastMessage   = m.content;
    prospect.lastMessageAt = m.sent_at;

    renderChat();
    renderList();

    if (prospect !== current) {
      prospect.unread = (prospect.unread || 0) + 1;
      renderList();
    }

    if (typeof toast === 'function')
      toast('🤖 ' + prospect.name + ' : ' + previewOf(replyText));

    // 📊 Rafraîchit les stats après la réponse bot
    setTimeout(loadStats, 500);
  } catch (err) {
    console.error('[mailing] simulateBotReply:', err);
  }
}

// ---------- Démarrage ----------
loadInbox();

window.addEventListener('beforeunload', () => {
  if (pollingTimer) clearInterval(pollingTimer);
  if (statsTimer)   clearInterval(statsTimer);
});