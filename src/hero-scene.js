// 3D "git graph" behind the opening screen.
// Source file: bundled (tree-shaken, minified) into js/hero-scene.js with
//   npx esbuild src/hero-scene.js --bundle --minify --format=esm --outfile=js/hero-scene.js
import {
  Scene,
  PerspectiveCamera,
  WebGLRenderer,
  BufferGeometry,
  Float32BufferAttribute,
  Points,
  PointsMaterial,
  LineSegments,
  LineBasicMaterial,
  CanvasTexture,
  Group,
  Color,
  AdditiveBlending,
} from 'three';

const ACCENT = new Color('#39FF88');
const WORK = new Color('#5CC8FF');

// Small round sprite for the commit dots
function dotTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grd.addColorStop(0, 'rgba(255,255,255,1)');
  grd.addColorStop(0.35, 'rgba(255,255,255,0.9)');
  grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 64, 64);
  return new CanvasTexture(c);
}

// Deterministic pseudo-random so the graph looks the same on every visit
function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

// A main branch spiralling along z, with feature branches that fork and merge back
function buildGraph({ commits, branches }) {
  const rand = rng(2026);
  const nodePos = [];
  const nodeCol = [];
  const linePos = [];
  const lineCol = [];

  const main = [];
  for (let i = 0; i < commits; i++) {
    const t = i / (commits - 1);
    const a = t * Math.PI * 3.2;
    const p = [Math.cos(a) * 1.1, (t - 0.5) * 7.5, Math.sin(a) * 1.1];
    main.push(p);
    nodePos.push(...p);
    nodeCol.push(ACCENT.r, ACCENT.g, ACCENT.b);
    if (i > 0) {
      linePos.push(...main[i - 1], ...p);
      lineCol.push(ACCENT.r, ACCENT.g, ACCENT.b, ACCENT.r, ACCENT.g, ACCENT.b);
    }
  }

  for (let b = 0; b < branches; b++) {
    const from = 2 + Math.floor(rand() * (commits - 10));
    const len = 3 + Math.floor(rand() * 5);
    const to = Math.min(commits - 1, from + len + 1);
    const col = rand() < 0.3 ? WORK : ACCENT;
    const out = 1.2 + rand() * 1.6;
    const ang = rand() * Math.PI * 2;
    let prev = main[from];
    for (let k = 1; k <= len; k++) {
      const t = k / (len + 1);
      const base = main[from + Math.round((to - from) * t)];
      const bulge = Math.sin(t * Math.PI) * out;
      const p = [base[0] + Math.cos(ang) * bulge, base[1], base[2] + Math.sin(ang) * bulge];
      nodePos.push(...p);
      nodeCol.push(col.r, col.g, col.b);
      linePos.push(...prev, ...p);
      lineCol.push(col.r, col.g, col.b, col.r, col.g, col.b);
      prev = p;
    }
    linePos.push(...prev, ...main[to]);
    lineCol.push(col.r, col.g, col.b, ACCENT.r, ACCENT.g, ACCENT.b);
  }
  return { nodePos, nodeCol, linePos, lineCol };
}

function dust(count) {
  const rand = rng(7);
  const pos = [];
  for (let i = 0; i < count; i++) {
    pos.push((rand() - 0.5) * 14, (rand() - 0.5) * 10, (rand() - 0.5) * 10);
  }
  return pos;
}

export function startHeroScene(host, { reducedMotion = false } = {}) {
  let renderer;
  try {
    renderer = new WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
  } catch (e) {
    return null; // No WebGL: the page keeps its CSS grid background
  }

  const small = window.matchMedia('(max-width: 759px)').matches;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, small ? 1.25 : 1.5));
  renderer.setClearColor(0x000000, 0);
  const canvas = renderer.domElement;
  canvas.className = 'hero-canvas';
  canvas.setAttribute('aria-hidden', 'true');
  host.prepend(canvas);

  const scene = new Scene();
  const camera = new PerspectiveCamera(45, 1, 0.1, 100);
  camera.position.set(0, 0, small ? 10.5 : 9);

  const root = new Group();
  scene.add(root);

  const g = buildGraph({ commits: small ? 34 : 48, branches: small ? 9 : 14 });
  const tex = dotTexture();

  const nodes = new BufferGeometry();
  nodes.setAttribute('position', new Float32BufferAttribute(g.nodePos, 3));
  nodes.setAttribute('color', new Float32BufferAttribute(g.nodeCol, 3));
  root.add(new Points(nodes, new PointsMaterial({
    size: small ? 0.2 : 0.17, map: tex, vertexColors: true, transparent: true,
    depthWrite: false, blending: AdditiveBlending, sizeAttenuation: true,
  })));

  const lines = new BufferGeometry();
  lines.setAttribute('position', new Float32BufferAttribute(g.linePos, 3));
  lines.setAttribute('color', new Float32BufferAttribute(g.lineCol, 3));
  root.add(new LineSegments(lines, new LineBasicMaterial({
    vertexColors: true, transparent: true, opacity: 0.38, depthWrite: false, blending: AdditiveBlending,
  })));

  const dustGeo = new BufferGeometry();
  dustGeo.setAttribute('position', new Float32BufferAttribute(dust(small ? 120 : 260), 3));
  scene.add(new Points(dustGeo, new PointsMaterial({
    size: 0.035, color: ACCENT, map: tex, transparent: true, opacity: 0.45,
    depthWrite: false, blending: AdditiveBlending,
  })));

  root.rotation.z = -0.35;

  // Place the graph to the right on wide screens so it doesn't sit under the text
  function layout() {
    const w = host.clientWidth;
    const h = host.clientHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / Math.max(1, h);
    camera.updateProjectionMatrix();
    root.position.x = w >= 760 ? 3.2 : 0.6;
  }
  layout();

  const target = { x: 0, y: 0 };
  function onPointer(e) {
    const r = host.getBoundingClientRect();
    target.x = ((e.clientX - r.left) / r.width - 0.5) * 2;
    target.y = ((e.clientY - r.top) / r.height - 0.5) * 2;
  }

  let running = false;
  let raf = 0;
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    root.rotation.y += dt * 0.12;
    camera.position.x += (target.x * 0.6 - camera.position.x) * 0.04;
    camera.position.y += (-target.y * 0.4 - camera.position.y) * 0.04;
    camera.lookAt(root.position.x * 0.35, 0, 0);
    renderer.render(scene, camera);
    if (running) raf = requestAnimationFrame(frame);
  }
  function start() {
    if (running || reducedMotion) return;
    running = true;
    last = performance.now();
    raf = requestAnimationFrame(frame);
  }
  function stop() {
    running = false;
    cancelAnimationFrame(raf);
  }

  // One still frame for reduced motion; otherwise animate only while visible
  camera.lookAt(root.position.x * 0.35, 0, 0);
  renderer.render(scene, camera);
  if (!reducedMotion) {
    window.addEventListener('pointermove', onPointer, { passive: true });
    const io = new IntersectionObserver(([entry]) => (entry.isIntersecting ? start() : stop()), { threshold: 0.01 });
    io.observe(host);
    document.addEventListener('visibilitychange', () => (document.hidden ? stop() : start()));
  }
  window.addEventListener('resize', () => {
    layout();
    if (!running) renderer.render(scene, camera);
  }, { passive: true });

  requestAnimationFrame(() => canvas.classList.add('is-ready'));
  return { stop };
}
