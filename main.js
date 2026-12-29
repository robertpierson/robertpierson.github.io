import { World, H, R, POP, BAR_W, SPACING, FIRST, SPEED, CAP } from './evolve.js';

const $ = id => document.getElementById(id);
const css = getComputedStyle(document.documentElement);
const color = name => css.getPropertyValue(name).trim();
const INK = color('--ink'), GREEN = color('--green'), LEAF = color('--leaf'), MINT = color('--mint'), CREAM = color('--cream'), FIELD = color('--field'), SAND = color('--sand');

const PACE = 46, RACE_PACE = 56;    // simulation steps per second
const WIN_PAUSE = 2.2;               // seconds to enjoy a won round
const NARROW = 2.5;                 // in a race, each gap is this much tighter than the last
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

const world = new World();
const stage = $('stage'), note = $('note'), say = $('say'), again = $('again');
let running = !calm, visible = true, fade = 1, solvedRuns = 0;
let mode = 'watch';                 // watch, ready (waiting for take-off), fly, won
let wait = 0;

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
  // A hard landing shakes the stage for a moment.
  const hit = world.player && !world.player.alive && !calm ? Math.max(0, 1 - (world.t - world.player.path.length) / 18) : 0;
  g.translate(Math.sin(world.t * 2.1) * 9 * hit, Math.cos(world.t * 2.7) * 7 * hit);
  g.globalAlpha = fade;

  if (mode !== 'watch') {
    g.fillStyle = SAND;
    g.font = `800 ${H * 0.8}px ${getComputedStyle(document.body).fontFamily}`;
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(world.player.score, view / 2, H * 0.54);
    if (mode === 'fly') {
      g.fillStyle = INK;
      g.font = `600 17px ${getComputedStyle(document.body).fontFamily}`;
      g.fillText(`${world.flying} of ${POP} still flying`, view / 2, 24);
    }
  }

  const first = Math.max(0, Math.floor((cam - FIRST - BAR_W) / SPACING));
  for (let i = first; world.barX(i) < cam + view; i++) {
    const x = world.barX(i) - cam, mid = world.gapY(i), top = mid - world.gap(i) / 2, bottom = mid + world.gap(i) / 2;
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
    // Every point gets drawn. Skipping some makes the sharp dips flicker as the view scrolls.
    g.beginPath();
    for (let t = from; t < end; t++) g.lineTo(t * SPEED - cam, f.path[t]);
    g.lineTo(...tip(f));
    g.stroke();
  };
  const tip = f => {
    const t = f.path.length - 1, k = f.alive ? lag : 1;
    return [f.alive ? nose : t * SPEED - cam, t ? f.path[t - 1] + (f.path[t] - f.path[t - 1]) * k : f.path[t]];
  };
  const head = (f, r) => { g.beginPath(); g.arc(...tip(f), r, 0, 7); };
  const sinceCrash = f => world.t + lag - f.path.length;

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
  // Crashes send out a ring that fades.
  for (const f of world.player ? [...world.flock, world.player] : world.flock) {
    const age = sinceCrash(f);
    if (f.alive || age > 26) continue;
    g.globalAlpha = fade * (1 - age / 26) * 0.8;
    g.strokeStyle = f === world.player ? INK : GREEN; g.lineWidth = 2;
    head(f, 4 + age * (f === world.player ? 3 : 1)); g.stroke();
  }
  g.globalAlpha = fade;
  if (world.player) {
    g.strokeStyle = INK; g.lineWidth = 3;
    trail(world.player);
    g.fillStyle = '#fff';
    head(world.player, R + 2); g.fill(); g.stroke();
  }
  if (mode === 'won') {
    const [x, y] = tip(world.player), age = WIN_PAUSE - wait;
    g.globalAlpha = Math.max(0, 1 - age / 1.6);
    for (let i = 0; i < 48; i++) {
      const a = i * 2.4, d = (70 + (i * 37) % 170) * (1 - Math.exp(-3 * age));
      g.fillStyle = [GREEN, LEAF, FIELD, '#fff'][i % 4];
      g.beginPath(); g.arc(x + Math.cos(a) * d, y + Math.sin(a) * d + 70 * age * age, 3 + i % 4, 0, 7); g.fill();
    }
  }
  g.globalAlpha = 1;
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
  if (mode === 'won' && (wait -= dt) <= 0) { world.evolve(); newRound(); }
  if (mode === 'watch' || mode === 'fly') debt += dt * (mode === 'fly' ? RACE_PACE : PACE);
  while (debt >= 1) {
    debt--;
    world.step();
    if (mode === 'fly') {
      if (!world.flying) { winRound(); break; }
      if (!world.player.alive) loseRace();
    } else if (world.over) { nextGeneration(); break; }
  }
  draw(Math.min(1, debt));
  requestAnimationFrame(frame);
}

function nextGeneration() {
  solvedRuns = world.best >= CAP ? solvedRuns + 1 : 0;
  // Once they have it figured out, wipe their memory so the next visitor sees them learn.
  if (solvedRuns === 2) { solvedRuns = 0; world.restart(); } else world.evolve();
  world.narrow = 0;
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

/* A race is a run of rounds. Outlast all sixty and they breed from that round and
   come back better; crash while any of them is still flying and it is over. */

const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
const store = {
  get best() { try { return +localStorage.getItem('best') || 0; } catch { return 0; } },
  set best(n) { try { localStorage.setItem('best', n); } catch { /* private window: just not remembered */ } },
};

function setMode(next, text = '', button = false) {
  mode = next;
  say.textContent = text;
  note.hidden = !text;
  again.hidden = !button;
  document.body.classList.toggle('racing', next !== 'watch');
}

function race() {
  world.restart(NARROW);
  solvedRuns = 0;
  newRound();
  stage.scrollIntoView({ block: 'center', behavior: calm ? 'auto' : 'smooth' });
  setRunning(true);
}

function newRound() {
  world.challenge();
  debt = 0; fade = 0.3;
  setMode('ready', world.gen === 1
    ? 'Generation 1 has never flown before. Outlast all sixty. Tap or press space to flap.'
    : `Generation ${world.gen}. Tap or press space to take off.`);
  stage.focus({ preventScroll: true });
}

function winRound() {
  wait = WIN_PAUSE;
  setMode('won', `You outlasted generation ${world.gen}. Its best twelve become the parents of the next one.`);
}

function loseRace() {
  const beaten = world.gen - 1, record = store.best;
  if (beaten > record) store.best = beaten;
  const result = beaten ? `You outlasted ${plural(beaten, 'generation')} before generation ${world.gen} beat you.` : 'Generation 1 beat you. It happens.';
  const best = beaten > record ? (record ? ' That is your new best.' : '') : record ? ` Your best is ${record}.` : '';
  setMode('watch', `${result}${best}`, true);
  greet();
  // Late taps from the race should not press the button.
  again.disabled = true;
  setTimeout(() => { again.disabled = false; again.focus({ preventScroll: true }); }, 800);
}

// Anyone who has beaten the flock gets a different question at the bottom of the page.
function greet() {
  if (store.best) $('ask').textContent = `You outlasted ${plural(store.best, 'generation')} of my AI. Want to build something?`;
}

function flap() {
  if (mode === 'ready') setMode('fly');
  if (mode === 'fly') world.flap();
}

$('race').onclick = again.onclick = race;
$('pause').onclick = () => setRunning(!running);
$('restart').onclick = () => { setMode('watch'); world.restart(); solvedRuns = 0; fade = 1; draw(); };

stage.addEventListener('pointerdown', e => { if (mode !== 'watch') { e.preventDefault(); flap(); } });
addEventListener('keydown', e => {
  if (mode === 'watch' || e.target.closest('button, a')) return;
  if (e.code === 'Escape') setMode('watch');
  if (e.code !== 'Space' && e.code !== 'ArrowUp') return;
  e.preventDefault();
  if (!e.repeat) flap();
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
greet();
draw();
setRunning(running);
document.fonts.ready.then(() => draw());
