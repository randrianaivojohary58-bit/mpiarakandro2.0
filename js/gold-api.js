// ============================================================
// Client API Gold Caller — Sanctum Bearer Token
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

  window.GoldAPI = {
    getStats:        ()           => apiFetch('/gold/stats'),
    getLives:        ()           => apiFetch('/gold/lives'),
    getLive:         (id)         => apiFetch(`/gold/lives/${id}`),
    startLive:       (id)         => apiFetch(`/gold/lives/${id}/start`,  { method: 'POST' }),
    finishLive:      (id)         => apiFetch(`/gold/lives/${id}/finish`, { method: 'POST' }),
    getProspects:    ()           => apiFetch('/gold/prospects'),

    getCurrentCall:  ()           => apiFetch('/gold/calls/current'),
    startCall:       (pid)        => apiFetch(`/gold/prospects/${pid}/call/start`, { method: 'POST' }),
    finishCall:      ()           => apiFetch('/gold/calls/finish', { method: 'POST' }),
    toggleCall:      (field)      => apiFetch('/gold/calls/toggle', {
      method: 'POST',
      body: JSON.stringify({ field }),
    }),

    getComments:     (pid)        => apiFetch(`/gold/prospects/${pid}/comments`),
    addComment:      (pid, text)  => apiFetch(`/gold/prospects/${pid}/comments`, {
      method: 'POST',
      body: JSON.stringify({ content: text }),
    }),

    convert:         (pid)        => apiFetch(`/gold/prospects/${pid}/convert`, { method: 'POST' }),

    getMessages:     (pid)        => apiFetch(`/gold/prospects/${pid}/messages`),
    sendMessage:     (pid, text)  => apiFetch(`/gold/prospects/${pid}/messages`, {
      method: 'POST',
      body: JSON.stringify({ content: text }),
    }),
  };
})();