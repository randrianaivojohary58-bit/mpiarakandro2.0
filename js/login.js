/* ============================================================
   Connexion — animation de la phrase + toggle mot de passe + redirection
   ============================================================ */

// ✅ Effet machine à écrire sur le H1 de la page de connexion
(function typeWriter(){
  const h1 = document.querySelector('.brand h1');
  if (!h1) return;

  const fullText = h1.textContent.trim();
  h1.textContent = '';

  const span = document.createElement('span');
  span.className = 'typing';
  h1.append(span);

  let i = 0;
  const speed = 45; // ms par caractère

  function type(){
    if (i < fullText.length) {
      span.textContent += fullText.charAt(i);
      i++;
      setTimeout(type, speed);
    } else {
      setTimeout(() => {
        const t = h1.querySelector('.typing');
        if (t) t.classList.add('done');
      }, 3000);
    }
  }
  setTimeout(type, 400);
})();

// ✅ Toggle œil pour voir/masquer le mot de passe
(function passwordToggle(){
  const toggle = document.getElementById('pwToggle');
  const input  = document.getElementById('loginPass');
  if (!toggle || !input) return;

  toggle.addEventListener('click', () => {
    const show = input.type === 'password';
    input.type = show ? 'text' : 'password';
    toggle.setAttribute('aria-pressed', show ? 'true' : 'false');
    toggle.setAttribute('aria-label', show ? 'Masquer le mot de passe' : 'Afficher le mot de passe');
    // Remet le focus sur le champ pour ne pas perdre la saisie
    input.focus();
  });
})();

// ✅ Soumission du formulaire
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