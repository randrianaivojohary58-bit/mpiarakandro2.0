/* ============================================================
   CONNEXION REELLE - MPIARAKANDRO CONCEPT
   Laravel API + Sanctum
   ============================================================ */

/* ------------------------------------------------------------
   CONFIGURATION DE L'API
   - En local (Live Server, localhost) : Laravel sur le port 8000
   - Sur le Worker (production/test)   : URL publique du backend
     (tunnel cloudflared ou hébergement Laravel), SANS port 8000
     sur le domaine du Worker.
   ------------------------------------------------------------ */
const LOCAL_API_URL = 'http://127.0.0.1:8000/api';

// A REMPLACER par l'URL de ton tunnel ou de ton Laravel déployé
// Exemple : 'https://xxxx.trycloudflare.com/api'
const REMOTE_API_URL = 'https://REMPLACE-MOI.trycloudflare.com/api';

const isLocal = ['localhost', '127.0.0.1'].includes(location.hostname);
const API_URL = isLocal ? LOCAL_API_URL : REMOTE_API_URL;

// Animation machine à écrire
(function typeWriter() {
  const h1 = document.querySelector('.brand h1');
  if (!h1) return;

  const fullText = h1.textContent.trim();
  h1.textContent = '';

  const span = document.createElement('span');
  span.className = 'typing';
  h1.append(span);

  let i = 0;

  function type() {
    if (i < fullText.length) {
      span.textContent += fullText.charAt(i++);
      setTimeout(type, 45);
    } else {
      setTimeout(() => span.classList.add('done'), 3000);
    }
  }

  setTimeout(type, 400);
})();

// Afficher / masquer le mot de passe
(function passwordToggle() {
  const toggle = document.getElementById('pwToggle');
  const input = document.getElementById('loginPass');

  if (!toggle || !input) return;

  toggle.addEventListener('click', () => {
    const show = input.type === 'password';

    input.type = show ? 'text' : 'password';

    toggle.setAttribute('aria-pressed', String(show));
    toggle.setAttribute(
      'aria-label',
      show ? 'Masquer le mot de passe' : 'Afficher le mot de passe'
    );

    input.focus();
  });
})();

// Authentification Laravel
(function login() {
  const form = document.getElementById('loginForm');

  if (!form) return;

  const message = document.getElementById('loginMessage');
  const submitButton = form.querySelector('button[type="submit"]');

  form.addEventListener('submit', async (event) => {
    event.preventDefault();

    const email = form.elements.user.value.trim().toLowerCase();
    const password = form.elements.pass.value;

    if (!email || !password) {
      message.textContent = 'Veuillez remplir tous les champs.';
      return;
    }

    submitButton.disabled = true;
    submitButton.textContent = 'Connexion en cours...';
    message.textContent = '';

    try {
      let response;

      try {
        response = await fetch(`${API_URL}/login`, {
          method: 'POST',
          headers: {
            'Accept': 'application/json',
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            email: email,
            password: password
          })
        });
      } catch {
        throw new Error(
          'Impossible de joindre le serveur. Vérifiez que le backend est démarré.'
        );
      }

      let data;

      try {
        data = await response.json();
      } catch {
        throw new Error('Le serveur ne répond pas correctement.');
      }

      if (!response.ok) {
        throw new Error(
          data.message || 'Adresse e-mail ou mot de passe incorrect.'
        );
      }

      if (!data.token || !data.user) {
        throw new Error('Réponse du serveur invalide.');
      }

      const user = data.user;

      const pages = {
        ADMIN: 'admin.html',
        MAILING_AGENT: 'mailing.html',
        GOLD_CALLER: 'gold.html'
      };

      const destination = pages[user.role];

      if (!destination) {
        throw new Error('Rôle utilisateur non reconnu.');
      }

      if (user.status !== 'ACTIVE') {
        throw new Error('Votre compte est désactivé.');
      }

      // Enregistrement de la session
      sessionStorage.setItem('token', data.token);
      sessionStorage.setItem('user', JSON.stringify(user));

      // Compatibilité avec l'ancien layout.js
      localStorage.setItem('user', user.name);

      // Redirection selon le rôle réel
      window.location.href = destination;

    } catch (error) {
      message.textContent = error.message;

      sessionStorage.removeItem('token');
      sessionStorage.removeItem('user');

    } finally {
      submitButton.disabled = false;
      submitButton.textContent = 'Se connecter';
    }
  });
})();