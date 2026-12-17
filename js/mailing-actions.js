/* ============================================================
   Actions du panneau latéral — Page Mailing
   À charger APRÈS layout.js et mailing.js
   ============================================================ */

// ---------- Utilitaires : modale générique ----------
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
        <button type="button" class="modal-cancel">Annuler</button>
        <button type="button" class="accent modal-confirm">Valider</button>
      </div>
    </div>`;
  document.body.append(overlay);

  const close = () => overlay.remove();
  overlay.querySelector('.modal-cancel').onclick = close;
  overlay.onclick = e => { if (e.target === overlay) close(); };
  overlay.querySelector('.modal-confirm').onclick = () => {
    const ok = onConfirm ? onConfirm(overlay) : true;
    if (ok !== false) close();
  };
  const first = overlay.querySelector('input, textarea, select');
  if (first) first.focus();
  return overlay;
}

// ---------- 1. Envoyer un lien bancaire ----------
function sendBankLink() {
  const link = 'https://paiement.exemple.com/' + Math.random().toString(36).slice(2, 10);
  current.msgs.push(['me', `🔗 Lien bancaire : ${link}`]);
  renderChat();
  toast('Lien bancaire envoyé à ' + current.name);
}

// ---------- 2. Envoyer des photos ----------
function sendPhotos() {
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = 'image/*';
  input.multiple = true;
  input.onchange = () => {
    const files = [...input.files];
    if (!files.length) return;
    files.forEach(f => current.msgs.push(['me', `📷 Photo : ${f.name}`]));
    renderChat();
    toast(files.length + ' photo(s) envoyée(s) à ' + current.name);
  };
  input.click();
}

// ---------- 3. Envoyer des vidéos ----------
function sendVideos() {
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = 'video/*';
  input.multiple = true;
  input.onchange = () => {
    const files = [...input.files];
    if (!files.length) return;
    files.forEach(f => current.msgs.push(['me', `🎬 Vidéo : ${f.name}`]));
    renderChat();
    toast(files.length + ' vidéo(s) envoyée(s) à ' + current.name);
  };
  input.click();
}

// ---------- 4. Nouveau prospect ----------
function newProspect() {
  openModal('Nouveau prospect', `
    <label>Nom<input id="npName" placeholder="Ex. : Jean Rabe" required></label>
    <label>Note<input id="npNote" placeholder="Ex. : Demande les tarifs"></label>
  `, overlay => {
    const name = overlay.querySelector('#npName').value.trim();
    const note = overlay.querySelector('#npNote').value.trim() || 'Nouveau prospect';
    if (!name) { toast('Le nom est obligatoire'); return false; }
    const now = new Date();
    const time = String(now.getHours()).padStart(2, '0') + ':' + String(now.getMinutes()).padStart(2, '0');
    const p = { name, note, time, msgs: [] };
    prospects.unshift(p);
    current = p;
    renderList();
    renderChat();
    toast('Prospect « ' + name + ' » ajouté');
  });
}

// ---------- 5. Planifier une relance ----------
function scheduleFollowUp() {
  openModal('Planifier une relance pour ' + current.name, `
    <label>Date et heure<input id="fuDate" type="datetime-local" required></label>
    <label>Note<input id="fuNote" placeholder="Ex. : Rappeler pour la formule mensuelle"></label>
  `, overlay => {
    const dateVal = overlay.querySelector('#fuDate').value;
    if (!dateVal) { toast('Choisissez une date'); return false; }
    const d = new Date(dateVal);
    const label = d.toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' });
    const note = overlay.querySelector('#fuNote').value.trim();
    current.note = 'Relance prévue : ' + label + (note ? ' — ' + note : '');
    renderList();
    toast('Relance planifiée pour ' + label);
  });
}

// ---------- 6. Passer au Gold Caller ----------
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

// ---------- 7. Initier une vente ----------
function startSale() {
  openModal('Initier une vente — ' + current.name, `
    <label>Montant (Ar)<input id="saleAmount" type="number" min="0" placeholder="Ex. : 150000" required></label>
    <label>Formule<select id="saleFormula">
      <option>Mensuelle</option><option>Trimestrielle</option><option>Annuelle</option>
    </select></label>
  `, overlay => {
    const amount = overlay.querySelector('#saleAmount').value;
    const formula = overlay.querySelector('#saleFormula').value;
    if (!amount || Number(amount) <= 0) { toast('Montant invalide'); return false; }
    current.sale = { amount: Number(amount), formula, status: 'en attente' };
    current.msgs.push(['me', `💰 Vente initiée : ${formula} — ${Number(amount).toLocaleString('fr-FR')} Ar`]);
    renderChat();
    toast('Vente initiée — en attente de paiement');
  });
}

// ---------- 8. Voir le paiement ----------
function viewPayment() {
  const sale = current.sale;
  if (!sale) {
    toast('Aucune vente initiée pour ' + current.name);
    return;
  }
  openModal('Paiement — ' + current.name, `
    <p><strong>Formule :</strong> ${sale.formula}</p>
    <p><strong>Montant :</strong> ${sale.amount.toLocaleString('fr-FR')} Ar</p>
    <p><strong>Statut :</strong> ${sale.status}</p>
  `, () => {
    sale.status = 'confirmé';
    current.msgs.push(['me', `✅ Paiement confirmé : ${sale.amount.toLocaleString('fr-FR')} Ar`]);
    renderChat();
    toast('Paiement confirmé');
  });
}

// ---------- 9. Ma pause ----------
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

// ---------- 10. Se déconnecter (avec confirmation) ----------
$$('.logout').forEach(b => {
  b.onclick = () => {
    openModal('Se déconnecter', '<p>Voulez-vous vraiment quitter la session ?</p>', () => {
      try { localStorage.removeItem('user'); } catch (e) {}
      location.href = 'index.html';
    });
  };
});

// ---------- Liaison des boutons du panneau .actions ----------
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
  bind('Nouveau prospect', newProspect);
  bind('Planifier une relance', scheduleFollowUp);
  bind('Passer au Gold Caller', switchToGold);
  bind('Initier une vente', startSale);
  bind('Voir le paiement', viewPayment);
  bind('Ma pause', togglePause);
});