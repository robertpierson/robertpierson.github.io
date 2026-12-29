// Neuroevolution with no libraries and no DOM: sixty tiny networks learn to fly
// between bars. Adapted from github.com/robertpierson/AICLubDemo (flappy).
// `node check.js` proves it still learns.

export const H = 440, R = 8, POP = 60;
export const BAR_W = 58, GAP = 122, SPACING = 235, FIRST = 460, SPEED = 2.6;
export const CAP = 30;              // clearing this many bars counts as solved
const GRAVITY = 0.42, FLAP = -6.4, MAX_VY = 11;
const IN = 5, HID = 8;
const ELITES = 12, MUT_RATE = 0.09, MUT_SIZE = 0.45;

const rand = () => Math.random();
const randn = () => Math.sqrt(-2 * Math.log(1 - rand())) * Math.cos(2 * Math.PI * rand());
const fill = n => Array.from({ length: n }, () => randn() * 0.8);

const newBrain = () => ({ w1: fill(IN * HID), b1: fill(HID), w2: fill(HID), b2: fill(1), h: Array(HID).fill(0), out: 0 });

function think(b, x) {
  let out = b.b2[0];
  for (let j = 0; j < HID; j++) {
    let s = b.b1[j];
    for (let i = 0; i < IN; i++) s += x[i] * b.w1[j * IN + i];
    b.h[j] = Math.tanh(s);
    out += b.h[j] * b.w2[j];
  }
  return (b.out = 1 / (1 + Math.exp(-out)));
}

function breed(a, b) {
  const kid = newBrain();
  for (const k of ['w1', 'b1', 'w2', 'b2'])
    for (let i = 0; i < kid[k].length; i++) {
      kid[k][i] = rand() < 0.5 ? a[k][i] : b[k][i];
      if (rand() < MUT_RATE) kid[k][i] += randn() * MUT_SIZE;
    }
  return kid;
}

const flyer = brain => ({ brain, y: H / 2, vy: 0, alive: true, score: 0, fitness: 0, path: [H / 2] });

export class World {
  constructor() { this.restart(); }

  // `narrow` makes every gap that many units tighter than the one before it.
  restart(narrow = 0) {
    this.narrow = narrow;
    this.gen = 1;
    this.history = [];               // one { best, mean } per finished generation
    this.begin(Array.from({ length: POP }, newBrain));
  }

  begin(brains) {
    this.t = 0;
    this.gaps = [];
    this.player = null;
    this.flock = brains.map(flyer);
  }

  // Same brains, fresh course, plus one human who has not taken off yet.
  challenge() {
    this.begin(this.flock.map(f => f.brain));
    this.player = flyer(null);
  }

  flap() { if (this.player?.alive) this.player.vy = FLAP; }

  gap(i) { return Math.max(76, GAP - i * this.narrow); }
  barX(i) { return FIRST + i * SPACING; }
  gapY(i) {
    while (this.gaps.length <= i) this.gaps.push(100 + rand() * (H - 200));
    return this.gaps[i];
  }

  get flying() { return this.flock.reduce((n, f) => n + f.alive, 0); }
  get leader() { return this.flock.find(f => f.alive) ?? null; }
  get best() { return Math.max(...this.flock.map(f => f.score)); }
  get over() { return !this.player?.alive && (this.flying === 0 || this.best >= CAP); }

  step() {
    this.t++;
    const x = this.t * SPEED;
    const i = Math.max(0, Math.ceil((x - R - BAR_W - FIRST) / SPACING)); // next bar not yet cleared
    const left = this.barX(i), mid = this.gapY(i), top = mid - this.gap(i) / 2, bottom = mid + this.gap(i) / 2;
    const inBar = x + R > left && x - R < left + BAR_W;

    for (const f of this.player ? [...this.flock, this.player] : this.flock) {
      if (!f.alive) continue;
      f.score = i;
      if (f.brain && think(f.brain, [f.y / H, f.vy / MAX_VY, (left - x) / 480, (top - f.y) / H, (bottom - f.y) / H]) > 0.5) f.vy = FLAP;
      f.vy = Math.min(MAX_VY, f.vy + GRAVITY);
      f.y += f.vy;
      f.path.push(f.y);
      f.fitness = this.t + i * 120;
      if (f.y < R || f.y > H - R || (inBar && (f.y - R < top || f.y + R > bottom))) f.alive = false;
    }
  }

  // The best dozen survive as parents; the champion is carried over unchanged.
  evolve() {
    const scores = this.flock.map(f => f.score);
    this.history.push({ best: Math.max(...scores), mean: scores.reduce((a, b) => a + b) / POP });
    const parents = [...this.flock].sort((a, b) => b.fitness - a.fitness).slice(0, ELITES).map(f => f.brain);
    const pick = () => parents[Math.floor(rand() * ELITES)];
    this.gen++;
    this.begin([parents[0], ...Array.from({ length: POP - 1 }, () => breed(pick(), pick()))]);
  }
}
