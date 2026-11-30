/* Hero details: layered cheek scutes, glowing throat vents and wing barbs. */
for (let s of [-1, 1]) {
  for (let i = 0; i < 6; i++) {
    let z = .19 * i;
    geom(neck, [[s * .59, .16, z], [s * .57, -.025, z + .2], [s * .62, .02, z + .055]], [[0, 1, 2]], i % 2 ? '#cf7437' : '#ea9848');
    plate(skull, [s * (.42 - i * .023), .1 - i * .03, .33 + i * .123], .107, .09, .2, keel);
  }
  for (let i = 0; i < 5; i++) {
    let z = 1.15 - i * .31;
    spike(body, [s * .81, 2.88, z], [s * (1.22 - i * .027), 3.17, z - .39], .17, slate);
  }
  for (let i = 0; i < 6; i++) {
    let z = .34 + i * .125;
    spike(jaw, [s * (.425 - i * .023), -.055, z], [s * (.443 - i * .023), .048, z + .015], .033, bone);
  }
}
// Broken basalt columns flank the trail. The flat ends expose lighter strata.
for (let s of [-1, 1])for (let i = 0; i < 19; i++) {
  let x = s * (10.6 + range(0, 5)), z = range(-17, -11), h = range(2.4, 6.6) * (s === 1 ? 1.22 : 1), r = range(.45, 1.1), y = height(x, z);
  obstacles.push({x, z, r: r * .92, top: y + h});
  tube(field, [[x, y - .6, z], [x + .17 * s, y + h * .49, z + .08], [x + .31 * s, y + h, z + .2]], [r * 1.16, r, r * .84], ['#59645f', '#69736d', '#6b7068'], 6);
}
{
  let vs = [], fs = [], cs = [];
  for (let i = 0; i < 65; i++) {
    let x = i - 32, z = -12 + 1.5 * Math.sin(x * .34) + Math.sin(x * .12) * 3;
    for (let b of [-1, 1])vs.push([x, height(x, z) + .07, z + b * (.85 + .35 * Math.cos(x * .3))]);
    if (i) {
      let n = i * 2;
      fs.push([n - 2, n - 1, n], [n, n - 1, n + 1]);
      cs.push('#788e86', '#829790');
    }
  }
  geom(field, vs, fs, cs, .035);
}
// Distant meadows and foreground rusty seed heads break up the rock palette.
{
  let vs = [], fs = [], cs = [];
  for (let k = 0; k < 280; k++) {
    let x = range(-17, 17), z = range(-17, 9);
    if (Math.abs(x) < 4.1)continue;
    let gy = height(x, z);
    for (let i = 0; i < 7; i++) {
      let h = range(.21, .49), a = range(0, TAU), dx = range(-.19, .19), dz = range(-.2, .2), tip = [x + dx + .08, gy + h, z + dz], n = vs.length;
      vs.push([x + dx - .012, gy, z + dz], [x + dx + .012, gy, z + dz], tip, add(tip, [-.028, -.058, .012]), add(tip, [.017, .065, -.018]));
      fs.push([n, n + 1, n + 2], [n + 2, n + 3, n + 4]);
      cs.push('#777551', k % 3 ? '#b39665' : '#ad6b42');
    }
  }
  geom(field, vs, fs, cs, .14);
}
const severed = new Joint();
tube(severed, [[0, .2, 0], [.3, .18, -.5], [.63, .16, -1.1], [.9, .23, -1.55]], [.32, .23, .13, .01], slate, 8);
for (let i = 0; i < 4; i++)spike(severed, [i * .19, .38 - i * .038, -i * .32], [i * .19, .61 - i * .05, -i * .32 - .15], .095, keel);
severed.show = false;
