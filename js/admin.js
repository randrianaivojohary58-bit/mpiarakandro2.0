layout('Administrateur', [
  ['vert', 'Objectif collectif', 'Vert', '78 %', '78%'],
  ['violet', 'Paiements confirmés', 'Violet', '29', '88%']
]);

$('#teams').append(...[
  [1, 75, 18, 11, 'Gold'], [2, 62, 21, 18, 'Violet'], [3, 58, 16, 7, 'Vert'],
  [4, 31, 9, 3, 'Rouge'], [5, 54, 15, 6, 'Vert']
].map(([n, ...cells]) => {
  const tr = document.createElement('tr');
  tr.append(el('td', 'Équipe ' + n), ...cells.map(c => el('td', c)));
  tr.lastChild.className = tr.lastChild.textContent.toLowerCase();
  return tr;
}));

// Export CSV
$('#export').onclick = () => {
  const csv = [...$$('#admin tr')].map(r => [...r.cells].map(c => c.textContent).join(';')).join('\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob(['\ufeff' + csv], { type: 'text/csv' }));
  a.download = 'rapport.csv';
  a.click();
};
