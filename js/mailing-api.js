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
      window.location.href = 'login.html';
      throw new Error('Session expirée, reconnectez-vous.');
    }

    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.message || `Erreur ${res.status}`);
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
  };
})();