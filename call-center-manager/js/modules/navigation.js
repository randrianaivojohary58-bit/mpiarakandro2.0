const NAV_ITEMS = [
  { view: 'dashboard', icon: '📊', label: 'Dashboard' },
  { view: 'calls', icon: '📞', label: 'Appels' },
  { view: 'live', icon: '🔴', label: 'Live' },
  { view: 'contacts', icon: '👥', label: 'Contacts' },
  { section: 'Gestion' },
  { view: 'analytics', icon: '📈', label: 'Analytics' },
  { view: 'settings', icon: '⚙️', label: 'Paramètres' }
];

const TITLES = {
  dashboard: ['Tableau de bord', 'Gestion des appels et du live'],
  calls: ['Appels', 'Tous vos appels en cours et passés'],
  live: ['Live', 'Gérez vos sessions live'],
  contacts: ['Contacts', 'Votre base de contacts'],
  analytics: ['Analytics', 'Statistiques et performances'],
  settings: ['Paramètres', 'Configuration de la plateforme']
};

export function initNavigation(state) {
  const sidebar = document.getElementById('sidebar');
  if (!sidebar) return;

  const html = `
    <div class="logo">
      <div class="logo-icon">LC</div>
      <div class="logo-text">Live<span>Creator</span></div>
    </div>
    ${NAV_ITEMS.map(item => {
      if (item.section) return `<div class="nav-section">${item.section}</div>`;
      return `<div class="nav-item${item.view === state.ui.currentView ? ' active' : ''}" data-view="${item.view}">
        <span class="icon">${item.icon}</span>
        <span>${item.label}</span>
      </div>`;
    }).join('')}
    <div class="sidebar-footer">
      <div class="agent-status">
        <div class="status-dot" id="agentStatusDot"></div>
        <div class="info">
          <div class="name">${state.user.fullName}</div>
          <div class="state" id="agentStatusText">En ligne</div>
        </div>
      </div>
    </div>
  `;
  sidebar.innerHTML = html;

  sidebar.querySelectorAll('.nav-item').forEach(item => {
    item.addEventListener('click', () => {
      sidebar.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
      item.classList.add('active');
      const view = item.dataset.view;
      state.ui.currentView = view;
      const [title, subtitle] = TITLES[view] || ['Dashboard', ''];
      document.getElementById('pageTitle').textContent = title;
      document.getElementById('pageSubtitle').textContent = subtitle;
      if (view !== 'dashboard' && window.notify) {
        window.notify('🧭', `Vue ${title} (démo)`);
      }
      state.notify();
    });
  });
}