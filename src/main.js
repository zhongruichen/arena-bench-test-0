/* Input is intent-based; pointer capture prevents stuck sticks and charges when
   fingers leave the canvas. Menus and background tabs never advance combat. */
let drag = null, stickId = null, prev = 0, bank = 0, lastHud = -1, forceFrame = true;
function guardOn() {
  if (!g.act && !g.panel && g.st >= 8 && enemy.hp > 0) {
    g.guard = true;
    g.guardTime = g.time;
  }
}
function cycleArm() {
  if (weaponSet((guild.weapon + 1) % 3))notify('Equipped  /  ' + arms[guild.weapon].name); else notify('Finish the current action first');
}
function bindPointer() {
  canvas.addEventListener('contextmenu', e => e.preventDefault());
  canvas.addEventListener('pointerdown', e => {
    if (g.panel || drag)return;
    e.preventDefault();
    if (e.pointerType === 'touch')document.body.classList.add('gamepad');
    if (e.button !== 0 && e.button !== 2)return;
    canvas.setPointerCapture(e.pointerId);
    drag = {id: e.pointerId, x: e.clientX, y: e.clientY, lastX: e.clientX, lastY: e.clientY, moved: false, heavy: e.button === 2};
    if (drag.heavy) {
      g.heavyDown = true;
      requestAction('heavy');
    }
  });
  canvas.addEventListener('pointermove', e => {
    if (!drag || e.pointerId !== drag.id || drag.heavy || g.panel)return;
    let dx = e.clientX - drag.lastX, dy = e.clientY - drag.lastY;
    if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 4)drag.moved = true;
    if (drag.moved) {
      g.lock = false;
      g.view -= dx * .0064;
      g.pitch = clamp(g.pitch + dy * .019, -1.1, 6.5);
    }
    drag.lastX = e.clientX;
    drag.lastY = e.clientY;
  });
  function end(e, cancel) {
    if (!drag || e.pointerId !== drag.id)return;
    if (!cancel && !drag.heavy && !drag.moved)requestAction('light');
    g.heavyDown = false;
    drag = null;
  }
  canvas.addEventListener('pointerup', e => end(e, false));
  canvas.addEventListener('pointercancel', e => end(e, true));
  canvas.addEventListener('lostpointercapture', e => end(e, true));
  canvas.addEventListener('wheel', e => {
    e.preventDefault();
    if (!g.panel)g.zoom = clamp(g.zoom + Math.sign(e.deltaY) * .06, .68, 1.45);
  }, {passive: false});
}
const stickEl = $('stick');
function stickMove(e) {
  if (stickId !== e.pointerId)return;
  let r = stickEl.getBoundingClientRect(), x = (e.clientX - r.left - r.width * .5) / (r.width * .4), y = (e.clientY - r.top - r.height * .5) / (r.height * .4), m = Math.max(1, Math.hypot(x, y));
  stick = [x / m, y / m];
  g.stickSprint = m > 1.15;
  stickEl.firstElementChild.style.transform = `translate(${stick[0]*r.width*.29}px,${stick[1]*r.height*.29}px)`;
}
stickEl.addEventListener('pointerdown', e => {
  if (g.panel || stickId !== null)return;
  e.preventDefault();
  stickId = e.pointerId;
  stickEl.setPointerCapture(e.pointerId);
  stickMove(e);
});
stickEl.addEventListener('pointermove', stickMove);
function endStick(e) {
  if (e.pointerId === stickId) {
    stickId = null;
    g.stickSprint = false;
    stick = [0, 0];
    stickEl.firstElementChild.style.transform = '';
  }
}
for (let k of ['pointerup', 'pointercancel', 'lostpointercapture'])stickEl.addEventListener(k, endStick);
document.querySelectorAll('[data-act]').forEach(b => {
  b.addEventListener('pointerdown', e => {
    if (g.panel)return;
    e.preventDefault();
    b.setPointerCapture(e.pointerId);
    if (b.dataset.act === 'heavy')g.heavyDown = true;
    if (b.dataset.act === 'guard')guardOn(); else requestAction(b.dataset.act);
  });
  for (let k of ['pointerup', 'pointercancel', 'lostpointercapture'])b.addEventListener(k, () => {
    if (b.dataset.act === 'heavy')g.heavyDown = false;
    if (b.dataset.act === 'guard')g.guard = false;
  });
});
window.addEventListener('keydown', e => {
  if (e.ctrlKey || e.altKey || e.metaKey)return;
  let k = e.code;
  if (k === 'Escape') {
    e.preventDefault();
    if (e.repeat)return;
    if (g.panel)closePanel(); else openPanel('pause');
    return;
  }
  if (g.panel) {
    if (k === 'Tab') {
      const nodes = Array.from($('dialog').querySelectorAll('button:not(:disabled):not([hidden])'));
      if (nodes.length) {
        let first = nodes[0], last = nodes.at(-1);
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    }
    return;
  }
  if (['Space', 'Tab', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(k))e.preventDefault();
  keys.add(k);
  if (e.repeat)return;
  switch (k) {
    case 'KeyJ' : requestAction('light'); break;
    case 'KeyK' : g.heavyDown = true; requestAction('heavy'); break;
    case 'Space' : requestAction('dodge'); break;
    case 'KeyQ' : guardOn(); break;
    case 'KeyE' : requestAction('use'); break;
    case 'KeyF' : toggleLock(); break;
    case 'Tab' : cycleArm(); break;
    case 'KeyM' : openPanel('map'); break;
    case 'Digit1' :
    case 'Digit2' :
    case 'Digit3' : itemPick(Number(k.slice(-1)) - 1, false); break;
    case 'KeyH' : openPanel('controls'); break;
  }
});
window.addEventListener('keyup', e => {
  keys.delete(e.code);
  if (e.code === 'KeyK')g.heavyDown = false;
  if (e.code === 'KeyQ')g.guard = false;
});
$('brand').addEventListener('click', e => {
  e.preventDefault();
  closePanel();
});
document.querySelectorAll('.nav').forEach(b => b.addEventListener('click', () => {
  if (g.panel === b.dataset.panel)closePanel(); else openPanel(b.dataset.panel);
}));
$('pauser').addEventListener('click', () => g.panel ? closePanel() : openPanel('pause'));
$('sound').addEventListener('click', toggleSound);
$('controls').addEventListener('click', () => openPanel('controls'));
$('dismiss').addEventListener('click', closePanel);
$('scrim').addEventListener('click', e => {
  if (e.target === $('scrim'))closePanel();
});
$('switch').addEventListener('click', cycleArm);
$('objective').addEventListener('click', () => g.interact ? requestAction('interact') : openPanel('ledger'));
$('pouch').addEventListener('click', e => {
  let b = e.target.closest('[data-slot]');
  if (b)itemPick(Number(b.dataset.slot), true);
});
$('mapButton').addEventListener('click', () => openPanel('map'));
window.addEventListener('blur', () => {
  releaseInput();
  if (g.engaged && !g.panel && g.mode === 'hunt')openPanel('pause');
});
document.addEventListener('visibilitychange', () => {
  ambient();
  prev = 0;
  bank = 0;
  if (document.hidden) {
    releaseInput();
    if (g.engaged && !g.panel)openPanel('pause');
  }
});
window.addEventListener('resize', () => {
  resize();
  forceFrame = true;
});
if (matchMedia('(pointer: coarse)').matches)document.body.classList.add('gamepad');
function paint() {
  pose();
  if (gpu)gpu(g.time); else software(g.time);
  effects(g.time);
  if (!reduced && g.shake > .4) {
    let transform = `scale(1.012) translate(${Math.sin(g.time*134)*g.shake*.48}px,${Math.cos(g.time*95)*g.shake*.36}px)`;
    canvas.style.transform = fx.style.transform = transform;
  } else canvas.style.transform = fx.style.transform = '';
}
function frame(now) {
  requestAnimationFrame(frame);
  if (document.hidden)return;
  let delta = prev ? Math.max(0, (now - prev) / 1000) : 1 / 60;
  prev = now;
  if (!g.panel) {
    bank += Math.min(delta, .12);
    const h = 1 / 90;
    while (bank >= h && !g.panel) {
      if (keys.has('KeyZ') || keys.has('KeyX')) {
        g.view += (keys.has('KeyX') ? 1 : -1) * h * 1.45;
        g.lock = false;
      }
      step(h);
      bank -= h;
    }
    cameraStep(Math.min(delta, .1));
  } else bank = 0;
  let targetFPS = gpu ? 60 : 24;
  if (forceFrame || (!g.panel && now - lastRender >= 1000 / targetFPS - 1)) {
    paint();
    lastRender = now;
    forceFrame = false;
  }
  if (now - lastHud > 80 || hudDirty) {
    syncHUD();
    mapDraw($('map'));
    lastHud = now;
  }
  if (!g.panel && gpu && delta > .055 && delta < .4)slowFrames++; else slowFrames = Math.max(0, slowFrames - .33);
  if (slowFrames > 45 && quality > .66) {
    quality = Math.max(.65, quality - .14);
    resize();
    slowFrames = 0;
  }
}
blades.forEach((b, i) => b.show = i === guild.weapon);
prepareMap();
resize();
bindPointer();
cameraStep(1);
pose();
mapDraw($('map'));
syncHUD();
requestAnimationFrame(frame);
