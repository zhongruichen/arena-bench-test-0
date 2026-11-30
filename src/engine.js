/* CPU triangle renderer: joint transforms are resolved once per mesh. No external runtime. */
const TAU = Math.PI * 2, clamp = (n, a, b) => Math.max(a, Math.min(b, n)), mix = (a, b, t) => a + (b - a) * t;
let seed = 910731;
function rand() {
  seed = (Math.imul(seed, 1664525) + 1013904223)>>>0;
  return seed / 4294967296;
}
const range = (a, b) => mix(a, b, rand());
const V = (x = 0, y = 0, z = 0) => [x, y, z], add = (a, b) => a.map((v, i) => v + b[i]), sub = (a, b) => a.map((v, i) => v - b[i]), mul = (a, s) => a.map(v => v * s), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], len = a => Math.hypot(...a), unit = a => mul(a, 1 / (len(a) || 1)), lerp3 = (a, b, t) => a.map((v, i) => mix(v, b[i], t));
const rgb = s => [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16));
function tint(s, f) {
  return '#' + rgb(s).map(v => clamp(Math.round(v * f), 0, 255).toString(16).padStart(2, '0')).join('');
}
class Joint {
  constructor(p = V()) {
    this.p = p;
    this.r = V();
    this.children = [];
    this.meshes = [];
    this.show = true;
  }
  joint(p) {
    const j = new Joint(p);
    this.children.push(j);
    return j;
  }
}
function geom(j, vs, faces, col, noise = .08) {
  let colors = Array.isArray(col) ? col : null;
  j.meshes.push({vs, fs: faces.map((f, i) => [...f, rgb(tint(colors ? colors[i % colors.length] : col, 1 + range(-noise, noise)))])});
}
function oval(j, p, sz, col, n = 10, k = 6, tw = .18) {
  let vs = [], fs = [];
  for (let i = 0; i <= k; i++) {
    let phi = Math.PI * i / k;
    for (let m = 0; m < n; m++) {
      let a = TAU * (m + (i % 2) * tw) / n;
      vs.push(add(p, [sz[0] * Math.sin(phi) * Math.cos(a), sz[1] * Math.cos(phi), sz[2] * Math.sin(phi) * Math.sin(a)]));
    }
  }
  for (let i = 0; i < k; i++)for (let m = 0; m < n; m++) {
    let a = i * n + m, b = i * n + (m + 1) % n;
    if (i)fs.push([a, b, a + n]);
    if (i < k - 1)fs.push([b, b + n, a + n]);
  }
  geom(j, vs, fs, col);
}
function tube(j, pts, rs, col, n = 7) {
  const vs = [], fs = [];
  let ref = Math.abs(unit(sub(pts[1], pts[0]))[1]) > .85 ? [0, 0, 1] : [0, 1, 0];
  for (let i = 0; i < pts.length; i++) {
    let d = unit(sub(pts[Math.min(i + 1, pts.length - 1)], pts[Math.max(0, i - 1)])), u = unit(cross(d, ref)), v = cross(u, d), r = rs[i];
    for (let m = 0; m < n; m++) {
      let a = m * TAU / n;
      vs.push(add(pts[i], add(mul(u, Math.cos(a) * (Array.isArray(r) ? r[0] : r)), mul(v, Math.sin(a) * (Array.isArray(r) ? r[1] : r)))));
    }
    if (i)for (let m = 0; m < n; m++) {
      let a = (i - 1) * n + m, b = (i - 1) * n + (m + 1) % n;
      fs.push([a, a + n, b], [b, a + n, b + n]);
    }
  }
  for (let i = 1; i < n - 1; i++)fs.push([0, i, i + 1], [(pts.length - 1) * n, (pts.length - 1) * n + i + 1, (pts.length - 1) * n + i]);
  geom(j, vs, fs, col);
}
const spike = (j, a, b, r, c) => tube(j, [a, b], [r, .006], c, 5);
function box(j, p, s, c) {
  let v = [];
  for (let y of [-1, 1])for (let z of [-1, 1])for (let x of [-1, 1])v.push(add(p, [x * s[0], y * s[1], z * s[2]]));
  geom(j, v, [[0, 1, 2], [1, 3, 2], [4, 6, 5], [5, 6, 7], [0, 4, 1], [1, 4, 5], [2, 3, 6], [3, 7, 6], [0, 2, 4], [2, 6, 4], [1, 5, 3], [3, 5, 7]], c);
}
function matrix(r) {
  let [x, y, z] = r, a = Math.cos(x), b = Math.sin(x), c = Math.cos(y), d = Math.sin(y), e = Math.cos(z), f = Math.sin(z);
  return [c * e, d * b * e - a * f, a * d * e + b * f, c * f, d * b * f + a * e, a * d * f - b * e, -d, c * b, c * a];
}
const mv = (m, v) => [m[0] * v[0] + m[1] * v[1] + m[2] * v[2], m[3] * v[0] + m[4] * v[1] + m[5] * v[2], m[6] * v[0] + m[7] * v[1] + m[8] * v[2]], ident = [1, 0, 0, 0, 1, 0, 0, 0, 1];
function mm(a, b) {
  let m = [];
  for (let i = 0; i < 9; i++) {
    let k = i % 3, j = i - k;
    m[i] = a[j] * b[k] + a[j + 1] * b[k + 3] + a[j + 2] * b[k + 6];
  }
  return m;
}
let camera = {p: V(0, 3.7, 13.6), target: V(0, 2.35, 0)}, right, up, front, focal, W, H, dpr;
const sun = unit([-.45, .85, -.35]);
function optics() {
  front = unit(sub(camera.target, camera.p));
  right = unit(cross(front, [0, 1, 0]));
  up = cross(right, front);
  focal = Math.min(H * 1.28, W * (W / H < .92 ? 1.29 : 1.04));
}
function eye(v) {
  let a = sub(v, camera.p);
  return [dot(a, right), dot(a, up), dot(a, front)];
}
function toScreen(v) {
  return [W * .5 + v[0] * focal / v[2], H * .5 - v[1] * focal / v[2]];
}
const project = v => toScreen(eye(v));
function collect(j, list, par = ident, pos = V()) {
  if (!j.show)return;
  let m = mm(par, matrix(j.r)), p = add(pos, mv(par, j.p));
  j.wp = p;
  j.wm = m;
  for (const mesh of j.meshes) {
    const w = mesh.vs.map(v => add(p, mv(m, v))), q = w.map(eye), s = q.map(toScreen);
    for (const [ia, ib, ic, col] of mesh.fs) {
      let a = q[ia], b = q[ib], c = q[ic];
      if (Math.min(a[2], b[2], c[2]) < .22)continue;
      let x = s[ia], y = s[ib], z = s[ic];
      if (Math.max(x[0], y[0], z[0]) < 0 || Math.min(x[0], y[0], z[0]) > W || Math.max(x[1], y[1], z[1]) < 0 || Math.min(x[1], y[1], z[1]) > H)continue;
      let n = unit(cross(sub(w[ib], w[ia]), sub(w[ic], w[ia])));
      if (dot(n, sub(camera.p, w[ia])) < 0)n = mul(n, -1);
      let light = .54 + .52 * Math.max(0, dot(n, sun)) + .15 * Math.max(n[1], 0), d = (a[2] + b[2] + c[2]) / 3, fog = clamp(1 - Math.exp(-Math.max(0, d - 13) * .016), 0, .95), color = col.map((v, i) => Math.round(mix(v * light, [174, 187, 186][i], fog)));
      list.push([d, x, y, z, `rgb(${color})`]);
    }
  }
  for (const child of j.children)collect(child, list, m, p);
}
function drawList(ctx, list, seams = false) {
  list.sort((a, b) => b[0] - a[0]);
  ctx.lineJoin = 'round';
  ctx.lineWidth = .48;
  for (const [, a, b, c, color] of list) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(...a);
    ctx.lineTo(...b);
    ctx.lineTo(...c);
    ctx.closePath();
    ctx.fill();
    if (seams) {
      ctx.strokeStyle = color;
      ctx.stroke();
    }
  }
}
