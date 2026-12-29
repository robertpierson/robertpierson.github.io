// The Wafyr shield, drawn as a field of dots. Waves leave the qubit in the middle;
// how much gets past the rings comes from the simulated transmission curve below.
// The ring layout is a stylized picture, not the real design.

// Transmission in dB of the wide-band design, 2.5 to 8.5 GHz in steps of 0.025.
const DB = [-9.5, -24.9, -19.1, -23.5, -26.4, -9.3, -8.5, -4.8, -6.1, -15.9, -14.1, -4.1, -12.3, -7.3, -16.6, -12.1, -8.4, -13.5, -13.2, -6.1, -9.7, -7.7, -16.1, -14.7, -7.8, -15.4, -8.4, -18.2, -17.2, -8.5, -16.1, -15.5, -14.1, -21, -16.8, -13, -11.7, -19.6, -11.4, -11.9, -20.2, -8, -31.8, -29.1, -29.9, -34, -42.8, -32.4, -41.5, -52.1, -37.2, -59.2, -61.9, -69.7, -67.6, -70.1, -69.5, -78, -81.1, -82.1, -75.6, -85, -71, -90.2, -98, -110.4, -94.7, -102.2, -101.2, -102.1, -103.5, -104.6, -111.1, -113.6, -103.2, -105.4, -111.4, -95.3, -90.2, -91.5, -98.6, -99.8, -95.3, -106.7, -81.1, -103.5, -91.4, -86.5, -83.9, -87.6, -89.1, -71.1, -88.1, -82.9, -63.1, -108.6, -78.8, -77.2, -94.4, -95.1, -108.2, -80.6, -88.9, -108.7, -93, -103.5, -95.6, -74.1, -98.9, -96, -87.4, -110.3, -75, -82.6, -93, -115.3, -116.3, -105.8, -85.7, -89.7, -74.1, -91.3, -86.8, -81.8, -101.4, -83.2, -102.1, -118.7, -81.5, -122.9, -112.4, -138, -135, -119.2, -135.4, -138.5, -92.2, -118.1, -118.6, -96.4, -122.1, -116.9, -115.7, -157.1, -99.9, -129, -136.5, -143.9, -151.4, -130.7, -135.7, -129.4, -120.7, -139, -113.2, -125.4, -108.1, -130.6, -118.5, -120.2, -124.5, -92.6, -120.9, -117.4, -115.8, -116.4, -109.9, -117.3, -100.1, -110.7, -114.6, -112.8, -111.3, -118.4, -85.1, -117.4, -141.4, -86.9, -113.4, -127.7, -106.1, -114.4, -131.7, -137.5, -133.8, -99.8, -108.2, -121.7, -132.3, -132.3, -136.1, -136.5, -114.2, -120.9, -119.4, -106, -115.4, -117.5, -129.2, -100.2, -117.8, -102.6, -105.1, -117.7, -111.3, -93.3, -111.9, -109.3, -97.3, -76.8, -92.1, -89.3, -100.7, -69.1, -61.4, -54.1, -84.9, -83.4, -50.4, -57.5, -18.1, -52.3, -56.5, -64.9, -48.8, -49.2, -62.1, -58.1, -37.6, -40.4, -64.3, -50.4, -66.4, -45.2, -39.5, -38.9, -48, -51.5, -45.1, -34.3, -50.2];
const LOW = 2.5, HIGH = 8.5, BAND = [3.7, 7.7], WALL = -40;

const $ = id => document.getElementById(id);
const field = $('field'), curve = $('curve'), input = $('freq');
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const css = getComputedStyle(document.documentElement);
const MINT = css.getPropertyValue('--mint').trim(), CREAM = css.getPropertyValue('--cream').trim();

let dots = [], cx, cy, inner, outer, width, height, ratio;
let freq = +input.value, strength = 1, phase = 0;
const at = f => DB[Math.round((f - LOW) / 0.025)];

function size(canvas) {
  const dpr = Math.min(2, devicePixelRatio || 1);
  canvas.width = Math.round(canvas.clientWidth * dpr);
  canvas.height = Math.round(canvas.clientHeight * dpr);
  return dpr;
}

function layout() {
  ratio = size(field);
  width = field.clientWidth; height = field.clientHeight;
  const wide = innerWidth > 980, reach = Math.min(height, wide ? width * 0.6 : width);
  cx = wide ? width * 0.7 : width / 2; cy = height / 2;
  inner = reach * 0.15; outer = reach * 0.37;
  dots = [];
  const add = (x, y, size, ring) => {
    const dx = x - cx, dy = y - cy, r = Math.hypot(dx, dy) || 1;
    // On wide screens the text sits on the left, so the field fades out under it.
    const fade = wide ? Math.min(1, Math.max(0, (x / width - 0.4) / 0.14)) : 1;
    if (fade) dots.push({ x, y, ux: dx / r, uy: dy / r, r, size, ring, fade });
  };
  const step = wide ? 15 : 12;
  for (let row = 0, y = 0; y < height + step; row++, y += step * 0.866)
    for (let x = row % 2 ? step / 2 : 0; x < width + step; x += step) {
      const r = Math.hypot(x - cx, y - cy);
      if (r > 16 && (r < inner - 4 || r > outer + 6)) add(x, y, 1.5, false);
    }
  // Rings of holes, each a little larger than the one inside it.
  const rings = 9, grow = 1.07, first = (outer - inner) * (grow - 1) / (grow ** rings - 1);
  for (let i = 0, r = inner; i < rings; i++) {
    const pitch = first * grow ** i, mid = r + pitch / 2, n = Math.round(2 * Math.PI * mid / pitch);
    for (let k = 0; k < n; k++) {
      const a = (k + (i % 2) / 2) / n * 2 * Math.PI;
      add(cx + Math.cos(a) * mid, cy + Math.sin(a) * mid, pitch * 0.36, true);
    }
    r += pitch;
  }
}

function drawField() {
  const g = field.getContext('2d');
  g.setTransform(ratio, 0, 0, ratio, 0, 0);
  g.clearRect(0, 0, width, height);
  g.fillStyle = g.strokeStyle = MINT;
  g.lineWidth = 1.3;
  const waves = freq / 5.5 * 2 * Math.PI / 74;
  for (const d of dots) {
    const depth = Math.min(1, Math.max(0, (d.r - inner) / (outer - inner)));
    const amp = strength ** depth, wave = Math.sin(d.r * waves - phase);
    const x = d.x + d.ux * wave * amp * 5, y = d.y + d.uy * wave * amp * 5;
    g.globalAlpha = d.fade * Math.min(1, (d.ring ? 0.42 : 0.2) + 0.75 * amp * Math.max(0, wave));
    g.beginPath();
    g.arc(x, y, d.ring ? d.size : d.size + amp * Math.max(0, wave) * 1.4, 0, 7);
    d.ring ? g.stroke() : g.fill();
  }
  g.globalAlpha = 1;
  g.fillStyle = CREAM;
  g.beginPath(); g.arc(cx, cy, 7, 0, 7); g.fill();
}

function drawCurve() {
  const dpr = size(curve), g = curve.getContext('2d');
  const w = curve.clientWidth, h = curve.clientHeight, pad = 12;    // half the slider thumb
  const X = f => pad + (f - LOW) / (HIGH - LOW) * (w - pad * 2), Y = db => 4 + Math.min(100, -db) / 100 * (h - 8);
  g.scale(dpr, dpr);
  g.fillStyle = 'rgba(169, 217, 181, .13)';
  g.fillRect(X(BAND[0]), 0, X(BAND[1]) - X(BAND[0]), h);
  g.strokeStyle = MINT; g.lineWidth = 1.5; g.lineJoin = 'round';
  g.beginPath();
  DB.forEach((db, i) => g.lineTo(X(LOW + i * 0.025), Y(db)));
  g.stroke();
  g.strokeStyle = g.fillStyle = CREAM;
  g.beginPath(); g.moveTo(X(freq), 0); g.lineTo(X(freq), h); g.stroke();
  g.beginPath(); g.arc(X(freq), Y(at(freq)), 5, 0, 7); g.fill();
}

function tune(f) {
  freq = f;
  const db = at(f), inside = f >= BAND[0] && f <= BAND[1];
  strength = 10 ** (db / 20);
  // Past 7.7 GHz this one test still reads low, but the full check does not cover it.
  const verdict = db > WALL ? 'Gets through' : inside ? 'Blocked' : 'Outside the verified band';
  $('ghz').textContent = `${f.toFixed(2)} GHz`;
  $('verdict').textContent = `${verdict}, ${Math.round(db)} dB`.replace('-', '\u2212');
  input.setAttribute('aria-valuetext', `${f.toFixed(2)} gigahertz. ${verdict}`);
  drawCurve();
}

let last = 0, seen = false, sweep = calm ? 1 : 0;    // sweeps once by itself, then it is yours
function frame(now) {
  if (!seen) { last = 0; return; }
  const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
  last = now;
  phase += dt * 5;
  if (sweep < 1) {
    sweep = Math.min(1, sweep + dt / 4);
    const f = 2.6 + 2.9 * sweep;
    input.value = f;
    tune(+input.value);
  }
  drawField();
  requestAnimationFrame(frame);
}

input.addEventListener('input', () => { sweep = 1; tune(+input.value); if (calm) drawField(); });
new IntersectionObserver(([e]) => {
  if (calm || e.isIntersecting === seen) return;
  seen = e.isIntersecting;
  if (seen) requestAnimationFrame(frame);
}, { threshold: 0.25 }).observe(field);
new ResizeObserver(() => { layout(); drawField(); drawCurve(); }).observe(field);
tune(freq);
