import test from 'node:test';
import assert from 'node:assert/strict';
import {harness} from './runtime.mjs';

// A command-contract check, not a substitute for compiling GLSL on a device.
function gpuRecorder(){
  const calls={uploads:0,shadow:0,scene:0,vertices:0};let bound=null,fb=null,tex=null,current=null;
  const methods={
    createProgram:()=>({shaders:[]}),createShader:()=>({}),shaderSource:(s,source)=>{s.source=source},
    attachShader:(p,s)=>p.shaders.push(s),getShaderParameter:()=>true,
    linkProgram(p){const names=new Set();for(let s of p.shaders)for(let [,list] of s.source.matchAll(/uniform\s+\w+\s+([^;]+);/g))for(let n of list.split(','))names.add(n.trim());p.uniforms=Array.from(names)},
    getProgramParameter:(p,e)=>e==='ACTIVE_UNIFORMS'?p.uniforms.length:true,
    getActiveUniform:(p,i)=>({name:p.uniforms[i]}),getUniformLocation:(p,n)=>({p,n}),useProgram:p=>{current=p},
    createBuffer:()=>({}),bindBuffer:(_t,b)=>{bound=b},bufferData(_t,data){assert(data.every(Number.isFinite));bound.length=data.length;calls.uploads++},
    createTexture:()=>({}),createFramebuffer:()=>({}),createRenderbuffer:()=>({}),getParameter:()=>2048,
    checkFramebufferStatus:()=>'FRAMEBUFFER_COMPLETE',bindTexture:(_t,b)=>{tex=b},bindFramebuffer:(_t,b)=>{fb=b},framebufferTexture2D:(_a,_b,_c,t)=>{fb.tex=t},
    drawArrays(_t,_start,n){assert(Number.isInteger(n)&&n>0&&n%3===0);assert(n*3<=bound.length);if(fb){assert.notEqual(fb.tex,tex);calls.shadow++}else calls.scene++;calls.vertices+=n},
    uniformMatrix3fv(loc,transpose,m){assert.equal(loc.p,current);assert.equal(transpose,false);assert.equal(m.length,9);assert(m.every(Number.isFinite))}
  };
  const gl=new Proxy(methods,{get(o,k){if(k in o)return o[k];if(k.startsWith('uniform'))return (loc,...v)=>{assert.equal(loc?.p,current,`unbound uniform: ${k}`);assert(v.flat().every(Number.isFinite))};if(/^[A-Z_0-9]+$/.test(k))return k;return ()=>{}}});
  return {gl,calls};
}

test('GPU backend batches immutable meshes, separates shadow and color targets',()=>{
  const {gl,calls}=gpuRecorder(),h=harness({gl});assert.equal(h.eval('typeof gpu'),'function');h.frame();
  assert(calls.uploads>20);assert(calls.shadow>15);assert(calls.scene>15);assert(calls.vertices>100000);
  const n=calls.uploads;h.frame(80);assert.equal(calls.uploads,n,'drawing must not rebake geometry');
});

test('skyfall locks its landing position, can miss, and returns to recovery',()=>{
  const h=harness();h.eval(`engage();beginTell('vault');hunter.p=[-10,0,10];for(let n=0;n<100;n++)step(1/90)`);
  assert.equal(h.eval('enemy.ai'),'dive');assert(h.eval('enemy.lift')>0);
  h.eval('for(let n=0;n<60;n++)step(1/90)');assert.equal(h.eval('enemy.ai'),'recover');assert.equal(h.eval('enemy.lift'),0);assert.equal(h.eval('g.hp'),100);
});

test('unearned rewards cannot be carved or forged',()=>{
  const h=harness();h.eval(`carve({isTail:false});carve({isTail:true});`);
  assert.equal(h.eval('guild.kills+guild.scale+guild.tail'),0);assert.equal(h.eval('forge(0)'),false);
  h.eval(`guild.scale=90;guild.ore=90;guild.levels[0]=5`);assert.equal(h.eval('forge(0)'),false);assert.equal(h.eval('guild.ore'),90);
});

test('long mixed input streams preserve resource and position invariants',()=>{
  const h=harness();const ok=h.eval(`(()=>{
    let sequence=391;const next=()=>((sequence=Math.imul(sequence,1664525)+1013904223>>>0)/4294967296);
    for(let weapon=0;weapon<3;weapon++){
      resetHunt(weapon);weaponSet(weapon);engage();
      for(let k=0;k<11000;k++){
        if(g.mode==='down'){resetHunt(weapon);engage()}
        if(k%16===0){keys.clear();keys.add(['KeyW','KeyA','KeyS','KeyD'][Math.floor(next()*4)]);if(next()>.4)keys.add('ShiftLeft');let intent=['light','heavy','dodge','use'][Math.floor(next()*4)];g.heavyDown=next()>.7;requestAction(intent)}
        if(k%33===0)g.item=Math.floor(next()*3);step(1/90);if(k%4===0)pose();
        const values=[g.hp,g.st,g.sharp,enemy.hp,...hunter.p,...dragon.p];
        if(!values.every(Number.isFinite)||g.hp<0||g.hp>100||g.st<0||g.st>100||enemy.hp<0||g.stock.some(x=>x<0)||Math.abs(hunter.p[0])>12.001||Math.abs(hunter.p[2])>12.001)return false;
      }
    }return true;
  })()`);assert(ok);
});

test('software raster produces nonuniform, depth-tested pixels and changes with orbit',()=>{
  const h=harness({width:750,height:400});h.frame();const first=new Uint32Array(h.raster.data.buffer).slice();
  assert(new Set(first).size>2500);h.eval('g.view=.71;cameraStep(1)');h.frame(60);
  let second=new Uint32Array(h.raster.data.buffer),changed=0;for(let i=0;i<first.length;i++)if(first[i]!==second[i])changed++;
  assert(changed>first.length*.3);
});

test('full pouch preserves the plant; near-full pouch awards just the available space',()=>{
  const h=harness();h.eval('hunter.p=deposits[0].p.slice();g.stock[0]=9;finishGather(deposits[0])');
  assert.equal(h.eval('deposits[0].model.show'),true);
  h.eval('g.stock[0]=8;finishGather(deposits[0])');assert.equal(h.eval('g.stock[0]'),9);
  assert.match(h.eval('msg'),/×1$/);assert.equal(h.eval('deposits[0].model.show'),false);
});

test('shipped standalone script boots and responds without src files at runtime',()=>{
  const h=harness({bundle:true,width:720,height:420});h.frame();assert(h.draws>10000);
  h.ids.get('controls').emit('click');assert.equal(h.ids.get('panelTitle').textContent,'Field controls');
  h.key('Escape');assert.equal(h.ids.get('scrim').hidden,true);
  h.ids.get('switch').emit('click');h.frame(100);assert.equal(h.ids.get('weaponname').textContent,'Reed Longblade');
});
