(() => {
  if (window.name === 'club-content' && window.parent !== window) return;
  const scene = document.getElementById('winter-cafe');
  if (!scene || scene.dataset.scene) return;

  const videoId = 'cb3Tl6XoaUw';
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const snow = document.createElement('div');
  snow.className = 'winter-window';
  scene.append(snow);
  let player;
  let deadline;
  let request;
  let release = 0;

  function showPoster(reason) {
    clearTimeout(deadline);
    scene.dataset.scene = 'poster';
    scene.dataset.reason = reason;
  }

  function stop(reason) {
    release++;
    showPoster(reason);
    const previous = player;
    player = undefined;
    previous?.destroy();
    scene.querySelector('iframe')?.remove();
  }

  function loadApi() {
    if (window.YT?.Player) return Promise.resolve(window.YT);
    if (request) return request;
    request = new Promise((resolve, reject) => {
      const previous = window.onYouTubeIframeAPIReady;
      window.onYouTubeIframeAPIReady = () => {
        resolve(window.YT);
        previous?.();
      };
      const script = document.createElement('script');
      script.src = 'https://www.youtube.com/iframe_api';
      script.onerror = reject;
      document.head.append(script);
    });
    return request;
  }

  async function update() {
    stop(motion.matches ? 'reduced-motion' : 'loading');
    if (motion.matches) return;
    const run = release;
    deadline = setTimeout(() => stop('timeout'), 25000);
    try {
      const api = await loadApi();
      if (run !== release) return;
      const frame = document.createElement('iframe');
      const params = new URLSearchParams({
        autoplay: '1', enablejsapi: '1', origin: location.origin, playsinline: '1',
        controls: '0', disablekb: '1', fs: '0', mute: '1', start: '186'
      });
      frame.title = '눈 내리는 크리스마스 카페';
      frame.tabIndex = -1;
      frame.allow = 'autoplay; encrypted-media';
      frame.referrerPolicy = 'strict-origin-when-cross-origin';
      frame.src = 'https://www.youtube-nocookie.com/embed/' + videoId + '?' + params;
      scene.append(frame);
      player = new api.Player(frame, { events: {
        onReady: ({ target }) => {
          if (run !== release) return;
          // A ready player may spend time in a provider-managed preroll before
          // the café starts. Keep the poster visible until PLAYING arrives.
          clearTimeout(deadline);
          target.mute();
          target.playVideo();
        },
        onStateChange: ({ target, data }) => {
          if (run !== release) return;
          if (data === api.PlayerState.PLAYING && target.isMuted()) {
            clearTimeout(deadline);
            scene.dataset.scene = 'video';
            delete scene.dataset.reason;
          } else if (data === api.PlayerState.ENDED) {
            showPoster('loop');
            target.seekTo(186, true);
            target.playVideo();
          } else if (data !== api.PlayerState.PLAYING) {
            scene.dataset.scene = 'poster';
          }
        },
        onAutoplayBlocked: () => { if (run === release) stop('autoplay-blocked'); },
        onError: ({ data }) => { if (run === release) stop('youtube-' + data); }
      } });
    } catch {
      if (run === release) stop('unavailable');
    }
  }

  motion.addEventListener('change', update);
  update();
})();
