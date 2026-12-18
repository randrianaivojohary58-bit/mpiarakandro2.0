// ============================================================
// Page Mailing — liste prospects + chat (API réelle + IA)
// ============================================================

// ⏱️ Délai avant que l'IA envoie son message (en ms).
const BOT_REPLY_DELAY_MS = 20000;

// ⏱️ Délai pour le premier message IA.
const START_BOT_DELAY_MS = 20000;

let layoutRendered = false;

function renderStats(stats, teamName) {
  if (typeof layout !== 'function') return;
  const s = stats || {};
  const mk = (color, title, stat) => {
    const raw = stat?.raw ?? 0;
    const pts = (Math.round((stat?.points ?? stat?.value ?? 0) * 100) / 100).toString();
    return [
      color, title,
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

async function loadStats() {
  try {
    const data = await MailingAPI.getStats();
    if (!layoutRendered) renderStats(data.stats, data.team?.name);
    else if (typeof window.updateStats === 'function') window.updateStats(data.stats, data.team?.name);
  } catch (err) {
    console.error('[mailing] loadStats:', err);
    if (!layoutRendered) renderStats({}, null);
  }
}

let prospects    = [];
let current      = null;
let currentTeam  = null;
let pollingTimer = null;
let statsTimer   = null;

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

function nowTime() {
  const d = new Date();
  return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
}

function escapeHTML(s) {
  return String(s).replace(/[&<>"']/g, c =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function avatarHTML(name, cls = '') {
  const n = (typeof initialsOf === 'function' ? initialsOf(name || '?') : (name || '?').slice(0, 2).toUpperCase());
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
    return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
  }
  return d.toLocaleDateString('fr-FR', { day: '2-digit', month: 'short' });
}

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
    lastSender:       lastMsg ? lastMsg.sender_type : null,
    msgs:             [],
    loaded:           false,
    unread:           p.unread_count ?? 0,   // ← lit depuis l'API
    typing:           false,
    note:             p.notes || null,
  };
}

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

    if (statsTimer) clearInterval(statsTimer);
    statsTimer = setInterval(loadStats, 30 * 1000);

    // 🤖 Pour chaque prospect sans message → IA engage la conversation
    const emptyProspects = prospects.filter(p => !p.lastMessage);

    if (emptyProspects.length) {
      Promise.all(emptyProspects.map(async (p) => {
        try {
          p.typing = true;
          renderList();

          await new Promise(r => setTimeout(r, START_BOT_DELAY_MS + Math.random() * 5000));

          await MailingAPI.startBotMessage(p.id);
          const data2 = await MailingAPI.getMessages(p.id);
          p.msgs = (data2.messages || []).map(m => ({
            who:  isMeMessage(m) ? 'me' : 'them',
            text: m.content,
            time: formatMsgTime(m.sent_at),
            raw:  m,
          }));
          p.loaded = true;
          p.typing = false;

          const last = p.msgs[p.msgs.length - 1];
          if (last) {
            p.lastMessage   = last.text;
            p.lastMessageAt = last.raw.sent_at;
            p.lastSender    = last.raw.sender_type;
          }

          // 🔄 Recharge le badge depuis le backend
          try {
            const fresh = await MailingAPI.getInbox();
            const freshP = (fresh.prospects || []).find(x => x.id === p.id);
            if (freshP) p.unread = freshP.unread_count ?? 0;
            // Conversation ouverte : on la marque lue tout de suite
            if (p === current && p.unread > 0) {
              p.unread = 0;
              MailingAPI.markRead(p.id).catch(() => {});
            }
          } catch (err) { /* silencieux */ }

          if (p === current) renderChat();
          renderList();

          if (typeof toast === 'function')
            toast('🤖 ' + p.name + ' : ' + previewOf(p.lastMessage || ''));

        } catch (err) {
          p.typing = false;
          console.warn('[mailing] startBotMessage failed:', p.name, err.message);
          renderList();
        }
      }));
    }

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
      if ((b.unread || 0) !== (a.unread || 0)) return (b.unread || 0) - (a.unread || 0);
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

    const timeTxt = p.typing ? '…' : (p.lastMessageAt ? formatRelative(p.lastMessageAt) : '');
    b.append(strong, el('small', timeTxt), previewEl);
    b.onclick = () => selectProspect(p);
    li.append(b);
    return li;
  }));
}

// ---------- Sélection ----------
async function selectProspect(p) {
  current = p;

  // Marque comme lu si nécessaire
  const hadUnread = (p.unread || 0) > 0;
  p.unread = 0;

  if (hadUnread) {
    try {
      await MailingAPI.markRead(p.id);
    } catch (err) {
      console.warn('[mailing] markRead failed:', err.message);
    }
  }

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

// ---------- Traduction (FR ⇄ DE) ----------
const trCache   = new Map();   // "fr|texte" -> Promise (requêtes en cours / réussies)
const trDone    = new Map();   // "fr|texte" -> traduction française déjà connue
const trWaiting = new Map();   // "fr|texte" -> éléments en attente de traduction
let   trQueue   = Promise.resolve();

(function injectTranslationStyle() {
  const st = document.createElement('style');
  st.textContent =
    '.msg-fr{display:block;margin-top:.4rem;padding-top:.35rem;border-top:1px dashed currentColor;' +
      'font-size:.82rem;font-style:italic;opacity:.75}' +
    '.msg-fr.loading{opacity:.4}' +
    '.de-preview{margin:.35rem .2rem 0;font-size:.85rem;font-style:italic;opacity:.85;min-height:1.1em}' +
    '.de-preview.loading{opacity:.45}';
  document.head.append(st);
})();

// Appel API avec nouvelle tentative automatique si la limite de requêtes est atteinte (429)
async function fetchTranslation(text, target) {
  for (let attempt = 0; ; attempt++) {
    try {
      const r = await MailingAPI.translate(text, target);
      return r.translation;
    } catch (err) {
      if (err.status === 429 && attempt < 3) {
        await new Promise(res => setTimeout(res, (err.retryAfter || 8) * 1000));
        continue;
      }
      throw err;
    }
  }
}

function translateText(text, target) {
  const key = target + '|' + text;
  if (!trCache.has(key)) {
    const p = fetchTranslation(text, target)
      .catch(err => { trCache.delete(key); throw err; });
    trCache.set(key, p);
  }
  return trCache.get(key);
}

// Affiche la traduction française sous un message (ou la met en file d'attente)
function fillFrench(el, text, toFetch) {
  const key = 'fr|' + text;
  if (trDone.has(key)) { el.textContent = 'FR : ' + trDone.get(key); return; }
  el.textContent = 'FR : …';
  el.classList.add('loading');
  if (!trWaiting.has(key)) { trWaiting.set(key, []); toFetch.push(text); }
  trWaiting.get(key).push(el);
}

// Traduit un message à la fois, du plus récent au plus ancien
function runFrenchQueue(texts) {
  [...texts].reverse().forEach(text => {
    const key = 'fr|' + text;
    trQueue = trQueue.then(async () => {
      try {
        const tr = await translateText(text, 'fr');
        trDone.set(key, tr);
        (trWaiting.get(key) || []).forEach(el => {
          el.textContent = 'FR : ' + tr;
          el.classList.remove('loading');
        });
      } catch (err) {
        console.warn('[mailing] traduction FR:', err.message);
        if (!window.__trWarned && typeof toast === 'function') {
          window.__trWarned = true;
          toast('⚠️ Traduction : ' + err.message);
        }
        (trWaiting.get(key) || []).forEach(el => {
          el.textContent = 'FR : traduction indisponible';
          el.classList.remove('loading');
        });
      } finally {
        trWaiting.delete(key);
      }
    });
  });
}

// ---------- Rendu chat ----------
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
    if (current.typing) showTypingIndicator(current);
    return;
  }

  const toFetch = [];

  // On ne traduit que le dernier message du prospect et le dernier message de l'agent
  const lastIdx = { me: -1, them: -1 };
  current.msgs.forEach((m, i) => { lastIdx[m.who === 'me' ? 'me' : 'them'] = i; });

  current.msgs.forEach((m, idx) => {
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
         <div class="msg-fr"></div>
         ${meLabel}
       </div>`;

    const frEl = row.querySelector('.msg-fr');
    if (idx === lastIdx.me || idx === lastIdx.them) fillFrench(frEl, m.text, toFetch);
    else frEl.remove();
    box.append(row);
  });
  runFrenchQueue(toFetch);

  if (current.typing) showTypingIndicator(current);
  box.scrollTop = box.scrollHeight;
}

// ---------- Envoi message + IA répond ----------
const formEl = $('#msgForm');
if (formEl) {
  formEl.onsubmit = async e => {
    e.preventDefault();
    const p = current;
    if (!p) return;

    const input  = e.target.querySelector('input');
    const btn    = e.target.querySelector('button');
    const frText = input.value.trim();
    if (!frText) return;

    const placeholder = input.placeholder;
    input.value = '';
    input.disabled = true;
    if (btn) btn.disabled = true;
    input.placeholder = 'Traduction en allemand…';

    try {
      // 1) FR → DE  2) on envoie le texte allemand au prospect
      const deText = await translateText(frText, 'de');
      trDone.set('fr|' + deText, frText);   // l'original français s'affiche sous le message

      const res = await MailingAPI.sendMessage(p.id, deText);
      const m   = res.sent_message;

      p.msgs.push({
        who:  'me',
        text: m.content,
        time: formatMsgTime(m.sent_at),
        raw:  m,
      });
      p.lastMessage   = m.content;
      p.lastMessageAt = m.sent_at;
      p.lastSender    = 'AGENT';
      p.loaded        = true;

      renderChat();
      renderList();
      if (typeof toast === 'function') toast('Message envoyé à ' + p.name + ' (en allemand)');

      simulateBotReply(p, deText);

      setTimeout(loadStats, 500);

    } catch (err) {
      console.error('[mailing] sendMessage:', err);
      if (typeof toast === 'function') toast('❌ ' + err.message);
      input.value = frText;
    } finally {
      input.disabled = false;
      if (btn) btn.disabled = false;
      input.placeholder = placeholder;
      input.focus();
    }
  };
}

// ---------- Aperçu allemand en direct (sous le champ message) ----------
if (formEl) {
  const inputEl = formEl.querySelector('input');
  const preview = document.createElement('div');
  preview.id = 'dePreview';
  preview.className = 'de-preview';
  preview.setAttribute('aria-live', 'polite');
  formEl.insertAdjacentElement('afterend', preview);

  let previewTimer = null;
  inputEl.addEventListener('input', () => {
    clearTimeout(previewTimer);
    const text = inputEl.value.trim();
    if (!text) { preview.textContent = ''; preview.classList.remove('loading'); return; }

    preview.textContent = 'DE : …';
    preview.classList.add('loading');

    previewTimer = setTimeout(async () => {
      try {
        const de = await translateText(text, 'de');
        if (inputEl.value.trim() !== text) return;   // l'agent a continué à écrire
        preview.textContent = 'DE : ' + de;
      } catch (err) {
        if (inputEl.value.trim() !== text) return;
        preview.textContent = 'DE : traduction indisponible (' + err.message + ')';
      }
      preview.classList.remove('loading');
    }, 1000);
  });

  formEl.addEventListener('submit', () => {
    clearTimeout(previewTimer);
    preview.textContent = '';
    preview.classList.remove('loading');
  });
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
        current.lastSender    = last ? last.raw.sender_type : null;
        renderChat();
        renderList();
        if (newOnes.some(m => m.who !== 'me')) {
          current.unread = 0;
          MailingAPI.markRead(current.id).catch(() => {});
        }
        newOnes.forEach(m => {
          if (m.who !== 'me' && typeof toast === 'function') {
            toast('💬 ' + current.name + ' : ' + previewOf(m.text));
          }
        });
      }
    } catch (_) { /* silencieux */ }
  }, 5000);
}

const searchEl = $('#search');
if (searchEl) searchEl.oninput = renderList;

// ============================================================
// 🤖 Bot IA réel — délai réaliste + indicateur dans la liste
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

async function simulateBotReply(prospect, agentText) {
  if (!prospect || !prospect.loaded) return;

  // Un message plus récent annule la réponse en attente (une seule réponse IA)
  const token = prospect.botToken = (prospect.botToken || 0) + 1;

  prospect.typing = true;
  renderList();
  showTypingIndicator(prospect);

  const delay = BOT_REPLY_DELAY_MS + Math.random() * 5000;
  await new Promise(r => setTimeout(r, delay));
  if (token !== prospect.botToken) return;

  try {
    const res = await MailingAPI.sendBotMessage(prospect.id, agentText);
    const m   = res.sent_message;

    // Le polling a pu l'ajouter avant nous
    if (!prospect.msgs.some(x => x.raw?.id === m.id)) {
      prospect.msgs.push({
        who:  'them',
        text: m.content,
        time: formatMsgTime(m.sent_at),
        raw:  m,
      });
    }
    prospect.lastMessage   = m.content;
    prospect.lastMessageAt = m.sent_at;
    prospect.lastSender    = 'PROSPECT';
    prospect.typing = false;

    if (prospect === current) {
      prospect.unread = 0;
      MailingAPI.markRead(prospect.id).catch(() => {});
    } else {
      try {
        const data  = await MailingAPI.getInbox();
        const fresh = (data.prospects || []).find(x => x.id === prospect.id);
        if (fresh) prospect.unread = fresh.unread_count ?? 0;
      } catch (err) { /* silencieux */ }
    }

    renderChat();
    renderList();

    if (typeof toast === 'function')
      toast('🤖 ' + prospect.name + ' : ' + previewOf(m.content));

    setTimeout(loadStats, 500);
  } catch (err) {
    console.error('[mailing] simulateBotReply:', err);
    prospect.typing = false;
    prospect.msgs.push({
      who:  'them',
      text: "Gut, ich werde darüber nachdenken.",
      time: formatMsgTime(new Date().toISOString()),
    });
    renderChat();
    renderList();
  }
}

// ---------- Démarrage ----------
loadInbox();

window.addEventListener('beforeunload', () => {
  if (pollingTimer) clearInterval(pollingTimer);
  if (statsTimer)   clearInterval(statsTimer);
});