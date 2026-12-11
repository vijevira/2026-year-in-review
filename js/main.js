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

  // Section entrance + active section indicator
  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting && entry.intersectionRatio >= 0.45) {
          entry.target.classList.add('is-visible');
          const idx = sections.indexOf(entry.target) + 1;
          sectionIndexEl.textContent = String(idx).padStart(2, '0');
          if (idx === 1) animateCounters();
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

    card.addEventListener('click', () => {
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
  const totalEl = document.getElementById('glanceTotal');
  if (!strip || !detail) return;

  const months = Array.from(strip.querySelectorAll('.month'));
  const toggles = Array.from(document.querySelectorAll('.legend-toggle'));
  const show = { personal: true, work: true };
  let selected = null;
  const fmt = (n) => n.toLocaleString('en-US');

  function visibleSum(m) {
    return (show.personal ? Number(m.dataset.p) : 0) + (show.work ? Number(m.dataset.w) : 0);
  }

  // Rescale bars and totals to whichever series are switched on
  function render() {
    const max = Math.max(1, ...months.map(visibleSum));
    let grand = 0;
    months.forEach((m) => {
      const p = show.personal ? Number(m.dataset.p) : 0;
      const w = show.work ? Number(m.dataset.w) : 0;
      grand += p + w;
      m.style.setProperty('--p', (p / max).toFixed(3));
      m.style.setProperty('--w', (w / max).toFixed(3));
      m.querySelector('.month-total').textContent = fmt(p + w);
    });
    if (totalEl) totalEl.textContent = fmt(grand);
    strip.classList.toggle('hide-personal', !show.personal);
    strip.classList.toggle('hide-work', !show.work);
    if (selected) describe(selected);
  }

  function describe(m) {
    const p = Number(m.dataset.p), w = Number(m.dataset.w);
    const pr = Number(m.dataset.pr), wr = Number(m.dataset.wr);
    const parts = [];
    if (show.personal) parts.push(`<span class="sp">${fmt(p)} personal</span> in ${pr} repo${pr === 1 ? '' : 's'}`);
    if (show.work) parts.push(`<span class="sw">${fmt(w)} work</span> in ${wr} repo${wr === 1 ? '' : 's'}`);
    detail.innerHTML = `<strong>${m.dataset.month}</strong> · ${fmt(visibleSum(m))} total` +
      (parts.length ? ` · ${parts.join(' · ')}` : '');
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
      if (!window.matchMedia('(hover: hover)').matches) return;
      if (selected) describe(selected);
    });
  });

  toggles.forEach((t) => {
    t.addEventListener('click', () => {
      const key = t.dataset.series;
      const other = key === 'personal' ? 'work' : 'personal';
      // Never allow both off: switching off the last one switches the other back on
      show[key] = !show[key];
      if (!show[key] && !show[other]) {
        show[other] = true;
      }
      toggles.forEach((x) => x.setAttribute('aria-pressed', String(show[x.dataset.series])));
      render();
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
    if (hero) {
      const tl = gsap.timeline({ defaults: { ease, duration: 0.8 } });
      tl.from(hero.querySelector('.hero-top'), { y: 20, opacity: 0 })
        .from(hero.querySelector('.hero-title'), { y: 34, opacity: 0 }, '-=0.55')
        .from(hero.querySelector('.hero-tagline'), { y: 20, opacity: 0 }, '-=0.55')
        .from(hero.querySelectorAll('.hero-ai-row > *'), { y: 12, opacity: 0, stagger: 0.05, duration: 0.5 }, '-=0.5')
        .from(hero.querySelectorAll('.stat-card'), { y: 28, opacity: 0, scale: 0.94, stagger: 0.08 }, '-=0.35')
        .from(hero.querySelector('.scroll-cue'), { y: 10, opacity: 0, duration: 0.5 }, '-=0.3');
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
        ['.year-strip .month', { y: 18, opacity: 0, stagger: 0.04, duration: 0.5 }],
        ['.also-card', { y: 22, opacity: 0, scale: 0.96, stagger: 0.05, duration: 0.55 }],
        ['.workflow-step', { y: 22, opacity: 0, stagger: 0.1, duration: 0.6 }],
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
