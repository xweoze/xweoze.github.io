---
layout: null
---
(() => {
  const root = document.documentElement;
  const embedded = root.classList.contains('club-content');
  const host = embedded && parent.clubNavigation;
  const trigger = document.getElementById('sidebar-trigger');
  if (!trigger) return;
  trigger.setAttribute('aria-label', '메뉴 열기');
  if (!embedded) trigger.setAttribute('aria-controls', 'sidebar');
  trigger.setAttribute('aria-expanded', 'false');

  // Only take over generated blog pages. Downloads, projects sharing the host,
  // external sites and modified clicks keep their normal browser behavior.
  const routes = new Set([
    {% for item in site.html_pages %}{{ item.url | relative_url | jsonify }},{% endfor %}
    {% for item in site.posts %}{{ item.url | relative_url | jsonify }},{% endfor %}
    {% for item in site.tabs %}{{ item.url | relative_url | jsonify }},{% endfor %}
  ].map(path => decodeURI(path)));
  function blogLink(event) {
    if (event.defaultPrevented || event.button !== 0 || event.altKey || event.ctrlKey ||
        event.metaKey || event.shiftKey) return;
    const link = event.target.closest('a[href]');
    if (!link || link.hasAttribute('download') || link.hasAttribute('data-bs-toggle') ||
        (link.target && !['_top', '_self'].includes(link.target))) return;
    const url = new URL(link.href);
    if (url.origin === location.origin && routes.has(decodeURI(url.pathname))) {
      event.preventDefault();
      (host || window.clubNavigation).visit(url.href);
    } else if (host && /^https?:$/.test(url.protocol)) {
      link.target = '_top';
    }
  }
  document.addEventListener('click', blogLink);

  function onMenuClick(event) {
    if (!trigger.contains(event.target)) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    (host || window.clubNavigation).toggle(true);
  }
  // Chirpy also uses this button on narrow screens. Use a single drawer there.
  document.addEventListener('click', onMenuClick, true);
  if (host) {
    document.getElementById('sidebar')?.remove();
    document.getElementById('winter-cafe')?.remove();
    document.addEventListener('pointerdown', () => host.close(), true);
    host.ready(window);
    return;
  }
  if (embedded) return;

  const sidebar = document.getElementById('sidebar');
  const closeButton = document.getElementById('dock-close');
  const positions = new Map();
  const finePointer = matchMedia('(any-hover: hover) and (any-pointer: fine)');
  let active = null;
  let pending = null;
  let currentURL = location.href;
  let entry = history.state?.clubEntry || crypto.randomUUID();
  history.replaceState({ ...history.state, clubEntry: entry }, '');
  history.scrollRestoration = 'manual';

  function content() { return active?.contentWindow || window; }
  function currentTrigger() { return content().document.getElementById('sidebar-trigger'); }
  function drawer(open, focus = false) {
    const hadFocus = sidebar.contains(document.activeElement);
    document.body.toggleAttribute('data-dock-open', open);
    sidebar.inert = !open;
    currentTrigger()?.setAttribute('aria-expanded', String(open));
    if (open && focus) closeButton.focus({ preventScroll: true });
    if (!open && (focus || hadFocus)) currentTrigger()?.focus({ preventScroll: true });
  }

  function cancelPending() {
    if (!pending) return;
    clearTimeout(pending.timeout);
    pending.frame.remove();
    pending = null;
  }
  function saveScroll() { positions.set(entry, content().scrollY); }

  function commit(url, historyEntry) {
    if (!historyEntry) {
      historyEntry = crypto.randomUUID();
      history.pushState({ clubEntry: historyEntry }, '', url);
    }
    entry = historyEntry;
    currentURL = url;
  }
  function position(url, returning) {
    const view = content();
    if (returning && positions.has(entry)) {
      view.scrollTo({ top: positions.get(entry), behavior: 'instant' });
      return;
    }
    let id;
    try { id = decodeURIComponent(new URL(url).hash.slice(1)); } catch { /* invalid fragment */ }
    const target = id && view.document.getElementById(id);
    if (target) target.scrollIntoView();
    else view.scrollTo({ top: 0, behavior: 'instant' });
  }

  function visit(url, historyEntry = null) {
    cancelPending();
    saveScroll();
    drawer(false);
    const next = new URL(url);
    const previous = new URL(currentURL);
    if (next.pathname === previous.pathname && next.search === previous.search) {
      if (url !== currentURL || historyEntry) {
        commit(url, historyEntry);
        if (active) content().history.replaceState(null, '', url);
      }
      if (url === previous.href && !next.hash) {
        const doc = content().document;
        const input = doc.getElementById('search-input');
        if (input) { input.value = ''; input.dispatchEvent(new Event('input')); }
        doc.getElementById('search-cancel')?.click();
      }
      position(url, !!historyEntry);
      return;
    }
    // Each article gets a fresh document so its original search, TOC, copy,
    // category and theme scripts run exactly once. The record never moves.
    const frame = document.createElement('iframe');
    frame.name = 'club-content';
    frame.title = '블로그 본문';
    frame.className = 'club-loading';
    frame.inert = true;
    frame.src = url;
    const timeout = setTimeout(() => location.assign(url), 20000);
    pending = { frame, url, historyEntry, timeout };
    document.body.append(frame);
  }

  function ready(view) {
    if (!pending || pending.frame.contentWindow !== view) return;
    const { frame, url, historyEntry, timeout } = pending;
    clearTimeout(timeout);
    pending = null;
    saveScroll();
    active?.remove();
    active = frame;
    commit(url, historyEntry);
    document.body.classList.add('club-framed');
    frame.className = '';
    frame.id = 'club-page';
    frame.inert = false;
    const doc = view.document;
    document.title = doc.title;
    const metadata = 'link[rel="canonical"],meta[property^="og:"],meta[name^="twitter:"],meta[name="description"],script[type="application/ld+json"]';
    document.head.querySelectorAll(metadata).forEach(el => el.remove());
    doc.head.querySelectorAll(metadata).forEach(el => document.head.append(el.cloneNode(true)));
    sidebar.querySelectorAll('.nav-item').forEach(item => {
      const selected = item.querySelector('a').pathname === new URL(url).pathname;
      item.classList.toggle('active', selected);
      if (selected) item.querySelector('a').setAttribute('aria-current', 'page');
      else item.querySelector('a').removeAttribute('aria-current');
    });
    const main = doc.querySelector('main');
    main?.setAttribute('tabindex', '-1');
    main?.focus({ preventScroll: true });
    position(url, !!historyEntry);
  }

  window.clubNavigation = {
    visit, ready, close: () => drawer(false), toggle: focus => drawer(!document.body.hasAttribute('data-dock-open'), focus)
  };
  drawer(false);
  root.classList.add('dock-ready');
  document.getElementById('dock-edge').addEventListener('pointerenter', e => {
    if (finePointer.matches && e.pointerType !== 'touch') drawer(true);
  });
  sidebar.addEventListener('pointerleave', e => {
    if (finePointer.matches && e.pointerType !== 'touch') drawer(false);
  });
  closeButton.addEventListener('click', () => drawer(false, true));
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && document.body.hasAttribute('data-dock-open')) drawer(false, true);
  });
  document.addEventListener('pointerdown', e => {
    if (!sidebar.contains(e.target) && !trigger.contains(e.target)) drawer(false);
  }, true);
  sidebar.addEventListener('focusout', e => {
    if (e.relatedTarget && !sidebar.contains(e.relatedTarget)) drawer(false);
  });
  new MutationObserver(() => {
    if (active) {
      const doc = content().document;
      doc.documentElement.dataset.bsTheme = root.dataset.bsTheme;
      doc.documentElement.toggleAttribute('data-theme-persisted', root.hasAttribute('data-theme-persisted'));
    }
  }).observe(root, { attributes: true, attributeFilter: ['data-bs-theme', 'data-theme-persisted'] });
  window.addEventListener('popstate', e => visit(location.href, e.state?.clubEntry || entry));
})();
