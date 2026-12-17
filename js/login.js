$('#loginForm').onsubmit = e => {
  e.preventDefault();
  const u = e.target.user.value.toLowerCase();
  location.href = u.includes('admin') ? 'admin.html' : u.includes('gold') ? 'gold.html' : 'mailing.html';
};
