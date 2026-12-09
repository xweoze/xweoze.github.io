(() => {
  const search = document.getElementById('search-trigger');
  if (!search) return;

  const embedded = document.documentElement.classList.contains('club-content');
  const owner = embedded ? parent.document : document;
  const root = owner.documentElement;
  if (navigator.maxTouchPoints || !owner.fullscreenEnabled || typeof root.requestFullscreen !== 'function') return;

  const desktop = matchMedia('(min-width: 768px) and (hover: hover) and (pointer: fine)');
  const wide = matchMedia('(min-width: 1100px)');
  const toggle = document.createElement('button');
  toggle.type = 'button';
  toggle.className = 'club-fullscreen-entry club-fullscreen-icon';
  const glyph = document.createElement('i');
  glyph.setAttribute('aria-hidden', 'true');
  toggle.append(glyph);
  const withSnow = document.createElement('button');
  withSnow.type = 'button';
  withSnow.className = 'club-fullscreen-entry club-fullscreen-snow';
  withSnow.textContent = '전체화면 + 눈 켜기';
  const status = document.createElement('span');
  status.className = 'visually-hidden';
  status.setAttribute('role', 'status');
  search.before(toggle, withSnow, status);

  let wasFullscreen = owner.fullscreenElement === root;
  let pending = false;
  let failed = false;

  function render() {
    const full = owner.fullscreenElement === root;
    toggle.hidden = !desktop.matches;
    const label = full ? '전체화면 종료' : failed ? '전체화면 다시 시도' : '전체화면';
    toggle.setAttribute('aria-label', label);
    toggle.title = label;
    glyph.className = full ? 'fas fa-compress' : 'fas fa-expand';
    withSnow.hidden = !desktop.matches || !wide.matches || full || !owner.defaultView.clubScene?.canEnableSnow;
  }

  async function changeFullscreen(event, enableSnow) {
    if (!event.isTrusted || event.pointerType === 'touch' || !desktop.matches || pending) return;
    pending = true;
    failed = false;
    status.textContent = '';
    try {
      // Request media playback before fullscreen consumes the same user activation.
      if (enableSnow) owner.defaultView.clubScene?.enableSnow(event);
      if (owner.fullscreenElement === root) await owner.exitFullscreen();
      else await root.requestFullscreen();
    } catch {
      failed = true;
      status.textContent = '브라우저에서 전체화면 전환을 허용하지 않았습니다.';
    } finally {
      pending = false;
      render();
    }
  }

  function fullscreenChanged() {
    const full = owner.fullscreenElement === root;
    if (!embedded && wasFullscreen && !full) owner.querySelector('#club-scene[open]')?.close();
    wasFullscreen = full;
    failed = false;
    render();
  }

  function observe() {
    owner.addEventListener('fullscreenchange', fullscreenChanged);
    owner.addEventListener('club-film-state', render);
    render();
  }

  window.addEventListener('pagehide', () => {
    owner.removeEventListener('fullscreenchange', fullscreenChanged);
    owner.removeEventListener('club-film-state', render);
  });
  window.addEventListener('pageshow', observe);
  desktop.addEventListener('change', render);
  wide.addEventListener('change', render);
  toggle.addEventListener('click', event => changeFullscreen(event, false));
  withSnow.addEventListener('click', event => changeFullscreen(event, true));
  observe();
})();
