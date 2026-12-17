layout('Agent Mailing, Team 1', [
  ['vert', 'Conversations', 'Vert', '34', '80%'],
  ['rouge', 'Relances faites', 'Rouge', '12', '57%'],
  ['violet', 'Ventes', 'Violet', '6', '92%'],
  ['gold', 'Prospects traités', 'Gold', '41', '100%']
]);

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
