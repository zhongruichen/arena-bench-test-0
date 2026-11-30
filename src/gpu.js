/* GPU path: immutable interleaved vertex buffers, one draw per animated joint.
   Shadow depth is packed into an ordinary RGBA texture for WebGL 1 portability. */
function createGPU(canvas) {
  const gl = canvas.getContext('webgl', {alpha: false, antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: false});
  if (!gl)return null;
  const noiseGL = `
float hash(vec2 p) {
  vec3 p3=fract(vec3(p.xyx)*.1031);
  p3+=dot(p3,p3.yzx+33.33);
  return fract((p3.x+p3.y)*p3.z);
}
float noise(vec2 p) {
  vec2 i=floor(p),f=fract(p);
  f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
}
`;
  const vert = `
precision highp float;
attribute vec3 pos,norm,col;
uniform mat3 rot;
uniform vec3 loc,eyePos,camR,camU,camF,lightR,lightU,lightF;
uniform vec2 lens;
uniform float shadowPass,material,clock;
varying vec3 world,normal,color,local,shadow;
varying float dist;
void main() {
  world=rot*pos+loc;
  if(material<.5&&col.g>col.r*1.06&&col.g>col.b*1.08) {
    world.x+=.035*sin(clock*1.54+world.x*.9+world.z*.6)*min(1.,abs(world.y)*.6);
  }
  local=pos;
  normal=rot*norm;
  color=col;
  shadow=vec3(dot(world,lightR)/25.,dot(world,lightU)/25.,-dot(world,lightF)/45.);
  if(shadowPass>.5) {
    gl_Position=vec4(shadow,1.);
    dist=0.;
  }
  else {
    vec3 p=world-eyePos;
    dist=dot(p,camF);
    gl_Position=vec4(dot(p,camR)*lens.x,dot(p,camU)*lens.y,dist*1.0016-.2402,dist);
  }
}
`;
  const frag = `
precision highp float;
varying vec3 world,normal,color,local,shadow;
varying float dist;
uniform vec3 eyePos,lightF;
uniform float shadowPass,material,flash,clock,anger;
uniform sampler2D shadowMap;
${noiseGL}

float readShadow(vec2 uv,float z) {
  vec4 v=texture2D(shadowMap,uv);
  return step(z,v.r+v.g/255.);
}
void main() {
  if(shadowPass>.5) {
    float d=gl_FragCoord.z;
    gl_FragColor=vec4(floor(d*255.)/255.,fract(d*255.),0.,1.);
    return;
  }
  vec3 n=normalize(normal),view=normalize(eyePos-world);
  if(dot(n,view)<0.)n=-n;
  vec3 base=color;
  vec2 uv=local.xz*.71+local.y*vec2(.35,.93);
  float grain=noise(uv*68.);
  float fleck=noise(uv*11.);
  float tex=.94+.09*grain+.075*(fleck-.5);
  float gloss=.04,rough=12.,emit=0.;
  if(material>.5&&material<1.5) {
    bool membrane=color.r>color.g*1.36&&color.g>color.b*1.16;
    if(membrane) {
      float fiber=sin(local.z*89.+local.x*23.+noise(uv*5.)*7.);
      tex*=.98+.055*fiber+.14*(noise(uv*4.)-.5);
      gloss=.085;
      emit=.06+max(0.,-dot(n,lightF))*.19;
      base*=vec3(1.07,.96,.89);
    }
    else {
      vec2 s=vec2(local.z+local.x*.57,local.y+local.x*.8)*11.;
      s.x+=floor(s.y)*.5;
      vec2 tile=fract(s)-.5;
      float scute=1.-smoothstep(.32,.49,length(tile*vec2(.88,1.04)));
      tex*=.85+.2*scute+.09*grain;
      gloss=.15;
      rough=21.;
    }
    if(color.r>.83&&color.g>.42&&color.b<.43)emit=.69+anger*.29;
  }
  if(material>1.5) {
    gloss=color.b>color.r*.91?.48:.07;
    rough=29.;
    tex+=.055*sin((local.x+local.y*.045)*330.)*grain;
  }
  if(material<.5) {
    tex*=.93+.14*noise(world.xz*1.4+world.y)+.075*grain;
    if(length(world.xz)>44.) {
      float strata=noise(world.xz*.58+world.y*vec2(.96,-.34));
      float snow=smoothstep(.49,.65,n.y+world.y*.021+strata*.16-.24)*smoothstep(6.5,13.5,world.y);
      base=mix(base*vec3(.93,.99,1.03),vec3(.88,.91,.90),snow*.79);
      tex+=.095*(strata-.5);
    }
    if(world.y>5.&&base.b>base.r*.95)gloss=.13;
  }
  vec3 sh=shadow*.5+.5;
  float lit=1.;
  if(sh.x>.002&&sh.x<.998&&sh.y>.002&&sh.y<.998&&abs(shadow.z)<1.) {
    float bias=.0011+.0015*(1.-abs(dot(n,lightF)));
    float z=sh.z-bias;
    vec2 d=vec2(.00115);
    lit=(readShadow(sh.xy-d,z)+readShadow(sh.xy+d,z)+readShadow(sh.xy+d*vec2(1,-1),z)+readShadow(sh.xy+d*vec2(-1,1),z))*.25;
  }
  float diff=max(0.,dot(n,lightF));
  vec3 hemi=mix(vec3(.46,.43,.38),vec3(.70,.76,.80),n.y*.5+.5);
  vec3 c=base*tex*(hemi+vec3(.83,.72,.55)*diff*mix(.14,1.,lit));
  float spec=pow(max(0.,dot(n,normalize(lightF+view))),rough);
  c+=vec3(.92,.79,.60)*spec*gloss*lit;
  c+=base*emit+vec3(.18,.20,.19)*pow(1.-max(0.,dot(n,view)),3.)*(material>.5?.34:.16);
  if(material>.5&&material<1.5)c=mix(c,vec3(.93,.66,.41),flash*.53);
  float fog=1.-exp(-max(0.,dist-10.)*.014);
  vec3 haze=mix(vec3(.65,.72,.73),vec3(.82,.84,.79),smoothstep(0.,24.,world.y));
  c=mix(c,haze,min(.91,fog));
  gl_FragColor=vec4(c,1.);
}
`;
  const skyVert = `
attribute vec3 pos;
varying vec2 uv;
void main() {
  uv=pos.xy;
  gl_Position=vec4(pos.xy,.99999,1.);
}
`;
  const skyFrag = `
precision highp float;
varying vec2 uv;
uniform vec3 camR,camU,camF;
uniform vec2 lens;
uniform float clock;
${noiseGL}
float fbm(vec2 p) {
  return noise(p)*.54+noise(p*2.03+17.)*.27+noise(p*4.09)*.13+noise(p*8.1)*.06;
}
void main() {
  vec3 dir=normalize(camF+camR*uv.x/lens.x+camU*uv.y/lens.y);
  float alt=max(dir.y,0.);
  vec3 c=mix(vec3(.85,.85,.77),vec3(.37,.52,.60),smoothstep(0.,.61,alt));
  vec2 cloud=dir.xz/max(.075,dir.y+.18)*1.76+vec2(clock*.004,11.);
  float f=fbm(cloud*vec2(.72,1.29));
  float cover=smoothstep(.37,.66,f)*smoothstep(-.04,.17,dir.y);
  c=mix(c,mix(vec3(.68,.72,.72),vec3(.95,.94,.86),smoothstep(.36,.65,f)),cover*.86);
  vec3 sun=normalize(vec3(.53,.29,-1.));
  float glow=max(0.,dot(dir,sun));
  c+=vec3(.21,.16,.08)*pow(glow,32.)+vec3(.39,.33,.17)*smoothstep(.9991,.99989,glow)*(1.-cover*.8);
  gl_FragColor=vec4(c,1.);
}
`;
  function program(vs, fs) {
    let p = gl.createProgram();
    for (let [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
      let s = gl.createShader(type);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));
      gl.attachShader(p, s);
      gl.deleteShader(s);
    }
    gl.bindAttribLocation(p, 0, 'pos');
    gl.bindAttribLocation(p, 1, 'norm');
    gl.bindAttribLocation(p, 2, 'col');
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));
    let u = {};
    for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) {
      let a = gl.getActiveUniform(p, i);
      u[a.name] = gl.getUniformLocation(p, a.name);
    }
    return {p, u};
  }
  const main = program(vert, frag), skyp = program(skyVert, skyFrag);
  function buffer(data) {
    let b = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, b);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW);
    return b;
  }
  const quad = buffer([-1, -1, 0, 3, -1, 0, -1, 3, 0]);
  const light = unit([-.46, .84, -.42]), lightR = unit(cross([0, 1, 0], light)), lightU = cross(light, lightR), mat3 = m => [m[0], m[3], m[6], m[1], m[4], m[7], m[2], m[5], m[8]];
  // Bake static scenery into a single buffer; animated skins retain their pivots.
  function bake(j, m, pos, data, recurse, smooth) {
    for (let mesh of j.meshes) {
      const verts = mesh.vs.map(v => add(pos, mv(m, v))), center = mul(verts.reduce((a, b) => add(a, b), V()), 1 / verts.length);
      const normals = verts.map(() => V());
      let faces = mesh.fs.map(([a, b, c, col]) => {
        let n = unit(cross(sub(verts[b], verts[a]), sub(verts[c], verts[a])));
        if (dot(n, sub(verts[a], center)) < 0)n = mul(n, -1);
        for (let k of [a, b, c])normals[k] = add(normals[k], n);
        return [a, b, c, n, col];
      });
      for (let [a, b, c, n, col] of faces)for (let k of [a, b, c]) {
        let nn = smooth && faces.length > 50 ? unit(lerp3(n, unit(normals[k]), .48)) : n;
        data.push(...verts[k], ...nn, ...col.map(v => v / 255));
      }
    }
    if (recurse)for (let c of j.children)bake(c, mm(m, matrix(c.r)), add(pos, mv(m, c.p)), data, true, false);
  }
  function bindJoint(j, deep = false, smooth = true) {
    let v = [];
    bake(j, ident, V(), v, deep, smooth);
    if (v.length)j.gpu = {b: buffer(v), n: v.length / 9};
    if (!deep)j.children.forEach(c => bindJoint(c, false, smooth));
  }
  bindJoint(field, true, false);
  [dragon, hunter, severed, ...fauna, ...deposits.map(n => n.model)].forEach(j => bindJoint(j));
  let tex = gl.createTexture(), fb = gl.createFramebuffer(), depth = gl.createRenderbuffer(), size = Math.min(1024, gl.getParameter(gl.MAX_TEXTURE_SIZE));
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, size, size, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  for (let v of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D, v, gl.NEAREST);
  for (let v of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D, v, gl.CLAMP_TO_EDGE);
  gl.bindRenderbuffer(gl.RENDERBUFFER, depth);
  gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, size, size);
  gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
  gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, depth);
  if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE)throw Error('Shadow framebuffer unavailable');
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  const staticCmd = {gpu: field.gpu, p: [0, 0, 0], r: mat3(ident), mat: 0};
  function commands(j, list, mat, m = ident, pos = V()) {
    if (!j.show)return;
    let w = mm(m, matrix(j.r)), p = add(pos, mv(m, j.p));
    j.wp = p;
    j.wm = w;
    if (j.gpu)list.push({gpu: j.gpu, p, r: mat3(w), mat});
    j.children.forEach(c => commands(c, list, mat, w, p));
  }
  function lens(u) {
    gl.uniform3fv(u.camR, right);
    gl.uniform3fv(u.camU, up);
    gl.uniform3fv(u.camF, front);
    gl.uniform2f(u.lens, 2 * focal / W, 2 * focal / H);
  }
  function draw(cmd) {
    const u = main.u;
    for (let {gpu, p, r, mat} of cmd) {
      gl.bindBuffer(gl.ARRAY_BUFFER, gpu.b);
      gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 36, 0);
      gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 36, 12);
      gl.vertexAttribPointer(2, 3, gl.FLOAT, false, 36, 24);
      gl.uniformMatrix3fv(u.rot, false, r);
      gl.uniform3fv(u.loc, p);
      gl.uniform1f(u.material, mat);
      gl.drawArrays(gl.TRIANGLES, 0, gpu.n);
    }
  }
  let lastShadow = -1;
  return function render(t) {
    let cmds = [staticCmd];
    commands(dragon, cmds, 1);
    commands(hunter, cmds, 2);
    commands(severed, cmds, 1);
    fauna.forEach(f => commands(f, cmds, 0));
    deposits.forEach(n => commands(n.model, cmds, 0));
    const u = main.u;
    gl.useProgram(main.p);
    gl.enable(gl.DEPTH_TEST);
    gl.enableVertexAttribArray(0);
    gl.enableVertexAttribArray(1);
    gl.enableVertexAttribArray(2);
    lens(u);
    gl.uniform3fv(u.eyePos, camera.p);
    gl.uniform1f(u.clock,t);
    gl.uniform3fv(u.lightF, light);
    gl.uniform3fv(u.lightU, lightU);
    gl.uniform3fv(u.lightR, lightR);
    gl.uniform1f(u.flash, enemy.blink / .16);
    gl.uniform1f(u.anger, enemy.fury ? 1 : 0);
    gl.uniform1i(u.shadowMap, 0);
    if (lastShadow < 0 || t - lastShadow > .07) {
      lastShadow = t;
      gl.bindTexture(gl.TEXTURE_2D, null);
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
      gl.viewport(0, 0, size, size);
      gl.clearColor(1, 1, 1, 1);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.uniform1f(u.shadowPass, 1);
      draw(cmds);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    }
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.disable(gl.DEPTH_TEST);
    gl.useProgram(skyp.p);
    lens(skyp.u);
    gl.uniform1f(skyp.u.clock, t);
    gl.disableVertexAttribArray(1);
    gl.disableVertexAttribArray(2);
    gl.bindBuffer(gl.ARRAY_BUFFER, quad);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 12, 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.useProgram(main.p);
    gl.enableVertexAttribArray(1);
    gl.enableVertexAttribArray(2);
    gl.enable(gl.DEPTH_TEST);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.uniform1f(u.shadowPass, 0);
    draw(cmds);
  };
}
