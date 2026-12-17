layout('Gold Caller, Team 1', [
  ['vert', 'Appels', 'Vert', '18', '72%'],
  ['violet', 'Durée totale', 'Violet', '1 h 26', '90%'],
  ['rouge', 'Taux de réponse', 'Rouge', '44 %', '44%'],
  ['gold', 'Ventes', 'Gold', '5', '100%']
]);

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
  const li = el('li', '', 'me');
  li.append(el('b', 'Moi'), t);
  $('#comments').append(li);
});


let seconds = 252;
const clock = setInterval(() => {
  seconds++;
  $('#timer').textContent = [seconds / 60, seconds % 60]
    .map(n => String(Math.floor(n)).padStart(2, '0')).join(':');
}, 1000);

// Micro et caméra
$$('[data-toggle]').forEach(b => {
  const initial = b.textContent;
  b.onclick = () => { b.textContent = b.textContent === initial ? b.dataset.toggle : initial; };
});

// Résultat de l'appel
$$('.result').forEach(b => b.onclick = () => {
  $$('.result').forEach(r => r.classList.toggle('on', r === b));
  toast('Résultat enregistré : ' + b.textContent);
});

$('#auto').onclick = e => {
  const on = e.target.getAttribute('aria-pressed') !== 'true';
  e.target.setAttribute('aria-pressed', on);
  const state = on ? 'activé' : 'désactivé';
  e.target.textContent = 'Rejoindre auto : ' + state;
  $('.autoState').textContent = state;
};

$('#hangup').onclick = () => {
  clearInterval(clock);
  $('#callTitle').textContent = 'Appel terminé';
  toast('Choisissez le résultat de l’appel');
};
