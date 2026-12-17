$('#loginForm').onsubmit = e => {
  e.preventDefault();
  const raw = e.target.user.value.trim();
  const u = raw.toLowerCase();

  // Mémorise le nom saisi pour l'afficher sur les pages suivantes
  try { localStorage.setItem('user', raw); } catch (err) {}

  location.href = u.includes('admin') ? 'admin.html'
                : u.includes('gold')  ? 'gold.html'
                : 'mailing.html';
};