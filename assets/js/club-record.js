(() => {
  if (window.parent !== window && window.name === 'club-content') {
    parent.clubRecord?.attachRetry(document);
    return;
  }
  const player = document.getElementById('lp-player');
  const template = player?.querySelector('.lp-media');
  if (!template) return;
  const audio = template.content.firstElementChild.cloneNode(true);
  template.replaceWith(audio);
  audio.src = audio.dataset.src;
  const key = 'afterglow:lp:' + audio.src;
  const button = player.querySelector('.lp-toggle');
  const muteButton = player.querySelector('.lp-mute');
  const disc = player.querySelector('.lp-disc');
  const caption = player.querySelector('.lp-action');
  const notice = player.querySelector('.lp-notice');
  const actions = {
    paused: '음악 재생', loading: '준비 취소', playing: '일시 정지',
    waiting: '일시 정지', ended: '다시 재생', error: '재생 다시 시도'
  };
  let generation = 0;
  let pendingPosition = null;
  let leaving = false;
  let attemptingAutoplay = false;
  let offerRetry = false;

  function active() {
    return ['loading', 'playing', 'waiting'].includes(player.dataset.state);
  }

  function renderRetry(control) {
    if (!control) return;
    const owner = control.ownerDocument;
    const hadFocus = owner.activeElement === control;
    const requested = active();
    control.hidden = !offerRetry;
    control.title = requested ? '음악 재생 취소' : '음악 재생';
    control.setAttribute('aria-label', control.title);
    control.firstElementChild.classList.toggle('fa-play', !requested);
    control.firstElementChild.classList.toggle('fa-stop', requested);
    if (hadFocus && !offerRetry) owner.getElementById('sidebar-trigger')?.focus({ preventScroll: true });
  }

  function attachRetry(owner) {
    const search = owner.getElementById('search-trigger');
    if (!search || owner.querySelector('.lp-retry')) return;
    const control = owner.createElement('button');
    control.type = 'button';
    control.className = 'lp-retry';
    control.addEventListener('click', toggle);
    const icon = owner.createElement('i');
    icon.className = 'fa-solid';
    icon.setAttribute('aria-hidden', 'true');
    control.append(icon);
    search.before(control);
    renderRetry(control);
  }

  function show(state) {
    player.dataset.state = state;
    caption.textContent = actions[state];
    button.title = player.dataset.track + ' · ' + actions[state];
    button.setAttribute('aria-label', button.title);
    button.setAttribute('aria-pressed', String(active()));
    button.disabled = false;
    notice.textContent = state === 'error' ? '음악을 재생하지 못했습니다. 다시 시도할 수 있습니다.' : '';
    renderRetry(document.querySelector('.lp-retry'));
    for (const frame of document.querySelectorAll('iframe[name="club-content"]')) {
      renderRetry(frame.contentDocument?.querySelector('.lp-retry'));
    }
  }

  function save() {
    if (leaving) return;
    const state = player.dataset.state;
    let mode = 'paused';
    if (state === 'ended') mode = 'ended';
    else if (active() && !audio.paused) mode = 'playing';
    else if (offerRetry) mode = 'blocked';
    try {
      sessionStorage.setItem(key, JSON.stringify({
        mode, time: pendingPosition ?? audio.currentTime, muted: audio.muted,
        rotationTime: disc.getAnimations?.()[0]?.currentTime ?? 0
      }));
    } catch { /* The current document still owns the record when storage is unavailable. */ }
  }

  function seek(time) {
    audio.currentTime = Number.isFinite(audio.duration) ? Math.min(time, audio.duration) : time;
  }

  function stop(state = 'paused') {
    ++generation;
    attemptingAutoplay = false;
    audio.pause();
    if (pendingPosition !== null && !audio.error) seek(pendingPosition);
    show(state);
    save();
  }

  function fail(error) {
    offerRetry ||= attemptingAutoplay;
    stop(error?.name === 'NotAllowedError' ? 'paused' : 'error');
  }

  async function start(autoplay = false) {
    const id = ++generation;
    attemptingAutoplay = autoplay;
    const time = player.dataset.state === 'ended' ? 0 : pendingPosition ?? audio.currentTime;
    pendingPosition = time;
    show('loading');
    if (audio.error) audio.load();
    try {
      seek(time);
      // Keep the play request in the original click or key event.
      await audio.play();
      if (id === generation) playing();
    } catch (error) {
      if (id === generation) fail(error);
    }
  }

  function toggle(event) {
    if (!event.isTrusted) return;
    if (active()) {
      offerRetry = false;
      stop();
    } else start();
  }

  function showMute() {
    muteButton.setAttribute('aria-pressed', String(audio.muted));
    muteButton.title = audio.muted ? '음악 음소거 해제' : '음악 음소거';
  }

  function restore() {
    leaving = false;
    let saved;
    try { saved = JSON.parse(sessionStorage.getItem(key)); } catch { /* Start at the configured cue. */ }
    if (typeof saved?.muted === 'boolean') audio.muted = saved.muted;
    showMute();
    offerRetry = saved?.mode === 'blocked';
    pendingPosition = Number.isFinite(saved?.time) && saved.time >= 0 ? saved.time : Number(player.dataset.start) || 0;
    seek(pendingPosition);
    const rotation = disc.getAnimations?.()[0];
    if (rotation && Number.isFinite(saved?.rotationTime)) rotation.currentTime = saved.rotationTime;
    show(saved?.mode === 'ended' ? 'ended' : audio.error ? 'error' : 'paused');
    if (!saved || (saved.mode === 'playing' && !audio.muted)) start(true);
  }

  audio.addEventListener('loadedmetadata', () => {
    if (pendingPosition !== null) seek(pendingPosition);
  });
  for (const event of ['waiting', 'seeking']) {
    audio.addEventListener(event, () => {
      if (player.dataset.state === 'playing' && !audio.paused) show('waiting');
    });
  }
  function playing() {
    if (active() && player.dataset.state !== 'playing' && !audio.paused && !audio.seeking &&
        audio.readyState >= HTMLMediaElement.HAVE_FUTURE_DATA) {
      pendingPosition = null;
      attemptingAutoplay = false;
      offerRetry = false;
      show('playing');
      save();
    }
  }
  audio.addEventListener('playing', playing);
  audio.addEventListener('seeked', playing);
  audio.addEventListener('pause', () => {
    if (!leaving && audio.paused && !audio.ended && active()) stop();
  });
  audio.addEventListener('ended', () => {
    if (!audio.ended || leaving) return;
    pendingPosition = null;
    stop('ended');
  });
  audio.addEventListener('error', () => { if (audio.error && !leaving) fail(audio.error); });
  audio.addEventListener('volumechange', () => { showMute(); save(); });
  button.addEventListener('click', toggle);
  muteButton.addEventListener('click', event => {
    if (!event.isTrusted) return;
    audio.muted = !audio.muted;
    showMute();
  });
  muteButton.hidden = false;
  document.addEventListener('visibilitychange', () => { if (document.hidden) save(); });
  window.addEventListener('pagehide', () => {
    save();
    leaving = true;
    stop();
  });
  window.addEventListener('pageshow', event => { if (event.persisted) restore(); });
  window.clubRecord = { attachRetry };
  attachRetry(document);
  restore();
})();
