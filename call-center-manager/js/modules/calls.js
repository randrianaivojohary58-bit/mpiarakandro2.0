import { qs } from '../utils/dom.js';
import { notify } from './notifications.js';

const STATUS_LABELS = {
  waiting: 'En attente',
  active: 'En cours',
  ended: 'Terminé',
  missed: 'Manqué'
};

export function initCalls(state) {
  const filterAll = document.getElementById('btnFilterAll');
  const filterWaiting = document.getElementById('btnFilterWaiting');
  const newCallBtn = document.getElementById('btnNewCall');

  filterAll?.addEventListener('click', () => {
    state.ui.callFilter = 'all';
    renderCalls(state);
  });

  filterWaiting?.addEventListener('click', () => {
    state.ui.callFilter = 'waiting';
    renderCalls(state);
  });

  newCallBtn?.addEventListener('click', () => {
    const names = ['Paul Durand', 'Marie Lefevre', 'Antoine Garcia', 'Julie Roux', 'Nicolas Blanc', 'Léa Garnier'];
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
    notify('📞', `Nouvel appel de ${name}`);
  });

  state.subscribe(() => renderCalls(state));
  renderCalls(state);
}

export function renderCalls(state) {
  const list = document.getElementById('callsList');
  const count = document.getElementById('callCount');
  if (!list) return;

  const filtered = state.ui.callFilter === 'all'
    ? state.calls
    : state.calls.filter(c => c.status === state.ui.callFilter);

  list.innerHTML = filtered.map(call => `
    <div class="call-item${call.status === 'active' ? ' active' : ''}" data-id="${call.id}">
      <div class="call-avatar" style="background:${call.color}">${call.avatar}</div>
      <div class="call-info">
        <div class="name">${call.name}</div>
        <div class="meta">
          <span>${call.phone}</span>
          ${call.status === 'active' ? `<span style="color:var(--success);">⏱ ${call.duration}</span>` : ''}
        </div>
      </div>
      <span class="call-status status-${call.status}">${STATUS_LABELS[call.status] || call.status}</span>
    </div>
  `).join('');

  if (count) count.textContent = filtered.length;

  list.querySelectorAll('.call-item').forEach(item => {
    item.addEventListener('click', () => {
      const id = parseInt(item.dataset.id);
      const call = state.startCall(id);
      if (call) {
        notify('📞', `Appel avec ${call.name} démarré`);
        startCallTimer(state, id);
      }
    });
  });
}

function startCallTimer(state, id) {
  const interval = setInterval(() => {
    const call = state.calls.find(c => c.id === id);
    if (!call || call.status !== 'active') {
      clearInterval(interval);
      return;
    }
    const [m, s] = call.duration.split(':').map(Number);
    const total = m * 60 + s + 1;
    call.duration = `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
    renderCalls(state);
  }, 1000);
}