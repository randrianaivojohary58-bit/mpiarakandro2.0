// ============================================================
// Actions du panneau latéral — Page Mailing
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

function sendBankLink() {
  const link = 'https://paiement.exemple.com/' + Math.random().toString(36).slice(2, 10);
  current.msgs.push(['me', `🔗 Lien bancaire : ${link}`, nowTime()]);
  current.time = nowTime();
  current.lastAt = Date.now();
  renderChat();
  renderList();
  toast('Lien bancaire envoyé à ' + current.name);
}

function sendPhotos() {
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = 'image/*';
  input.multiple = true;
  input.onchange = () => {
    const files = [...input.files];
    if (!files.length) return;
    files.forEach(f => current.msgs.push(['me', `📷 Photo : ${f.name}`, nowTime()]));
    current.time = nowTime();
    current.lastAt = Date.now();
    renderChat();
    renderList();
    toast(files.length + ' photo(s) envoyée(s) à ' + current.name);
  };
  input.click();
}

function sendVideos() {
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = 'video/*';
  input.multiple = true;
  input.onchange = () => {
    const files = [...input.files];
    if (!files.length) return;
    files.forEach(f => current.msgs.push(['me', `🎬 Vidéo : ${f.name}`, nowTime()]));
    current.time = nowTime();
    current.lastAt = Date.now();
    renderChat();
    renderList();
    toast(files.length + ' vidéo(s) envoyée(s) à ' + current.name);
  };
  input.click();
}

// ============================================================
// Planifier une relance — liste des prospects inactifs > 1 jour
// ============================================================

function formatDate(d) {
  return d.toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' });
}

function inactiveProspects() {
  const oneDay = 24 * 60 * 60 * 1000;
  const now = Date.now();
  return prospects
    .filter(p => now - (p.lastAt || 0) >= oneDay)
    .sort((a, b) => (a.lastAt || 0) - (b.lastAt || 0));
}

function timeAgo(ts) {
  if (!ts) return 'jamais';
  const diff = Date.now() - ts;
  const day = Math.floor(diff / (24 * 3600 * 1000));
  if (day >= 1) return day + (day > 1 ? ' jours' : ' jour');
  const h = Math.floor(diff / (3600 * 1000));
  if (h >= 1) return h + ' h';
  const m = Math.floor(diff / (60 * 1000));
  return m + ' min';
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
        Cliquez sur « Relancer » pour reprendre la discussion.
      </p>
      <ul class="inactive-list">
        ${inactifs.map(p => `
          <li data-name="${p.name}">
            <div class="inactive-info">
              <strong>${p.name}</strong>
              <small>Dernier échange : il y a ${timeAgo(p.lastAt)}</small>
              ${p.note ? `<small>${p.note}</small>` : ''}
            </div>
            <button type="button" class="accent inactive-relaunch" data-name="${p.name}">
              Relancer
            </button>
          </li>
        `).join('')}
      </ul>
    `;
  }

  const overlay = openModal('Prospects inactifs (plus d’un jour)', body, null);

  overlay.querySelectorAll('.inactive-relaunch').forEach(btn => {
    btn.onclick = () => {
      const name = btn.dataset.name;
      const p = prospects.find(x => x.name === name);
      if (!p) return;

      current = p;
      p.unread = 0;
      renderList();
      renderChat();
      toast('💬 Reprise de la discussion avec ' + p.name);
      overlay.remove();
    };
  });
}

// ============================================================
// Passer au Gold Caller
// ============================================================
function switchToGold() {
  openModal('Passer au Gold Caller', `
    <p>Le prospect <strong>${current.name}</strong> sera transféré à un Gold Caller pour un appel live.</p>
    <p>Confirmer le transfert ?</p>
  `, () => {
    current.note = 'Transféré au Gold Caller';
    renderList();
    toast(current.name + ' transféré au Gold Caller');
  });
}

// ============================================================
// Ma pause
// ============================================================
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

// ============================================================
// Se déconnecter
// ============================================================
$$('.logout').forEach(b => {
  b.onclick = () => {
    openModal('Se déconnecter', '<p>Voulez-vous vraiment quitter la session ?</p>', () => {
      try { localStorage.removeItem('user'); } catch (e) {}
      location.href = 'index.html';
    });
  };
});

// ============================================================
// Liaison des boutons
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
  bind('Planifier une relance', scheduleFollowUp);
  bind('Passer au Gold Caller', switchToGold);
  bind('Ma pause', togglePause);
});