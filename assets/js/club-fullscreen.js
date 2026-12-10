(() => {
  const toggle = document.querySelector('#topbar .club-fullscreen-icon');
  if (!toggle) return;

  const embedded = document.documentElement.classList.contains('club-content');
  const owner = embedded ? parent.document : document;
  const root = owner.documentElement;
  if (navigator.maxTouchPoints || !owner.fullscreenEnabled || typeof root.requestFullscreen !== 'function') return;

  const desktop = matchMedia('(min-width: 768px) and (hover: hover) and (pointer: fine)');
  const glyph = toggle.firstElementChild;
  const status = document.querySelector('.club-fullscreen-status');
  let wasFullscreen = owner.fullscreenElement === root;
  let pending = false;
  let failed = false;

  function render() {
    const full = owner.fullscreenElement === root;
    if (!desktop.matches && document.activeElement === toggle) {
      document.getElementById('sidebar-trigger')?.focus({ preventScroll: true });
    }
    toggle.hidden = !desktop.matches;
    const label = full ? '전체화면 종료' : failed ? '전체화면 다시 시도' : '전체화면';
    toggle.setAttribute('aria-label', label);
    toggle.title = label;
    glyph.className = full ? 'fas fa-compress' : 'fas fa-expand';
  }

  async function changeFullscreen(event) {
    if (!event.isTrusted || event.pointerType === 'touch' || !desktop.matches || pending) return;
    pending = true;
    failed = false;
    status.textContent = '';
    try {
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
    render();
  }

  window.addEventListener('pagehide', () => {
    owner.removeEventListener('fullscreenchange', fullscreenChanged);
  });
  window.addEventListener('pageshow', observe);
  desktop.addEventListener('change', render);
  toggle.addEventListener('click', changeFullscreen);
  observe();
})();
