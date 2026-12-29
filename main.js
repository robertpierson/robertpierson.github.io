import { World, H, R, POP, BAR_W, GAP, SPACING, FIRST, SPEED, CAP } from './evolve.js';

const $ = id => document.getElementById(id);
const css = getComputedStyle(document.documentElement);
const color = name => css.getPropertyValue(name).trim();
const INK = color('--ink'), GREEN = color('--green'), LEAF = color('--leaf'), MINT = color('--mint'), CREAM = color('--cream'), FIELD = color('--field');

const STEPS_PER_SECOND = 46;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

const world = new World();
const stage = $('stage'), note = $('note');
let running = !calm, visible = true, racing = false, fade = 1, solvedRuns = 0;

/* ── drawing ─────────────────────────────────────────────────── */

function fit(canvas) {
  const dpr = Math.min(2, devicePixelRatio || 1);
  const w = canvas.clientWidth, h = canvas.clientHeight;
  if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
  }
  const g = canvas.getContext('2d');
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.clearRect(0, 0, w, h);
  return { g, w, h };
}

function drawStage(lag) {
  const { g, w, h } = fit(stage);
  const s = h / H, view = w / s;
  const nose = view * (w < 700 ? 0.42 : 0.5);       // where the flock sits on screen
  const cam = (world.t - 1 + lag) * SPEED - nose;    // world x at the left edge
  g.scale(s, s);
  g.globalAlpha = fade;

  const first = Math.max(0, Math.floor((cam - FIRST - BAR_W) / SPACING));
  for (let i = first; world.barX(i) < cam + view; i++) {
    const x = world.barX(i) - cam, mid = world.gapY(i), top = mid - GAP / 2, bottom = mid + GAP / 2;
    const haze = g.createLinearGradient(0, 0, 0, top);
    haze.addColorStop(0, 'rgba(159, 203, 170, 0)');
    haze.addColorStop(1, LEAF);
    g.fillStyle = haze;
    g.beginPath(); g.roundRect(x, -10, BAR_W, top + 10, 5); g.fill();
    g.fillStyle = FIELD;
    g.beginPath(); g.roundRect(x, bottom, BAR_W, H - bottom + 10, 5); g.fill();
  }

  const leader = world.leader;
  const trail = f => {
    const end = f.path.length - 1;
    const from = Math.max(0, Math.floor(cam / SPEED));
    if (from >= end) return;
    g.beginPath();
    g.moveTo(from * SPEED - cam, f.path[from]);
    for (let t = from + 3; t < end; t += 3) g.lineTo(t * SPEED - cam, f.path[t]);
    g.lineTo(end * SPEED - cam, f.path[end]);
    g.stroke();
  };
  const head = (f, r) => {
    const t = f.path.length - 1, k = f.alive ? lag : 1;
    const y = t ? f.path[t - 1] + (f.path[t] - f.path[t - 1]) * k : f.path[t];
    const x = f.alive ? nose : t * SPEED - cam;
    g.beginPath(); g.arc(x, y, r, 0, 7);
  };

  g.lineJoin = g.lineCap = 'round';
  g.lineWidth = 1.1;
  g.strokeStyle = GREEN;
  for (const f of world.flock) {
    if (f === leader) continue;
    g.globalAlpha = fade * (f.alive ? 0.42 : 0.3);
    trail(f);
  }
  for (const f of world.flock) {
    if (f === leader) continue;
    g.globalAlpha = fade * (f.alive ? 0.6 : 0.5);
    g.fillStyle = GREEN;
    head(f, f.alive ? R * 0.75 : 2.6); g.fill();
  }
  g.globalAlpha = fade;
  if (leader) {
    g.lineWidth = 2.6;
    trail(leader);
    g.fillStyle = GREEN;
    head(leader, R); g.fill();
  }
  if (world.player) {
    g.strokeStyle = INK; g.lineWidth = 3;
    trail(world.player);
    g.fillStyle = '#fff';
    head(world.player, R + 2); g.fill(); g.stroke();
  }
}

function drawHistory() {
  const { g, w, h } = fit($('history'));
  const base = h - 1, slots = Math.max(10, world.history.length + 1), step = w / slots;
  const bar = Math.min(26, step * 0.62);
  const y = v => Math.max(2, Math.min(1, v / CAP) * (h - 14));
  const draw = (i, best, mean, live) => {
    const x = i * step;
    g.globalAlpha = live ? 0.55 : 1;
    g.fillStyle = MINT;
    g.beginPath(); g.roundRect(x, base - y(best), bar, y(best), [3, 3, 0, 0]); g.fill();
    g.fillStyle = CREAM;
    g.fillRect(x - 3, base - y(mean) - 1, bar + 6, 2);
  };
  world.history.forEach((p, i) => draw(i, p.best, p.mean));
  draw(world.history.length, world.best, world.flock.reduce((n, f) => n + f.score, 0) / POP, true);
  g.globalAlpha = 0.35;
  g.fillStyle = CREAM;
  g.fillRect(0, base, w, 1);
}

const SENSES = ['height', 'speed', 'distance', 'top edge', 'bottom edge'];
function drawBrain() {
  const { g, w, h } = fit($('brain'));
  const f = world.leader ?? world.flock[0], b = f.brain;
  const xs = [98, w * 0.6, w - 48];
  const at = (n, i) => h * (i + 0.5) / n;
  const wire = (x0, y0, x1, y1, weight, heat) => {
    const m = Math.min(1, Math.abs(weight) / 1.6);
    g.globalAlpha = 0.1 + m * 0.8 * (0.3 + 0.7 * Math.abs(heat));
    g.strokeStyle = weight >= 0 ? MINT : CREAM;
    g.lineWidth = 0.5 + m * 2.2;
    g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke();
  };
  for (let j = 0; j < 8; j++) {
    for (let i = 0; i < 5; i++) wire(xs[0], at(5, i), xs[1], at(8, j), b.w1[j * 5 + i], b.h[j]);
    wire(xs[1], at(8, j), xs[2], h / 2, b.w2[j], b.h[j]);
  }
  g.globalAlpha = 1;
  const node = (x, y, r, on) => {
    g.fillStyle = on ? MINT : FIELD; g.strokeStyle = MINT; g.lineWidth = 1.5;
    g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.stroke();
  };
  g.font = `500 13px ${getComputedStyle(document.body).fontFamily}`;
  g.textBaseline = 'middle';
  for (let i = 0; i < 5; i++) {
    node(xs[0], at(5, i), 4, true);
    g.fillStyle = CREAM; g.textAlign = 'right';
    g.fillText(SENSES[i], xs[0] - 11, at(5, i));
  }
  for (let j = 0; j < 8; j++) node(xs[1], at(8, j), 4.5, b.h[j] > 0);
  node(xs[2], h / 2, 8, b.out > 0.5);
  g.fillStyle = CREAM; g.textAlign = 'left';
  g.fillText(b.out > 0.5 ? 'flap' : 'glide', xs[2] + 14, h / 2);
}

function draw(lag = 1) {
  drawStage(lag);
  drawHistory();
  drawBrain();
  $('status').textContent = `Generation ${world.gen}: ${world.flying} of ${POP} flying, ${world.best} ${world.best === 1 ? 'bar' : 'bars'} cleared`;
}

/* ── loop ────────────────────────────────────────────────────── */

let last = 0, debt = 0;
function frame(now) {
  if (!running || !visible) { last = 0; return; }
  const dt = last ? Math.min(0.1, (now - last) / 1000) : 0;
  last = now;
  fade = Math.min(1, fade + dt * 2.5);
  debt += dt * STEPS_PER_SECOND;
  while (debt >= 1) {
    debt--;
    world.step();
    if (racing && !world.player.alive) finishRace();
    if (world.over) { nextGeneration(); break; }
  }
  draw(Math.min(1, debt));
  requestAnimationFrame(frame);
}

function nextGeneration() {
  solvedRuns = world.best >= CAP ? solvedRuns + 1 : 0;
  // Once they have it figured out, wipe their memory so the next visitor sees them learn.
  if (solvedRuns === 2) { solvedRuns = 0; world.restart(); } else world.evolve();
  fade = debt = 0;
}

function wake() {
  if (running && visible && !last) { last = performance.now(); requestAnimationFrame(frame); }
}

/* ── controls ────────────────────────────────────────────────── */

function setRunning(on) {
  running = on;
  $('pause').textContent = on ? 'Pause' : 'Play';
  wake();
}

function race() {
  world.challenge();
  racing = true;
  debt = 0; fade = 0.3;
  document.body.classList.add('racing');
  note.textContent = 'You are the white one. Tap, click or press space to flap.';
  stage.scrollIntoView({ block: 'nearest', behavior: calm ? 'auto' : 'smooth' });
  stage.focus({ preventScroll: true });
  setRunning(true);
}

function finishRace() {
  racing = false;
  document.body.classList.remove('racing');
  const you = world.player.score, left = world.flying;
  const bars = `${you} ${you === 1 ? 'bar' : 'bars'}`;
  note.textContent = left
    ? `You cleared ${bars}. ${left} of the networks ${left === 1 ? 'is' : 'are'} still going.`
    : `You cleared ${bars} and outlasted all ${POP}. They will be better next generation.`;
}

$('race').onclick = race;
$('again').onclick = race;
$('pause').onclick = () => setRunning(!running);
$('restart').onclick = () => { world.restart(); racing = false; document.body.classList.remove('racing'); note.textContent = ''; fade = solvedRuns = 0; if (running) wake(); else { fade = 1; draw(); } };

stage.addEventListener('pointerdown', e => { if (racing) { e.preventDefault(); world.flap(); } });
addEventListener('keydown', e => {
  if (!racing || (e.code !== 'Space' && e.code !== 'ArrowUp')) return;
  if (e.target.closest('button, a')) return;
  e.preventDefault();
  if (!e.repeat) world.flap();
});

new IntersectionObserver(entries => {
  visible = entries.at(-1).isIntersecting;
  wake();
}).observe($('experiment'));
addEventListener('resize', () => draw());

/* ── curriculum map ──────────────────────────────────────────── */

const map = $('units'), title = $('unit-title'), resting = title.textContent;
const show = e => { const a = e.target.closest('a'); title.textContent = a ? a.getAttribute('aria-label') : resting; };
map.addEventListener('pointerover', show);
map.addEventListener('focusin', show);
map.addEventListener('pointerleave', () => { title.textContent = resting; });

/* ── MoonlightC demo: plays once it is on screen ─────────────── */

if (!calm) {
  const demo = document.querySelector('video');
  const seen = new IntersectionObserver(([e]) => {
    if (!e.isIntersecting) return;
    seen.disconnect();
    demo.play().catch(() => {});   // blocked autoplay leaves the poster and controls
  }, { threshold: 0.5 });
  seen.observe(demo);
}

/* ── start ───────────────────────────────────────────────────── */

// Skip the first crashes, so a visitor arrives while the flock is getting the
// hang of it. "Start from nothing" shows generation one.
for (let i = 0; i < 12 && !(world.history.at(-1)?.best >= 3); i++) {
  while (!world.over) world.step();
  world.evolve();
}
for (let i = 0; i < 90 && !world.over; i++) world.step();
draw();
setRunning(running);
document.fonts.ready.then(() => draw());
