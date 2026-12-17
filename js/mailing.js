layout('Agent Mailing, Team 1', [
  ['rouge', 'Relances faites', 'Rouge', '12', '57%'],
  ['vert', 'Conversations', 'Vert', '34', '80%'],
  ['violet', 'Ventes', 'Violet', '6', '92%'],
  ['gold', 'Prospects traités', 'Gold', '41', '100%']
]);

// ✅ Tranche horaire automatique
(function setTranche() {
  const p = $('#tranche');
  if (!p) return;

  const now = new Date();
  const h = now.getHours();

  // Définition des tranches (modifiable selon vos horaires)
  const tranches = [
    { from: 8,  to: 10, label: 'T1', start: '08 h 00', end: '10 h 00' },
    { from: 10, to: 12, label: 'T2', start: '10 h 00', end: '12 h 00' },
    { from: 12, to: 14, label: 'T3', start: '12 h 00', end: '14 h 00' },
    { from: 14, to: 16, label: 'T4', start: '14 h 00', end: '16 h 00' },
    { from: 16, to: 18, label: 'T5', start: '16 h 00', end: '18 h 00' },
    { from: 18, to: 20, label: 'T6', start: '18 h 00', end: '20 h 00' }
  ];

  const current = tranches.find(t => h >= t.from && h < t.to);

  if (current) {
    p.textContent = `Tranche ${current.label}, ${current.start} – ${current.end}`;
  } else {
    // Hors tranches
    p.textContent = 'Hors tranche horaire — ' +
      now.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
  }

  // Mise à jour automatique chaque minute
  setTimeout(setTranche, 60 * 1000);
})();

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

renderList();
renderChat();