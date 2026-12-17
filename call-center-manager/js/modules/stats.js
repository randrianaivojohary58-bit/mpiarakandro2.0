import { renderCalls } from './calls.js';

export function initStats(state) {
  updateStats(state);
  setInterval(() => {
    if (Math.random() < 0.3) {
      const total = document.getElementById('statTotal');
      if (total) total.textContent = Math.floor(20 + Math.random() * 15);
    }
  }, 10000);

  setInterval(() => {
    if (Math.random() < 0.15) {
      const names = ['Alexandre Morel', 'Manon Girard', 'Hugo Faure', 'Chloé André', 'Maxime Roy', 'Inès Fournier'];
      const name = names[Math.floor(Math.random() * names.length)];
      const initials = name.split(' ').map(n => n[0]).join('');
      const colors = ['#780886', '#823E08', '#560260', '#00d4aa', '#ffa502'];
      state.calls.unshift({
        id: state.calls.length + 1,
        name,
        phone: '+33 6 ' + String(Math.floor(10000000 + Math.random() * 90000000)),
        status: 'waiting',
        duration: '00:00',
        avatar: initials,
        color: colors[Math.floor(Math.random() * colors.length)]
      });
      renderCalls(state);
      window.notify?.('📞', `Appel entrant : ${name}`);
    }
  }, 15000);
}

function updateStats(state) {
  const total = document.getElementById('statTotal');
  if (total) total.textContent = state.calls.length + 19;
}