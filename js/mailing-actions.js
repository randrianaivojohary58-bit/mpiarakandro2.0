// ============================================================
// Actions du panneau latéral — Page Mailing (API réelle)
// ============================================================

function openModal(title, contentHTML, onConfirm) {
  const old = $('#modalOverlay');
  if (old) old.remove();

  const overlay = document.createElement('div');
  overlay.id = 'modalOverlay';
  overlay.innerHTML = `
    <div class="modal" role="dialog" aria-modal="true" aria-labelledby="modalTitle">
      <h2 id="modalTitle">${title}</h2>
      <div class="modal-body">${contentHTML}</div>
      <div class="modal-actions">
        <button type="button" class="modal-cancel">Fermer</button>
        ${onConfirm ? '<button type="button" class="accent modal-confirm">Valider</button>' : ''}
      </div>
    </div>`;
  document.body.append(overlay);

  const close = () => overlay.remove();
  overlay.querySelector('.modal-cancel').onclick = close;
  overlay.onclick = e => { if (e.target === overlay) close(); };
  const confirmBtn = overlay.querySelector('.modal-confirm');
  if (confirmBtn) {
    confirmBtn.onclick = () => {
      const ok = onConfirm ? onConfirm(overlay) : true;
      if (ok !== false) close();
    };
  }
  const first = overlay.querySelector('input, textarea, select');
  if (first) first.focus();
  return overlay;
}

// ---------- Lien bancaire ----------
async function sendBankLink() {
  const p = current;
  if (!p) return;
  const link = 'https://paiement.exemple.com/' + Math.random().toString(36).slice(2, 10);
  try {
    const deText = `🔗 Zahlungslink : ${link}`;
    trDone.set('fr|' + deText, `🔗 Lien bancaire : ${link}`);
    const res = await MailingAPI.sendMessage(p.id, deText);
    const m   = res.sent_message;
    p.msgs.push({ who: 'me', text: m.content, time: formatMsgTime(m.sent_at), raw: m });
    p.lastMessage   = m.content;
    p.lastMessageAt = m.sent_at;
    renderChat();
    renderList();
    toast('Lien bancaire envoyé à ' + p.name);
  } catch (err) { toast('❌ ' + err.message); }
}

// ---------- Photos / Vidéos ----------
function pickAndSend(accept, icon, label, labelDe) {
  const p = current;               // on fige le prospect visé
  if (!p) return;
  const input = document.createElement('input');
  input.type = 'file'; input.accept = accept; input.multiple = true;
  input.onchange = async () => {
    const files = [...input.files];
    if (!files.length) return;
    let sent = 0;
    for (const f of files) {
      try {
        const deText = `${icon} ${labelDe} : ${f.name}`;
        trDone.set('fr|' + deText, `${icon} ${label} : ${f.name}`);
        const res = await MailingAPI.sendMessage(p.id, deText);
        const m   = res.sent_message;
        p.msgs.push({ who: 'me', text: m.content, time: formatMsgTime(m.sent_at), raw: m });
        p.lastMessage   = m.content;
        p.lastMessageAt = m.sent_at;
        sent++;
      } catch (err) { toast('❌ ' + err.message); }
    }
    renderChat(); renderList();
    if (sent) toast(`${sent} ${label.toLowerCase()}(s) envoyée(s) à ${p.name}`);
  };
  input.click();
}
const sendPhotos = () => pickAndSend('image/*', '📷', 'Photo', 'Foto');
const sendVideos = () => pickAndSend('video/*', '🎬', 'Vidéo', 'Video');

// ---------- Relances ----------
function timeAgo(ts) {
  if (!ts) return 'jamais';
  const t = typeof ts === 'number' ? ts : new Date(ts).getTime();
  const diff = Date.now() - t;
  const day  = Math.floor(diff / 86400000);
  if (day >= 1) return day + (day > 1 ? ' jours' : ' jour');
  const h = Math.floor(diff / 3600000);
  if (h >= 1) return h + ' h';
  const m = Math.floor(diff / 60000);
  return Math.max(1, m) + ' min';
}

function inactiveProspects() {
  const oneDay = 86400000;
  const now = Date.now();
  return prospects
    .filter(p => {
      const t = p.lastMessageAt ? new Date(p.lastMessageAt).getTime() : 0;
      return t && (now - t >= oneDay);
    })
    .sort((a, b) => {
      const ta = a.lastMessageAt ? new Date(a.lastMessageAt).getTime() : 0;
      const tb = b.lastMessageAt ? new Date(b.lastMessageAt).getTime() : 0;
      return ta - tb;
    });
}

function scheduleFollowUp() {
  const inactifs = inactiveProspects();
  let body;
  if (!inactifs.length) {
    body = `<p style="opacity:.75">✅ Aucun prospect inactif depuis plus d’un jour.</p>`;
  } else {
    body = `
      <p style="font-size:.85rem;opacity:.8;margin-bottom:.4rem">
        Ces prospects n’ont pas eu d’échange depuis plus d’un jour.
      </p>
      <ul class="inactive-list">
        ${inactifs.map(p => `
          <li data-id="${p.id}">
            <div class="inactive-info">
              <strong>${escapeHTML(p.name)}</strong>
              <small>Dernier échange : il y a ${timeAgo(p.lastMessageAt)}</small>
            </div>
            <button type="button" class="accent inactive-relaunch" data-id="${p.id}">
              Relancer
            </button>
          </li>`).join('')}
      </ul>`;
  }
  const overlay = openModal('Prospects inactifs (plus d’un jour)', body, null);
  overlay.querySelectorAll('.inactive-relaunch').forEach(btn => {
    btn.onclick = async () => {
      const id = Number(btn.dataset.id);
      const p  = prospects.find(x => x.id === id);
      if (!p) return;
      await selectProspect(p);
      overlay.remove();
      toast('💬 Reprise de la discussion avec ' + p.name);
    };
  });
}

// ---------- Transfert Gold Caller ----------
function switchToGold() {
  const p = current;
  if (!p) return;
  openModal('Passer au Gold Caller', `
    <p>Le prospect <strong>${escapeHTML(p.name)}</strong> sera transféré à un Gold Caller.</p>
    <p>Confirmer le transfert ?</p>
  `, async () => {
    try {
      const deText = '📞 Weiterleitung an einen Gold Caller angefragt';
      trDone.set('fr|' + deText, '📞 Transfert au Gold Caller demandé');
      const res = await MailingAPI.sendMessage(p.id, deText);
      const m = res.sent_message;
      p.msgs.push({ who: 'me', text: m.content, time: formatMsgTime(m.sent_at), raw: m });
      p.lastMessage   = m.content;
      p.lastMessageAt = m.sent_at;
      p.note          = 'Transféré au Gold Caller';
      renderChat(); renderList();
      toast(p.name + ' transféré au Gold Caller');
    } catch (err) { toast('❌ ' + err.message); }
  });
}

// ---------- Pause ----------
let pauseStart = null;
let pauseTimer = null;

function togglePause(btn) {
  if (!pauseStart) {
    pauseStart = Date.now();
    btn.textContent = 'Reprendre (00:00)';
    btn.classList.add('accent');
    toast('Pause démarrée');
    pauseTimer = setInterval(() => {
      const s = Math.floor((Date.now() - pauseStart) / 1000);
      const m = String(Math.floor(s / 60)).padStart(2, '0');
      const sec = String(s % 60).padStart(2, '0');
      btn.textContent = `Reprendre (${m}:${sec})`;
    }, 1000);
  } else {
    clearInterval(pauseTimer);
    const s = Math.floor((Date.now() - pauseStart) / 1000);
    pauseStart = null;
    btn.textContent = 'Ma pause';
    btn.classList.remove('accent');
    toast('Pause terminée — durée : ' + Math.floor(s / 60) + ' min ' + (s % 60) + ' s');
  }
}

// ---------- Liaison des boutons ----------
document.addEventListener('DOMContentLoaded', () => {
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
  bind('Planifier une relance',    scheduleFollowUp);
  bind('Passer au Gold Caller',    switchToGold);
  bind('Ma pause',                 togglePause);
});