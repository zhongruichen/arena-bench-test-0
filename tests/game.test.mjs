import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {build} from '../scripts/build.mjs';
import {harness} from './runtime.mjs';

const h=harness();
const run=s=>h.eval(s);
const tick=(t)=>run(`for(let n=0;n<${Math.ceil(t*90)};n++)step(1/90)`);
function fresh(){run(`Object.assign(guild,fresh());resetHunt(0);weaponSet(0);pose()`)}

test('portable build is current and contains no runtime dependency',async()=>{
  await build(true);
  const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
  assert.doesNotMatch(html,/<(?:script|link|img)[^>]*(?:src|href)="(?:https?:|src\/)/i);
  assert.doesNotMatch(html,/\/\*(?:SCRIPT|STYLE)\*\//);
});

test('desktop boot renders thousands of real projected facets with no GPU',()=>{
  h.frame();assert(h.draws>4500);assert.equal(run('g.mode'),'ready');
  assert.equal(h.ids.get('weaponname').textContent,'Iron Greatsword');
  tick(4);assert.equal(run('g.hp'),100);assert.equal(run('g.engaged'),false);
});

test('all menus, guide tabs, map, smithy and keyboard pause are reachable',()=>{
  for(const name of ['guide','smithy','controls','ledger','map','pause']){
    run(`openPanel('${name}')`);assert.equal(run('g.panel'),name);assert(h.ids.get('panelBody').innerHTML.length>100);
  }
  h.key('Escape');h.nav[1].emit('click');h.ui('tab:moves');assert.match(h.ids.get('panelBody').innerHTML,/Crown breaker/);
  h.nav[2].emit('click');h.ui('equip:1');assert.equal(run('guild.weapon'),1);assert.equal(run('blades[1].show'),true);
  h.ids.get('dismiss').emit('click');h.ids.get('pauser').emit('click');assert.equal(run('g.panel'),'pause');
  let t=run('g.time');tick(2);assert.equal(run('g.time'),t);h.key('Escape');
});

test('pointer distinguishes tap from look, cancel releases a held heavy',()=>{
  fresh();let c=h.ids.get('world');c.emit('pointerdown',{pointerId:4,clientX:12,clientY:20,button:0});
  c.emit('pointermove',{pointerId:4,clientX:50,clientY:20});c.emit('pointerup',{pointerId:4});
  assert.notEqual(run('g.view'),0);assert.equal(run('g.act'),null);
  c.emit('pointerdown',{pointerId:5,clientX:15,clientY:20,button:2});assert.equal(run('g.heavyDown'),true);
  c.emit('pointercancel',{pointerId:5});assert.equal(run('g.heavyDown'),false);
});

test('full health and empty stocks do not spend items; interrupted use is free',()=>{
  fresh();run('useItem()');assert.equal(run('g.act'),null);assert.equal(run('g.stock[0]'),5);
  run('g.hp=35;useItem();hurt(5)');tick(.5);assert.equal(run('g.stock[0]'),5);
  run('useItem()');tick(1);assert.equal(run('g.hp'),88);assert.equal(run('g.stock[0]'),4);
  run('g.stock[0]=0;useItem()');assert.equal(run('g.act'),null);
});

test('part absorption, breakage, severing restrictions and one-time carving',()=>{
  fresh();run(`let blow={power:86,type:'heavy'};let headPart=partVolumes()[0];damagePart(headPart,blow)`);
  assert.equal(run('horns.show'),false);assert.equal(run('enemy.hp'),420-Math.round(86*1.35));
  run(`weaponSet(2);damagePart(partVolumes().at(-1),{power:102,type:'heavy'})`);assert.equal(run('tail.show'),true);
  run(`weaponSet(0);damagePart(partVolumes().at(-1),{power:102,type:'heavy'})`);assert.equal(run('tail.show'),false);
  assert.equal(run(`partVolumes().some(p=>p.id==='Tail')`),false);
  run(`hunter.p=g.tailDrop.slice();updateInteraction();interact()`);assert.equal(run('g.act.isTail'),true);
  tick(1.6);assert.equal(run('guild.tail'),1);run('carve({isTail:true})');assert.equal(run('guild.tail'),1);
});

test('input buffering gives weapon-specific mixed finishers; no hits outside range',()=>{
  fresh();run('hunter.p=[-11,0,11];requestAction("light")');tick(.51);run('requestAction("light")');
  assert.equal(run('g.buffer.kind'),'light');tick(.32);assert.equal(run('g.history'),'LL');
  tick(.49);run('requestAction("heavy")');tick(.22);assert.equal(run('g.act.name'),'True charged cleave');
  assert.equal(run('enemy.hp'),420);tick(2);run('requestAction("light")');assert.equal(run('g.history'),'L');
});

test('charged attack holds, releases and cannot be extended indefinitely',()=>{
  fresh();run(`hunter.p=[-11,0,11];g.heavyDown=true;requestAction('heavy')`);tick(.9);
  assert(run('g.act.charge')>.3);assert(run('g.act.t/g.act.d')<.49);
  tick(1.6);assert.equal(run('g.act'),null);assert.equal(run('enemy.hp'),420);
});

test('dodge and guard obey stamina, facing and recovery rules',()=>{
  fresh();run(`g.st=3;requestAction('dodge')`);assert.equal(run('g.act'),null);
  run(`g.st=100;requestAction('dodge');hurt(30)`);assert.equal(run('g.hp'),100);assert.equal(run('g.st'),82);
  tick(.6);run('hunter.r[1]=toward(hunter.p,dragon.p);guardOn();hurt(40)');assert.equal(run('g.hp'),100);
  assert(run('g.counterUntil>g.time'));run(`requestAction('light')`);assert.match(run('g.act.name'),/Riposte/);
});

test('sharpness belongs to each weapon; gathering removes the actual field node',()=>{
  fresh();run('g.sharp=12;weaponSet(1);weaponSet(0)');assert.equal(run('g.sharp'),12);
  run(`let node=deposits[1];hunter.p=node.p.slice();updateInteraction();requestAction('interact')`);tick(1);
  assert.equal(run('guild.ore'),3);assert.equal(run('deposits[1].model.show'),false);run('finishGather(deposits[1])');assert.equal(run('guild.ore'),3);
});

test('enrage, attack windups, exhaustion, faint and restart are recoverable',()=>{
  fresh();run('engage();enemy.hp=100;updateEnemy(.01)');assert.equal(run('enemy.fury'),true);
  run(`enemy.ai='recover';enemy.t=.01;enemy.exhaust=4;updateEnemy(.1)`);assert.equal(run('enemy.ai'),'rest');
  run('hurt(200)');assert.equal(run('g.panel'),'down');h.key('Escape');assert.equal(run('g.panel'),'down');
  h.ui('retry');assert.equal(run('g.panel'),'');assert.equal(run('g.hp'),100);assert.equal(run('enemy.hp'),420);assert.equal(run('horns.show&&tail.show'),true);
});

test('end-to-end hunt from spawn, carve, forge, unlock and accept the next contract',()=>{
  fresh();
  // The bot only submits movement, attack, guard and item intents, never edits
  // damage or target position. The production hurt volumes decide every hit.
  run(`for(let k=0;k<90*150&&!g.panel;k++){
    keys.clear();let destination=enemy.hp<=0?dragon.p:nearestPart().p;
    let d=sub(destination,hunter.p),dist=planar(hunter.p,destination);
    if(!g.act){if(g.interact?.startsWith('Carve'))requestAction('interact');
      else if(g.hp<52&&g.stock[0]){g.item=0;requestAction('use')}
      else if(dist>1.7){if(Math.abs(d[0])>.2)keys.add(d[0]>0?'KeyD':'KeyA');if(Math.abs(d[2])>.2)keys.add(d[2]>0?'KeyS':'KeyW')}
      else if(enemy.hp>0&&g.st>19)requestAction('heavy');
      else if(['bite','sweep','lunge'].includes(enemy.ai)&&enemy.t<.2)guardOn()}
    step(1/90);if(k%3===0)pose();
  }`);
  assert.equal(run('g.panel'),'reward');assert.equal(run('guild.kills'),1);assert(run('guild.scale')>=4);
  let stock=run('guild.scale');run('carve({isTail:false})');assert.equal(run('guild.scale'),stock);
  h.ui('smithy');h.ui('forge:0');assert.equal(run('guild.levels[0]'),1);assert.equal(run('guild.scale'),stock-3);
  h.ui('forge:0');assert.equal(run('guild.levels[0]'),1);
  run(`openPanel('ledger')`);h.ui('quest:1');assert.equal(run('g.tier'),1);assert.equal(run('enemy.hp'),590);
  const saved=JSON.parse(h.storage.get('wyrmfall.guild.v1'));assert.equal(saved.levels[0],1);assert.equal(saved.kills,1);
});

test('mobile portrait boot, touch-stick cancellation and corrupt-save recovery',()=>{
  const m=harness({width:375,height:710,coarse:true,saved:'{broken'});m.frame();assert(m.draws>1000);
  assert(m.eval(`document.body.classSet.has('gamepad')`));assert.equal(m.eval('guild.kills'),0);
  m.ids.get('stick').emit('pointerdown',{pointerId:1,clientX:250,clientY:410});assert(m.eval('Math.hypot(...stick)')>.1);
  m.ids.get('stick').emit('pointercancel',{pointerId:1});assert.equal(m.eval('Math.hypot(...stick)'),0);
  m.acts.find(x=>x.dataset.act==='light').emit('pointerdown',{pointerId:2});assert.equal(m.eval('g.act.type'),'light');
});
