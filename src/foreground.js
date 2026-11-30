/* Foreground trees use individual drooping boughs instead of distant conifer LODs. */
function oldFir(x, z, h) {
  obstacles.push({x, z, r: h * .033, top: height(x, z) + h});
  const y = height(x, z), p = [x, y, z], trunk = t => add(p, [.14 * Math.sin(t * 3), t * h, .2 * t]);
  tube(field, [trunk(0), trunk(.43), trunk(.76), trunk(1)], [h * .036, h * .028, h * .018, .009], '#514e43', 7);
  for (let tier = 0; tier < 12; tier++) {
    const t = .15 + tier * .069, rad = h * (1 - t) * .31, base = trunk(t), count = tier < 7 ? 8 : 6;
    for (let k = 0; k < count; k++) {
      let a = k * TAU / count + tier * 1.99 + range(-.12, .12), out = [Math.cos(a), 0, Math.sin(a)], side = [out[2], 0, -out[0]], r = rad * range(.83, 1.13), tip = add(add(base, mul(out, r)), [0, -h * .029, 0]), mid = add(lerp3(base, tip, .53), [0, -h * .041, 0]);
      tube(field, [base, mid, tip], [h * .011, h * .007, .006], '#595448', 4);
      const vs = [], fs = [], cs = [];
      for (let b = 0; b < 4; b++)for (let s of [-1, 1]) {
        const start = lerp3(base, tip, (b + .2) / 4.3), splay = mul(side, s * r * (.29 - b * .044)), end = add(add(start, splay), add(mul(out, r * .27), [0, -h * .065, 0])), n = vs.length;
        vs.push(add(start, [0, h * .085, 0]), add(start, mul(side, s * r * .07)), end, add(end, add(mul(side, -s * r * .091), [0, -h * .021, 0])), add(start, mul(out, r * .35)));
        fs.push([n, n + 1, n + 2], [n, n + 2, n + 3], [n, n + 3, n + 4]);
        let c = tier % 3 ? '#495b50' : '#526254';
        cs.push(c, tint(c, .87), tint(c, 1.04));
      }
      geom(field, vs, fs, cs, .095);
    }
  }
}
oldFir(-10.25, -1.65, 6.5);
oldFir(12.05, -4.7, 6.1);
oldFir(-13.1, -5.4, 5.8);
for (let s of [-1, 1]) {
  boulder(s * 4.98, 6.75, 1.1, .68, .79, '#737b6d');
  boulder(s * 4.25, 6.44, .58, .37, .54, '#86897a');
  let vs = [], fs = [], cs = [];
  for (let i = 0; i < 330; i++) {
    let x = s * range(3.4, 7.5), z = range(3.9, 8.4), y = height(x, z), a = range(0, TAU), h = range(.12, .64), n = vs.length;
    let root = [x, y - .02, z], mid = add(root, [.04 * Math.sin(a), h * .58, .03 * Math.cos(a)]), tip = add(root, [.145 * Math.sin(a) + .05, h, .13 * Math.cos(a)]);
    vs.push(add(root, [-.024, 0, 0]), add(root, [.024, 0, 0]), add(mid, [.015, 0, 0]), tip, add(mid, [-.016, 0, 0]));
    fs.push([n, n + 1, n + 2], [n, n + 2, n + 4], [n + 4, n + 2, n + 3]);
    let c = grasses[i % 5];
    cs.push(c, c, tint(c, 1.14));
  }
  geom(field, vs, fs, cs, .08);
}
