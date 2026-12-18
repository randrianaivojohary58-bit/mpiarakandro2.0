// ============================================================
// Page Gold Caller — live, appels, commentaires, stats, caméra/micro
// ============================================================

let currentLive     = null;
let currentProspect = null;
let currentCall     = null;
let prospects       = [];
let callTimer       = null;
let layoutRendered  = false;

// ============================================================
// Layout + stats dynamiques
// ============================================================

function renderStats(stats, teamName) {
  if (typeof layout !== 'function') return;

  const s = stats || {};
  const fmtDuration = (sec) => {
    sec = Number(sec) || 0;
    if (sec < 60) return `${sec} s`;
    const h = Math.floor(sec / 3600);
    const m = Math.floor((sec % 3600) / 60);
    return h > 0 ? `${h} h ${String(m).padStart(2, '0')}` : `${m} min`;
  };

  const mk = (color, title, stat, display) => [
    color,
    title,
    color.charAt(0).toUpperCase() + color.slice(1),
    display ?? `${stat?.value ?? 0}`,
    '',
  ];

  layout(`Gold Caller${teamName ? ', ' + teamName : ''}`, [
    mk(s.taux_reponse?.color ?? 'rouge', 'Taux de réponse', s.taux_reponse,
       `${s.taux_reponse?.value ?? 0} %`),
    mk(s.appels?.color ?? 'vert', 'Appels', s.appels,
       `${s.appels?.value ?? 0}`),
    mk(s.duree_totale?.color ?? 'violet', 'Durée totale', s.duree_totale,
       fmtDuration(s.duree_totale?.value)),
    mk(s.ventes?.color ?? 'gold', 'Ventes', s.ventes,
       `${s.ventes?.value ?? 0}`),
  ]);

  layoutRendered = true;
  console.log('[gold] header créé');
}

async function loadStats() {
  try {
    const data = await GoldAPI.getStats();
    console.log('[gold] stats:', data.stats);

    if (!layoutRendered) {
      renderStats(data.stats, data.team?.name);
    } else if (typeof window.updateStats === 'function') {
      window.updateStats(data.stats, data.team?.name);
    }
  } catch (err) {
    console.error('[gold] loadStats:', err);
    if (!layoutRendered) renderStats({}, null);
  }
}

// ============================================================
// Utilitaires
// ============================================================
function escapeHTML(s) {
  return String(s).replace(/[&<>"']/g, c =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function formatDuration(s) {
  s = Number(s) || 0;
  return Math.floor(s / 60) + ' min ' + (s % 60) + ' s';
}

function formatClock(sec) {
  const m = String(Math.floor(sec / 60)).padStart(2, '0');
  const s = String(Math.floor(sec % 60)).padStart(2, '0');
  return `${m}:${s}`;
}

// ============================================================
// 1. Live
// ============================================================
async function loadLive() {
  try {
    const data = await GoldAPI.getLives();
    const lives = Array.isArray(data) ? data : (data.lives || []);

    currentLive = lives.find(l => l.status === 'LIVE')
               || lives.find(l => l.status === 'PLANNED')
               || lives[0] || null;

    renderLiveUI();
  } catch (err) {
    console.error('[gold] loadLive:', err);
  }
}

function renderLiveUI() {
  const titleEl = $('#liveTitle');
  const btn     = $('#liveBtn');

  if (!currentLive) {
    if (titleEl) titleEl.textContent = 'Aucun live';
    if (btn) { btn.textContent = 'Démarrer le live'; btn.disabled = true; }
    return;
  }

  if (titleEl) titleEl.textContent = currentLive.title;

  if (btn) {
    btn.disabled = false;
    if (currentLive.status === 'LIVE') {
      btn.textContent = 'Couper le live';
      btn.classList.remove('accent');
      btn.classList.add('danger');
    } else {
      btn.textContent = 'Démarrer le live';
      btn.classList.add('accent');
      btn.classList.remove('danger');
    }
  }
}

async function toggleLive() {
  if (!currentLive) return;

  try {
    if (currentLive.status === 'LIVE') {
      const data = await GoldAPI.finishLive(currentLive.id);
      currentLive = data.live || currentLive;
      currentLive.status = 'COMPLETED';
      toast('⏹ Live coupé');
    } else {
      const data = await GoldAPI.startLive(currentLive.id);
      currentLive = data.live || currentLive;
      currentLive.status = 'LIVE';
      toast('🔴 Live démarré');
    }
    renderLiveUI();
    loadStats();
  } catch (err) {
    console.error('[gold] toggleLive:', err);
    toast('❌ ' + err.message);
  }
}

// ============================================================
// 2. Appel en cours
// ============================================================
async function loadCurrentCall() {
  try {
    const data = await GoldAPI.getCurrentCall();
    currentCall = data.call;
    renderCall();
    syncMediaFromCall();
  } catch (err) {
    console.error('[gold] loadCurrentCall:', err);
  }
}

function renderCall() {
  const titleEl = $('#callTitle');
  const subEl   = $('#callSub');
  const timerEl = $('#timer');
  const banner  = $('#callBanner');

  if (!titleEl || !subEl || !timerEl) return;

  if (!currentCall) {
    titleEl.textContent = 'Aucun appel en cours';
    subEl.textContent   = 'En attente d’un prospect…';
    timerEl.textContent = '';
    if (banner) banner.classList.add('idle');
    if (callTimer) { clearInterval(callTimer); callTimer = null; }

    if (typeof stopRemoteSimulation === 'function') stopRemoteSimulation();
    return;
  }

  if (banner) banner.classList.remove('idle');

  const prospectName = currentCall.prospect?.name || 'Prospect';
  titleEl.textContent = 'Appel en cours avec ' + prospectName;
  subEl.textContent   = 'Rejoint automatiquement, vous étiez disponible';
  startCallTimer();

  if (typeof startRemoteSimulation === 'function') {
    startRemoteSimulation(prospectName);
  }
}

function startCallTimer() {
  if (callTimer) clearInterval(callTimer);
  if (!currentCall || !currentCall.started_at) return;

  const started = new Date(currentCall.started_at).getTime();
  const tick = () => {
    const el = $('#timer');
    if (!el) return;
    const sec = Math.max(0, Math.floor((Date.now() - started) / 1000));
    el.textContent = formatClock(sec);
  };
  tick();
  callTimer = setInterval(tick, 1000);
}

function syncMediaFromCall() {
  if (!currentCall) return;

  setMicEnabled(!!currentCall.mic_on);
  setCameraEnabled(!!currentCall.camera_on);

  const micBtn = document.querySelector('[data-call-field="mic_on"]');
  const camBtn = document.querySelector('[data-call-field="camera_on"]');

  if (micBtn) {
    micBtn.textContent = currentCall.mic_on
      ? 'Couper le micro' : 'Réactiver le micro';
    micBtn.classList.toggle('danger', !currentCall.mic_on);
  }
  if (camBtn) {
    camBtn.textContent = currentCall.camera_on
      ? 'Couper la caméra' : 'Réactiver la caméra';
    camBtn.classList.toggle('danger', !currentCall.camera_on);
  }
}

async function finishCurrentCall() {
  try {
    const data = await GoldAPI.finishCall();
    currentCall = null;
    renderCall();
    if (callTimer) { clearInterval(callTimer); callTimer = null; }

    stopLocalMedia();
    if (typeof stopRemoteSimulation === 'function') stopRemoteSimulation();

    toast('⏹ Appel terminé — durée : ' + formatDuration(data.call?.duration_seconds || 0));
    loadStats();
  } catch (err) {
    console.error('[gold] finishCall:', err);
    toast('❌ ' + err.message);
  }
}

async function startCallForProspect(prospectId) {
  try {
    const data = await GoldAPI.startCall(prospectId);
    currentCall = data.call;
    renderCall();
    syncMediaFromCall();
    if (typeof toast === 'function') toast('✆ Appel démarré');
    loadStats();
  } catch (err) {
    console.error('[gold] startCall:', err);
    toast('❌ ' + err.message);
  }
}

// ============================================================
// 3. Prospects
// ============================================================
async function loadProspects() {
  try {
    const data = await GoldAPI.getProspects();
    prospects = Array.isArray(data) ? data : (data.prospects || []);

    if (prospects.length && !currentProspect) {
      await selectProspect(prospects[0]);
    } else if (!currentCall) {
      showRemotePlaceholder(currentProspect?.name || 'Aucun prospect');
    }
  } catch (err) {
    console.error('[gold] loadProspects:', err);
  }
}

async function selectProspect(p) {
  currentProspect = p;

  const nameEl = $('#prospectName');
  if (nameEl) nameEl.textContent = p.name || `Prospect #${p.id}`;

  if (!currentCall) {
    showRemotePlaceholder(p.name || `Prospect #${p.id}`);
  }

  await loadComments(p.id);
}

function showRemotePlaceholder(name) {
  const remote = document.getElementById('remoteVideo');
  if (!remote || remote.tagName === 'CANVAS') return;

  const div = document.createElement('div');
  div.id = 'remoteVideo';
  div.className = 'video-placeholder';
  div.textContent = name || 'Prospect';
  remote.replaceWith(div);
}

// ============================================================
// 4. Commentaires
// ============================================================
async function loadComments(prospectId) {
  try {
    const data = await GoldAPI.getComments(prospectId);
    renderComments(data.comments || []);
  } catch (err) {
    console.error('[gold] loadComments:', err);
  }
}

function renderComments(comments) {
  const ul = $('#comments');
  if (!ul) return;

  if (!comments.length) {
    ul.innerHTML = '<li class="comment-empty">Aucun commentaire pour ce prospect.</li>';
    return;
  }

  ul.replaceChildren(...comments.map(c => {
    const li = document.createElement('li');
    li.className = 'comment';

    const authorName = c.author?.name || 'Utilisateur';
    const role = c.author?.role || '';
    const roleLabel = role === 'ADMIN' ? 'Admin'
                    : role === 'GOLD_CALLER' ? 'Gold'
                    : role === 'MAILING_AGENT' ? 'Mailing'
                    : '';

    const date = c.created_at ? new Date(c.created_at) : null;
    const timeStr = date
      ? date.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })
      : '';

    li.innerHTML = `
      <header class="comment-head">
        <strong>${escapeHTML(authorName)}</strong>
        ${roleLabel ? `<em class="role" data-role="${escapeHTML(role)}">${escapeHTML(roleLabel)}</em>` : ''}
        <time>${timeStr}</time>
      </header>
      <p class="comment-body">${escapeHTML(c.content)}</p>
    `;
    return li;
  }));
}

async function addComment(text) {
  if (!currentProspect || !text.trim()) return;

  try {
    await GoldAPI.addComment(currentProspect.id, text);
    await loadComments(currentProspect.id);
    if (typeof toast === 'function') toast('💬 Commentaire ajouté');
  } catch (err) {
    console.error('[gold] addComment:', err);
    toast('❌ ' + err.message);
  }
}

// ============================================================
// 5. Actions
// ============================================================
async function sendBankLink() {
  if (!currentProspect) { toast('Sélectionne un prospect.'); return; }

  const link = 'https://paiement.exemple.com/' + Math.random().toString(36).slice(2, 10);
  try {
    await GoldAPI.sendMessage(currentProspect.id, `🔗 Lien bancaire : ${link}`);
    await loadComments(currentProspect.id);
    toast('Lien bancaire envoyé à ' + (currentProspect.name || 'prospect'));
    loadStats();
  } catch (err) {
    console.error('[gold] sendBankLink:', err);
    toast('❌ ' + err.message);
  }
}

async function sendPhotos() {
  if (!currentProspect) { toast('Sélectionne un prospect.'); return; }

  const input = document.createElement('input');
  input.type = 'file'; input.accept = 'image/*'; input.multiple = true;
  input.onchange = async () => {
    const files = [...input.files];
    if (!files.length) return;

    for (const f of files) {
      try { await GoldAPI.sendMessage(currentProspect.id, `📷 Photo : ${f.name}`); }
      catch (err) { console.error(err); }
    }
    await loadComments(currentProspect.id);
    toast(files.length + ' photo(s) envoyée(s)');
    loadStats();
  };
  input.click();
}

async function sendVideos() {
  if (!currentProspect) { toast('Sélectionne un prospect.'); return; }

  const input = document.createElement('input');
  input.type = 'file'; input.accept = 'video/*'; input.multiple = true;
  input.onchange = async () => {
    const files = [...input.files];
    if (!files.length) return;

    for (const f of files) {
      try { await GoldAPI.sendMessage(currentProspect.id, `🎬 Vidéo : ${f.name}`); }
      catch (err) { console.error(err); }
    }
    await loadComments(currentProspect.id);
    toast(files.length + ' vidéo(s) envoyée(s)');
    loadStats();
  };
  input.click();
}

// ============================================================
// 6. Micro / Caméra
// ============================================================
async function toggleCallField(field, btn) {
  if (!currentCall) {
    toast('Aucun appel en cours.');
    return;
  }

  try {
    const data = await GoldAPI.toggleCall(field);
    currentCall = data.call;

    const isOn = currentCall[field];
    const label = field === 'mic_on' ? 'Micro' : 'Caméra';

    if (field === 'mic_on')    setMicEnabled(isOn);
    if (field === 'camera_on') setCameraEnabled(isOn);

    btn.textContent = isOn
      ? `Couper ${field === 'mic_on' ? 'le micro' : 'la caméra'}`
      : `Réactiver ${field === 'mic_on' ? 'le micro' : 'la caméra'}`;
    btn.classList.toggle('danger', !isOn);
    toast(label + (isOn ? ' activé' : ' coupé'));
  } catch (err) {
    console.error('[gold] toggleCall:', err);
    toast('❌ ' + err.message);
  }
}

// ============================================================
// 7. Formulaire de commentaire
// ============================================================
function bindCommentForm() {
  const form = $('#comForm');
  if (!form) return;

  form.onsubmit = e => {
    e.preventDefault();
    const input = form.querySelector('input');
    const text  = input.value.trim();
    if (text) addComment(text);
    input.value = '';
  };
}

// ============================================================
// 8. Actions latérales
// ============================================================
function bindActions() {
  const actions = $('.actions');
  if (!actions) return;

  const bind = (label, fn) => {
    const btn = [...actions.querySelectorAll('button')]
      .find(b => b.textContent.trim() === label);
    if (btn) btn.onclick = () => fn(btn);
  };

  bind('Envoyer un lien bancaire', sendBankLink);
  bind('Envoyer des photos',       sendPhotos);
  bind('Envoyer des vidéos',       sendVideos);
}

// ============================================================
// 9. Démarrage
// ============================================================
(async function init() {
  bindCommentForm();
  bindActions();

  const liveBtn = $('#liveBtn');
  if (liveBtn) liveBtn.onclick = toggleLive;

  document.querySelectorAll('[data-call-field]').forEach(btn => {
    btn.onclick = () => toggleCallField(btn.dataset.callField, btn);
  });

  // Bouton "Appeler le prospect" (si présent dans gold.html)
  const startCallBtn = $('#startCallBtn');
  if (startCallBtn) {
    startCallBtn.onclick = async () => {
      if (!currentProspect) { toast('Sélectionne un prospect.'); return; }
      if (currentCall) { toast('Appel déjà en cours.'); return; }
      await startCallForProspect(currentProspect.id);
    };
  }

  // 🎥 Démarre la caméra + micro de la machine
  await startLocalMedia();

  // Charge les données du backend
  await loadLive();
  await loadProspects();
  await loadCurrentCall();
  loadStats();

  // Sync micro/caméra depuis l'état backend
  syncMediaFromCall();

  // Polling stats toutes les 30 s
  setInterval(loadStats, 30 * 1000);
})();

window.addEventListener('beforeunload', () => {
  stopLocalMedia();
  if (typeof stopRemoteSimulation === 'function') stopRemoteSimulation();
});