// 発表資料のスライド表示。JS がなくても横スクロールで見られる
document.querySelectorAll('[data-deck]').forEach(deck => {
  const $ = q => deck.querySelector(q);
  const stage = $('.deck__stage'), track = $('.deck__track'), slides = [...track.children], thumbs = [...deck.querySelectorAll('[data-deck-to]')], list = $('.deck__thumbs');
  const prev = $('[data-deck-prev]'), next = $('[data-deck-next]'), full = $('[data-deck-full]');
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  let now = -1;
  const mark = i => {
    if (i === now) return;
    now = i;
    prev.disabled = i === 0; next.disabled = i === slides.length - 1;
    $('[data-deck-num]').textContent = i + 1;
    $('[data-deck-title]').textContent = slides[i].firstElementChild.alt.replace(/^\d+枚目：/, '');
    thumbs.forEach((t, k) => (k === i ? t.setAttribute('aria-current', 'true') : t.removeAttribute('aria-current')));
    const t = thumbs[i];
    list.scrollTo({ left: t.offsetLeft - (list.clientWidth - t.offsetWidth) / 2, behavior: calm.matches ? 'auto' : 'smooth' });
    [i - 1, i + 1].forEach(k => { if (slides[k]) slides[k].firstElementChild.loading = 'eager'; });
  };
  const at = () => Math.round(track.scrollLeft / (track.clientWidth || 1));
  const go = (i, jump) => {
    i = Math.max(0, Math.min(slides.length - 1, i));
    slides[i].firstElementChild.loading = 'eager';
    // 離れたスライドへは途中を飛ばして移る
    track.scrollTo({ left: i * track.clientWidth, behavior: jump || calm.matches || Math.abs(i - now) > 1 ? 'instant' : 'smooth' });
    mark(i);
  };
  let timer;
  track.addEventListener('scroll', () => { clearTimeout(timer); timer = setTimeout(() => mark(at()), 90); }, { passive: true });
  prev.addEventListener('click', () => go(now - 1));
  next.addEventListener('click', () => go(now + 1));
  thumbs.forEach((t, i) => t.addEventListener('click', () => go(i)));
  const KEYS = { ArrowLeft: () => now - 1, ArrowRight: () => now + 1, PageUp: () => now - 1, PageDown: () => now + 1, Home: () => 0, End: () => slides.length - 1 };
  stage.addEventListener('keydown', e => { if (KEYS[e.key] && !e.metaKey && !e.ctrlKey && !e.altKey) { e.preventDefault(); go(KEYS[e.key]()); } });
  let width = track.clientWidth;
  new ResizeObserver(() => { if (track.clientWidth && track.clientWidth !== width) { width = track.clientWidth; go(now, true); } }).observe(track);
  if (stage.requestFullscreen) {
    full.hidden = false;
    full.addEventListener('click', () => stage.requestFullscreen().then(() => track.focus({ preventScroll: true })).catch(() => {}));
  }
  prev.hidden = next.hidden = false;
  mark(0);
});
