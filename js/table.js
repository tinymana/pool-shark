// The table you see: three.js scene, cameras, cue, aim lines.
import * as THREE from '../vendor/three.js';
import { R, L, W, POCKETS, RAILS, CUSHION_DEPTH, HEAD_X } from './physics.js';

const V = (x, y, z = 0) => new THREE.Vector3(x, z, -y);   // table space -> scene space
const COLORS = ['#f4ead2', '#f0b41c', '#1c46b8', '#d3212c', '#5b2a86', '#f0701e', '#0f7a45', '#7d1b22', '#101012'];
export const ballColor = (id) => COLORS[id === 0 ? 0 : id > 8 ? id - 8 : id];
const HOLE = 0.066, FRAME = 0.15, TOP = 0.046;

function canvas(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.anisotropy = 8; return t; }

function ballTexture(id) {
  const t = canvas(1024, 512, (g, w, h) => {
    const cream = '#f6ecd4';
    g.fillStyle = id > 8 || id === 0 ? cream : ballColor(id); g.fillRect(0, 0, w, h);
    if (id > 8) { g.fillStyle = ballColor(id); g.fillRect(0, h * 0.27, w, h * 0.46); }
    if (id === 0) { g.fillStyle = '#c33'; for (const x of [0.25, 0.75]) { g.beginPath(); g.arc(w * x, h / 2, 9, 0, 7); g.fill(); } return; }
    for (const x of [0.25, 0.75]) {
      g.fillStyle = cream; g.beginPath(); g.arc(w * x, h / 2, 66, 0, 7); g.fill();
      g.fillStyle = '#111'; g.font = `700 ${id > 9 ? 78 : 92}px "Barlow Condensed", Arial, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(id, w * x, h / 2 + 5);
      if (id === 6 || id === 9) g.fillRect(w * x - 18, h / 2 + 38, 36, 6);
    }
  });
  t.colorSpace = THREE.SRGBColorSpace; return t;
}

function woodTexture() {
  const t = canvas(1024, 1024, (g, w, h) => {
    g.fillStyle = '#6b1e14'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 1500; i++) {
      const y = Math.random() * h, a = Math.random() * 0.16;
      g.strokeStyle = Math.random() < 0.6 ? `rgba(20,4,2,${a})` : `rgba(200,90,50,${a * 0.6})`; g.lineWidth = 0.5 + Math.random() * 2.5;
      g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(w * 0.3, y + (Math.random() - 0.5) * 26, w * 0.7, y + (Math.random() - 0.5) * 26, w, y); g.stroke();
    }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1.2, 1.2); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export class TableView {
  constructor(el) {
    const r = this.renderer = new THREE.WebGLRenderer({ canvas: el, antialias: true, powerPreference: 'high-performance' });
    r.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap;
    r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.05;
    this.scene = new THREE.Scene(); this.scene.background = new THREE.Color(0x030808);
    this.camera = new THREE.PerspectiveCamera(36, 1, 0.05, 40);
    this.mode = 'over'; this.camPos = new THREE.Vector3(0, 3, 2); this.camAt = new THREE.Vector3();
    this.meshes = new Map(); this.falling = [];
    this.env(); this.room(); this.table(); this.guides(); this.cueStick();
    this.fit();
  }

  env() {
    const s = new THREE.Scene(), box = (w, h, d, x, y, z, c, k) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k) })); m.position.set(x, y, z); s.add(m); };
    const shell = new THREE.Mesh(new THREE.BoxGeometry(14, 7, 14), new THREE.MeshBasicMaterial({ color: 0x071412, side: THREE.BackSide })); s.add(shell);
    for (const x of [-1.6, 0, 1.6]) box(0.62, 0.05, 0.62, x, 1.9, 0, 0xffc27a, 26);
    box(0.12, 0.12, 9, -6, 1.8, 0, 0x18e0c8, 14); box(0.12, 5, 0.12, 6, 1, -3, 0xff2c48, 16); box(0.12, 5, 0.12, 6, 1, 3, 0xff2c48, 10);
    box(7, 0.1, 0.1, 0, 2.3, -6, 0x18e0c8, 8);
    const p = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = p.fromScene(s, 0.015).texture; this.scene.environmentIntensity = 0.55; p.dispose();
  }

  room() {
    const S = this.scene;
    const tex = new THREE.TextureLoader().load('art/room.jpg'); tex.colorSpace = THREE.SRGBColorSpace; tex.wrapS = THREE.RepeatWrapping; tex.repeat.x = 3;
    this.wall = new THREE.Mesh(new THREE.CylinderGeometry(5.4, 5.4, 2.85, 64, 1, true), new THREE.MeshBasicMaterial({ map: tex, side: THREE.BackSide, toneMapped: false }));
    this.wall.position.y = 0.62; this.wall.rotation.y = 0.5; S.add(this.wall);
    const boards = canvas(1024, 1024, (g, w, h) => { for (let i = 0; i < 16; i++) { const v = 14 + Math.random() * 12; g.fillStyle = `rgb(${v + 8},${v},${v - 2})`; g.fillRect(0, i * h / 16, w, h / 16 - 2); } });
    boards.wrapS = boards.wrapT = THREE.RepeatWrapping; boards.repeat.set(3, 3); boards.colorSpace = THREE.SRGBColorSpace;
    const floor = new THREE.Mesh(new THREE.CircleGeometry(5.4, 48), new THREE.MeshStandardMaterial({ map: boards, roughness: 0.42, metalness: 0.1 }));
    floor.rotation.x = -Math.PI / 2; floor.position.y = -0.8; floor.receiveShadow = true; S.add(floor);
    // three lamps over the table; only seen from the low camera
    this.lamps = new THREE.Group(); S.add(this.lamps);
    const prof = [[0.02, 0.17], [0.035, 0.16], [0.04, 0.12], [0.1, 0.1], [0.17, 0.04], [0.2, 0]].map((p) => new THREE.Vector2(...p));
    const brass = new THREE.MeshStandardMaterial({ color: 0x9a6a2c, metalness: 1, roughness: 0.28, side: THREE.DoubleSide });
    for (const x of [-0.85, 0, 0.85]) {
      const g = new THREE.Group(); g.position.set(x, 0.98, 0);
      g.add(new THREE.Mesh(new THREE.LatheGeometry(prof, 40), brass));
      const inner = new THREE.Mesh(new THREE.CircleGeometry(0.18, 32), new THREE.MeshBasicMaterial({ color: 0xffc873 })); inner.rotation.x = Math.PI / 2; inner.position.y = 0.012; g.add(inner);
      const wire = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 2), brass); wire.position.y = 1.15; g.add(wire);
      this.lamps.add(g);
      const l = new THREE.SpotLight(0xffe8cf, 4.1, 6, 0.8, 0.9, 1.7); l.position.set(x, 1.5, 0); l.target.position.set(x * 0.9, 0, 0);
      if (x !== 0 || true) { l.castShadow = true; l.shadow.mapSize.set(1024, 1024); l.shadow.camera.near = 0.6; l.shadow.camera.far = 3; l.shadow.bias = -0.0006; l.shadow.radius = 3; }
      S.add(l, l.target);
    }
    this.neon = new THREE.PointLight(0x19d3bd, 3.2, 7, 1.6); this.neon.position.set(-2.6, 0.8, -1.4);
    const red = new THREE.PointLight(0xff2c48, 2.2, 7, 1.6); red.position.set(2.7, 0.7, 1.2);
    S.add(this.neon, red);
    const puff = canvas(128, 128, (g) => { const a = g.createRadialGradient(64, 64, 4, 64, 64, 62); a.addColorStop(0, 'rgba(160,220,210,.22)'); a.addColorStop(1, 'rgba(160,220,210,0)'); g.fillStyle = a; g.fillRect(0, 0, 128, 128); });
    this.smoke = [];
    for (let i = 0; i < 9; i++) { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: puff, transparent: true, depthWrite: false, opacity: 0.35, blending: THREE.AdditiveBlending })); m.scale.setScalar(1.4 + Math.random()); m.position.set((Math.random() - 0.5) * 6, 0.7 + Math.random() * 0.7, -1.6 - Math.random() * 2); this.smoke.push(m); S.add(m); }
  }

  table() {
    const S = this.scene;
    const weave = canvas(512, 512, (g, w, h) => { const d = g.createImageData(w, h); for (let i = 0; i < d.data.length; i += 4) { const v = 206 + Math.random() * 49; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255; } g.putImageData(d, 0, 0); });
    weave.wrapS = weave.wrapT = THREE.RepeatWrapping; weave.repeat.set(5, 5); weave.colorSpace = THREE.SRGBColorSpace;
    this.cloth = new THREE.MeshPhysicalMaterial({ color: 0x0c6a45, map: weave, bumpMap: weave, bumpScale: 0.35, roughness: 0.95, sheen: 0.15, sheenRoughness: 0.5, envMapIntensity: 0.12 });
    // bed
    const k = CUSHION_DEPTH + 0.02, bed = new THREE.Shape([[-L - k, -W - k], [L + k, -W - k], [L + k, W + k], [-L - k, W + k]].map((p) => new THREE.Vector2(...p)));
    const bedMesh = new THREE.Mesh(new THREE.ShapeGeometry(bed), this.cloth); bedMesh.rotation.x = -Math.PI / 2; bedMesh.receiveShadow = true; S.add(bedMesh);
    // pockets: a dark disc laid on the bed reads as a hole from any playing angle
    const dark = new THREE.MeshBasicMaterial({ color: 0x010202 });
    const rim = new THREE.MeshStandardMaterial({ color: 0x0b0b0b, roughness: 0.6 });
    this.rings = [];
    for (const p of POCKETS) {
      const d = new THREE.Mesh(new THREE.CircleGeometry(HOLE - 0.004, 40), dark); d.rotation.x = -Math.PI / 2; d.position.copy(V(p.x, p.y, 0.0012)); S.add(d);
      const w = new THREE.Mesh(new THREE.CylinderGeometry(HOLE, HOLE, TOP, 40, 1, true, 0, Math.PI * 2), new THREE.MeshStandardMaterial({ color: 0x15100d, roughness: 0.8, side: THREE.BackSide })); w.position.copy(V(p.x, p.y, TOP / 2)); S.add(w);
      const glow = new THREE.Mesh(new THREE.RingGeometry(HOLE - 0.012, HOLE + 0.004, 48), new THREE.MeshBasicMaterial({ color: 0xffd27a, transparent: true, opacity: 0, depthTest: false })); glow.rotation.x = -Math.PI / 2; glow.position.copy(V(p.x, p.y, TOP + 0.012)); glow.renderOrder = 5; S.add(glow); this.rings.push(glow);
    }
    // cushions
    for (const r of RAILS) {
      const off = (p, d) => [p[0] + r.n[0] * d, p[1] + r.n[1] * d], nose = 0.036, u = -0.009;
      const A = r.a, B = r.b, C = r.jb, D = r.ja, back = TOP - 0.002;
      const v = [V(...off(A, -u), 0), V(...off(B, -u), 0), V(...A, nose), V(...B, nose), V(...off(A, -0.012), nose + 0.006), V(...off(B, -0.012), nose + 0.006), V(...D, back), V(...C, back), V(...D, 0), V(...C, 0)];
      const quads = [[0, 1, 3, 2], [2, 3, 5, 4], [4, 5, 7, 6]], tris = [[0, 2, 8], [2, 4, 8], [4, 6, 8], [1, 9, 3], [3, 9, 5], [5, 9, 7]];
      const pos = [], uv = [], push = (i) => { pos.push(v[i].x, v[i].y, v[i].z); uv.push(v[i].x, -v[i].z); };
      for (const q of quads) for (const i of [0, 1, 2, 0, 2, 3]) push(q[i]);
      for (const t of tris) t.forEach(push);
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals();
      const m = this.cushion ??= Object.assign(this.cloth.clone(), { side: THREE.DoubleSide, emissiveIntensity: 0.12 });
      const mesh = new THREE.Mesh(g, m); mesh.castShadow = mesh.receiveShadow = true; S.add(mesh);
    }
    // wooden frame: rounded rectangle with the playing area and pocket bites cut out
    const X = L + CUSHION_DEPTH, Y = W + CUSHION_DEPTH, ox = X + FRAME, oy = Y + FRAME, rr = 0.09;
    const outer = new THREE.Shape(); outer.moveTo(-ox + rr, -oy); outer.lineTo(ox - rr, -oy); outer.absarc(ox - rr, -oy + rr, rr, -Math.PI / 2, 0); outer.lineTo(ox, oy - rr); outer.absarc(ox - rr, oy - rr, rr, 0, Math.PI / 2); outer.lineTo(-ox + rr, oy); outer.absarc(-ox + rr, oy - rr, rr, Math.PI / 2, Math.PI); outer.lineTo(-ox, -oy + rr); outer.absarc(-ox + rr, -oy + rr, rr, Math.PI, Math.PI * 1.5);
    const inner = new THREE.Path(), c = L + 0.005, d = W + 0.005, h = Math.sqrt(HOLE ** 2 - (X - c) ** 2), sd = Math.sqrt(HOLE ** 2 - (Y - W - 0.055) ** 2);
    const arc = (cx, cy, x0, y0, x1, y1) => { inner.lineTo(x0, y0); inner.absarc(cx, cy, HOLE, Math.atan2(y0 - cy, x0 - cx), Math.atan2(y1 - cy, x1 - cx), false); };
    inner.moveTo(-c + h, -Y); arc(0, -W - 0.055, -sd, -Y, sd, -Y); arc(c, -d, c - h, -Y, X, -d + h); arc(c, d, X, d - h, c - h, Y); arc(0, W + 0.055, sd, Y, -sd, Y); arc(-c, d, -c + h, Y, -X, d - h); arc(-c, -d, -X, -d + h, -c + h, -Y);
    outer.holes.push(inner);
    const wood = new THREE.MeshPhysicalMaterial({ map: woodTexture(), color: 0x9a7a72, roughness: 0.34, clearcoat: 1, clearcoatRoughness: 0.12 });
    const bev = { depth: 0.1, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.006, bevelOffset: -0.006, bevelSegments: 4, curveSegments: 32 };
    const frame = new THREE.Mesh(new THREE.ExtrudeGeometry(outer, bev), wood); frame.rotation.x = -Math.PI / 2; frame.position.y = TOP - 0.108; frame.castShadow = frame.receiveShadow = true; S.add(frame);
    const apron = new THREE.Mesh(new THREE.BoxGeometry(ox * 2 - 0.1, 0.2, oy * 2 - 0.1), wood); apron.position.y = -0.165; S.add(apron);
    const base = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.6, 0.7), new THREE.MeshStandardMaterial({ color: 0x120807, roughness: 0.6 })); base.position.y = -0.5; S.add(base);
    // brass pocket guards
    const brass = new THREE.MeshStandardMaterial({ color: 0xe0a04e, metalness: 1, roughness: 0.3, envMapIntensity: 2.6 });
    for (const p of POCKETS) {
      const mid = Math.atan2(p.dy, p.dx), half = p.corner ? 1.95 : 1.3, s = new THREE.Shape();
      s.absarc(0, 0, HOLE + 0.021, mid - half, mid + half, false); s.absarc(0, 0, HOLE - 0.002, mid + half, mid - half, true);
      const m = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: 0.006, bevelEnabled: true, bevelSize: 0.003, bevelThickness: 0.004, bevelSegments: 3, curveSegments: 40 }), brass);
      m.rotation.x = -Math.PI / 2; m.position.copy(V(p.x, p.y, TOP - 0.002)); m.castShadow = true; S.add(m);
    }
    const pearl = new THREE.MeshStandardMaterial({ color: 0xf2e4c4, roughness: 0.25 }), dot = new THREE.CircleGeometry(0.0085, 4);
    const spot = (x, y) => { const m = new THREE.Mesh(dot, pearl); m.rotation.x = -Math.PI / 2; m.position.copy(V(x, y, TOP + 0.0012)); S.add(m); };
    for (let i = -3; i <= 3; i++) if (i) for (const s of [-1, 1]) spot(i * L / 4, s * (Y + 0.075));
    for (let i = -1; i <= 1; i++) for (const s of [-1, 1]) spot(s * (X + 0.075), i * W / 2);
    const mark = new THREE.Mesh(new THREE.CircleGeometry(0.006, 20), new THREE.MeshBasicMaterial({ color: 0x050505, transparent: true, opacity: 0.6 })); mark.rotation.x = -Math.PI / 2; mark.position.copy(V(L / 2, 0, 0.001)); S.add(mark);
    this.kitchen = new THREE.Mesh(new THREE.PlaneGeometry(0.004, W * 2), new THREE.MeshBasicMaterial({ color: 0xf3e6c8, transparent: true, opacity: 0.3 })); this.kitchen.rotation.x = -Math.PI / 2; this.kitchen.position.copy(V(HEAD_X, 0, 0.001)); this.kitchen.visible = false; S.add(this.kitchen);
  }

  guides() {
    const ribbon = (w, op) => { const g = new THREE.PlaneGeometry(1, w); g.translate(0.5, 0, 0); g.rotateX(-Math.PI / 2); const t = canvas(64, 4, (c) => { const a = c.createLinearGradient(0, 0, 64, 0); a.addColorStop(0, '#fff'); a.addColorStop(0.55, '#fff'); a.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = a; c.fillRect(0, 0, 64, 4); }); const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: op.fade ? t : null, color: op.color, transparent: true, opacity: op.o, depthWrite: false, toneMapped: false })); m.visible = false; this.scene.add(m); return m; };
    this.lineCue = ribbon(0.0042, { color: 0xffffff, o: 0.6 }); this.lineObj = ribbon(0.0075, { color: 0xffdf9e, o: 0.95, fade: 1 }); this.lineTan = ribbon(0.0045, { color: 0xffffff, o: 0.45, fade: 1 });
    const ring = (r0, r1, c, o) => { const m = new THREE.Mesh(new THREE.RingGeometry(r0, r1, 48), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, depthWrite: false, toneMapped: false })); m.rotation.x = -Math.PI / 2; m.visible = false; this.scene.add(m); return m; };
    this.ghost = ring(R * 0.88, R, 0xffffff, 0.8); this.handRing = ring(R * 1.4, R * 1.65, 0x2fe6cd, 0.9);
  }

  cueStick() {
    const g = this.cue = new THREE.Group(), add = (r0, r1, len, at, mat) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, len, 24), mat); m.rotation.z = Math.PI / 2; m.position.x = -at - len / 2; m.castShadow = true; g.add(m); return m; };
    const M = (c, r = 0.3) => new THREE.MeshPhysicalMaterial({ color: c, roughness: r, clearcoat: 0.6, clearcoatRoughness: 0.2 });
    this.cueMats = { shaft: M(0xd9a866), wrap: M(0x17120f, 0.8), butt: M(0x5a2f1a) };
    add(0.0063, 0.006, 0.012, 0, M(0x2f7fc4, 0.9)); add(0.0064, 0.0063, 0.022, 0.012, M(0xf3ead6)); add(0.0095, 0.0064, 0.72, 0.034, this.cueMats.shaft);
    add(0.0098, 0.0096, 0.014, 0.754, new THREE.MeshStandardMaterial({ color: 0xc58d45, metalness: 1, roughness: 0.25 }));
    add(0.0115, 0.0098, 0.24, 0.768, this.cueMats.butt); add(0.0132, 0.0116, 0.28, 1.008, this.cueMats.wrap); add(0.0145, 0.0132, 0.15, 1.288, this.cueMats.butt);
    g.visible = false; this.scene.add(g);
  }
  setCue(c) { this.cueMats.shaft.color.set(c.shaft); this.cueMats.wrap.color.set(c.wrap); this.cueMats.butt.color.set(c.butt); }
  setHall(h) { this.cloth.color.set(h.cloth); this.cushion.color.set(h.cloth); this.cushion.emissive.set(h.cloth); this.neon.color.set(h.glow); const c = new THREE.Color(h.glow), t = new THREE.Color(0x19d3bd); this.wall.material.color.setRGB(0.55 + 0.55 * c.r, 0.55 + 0.45 * c.g / Math.max(t.g, 0.3), 0.55 + 0.5 * c.b); }

  setBalls(balls) {
    for (const m of this.meshes.values()) this.scene.remove(m);
    this.meshes.clear(); this.falling = [];
    this.ballGeo ??= new THREE.SphereGeometry(R, 40, 28); this.ballMats ??= {};
    for (const b of balls) {
      const mat = this.ballMats[b.id] ??= new THREE.MeshPhysicalMaterial({ map: ballTexture(b.id), roughness: 0.16, clearcoat: 1, clearcoatRoughness: 0.04, envMapIntensity: 1.1 });
      const m = new THREE.Mesh(this.ballGeo, mat); m.castShadow = true; m.receiveShadow = true;
      m.position.copy(V(b.x, b.y, R)); m.visible = b.on;
      // number roughly facing up, a bit scattered
      m.quaternion.setFromEuler(new THREE.Euler(-1.25 + (Math.random() - 0.5) * 1.1, (Math.random() - 0.5) * 0.5, (Math.random() - 0.5) * 0.7));
      this.meshes.set(b.id, m); this.scene.add(m);
    }
  }
  drop(e) { const m = this.meshes.get(e.a); if (m) this.falling.push({ m, p: POCKETS[e.p], t: 0, x: m.position.x, z: m.position.z }); }
  sync(balls, dt) {
    const q = this.q ??= new THREE.Quaternion(), ax = this.ax ??= new THREE.Vector3();
    for (const b of balls) {
      const m = this.meshes.get(b.id); if (!m) continue;
      if (!b.on) { if (!this.falling.some((f) => f.m === m)) m.visible = false; continue; }
      m.visible = true; m.position.set(b.x, R, -b.y);
      if (b.moving && dt) { ax.set(b.wx, b.wz, -b.wy); const w = ax.length(); if (w > 0.01) { q.setFromAxisAngle(ax.divideScalar(w), w * dt); m.quaternion.premultiply(q); } }
    }
  }

  // aim: { x, y, angle, hit, pull, side, top, bad, len }
  showAim(a) {
    const on = !!a; this.cue.visible = on; for (const m of [this.lineCue, this.lineObj, this.lineTan, this.ghost]) m.visible = false;
    if (!on) return;
    const { angle, hit } = a, back = R + 0.012 + a.pull * 0.24, c = Math.cos(angle), s = Math.sin(angle), up = 0.075;
    const sx = a.side * R, sy = a.top * R;
    this.cue.rotation.set(0, 0, 0); this.cue.rotation.order = 'YZX'; this.cue.rotation.y = angle; this.cue.rotation.z = -up;
    this.cue.position.copy(V(a.x - c * back + s * sx, a.y - s * back - c * sx, R + sy + Math.sin(up) * back));
    if (!hit) return;
    const lay = (m, x, y, ang, len) => { m.visible = len > 0.005; m.position.copy(V(x, y, 0.003)); m.rotation.y = ang; m.scale.x = len; };
    lay(this.lineCue, a.x + c * R, a.y + s * R, angle, Math.max(0, hit.dist - 2 * R));
    this.ghost.visible = true; this.ghost.position.copy(V(hit.x, hit.y, 0.004)); this.ghost.material.color.set(a.bad ? 0xff3b57 : 0xffffff);
    if (hit.ball && !a.bad) {
      lay(this.lineObj, hit.ball.x + hit.ox * R, hit.ball.y + hit.oy * R, Math.atan2(hit.oy, hit.ox), a.len * (0.35 + 0.65 * hit.cut));
      if (hit.tm > 0.05) lay(this.lineTan, hit.x, hit.y, Math.atan2(hit.ty, hit.tx), 0.16 * hit.tm + 0.03);
    }
  }
  callPocket(i) { this.rings.forEach((r, k) => { r.userData.on = k === i; }); }

  fit() {
    const el = this.renderer.domElement, w = el.clientWidth || innerWidth, h = el.clientHeight || innerHeight;
    this.renderer.setSize(w, h, false); const cam = this.camera; cam.aspect = w / h; cam.fov = this.mode === 'over' ? 34 : 50; cam.updateProjectionMatrix();
    this.portrait = w < h * 0.95;
    // back the overhead camera off until the whole table is in frame
    const X = L + 0.2, Y = W + 0.2, tilt = this.portrait ? 1.2 : 1.12, corners = [[-X, -Y], [X, -Y], [X, Y], [-X, Y]];
    const padX = this.portrait ? 1 - 2 * 8 / w : 1 - 2 * Math.min(96, w * 0.09) / w, top = 1 - 2 * (this.portrait ? 118 : 74) / h, bot = -1 + 2 * (this.portrait ? 172 : 22) / h;
    const p = new THREE.Vector3(), tmp = cam.clone(); let lo = 1, hi = 14;
    const place = (d, shift) => { const f = Math.cos(tilt) * d, y = Math.sin(tilt) * d; if (this.portrait) { tmp.position.set(-f + shift, y, 0); tmp.lookAt(shift, 0, 0); } else { tmp.position.set(0, y, f - shift); tmp.lookAt(0, 0, -shift); } tmp.updateMatrixWorld(); };
    const span = () => { let mx = 0, t = -9, b = 9; for (const [x, y] of corners) { p.copy(V(x, y, 0.04)).project(tmp); mx = Math.max(mx, Math.abs(p.x)); t = Math.max(t, p.y); b = Math.min(b, p.y); } return { mx, t, b }; };
    let shift = 0;
    for (let i = 0; i < 26; i++) { const d = (lo + hi) / 2; place(d, 0); const s = span(); if (s.mx < padX && s.t - s.b < top - bot) hi = d; else lo = d; }
    let a = -2, b = 2; for (let i = 0; i < 22; i++) { shift = (a + b) / 2; place(hi, shift); const s = span(); if ((s.t + s.b) / 2 > (top + bot) / 2) a = shift; else b = shift; }
    this.overPos = tmp.position.clone(); this.overAt = this.portrait ? new THREE.Vector3(shift, 0, 0) : new THREE.Vector3(0, 0, -shift);
    if (this.mode === 'over') { this.camPos.copy(this.overPos); this.camAt.copy(this.overAt); }
  }
  setMode(m) { this.mode = m; this.fit(); }
  follow(x, y, angle, dt) {
    if (this.mode === 'over') { this.camPos.copy(this.overPos); this.camAt.copy(this.overAt); return; }
    const c = Math.cos(angle), s = Math.sin(angle), k = 1 - Math.exp(-dt * 7);
    this.camPos.lerp(V(x - c * 0.95, y - s * 0.95, 0.42), k); this.camAt.lerp(V(x + c * 0.75, y + s * 0.75, 0.02), k);
  }
  pick(cx, cy) {                       // screen point -> point on the table
    const b = this.renderer.domElement.getBoundingClientRect(), ray = this.ray ??= new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2((cx - b.left) / b.width * 2 - 1, 1 - (cy - b.top) / b.height * 2), this.camera);
    const o = ray.ray.origin, d = ray.ray.direction; if (d.y > -0.01) return null;
    const t = (R - o.y) / d.y; return { x: o.x + d.x * t, y: -(o.z + d.z * t) };
  }
  render(dt, now) {
    for (const f of this.falling) { f.t += dt; const k = Math.min(1, f.t / 0.12); f.m.position.set(f.x + (f.p.x - f.x) * k, R - 9 * f.t * f.t, f.z + (-f.p.y - f.z) * k); f.m.scale.setScalar(Math.max(0.01, 1 - Math.max(0, f.t - 0.06) * 6)); if (f.t > 0.22) { f.m.visible = false; f.m.scale.setScalar(1); f.done = true; } }
    this.falling = this.falling.filter((f) => !f.done);
    this.rings.forEach((r) => { r.material.opacity += ((r.userData.on ? 0.75 + 0.25 * Math.sin(now * 5) : 0) - r.material.opacity) * Math.min(1, dt * 10); });
    this.lamps.visible = this.mode === 'cue';
    for (const m of this.smoke) { m.visible = this.mode === 'cue'; m.position.x += dt * 0.04; if (m.position.x > 3.5) m.position.x = -3.5; }
    this.camera.position.copy(this.camPos); this.camera.lookAt(this.camAt); this.renderer.render(this.scene, this.camera);
  }
}
