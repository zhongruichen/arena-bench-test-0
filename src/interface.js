const icon = id => `<svg aria-hidden="true"><use href="#${id}"/></svg>`, pad = n => String(n).padStart(2, '0');
const bodyEl = $('panelBody');
let guideTab = 'bestiary', requestedTier = 0, focusBefore = null, smithNote = '', hudStamp = '', lastBearing = Infinity;
const names = {
  guide: ['NATURALIST ARCHIVE  /  VOL. I', 'Field guide'],
  smithy: ['GUILD WORKSHOP  /  ARMORY', 'The smithy'],
  pause: ['EXPEDITION  /  SUSPENDED', 'Hunt paused'],
  controls: ['HUNTER HANDBOOK  /  INPUT', 'Field controls'],
  ledger: ['GUILD DISPATCH  /  CONTRACTS', 'Contract board'],
  confirm: ['GUILD DISPATCH  /  REDEPLOY', 'Leave this hunt?'],
  reward: ['FIELD CONTRACT  /  FULFILLED', 'Contract complete'],
  down: ['EXPEDITION  /  RECOVERY', 'Hunter fainted'],
  map: ['SURVEY ARCHIVE  /  SECTOR 04', 'Ashen Reach']
};
const btn = (name, cmd, primary = false, off = false) => `<button class="${primary?'action':'alt'}" data-ui="${cmd}" ${off?'disabled':''}>${name}</button>`;
function row(a, b) {
  return `<div class="modalrow"><strong>${a}</strong><span>${b}</span></div>`;
}
function cards(entries) {
  return `<div class="guidegrid">${entries.map(([a,b])=>`<div><b>${a}</b><small>${b}</small></div>`).join('')}</div>`;
}
function releaseInput() {
  keys.clear();
  stick = [0, 0];
  g.stickSprint = false;
  g.heavyDown = g.guard = false;
  g.buffer = null;
  let k = $('stick').firstElementChild;
  if (k)k.style.transform = '';
  drag = null;
  stickId = null;
}
function openPanel(id) {
  if (id === 'hunt') {
    closePanel();
    return;
  }
  if (g.mode === 'down' && id !== 'down')id = 'down';
  if (!names[id])return;
  if (!g.panel)focusBefore = document.activeElement;
  g.panel = id;
  ambient();
  releaseInput();
  $('scrim').hidden = false;
  $('panelKicker').textContent = names[id][0];
  $('panelTitle').textContent = names[id][1];
  $('dismiss').hidden = id === 'down';
  document.querySelectorAll('.nav').forEach(b => b.classList.toggle('active', b.dataset.panel === (['smithy', 'guide'].includes(id) ? id : 'hunt')));
  renderPanel();
  ($('dismiss').hidden ? bodyEl.querySelector('button') : $('dismiss'))?.focus({preventScroll: true});
}
function closePanel() {
  if (g.mode === 'down')return;
  g.panel = '';
  ambient();
  $('scrim').hidden = true;
  releaseInput();
  document.querySelectorAll('.nav').forEach(b => b.classList.toggle('active', b.dataset.panel === 'hunt'));
  if (focusBefore?.isConnected)focusBefore.focus({preventScroll: true});
  focusBefore = null;
  hudDirty = true;
}
function materials() {
  return `<div class="inventory"><span>Scale ×${guild.scale}</span><span>Iron ore ×${guild.ore}</span><span>Horn ×${guild.horn}</span><span>Tail ×${guild.tail}</span></div>`;
}
function recipe(i) {
  let lv = i === 3 ? guild.armor : guild.levels[i];
  return {scale: 3 + lv * 2, ore: 1 + Math.floor(lv / 2), horn: lv >= 2 && i !== 1 ? 1 : 0, tail: lv >= 2 && i === 1 ? 1 : 0};
}
const matLabel = {scale: 'scale', ore: 'ore', horn: 'horn', tail: 'tail'};
function affordable(c) {
  return Object.entries(c).every(([k, v]) => guild[k] >= v);
}
function forge(i) {
  if (!Number.isInteger(i) || i < 0 || i > 3 || g.act)return false;
  let lv = i === 3 ? guild.armor : guild.levels[i], c = recipe(i);
  if (lv >= 5 || !affordable(c))return false;
  for (let [k, v] of Object.entries(c))guild[k] -= v;
  if (i === 3)guild.armor++; else guild.levels[i]++;
  persist();
  sound('forge');
  smithNote = (i === 3 ? 'Trailguard mail' : arms[i].name) + ' reinforced to +' + (lv + 1);
  hudDirty = true;
  return true;
}
function guideContent() {
  let tabs = ['bestiary', 'moves', 'fieldcraft', 'zh'];
  let s = `<div class="tabs">${tabs.map(t=>`<button class="${guideTab===t?'selected':''}" data-ui="tab:${t}">${({bestiary:'Bestiary',moves:'Move lists',fieldcraft:'Fieldcraft',zh:'中文手册'})[t]}</button>`).join('')}</div>`;
  if (guideTab === 'zh') return s + '<p lang="zh-CN">首份契约已接取。按 W 靠近烬颚龙，等待攻击空隙再出手；不必等到出现菜单才能开始狩猎。</p>' + cards([
    ['移动与观察', 'WASD / 方向键移动，Shift 奔跑，拖动画面旋转视角，滚轮缩放，F 锁定。手机使用左摇杆，推过外圈可奔跑，拖动原野转向。'],
    ['派生与反击', '左键 / J 轻击，右键 / K 重击。轻 → 轻 → 重可触发专属终结技。大剑和重锤能长按蓄力；长刃连击积攒气势并由重击消耗。'],
    ['回避与防御', '空格翻滚，Q 面向巨龙防御。长刃须在命中前四分之一秒内格挡。成功后立即攻击可打出反击。升空时离开落点标记。'],
    ['部位与硬直', '头部肉质最软。破角削弱冲撞，断尾缩短扫尾范围。锤击头部更易打出硬直，但不能断尾。疲劳时把握连续攻击机会。'],
    ['道具与采集', '1–3 选择回复药、口粮、砥石，E 使用。手机点选道具后再点一次使用。靠近草药、果实或矿脉时，E 或左下目标按钮可以采集。'],
    ['剥取与锻造', '击倒后走近尸体，按 E 或点击目标按钮剥取；断尾可单独剥取。在 Smithy 消耗素材强化武器和防具。点击契约目标进入任务板，接受下一阶狩猎。']
  ]) + `<div class="actions">${btn('返回狩猎','resume',true)}</div>`;
  if (guideTab === 'bestiary')return s + `<div class="specimen"><div><small class="modalmeta">SPECIMEN 001  ·  ELDER WYVERN</small><h3>Cindermaw</h3><small>Fire affinity &nbsp; / &nbsp; Highland apex</small></div><canvas id="specimenPlate" width="310" height="174" aria-label="Field illustration of Cindermaw"></canvas></div><p>Its russet wing sails catch the highland thermals. Beneath the crown of horn, overlapping basalt scutes protect a far softer throat.</p>` + cards([
    ['Crown horns · ×1.35', 'Strike the head to shatter both horns. Maul impacts build more than twice the stagger.'],
    ['Tail · ×1.16', 'Cut the tail with either blade. A severed tail stays on the field and can be carved separately.'],
    ['Chest · ×0.86', 'Thick armor absorbs part of each hit. Move around the forelegs for a better angle.'],
    ['Flank · ×1.02', 'A reliable opening after a lunge. Short chains leave enough stamina to evade.']
  ]) + `<p class="fieldnote">Field note — The wing lift precedes a bite. A full coil signals a sweeping tail. If the throat flares, move sideways.</p>`;
  if (guideTab === 'moves')return s + `<p>Link a light <kbd>L</kbd> or heavy <kbd>H</kbd> strike during recovery. Commands buffer for 380 ms; finish the next input within 610 ms to continue.</p>` + arms.map((w, i) => `<div class="movelist"><b>${w.name}</b><small>${w.style}</small><div>${Object.entries(chainRoutes[i]).map(([seq,[name]])=>`<span>${seq.split('').map(k=>`<kbd>${k}</kbd>`).join(' › ')} &nbsp;${name}</span>`).join('')}</div></div>`).join('');
  return s + `<p>Each contract begins with a fresh pouch. Only committed item animations consume a charge. Forage at marked plants to refill supplies.</p>` + cards([
    ['Vitality', 'A field potion recovers 58 health. A ration restores all stamina. Tap a pouch slot twice to select, then use it.'],
    ['Blade care', 'Strikes spend sharpness. Below 20% your damage drops; a whetstone restores the full edge. Each weapon has its own edge.'],
    ['Guard & riposte', 'Hold Q facing the target. A timely parry costs less stamina. Longblades require precise timing; attack immediately for a riposte.'],
    ['Carve & forge', 'Approach a slain wyvern or a severed tail. Press E, or tap the objective. Spend the recovered materials at the smithy.']
  ]);
}
function renderPanel() {
  let s = '', id = g.panel;
  if (id === 'guide')s = guideContent();
  if (id === 'smithy') {
    s = `<small class="modalmeta">MATERIAL CHEST</small>${materials()}<p>Reinforce a weapon for +17% base damage per level, or upgrade your mail for 9% damage reduction per level.</p>`;
    for (let i = 0; i < 4; i++) {
      let w = arms[i], lv = i === 3 ? guild.armor : guild.levels[i], c = recipe(i), sel = guild.weapon === i;
      s += `<div class="gearcard">${icon(i===3?'crest':i===2?'anvil':'sword')}<div><strong>${i===3?'Trailguard Mail':w.name} <em>+${lv}</em></strong><small>${lv===5?'Masterwork':Object.entries(c).filter(([,v])=>v).map(([k,v])=>`${v} ${matLabel[k]}`).join(' · ')}</small></div><div class="gearbuttons">${i<3?btn(sel?'Equipped':'Equip','equip:'+i,false,sel||!!g.act):''}${btn(lv===5?'Max level':'Forge','forge:'+i,true,lv>=5||!affordable(c)||!!g.act)}</div></div>`;
    }
    s += `<div class="notice" role="status">${g.act?'Finish your current action before changing gear.':smithNote||'Hunt and carve Cindermaw to recover scales and crown horns.'}</div>`;
  }
  if (id === 'controls') {
    s = `<div class="controlsgrid">${[['Movement','W A S D / arrows'],['Sprint','Shift + move'],['Light attack','LMB / J'],['Heavy / charge','RMB / hold K'],['Evade','Space'],['Guard / parry','Hold Q'],['Camera orbit','Drag / Z X'],['Change zoom','Wheel'],['Target lock','F'],['Select item','1 / 2 / 3'],['Use / carve / gather','E'],['Cycle weapon','Tab'],['Area map','M'],['Pause / resume','Esc']].map(([a,b])=>`<div><span>${a}</span><kbd>${b}</kbd></div>`).join('')}</div><p>Touch: use the left stick to move, drag the field to orbit and hold Heavy to charge. Select a pouch slot, then tap again to use. Tap the map to survey or the objective to interact.</p><div class="actions">${btn('Return to hunt','resume',true)}${btn('View move lists','moves')}</div>`;
  }
  if (id === 'pause') {
    s = `<p>Your expedition is suspended. Equipment, guild rank and carved materials are saved on this device.</p>` + row('Active contract', chapters[g.tier].name) + row('Hunter rank', 'HR ' + pad(guild.kills + 1)) + row('Renderer', gpu ? 'WebGL · dynamic shadows' : 'Canvas · software renderer') + `<div class="actions">${btn('Resume hunt','resume',true)}${btn('Field controls','controls')}${btn('Contract board','ledger')}${btn(guild.sound?'Sound: on':'Sound: off','audio')}</div>`;
  }
  if (id === 'ledger') {
    s = `<p>Guild contracts bring fresh supplies and stronger quarry. Carve a fallen target to register a clear and unlock the next rank.</p>` + chapters.map((c, i) => `<div class="gearcard"><span class="contractno">0${i+1}</span><div><strong>${c.name}</strong><small>${c.tier} · ${c.scales} scales · 2 iron ore</small></div>${btn(i>guild.kills?'HR '+pad(i+1):i===g.tier&&!g.carved?'Active · return':'Accept hunt','quest:'+i,i<=guild.kills,i>guild.kills)}</div>`).join('');
    if (!g.carved)s += `<div class="actions">${btn('Restart current hunt','restart')}</div>`;
  }
  if (id === 'confirm') {
    s = `<p>Redeploy for <strong>${chapters[requestedTier].name}</strong>? Current target damage and uncarved parts will be lost. Your guild materials and equipment are safe.</p><div class="actions">${btn('Accept & deploy','deploy',true)}${btn('Stay on this hunt','resume')}</div>`;
  }
  if (id === 'down') {
    s = `<p>The field team brought you back to camp. Reprovision and take the contract again. Previously collected guild materials are safe.</p>` + row('Quarry remaining', Math.ceil(enemy.hp / enemy.max * 100) + '% vitality') + `<div class="actions">${btn('Retry contract','retry',true)}</div>`;
  }
  if (id === 'reward') {
    s = `<div class="rewardseal">${icon('crest')}<div><small class="modalmeta">GUILD VERIFIED</small><h3>${chapters[g.tier].name}</h3></div></div>` + row('Cinder scales', '+' + chapters[g.tier].scales) + row('Iron ore', '+2') + (!horns.show ? row('Crown horn', '+1') : '') + row('Hunter rank', 'HR ' + pad(guild.kills + 1)) + `<div class="actions">${btn('Visit smithy','smithy',true)}${btn('Next contract','ledger')}${btn('Return to field','resume')}</div>`;
  }
  if (id === 'map') {
    s = `<div class="atlas"><canvas id="atlas" width="368" height="368"></canvas><div><small class="modalmeta">SURVEY NOTES</small><h3>Highlands</h3><p>A basalt basin beneath the northern snow line. Follow the old survey standards into the wyvern's territory.</p><div class="legend"><i>▲</i> Hunter<br><b>◆</b> Cindermaw<br><em>•</em> Highland grazers<br><strong>✧</strong> Supply node</div></div></div><div class="actions">${btn('Return to hunt','resume',true)}${btn(g.lock?'Release target lock':'Lock on target','lock',false,enemy.hp<=0)}</div>`;
  }
  bodyEl.innerHTML = s;
  if (id === 'guide' && guideTab === 'bestiary') specimenPlate($('specimenPlate'));
  if (id === 'map')mapDraw($('atlas'), 368);
}
bodyEl.addEventListener('click', e => {
  let el = e.target.closest('[data-ui]');
  if (!el || el.disabled)return;
  let [cmd, v] = el.dataset.ui.split(':'), i = Number(v);
  switch (cmd) {
    case 'resume' : closePanel(); break;
    case 'tab' : guideTab = v; renderPanel(); break;
    case 'moves' : guideTab = 'moves'; openPanel('guide'); break;
    case 'equip' : if (weaponSet(i)) {
      smithNote = arms[i].name + ' equipped';
      renderPanel();
    } break;
    case 'forge' : if (forge(i))renderPanel(); break;
    case 'quest' : if (i > guild.kills)break; if (i === g.tier && !g.carved) {
      closePanel();
      break;
    } requestedTier = i; if (g.carved || g.mode === 'ready')resetHunt(i); else openPanel('confirm'); break;
    case 'restart' : requestedTier = g.tier; openPanel('confirm'); break;
    case 'deploy' : resetHunt(requestedTier); break;
    case 'retry' : resetHunt(g.tier); break;
    case 'audio' : toggleSound(); renderPanel(); break;
    case 'lock' : closePanel(); toggleLock(); break;
    default : openPanel(cmd);
  }
});
function toggleSound() {
  guild.sound = !guild.sound;
  ambient();
  persist();
  if (guild.sound)sound('item');
  hudDirty = true;
  syncHUD();
}
function toggleLock() {
  if (enemy.hp <= 0)return;
  g.lock = !g.lock;
  notify(g.lock ? 'Target locked · Cindermaw' : 'Target lock released');
}
function itemPick(i, use) {
  if (g.panel || g.mode === 'down')return;
  let same = g.item === i;
  g.item = i;
  hudDirty = true;
  if (use && same) {
    useItem(false);
  } else notify(items[i].name + ' selected · E to use', 1.4);
}
function syncHUD() {
  let t = performance.now() / 1000, stat = [Math.ceil(g.hp), Math.ceil(g.st), Math.round(g.sharp)].join('/');
  if (hudStamp !== stat) {
    hudStamp = stat;
    $('healthbar').style.width = g.hp + '%';
    $('stambar').style.width = g.st + '%';
    $('sharpbar').style.width = g.sharp + '%';
    $('healthnum').textContent = Math.ceil(g.hp);
    $('stamnum').textContent = Math.ceil(g.st);
  }
  if (hudDirty) {
    $('weaponname').textContent = arms[guild.weapon].name + (guild.levels[guild.weapon] ? ' +' + guild.levels[guild.weapon] : '');
    $('rank').textContent = 'HR ' + pad(1 + guild.kills);
    $('sound').innerHTML = icon(guild.sound ? 'volume' : 'mute');
    $('sound').setAttribute('aria-label', guild.sound ? 'Mute sound' : 'Enable sound');
    $('sound').setAttribute('aria-pressed', guild.sound);
    $('goal').textContent = g.interact || (g.mode === 'done' ? 'View next contract' : enemy.hp <= 0 ? 'Approach & carve the wyvern' : 'Slay the Cindermaw');
    $('count').textContent = enemy.hp <= 0 ? '1 / 1' : '0 / 1';
    document.querySelector('.contract .eyebrow').innerHTML = `<span class="goldline"></span>FIELD CONTRACT <em>/</em> 00${g.tier+1}`;
    $('pouch').innerHTML = items.map((it, i) => `<button class="slot ${g.item===i?'active':''}" data-slot="${i}" aria-label="${it.name}, ${g.stock[i]} left" aria-pressed="${g.item===i}" title="${it.name} · select, then click to use"><small>${i+1}</small>${icon(it.icon)}<b>×${g.stock[i]}</b></button>`).join('');
    $('toast').textContent = msg;
    hudDirty = false;
  }
  $('toast').classList.toggle('on', !!msg && t < msgUntil);
  let call = g.act ? (g.act.kind === 'attack' ? g.history.split('').join(' › ') + '   /   ' : '') + g.act.name + (g.act.charge > .25 ? '  ' + Math.round(Math.min(1, g.act.charge) * 100) + '%' : '') : g.guard ? 'GUARD STANCE' : g.interact ? '[ E ]   ' + g.interact : g.counterUntil > g.time ? 'RIPOSTE WINDOW' : g.engaged && enemy.hp > 0 ? (enemy.fury ? 'ENRAGED' : enemy.ai === 'rest' ? 'EXHAUSTED' : 'IN COMBAT') : '';
  if (g.act?.kind === 'attack' && g.act.hit) call += ' · ' + g.selectedPart;
  $('callout').textContent = call.toUpperCase();
  let deg = Math.round(-g.view * 180 / Math.PI);
  if (deg !== lastBearing) {
    lastBearing = deg;
    let compass = '', dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
    for (let k = -13; k <= 13; k++) {
      let tick = Math.floor(deg / 5) + k, n = ((tick * 5) % 360 + 360) % 360, pos = 50 + (tick * 5 - deg) * 1.11;
      if (pos < 0 || pos > 100)continue;
      let label = n % 45 === 0 ? dirs[n / 45] : n % 15 === 0 ? n : '';
      compass += `<span style="left:${pos}%" class="${label?'':'tick'}">${label}</span>`;
    }
    $('bearings').innerHTML = compass;
  }
}
