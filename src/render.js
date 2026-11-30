const $ = id => document.getElementById(id);
let canvas = $('world'), stage = $('stage'), gpu = null;
const fx = document.createElement('canvas');
fx.id = 'effects';
fx.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none';
canvas.after(fx);
let ctx = fx.getContext('2d'), back = document.createElement('canvas'), ctxWorld = null, lastRender = -1, slowFrames = 0, quality = 1;
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
function fallback() {
  if (canvas.getContext('2d') === null) {
    let c = document.createElement('canvas');
    c.id = 'world';
    c.setAttribute('aria-label', canvas.getAttribute('aria-label'));
    canvas.replaceWith(c);
    canvas = c;
  }
  gpu = null;
  ctxWorld = canvas.getContext('2d');
}
try {
  gpu = createGPU(canvas);
} catch (err) {
  console.warn('Switching to software landscape renderer:', err.message);
}
if (!gpu)fallback();
canvas.addEventListener('webglcontextlost', e => {
  e.preventDefault();
  gpu = null;
  fallback();
  resize();
  bindPointer();
  notify('Software renderer enabled');
});
function resize() {
  const r = stage.getBoundingClientRect();
  W = Math.max(1, r.width);
  H = Math.max(1, r.height);
  dpr = Math.min(devicePixelRatio || 1, gpu ? 1.7 : 1.18) * quality;
  for (let c of [canvas, fx, back]) {
    c.width = Math.max(1, Math.round(W * dpr));
    c.height = Math.max(1, Math.round(H * dpr));
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctxWorld?.setTransform(dpr, 0, 0, dpr, 0, 0);
  optics();
}
function cameraStep(dt) {
  let x = (hunter.p[0] + 2.25) * .78 + (dragon.p[0] - .9) * .22 + (W / H < 1 ? .45 : 0), z = (hunter.p[2] - 4.1) * .79 + (dragon.p[2] + .8) * .21;
  let y = 2.35 + height(x, z) * .45 - (g.engaged ? .25 : 0);
  if (g.lock && enemy.hp > 0) {
    let a = toward(dragon.p, hunter.p);
    g.view += angle(g.view, a) * Math.min(1, dt * 2.8);
  }
  let dst = [x, y, z], pos = [x + Math.sin(g.view) * 13.6 * g.zoom, y + 1.35 + g.pitch, z + Math.cos(g.view) * 13.6 * g.zoom], k = Math.min(1, dt * 8);
  // Raise the orbit above intervening outcrops instead of clipping through them.
  const dx = pos[0] - x, dz = pos[2] - z, d2 = dx * dx + dz * dz;
  for (const {x: ox, z: oz, r, top} of obstacles) {
    const f = ((ox - x) * dx + (oz - z) * dz) / d2;
    if (f < .25 || f > 1.05 || Math.hypot(x + f * dx - ox, z + f * dz - oz) > r + .18)continue;
    pos[1] = Math.max(pos[1], Math.min(y + 8, y + (top + .32 - y) / f));
  }
  camera.target = lerp3(camera.target, dst, k);
  camera.p = lerp3(camera.p, pos, k);
  optics();
}
function pose() {
  let t = g.time, breathe = Math.sin(t * 1.64), walk = enemy.ai === 'track' && planar(dragon.p, hunter.p) > 3.4 ? 1 : 0, fallen = enemy.hp <= 0 ? Math.min(1, enemy.t * 1.3) : 0, stun = enemy.ai === 'stagger', roar = enemy.ai === 'roar' || enemy.ai === 'flare', tired = enemy.ai === 'rest', tells = ['bite', 'sweep', 'lunge', 'flare'].includes(enemy.ai), wind = tells ? clamp(1 - enemy.t / enemy.warning, 0, 1) : 0;
  dragon.p[1] = height(dragon.p[0], dragon.p[2]) + (enemy.lift || 0);
  body.p[1] = breathe * (fallen ? .005 : .055) + Math.abs(Math.sin(t * 5)) * .05 * walk - fallen * .54 - (tired ? .2 : 0) - wind * .16;
  body.r = V(enemy.ai === 'dive' ? .29 : stun ? .12 * Math.sin(t * 10) : roar ? -.08 : 0, 0, fallen * 1.02);
  neck.r = V(.06 + breathe * .026 + fallen * .3 + (tired ? .44 : 0) - (roar ? .37 : 0) - wind * .21, Math.sin(t * .57) * .10, 0);
  jaw.r[0] = .20 + .055 * breathe + (roar ? .43 : 0) + (enemy.ai === 'strike' ? .35 : 0) + (tired ? .26 : 0);
  skull.r[2] = Math.sin(t * .41) * .048;
  tail.r[1] = Math.sin(t * 1.1) * .13 + (enemy.ai === 'sweep' ? .4 * wind : 0);
  wings.forEach((w, i) => {
    let s = i ? 1 : -1;
    w.r[2] = s * (breathe * .037 + (roar ? .16 : 0) - fallen * .46 - (tired ? .2 : 0));
    if (enemy.ai === 'ascend') w.r[2] += s * Math.sin(t * 14) * .46;
    if (enemy.ai === 'dive') w.r[2] += s * .24;
    w.r[0] = .02 * Math.sin(t * 1.6) - wind * .1;
    w.r[1] = (i ? -.045 : 1.13) + s * .029 * Math.sin(t * 1.1);
  });
  legs.forEach((l, i) => {
    l.r[0] = Math.sin(t * 4.9 + i * 2.6) * .22 * walk + fallen * .74 + wind * .13;
    l.r[2] = Math.sin(t * 1.64 + i) * .013;
  });
  hunter.p[1] = height(hunter.p[0], hunter.p[2]);
  let a = g.act, f = a ? clamp(a.t / a.d, 0, 1) : 0, roll = a?.kind === 'dodge', swing = a?.kind === 'attack', bend = ['carve', 'item', 'gather'].includes(a?.kind);
  torso.r = V(bend ? .45 : 0, 0, 0);
  hunter.r[0] = roll ? f * TAU : 0;
  torso.p[1] = .94 + Math.abs(Math.sin(g.steps)) * .066 * g.walk + Math.sin(t * 2) * .012 - (bend ? .23 : 0) - (roll ? .28 * Math.sin(f * Math.PI) : 0);
  boots.forEach((l, i) => l.r[0] = Math.sin(g.steps + i * Math.PI) * .62 * g.walk + (bend ? .27 : 0));
  shoulders[0].r = V(Math.sin(g.steps) * .39 * g.walk - (bend ? .5 : 0), 0, .05);
  shoulders[1].r = V(.1 - .18 * Math.sin(g.steps) * g.walk, 0, -.04);
  weapon.r = V(-.32, 0, -.63);
  if (swing) {
    let prep = clamp(f / a.wind, 0, 1), cut = clamp((f - a.wind) / .33, 0, 1), recovery = clamp((f - a.wind - .33) / (1 - a.wind - .33), 0, 1), side = a.combo % 2 ? 1 : -1;
    torso.r[1] = side * (.52 * prep - 1.25 * cut) * (1 - recovery);
    shoulders[1].r = V(-.53 * prep + .73 * cut, -side * (.65 * prep - 1.47 * cut), -.35 - .3 * Math.sin(Math.PI * f));
    weapon.r = a.type === 'heavy' ? V(-1.29 * prep + 3.1 * cut * (1 - recovery), .26, -.4) : V(.98 * prep, side * (-1.3 + 2.35 * cut), -.71 - .62 * Math.sin(f * Math.PI));
    shoulders[0].r[0] = -.68 * Math.sin(f * Math.PI);
  }
  if (g.guard) {
    torso.r[1] = -.56;
    shoulders[1].r[0] = -.73;
    weapon.r = V(-.52, .23, 1.1);
  }
  if (a?.kind === 'hurt')torso.r[0] = -.32 * Math.sin(f * Math.PI);
  cape.r[0] = Math.sin(t * 2.4) * .047 + g.walk * .11;
  if (g.mode === 'down')torso.r[2] = 1.18;
  severed.show = !!g.tailDrop && !g.tailCarved;
  if (severed.show) {
    severed.p = g.tailDrop.slice();
    severed.r[1] = -.7;
  }
  fauna.forEach((f, i) => {
    let z = -8.8 - i * 1.24 - (g.engaged ? Math.min(5, g.peak * .33) : 0), x = -7.9 + i * 2.4 + Math.sin(t * .17 + i) * 1.8;
    f.p = [x, height(x, z) + Math.abs(Math.sin(t * 3 + i)) * .035, z];
    f.r[1] = Math.cos(t * .17 + i) > 0 ? 1.39 : -1.63;
    f.r[0] = .07 * Math.sin(t * 1.7 + i);
  });
}
let rasterFrame;
function software() {
  rasterFrame ||= createRaster();
  rasterFrame();
}
// Archive plates use the actual rig rather than a separate illustration asset.
function specimenPlate(c) {
  const saved = {W, H, camera}, p = dragon.p, rot = dragon.r;
  try {
    W = c.width;
    H = c.height;
    camera = {p: [0, 3.4, 11.7], target: [0, 2.56, 0]};
    dragon.p = [0, 0, 0];
    dragon.r = [0, -1.18, 0];
    optics();
    const list = [];
    collect(dragon, list);
    drawList(c.getContext('2d'), list, true);
  } finally {
    W = saved.W;
    H = saved.H;
    camera = saved.camera;
    dragon.p = p;
    dragon.r = rot;
    optics();
  }
}
// Overlay effects use the same camera projection as the meshes, also in software mode.
function effects(t) {
  ctx.clearRect(0, 0, W, H);
  drawLandingMark(ctx);
  let birds = 7;
  ctx.lineWidth = 1.1;
  for (let i = 0; i < birds; i++) {
    let p = [-15 + i * 1.74 + Math.sin(t * .09 + i * .36) * 3, 8.6 + i * .165 + Math.sin(t * .69 + i) * .17, -31 - i * 1.05], q = eye(p);
    if (q[2] <= 0)continue;
    let [x, y] = toScreen(q), s = clamp(focal / q[2] * .19, 2, 7);
    ctx.strokeStyle = '#455553b0';
    ctx.beginPath();
    ctx.moveTo(x - s, y - s * .44);
    ctx.quadraticCurveTo(x - s * .33, y - .6, x, y + s * .21);
    ctx.quadraticCurveTo(x + s * .3, y - 1.45, x + s, y - s * (.38 + .14 * Math.sin(t * 4 + i)));
    ctx.stroke();
  }
  if (g.shock) {
    let p = g.shock.p, r = g.shock.r * (1 - g.shock.t / .6);
    ctx.strokeStyle = `rgba(224,187,134,${g.shock.t*.8})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (let i = 0; i <= 45; i++) {
      let a = i * TAU / 45, q = project(add(p, [r * Math.cos(a), .08, r * Math.sin(a)]));
      if (!i)ctx.moveTo(...q); else ctx.lineTo(...q);
    }
    ctx.stroke();
  }
  if (g.trace.length > 1) {
    ctx.lineJoin = 'round';
    for (let i = 1; i < g.trace.length; i++) {
      let a = project(g.trace[i - 1].p), b = project(g.trace[i].p);
      ctx.strokeStyle = `rgba(255,222,155,${g.trace[i].t*5})`;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(...a);
      ctx.lineTo(...b);
      ctx.stroke();
    }
  }
  for (let f of g.fire) {
    let q = eye(f.p);
    if (q[2] < .1)continue;
    let [x, y] = toScreen(q), r = focal / q[2] * .34, grad = ctx.createRadialGradient(x, y, 0, x, y, r);
    grad.addColorStop(0, '#fff5b8');
    grad.addColorStop(.3, '#fbb454');
    grad.addColorStop(.68, '#e47534ac');
    grad.addColorStop(1, '#c8572000');
    ctx.fillStyle = grad;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  for (let p of g.particles) {
    let q = eye(p.p);
    if (q[2] <= .1)continue;
    let [x, y] = toScreen(q), r = focal / q[2] * p.size;
    ctx.globalAlpha = p.life / p.max;
    if (p.kind === 'spark') {
      ctx.strokeStyle = p.life > p.max * .6 ? '#fff4bf' : '#ffac50';
      ctx.lineWidth = Math.max(1, r * .8);
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(...project(add(p.p, mul(p.v, .035))));
      ctx.stroke();
    } else {
      ctx.fillStyle = '#caba97';
      ctx.beginPath();
      ctx.arc(x, y, r * (1.6 - p.life / p.max), 0, TAU);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
  for (let n of g.numbers) {
    let [x, y] = project(n.p);
    ctx.font = 'bold 22px Arial';
    ctx.textAlign = 'center';
    ctx.globalAlpha = clamp(n.t * 4, 0, 1);
    ctx.strokeStyle = '#37382b';
    ctx.lineWidth = 3;
    ctx.strokeText(n.d, x, y);
    ctx.fillStyle = n.weak ? '#ffd586' : '#f6f1df';
    ctx.fillText(n.d, x, y);
  }
  ctx.globalAlpha = 1;
  if (enemy.hp > 0 && (g.lock || g.engaged)) {
    let pos = at(dragon, [0, 3.95, .95]), q = eye(pos);
    if (q[2] > 0) {
      let [x, y] = toScreen(q), w = 72, pct = enemy.hp / enemy.max;
      ctx.fillStyle = '#252924b8';
      ctx.fillRect(x - w / 2 - 2, y - 2, w + 4, 7);
      ctx.fillStyle = enemy.fury ? '#ed985f' : '#d8b478';
      ctx.fillRect(x - w / 2, y, w * pct, 3);
      let label = ['sweep', 'flare', 'bite', 'lunge'].includes(enemy.ai) ? enemy.ai.toUpperCase() + '  !' : g.lock ? 'TARGET LOCK' : enemy.ai === 'rest' ? 'EXHAUSTED' : '';
      if (label) {
        ctx.textAlign = 'center';
        ctx.font = 'bold 10px monospace';
        ctx.fillStyle = '#fff2ce';
        ctx.shadowColor = '#292c25';
        ctx.shadowBlur = 3;
        ctx.fillText(label, x, y - 6);
        ctx.shadowBlur = 0;
      }
    }
  }
  if (!reduced) {
    ctx.fillStyle = '#f1dfae';
    for (let i = 0; i < 22; i++) {
      let v = i * 19.087, x = ((i * 133.79 + t * (8 + Math.sin(v) * 3)) % (W + 40)) - 20, y = H * (.27 + .76 * (.5 + .5 * Math.sin(v + t * .048))) + Math.sin(t * .65 + i) * 8;
      ctx.globalAlpha = .16 + .27 * (.5 + .5 * Math.sin(v + t * .6));
      ctx.fillRect(x, y, i % 3 === 0 ? 2 : 1, i % 3 === 0 ? 1.5 : 1);
    }
  }
  ctx.globalAlpha = 1;
  if (g.invul > .55 && g.act?.kind === 'hurt') {
    let grad = ctx.createRadialGradient(W / 2, H / 2, H * .23, W / 2, H / 2, W * .63);
    grad.addColorStop(0, '#b92e2300');
    grad.addColorStop(1, '#aa342f6b');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);
  }
}
const mapBase = document.createElement('canvas');
mapBase.width = mapBase.height = 184;
function prepareMap() {
  const c = mapBase.getContext('2d'), n = 184;
  c.fillStyle = '#434d41';
  c.fillRect(0, 0, n, n);
  function mheight(x, y) {
    return Math.sin(x * .039 + Math.cos(y * .041) * 1.4) + .7 * Math.cos(y * .047 + x * .007) + .32 * Math.cos(x * .084 + y * .035) + .16 * Math.sin(x * .11 + y * .078);
  }
  for (let y = 0; y < n; y += 2)for (let x = 0; x < n; x += 2) {
    let h = mheight(x, y), k = Math.floor((h + 2.3) * 4.4), v = 54 + k * 1.6 + (rand() - .5) * 5;
    c.fillStyle = `rgb(${v},${v+9},${v-1})`;
    c.fillRect(x, y, 2, 2);
    if (Math.floor((mheight(x + 2, y) + 2.3) * 4.4) !== k || Math.floor((mheight(x, y + 2) + 2.3) * 4.4) !== k) {
      c.fillStyle = '#b7b79a59';
      c.fillRect(x, y, 1.2, 1.2);
    }
  }
  c.lineWidth = 4;
  c.strokeStyle = '#94a69d94';
  c.beginPath();
  c.moveTo(0, 48);
  c.bezierCurveTo(49, 69, 80, 13, 132, 39);
  c.quadraticCurveTo(166, 55, 190, 23);
  c.stroke();
  c.lineWidth = 1.1;
  c.strokeStyle = '#dfca97a8';
  c.setLineDash([4, 4]);
  c.beginPath();
  c.moveTo(74, 184);
  c.bezierCurveTo(82, 149, 53, 136, 86, 97);
  c.bezierCurveTo(108, 73, 134, 64, 123, 0);
  c.stroke();
  c.setLineDash([]);
}
function mapDraw(c, size = 184) {
  const m = c.getContext('2d');
  m.save();
  m.scale(size / 184, size / 184);
  m.drawImage(mapBase, 0, 0);
  let coords = p => [92 + p[0] * 4.8, 92 + p[2] * 4.8];
  let [x, y] = coords(hunter.p);
  m.save();
  m.translate(x, y);
  m.rotate(-hunter.r[1] + Math.PI);
  m.fillStyle = '#d5dbb921';
  m.beginPath();
  m.moveTo(0, 0);
  m.arc(0, 0, 34, -2.15, -.99);
  m.fill();
  m.beginPath();
  m.moveTo(0, -7);
  m.lineTo(5, 6);
  m.lineTo(0, 3.7);
  m.lineTo(-5, 6);
  m.closePath();
  m.fillStyle = '#f2ebc4';
  m.strokeStyle = '#293329';
  m.lineWidth = 1.6;
  m.fill();
  m.stroke();
  m.restore();
  if (enemy.hp > 0) {
    [x, y] = coords(dragon.p);
    m.save();
    m.translate(x, y);
    m.rotate(-dragon.r[1]);
    m.fillStyle = enemy.fury ? '#f0a263' : '#d7966c';
    m.strokeStyle = '#433c2d';
    m.beginPath();
    for (let [a, b] of [[0, 6], [-5, 4], [-8, -4], [-3, -2], [-1, -7], [2, -3], [6, -6], [4, 1], [0, 6]])m.lineTo(a, b);
    m.fill();
    m.stroke();
    m.restore();
  }
  for (let n of deposits) {
    if (!n.model.show)continue;
    let [a, b] = coords(n.p);
    m.fillStyle = n.type === 'ore' ? '#a5bdba' : '#b7c69c';
    m.fillRect(a - 1.5, b - 1.5, 3, 3);
  }
  for (let f of fauna) {
    m.fillStyle = '#c2c4a1';
    let [a, b] = coords(f.p);
    m.fillRect(a, b, 2, 2);
  }
  m.restore();
}
