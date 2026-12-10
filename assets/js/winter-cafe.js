(() => {
  const embedded = document.documentElement.classList.contains('club-content');
  const dialog = document.getElementById('club-scene');
  if (!dialog) return;

  const backdrop = document.getElementById('winter-cafe');
  const sceneHost = () => (embedded ? parent : window).clubScene;
  const hasFilm = Boolean(backdrop?.dataset.film);

  // Keep the current article mounted while the scenery fills the viewport.
  function showScene(event) {
    sceneHost()?.open(event.isTrusted);
  }

  const foreground = [
    '#sidebar', '#topbar-wrapper', '#tail-wrapper', '#panel-wrapper > div',
    '#mask', '#dock-edge', '#club-scene',
    'main:not(:has(.journal-heading))', '.club-welcome', '.journal-heading',
    '.card-wrapper', '.pagination',
    'a', 'button', 'input', 'label', 'select', 'textarea', 'summary',
    '[role="button"]', '[contenteditable="true"]'
  ].join(',');
  document.addEventListener('click', event => {
    if (!(event.target instanceof Element)) return;
    if (event.isTrusted && !event.target.closest('.club-scene-actions, .club-fullscreen-entry, #club-scene, #lp-player')) {
      sceneHost()?.resumeFromGesture();
    }
    if (event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey ||
        event.shiftKey || event.altKey || !getSelection()?.isCollapsed) return;
    if (event.target.closest(foreground)) return;
    // Don't turn untargeted clicks on the browser's scrollbars into navigation.
    if (event.clientX >= document.documentElement.clientWidth) return;
    showScene(event);
  });
  if (embedded) {
    dialog.remove();
    return;
  }

  const entry = document.querySelector('.club-scene-entry');
  entry.hidden = false;
  entry.addEventListener('click', showScene);
  const motionButton = document.querySelector('.club-film-motion');
  const motionText = motionButton?.querySelector('span');
  if (motionButton) {
    motionButton.hidden = false;
    motionButton.addEventListener('click', event => toggleMotion(event.isTrusted));
  }

  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const motionKey = 'xweoze-jazz-background-motion';
  let choice = savedChoice();
  let film;
  let pageHidden = false;
  let playRequest;
  let playProblem;
  let recoveryTimer;
  let recoveryUsed = false;
  let playingSince;

  function savedChoice(fallback = 'auto') {
    try {
      const saved = localStorage.getItem(motionKey);
      if (saved === 'on' || saved === 'off') return saved;
    } catch { return fallback; }
    return 'auto';
  }

  function wantsMotion() {
    return choice === 'on' || (choice === 'auto' && !reducedMotion.matches);
  }

  function showsMotion() {
    return wantsMotion() && !playProblem && !film?.error;
  }

  function updateMotionDisplay() {
    const playing = showsMotion();
    backdrop.dataset.motion = playing ? 'on' : 'off';
    if (motionText) motionText.textContent = playing ? '눈 끄기' : '눈 켜기';
  }

  function mayPlay() {
    return wantsMotion() && !pageHidden && !document.hidden;
  }

  function cancelRecovery() {
    clearTimeout(recoveryTimer);
    recoveryTimer = undefined;
  }

  function stopFilm() {
    cancelRecovery();
    playRequest = undefined;
    if (!film.paused) film.pause();
  }

  function recoverFilm() {
    if (!mayPlay() || !film.paused || playRequest || recoveryTimer ||
        playProblem === 'policy' || film.error) return;
    // An immediate play/pause cycle gets one retry. Sustained playback renews it.
    if (recoveryUsed && (playingSince === undefined || performance.now() - playingSince < 1500)) {
      playProblem = 'interrupted';
      updateMotionDisplay();
      return;
    }
    playingSince = undefined;
    recoveryTimer = setTimeout(() => {
      recoveryTimer = undefined;
      recoveryUsed = true;
      resumeFilm();
    }, 350);
  }

  function resumeFilm(trustedGesture = false) {
    if (!mayPlay() || !film.paused || playRequest ||
        (playProblem === 'policy' && !trustedGesture)) return;
    cancelRecovery();
    const request = film.play();
    playRequest = request;
    request.then(() => {
      if (playRequest !== request) return;
      playRequest = undefined;
      recoverFilm();
    }, error => {
      if (playRequest !== request) return;
      playRequest = undefined;
      playProblem = error.name === 'NotAllowedError' ? 'policy' : 'interrupted';
      updateMotionDisplay();
      recoverFilm();
    });
  }

  function resumeFromGesture() {
    if (playProblem === 'policy') resumeFilm(true);
  }

  function updatePlayback(trustedGesture = false) {
    if (mayPlay()) {
      recoveryUsed = false;
      resumeFilm(trustedGesture);
    } else {
      stopFilm();
    }
    updateMotionDisplay();
  }

  function chooseMotion(value) {
    choice = value;
    try { localStorage.setItem(motionKey, choice); } catch { /* Keep the in-memory choice. */ }
    if (value === 'on' && film.error) {
      playRequest = undefined;
      film.load();
    }
    updatePlayback(true);
  }

  function toggleMotion(trustedGesture) {
    if (trustedGesture) chooseMotion(showsMotion() ? 'off' : 'on');
  }

  if (hasFilm) {
    film = document.createElement('video');
    film.muted = true;
    film.defaultMuted = true;
    film.playsInline = true;
    film.loop = true;
    film.preload = wantsMotion() ? 'metadata' : 'none';
    film.addEventListener('playing', () => {
      if (!mayPlay()) {
        stopFilm();
        return;
      }
      playProblem = undefined;
      playingSince = performance.now();
      film.dataset.ready = '';
      updateMotionDisplay();
    });
    film.addEventListener('pause', recoverFilm);
    film.addEventListener('error', () => {
      cancelRecovery();
      delete film.dataset.ready;
      updateMotionDisplay();
    });
    film.src = backdrop.dataset.film;
    backdrop.append(film);

    reducedMotion.addEventListener('change', () => updatePlayback());
    document.addEventListener('visibilitychange', () => updatePlayback());
    window.addEventListener('pagehide', () => {
      pageHidden = true;
      stopFilm();
    });
    window.addEventListener('pageshow', event => {
      pageHidden = false;
      if (event.persisted) choice = savedChoice(choice);
      updatePlayback();
    });
    window.addEventListener('storage', event => {
      if (event.key !== motionKey && event.key !== null) return;
      choice = savedChoice(choice);
      updatePlayback();
    });
    updatePlayback();
  }
  function open(trustedGesture) {
    if (dialog.open) return;
    window.clubNavigation?.close();
    if (trustedGesture) resumeFromGesture();
    dialog.showModal();
  }
  dialog.querySelector('.club-scene-dismiss').addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => {
    if (dialog.open) return;
    window.clubNavigation?.focusMenu();
  });
  window.clubScene = { open, resumeFromGesture };
  window.addEventListener('popstate', () => { if (dialog.open) dialog.close(); });
})();
