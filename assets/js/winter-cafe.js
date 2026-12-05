(() => {
  const embedded = document.documentElement.classList.contains('club-content');
  const dialog = document.getElementById('club-scene');
  if (!dialog) return;

  const entry = document.createElement('button');
  entry.type = 'button';
  entry.className = 'club-scene-entry';
  entry.textContent = '배경 보기';
  entry.setAttribute('aria-haspopup', 'dialog');
  document.getElementById('search-trigger')?.before(entry);

  // Article navigation keeps the actual article in its own same-origin frame.
  // Keep it mounted, along with any scroll position or unfinished search.
  function showScene() {
    if (embedded) {
      parent.clubScene?.open(entry);
    } else {
      window.clubScene.open(entry);
    }
  }
  entry.addEventListener('click', showScene);

  const foreground = [
    '#sidebar', '#topbar-wrapper', '#tail-wrapper', '#panel-wrapper > div',
    '#mask', '#dock-edge', '#club-scene', '#search-result-wrapper',
    'main:not(:has(.journal-heading))', '.club-welcome', '.journal-heading',
    '.drink-title', '.card-wrapper', '.home-board', '.pagination',
    'a', 'button', 'input', 'label', 'select', 'textarea', 'summary',
    '[role="button"]', '[contenteditable="true"]'
  ].join(',');
  document.addEventListener('click', event => {
    if (event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey ||
        event.shiftKey || event.altKey || !getSelection()?.isCollapsed) return;
    if (!(event.target instanceof Element) || event.target.closest(foreground)) return;
    // Don't turn untargeted clicks on the browser's scrollbars into navigation.
    if (event.clientX >= document.documentElement.clientWidth) return;
    showScene();
  });
  if (embedded) {
    dialog.remove();
    return;
  }

  const backdrop = document.getElementById('winter-cafe');
  const motionButton = dialog.querySelector('.club-film-motion');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  let film;
  let paused = reducedMotion.matches;
  let returnTo;

  function updatePlayback() {
    if (!film) return;
    if (paused || document.hidden) film.pause();
    else film.play().catch(() => showPlaybackState());
    showPlaybackState();
  }
  function showPlaybackState() {
    const stopped = film.paused;
    motionButton.textContent = stopped ? '영상 재생' : '영상 일시정지';
    motionButton.setAttribute('aria-pressed', String(!stopped));
  }
  if (backdrop.dataset.film && motionButton) {
    film = document.createElement('video');
    film.muted = true;
    film.defaultMuted = true;
    film.playsInline = true;
    film.loop = true;
    film.preload = paused ? 'none' : 'metadata';
    film.addEventListener('playing', () => {
      film.dataset.ready = '';
      showPlaybackState();
    });
    film.addEventListener('pause', showPlaybackState);
    film.addEventListener('error', () => {
      delete film.dataset.ready;
      motionButton.hidden = true;
    });
    film.src = backdrop.dataset.film;
    backdrop.append(film);
    motionButton.addEventListener('click', () => {
      paused = !film.paused;
      updatePlayback();
    });
    reducedMotion.addEventListener('change', () => {
      paused = reducedMotion.matches;
      updatePlayback();
    });
    document.addEventListener('visibilitychange', updatePlayback);
    updatePlayback();
  }
  function open(opener) {
    if (dialog.open) return;
    returnTo = opener;
    window.clubNavigation?.close();
    dialog.showModal();
    updatePlayback();
  }
  dialog.addEventListener('click', event => {
    if (event.target.closest('.club-scene-back') ||
        !event.target.closest('a,button,iframe,video,[role="button"]')) dialog.close();
  });
  dialog.addEventListener('close', () => {
    if (dialog.open) return;
    if (returnTo?.isConnected) returnTo.focus({ preventScroll: true });
  });
  window.clubScene = { open };
  window.addEventListener('popstate', () => { if (dialog.open) dialog.close(); });
})();
