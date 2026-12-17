let t;
try { t = localStorage.getItem('theme'); } catch (e) {}
if (t ? t === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches) {
  document.documentElement.classList.add('dark-mode');
}