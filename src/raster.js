/* Depth-buffered software backend. Static color and reciprocal depth are cached
   together: a hunter can pass behind a boulder without being drawn on top of it.
   Mesh topology and normals are compiled once; no per-face Canvas path calls. */
function createRaster() {
  const scratch = document.createElement('canvas'), c = scratch.getContext('2d', {alpha: false, willReadFrequently: true});
  let iw = 0, ih = 0, sx = 1, sy = 1, image, rgba, depth, terrainColor, terrainDepth, last = '', lastBack = '', staticScene;
  const models = new WeakMap();
  function compile(j) {
    let points = [], indices = [], colors = [], normals = [];
    for (const mesh of j.meshes) {
      let start = points.length / 3;
      for (let p of mesh.vs)points.push(...p);
      for (const [a, b, d, color] of mesh.fs) {
        let n = unit(cross(sub(mesh.vs[b], mesh.vs[a]), sub(mesh.vs[d], mesh.vs[a])));
        indices.push(a + start, b + start, d + start);
        normals.push(...n);
        colors.push(...color);
      }
    }
    const m = {p: new Float32Array(points), i: new Uint32Array(indices), c: new Uint8Array(colors), n: new Float32Array(normals), q: new Float32Array(points.length)};
    models.set(j, m);
    return m;
  }
  function flattenStatic() {
    const batches = [];
    function visit(j, par = ident, pos = V()) {
      let rot = mm(par, matrix(j.r)), p = add(pos, mv(par, j.p));
      for (let mesh of j.meshes) {
        let min = [Infinity, Infinity, Infinity], max = mul(min, -1), vs = mesh.vs.map(v => add(p, mv(rot, v)));
        for (let v of vs)for (let k = 0; k < 3; k++) {
          min[k] = Math.min(min[k], v[k]);
          max[k] = Math.max(max[k], v[k]);
        }
        let proxy = {meshes: [{vs, fs: mesh.fs}]};
        batches.push({m: compile(proxy), center: mul(add(min, max), .5), r: len(sub(max, min)) * .5});
      }
      for (let child of j.children)visit(child, rot, p);
    }
    visit(field);
    return batches;
  }
  // Edge functions are incremental across each scanline. Perspective reciprocal
  // depth is affine in screen space, unlike ordinary camera-space distance.
  function triangle(ax, ay, az, bx, by, bz, cx, cy, cz, col) {
    let den = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy);
    if (Math.abs(den) < .035)return;
    let x0 = Math.max(0, Math.ceil(Math.min(ax, bx, cx) - .5)), x1 = Math.min(iw - 1, Math.floor(Math.max(ax, bx, cx) - .5));
    let y0 = Math.max(0, Math.ceil(Math.min(ay, by, cy) - .5)), y1 = Math.min(ih - 1, Math.floor(Math.max(ay, by, cy) - .5));
    if (x0 > x1 || y0 > y1)return;
    let ux = (by - cy) / den, uy = (cx - bx) / den, vx = (cy - ay) / den, vy = (ax - cx) / den;
    let u0 = (x0 + .5 - cx) * ux + (y0 + .5 - cy) * uy, v0 = (x0 + .5 - cx) * vx + (y0 + .5 - cy) * vy, dz = (az - cz) * ux + (bz - cz) * vx;
    for (let y = y0; y <= y1; y++, u0 += uy, v0 += vy) {
      let u = u0, v = v0, z = cz + u * (az - cz) + v * (bz - cz), p = y * iw + x0;
      for (let x = x0; x <= x1; x++, p++, u += ux, v += vx, z += dz) {
        if (u >= -.00001 && v >= -.00001 && u + v <= 1.00001 && z > depth[p]) {
          depth[p] = z;
          rgba[p] = col;
        }
      }
    }
  }
  function draw(m, rot, pos, material) {
    const r = right, u = up, f = front, fx = focal * sx, fy = focal * sy, q = m.q, localEye = mv([rot[0], rot[3], rot[6], rot[1], rot[4], rot[7], rot[2], rot[5], rot[8]], sub(camera.p, pos));
    for (let i = 0; i < m.p.length; i += 3) {
      let x = m.p[i], y = m.p[i + 1], z = m.p[i + 2];
      let dx = rot[0] * x + rot[1] * y + rot[2] * z + pos[0] - camera.p[0], dy = rot[3] * x + rot[4] * y + rot[5] * z + pos[1] - camera.p[1], dz = rot[6] * x + rot[7] * y + rot[8] * z + pos[2] - camera.p[2], d = dx * f[0] + dy * f[1] + dz * f[2];
      q[i + 2] = d > .18 ? 1 / d : 0;
      q[i] = iw * .5 + (dx * r[0] + dy * r[1] + dz * r[2]) * fx / d;
      q[i + 1] = ih * .5 - (dx * u[0] + dy * u[1] + dz * u[2]) * fy / d;
    }
    const ln = mv([rot[0], rot[3], rot[6], rot[1], rot[4], rot[7], rot[2], rot[5], rot[8]], sun);
    for (let j = 0; j < m.i.length; j += 3) {
      let a = m.i[j] * 3, b = m.i[j + 1] * 3, c = m.i[j + 2] * 3, za = q[a + 2], zb = q[b + 2], zc = q[c + 2];
      if (!za || !zb || !zc)continue;
      let nx = m.n[j], ny = m.n[j + 1], nz = m.n[j + 2], sgn = (localEye[0] - m.p[a]) * nx + (localEye[1] - m.p[a + 1]) * ny + (localEye[2] - m.p[a + 2]) * nz > 0 ? 1 : -1;
      let lam = Math.max(0, sgn * (nx * ln[0] + ny * ln[1] + nz * ln[2])), skyfill = Math.max(0, (rot[3] * nx + rot[4] * ny + rot[5] * nz) * sgn);
      let lighting = .62 + .59 * lam + .14 * skyfill, far = 3 / (za + zb + zc), mist = clamp(1 - Math.exp(-Math.max(0, far - 11) * .016), 0, .93), flash = material === 1 ? enemy.blink * 1.9 : 0;
      let rgb = 0xff000000;
      for (let k = 0; k < 3; k++) {
        let val = m.c[j + k] * (lighting + (.03 - .026 * k) * lam);
        if (material === 1 && m.c[j] > 215 && m.c[j + 1] > 110)val *= 1.3;
        val = mix(mix(val, [174, 187, 186][k], mist), [241, 171, 111][k], flash);
        rgb|=(clamp(val, 0, 255) | 0) << (8 * k);
      }
      triangle(q[a], q[a + 1], za, q[b], q[b + 1], zb, q[c], q[c + 1], zc, rgb);
    }
  }
  function dynamic(j, mat, par = ident, pp = V()) {
    if (!j.show)return;
    let rot = mm(par, matrix(j.r)), pos = add(pp, mv(par, j.p));
    j.wp = pos;
    j.wm = rot;
    if (j.meshes.length)draw(models.get(j) || compile(j), rot, pos, mat);
    for (let child of j.children)dynamic(child, mat, rot, pos);
  }
  function shadow(p, rx, rz) {
    let base = [p[0], height(p[0], p[2]) + .02, p[2]], center = project(base), e = eye(base), rad = focal * rx / Math.max(1, e[2] - rz), t = right, limit = 1 / rx ** 2, lz = 1 / rz ** 2;
    let x0 = clamp(Math.floor((center[0] - rad) * sx), 0, iw), x1 = clamp(Math.ceil((center[0] + rad) * sx), 0, iw), y0 = clamp(Math.floor((center[1] - rad * .64) * sy), 0, ih), y1 = clamp(Math.ceil((center[1] + rad * .64) * sy), 0, ih);
    for (let y = y0; y < y1; y++) {
      let v = (ih * .5 - y - .5) / (focal * sy), dy = front[1] + up[1] * v;
      if (dy >= -.01)continue;
      let d = (base[1] - camera.p[1]) / dy;
      for (let x = x0; x < x1; x++) {
        let i = y * iw + x;
        if (depth[i] > 1 / Math.max(.1, d - .28))continue;
        let u = (x + .5 - iw * .5) / (focal * sx), dx = camera.p[0] + d * (front[0] + u * t[0] + v * up[0]) - p[0], dz = camera.p[2] + d * (front[2] + u * t[2] + v * up[2]) - p[2], r = dx * dx * limit + dz * dz * lz;
        if (r >= 1)continue;
        let col = rgba[i], shade = 1 - .32 * (1 - r);
        rgba[i] = 0xff000000 | ((col & 255) * shade) | ((((col>>>8) & 255) * shade) << 8) | ((((col>>>16) & 255) * shade) << 16);
      }
    }
  }
  return function() {
    const ratio = Math.min(1.12, Math.sqrt(700000 / (W * H))), w = Math.max(1, Math.round(W * ratio)), h = Math.max(1, Math.round(H * ratio));
    if (w !== iw || h !== ih) {
      iw = w;
      ih = h;
      wx();
      last = lastBack = '';
    }
    function wx() {
      scratch.width = iw;
      scratch.height = ih;
      sx = iw / W;
      sy = ih / H;
      image = c.createImageData(iw, ih);
      rgba = new Uint32Array(image.data.buffer);
      depth = new Float32Array(iw * ih);
      terrainColor = new Uint32Array(iw * ih);
      terrainDepth = new Float32Array(iw * ih);
    }
    if (!staticScene)staticScene = flattenStatic();
    const key = [...camera.p, ...camera.target].map(n => Math.round(n * 16)).join('/');
    if (key !== last) {
      last = key;
      const sk = [iw, ih, Math.round(front[1] * 16)].join('/');
      if (lastBack !== sk) {
        let b = back.getContext('2d');
        back.width = iw;
        back.height = ih;
        b.setTransform(sx, 0, 0, sy, 0, 0);
        sky(b);
        lastBack = sk;
        c.drawImage(back, 0, 0);
        scratch.sky = new Uint32Array(c.getImageData(0, 0, iw, ih).data.buffer);
      }
      rgba.set(scratch.sky);
      depth.fill(0);
      for (let {m, center, r} of staticScene) {
        let v = eye(center);
        if (v[2] + r < .18 || Math.abs(v[0]) > Math.max(0, v[2]) * W / (2 * focal) + r * 1.6 || Math.abs(v[1]) > Math.max(0, v[2]) * H / (2 * focal) + r * 1.6)continue;
        draw(m, ident, [0, 0, 0], 0);
      }
      terrainColor.set(rgba);
      terrainDepth.set(depth);
    } else {
      rgba.set(terrainColor);
      depth.set(terrainDepth);
    }
    shadow(dragon.p, 3.43, 2.18);
    shadow(hunter.p, .62, .46);
    dynamic(dragon, 1);
    dynamic(hunter, 2);
    dynamic(severed, 1);
    for (let f of fauna)dynamic(f, 1);
    for (let n of deposits)dynamic(n.model, 0);
    c.putImageData(image, 0, 0);
    ctxWorld.drawImage(scratch, 0, 0, W, H);
  };
}
