/* The field and its atlas share these resource entities and interaction radii. */
const deposits = [{type: 'herb', name: 'Gather kingsleaf', p: [-4.7, 0, 2.65]}, {type: 'ore', name: 'Mine iron seam', p: [4.9, 0, -3.2]}, {type: 'fruit', name: 'Gather emberfruit', p: [-6.3, 0, -4.1]}];
for (let n of deposits) {
  n.p[1] = height(n.p[0], n.p[2]);
  n.model = new Joint(n.p);
  if (n.type === 'ore') {
    for (let k = 0; k < 7; k++) {
      let a = k * TAU / 7, p = [.31 * Math.cos(a), -.03, .29 * Math.sin(a)];
      tube(n.model, [p, add(p, [.09, .31, .03]), add(p, [.13, .45 + range(.05, .28), .08])], [.12, .128, .004], k % 2 ? '#91aba6' : '#6e938f', 5);
    }
  } else for (let i = 0; i < 9; i++) {
    let a = i * TAU / 9, p = [.31 * Math.sin(a), .32 + range(-.06, .16), .3 * Math.cos(a)];
    tube(n.model, [V(), p], [.019, .012], '#6a7251', 4);
    for (let s of [-1, 1]) {
      let q = mul(p, .65);
      geom(n.model, [q, add(q, [s * .13, .096, .04]), add(p, [s * .17, .027, .086]), add(p, [s * .05, -.12, .048])], [[0, 1, 2], [0, 2, 3]], n.type === 'herb' ? '#6e8d63' : '#7f8254');
    }
    oval(n.model, p, n.type === 'fruit' ? [.049, .049, .049] : [.038, .067, .038], n.type === 'fruit' ? '#be7048' : '#c4c590', 5, 3);
  }
}
function finishGather(n) {
  if (!n || !n.model.show || planar(n.p,hunter.p)>=1.7) return;
  const slot = n.type === 'herb' ? 0 : 1;
  if (n.type !== 'ore' && g.stock[slot] >= 9) {
    notify('Pouch full · supply left in the field');
    return;
  }
  n.model.show = false;
  if (n.type === 'ore') {
    guild.ore += 1;
    persist();
    notify('Gathered  /  Iron ore ×1');
  } else {
    const gain = Math.min(2,9-g.stock[slot]);
    g.stock[slot] += gain;
    notify('Gathered  /  ' + items[slot].name + ' ×' + gain);
  }
  sound('item');
  hudDirty = true;
}
