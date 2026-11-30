/* DOM/Canvas contract harness. This checks the production runtime without a
   browser dependency; it does not claim to validate shader compilation. */
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {scripts} from '../scripts/build.mjs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const html=read('src/page.html');
const code=scripts.map(n=>read(`src/${n}.js`)).join('\n');
export function harness({width=1280,height=695,coarse=false,saved=null,gl=null,bundle=false}={}){
  const ids=new Map(), frames=[],storage=new Map(),handlers=new Map();let now=0,draws=0;
  if(saved!==null)storage.set('wyrmfall.guild.v1',saved);
  const gradient={addColorStop(){}}, noop=()=>{};
  let rasterImage=null;
  const pixels=(width,height)=>({data:new Uint8ClampedArray(width*height*4),width,height});
  const ctx=new Proxy({createImageData:pixels,getImageData:(_x,_y,w,h)=>pixels(w,h),putImageData(im){rasterImage=im;draws=new Uint32Array(im.data.buffer).reduce((n,v)=>n+(v!==0),0)},fill(){draws++},createLinearGradient:()=>gradient,createRadialGradient:()=>gradient},{get:(o,k)=>k in o?o[k]:noop});
  class Element{
    constructor(id=''){this.id=id;this.dataset={};this.attrs={};this.hidden=false;this.events={};this.style={};this.isConnected=true;this.firstElementChild={style:{}};this.classSet=new Set();this.classList={add:k=>this.classSet.add(k),toggle:(k,v)=>v?this.classSet.add(k):this.classSet.delete(k)};}
    getContext(type){return type==='2d'?ctx:type==='webgl'?gl:null}getBoundingClientRect(){return {width,height,left:0,top:0}}set innerHTML(s){this.html=s;for(let [,id] of s.matchAll(/\bid="([^"]+)"/g))if(!ids.has(id))ids.set(id,new Element(id))}get innerHTML(){return this.html||''}
    setAttribute(k,v){this.attrs[k]=String(v)}getAttribute(k){return this.attrs[k]||''}addEventListener(k,f){(this.events[k]||=[]).push(f)}emit(k,e={}){for(let f of this.events[k]||[])f({target:this,preventDefault:noop,...e})}after(){}setPointerCapture(){}focus(){doc.activeElement=this}querySelector(){return new Element()}querySelectorAll(){return []}closest(){return this}
  }
  for(let [,id] of html.matchAll(/\bid="([^"]+)"/g))ids.set(id,new Element(id));
  let nav=['hunt','guide','smithy'].map(panel=>{const e=new Element();e.dataset.panel=panel;return e}),acts=['dodge','light','heavy','guard'].map(act=>{const e=new Element();e.dataset.act=act;return e});
  const doc={getElementById:id=>ids.get(id)||null,createElement:()=>new Element(),body:new Element('body'),activeElement:null,querySelector:()=>new Element(),querySelectorAll:q=>q==='.nav'?nav:q==='[data-act]'?acts:[],hidden:false,addEventListener:noop};const window={addEventListener:(k,f)=>{if(!handlers.has(k))handlers.set(k,[]);handlers.get(k).push(f)}};
  const context=vm.createContext({console,window,document:doc,matchMedia:q=>({matches:coarse&&q.includes('coarse')}),performance:{now:()=>now},devicePixelRatio:1,requestAnimationFrame:f=>frames.push(f),localStorage:{getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v)}});
  const script=bundle?read('index.html').match(/<script>([\s\S]*?)<\/script>/)[1]:`'use strict';\n${code}`;
  vm.runInContext(script,context,{filename:bundle?'index.html:inline':'wyrmfall-runtime.js'});
  return {eval:s=>vm.runInContext(s,context),frames,ids,nav,acts,storage,get raster(){return rasterImage},get draws(){return draws},frame(delta=16.667){now+=delta;frames.shift()(now)},key(k,type='keydown'){for(let f of handlers.get(type)||[])f({code:k,preventDefault:noop})},ui(cmd){let e=new Element();e.dataset.ui=cmd;ids.get('panelBody').emit('click',{target:e})}};
}
