// ============================================================
// Client API Mailing — Sanctum Bearer Token
// ============================================================
(function () {
  const API_BASE =
    location.protocol + '//' + location.hostname + ':8000/api';

  function getToken() {
    return sessionStorage.getItem('token')
        || localStorage.getItem('token')
        || '';
  }

  async function apiFetch(path, options = {}) {
    const headers = {
      Accept: 'application/json',
      ...(options.body && !(options.body instanceof FormData)
        ? { 'Content-Type': 'application/json' }
        : {}),
      Authorization: 'Bearer ' + getToken(),
      ...(options.headers || {}),
    };

    const res = await fetch(API_BASE + path, { ...options, headers });

    if (res.status === 401) {
      sessionStorage.removeItem('token');
      sessionStorage.removeItem('user');
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      window.location.href = 'login.html';
      throw new Error('Session expirée, reconnectez-vous.');
    }

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const err = new Error((data.message || `Erreur ${res.status}`) + (data.detail ? ' — ' + data.detail : ''));
      err.status     = res.status;
      err.retryAfter = data.retry_after;
      throw err;
    }
    return data;
  }

  window.MailingAPI = {
    getInbox:    ()          => apiFetch('/mailing/inbox'),
    getStats:    ()          => apiFetch('/mailing/stats'),
    getProspects:()          => apiFetch('/mailing/prospects'),
    getProspect: (id)        => apiFetch(`/mailing/prospects/${id}`),
    getMessages: (pid)       => apiFetch(`/mailing/prospects/${pid}/messages`),
    sendMessage: (pid, text) => apiFetch(`/mailing/prospects/${pid}/messages`, {
      method: 'POST',
      body: JSON.stringify({ content: text }),
    }),
    sendBotMessage: (pid, text) => apiFetch(`/mailing/prospects/${pid}/messages/bot`, {
      method: 'POST',
      body: JSON.stringify({ content: text }),
    }),
    startBotMessage: (pid) => apiFetch(`/mailing/prospects/${pid}/messages/start`, {
      method: 'POST',
    }),
    // Traduction : target = 'de' (agent → prospect) ou 'fr' (affichage)
    translate: (text, target) => apiFetch('/mailing/translate', {
      method: 'POST',
      body: JSON.stringify({ text, target }),
    }),
    // 🆕 Marquer comme lu
    markRead: (pid) => apiFetch(`/mailing/prospects/${pid}/read`, {
      method: 'POST',
    }),
  };
})();