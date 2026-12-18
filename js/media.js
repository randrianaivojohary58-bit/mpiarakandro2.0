// ============================================================
// Gestion caméra + micro locale (getUserMedia)
// ============================================================

let localStream = null;

/**
 * Demande l'accès à la caméra + micro et attache le flux à #localVideo.
 * En cas d'erreur (pas de caméra, refus…), affiche un placeholder
 * dans la tuile au lieu de bloquer la page.
 * @returns {Promise<MediaStream|null>}
 */
async function startLocalMedia() {
  const videoEl = document.getElementById('localVideo');
  if (!videoEl) return null;

  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    console.warn('[media] getUserMedia non supporté');
    showVideoPlaceholder('Caméra non supportée');
    return null;
  }

  try {
    localStream = await navigator.mediaDevices.getUserMedia({
      video: { width: { ideal: 1280 }, height: { ideal: 720 } },
      audio: true,
    });

    videoEl.srcObject = localStream;
    videoEl.muted = true;
    videoEl.classList.add('mirror');
    await videoEl.play().catch(() => {});

    console.log('[media] caméra + micro activés');
    toast('✅ Caméra et micro activés');
    return localStream;
  } catch (err) {
    console.warn('[media] getUserMedia:', err.name, err.message);

    const messages = {
      'NotAllowedError':      'Accès refusé',
      'NotFoundError':        'Aucune caméra détectée',
      'NotReadableError':     'Caméra déjà utilisée',
      'OverconstrainedError': 'Contraintes vidéo non satisfaites',
      'SecurityError':        'Contexte non sécurisé',
    };
    const msg = messages[err.name] || 'Caméra indisponible';

    showVideoPlaceholder(msg);
    toast('⚠️ ' + msg);
    return null;
  }
}

/**
 * Remplace la balise <video id="localVideo"> par un <div> placeholder
 * pour afficher un message au lieu de la vidéo.
 * La classe `video-placeholder` est dédiée (pas `video-off`) pour éviter
 * la superposition avec le ::after "Caméra coupée".
 */
function showVideoPlaceholder(text) {
  const videoEl = document.getElementById('localVideo');
  if (!videoEl) return;

  const div = document.createElement('div');
  div.id = 'localVideo';
  div.className = 'video-placeholder';
  div.textContent = text;

  videoEl.replaceWith(div);
}

/**
 * Coupe complètement la caméra + micro (libère les périphériques).
 */
function stopLocalMedia() {
  if (!localStream) return;

  localStream.getTracks().forEach(t => t.stop());
  localStream = null;

  const videoEl = document.getElementById('localVideo');
  if (videoEl && videoEl.tagName === 'VIDEO') {
    videoEl.srcObject = null;
    videoEl.classList.remove('mirror', 'video-off');
  }
  toast('⏹ Caméra et micro coupés');
}

/**
 * Active/désactive uniquement la piste vidéo (sans couper le micro).
 */
function setCameraEnabled(enabled) {
  if (!localStream) return;
  localStream.getVideoTracks().forEach(t => { t.enabled = enabled; });

  const videoEl = document.getElementById('localVideo');
  if (videoEl && videoEl.tagName === 'VIDEO') {
    videoEl.classList.toggle('video-off', !enabled);
  }
}

/**
 * Active/désactive uniquement la piste audio.
 */
function setMicEnabled(enabled) {
  if (!localStream) return;
  localStream.getAudioTracks().forEach(t => { t.enabled = enabled; });
}

/**
 * Retourne l'état courant.
 */
function getMediaState() {
  return {
    hasStream: !!localStream,
    camera_on: localStream ? localStream.getVideoTracks().some(t => t.enabled) : false,
    mic_on:    localStream ? localStream.getAudioTracks().some(t => t.enabled) : false,
  };
}