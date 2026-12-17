import { formatTime } from '../utils/format.js';

export function initChat(state) {
  const chatInput = document.getElementById('chatInput');
  const btnSend = document.getElementById('btnSendChat');
  const chatMessages = document.getElementById('chatMessages');

  function addMessage(sender, text, isAgent = false) {
    if (!chatMessages) return;
    const msg = document.createElement('div');
    msg.className = 'chat-msg' + (isAgent ? ' agent' : '');
    msg.innerHTML = `
      <span class="sender">${sender}</span>
      <span>${text}</span>
      <span class="time">${formatTime()}</span>
    `;
    chatMessages.appendChild(msg);
    chatMessages.scrollTop = chatMessages.scrollHeight;
  }
  window.addChatMessage = addMessage;

  function send() {
    const text = chatInput.value.trim();
    if (!text) return;
    addMessage(state.user.fullName, text, true);
    chatInput.value = '';
    if (state.ui.isLive) {
      setTimeout(() => {
        const responses = [
          'Super live !', 'Merci pour les infos', 'Comment on fait pour commander ?',
          'Top !', 'Très intéressant', 'J\'adore ce produit', 'Quel est le prix ?'
        ];
        addMessage('Viewer' + Math.floor(Math.random() * 100),
          responses[Math.floor(Math.random() * responses.length)]);
      }, 1000 + Math.random() * 1500);
    }
  }

  btnSend?.addEventListener('click', send);
  chatInput?.addEventListener('keypress', e => { if (e.key === 'Enter') send(); });
}