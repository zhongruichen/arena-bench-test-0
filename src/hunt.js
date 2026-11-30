/* Simulation time is in seconds. Menus suspend this clock, including buffered
   input, monster tells, invulnerability, item consumption and carving. */
const arms = [
  {
    name: 'Iron Greatsword',
    family: 'Greatsword',
    style: 'Measured cleaves · charge finishers',
    range: 2.55,
    speed: 1,
    damage: 1,
    chain: ['Rising cleave', 'Crosscut', 'True cleave'],
    heavy: ['Charged cleave', 'Overhead split', 'Sundering blow']
  },
  {
    name: 'Reed Longblade',
    family: 'Longblade',
    style: 'Fast slashes · spirit finishers',
    range: 2.3,
    speed: .67,
    damage: .73,
    chain: ['Draw cut', 'Returning arc', 'Spirit slash'],
    heavy: ['Thrust', 'Spirit rise', 'Crimson arc']
  },
  {
    name: 'Basalt Maul',
    family: 'War hammer',
    style: 'Blunt impact · head stagger',
    range: 2.11,
    speed: 1.1,
    damage: 1.14,
    chain: ['Side smash', 'Upswing', 'Crushing blow'],
    heavy: ['Overhead crush', 'Falling star', 'Quake strike']
  }
];
const items = [{name: 'Field potion', icon: 'potion', count: 5}, {name: 'Dried ration', icon: 'ration', count: 3}, {name: 'Whetstone', icon: 'stone', count: 3}];
const chapters = [
  {name: 'The Ashen Tyrant', tier: 'Low rank', hp: 420, scales: 4},
  {name: 'Crown of Embers', tier: 'High rank', hp: 590, scales: 6},
  {name: 'Sovereign of Ash', tier: 'Master rank', hp: 790, scales: 9}
];
const saveKey = 'wyrmfall.guild.v1';
const fresh = () => ({kills: 0, scale: 0, horn: 0, tail: 0, ore: 2, weapon: 0, levels: [0, 0, 0], armor: 0, sound: false});
function readSave() {
  let p = fresh();
  try {
    let s = JSON.parse(localStorage.getItem(saveKey) || '{}');
    for (let k of ['kills', 'scale', 'horn', 'tail', 'ore'])if (Number.isSafeInteger(s[k]))p[k] = clamp(s[k], 0, 99999);
    p.weapon = clamp(Math.floor(Number(s.weapon) || 0), 0, 2);
    p.armor = clamp(Math.floor(Number(s.armor) || 0), 0, 5);
    if (Array.isArray(s.levels))p.levels = p.levels.map((_, i) => clamp(Math.floor(Number(s.levels[i]) || 0), 0, 5));
    p.sound = s.sound === true;
  } catch {}
  return p;
}
const guild = readSave();
function persist() {
  try {
    localStorage.setItem(saveKey, JSON.stringify(guild));
  } catch {}
}
const g = {
  mode: 'ready',
  panel: '',
  tier: 0,
  time: 0,
  hp: 100,
  st: 100,
  sharp: 100,
  item: 0,
  stock: items.map(item => item.count),
  combo: 0,
  chainUntil: 0,
  buffer: null,
  act: null,
  invul: 0,
  freeze: 0,
  shake: 0,
  rollDir: V(),
  lock: false,
  engaged: false,
  interact: '',
  carved: false,
  tailDrop: null,
  tailCarved: false,
  selectedPart: '',
  way: V(),
  steps: 0,
  walk: 0,
  view: 0,
  pitch: 0,
  zoom: 1,
  trace: [],
  particles: [],
  numbers: [],
  shock: null,
  fire: [],
  peak: 0,
  spirit: 0
};
const chainRoutes = [
  {LLH: ['True charged cleave', 1.27], HL: ['Shoulder follow-through', 1.12], HHL: ['Wide reaper', 1.2]},
  {LLH: ['Spirit helix', 1.35], HL: ['Fading cut', 1.08], LHL: ['Moon return', 1.22]},
  {LLH: ['Crown breaker', 1.33], HL: ['Returning fist', 1.13], HHL: ['Faultline', 1.27]}
];
Object.assign(g, {history: '', sharpByArm: [100, 100, 100], heavyDown: false, guard: false, counterUntil: 0, guardTime: 0});
let enemy = {
  hp: 420,
  max: 420,
  ai: 'watch',
  t: 0,
  cycle: 0,
  fury: false,
  stagger: 0,
  head: 94,
  tail: 115,
  exhaust: 0,
  heading: -1.08,
  hit: false,
  target: V(),
  origin: V(),
  blink: 0
}, keys = new Set(), stick = [0, 0], msg = '', msgUntil = 0, hudDirty = true;
function notify(text, d = 2.5) {
  msg = text;
  msgUntil = performance.now() / 1000 + d;
  hudDirty = true;
}
function angle(a, b) {
  return Math.atan2(Math.sin(b - a), Math.cos(b - a));
}
function planar(a, b) {
  return Math.hypot(a[0] - b[0], a[2] - b[2]);
}
function toward(a, b) {
  return Math.atan2(b[0] - a[0], b[2] - a[2]);
}
const facing = a => [Math.sin(a), 0, Math.cos(a)];
function at(root, p) {
  return add(root.p, mv(matrix(root.r), p));
}
/* The same joint hierarchy drives rendering and hurt volumes: a lowered head
   and a swinging tail actually change where a sweep can connect. */
function partVolumes() {
  const core = p => at(dragon, at(body, p)), onTail = p => core(at(tail, p));
  const head = core(at(neck, at(skull, [0, -.12, .49])));
  return [
    {id: 'Head', p: head, r: .95, absorb: 1.35},
    {id: 'Chest', p: core([0, 1.76, .82]), r: 1.05, absorb: .86},
    {id: 'Flank', p: core([0, 1.51, -.73]), r: 1.17, absorb: 1.02},
    ...(tail.show ? [{id: 'Tail', p: onTail([.4, .12, -1.49]), r: .76, absorb: 1.16}, {id: 'Tail', p: onTail([.97, .42, -2.52]), r: .68, absorb: 1.16}] : [])
  ];
}
function particles(p, n, kind) {
  for (let i = 0; i < n; i++) {
    let dusty = kind === 'dust', life = range(.17, dusty ? .66 : .4);
    g.particles.push({
      p: add(p, [range(-.14, .14), range(0, .15), range(-.13, .13)]),
      v: [range(-2, 2), range(.6, dusty ? 1.55 : 4), range(-2, 2)],
      life,
      max: life,
      kind,
      size: range(.028, dusty ? .14 : .065)
    });
  }
  if (g.particles.length > 170)g.particles.splice(0, g.particles.length - 170);
}
function weaponSet(i) {
  if (g.act || g.mode === 'down' || !Number.isInteger(i) || i < 0 || i > 2)return false;
  g.sharpByArm[guild.weapon] = g.sharp;
  guild.weapon = i;
  blades.forEach((b, k) => b.show = k === i);
  g.combo = 0;
  g.history = '';
  g.spirit = 0;
  g.sharp = g.sharpByArm[i];
  g.buffer = null;
  persist();
  hudDirty = true;
  return true;
}
function engage() {
  if (!g.engaged && enemy.hp > 0) {
    g.engaged = true;
    g.mode = 'hunt';
    enemy.ai = 'roar';
    enemy.t = 1.15;
    sound('roar');
    notify('Cindermaw has noticed you.');
  }
}
function nearestPart() {
  return partVolumes().reduce((a, b) => planar(hunter.p, a.p) - a.r < planar(hunter.p, b.p) - b.r ? a : b);
}
function startAttack(kind) {
  let w = arms[guild.weapon], heavy = kind === 'heavy', cost = (heavy ? 19 : 10) * (guild.weapon === 1 ? .82 : 1);
  if (g.st < cost) {
    notify('Not enough stamina');
    return false;
  }
  if (g.time > g.chainUntil || g.combo % 3 === 0) {
    g.combo = 0;
    g.history = '';
  }
  g.history += heavy ? 'H' : 'L';
  let n = g.combo % 3;
  g.combo++;
  let duration = (heavy ? 1.06 : .69) * w.speed * (n === 2 ? 1.16 : 1);
  g.act = {
    kind: 'attack',
    type: kind,
    t: 0,
    d: duration,
    wind: heavy ? .49 : .31,
    hit: false,
    combo: n,
    prev: 0,
    name: (heavy ? w.heavy : w.chain)[n],
    power: (heavy ? 38 : 24) * w.damage * (n === 2 ? 1.48 : 1) * (1 + guild.levels[guild.weapon] * .17) * (g.sharp < 20 ? .68 : 1) * (guild.weapon === 1 && heavy ? 1 + g.spirit * .085 : 1)
  };
  let branch = chainRoutes[guild.weapon][g.history];
  if (branch) {
    g.act.name = branch[0];
    g.act.power *= branch[1];
  }
  g.act.charge = 0;
  if (g.counterUntil > g.time) {
    g.act.name = 'Riposte · ' + g.act.name;
    g.act.power *= 1.42;
    g.counterUntil = 0;
  }
  if (guild.weapon === 1 && heavy)g.spirit = 0;
  g.guard = false;
  g.st -= cost;
  const target = nearestPart();
  if (planar(target.p, hunter.p) < w.range + 3 || g.lock)hunter.r[1] = toward(hunter.p, target.p);
  if (planar(hunter.p, dragon.p) < 9)engage();
  g.chainUntil = g.time + duration + .61;
  g.selectedPart = '';
  return true;
}
function requestAction(kind) {
  if (g.panel || g.mode === 'down')return;
  if (kind === 'use') {
    useItem();
    return;
  }
  if ((g.mode === 'reward' || g.mode === 'done') && !['dodge', 'interact'].includes(kind))return;
  if (kind === 'interact') {
    interact();
    return;
  }
  if (g.act) {
    if (g.act.kind === 'attack' && g.act.t / g.act.d > .5) {
      g.buffer = {kind, expires: g.time + .38};
    }
    return;
  }
  if (kind === 'dodge') {
    if (g.st < 18) {
      notify('Not enough stamina');
      return;
    }
    g.st -= 18;
    g.rollDir = len(g.way) > .1 ? unit(g.way) : facing(hunter.r[1]);
    g.act = {kind: 'dodge', t: 0, d: .5, name: 'Evade'};
    g.invul = .34;
    g.combo = 0;
    sound('evade');
    particles(hunter.p, 7, 'dust');
    return;
  }
  if (kind === 'light' || kind === 'heavy')startAttack(kind);
}
function useItem(contextual = true) {
  if (g.act)return;
  if (contextual && g.interact) {
    interact();
    return;
  }
  let i = g.item;
  if (g.stock[i] <= 0) {
    notify('Pouch empty · restock on next contract');
    return;
  }
  if ((i === 0 && g.hp === 100) || (i === 1 && g.st >= 99) || (i === 2 && g.sharp >= 99)) {
    notify(['Health is full', 'Stamina is full', 'Blade is already sharp'][i]);
    return;
  }
  g.act = {kind: 'item', t: 0, d: i === 2 ? 1.45 : .78, index: i, name: ['Drinking potion', 'Eating ration', 'Honing edge'][i]};
  g.combo = 0;
}
function interact() {
  if (g.act)return;
  let supply = deposits.find(n => n.model.show && n.name === g.interact && planar(n.p, hunter.p) < 1.7);
  if (supply) {
    g.act = {kind: 'gather', node: supply, t: 0, d: .9, name: supply.name};
    return;
  }
  if (g.interact === 'Carve wyvern' || g.interact === 'Carve tail') {
    g.act = {kind: 'carve', t: 0, d: 1.35, isTail: g.interact === 'Carve tail', name: g.interact};
    return;
  }
  if (g.mode === 'done')openPanel('ledger'); else notify(enemy.hp <= 0 ? 'Approach the fallen wyvern to carve' : 'Close in and strike to start the hunt');
}
function updateInteraction() {
  let old = g.interact;
  g.interact = !g.tailCarved && g.tailDrop && planar(hunter.p, g.tailDrop) < 2.8 ? 'Carve tail' : enemy.hp <= 0 && !g.carved && planar(hunter.p, dragon.p) < 4 ? 'Carve wyvern' : deposits.find(n => n.model.show && planar(n.p, hunter.p) < 1.7)?.name || '';
  if (old !== g.interact)hudDirty = true;
}
function carve(a) {
  if (a.isTail) {
    if (g.tailCarved || !g.tailDrop || planar(hunter.p, g.tailDrop) >= 2.8) return;
    g.tailCarved = true;
    guild.tail++;
    guild.scale++;
    notify('Tail carved · Tail ×1 · Scale ×1');
  } else {
    if (g.carved || enemy.hp > 0 || planar(hunter.p, dragon.p) >= 4) return;
    g.carved = true;
    g.mode = 'done';
    guild.kills++;
    guild.scale += chapters[g.tier].scales;
    guild.ore += 2;
    if (!horns.show)guild.horn++;
    notify('Contract complete · materials sent to the smithy', 4);
  }
  sound('item');
  persist();
  updateInteraction();
  hudDirty = true;
  if (!a.isTail)openPanel('reward');
}
function damagePart(part, a) {
  let dmg = Math.max(1, Math.round(a.power * (1 + (a.charge || 0) * .62) * part.absorb));
  enemy.hp = Math.max(0, enemy.hp - dmg);
  enemy.blink = .16;
  g.sharp = Math.max(0, g.sharp - (guild.weapon === 2 ? 1 : 2));
  g.selectedPart = part.id;
  g.freeze = .052 + (a.type === 'heavy' ? .046 : 0);
  g.shake = a.type === 'heavy' ? 6 : 3;
  sound('hit');
  particles(part.p, 16, 'spark');
  g.numbers.push({p: add(part.p, [0, .32, 0]), d: dmg, t: .72, weak: part.absorb > 1.1});
  let broken = false;
  if (part.id === 'Head') {
    enemy.head -= dmg;
    if (enemy.head <= 0 && horns.show) {
      horns.show = false;
      broken = true;
      notify('PART BROKEN   /   Crown horns');
    }
  }
  if (part.id === 'Tail' && guild.weapon !== 2) {
    enemy.tail -= dmg;
    if (enemy.tail <= 0 && tail.show) {
      g.tailDrop = at(dragon, [.67, .1, -3.28]);
      g.tailDrop[1] = height(g.tailDrop[0], g.tailDrop[2]);
      tail.show = false;
      broken = true;
      notify('TAIL SEVERED   /   Approach to carve');
    }
  }
  if (guild.weapon === 1)g.spirit = Math.min(4, g.spirit + 1);
  enemy.stagger += dmg * (guild.weapon === 2 && part.id === 'Head' ? 2.35 : 1);
  if (broken || enemy.stagger >= 98) {
    enemy.stagger = 0;
    enemy.ai = 'stagger';
    enemy.t = broken ? 1.65 : 1.1;
    enemy.exhaust += 1;
    if (broken)sound('break');
  }
  if (enemy.hp <= 0) {
    g.mode = 'reward';
    enemy.ai = 'fallen';
    enemy.lift = enemy.blink = 0;
    enemy.t = 0;
    g.fire = [];
    g.lock = false;
    notify('TARGET SLAIN   /   Approach the body to carve', 4);
  }
  hudDirty = true;
}
function sampleStrike(a, t) {
  let w = arms[guild.weapon], u = clamp((t - a.wind) / .33, 0, 1), sweep = (a.combo % 2 ? 1 : -1) * (1.05 - 2.1 * u), dir = facing(hunter.r[1] + sweep), start = add(hunter.p, [0, 1.03, 0]), end = add(start, mul(dir, w.range));
  end[1] += a.type === 'heavy' ? 1.45 - 1.1 * u : 1.13 * (1 - Math.abs(2 * u - 1));
  g.trace.push({p: end, t: .12});
  if (a.hit || enemy.hp <= 0)return;
  let seg = sub(end, start), candidates = [];
  for (let part of partVolumes()) {
    let q = add(start, mul(seg, clamp(dot(sub(part.p, start), seg) / dot(seg, seg), 0, 1))), d = len(sub(q, part.p));
    if (d <= part.r + .24)candidates.push({part, score: d / part.r - (part.id === 'Head' ? .16 : 0)});
  }
  if (candidates.length) {
    candidates.sort((a, b) => a.score - b.score);
    damagePart(candidates[0].part, a);
    a.hit = true;
  }
}
function moveOnField(o, d, step, r = 12) {
  o.p[0] = clamp(o.p[0] + d[0] * step, -r, r);
  o.p[2] = clamp(o.p[2] + d[2] * step, -r, r);
  const radius = o === dragon ? .83 : .22;
  for (const rock of obstacles) {
    const dx = o.p[0] - rock.x, dz = o.p[2] - rock.z, min = radius + rock.r;
    if (Math.abs(dx) >= min || Math.abs(dz) >= min) continue;
    const distance = Math.hypot(dx, dz);
    if (distance < min) {
      o.p[0] = clamp(rock.x + (distance ? dx / distance : 1) * min, -r, r);
      o.p[2] = clamp(rock.z + (distance ? dz / distance : 0) * min, -r, r);
    }
  }
  o.p[1] = height(o.p[0], o.p[2]);
}
function hurt(d) {
  if (g.invul > 0 || g.mode === 'down' || enemy.hp <= 0)return;
  if (g.guard && !g.act && g.st >= 14 && Math.abs(angle(hunter.r[1], toward(hunter.p, dragon.p))) < 1.34) {
    let precise = g.time - g.guardTime < .25;
    g.st -= precise ? 8 : 18;
    g.st = Math.max(0, g.st);
    if (guild.weapon !== 1 || precise) {
      g.invul = .34;
      g.counterUntil = g.time + .95;
      particles(add(hunter.p, [0, 1.3, 0]), 10, 'spark');
      sound('forge');
      notify(precise ? 'Perfect parry · riposte ready' : 'Guarded · riposte ready');
      return;
    }
  }
  g.guard = false;
  g.hp = clamp(g.hp - Math.round(d * (1 - .09 * guild.armor)), 0, 100);
  g.act = null;
  g.buffer = null;
  g.combo = 0;
  g.invul = .91;
  g.shake = 7;
  g.freeze = .039;
  sound('hit');
  particles(add(hunter.p, [0, .9, 0]), 9, 'dust');
  if (g.hp === 0) {
    g.mode = 'down';
    openPanel('down');
  } else {
    g.act = {kind: 'hurt', t: 0, d: .32, name: 'Staggered'};
    notify('Hunter hit · evade the next wind-up', 1.3);
  }
  hudDirty = true;
}
function beginTell(type) {
  if (type === 'vault') {
    beginVault();
    return;
  }
  enemy.ai = type;
  enemy.t = ({bite: .76, sweep: 1.15, lunge: 1.04, flare: 1.39} [type]) * (enemy.fury ? .8 : 1);
  enemy.hit = false;
  enemy.heading = toward(dragon.p, hunter.p);
  enemy.origin = dragon.p.slice();
  enemy.target = hunter.p.slice();
  enemy.warning = enemy.t;
  enemy.cycle++;
  if (type === 'flare')sound('roar');
}
function updateEnemy(dt) {
  if (enemy.hp <= 0) {
    enemy.t += dt;
    return;
  }
  if (!g.engaged) {
    if (planar(hunter.p, dragon.p) < 3.5)engage();
    return;
  }
  g.peak += dt;
  enemy.blink = Math.max(0, enemy.blink - dt);
  enemy.t -= dt;
  if (flightTick(dt)) return;
  let d = planar(hunter.p, dragon.p), dir = toward(dragon.p, hunter.p);
  if (!enemy.fury && enemy.hp < enemy.max * .46) {
    enemy.fury = true;
    enemy.ai = 'roar';
    enemy.t = 1.32;
    notify('ENRAGED   /   Cindermaw is burning brighter');
    sound('roar');
  }
  if (['roar', 'stagger', 'rest', 'recover'].includes(enemy.ai)) {
    if (enemy.t <= 0) {
      if (enemy.exhaust >= 4) {
        enemy.exhaust = 0;
        enemy.ai = 'rest';
        enemy.t = 3.0;
        notify('Target exhausted · strike now');
      } else {
        enemy.ai = 'track';
        enemy.t = .6;
      }
    }
    return;
  }
  if (enemy.ai === 'track') {
    dragon.r[1] += angle(dragon.r[1], dir) * Math.min(1, dt * 2.25);
    if (d > 3.4)moveOnField(dragon, facing(dragon.r[1]), dt * (enemy.fury ? 1.76 : 1.18), 10.5);
    if (enemy.t <= 0 && (d < 4.4 || enemy.t < -2.5))beginTell(selectAttack(d, dir));
    return;
  }
  if (['bite', 'sweep', 'lunge', 'flare'].includes(enemy.ai)) {
    let type = enemy.ai;
    dragon.r[1] += angle(dragon.r[1], enemy.heading) * Math.min(1, dt * 3);
    if (enemy.t <= 0) {
      enemy.ai = 'strike';
      enemy.attack = type;
      enemy.t = type === 'sweep' ? .63 : type === 'lunge' ? .54 : .32;
      enemy.full = enemy.t;
      if (type === 'flare') {
        let head = at(dragon, [0, 2.3, 2.6]);
        for (let i = -2; i <= 2; i++)g.fire.push({p: head.slice(), v: mul(facing(enemy.heading + i * .13), 7.2), t: 1.02});
        sound('roar');
      }
      if (type === 'sweep')g.shock = {p: dragon.p.slice(), t: .6, r: tail.show ? 4.7 : 2.8};
      particles(dragon.p, 9, 'dust');
    }
    return;
  }
  if (enemy.ai === 'strike') {
    let type = enemy.attack, t = 1 - enemy.t / enemy.full;
    if (type === 'lunge')moveOnField(dragon, facing(enemy.heading), dt * 6.4, 10.5);
    if (type === 'sweep')dragon.r[1] = enemy.heading + t * TAU;
    let hit = type === 'sweep' ? d < (tail.show ? 4.78 : 2.82) : type === 'bite' ? d < 4.55 && Math.abs(angle(enemy.heading, dir)) < .79 : type === 'lunge' ? d < 3.65 && Math.abs(angle(enemy.heading, dir)) < .89 : false;
    if (hit && !enemy.hit) {
      enemy.hit = true;
      hurt(({bite: 20, sweep: tail.show ? 25 : 16, lunge: horns.show ? 29 : 22} [type] + g.tier * 4) * (enemy.fury ? 1.15 : 1));
    }
    if (enemy.t <= 0) {
      enemy.ai = 'recover';
      enemy.t = enemy.fury ? 1.09 : 1.65;
      enemy.exhaust++;
    }
  }
}
function step(dt) {
  if (g.panel)return;
  if (g.freeze > 0) {
    g.freeze -= dt;
    return;
  }
  g.time += dt;
  g.invul = Math.max(0, g.invul - dt);
  g.shake = Math.max(0, g.shake - 22 * dt);
  let a = g.act;
  let dx = (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0) + stick[0], dz = (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0) - (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) + stick[1];
  let rot = g.view;
  g.way = V(dx * Math.cos(rot) + dz * Math.sin(rot), 0, -dx * Math.sin(rot) + dz * Math.cos(rot));
  g.walk = 0;
  let moving = len(g.way) > .12;
  if (!a) {
    if (g.guard) {
      hunter.r[1] += angle(hunter.r[1], toward(hunter.p, dragon.p)) * Math.min(1, dt * 12);
      g.st -= dt * 3.3;
      if (g.st < 1)g.guard = false;
    } else if (moving) {
      if (g.st < 2) g.winded = true;
      if (g.st > 22) g.winded = false;
      const dir = unit(g.way), sprint = !g.winded && (g.stickSprint || keys.has('ShiftLeft') || keys.has('ShiftRight'));
      moveOnField(hunter, dir, dt * (sprint ? 4.75 : 2.95) * Math.min(1, len(g.way)));
      hunter.r[1] += angle(hunter.r[1], toward(V(), dir)) * Math.min(1, dt * 13);
      g.walk = sprint ? 1.5 : 1;
      let lastFootfall = Math.floor(g.steps / Math.PI);
      g.steps += dt * g.walk * 9;
      if (Math.floor(g.steps / Math.PI) > lastFootfall) sound('step');
      if (sprint)g.st -= dt * 12; else g.st += dt * 12;
    } else g.st += dt * 17;
    if (g.buffer && g.buffer.expires >= g.time) {
      let b = g.buffer;
      g.buffer = null;
      requestAction(b.kind);
    } else g.buffer = null;
  } else {
    let holding = a.kind === 'attack' && a.type === 'heavy' && guild.weapon !== 1 && g.heavyDown && a.charge < 1.04 && a.t / a.d >= a.wind * .83 && a.t / a.d < a.wind;
    if (holding) {
      a.charge += dt;
      g.chainUntil += dt;
    } else a.t += dt;
    let t = a.t / a.d;
    if (a.kind === 'attack') {
      if (t < a.wind * .72)moveOnField(hunter, facing(hunter.r[1]), dt * .93);
      if (a.prev < a.wind && t >= a.wind)sound('cut');
      if (t >= a.wind && a.prev < a.wind + .33) {
        for (let k = 0; k < 3; k++)sampleStrike(a, mix(Math.max(a.prev, a.wind), Math.min(t, a.wind + .33), (k + 1) / 3));
      }
      a.prev = t;
    } else if (a.kind === 'dodge')moveOnField(hunter, g.rollDir, dt * 5.65);
    if (t >= 1) {
      g.act = null;
      if (a.kind === 'item') {
        g.stock[a.index]--;
        if (a.index === 0)g.hp = Math.min(100, g.hp + 58);
        if (a.index === 1)g.st = 100;
        if (a.index === 2)g.sharp = 100;
        notify(items[a.index].name + ' used');
        sound('item');
        hudDirty = true;
      }
      if (a.kind === 'carve')carve(a);
      if (a.kind === 'gather')finishGather(a.node);
    }
  }
  g.st = clamp(g.st, 0, 100);
  if (g.panel)return;
  updateEnemy(dt);
  if (enemy.hp > 0) {
    let dist = planar(hunter.p, dragon.p);
    if (dist < 1.23)moveOnField(hunter, facing(toward(dragon.p, hunter.p)), 1.23 - dist);
  }
  updateInteraction();
  for (let f of g.fire) {
    f.t -= dt;
    f.p = add(f.p, mul(f.v, dt));
    f.p[1] = mix(f.p[1], .63, dt * 4);
    if (planar(f.p, hunter.p) < .79) {
      hurt(23 + g.tier * 3);
      f.t = 0;
    }
    if (rand() < .45)particles(f.p, 1, 'spark');
  }
  g.fire = g.fire.filter(f => f.t > 0);
  for (let p of g.particles) {
    p.life -= dt;
    p.p = add(p.p, mul(p.v, dt));
    p.v[1] -= dt * 6;
  }
  g.particles = g.particles.filter(p => p.life > 0);
  for (let n of g.numbers) {
    n.t -= dt;
    n.p[1] += dt * 1.2;
  }
  g.numbers = g.numbers.filter(n => n.t > 0);
  for (let n of g.trace)n.t -= dt;
  g.trace = g.trace.filter(n => n.t > 0);
  if (g.shock) {
    g.shock.t -= dt;
    if (g.shock.t <= 0)g.shock = null;
  }
}
function resetHunt(tier = 0) {
  g.tier = clamp(tier, 0, 2);
  enemy.lift = 0;
  g.peak = g.counterUntil = 0;
  g.history = '';
  g.guard = g.heavyDown = false;
  g.sharpByArm = [100, 100, 100];
  g.mode = 'ready';
  g.engaged = false;
  g.hp = g.st = g.sharp = 100;
  g.stock = items.map(item => item.count);
  g.combo = 0;
  g.spirit = 0;
  g.act = g.buffer = g.tailDrop = g.shock = null;
  g.interact = '';
  g.freeze = g.invul = g.shake = g.view = g.pitch = 0;
  g.zoom = 1;
  g.lock = g.carved = g.tailCarved = false;
  g.trace = [];
  g.fire = [];
  g.numbers = [];
  g.particles = [];
  hunter.p = [-2.25, 0, 4.1];
  hunter.r = V(0, 2.72, 0);
  dragon.p = [.9, 0, -.8];
  dragon.r = V(0, -1.08, 0);
  Object.assign(enemy, {
    ai: 'watch',
    t: 0,
    hp: chapters[g.tier].hp,
    max: chapters[g.tier].hp,
    cycle: 0,
    exhaust: 0,
    fury: false,
    stagger: 0,
    head: 94 + 22 * g.tier,
    tail: 111 + 21 * g.tier,
    blink: 0,
    hit: false
  });
  tail.show = horns.show = true;
  deposits.forEach(n => n.model.show = true);
  hudDirty = true;
  closePanel();
  notify('Contract accepted · ' + chapters[g.tier].name);
}
