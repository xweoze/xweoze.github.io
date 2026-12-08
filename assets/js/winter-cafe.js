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
  function showScene(event) {
    if (embedded) {
      parent.clubScene?.open(entry, event.isTrusted);
    } else {
      window.clubScene.open(entry, event.isTrusted);
    }
  }
  entry.addEventListener('click', showScene);

  const foreground = [
    '#sidebar', '#topbar-wrapper', '#tail-wrapper', '#panel-wrapper > div',
    '#mask', '#dock-edge', '#club-scene', '#search-result-wrapper',
    'main:not(:has(.journal-heading))', '.club-welcome', '.journal-heading',
    '.card-wrapper', '.pagination',
    'a', 'button', 'input', 'label', 'select', 'textarea', 'summary',
    '[role="button"]', '[contenteditable="true"]'
  ].join(',');
  document.addEventListener('click', event => {
    if (event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey ||
        event.shiftKey || event.altKey || !getSelection()?.isCollapsed) return;
    if (!(event.target instanceof Element) || event.target.closest(foreground)) return;
    // Don't turn untargeted clicks on the browser's scrollbars into navigation.
    if (event.clientX >= document.documentElement.clientWidth) return;
    showScene(event);
  });
  if (embedded) {
    dialog.remove();
    return;
  }

  const backdrop = document.getElementById('winter-cafe');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  let film;
  let returnTo;

  function resumeFilm() {
    if (film?.paused && !reducedMotion.matches && !document.hidden) {
      film.play().catch(() => { /* The poster covers unavailable autoplay. */ });
    }
  }

  if (backdrop.dataset.film) {
    film = document.createElement('video');
    film.muted = true;
    film.defaultMuted = true;
    film.playsInline = true;
    film.loop = true;
    film.preload = reducedMotion.matches ? 'none' : 'metadata';
    film.addEventListener('playing', () => { film.dataset.ready = ''; });
    film.addEventListener('error', () => { delete film.dataset.ready; });
    film.src = backdrop.dataset.film;
    backdrop.append(film);

    function updatePlayback() {
      if (reducedMotion.matches || document.hidden) film.pause();
      else resumeFilm();
    }

    reducedMotion.addEventListener('change', updatePlayback);
    document.addEventListener('visibilitychange', updatePlayback);
    updatePlayback();
  }
  function open(opener, trustedGesture) {
    if (dialog.open) return;
    returnTo = opener;
    window.clubNavigation?.close();
    if (trustedGesture) resumeFilm();
    dialog.showModal();
  }
  dialog.querySelector('.club-scene-dismiss').addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => {
    if (dialog.open) return;
    if (returnTo?.isConnected) returnTo.focus({ preventScroll: true });
  });
  window.clubScene = { open };
  window.addEventListener('popstate', () => { if (dialog.open) dialog.close(); });
})();
