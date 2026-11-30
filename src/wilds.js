const field = new Joint(), stone = ['#636860', '#77786c', '#5e6461', '#908e7b'], grasses = ['#9c885a', '#a39566', '#b39d6e', '#82794e', '#6a6b4c'];
const height = (x, z) => .08 * Math.sin(x * .6 + z * .28) + .075 * Math.cos(z * .78 - x * .26) + Math.min(3.5, Math.max(0, Math.abs(x) - 8) * .24) + Math.max(0, -z - 11) * .11;
/* Uneven triangulation and linked ridgelines produce a continuous alpine basin. */
{
  let vs = [], fs = [], cs = [], nx = 42, nz = 37;
  for (let k = 0; k < nz; k++)for (let i = 0; i < nx; i++) {
    let x = (i - nx / 2) * 1.6 + range(-.4, .4), z = (k - 25) * 1.5 + range(-.4, .4);
    vs.push([x, height(x, z) + range(-.06, .06), z]);
  }
  for (let k = 1; k < nz; k++)for (let i = 1; i < nx; i++) {
    let n = k * nx + i, [x, y, z] = vs[n], trail = Math.abs(x + Math.sin(z * .27) * 2) < 4;
    fs.push([n, n - 1, n - nx], [n - 1, n - nx - 1, n - nx]);
    let col = trail ? '#9b927a' : Math.sin(x * .65 + z * .5) > .1 ? '#8e8966' : '#77795d';
    cs.push(col, tint(col, range(.95, 1.04)));
  }
  geom(field, vs, fs, cs, .06);
}
// A ring of continuous faceted ranges; dark gullies cut through the snow line.
for (let layer = 0; layer < 3; layer++) {
  let N = 140, rows = 7, vs = [], fs = [], cs = [], rng = 50 + layer * 19;
  let h = [];
  for (let i = 0; i < N; i++) {
    let a = i * TAU / N;
    h.push(6 + layer * 3 + Math.pow(Math.abs(Math.sin(5 * a + layer * 2.2)), 3) * 6 + Math.pow(Math.abs(Math.sin(a * 13 + .7 * layer)), 4) * 4 + range(-1.4, 1.4));
  }
  for (let k = 0; k < rows; k++)for (let i = 0; i < N; i++) {
    let a = i * TAU / N + (k - 3) * .007 + range(-.004, .004), t = k / (rows - 1), r = rng + t * 9 + range(-1.5, 1.5);
    vs.push([Math.sin(a) * r, -1 + h[i] * t + (k && k < rows - 1 ? range(-1, 1) : 0), -Math.cos(a) * r]);
  }
  for (let k = 0; k < rows - 1; k++)for (let i = 0; i < N; i++) {
    let a = k * N + i, b = k * N + (i + 1) % N;
    fs.push([a, b, a + N], [b, b + N, a + N]);
    for (let f = 0; f < 2; f++) {
      let snow = (k + range(-.7, .7)) > 2.9 && h[i] > 12 && Math.sin(i * 1.35 + layer) > (k === 5 ? -.92 : -.4);
      cs.push(snow ? '#e1e4d9' : k > 2 ? '#839193' : '#6f8080');
    }
  }
  geom(field, vs, fs, cs, .12);
}
// Only substantial rocks obstruct movement; pebbles are traversable scree.
const obstacles = [];
function boulder(x, z, w, h, d, col) {
  if (h > .38) obstacles.push({x, z, r: (w + d) * .43, top: height(x, z) + h});
  const j = field.joint([x, height(x, z) - .14, z]);
  j.r[1] = range(-3, 3);
  let n = 7, vs = [], fs = [];
  for (let k = 0; k < 3; k++)for (let i = 0; i < n; i++) {
    let a = i * TAU / n + k * .17, r = (k === 2 ? .55 : 1) * range(.81, 1.14);
    vs.push([Math.cos(a) * w * r + k * .065 * w, (k === 2 ? 1 : k * .99) * h * (k === 1 ? .56 : 1) + range(-.08, .09) * h, Math.sin(a) * d * r]);
  }
  vs.push([-.14 * w, h * 1.08, .08 * d]);
  for (let i = 0; i < n; i++) {
    let a = i, b = (i + 1) % n;
    for (let k = 0; k < 2; k++) {
      fs.push([a, a + n, b], [b, a + n, b + n]);
      a += n;
      b += n;
    }
    fs.push([a, b, 3 * n]);
  }
  geom(j, vs, fs, col, .14);
}
for (let i = 0; i < 106; i++) {
  let x = range(-28, 28), z = range(-27, 10);
  if (Math.abs(x) < 8 && z > -9)continue;
  let w = range(.6, 2.8);
  boulder(x, z, w, w * range(.65, 2.8), w * .8, stone[i % 4]);
}
for (let i = 0; i < 175; i++) {
  let x = range(-15, 15), z = range(-15, 10), w = range(.1, .56);
  boulder(x, z, w, w * range(.37, .86), w * range(.5, 1.4), stone[i % 4]);
}
function pine(x, z, h) {
  let y = height(x, z);
  tube(field, [[x, y, z], [x, y + h * .92, z]], [h * .047, .012], '#514e40', 5);
  for (let k = 0; k < 4; k++) {
    let p = [x, y + h * (.15 + .18 * k), z], r = h * (.21 - k * .031);
    tube(field, [p, add(p, [0, h * (.47 - k * .035), 0])], [r, .007], ['#46564b', '#4c5b50', '#546356', '#5d6c5d'][k], 7);
  }
}
for (let i = 0; i < 170; i++) {
  let x = range(-35, 35), z = range(-34, 1);
  if (z < -16 || Math.abs(x) > 13)pine(x, z, range(1.55, 4.7));
}
// Grass tussocks are batched into one mesh rather than thousands of scene nodes.
{
  let vs = [], fs = [], cs = [];
  for (let i = 0; i < 1900; i++) {
    let x = range(-21, 21), z = range(-20, 10);
    if (Math.abs(x + Math.sin(z * .27) * 2) < 3.7 && rand() > .06)continue;
    let y = height(x, z), col = grasses[i % 5], h = range(.09, .42);
    for (let k = 0; k < range(3, 7); k++) {
      let dx = range(-.17, .17), dz = range(-.11, .11), w = range(.018, .045), n = vs.length;
      vs.push([x + dx - w, y - .04, z + dz], [x + dx + w, y - .04, z + dz], [x + dx * 1.7 + .03, y + h * range(.5, 1.3), z + dz * 1.6]);
      fs.push([n, n + 1, n + 2]);
      cs.push(col);
    }
  }
  geom(field, vs, fs, cs, .13);
}
/* Weathered survey standards mark the expedition route. */
for (let [x, z, h] of [[-6.7, -3, 3.15], [8.5, -8, 3.7], [-11, -15, 4.4]]) {
  let y = height(x, z);
  tube(field, [[x, y, z], [x + .12, y + h, z]], [.09, .046], '#625645', 6);
  tube(field, [[x - .76, y + h - .13, z], [x + .23, y + h - .11, z]], [.045, .05], bone, 5);
  let vs = [[-.71, -.14], [-.02, -.14], [-.6, -.67], [.03, -.7], [-.46, -1.61], [-.18, -1.29], [.08, -1.46]].map(([a, b]) => [x + a, y + h + b, z + .14 * Math.sin(b * 4)]);
  geom(field, vs, [[0, 1, 2], [1, 3, 2], [2, 3, 4], [3, 5, 4], [3, 6, 5]], '#995536');
  geom(field, [[x - .53, y + h - .42, z + .02], [x - .28, y + h - .83, z + .09], [x - .12, y + h - .42, z + .02]], [[0, 1, 2]], '#c1aa7f');
}
const fauna = [];
for (let i = 0; i < 3; i++) {
  let f = new Joint([i * 2.3 - 8, .1, -9 - i * 1.2]);
  oval(f, [0, .49, 0], [.24, .31, .54], '#93806a', 8, 4);
  tube(f, [[0, .59, .31], [0, .92, .51], [0, .95, .71]], [.18, .13, .12], '#84755e', 6);
  for (let s of [-1, 1]) {
    spike(f, [s * .07, 1, .51], [s * .2, 1.24, .42], .08, keel);
    for (let z of [-.32, .34])tube(f, [[s * .15, .43, z], [s * .18, .02, z + .03]], [.066, .034], black, 5);
  }
  fauna.push(f);
}
const skySeed = Array.from({length: 95}, () => [rand(), rand() * .62, range(.05, .28), range(.008, .06), range(.1, .33)]);
function sky(ctx) {
  let g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#768e99');
  g.addColorStop(.33, '#c1ccc7');
  g.addColorStop(.55, '#ded9bf');
  g.addColorStop(1, '#857d67');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  for (let [x, y, w, h, a] of skySeed) {
    ctx.save();
    ctx.translate(x * W, y * H);
    ctx.scale(W * w, H * h);
    let grad = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    grad.addColorStop(0, `rgba(242,235,212,${a})`);
    grad.addColorStop(1, 'rgba(242,235,212,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(-1, -1, 2, 2);
    ctx.restore();
  }
  let sunGlow = ctx.createRadialGradient(W * .76, H * .21, 0, W * .76, H * .21, W * .39);
  sunGlow.addColorStop(0, 'rgba(255,232,185,.48)');
  sunGlow.addColorStop(1, 'rgba(255,233,190,0)');
  ctx.fillStyle = sunGlow;
  ctx.fillRect(0, 0, W, H);
}
