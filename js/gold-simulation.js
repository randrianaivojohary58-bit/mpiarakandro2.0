// ============================================================
// Simulation d'appel vidéo — flux distant factice
// ============================================================

let remoteSimTimer = null;

/**
 * Affiche un flux vidéo simulé dans #remoteVideo (canvas animé).
 * @param {string} prospectName
 */
function startRemoteSimulation(prospectName) {
  const existing = document.getElementById('remoteVideo');
  if (!existing) return;

  // Crée un canvas si ce n'est pas déjà un
  let cv = existing.tagName === 'CANVAS' ? existing : null;
  if (!cv) {
    cv = document.createElement('canvas');
    cv.id = 'remoteVideo';
    cv.width = 640;
    cv.height = 360;
    existing.replaceWith(cv);
  }

  const ctx = cv.getContext('2d');
  const name = prospectName || 'Prospect';
  const initials = name.split(/\s+/).filter(Boolean).map(p => p[0]).slice(0, 2).join('').toUpperCase() || 'PR';

  let frame = 0;

  const draw = () => {
    const w = cv.width, h = cv.height;

    // Fond
    ctx.fillStyle = '#1a1a1a';
    ctx.fillRect(0, 0, w, h);

    // Cercle "avatar" pulsant
    const cx = w / 2;
    const cy = h / 2 - 20;
    const r  = 70;
    const pulse = 1 + Math.sin(frame / 10) * 0.05;

    ctx.beginPath();
    ctx.arc(cx, cy, r * pulse, 0, Math.PI * 2);
    ctx.fillStyle = '#3b3b3b';
    ctx.fill();

    // Initiales
    ctx.font = 'bold 48px Sora, sans-serif';
    ctx.fillStyle = '#fff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(initials, cx, cy);

    // Nom
    ctx.font = '16px Sora, sans-serif';
    ctx.fillStyle = '#ccc';
    ctx.fillText(name, cx, cy + r + 30);

    // Indicateur "en train de parler"
    const speak = Math.sin(frame / 15) > 0.3;
    if (speak) {
      ctx.fillStyle = '#4ade80';
      ctx.font = 'bold 14px Sora, sans-serif';
      ctx.fillText('● en train de parler', cx, cy + r + 60);
    }

    // Badge "SIMULATION"
    ctx.fillStyle = 'rgba(255, 149, 0, 0.9)';
    ctx.fillRect(10, 10, 120, 26);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 12px Sora, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('SIMULATION', 20, 24);

    frame++;
  };

  if (remoteSimTimer) clearInterval(remoteSimTimer);
  remoteSimTimer = setInterval(draw, 50);
  draw();
}

/**
 * Arrête la simulation et remet une balise <video> vide.
 */
function stopRemoteSimulation() {
  if (remoteSimTimer) {
    clearInterval(remoteSimTimer);
    remoteSimTimer = null;
  }

  const cv = document.getElementById('remoteVideo');
  if (cv && cv.tagName === 'CANVAS') {
    const video = document.createElement('video');
    video.id = 'remoteVideo';
    video.autoplay = true;
    video.playsInline = true;
    cv.replaceWith(video);
  }
}