let notifTimeout;

export function initNotifications() {
  const el = document.getElementById('notification');
  const icon = document.getElementById('notifIcon');
  const text = document.getElementById('notifText');
  if (!el) return;

  window.addEventListener('app:notify', (e) => {
    const { icon: ico, message } = e.detail;
    icon.textContent = ico || '🔔';
    text.textContent = message;
    el.classList.add('show');
    clearTimeout(notifTimeout);
    notifTimeout = setTimeout(() => el.classList.remove('show'), 3000);
  });
}

export function notify(icon, message) {
  window.dispatchEvent(new CustomEvent('app:notify', { detail: { icon, message } }));
}
window.notify = notify;