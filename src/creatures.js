/* Cindermaw: separate destructible horns/tail, jaw, neck, legs and folding wings. */
const dragon = new Joint(V(.9, 0, -.8)), body = dragon.joint(V()), neck = body.joint(V(0, 2.48, .98)), skull = neck.joint(V(0, .36, 1.42)), horns = skull.joint(V()), jaw = skull.joint(V(0, -.22, .15)), tail = body.joint(V(0, 1.95, -1.3)), legs = [], wings = [];
dragon.r[1] = -1.08;
const scale = '#4a4440', slate = '#554f4c', keel = '#756455', bone = '#bcaa8e', black = '#292b2b', ember = '#d0773f';
function plate(j, p, w, h, l, col) {
  geom(j, [add(p, [0, h, l * .4]), add(p, [-w, 0, l * .55]), add(p, [w, 0, l * .55]), add(p, [w * .75, -h * .2, -l * .22]), add(p, [-w * .75, -h * .2, -l * .22]), add(p, [0, h * .1, -l])], [[0, 1, 2], [0, 2, 3], [0, 3, 5], [0, 5, 4], [0, 4, 1]], col, .14);
}
oval(body, V(0, 2.22, -.18), [1.03, .97, 2.02], scale, 14, 9);
oval(body, V(0, 2.39, .85), [1.13, 1, 1.08], slate, 12, 7);
tube(neck, [V(), V(0, .38, .59), V(0, .34, 1.35)], [[.78, .83], [.67, .68], [.56, .53]], scale, 11);
for (let i = 0; i < 11; i++) {
  let z = -1.73 + i * .33, r = Math.sqrt(Math.max(.13, 1 - ((z + .18) / 2.09) ** 2));
  for (let k = -3; k <= 3; k++) {
    let a = k * .47, p = [1.09 * r * Math.sin(a), 2.22 + 1.01 * r * Math.cos(a), z];
    plate(body, p, .27, .14, .47, k % 2 ? slate : keel);
  }
  tube(body, [[0, 2.25 + r, z], [.035, 2.53 + r, z - .06], [.02, 2.66 + r + (.2 * Math.sin(i)), z - .34]], [.18, .105, .01], keel, 5);
}
for (let i = 0; i < 5; i++) {
  let z = i * .29, y = .48 + .28 * Math.sin(i * .5);
  plate(neck, [0, y, z], .49, .19, .4, keel);
  for (let s of [-1, 1]) {
    spike(neck, [s * .41, y - .11, z], [s * .74, y + .25, z - .34], .15, slate);
    plate(neck, [s * .53, .19, z], .19, .2, .43, keel);
  }
}
/* A distinct muzzle, brow and lower jaw keep the head readable in profile. */
oval(skull, V(0, 0, .18), [.63, .5, .77], scale, 11, 7);
tube(skull, [[0, -.09, .32], [0, -.12, .87], [0, -.22, 1.16]], [[.5, .33], [.39, .26], [.32, .15]], slate, 8);
tube(jaw, [[0, -.03, .1], [0, -.12, .57], [0, -.15, 1.02]], [[.46, .19], [.35, .13], [.27, .07]], keel, 8);
oval(jaw, V(0, .007, .56), [.32, .08, .52], '#7d3930', 8, 4);
for (let s of [-1, 1]) {
  oval(skull, [s * .535, .065, .49], [.074, .105, .226], '#211c18', 8, 5);
  oval(skull, [s * .591, .075, .52], [.04, .047, .138], '#ffba48', 7, 4);
  tube(skull, [[s * .53, .11, .7], [s * .52, .25, .39], [s * .6, .3, .04]], [.09, .16, .09], keel, 5);
  oval(skull, [s * .285, -.075, 1.025], [.045, .055, .09], black, 7, 3);
  for (let k = 0; k < 6; k++) {
    let z = .37 + k * .138;
    spike(skull, [s * (.49 - k * .029), -.27, z], [s * (.47 - k * .029), -.39 - (k === 1 ? .14 : 0), z + .02], k === 1 ? .08 : .049, bone);
  }
  for (let i = 0; i < 4; i++)tube(skull, [[s * .46, .14 - i * .16, .03], [s * (.8 - i * .03), .24 - i * .14, -.12], [s * (1.1 - i * .07), .35 - i * .14, -.43]], [.17, .11, .01], keel, 5);
  tube(horns, [[s * .32, .35, .07], [s * .47, .63, -.06], [s * .62, .83, -.35], [s * .76, .98, -.81], [s * .74, 1.07, -1.12]], [.23, .19, .135, .078, .008], bone, 7);
  tube(horns, [[s * .31, .32, .45], [s * .42, .55, .39], [s * .48, .71, .17]], [.12, .089, .006], keel, 6);
}
plate(skull, [0, .42, .48], .38, .12, .56, keel);
spike(skull, [0, .035, 1.04], [0, .24, 1.13], .13, bone);
const tailPoints = [[0, 0, 0], [.14, .12, -.7], [.42, .15, -1.5], [.78, .3, -2.3], [1.14, .62, -3.02], [1.48, .99, -3.57], [1.65, 1.3, -4.02]];
tube(tail, tailPoints, [.71, .62, .47, .34, .24, .15, .009], slate, 10);
for (let i = 0; i < 12; i++) {
  let t = i / 2, a = lerp3(tailPoints[Math.floor(t)], tailPoints[Math.ceil(t)], t % 1), r = .64 - i * .048;
  plate(tail, add(a, [0, r * .87, 0]), r * .91, r * .3, .42, keel);
  spike(tail, add(a, [0, r, 0]), add(a, [.02, r + .31 - i * .015, -.24]), r * .28, bone);
}
for (let side of [-1, 1])for (let hind of [false, true]) {
  let leg = body.joint([side * (hind ? .7 : .81), hind ? 1.98 : 2.29, hind ? -1.22 : .94]);
  legs.push(leg);
  let knee = [side * .38, hind ? -.65 : -.98, hind ? .49 : -.29], heel = [side * .48, hind ? -1.51 : -1.78, hind ? -.37 : .09], foot = [side * .55, hind ? -1.88 : -2.17, .41];
  tube(leg, [V(), knee, heel, foot], [hind ? .59 : .44, hind ? .43 : .31, .18, .225], scale, 9);
  oval(leg, knee, [.35, .36, .34], slate, 8, 5);
  for (let k = 0; k < 4; k++)plate(leg, lerp3(knee, heel, k / 4), .24, .16, .31, keel);
  for (let a = -1; a <= 1; a++) {
    let tip = add(foot, [a * .19, -.02, .37 - Math.abs(a) * .04]);
    tube(leg, [add(foot, [a * .1, 0, 0]), tip, add(tip, [a * .05, -.065, .23])], [.13, .09, .004], bone, 6);
  }
  spike(leg, add(knee, [side * .13, 0, 0]), add(knee, [side * .48, .19, -.32]), .13, keel);
}
/* Pleated membrane panels between five tapering wing fingers, with painted veins. */
for (let s of [-1, 1]) {
  let wing = body.joint([s * .72, 2.87, .62]);
  wings.push(wing);
  let wrist = [s * 2.05, 2.05, .34], elbow = [s * 1.2, .84, -.51];
  tube(wing, [V(), elbow, wrist], [.34, .27, .17], slate, 8);
  spike(wing, wrist, add(wrist, [s * .19, .38, .17]), .13, bone);
  const tips = [[s * 4.25, 2.6, -1.73], [s * 3.91, 1.62, -2.61], [s * 3.23, .91, -3.12], [s * 2.33, .46, -3.27], [s * 1.23, .24, -2.9], [0, -.11, -1.93]];
  let lines = tips.map((p, k) => [wrist, add(lerp3(wrist, p, .49), [s * .13, .16, -.04]), p]);
  for (let i = 0; i < lines.length - 1; i++) {
    let vs = [], fs = [], cols = [];
    for (let a = 0; a <= 6; a++)for (let b = 0; b <= 5; b++) {
      let t = a / 6, u = b / 5, p = lerp3(lerp3(wrist, tips[i], t), lerp3(wrist, tips[i + 1], t), u);
      p[1] += Math.sin(t * Math.PI) * .23 + Math.sin(u * Math.PI) * t * .22;
      p[2] += Math.sin(Math.PI * u) * t * t * .37;
      vs.push(p);
      if (a && b) {
        let k = vs.length - 1;
        fs.push([k, k - 1, k - 7], [k, k - 7, k - 6]);
        let col = tint(['#975d45', '#aa694a', '#9c6045', '#895540', '#784a38'][i], 1 + (b % 3) * .045 + .15 * t);
        cols.push(col, col);
      }
    }
    geom(wing, vs, fs, cols, .04);
    for (let v of [.3, .64]) {
      let p = lerp3(wrist, tips[i], v), q = lerp3(lerp3(wrist, tips[i], v + .24), lerp3(wrist, tips[i + 1], v + .24), .74);
      p[1] += .18;
      q[1] += .2;
      tube(wing, [p, q], [.018, .004], '#654437', 3);
    }
  }
  for (let line of lines)tube(wing, line, [.135, .09, .008], keel, 6);
  geom(wing, [V(), elbow, wrist, tips[5]], [[0, 1, 3], [1, 2, 3]], '#86523f');
}
/* Hunter: layered steel cuirass, oxblood cloak, boots, gauntlets and forged blades. */
const hunter = new Joint([-2.25, 0, 4.1]), torso = hunter.joint([0, .94, 0]), boots = [], weapon = torso.joint([.33, .22, .09]);
hunter.r[1] = 2.72;
let steel = '#778486', edge = '#c4c2ac', cloth = '#9a4930', leather = '#58473a';
for (let s of [-1, 1]) {
  let leg = hunter.joint([s * .185, .93, 0]);
  boots.push(leg);
  tube(leg, [V(), [s * .06, -.39, .045], [s * .09, -.77, -.03]], [.165, .148, .12], leather, 7);
  oval(leg, [s * .07, -.45, .07], [.146, .16, .15], steel, 7, 4);
  tube(leg, [[s * .075, -.5, 0], [s * .09, -.8, 0]], [.15, .13], slate, 7);
  oval(leg, [s * .09, -.83, .07], [.15, .105, .24], black, 8, 4);
}
tube(torso, [[0, -.02, 0], [0, .21, 0], [0, .53, 0], [0, .64, 0]], [[.29, .21], [.28, .2], [.41, .255], [.27, .2]], steel, 9);
tube(torso, [[0, .02, 0], [0, .105, 0]], [[.315, .23], [.31, .23]], leather, 10);
for (let i = 0; i < 6; i++) {
  let a = TAU * i / 6, p = [.28 * Math.cos(a), .02, .2 * Math.sin(a)];
  plate(torso, add(p, [0, -.08, 0]), .16, .1, .23, slate);
}
oval(torso, [0, .825, 0], [.218, .257, .218], steel, 9, 6);
oval(torso, [0, .77, .12], [.195, .09, .14], black, 8, 4);
tube(torso, [[0, .61, 0], [0, .69, 0]], [[.28, .21], [.248, .225]], cloth, 9);
const shoulders = [];
for (let s of [-1, 1]) {
  let arm = torso.joint([s * .36, .52, 0]), b = [s * .13, -.30, .045], c = [s * .06, -.455, .19];
  shoulders.push(arm);
  tube(arm, [V(), b, c], [.16, .117, .1], leather, 7);
  oval(arm, V(), [.225, .17, .24], s === -1 ? cloth : steel, 8, 5);
  tube(arm, [b, c], [.14, .105], steel, 7);
  oval(arm, c, [.105, .11, .11], leather, 7, 4);
  plate(arm, [0, .13, -.025], .195, .045, .18, edge);
  if (s === 1) {
    torso.children.splice(torso.children.indexOf(weapon), 1);
    arm.children.push(weapon);
    weapon.p = c.slice();
  }
}
const cape = torso.joint(V());
geom(cape, [[-.32, .6, -.14], [.19, .58, -.2], [-.06, .16, -.32], [-.42, -.25, -.32], [-.24, -.64, -.46], [.045, -.54, -.4], [.17, -.23, -.3]], [[0, 1, 2], [0, 2, 3], [3, 2, 4], [2, 5, 4], [2, 6, 5], [2, 1, 6]], ['#a95235', '#8a402c', '#9b4d32']);
const blades = [];
for (let i = 0; i < 3; i++) {
  let blade = weapon.joint(V());
  blades.push(blade);
  tube(blade, [[0, -.28, 0], [0, .23, 0]], [.065, .062], leather, 7);
  tube(blade, [[-.21, .19, 0], [.21, .19, 0]], [.073, .061], edge, 6);
  if (i < 2) {
    let w = i === 0 ? .205 : .085, l = i === 0 ? 1.59 : 1.75;
    geom(blade, [[0, .21, -.06], [-w, .31, 0], [w, .3, 0], [0, 1.18, -.088], [-w * 1.1, l - .27, 0], [w * .75, l - .14, 0], [i === 0 ? -.09 : .13, l + .12, 0], [0, 1.18, .078]], [[0, 1, 3], [0, 3, 2], [1, 4, 3], [3, 5, 2], [4, 6, 3], [3, 6, 5], [1, 7, 4], [4, 7, 6], [6, 7, 5], [5, 7, 2]], ['#b2b9b7', '#586a72', '#a5b1b3', '#556773', '#d3d3c3']);
  } else {
    tube(blade, [[0, .18, 0], [0, 1.01, 0]], [.075, .078], leather, 8);
    oval(blade, [0, 1.08, 0], [.43, .29, .28], steel, 8, 5);
    for (let s of [-1, 1])spike(blade, [s * .34, 1.1, 0], [s * .55, 1.12, 0], .19, edge);
  }
  blade.show = i === 0;
}
weapon.r = V(-.32, 0, -.63);
