(function () {
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const sections = Array.from(document.querySelectorAll('.snap-section'));
  const progressFill = document.getElementById('progressFill');
  const progressTrack = document.querySelector('.progress-track');
  const sectionIndexEl = document.getElementById('sectionIndex');
  const sectionTotalEl = document.getElementById('sectionTotal');

  sectionTotalEl.textContent = String(sections.length).padStart(2, '0');

  // Progress bar calculation
  function updateProgress() {
    const doc = document.documentElement;
    const maxScroll = Math.max(1, doc.scrollHeight - window.innerHeight);
    const pct = Math.min(100, Math.max(0, (window.scrollY / maxScroll) * 100));
    progressFill.style.width = pct.toFixed(1) + '%';
    progressTrack.setAttribute('aria-valuenow', String(Math.round(pct)));
  }

  window.addEventListener('scroll', updateProgress, { passive: true });
  window.addEventListener('resize', updateProgress, { passive: true });
  updateProgress();

  // Animated stat counters on opening screen
  const statEls = Array.from(document.querySelectorAll('.stat-value[data-count]'));
  let statsAnimated = false;

  function animateCounters() {
    if (statsAnimated) return;
    statsAnimated = true;

    statEls.forEach((el) => {
      const target = Number(el.dataset.count || 0);
      if (reducedMotion || !Number.isFinite(target)) {
        el.textContent = target.toLocaleString('en-US');
        return;
      }
      const duration = 900;
      const start = performance.now();
      function step(now) {
        const t = Math.min(1, (now - start) / duration);
        const eased = 1 - Math.pow(1 - t, 3);
        const val = Math.round(target * eased);
        el.textContent = val.toLocaleString('en-US');
        if (t < 1) {
          requestAnimationFrame(step);
        } else {
          el.textContent = target.toLocaleString('en-US');
        }
      }
      requestAnimationFrame(step);
    });
  }

  window.__yirCounters = animateCounters; // the boot sequence starts the counters when the cards appear

  // Section entrance + active section indicator
  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting && entry.intersectionRatio >= 0.45) {
          entry.target.classList.add('is-visible');
          const idx = sections.indexOf(entry.target) + 1;
          sectionIndexEl.textContent = String(idx).padStart(2, '0');
          if (idx === 1 && !document.documentElement.classList.contains('boot')) animateCounters();
        }
      });
    },
    { threshold: [0.45, 0.7] }
  );

  sections.forEach((sec) => observer.observe(sec));
  animateCounters();

  // 3D Flip card interaction (tap/click + Enter/Space + aria-pressed + inert links)
  const flipCards = Array.from(document.querySelectorAll('.flip-card'));

  function setCardFlipped(card, flipped) {
    card.classList.toggle('is-flipped', flipped);
    card.setAttribute('aria-pressed', flipped ? 'true' : 'false');

    const front = card.querySelector('.card-front');
    const back = card.querySelector('.card-back');
    if (front && back) {
      front.setAttribute('aria-hidden', flipped ? 'true' : 'false');
      back.setAttribute('aria-hidden', flipped ? 'false' : 'true');
      front.querySelectorAll('a, button').forEach((node) => {
        node.tabIndex = flipped ? -1 : 0;
      });
      back.querySelectorAll('a, button').forEach((node) => {
        node.tabIndex = flipped ? 0 : -1;
      });
    }
  }

  flipCards.forEach((card) => {
    setCardFlipped(card, false);

    // Prevent link clicks inside front card from flipping the card
    card.querySelectorAll('a').forEach((link) => {
      link.addEventListener('click', (e) => e.stopPropagation());
      link.addEventListener('keydown', (e) => e.stopPropagation());
    });

    card.addEventListener('click', (e) => {
      // Taps on the demo preview control the demo, they don't flip the card
      if (e.target.closest && e.target.closest('.card-front .media-frame')) return;
      const isFlipped = card.classList.contains('is-flipped');
      setCardFlipped(card, !isFlipped);
    });

    card.addEventListener('keydown', (e) => {
      if (e.target !== card) return;
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        const isFlipped = card.classList.contains('is-flipped');
        setCardFlipped(card, !isFlipped);
      }
    });
  });

  // Scroll helper buttons
  const startBtn = document.getElementById('startStoryBtn');
  const backToTopBtn = document.getElementById('backToTopBtn');

  if (startBtn && sections[1]) {
    startBtn.addEventListener('click', () => {
      sections[1].scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth' });
    });
  }

  if (backToTopBtn && sections[0]) {
    backToTopBtn.addEventListener('click', () => {
      sections[0].scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth' });
    });
  }
})();

// ==================== 2026 AT A GLANCE: interactive commit chart ====================
(function () {
  const strip = document.getElementById('yearStrip');
  const detail = document.getElementById('monthDetail');
  if (!strip || !detail) return;

  const months = Array.from(strip.querySelectorAll('.month'));
  const fmt = (n) => Number(n).toLocaleString('en-US');
  let selected = null;

  function describe(m) {
    const r = Number(m.dataset.repos);
    detail.innerHTML = `<strong>${m.dataset.month}</strong> · ${fmt(m.dataset.total)} commits &amp; contributions · ${r} repo${r === 1 ? '' : 's'}`;
  }

  function select(m) {
    if (selected) {
      selected.classList.remove('is-selected');
      selected.setAttribute('aria-pressed', 'false');
    }
    selected = m;
    m.classList.add('is-selected');
    m.setAttribute('aria-pressed', 'true');
    describe(m);
  }

  months.forEach((m) => {
    m.addEventListener('click', () => select(m));
    m.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        select(m);
      }
    });
    // Desktop: preview on hover, return to the selected month on leave
    m.addEventListener('mouseenter', () => { if (window.matchMedia('(hover: hover)').matches) describe(m); });
    m.addEventListener('mouseleave', () => {
      if (window.matchMedia('(hover: hover)').matches && selected) describe(selected);
    });
  });
})();

// ==================== MOTION LAYER: GSAP + ScrollTrigger, Three.js hero, card tilt ====================
(function () {
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;

  // ---------- GSAP scroll animations ----------
  if (window.gsap && window.ScrollTrigger && !reduced) {
    const gsap = window.gsap;
    gsap.registerPlugin(window.ScrollTrigger);
    document.documentElement.classList.add('gsap-on');

    const ease = 'power3.out';

    // Opening screen: staggered intro on load
    const hero = document.querySelector('.hero-section');
    if (hero && !document.documentElement.classList.contains('boot')) {
      const tl = gsap.timeline({ defaults: { ease, duration: 0.8 } });
      tl.from(hero.querySelector('.hero-top'), { y: 20, opacity: 0 })
        .from(hero.querySelector('.hero-title'), { y: 34, opacity: 0 }, '-=0.55')
        .from(hero.querySelector('.hero-tagline'), { y: 20, opacity: 0 }, '-=0.55')
        .from(hero.querySelectorAll('.hero-ai-row > *'), { y: 12, opacity: 0, stagger: 0.05, duration: 0.5 }, '-=0.5')
        .from(hero.querySelectorAll('.stat-card'), { y: 28, opacity: 0, scale: 0.94, stagger: 0.08, clearProps: 'transform' }, '-=0.35')
        .from(hero.querySelector('.hero-actions'), { y: 10, opacity: 0, duration: 0.5 }, '-=0.3');
    }

    // Every other section: its pieces rise in when it enters
    document.querySelectorAll('.snap-section:not(.hero-section)').forEach((sec) => {
      const isProject = sec.classList.contains('project-section');
      const items = Array.from(sec.querySelectorAll('.reveal')).filter((el) => !el.classList.contains('flip-scene'));
      const tl = gsap.timeline({
        defaults: { ease, duration: 0.75 },
        scrollTrigger: { trigger: sec, start: 'top 72%', once: true },
      });
      if (items.length) tl.from(items, { y: 30, opacity: 0, stagger: 0.08 });

      if (isProject) {
        const scene = sec.querySelector('.flip-scene');
        const node = sec.querySelector('.git-node');
        tl.from(scene, {
          y: 70, opacity: 0, rotateX: 14, scale: 0.92, transformPerspective: 1200,
          duration: 0.95, clearProps: 'transform,opacity',
        }, 0);
        if (node) tl.from(node, { scale: 0, duration: 0.5, ease: 'back.out(3)' }, 0.25);
        const chips = sec.querySelectorAll('.card-front .chip');
        if (chips.length) tl.from(chips, { y: 8, opacity: 0, stagger: 0.03, duration: 0.4 }, 0.45);
      }

      const grids = [
        ['.year-strip .month', { y: 18, opacity: 0, stagger: 0.04, duration: 0.5, clearProps: 'transform' }],
        ['.also-card', { y: 22, opacity: 0, scale: 0.96, stagger: 0.05, duration: 0.55, clearProps: 'transform' }],
        ['.workflow-step', { y: 22, opacity: 0, stagger: 0.1, duration: 0.6, clearProps: 'transform' }],
        ['.tool-bar > span', { scaleX: 0, transformOrigin: 'left center', stagger: 0.08, duration: 0.8 }],
      ];
      grids.forEach(([sel, vars]) => {
        const els = Array.from(sec.querySelectorAll(sel)).filter((el) => !el.classList.contains('reveal'));
        if (els.length) tl.from(els, vars, 0.2);
      });
    });

    // The fixed grid backdrop drifts slowly as you scroll through the year
    gsap.to('.grid-bg', {
      backgroundPosition: '0px 240px',
      ease: 'none',
      scrollTrigger: { trigger: document.body, start: 'top top', end: 'bottom bottom', scrub: 0.6 },
    });

    window.addEventListener('load', () => window.ScrollTrigger.refresh());
  }

  // ---------- Three.js git-graph behind the opening screen (loaded after the page is ready) ----------
  const heroHost = document.querySelector('.hero-section');
  if (heroHost) {
    const load = () => {
      import('./hero-scene.js')
        .then((m) => m.startHeroScene(heroHost, { reducedMotion: reduced }))
        .catch(() => { /* No WebGL or blocked: the CSS backdrop stays */ });
    };
    const idle = window.requestIdleCallback || ((cb) => setTimeout(cb, 300));
    if (document.readyState === 'complete') idle(load);
    else window.addEventListener('load', () => idle(load), { once: true });
  }

  // ---------- Card tilt that follows the mouse (desktop only) ----------
  if (finePointer && !reduced) {
    document.querySelectorAll('.project-section .flip-scene').forEach((sceneEl) => {
      let frame = 0;
      sceneEl.addEventListener('pointermove', (e) => {
        const r = sceneEl.getBoundingClientRect();
        const x = (e.clientX - r.left) / r.width - 0.5;
        const y = (e.clientY - r.top) / r.height - 0.5;
        cancelAnimationFrame(frame);
        frame = requestAnimationFrame(() => {
          sceneEl.style.setProperty('--tilt-x', `${(-y * 6).toFixed(2)}deg`);
          sceneEl.style.setProperty('--tilt-y', `${(x * 7).toFixed(2)}deg`);
          sceneEl.style.setProperty('--glare-x', `${((x + 0.5) * 100).toFixed(1)}%`);
          sceneEl.style.setProperty('--glare-y', `${((y + 0.5) * 100).toFixed(1)}%`);
          sceneEl.classList.add('is-tilting');
        });
      });
      sceneEl.addEventListener('pointerleave', () => {
        cancelAnimationFrame(frame);
        sceneEl.style.setProperty('--tilt-x', '0deg');
        sceneEl.style.setProperty('--tilt-y', '0deg');
        sceneEl.classList.remove('is-tilting');
      });
    });
  }
})();

// ==================== GIF-LIKE LOOPS: typewriter prompts ====================
(function () {
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduced) return;

  document.querySelectorAll('.flip-card').forEach((card) => {
    const quote = card.querySelector('.prompt-quote');
    if (!quote) return;
    const full = quote.textContent;
    // Screen readers get the whole prompt at once; the typed copy is visual only
    quote.textContent = '';
    const sr = document.createElement('span');
    sr.className = 'sr-only';
    sr.textContent = full;
    // An invisible full copy holds the final height, so nothing below jumps while typing
    const ghost = document.createElement('span');
    ghost.className = 'type-ghost';
    ghost.setAttribute('aria-hidden', 'true');
    ghost.textContent = full;
    const overlay = document.createElement('span');
    overlay.className = 'type-overlay';
    overlay.setAttribute('aria-hidden', 'true');
    const typed = document.createElement('span');
    typed.className = 'typed';
    typed.textContent = full;
    const caret = document.createElement('span');
    caret.className = 'type-caret';
    overlay.append(typed, caret);
    quote.append(sr, ghost, overlay);

    let raf = 0;
    function type() {
      cancelAnimationFrame(raf);
      // Long prompts type faster, so every prompt finishes in about 2 seconds
      const cps = Math.max(45, full.length / 2.1);
      const start = performance.now();
      const step = (now) => {
        const n = Math.min(full.length, Math.floor(((now - start) / 1000) * cps));
        typed.textContent = full.slice(0, n);
        if (n < full.length) raf = requestAnimationFrame(step);
      };
      typed.textContent = '';
      raf = requestAnimationFrame(step);
    }

    let wasFlipped = card.classList.contains('is-flipped');
    new MutationObserver(() => {
      const flipped = card.classList.contains('is-flipped');
      if (flipped && !wasFlipped) setTimeout(type, 260); // start once the flip is under way
      if (!flipped) {
        cancelAnimationFrame(raf);
        typed.textContent = full;
      }
      wasFlipped = flipped;
    }).observe(card, { attributes: true, attributeFilter: ['class'] });
  });
})();

// ==================== STORY MODE: auto-advancing playback ====================
(function () {
  const playBtn = document.getElementById('storyPlayBtn');
  const bar = document.getElementById('storyBar');
  const segWrap = document.getElementById('storySegments');
  if (!playBtn || !bar || !segWrap) return;

  const sections = Array.from(document.querySelectorAll('.snap-section'));
  const toggleBtn = document.getElementById('storyToggle');
  const label = document.getElementById('storyLabel');
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Seconds per section; project cards show the front, then flip to the first prompt
  const durationFor = (sec) => {
    if (sec.classList.contains('hero-section')) return 4.5;
    if (sec.classList.contains('project-section')) return 7;
    if (sec.classList.contains('timeline-section')) return 6;
    return 5;
  };

  const segs = sections.map(() => {
    const s = document.createElement('span');
    s.className = 'story-seg';
    s.innerHTML = '<span class="story-seg-fill"></span>';
    segWrap.appendChild(s);
    return s;
  });

  let active = false;
  let paused = false;
  let index = 0;
  let elapsed = 0;
  let last = 0;
  let raf = 0;
  let flippedHere = false;

  function cardIn(i) {
    return sections[i] && sections[i].querySelector('.flip-card');
  }

  function unflip(i) {
    const c = cardIn(i);
    if (c && c.classList.contains('is-flipped')) c.click();
  }

  function paintSegments() {
    segs.forEach((s, i) => {
      const fill = s.firstChild;
      const pct = i < index ? 100 : i > index ? 0 : Math.min(100, (elapsed / durationFor(sections[index])) * 100);
      fill.style.width = pct + '%';
    });
  }

  function goTo(i) {
    if (flippedHere) unflip(index);
    flippedHere = false;
    index = Math.max(0, Math.min(sections.length - 1, i));
    elapsed = 0;
    sections[index].scrollIntoView({ behavior: reduced ? 'auto' : 'smooth' });
    const name = sections[index].getAttribute('aria-label') || '';
    label.textContent = `${String(index + 1).padStart(2, '0')} / ${sections.length} · ${name}`;
    paintSegments();
  }

  function tick(now) {
    if (!active) return;
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    if (!paused) {
      elapsed += dt;
      const dur = durationFor(sections[index]);
      const c = cardIn(index);
      if (c && !flippedHere && elapsed > dur * 0.45) {
        if (!c.classList.contains('is-flipped')) c.click();
        flippedHere = true;
      }
      if (elapsed >= dur) {
        if (index < sections.length - 1) goTo(index + 1);
        else { paintSegments(); stop(); return; }
      }
      paintSegments();
    }
    raf = requestAnimationFrame(tick);
  }

  // Controls fade out while playing, like a video player; pausing or using them brings them back
  let idleTimer = 0;
  function wake() {
    bar.classList.remove('is-idle');
    clearTimeout(idleTimer);
    if (active && !paused) idleTimer = setTimeout(() => bar.classList.add('is-idle'), 2600);
  }

  function setPaused(p) {
    paused = p;
    bar.classList.toggle('is-paused', p);
    toggleBtn.setAttribute('aria-label', p ? 'Play' : 'Pause');
    wake();
  }

  function start() {
    active = true;
    document.documentElement.classList.add('story-on');
    bar.hidden = false;
    segWrap.hidden = false;
    setPaused(false);
    goTo(0);
    last = performance.now();
    raf = requestAnimationFrame(tick);
    toggleBtn.focus({ preventScroll: true });
  }

  function stop() {
    active = false;
    cancelAnimationFrame(raf);
    if (flippedHere) unflip(index);
    flippedHere = false;
    document.documentElement.classList.remove('story-on');
    clearTimeout(idleTimer);
    bar.classList.remove('is-idle');
    bar.hidden = true;
    segWrap.hidden = true;
  }

  playBtn.addEventListener('click', start);
  bar.addEventListener('pointerenter', wake);
  bar.addEventListener('focusin', wake);
  window.addEventListener('mousemove', () => { if (active) wake(); }, { passive: true });
  toggleBtn.addEventListener('click', () => setPaused(!paused));
  document.getElementById('storyNext').addEventListener('click', () => { if (index < sections.length - 1) goTo(index + 1); });
  document.getElementById('storyPrev').addEventListener('click', () => goTo(index - 1));
  document.getElementById('storyClose').addEventListener('click', stop);

  // Reaching for the page pauses the story; keys control it
  const pauseOnUser = () => { if (active && !paused) setPaused(true); };
  window.addEventListener('wheel', pauseOnUser, { passive: true });
  window.addEventListener('touchstart', (e) => { if (!bar.contains(e.target)) pauseOnUser(); }, { passive: true });
  window.addEventListener('keydown', (e) => {
    if (!active) return;
    if (e.key === 'Escape') { stop(); return; }
    if (e.key === 'ArrowRight') { e.preventDefault(); if (index < sections.length - 1) goTo(index + 1); return; }
    if (e.key === 'ArrowLeft') { e.preventDefault(); goTo(index - 1); return; }
    if (e.key === ' ' && !e.target.closest('button, a, [role="button"]')) { e.preventDefault(); setPaused(!paused); return; }
    if (['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', 'Home', 'End'].includes(e.key)) pauseOnUser();
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden) pauseOnUser(); });
})();

// ==================== HOVER-TO-PLAY DEMOS ====================
// Desktop: a card's demo plays while the mouse is over it.
// Touch screens (no hover) and story mode: it plays while the card is on screen.
(function () {
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduced) return; // still screenshots only; the facts stay available to screen readers

  const canHover = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  const scenes = Array.from(document.querySelectorAll('.project-section .flip-scene'))
    .filter((el) => el.querySelector('.demo'));
  const state = new Map(scenes.map((el) => [el, { hover: false, visible: false, paused: false }]));

  function update(el) {
    const s = state.get(el);
    const storyOn = document.documentElement.classList.contains('story-on');
    const play = !s.paused && (s.hover || ((!canHover || storyOn) && s.visible));
    el.classList.toggle('is-playing', play);
    el.classList.toggle('is-demo-paused', s.paused);
  }

  // Tapping the preview pauses or resumes its demo
  scenes.forEach((el) => {
    const frame = el.querySelector('.card-front .media-frame');
    if (!frame) return;
    frame.addEventListener('click', () => {
      const s = state.get(el);
      s.paused = !s.paused;
      update(el);
    });
  });

  scenes.forEach((el) => {
    el.addEventListener('mouseenter', () => { state.get(el).hover = true; update(el); });
    el.addEventListener('mouseleave', () => { state.get(el).hover = false; update(el); });
  });

  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      state.get(e.target).visible = e.intersectionRatio >= 0.55;
      update(e.target);
    });
  }, { threshold: [0, 0.55] });
  scenes.forEach((el) => io.observe(el));

  // Re-evaluate when story mode starts or stops
  new MutationObserver(() => scenes.forEach(update))
    .observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
})();

// ==================== ABOUT: tabs that cycle on their own (pause on hover / focus / tap) ====================
(function () {
  const box = document.querySelector('.about-tabs');
  if (!box) return;
  const tabs = Array.from(box.querySelectorAll('[role="tab"]'));
  const panels = tabs.map((t) => document.getElementById(t.getAttribute('aria-controls')));
  const timer = box.querySelector('.about-tab-timer span');
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const STEP = 5.5; // seconds per tab
  let current = 0;
  let elapsed = 0;
  let visible = false;
  let hold = false;      // pointer over or focus inside
  let stopped = reduced; // a click on a tab stops auto-cycling for good
  let last = 0;
  let raf = 0;

  function show(i, focus) {
    current = (i + tabs.length) % tabs.length;
    tabs.forEach((t, k) => {
      const on = k === current;
      t.setAttribute('aria-selected', String(on));
      t.tabIndex = on ? 0 : -1;
      panels[k].hidden = !on;
      panels[k].classList.toggle('is-active', on);
    });
    if (focus) tabs[current].focus();
    elapsed = 0;
  }

  function loop(now) {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    if (!stopped && visible && !hold) {
      elapsed += dt;
      if (elapsed >= STEP) show(current + 1, false);
    }
    if (timer) timer.style.width = stopped ? '0%' : `${Math.min(100, (elapsed / STEP) * 100)}%`;
    raf = requestAnimationFrame(loop);
  }

  tabs.forEach((t, i) => {
    t.addEventListener('click', () => { stopped = true; show(i, false); });
    t.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
        e.preventDefault();
        stopped = true;
        show(current + (e.key === 'ArrowRight' ? 1 : -1), true);
      }
    });
  });
  box.addEventListener('mouseenter', () => { hold = true; });
  box.addEventListener('mouseleave', () => { hold = false; });
  box.addEventListener('focusin', () => { hold = true; });
  box.addEventListener('focusout', () => { hold = false; });

  new IntersectionObserver(([e]) => { visible = e.isIntersecting; }, { threshold: 0.4 }).observe(box);
  show(0, false);
  if (!reduced) {
    last = performance.now();
    raf = requestAnimationFrame(loop);
  }
})();

// ==================== FIRST-LOAD BOOT SEQUENCE ====================
// A short typed terminal intro, then the opening screen types and pops in piece by piece.
// Any click, tap, key or scroll skips to the end.
(function () {
  const root = document.documentElement;
  if (!root.classList.contains('boot')) return;

  const overlay = document.getElementById('bootOverlay');
  const linesEl = document.getElementById('bootLines');
  const hero = document.querySelector('.hero-section');
  if (!overlay || !linesEl || !hero) { root.classList.remove('boot'); return; }

  let skipped = false;
  const wait = (ms) => new Promise((r) => setTimeout(r, skipped ? 0 : ms));

  // Time-based typing, so a busy phone types at the same pace (it just shows fewer frames)
  async function type(node, text, cps) {
    const start = performance.now();
    for (;;) {
      if (skipped) break;
      const n = Math.min(text.length, Math.ceil(((performance.now() - start) / 1000) * cps));
      node.textContent = text.slice(0, n);
      if (n >= text.length) break;
      await new Promise((r) => setTimeout(r, 16));
    }
    node.textContent = text;
  }

  function line(cls) {
    const el = document.createElement('div');
    if (cls) el.className = cls;
    linesEl.appendChild(el);
    return el;
  }

  const caret = document.createElement('span');
  caret.className = 'b-caret';

  async function runBoot() {
    const script = [
      { cmd: 'ssh vijevira@2026' },
      { out: 'connected · Bangalore, IN', ok: true },
      { cmd: 'git log --year=2026 --stat' },
      { task: 'loading 17 projects' },
      { task: 'counting 1,925 commits & contributions' },
      { cmd: './play --year 2026' },
    ];
    for (const item of script) {
      if (item.cmd) {
        const el = line('b-cmd');
        const t = document.createTextNode('');
        el.append(t, caret);
        await type(t, item.cmd, 95);
        await wait(70);
      } else if (item.out) {
        const el = line(item.ok ? 'b-ok' : '');
        el.textContent = item.out;
        await wait(70);
      } else if (item.task) {
        const el = line();
        const t = document.createTextNode('  ' + item.task + ' ');
        const dots = document.createTextNode('');
        const done = document.createElement('span');
        done.className = 'b-ok';
        el.append(t, dots, done);
        for (let k = 1; k <= 3; k++) { dots.textContent = '.'.repeat(k); await wait(40); }
        done.textContent = ' done';
        await wait(50);
      }
    }
    await wait(160);
    overlay.classList.add('is-leaving');
    await new Promise((r) => setTimeout(r, skipped ? 0 : 420));
    overlay.remove();
  }

  // Blank every text node inside an element, returning a function that types it back in order
  function prepTyping(el) {
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    const nodes = [];
    let n;
    while ((n = walker.nextNode())) {
      if (n.textContent.trim()) nodes.push([n, n.textContent]);
    }
    nodes.forEach(([node]) => { node.textContent = ''; });
    return async (cps) => {
      for (const [node, text] of nodes) await type(node, text, cps);
    };
  }

  const show = (el) => el && el.classList.add('is-in');

  async function buildHero() {
    hero.setAttribute('aria-busy', 'true');
    const eyebrow = hero.querySelector('.hero-top .hero-eyebrow');
    const title = hero.querySelector('.hero-title');
    const tagline = hero.querySelector('.hero-tagline');
    const typeEyebrow = eyebrow ? prepTyping(eyebrow) : null;
    const typeTitle = title ? prepTyping(title) : null;
    const typeTagline = tagline ? prepTyping(tagline) : null;
    return async () => {
      show(hero.querySelector('.hero-top .avatar'));
      if (eyebrow) { show(eyebrow); eyebrow.classList.add('type-on'); await typeEyebrow(110); eyebrow.classList.remove('type-on'); }
      show(hero.querySelector('.hero-kicker'));
      await wait(60);
      if (title) { show(title); title.classList.add('type-on'); await typeTitle(38); title.classList.remove('type-on'); }
      await wait(60);
      if (tagline) { show(tagline); tagline.classList.add('type-on'); await typeTagline(140); tagline.classList.remove('type-on'); }
      for (const pill of hero.querySelectorAll('.hero-ai-row > *')) { show(pill); await wait(35); }
      const cards = hero.querySelectorAll('.stat-card');
      if (window.__yirCounters) window.__yirCounters();
      for (const card of cards) { show(card); await wait(65); }
      show(hero.querySelector('.hero-actions'));
      await wait(300);
      // Hand the page back: drop the boot state and the temporary reveal classes
      root.classList.remove('boot');
      hero.querySelectorAll('.is-in').forEach((el) => el.classList.remove('is-in'));
      hero.removeAttribute('aria-busy');
    };
  }

  function skip() {
    if (skipped) return;
    skipped = true;
  }
  ['pointerdown', 'keydown', 'wheel', 'touchstart'].forEach((ev) =>
    window.addEventListener(ev, skip, { passive: true, once: true }));

  (async () => {
    window.scrollTo(0, 0);
    const play = await buildHero(); // blank the hero text before the overlay lifts
    await runBoot();
    await play();
  })().catch(() => {
    overlay.remove();
    root.classList.remove('boot');
  });
})();

// ==================== ALSO SHIPPED: "Show more" on phones ====================
(function () {
  const grid = document.getElementById('alsoGrid');
  const btn = document.getElementById('alsoMore');
  if (!grid || !btn) return;
  const hiddenCount = Math.max(0, grid.children.length - 4);
  btn.firstChild.textContent = `Show ${hiddenCount} more `;
  btn.addEventListener('click', () => {
    const open = !grid.classList.contains('is-expanded');
    grid.classList.toggle('is-expanded', open);
    btn.setAttribute('aria-expanded', String(open));
    btn.firstChild.textContent = open ? 'Show less ' : `Show ${hiddenCount} more `;
    btn.lastChild.textContent = open ? '↑' : '↓';
    if (!open) document.getElementById('also-shipped').scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
})();
