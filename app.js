// Minimal presenter: scale-to-fit stage, fragments, keys, click, swipe, hash links, notes, preloading.
(() => {
  const deck = document.getElementById('deck');
  const slides = [...deck.querySelectorAll(':scope > section')];
  const bar = document.querySelector('#bar i'), count = document.getElementById('count');
  const notes = document.getElementById('notes'), help = document.getElementById('help');
  let i = 0;

  slides.forEach((s, n) => s.querySelectorAll('.pg').forEach(p => { p.textContent = n + 1; }));
  const fit = () => { const s = Math.min(innerWidth / 1920, innerHeight / 1080); deck.style.transform = `scale(${s})`; };
  addEventListener('resize', fit); fit();

  // fragments in Slides order: numbered ones first (lowest first), then file order; one number is one click
  const idx = f => (f.dataset.fragmentIndex === undefined ? Infinity : +f.dataset.fragmentIndex);
  const frags = n => [...slides[n].querySelectorAll('.fragment')].map((f, k) => [f, k]).sort((a, b) => idx(a[0]) - idx(b[0]) || a[1] - b[1]).map(a => a[0]);
  const step = (list, f) => (idx(f) === Infinity ? [f] : list.filter(x => idx(x) === idx(f)));
  const preload = n => { for (const k of [n + 1, n + 2]) slides[k]?.querySelectorAll('img').forEach(im => { if (!im.complete) im.loading = 'eager'; }); };

  function show(n, revealAll = false) {
    n = Math.max(0, Math.min(slides.length - 1, n));
    slides[i].classList.remove('on');
    i = n;
    frags(i).forEach(f => f.classList.toggle('visible', revealAll));
    slides[i].classList.add('on');
    slides[i].querySelectorAll('img').forEach(im => { im.loading = 'eager'; });
    bar.style.width = `${((i + 1) / slides.length) * 100}%`;
    count.textContent = `${i + 1} / ${slides.length}`;
    history.replaceState(null, '', `#${i + 1}`);
    renderNotes(); preload(i); wake();
  }
  function next() {
    const list = frags(i), f = list.find(x => !x.classList.contains('visible'));
    if (!f) return show(i + 1);
    const g = step(list, f).filter(x => !x.classList.contains('visible'));
    g.forEach(x => x.classList.add('visible'));
    if (g.some(x => x.closest('.timer'))) tone(660, 0.12, 0.1);
  }
  function prev() {
    const list = frags(i), v = list.filter(x => x.classList.contains('visible'));
    if (!v.length) return show(i - 1, true);
    step(list, v.at(-1)).forEach(x => x.classList.remove('visible'));
  }
  // T: run the timer on this slide again from the top
  function restartTimer() {
    const t = slides[i].querySelectorAll('.timer .fragment');
    t.forEach(x => x.classList.remove('visible')); void slides[i].offsetWidth; t.forEach(x => x.classList.add('visible'));
  }

  // quiz timer sound: CSS drives the countdown, its animation events drive the ticks and the buzzer
  let ac = null, muted = false;
  function tone(hz, secs, vol = 0.08, type = 'square') {
    if (muted) return;
    ac ??= new AudioContext();
    const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime;
    o.type = type; o.frequency.value = hz;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + secs);
    o.connect(g).connect(ac.destination); o.start(t); o.stop(t + secs);
  }
  const onSlide = e => e.target.closest('section.on');
  deck.addEventListener('animationstart', e => {
    if (!onSlide(e)) return;
    if (e.animationName === 'tick' && e.target.matches('.hot')) tone(880, 0.07);
    if (e.animationName === 'timeup') { tone(220, 0.7, 0.12, 'sawtooth'); tone(165, 0.7, 0.12, 'sawtooth'); }
  });
  function renderNotes() {
    if (notes.hidden) return;
    const a = slides[i].querySelector('aside');
    notes.innerHTML = `<b>Notes · ${i + 1}</b>`; notes.append(a ? a.textContent : '—');
  }

  addEventListener('keydown', e => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const k = e.key;
    if (['ArrowRight', 'ArrowDown', ' ', 'PageDown', 'Enter'].includes(k)) { e.preventDefault(); next(); }
    else if (['ArrowLeft', 'ArrowUp', 'PageUp', 'Backspace'].includes(k)) { e.preventDefault(); prev(); }
    else if (k === 'Home') show(0);
    else if (k === 'End') show(slides.length - 1, true);
    else if (k === 'f' || k === 'F') document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.();
    else if (k === 'n' || k === 'N') { notes.hidden = !notes.hidden; renderNotes(); }
    else if (k === '?' || k === 'h') help.hidden = !help.hidden;
    else if (k === 't' || k === 'T') restartTimer();
    else if (k === 'm' || k === 'M') muted = !muted;
    else if (k === 'Escape') { notes.hidden = true; help.hidden = true; }
  });

  // click / tap: left third goes back, the rest goes forward
  addEventListener('click', e => { if (e.target.closest('a,#notes,#help')) return; e.clientX < innerWidth / 3 ? prev() : next(); });
  let x0 = null, y0 = null;
  addEventListener('touchstart', e => { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; }, { passive: true });
  addEventListener('touchend', e => {
    if (x0 === null) return;
    const dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0; x0 = null;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) { e.preventDefault(); dx < 0 ? next() : prev(); }
  });

  // counter and cursor show on activity, then hide
  let t;
  function wake() { document.body.classList.add('awake'); document.body.classList.remove('idle'); clearTimeout(t); t = setTimeout(() => document.body.classList.replace('awake', 'idle'), 2200); }
  addEventListener('mousemove', wake);
  addEventListener('hashchange', () => { const n = parseInt(location.hash.slice(1), 10); if (n && n - 1 !== i) show(n - 1); });

  const start = parseInt(location.hash.slice(1), 10);
  slides[0].classList.add('on');
  show(start ? start - 1 : 0);
  if (!start) { help.hidden = false; setTimeout(() => { help.hidden = true; }, 4000); }
})();
