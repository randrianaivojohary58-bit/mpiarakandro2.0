import { notify } from './notifications.js';

let timerInterval = null;
let viewerInterval = null;

export function initLive(state) {
  const btnGoLive = document.getElementById('btnGoLive');
  const btnEndLive = document.getElementById('btnEndLive');
  const btnMic = document.getElementById('btnMic');
  const btnCam = document.getElementById('btnCam');
  const btnScreen = document.getElementById('btnScreen');

  btnGoLive?.addEventListener('click', () => {
    if (state.ui.isLive) {
      notify('⚠️', 'Un live est déjà en cours');
      return;
    }
    startLive(state);
  });

  btnEndLive?.addEventListener('click', () => endLive(state));

  btnMic?.addEventListener('click', () => {
    btnMic.classList.toggle('mic-off');
    notify('🎤', btnMic.classList.contains('mic-off') ? 'Micro coupé' : 'Micro activé');
  });

  btnCam?.addEventListener('click', () => {
    btnCam.classList.toggle('cam-off');
    notify('📷', btnCam.classList.contains('cam-off') ? 'Caméra coupée' : 'Caméra activée');
  });

  btnScreen?.addEventListener('click', () => {
    btnScreen.classList.toggle('active');
    notify('🖥️', btnScreen.classList.contains('active') ? 'Partage écran activé' : 'Partage écran désactivé');
  });
}

function startLive(state) {
  state.ui.isLive = true;
  state.ui.liveSeconds = 0;
  state.ui.viewers = 0;

  document.getElementById('livePlaceholder').style.display = 'none';
  document.getElementById('liveIndicator').style.display = 'flex';
  document.getElementById('viewerCount').style.display = 'flex';
  document.getElementById('liveControls').style.display = 'flex';
  document.getElementById('liveBadge').style.display = 'inline-block';
  document.getElementById('btnGoLive').textContent = '🔴 Live en cours';
  document.getElementById('btnGoLive').disabled = true;

  timerInterval = setInterval(() => {
    state.ui.liveSeconds++;
    const m = String(Math.floor(state.ui.liveSeconds / 60)).padStart(2, '0');
    const s = String(state.ui.liveSeconds % 60).padStart(2, '0');
    document.getElementById('liveTimer').textContent = `${m}:${s}`;
  }, 1000);

  viewerInterval = setInterval(() => {
    state.ui.viewers += Math.floor(Math.random() * 5) + 1;
    document.getElementById('viewers').textContent = state.ui.viewers;
  }, 2000);

  notify('🔴', 'Live démarré ! Les viewers arrivent...');
  window.addChatMessage?.('Système', 'Le live a commencé !');
}

function endLive(state) {
  if (!state.ui.isLive) return;
  state.ui.isLive = false;
  clearInterval(timerInterval);
  clearInterval(viewerInterval);

  document.getElementById('livePlaceholder').style.display = 'block';
  document.getElementById('liveIndicator').style.display = 'none';
  document.getElementById('viewerCount').style.display = 'none';
  document.getElementById('liveControls').style.display = 'none';
  document.getElementById('liveBadge').style.display = 'none';
  document.getElementById('btnGoLive').textContent = '🔴 Lancer Live';
  document.getElementById('btnGoLive').disabled = false;
  document.getElementById('liveTimer').textContent = '00:00';

  notify('📴', 'Live terminé');
  window.addChatMessage?.('Système', 'Le live est terminé.');
}