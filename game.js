// Stages 2-5. Loaded after the inline script in index.html (shares its globals).
let base = 2.2, state = 'menu', ws = null, myId = 0, srvSt = 'lobby', deadline = 0, res = '', monster = false, alive = true, toast = '', toastT = 0, AC, droneG, mon = 0, skipV = 3;
settings.music = .5; settings.sfx = 1;
const tv = new THREE.Vector3(), ta = new THREE.Vector3(), qq = new THREE.Quaternion();
const mat2 = c => new THREE.MeshLambertMaterial({ color: c });
const say = m => { toast = m; toastT = 4; };
const hOf = [], remotes = {};

// ---------- Audio (synthesized, no files) ----------
function sfx(f, d, type = 'sine', v = .2, sl = 0) {
  if (!AC) return; const t = AC.currentTime, o = AC.createOscillator(), g = AC.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t);
  if (sl) o.frequency.exponentialRampToValueAtTime(Math.max(20, f + sl), t + d);
  g.gain.setValueAtTime(Math.max(.001, v * settings.sfx), t); g.gain.exponentialRampToValueAtTime(.001, t + d);
  o.connect(g); g.connect(AC.destination); o.start(t); o.stop(t + d);
}
const setVol = () => { if (droneG) droneG.gain.value = .15 * settings.music; };
function audioOn() {
  if (AC) { AC.resume(); return; }
  AC = new AudioContext(); const o = AC.createOscillator(), f = AC.createBiquadFilter();
  droneG = AC.createGain(); o.type = 'sawtooth'; o.frequency.value = 48; f.type = 'lowpass'; f.frequency.value = 200;
  o.connect(f); f.connect(droneG); droneG.connect(AC.destination); o.start();
  const l = AC.createOscillator(), lg = AC.createGain(); l.frequency.value = .1; lg.gain.value = 30; l.connect(lg); lg.connect(f.frequency); l.start(); setVol();
}
const buzz = (i, s, ms) => { const g = pads[hOf[i]], a = g && g.hapticActuators && g.hapticActuators[0]; if (a && a.pulse) a.pulse(s, ms); };

// ---------- Rooms ----------
function room(cx, cz, w, d, col) {
  const m = mat2(col), f = new THREE.Mesh(new THREE.PlaneGeometry(w, d), m);
  f.rotation.x = -Math.PI / 2; f.position.set(cx, 0, cz);
  const c = f.clone(); c.rotation.x = Math.PI / 2; c.position.y = 3.5; scene.add(f, c);
  [[0, -d / 2, w, 0], [0, d / 2, w, Math.PI], [-w / 2, 0, d, Math.PI / 2], [w / 2, 0, d, -Math.PI / 2]].forEach(([x, z, l, r]) => {
    const wl = new THREE.Mesh(new THREE.PlaneGeometry(l, 3.5), m); wl.position.set(cx + x, 1.75, cz + z); wl.rotation.y = r; scene.add(wl);
  });
}
room(-20, 0, 10, 10, 0x303036);          // testing / training room
room(30, 0, 14, 24, 0x1c1c20);           // arena
[[27, -4, 2, 6], [33, 2, 2, 8], [30, -1, 3, 1], [26, 6, 2, 2], [34, -7, 2, 2], [30, 6, 4, 1]].forEach(([x, z, w, d]) => {
  const b = new THREE.Mesh(new THREE.BoxGeometry(w, 3, d), mat2(0x2c2c34)); b.position.set(x, 1.5, z); scene.add(b);
});
const aL = new THREE.PointLight(0xff3322, 1, 22); aL.position.set(30, 3, 0);
const tL = new THREE.PointLight(0xffffff, .9, 14); tL.position.set(-20, 3, 0); scene.add(aL, tL);
setInterval(() => { aL.intensity = Math.random() < .2 ? .1 : .9; }, 150);
function clampPos(p) {
  const r = state === 'test' ? [-24.6, -15.4, -4.6, 4.6] : state === 'round' ? [23.4, 36.6, -11.6, 11.6] : [-4.6, 4.6, -4, 4.6];
  p.x = THREE.MathUtils.clamp(p.x, r[0], r[1]); p.z = THREE.MathUtils.clamp(p.z, r[2], r[3]);
}

// ---------- 3D buttons + laser pointers ----------
const buttons = [], menuG = new THREE.Group(), setG = new THREE.Group(), testG = new THREE.Group();
scene.add(menuG, setG, testG);
function draw(m) {
  const u = m.userData, g = u.c.getContext('2d');
  g.fillStyle = u.hov ? '#d33' : '#511'; g.fillRect(0, 0, 320, 68);
  g.fillStyle = '#fff'; g.font = 'bold 24px sans-serif'; g.textAlign = 'center'; g.fillText(u.label, 160, 43); u.t.needsUpdate = true;
}
function btn(parent, label, x, y, z, cb) {
  const c = document.createElement('canvas'); c.width = 320; c.height = 68;
  const t = new THREE.CanvasTexture(c), m = new THREE.Mesh(new THREE.PlaneGeometry(.7, .15), new THREE.MeshBasicMaterial({ map: t }));
  m.position.set(x, y, z); m.userData = { cb, label, c, t, hov: false }; parent.add(m); buttons.push(m); draw(m); return m;
}
const rc = new THREE.Raycaster(), m4 = new THREE.Matrix4();
function hit(c) {
  m4.identity().extractRotation(c.matrixWorld);
  rc.ray.origin.setFromMatrixPosition(c.matrixWorld); rc.ray.direction.set(0, 0, -1).applyMatrix4(m4);
  const h = rc.intersectObjects(buttons.filter(b => b.parent.visible)); return h.length ? h[0].object : null;
}
function click(c) { audioOn(); const b = hit(c); if (b) { b.userData.cb(b); sfx(300, .1, 'square', .1); } }

const cyc = (a, v) => a[(a.indexOf(v) + 1) % a.length];
btn(menuG, 'PLAY', 0, 1.9, .5, () => connect());
btn(menuG, 'JOIN GAME', 0, 1.72, .5, () => connect());
btn(menuG, 'MONSTER TRAINING', 0, 1.54, .5, () => goState('test'));
btn(menuG, 'SETTINGS', 0, 1.36, .5, () => { setG.visible = !setG.visible; });
btn(menuG, 'CREDITS', 0, 1.18, .5, () => say('Solo build - three.js + WebAudio synth'));
btn(setG, 'TURN: SNAP', .8, 1.9, .5, b => { settings.snapTurn = !settings.snapTurn; b.userData.label = 'TURN: ' + (settings.snapTurn ? 'SNAP' : 'SMOOTH'); draw(b); });
btn(setG, 'SPEED: 2.2', .8, 1.72, .5, b => { base = cyc([1.5, 2.2, 3], base); b.userData.label = 'SPEED: ' + base; draw(b); });
btn(setG, 'MUSIC: 0.5', .8, 1.54, .5, b => { settings.music = cyc([0, .5, 1], settings.music); b.userData.label = 'MUSIC: ' + settings.music; draw(b); setVol(); });
btn(setG, 'SFX: 1', .8, 1.36, .5, b => { settings.sfx = cyc([0, .5, 1], settings.sfx); b.userData.label = 'SFX: ' + settings.sfx; draw(b); });
setG.visible = false;
const rnd = () => [-20 + Math.random() * 6 - 3, Math.random() * 4 - 3.5];
btn(testG, 'SPAWN DUMMY', -21.6, 1.7, -4.8, () => spawnDummy(...rnd()));
btn(testG, 'RESET DUMMY', -20.8, 1.7, -4.8, () => dummies.forEach(resetD));
btn(testG, 'RESPAWN DUMMY', -20, 1.7, -4.8, () => dummies.slice().forEach(d => { const { x, z } = d; killD(d); spawnDummy(x, z); }));
btn(testG, 'SPAWN 5 DUMMIES', -19.2, 1.7, -4.8, () => { for (let i = 0; i < 5; i++) spawnDummy(-23 + i * 1.5, -2 + Math.random()); });
btn(testG, 'CLEAR DUMMIES', -18.4, 1.7, -4.8, () => dummies.slice().forEach(killD));
btn(testG, 'BACK TO LOBBY', -20, 1.5, -4.8, () => goState(ws ? 'lobby' : 'menu'));

// ---------- Dummies: custom ragdoll (springs + gravity, detachable limbs) ----------
const bodies = [], dummies = [], hpos = [new THREE.Vector3(), new THREE.Vector3()], hv = [new THREE.Vector3(), new THREE.Vector3()], held = [null, null];
const DM = mat2(0xbbbbbb), DK = mat2(0x222222), cy = (r, h) => new THREE.CylinderGeometry(r, r, h, 8);
const DEF = [[0, 0, 0, new THREE.BoxGeometry(.3, .5, .16), .26], [0, .4, 0, new THREE.SphereGeometry(.12, 10, 8), .13],
  [-.27, .08, 0, cy(.05, .5), .12], [.27, .08, 0, cy(.05, .5), .12], [-.1, -.6, 0, cy(.06, .6), .14], [.1, -.6, 0, cy(.06, .6), .14]];
function spawnDummy(x, z) {
  if (dummies.length >= 8) return say('Max 8 dummies');
  const d = { x, z, fall: false, parts: [] };
  DEF.forEach(([ox, oy, oz, g, r]) => {
    const m = new THREE.Mesh(g, DM); scene.add(m);
    const p = { m, p: new THREE.Vector3(), v: new THREE.Vector3(), r, off: new THREE.Vector3(ox, oy, oz), att: true, held: null };
    d.parts.push(p); bodies.push(p);
  });
  dummies.push(d); resetD(d);
}
function resetD(d) {
  d.fall = false;
  d.parts.forEach(p => { if (p.held !== null) { held[p.held] = null; p.held = null; } p.att = true; p.v.set(0, 0, 0); p.p.set(d.x + p.off.x, 1 + p.off.y, d.z + p.off.z); });
}
function killD(d) {
  d.parts.forEach(p => { if (p.held !== null) held[p.held] = null; scene.remove(p.m); bodies.splice(bodies.indexOf(p), 1); });
  dummies.splice(dummies.indexOf(d), 1);
}
function anchor(d, p, out) {
  const o = p.off; out.copy(d.parts[0].p);
  if (d.fall) out.x += -o.y, out.y += o.x, out.z += o.z; else out.add(o);
}
function phys(dt) {
  for (const d of dummies) {
    const t = d.parts[0];
    if (d.parts.filter(p => !p.att).length >= 2 || t.v.length() > 3.5) d.fall = true;
    for (const p of d.parts) {
      if (p.held !== null) {
        p.v.copy(hpos[p.held]).sub(p.p).multiplyScalar(30);
        if (p.att && p !== t) { anchor(d, p, ta); if (p.p.distanceTo(ta) > .6) { p.att = false; buzz(p.held, 1, 150); sfx(120, .4, 'sawtooth', .3, -60); } }
      } else {
        if (p.att && p !== t) { anchor(d, p, ta); p.v.addScaledVector(ta.sub(p.p), 60 * dt).multiplyScalar(1 - 6 * dt); }
        else {
          p.v.y -= 9.8 * dt;
          if (p === t) { if (!d.fall && p.p.y < 1.7) { p.v.y += (1.14 - p.p.y) * 70 * dt; p.v.y *= 1 - 8 * dt; } p.v.x *= 1 - 3 * dt; p.v.z *= 1 - 3 * dt; }
        }
        for (let i = 0; i < 2; i++) { tv.copy(p.p).sub(hpos[i]); if (tv.length() < p.r + .12 && hv[i].length() > .6) p.v.addScaledVector(hv[i], 14 * dt); }
      }
      p.p.addScaledVector(p.v, dt);
      if (p.p.y < p.r) { p.p.y = p.r; p.v.y *= -.3; p.v.x *= .92; p.v.z *= .92; }
      p.p.x = THREE.MathUtils.clamp(p.p.x, -24.6, -15.4); p.p.z = THREE.MathUtils.clamp(p.p.z, -4.6, 4.6);
      p.m.position.copy(p.p);
    }
    t.m.rotation.z = d.fall ? 1.5 : 0;
  }
}
function grab(i) {
  audioOn();
  if (monster && state === 'round' && ws) {
    let best = null, bd = .8;
    for (const id in remotes) { const r = remotes[id]; if (!r.g.visible) continue; const dd = r.h.position.distanceTo(hpos[i]); if (dd < bd) { bd = dd; best = id; } }
    if (best) { ws.send(JSON.stringify({ t: 'grab', id: +best })); buzz(i, 1, 200); sfx(90, .5, 'sawtooth', .4, -40); return; }
  }
  let b = null, bd = .3;
  for (const p of bodies) { const dd = p.p.distanceTo(hpos[i]) - p.r; if (dd < bd && p.held === null) { bd = dd; b = p; } }
  if (b) { b.held = i; held[i] = b; buzz(i, .6, 60); sfx(70, .2, 'square', .2); }
}
function release(i) { const b = held[i]; if (b) { b.held = null; b.v.copy(hv[i]).multiplyScalar(1.3); held[i] = null; } }

// ---------- State / monster ----------
const setMonster = b => { monster = b; hands.forEach(h => { h.children[0].scale.setScalar(b ? 2.4 : 1); h.children[0].material = b ? DK : skin; }); };
function goState(s) {
  state = s; menuG.visible = s === 'menu' || s === 'lobby'; if (!menuG.visible) setG.visible = false; testG.visible = s === 'test';
  const isMon = s === 'test' || (s === 'round' && mon === myId); setMonster(isMon);
  const P = { menu: [0, 3], lobby: [0, 3], test: [-20, 3], round: [30, isMon ? -9 : 9] }[s];
  rig.position.set(P[0], 0, P[1]); rig.rotation.y = s === 'round' && isMon ? Math.PI : 0; skipV = 3;
  if (s !== 'round') alive = true;
}
goState('menu');

// ---------- Multiplayer client ----------
function label(n) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 64; const g = c.getContext('2d');
  g.fillStyle = '#fff'; g.font = 'bold 36px sans-serif'; g.textAlign = 'center'; g.fillText(n, 128, 44);
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c) })); s.scale.set(.6, .15, 1); s.position.y = .3; return s;
}
function mkRemote(name) {
  const g = new THREE.Group(), m = mat2(0x4466aa);
  const h = new THREE.Mesh(new THREE.SphereGeometry(.13, 10, 8), m), t = new THREE.Mesh(new THREE.CylinderGeometry(.16, .12, .55, 8), m);
  const a = new THREE.Mesh(new THREE.BoxGeometry(.09, .05, .13), m), b = a.clone(); h.add(label(name)); g.add(h, t, a, b); scene.add(g);
  return { g, h, t, a, b, m };
}
function connect() {
  audioOn(); if (ws) return;
  const u = new URLSearchParams(location.search).get('server') || (location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host;
  try { ws = new WebSocket(u); } catch (e) { return say('Bad server URL'); }
  ws.onopen = () => { ws.send(JSON.stringify({ t: 'join', name: 'P' + (Math.random() * 999 | 0) })); goState('lobby'); };
  ws.onmessage = e => onMsg(JSON.parse(e.data));
  ws.onerror = () => say('Server unreachable');
  ws.onclose = () => { ws = null; for (const id in remotes) { scene.remove(remotes[id].g); delete remotes[id]; } if (state !== 'test') goState('menu'); };
}
function onMsg(d) {
  if (d.t === 'hi') { myId = d.id; return; }
  if (d.t !== 's') return;
  deadline = performance.now() + d.ms; res = d.res; mon = d.mon; srvSt = d.st;
  if (d.st === 'round' && state !== 'round') { alive = true; goState('round'); }
  else if (d.st === 'lobby' && state === 'round') goState('lobby');
  const seen = {};
  for (const p of d.pl) {
    seen[p.id] = 1;
    if (p.id === myId) { if (!p.a && alive && d.st === 'round') { alive = false; sfx(200, 1, 'sawtooth', .5, -150); buzz(0, 1, 500); buzz(1, 1, 500); say('ELIMINATED'); } continue; }
    const r = remotes[p.id] || (remotes[p.id] = mkRemote(p.n));
    r.g.visible = p.a || d.st === 'lobby' || d.st === 'countdown';
    r.h.position.fromArray(p.p); r.h.quaternion.fromArray(p.q); r.t.position.set(p.p[0], p.p[1] - .4, p.p[2]);
    r.a.position.fromArray(p.l); r.b.position.fromArray(p.r); r.m.color.setHex(p.id === d.mon && d.st === 'round' ? 0xaa1111 : 0x4466aa);
  }
  for (const id in remotes) if (!seen[id]) { scene.remove(remotes[id].g); delete remotes[id]; }
}

// ---------- HUD (attached to camera) ----------
const hc = document.createElement('canvas'); hc.width = 512; hc.height = 128;
const hg = hc.getContext('2d'), ht = new THREE.CanvasTexture(hc);
const hm = new THREE.Mesh(new THREE.PlaneGeometry(.6, .15), new THREE.MeshBasicMaterial({ map: ht, transparent: true, depthTest: false }));
hm.position.set(0, .3, -1); hm.renderOrder = 999; camera.add(hm);
function hud() {
  const sec = Math.max(0, (deadline - performance.now()) / 1000); let a = state.toUpperCase(), b = '';
  if (ws) {
    if (srvSt === 'lobby') b = 'Waiting for 2+ players';
    else if (srvSt === 'countdown') b = sec > .05 ? String(Math.ceil(sec)) : 'START!';
    else if (srvSt === 'round') b = (180 - sec < 1 ? 'START! ' : '') + (monster ? 'MONSTER ' : 'SURVIVOR ') + Math.floor(sec / 60) + ':' + String(Math.floor(sec % 60)).padStart(2, '0');
    else b = res;
  }
  if (!alive) a += ' - ELIMINATED'; if (toastT > 0) b = toast;
  hg.clearRect(0, 0, 512, 128); hg.fillStyle = '#000a'; hg.fillRect(0, 0, 512, 128); hg.fillStyle = '#fff';
  hg.font = 'bold 34px sans-serif'; hg.textAlign = 'center'; hg.fillText(a, 256, 48); hg.fillText(b, 256, 100); ht.needsUpdate = true;
}

// ---------- Controllers + main loop ----------
[0, 1].forEach(i => {
  const c = renderer.xr.getController(i);
  c.addEventListener('connected', e => { hOf[i] = e.data.handedness; });
  c.addEventListener('squeezestart', () => grab(i)); c.addEventListener('squeezeend', () => release(i));
  c.addEventListener('selectstart', () => click(c));
  c.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3(0, 0, -2)]), new THREE.LineBasicMaterial({ color: 0xff3333 })));
});
let L = performance.now(), sendT = 0, hudT = 0, stepD = 0, breathT = 0;
renderer.setAnimationLoop(() => {
  const n = performance.now(), dt = Math.min(.05, (n - L) / 1000) || .016; L = n;
  settings.speed = alive ? base * (monster ? 1.3 : 1) : 0;
  tv.copy(rig.position); locomotion(dt); stepD += rig.position.distanceTo(tv);
  if (stepD > 1.4) { stepD = 0; monster ? sfx(60, .15, 'square', .3) : sfx(180, .05, 'triangle', .08); }
  [0, 1].forEach(i => {
    hands[i].getWorldPosition(ta); tv.copy(ta).sub(hpos[i]).divideScalar(dt); hv[i].lerp(tv, .5); hpos[i].copy(ta);
    if (skipV > 0) hv[i].set(0, 0, 0); if (hv[i].length() > 8) hv[i].setLength(8);
  });
  if (skipV > 0) skipV--;
  if (dummies.length) phys(dt);
  if (monster && state === 'round' && (breathT += dt) > 3) { breathT = 0; sfx(90, .8, 'sawtooth', .05); }
  [0, 1].forEach(i => { const c = renderer.xr.getController(i), h = hit(c); buttons.forEach(b => { if (b.userData.hov && b !== h) { b.userData.hov = false; draw(b); } }); if (h && !h.userData.hov) { h.userData.hov = true; draw(h); } });
  if (ws && ws.readyState === 1 && (sendT += dt) > .066) {
    sendT = 0; camera.getWorldPosition(tv); camera.getWorldQuaternion(qq);
    ws.send(JSON.stringify({ t: 'p', p: tv.toArray(), q: qq.toArray(), l: hpos[0].toArray(), r: hpos[1].toArray() }));
  }
  toastT -= dt; if ((hudT += dt) > .25) { hudT = 0; hud(); }
  updateAvatarAndMirror(); renderer.render(scene, camera);
});
