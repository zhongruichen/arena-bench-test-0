/* Aerial phase: the landing point is committed before the dive, so strafing or
   a timed roll avoids the impact. The ground indicator matches its damage radius. */
function selectAttack(distance, bearing) {
  if ((enemy.fury || g.tier > 0) && enemy.cycle % 5 === 4)return 'vault';
  if (distance > 5.6)return 'lunge';
  if (Math.abs(angle(dragon.r[1], bearing)) > 1.05 && enemy.cycle % 2 === 1)return 'sweep';
  return ['bite', 'sweep', 'lunge', 'flare'][enemy.cycle % 4];
}
function beginVault() {
  enemy.ai = 'ascend';
  enemy.t = .95;
  enemy.lift = 0;
  enemy.cycle++;
  enemy.origin = dragon.p.slice();
  enemy.target = hunter.p.slice();
  particles(dragon.p, 17, 'dust');
  sound('roar');
  notify('SKYFALL   /   Clear the landing zone');
}
function flightTick(dt) {
  if (enemy.ai === 'ascend') {
    const f = clamp(1 - enemy.t / .95, 0, 1);
    enemy.lift = 2.35 * Math.sin(f * Math.PI * .5);
    dragon.r[1] += angle(dragon.r[1], toward(dragon.p, enemy.target)) * Math.min(1, dt * 4);
    if (enemy.t <= 0) {
      enemy.ai = 'dive';
      enemy.t = .55;
    }
    return true;
  }
  if (enemy.ai !== 'dive') {
    enemy.lift = Math.max(0, (enemy.lift || 0) - dt * 5);
    return false;
  }
  const f = clamp(1 - enemy.t / .55, 0, 1), s = f * f * (3 - 2 * f);
  dragon.p[0] = clamp(mix(enemy.origin[0], enemy.target[0], s), -10.5, 10.5);
  dragon.p[2] = clamp(mix(enemy.origin[2], enemy.target[2], s), -10.5, 10.5);
  enemy.lift = 2.35 * (1 - f * f);
  if (enemy.t <= 0) {
    enemy.lift = 0;
    enemy.ai = 'recover';
    enemy.t = 2.1;
    enemy.exhaust++;
    g.shock = {p: [dragon.p[0], height(dragon.p[0], dragon.p[2]), dragon.p[2]], t: .6, r: 3.05};
    particles(g.shock.p, 32, 'dust');
    g.shake = 6;
    sound('hit');
    if (planar(dragon.p, hunter.p) < 3.05)hurt(30 + g.tier * 4);
  }
  return true;
}
function drawLandingMark(c) {
  if (!['ascend', 'dive'].includes(enemy.ai))return;
  const x = clamp(enemy.target[0], -10.5, 10.5), z = clamp(enemy.target[2], -10.5, 10.5), r = 3.05;
  c.save();
  c.strokeStyle = '#e89b58ba';
  c.lineWidth = 1.5;
  c.fillStyle = 'rgba(218,128,62,.09)';
  c.beginPath();
  for (let k = 0; k <= 56; k++) {
    let a = TAU * k / 56, px = x + r * Math.cos(a), pz = z + r * Math.sin(a), q = project([px, height(px, pz) + .03, pz]);
    if (!k)c.moveTo(...q); else c.lineTo(...q);
  }
  c.fill();
  c.stroke();
  c.restore();
}
