(() => {
  if (window.parent !== window && window.name === 'club-content') return;
  const player = document.getElementById('lp-player');
  const template = player?.querySelector('.lp-media');
  if (!template) return;
  const audio = template.content.firstElementChild.cloneNode(true);
  template.replaceWith(audio);
  audio.src = audio.dataset.src;
  const key = 'afterglow:lp:' + audio.src;
  const button = player.querySelector('.lp-toggle');
  const arm = player.querySelector('.lp-arm');
  const disc = player.querySelector('.lp-disc');
  const caption = player.querySelector('.lp-action');
  const notice = player.querySelector('.lp-notice');
  const actions = {
    paused: '재생', loading: '준비 취소', lowering: '재생 취소', playing: '일시 정지',
    waiting: '일시 정지', ended: '다시 재생', error: '재생 다시 시도'
  };
  let generation = 0;
  let pendingPosition = null;
  let leaving = false;

  function active() {
    return ['loading', 'lowering', 'playing', 'waiting'].includes(player.dataset.state);
  }

  function show(state) {
    player.dataset.state = state;
    caption.textContent = actions[state];
    button.title = player.dataset.track + ' · ' + actions[state];
    button.setAttribute('aria-label', button.title);
    button.setAttribute('aria-pressed', String(active()));
    button.disabled = false;
    notice.textContent = state === 'error' ? '음악을 재생하지 못했습니다. 다시 시도할 수 있습니다.' : '';
  }

  function save() {
    if (leaving) return;
    const state = player.dataset.state;
    const mode = state === 'ended' ? 'ended' :
      ['playing', 'waiting'].includes(state) && !audio.paused ? 'playing' : 'paused';
    try {
      sessionStorage.setItem(key, JSON.stringify({
        mode, time: pendingPosition ?? audio.currentTime,
        rotationTime: disc.getAnimations?.()[0]?.currentTime ?? 0
      }));
    } catch { /* The current document still owns the record when storage is unavailable. */ }
  }

  function seek(time) {
    audio.currentTime = Number.isFinite(audio.duration) ? Math.min(time, audio.duration) : time;
  }

  function stop(state = 'paused') {
    ++generation;
    audio.pause();
    audio.muted = false;
    if (pendingPosition !== null && !audio.error) seek(pendingPosition);
    show(state);
    save();
  }

  async function start() {
    const id = ++generation;
    const time = player.dataset.state === 'ended' ? 0 : pendingPosition ?? audio.currentTime;
    pendingPosition = time;
    show('loading');
    if (audio.error) audio.load();
    try {
      // Request playback inside the gesture. The silent warm-up also waits for
      // decodable data, so a slow or failed download cannot land a silent needle.
      audio.muted = true;
      await audio.play();
      if (id !== generation) return;
      audio.pause();
      seek(time);
      audio.muted = false;
      show('lowering');
      // Wait for the actual arm, including reversed travel and reduced motion.
      // Reading the computed style commits this state before querying transitions.
      getComputedStyle(arm).transform;
      await Promise.all((arm.getAnimations?.() || []).map(animation => animation.finished.catch(() => {})));
      if (id !== generation) return;
      show('waiting');
      await audio.play();
      if (id !== generation) return;
      pendingPosition = null;
      if (!audio.paused && !audio.seeking && audio.readyState >= HTMLMediaElement.HAVE_FUTURE_DATA) show('playing');
      save();
    } catch {
      if (id === generation) stop('error');
    }
  }

  function restore() {
    leaving = false;
    let saved;
    try { saved = JSON.parse(sessionStorage.getItem(key)); } catch { /* Start at the configured cue. */ }
    pendingPosition = Number.isFinite(saved?.time) && saved.time >= 0 ? saved.time : Number(player.dataset.start) || 0;
    seek(pendingPosition);
    const rotation = disc.getAnimations?.()[0];
    if (rotation && Number.isFinite(saved?.rotationTime)) rotation.currentTime = saved.rotationTime;
    show(saved?.mode === 'ended' ? 'ended' : audio.error ? 'error' : 'paused');
    if (saved?.mode === 'playing') start();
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
    if (player.dataset.state === 'waiting' && !audio.paused && !audio.muted && !audio.seeking &&
        audio.readyState >= HTMLMediaElement.HAVE_FUTURE_DATA) {
      pendingPosition = null;
      show('playing');
      save();
    }
  }
  audio.addEventListener('playing', playing);
  audio.addEventListener('seeked', playing);
  audio.addEventListener('pause', () => {
    if (!leaving && audio.paused && !audio.ended && ['playing', 'waiting'].includes(player.dataset.state)) stop();
  });
  audio.addEventListener('ended', () => {
    if (!audio.ended || audio.muted || leaving) return;
    pendingPosition = null;
    stop('ended');
  });
  audio.addEventListener('error', () => { if (audio.error && !leaving) stop('error'); });
  button.addEventListener('click', () => { if (active()) stop(); else start(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) save(); });
  window.addEventListener('pagehide', () => {
    save();
    leaving = true;
    stop();
  });
  window.addEventListener('pageshow', event => { if (event.persisted) restore(); });
  restore();
})();
