// The theatre itself: boards, footlights, curtains, painted cardboard scenery, the audience.
import * as THREE from './three.module.min.js';
import { velvet } from './giant.js';
import { seeded } from './face.js';

const { sin, cos, PI, min, max, abs, floor } = Math;
export const LANE = 2.1;
export const laneX = l => (l - 1.5) * LANE;

export function canvas(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); return c;
}
export function texture(c) { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }

export function studio(renderer) { // what the porcelain and the brass reflect
  const s = new THREE.Scene(); s.background = new THREE.Color(0x10231d);
  const add = (x, y, z, w, h, col, k) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(col).multiplyScalar(k), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
  add(-6, 7, 6, 5, 5, 0xffe2b0, 7); add(6, -3, 8, 8, 2, 0xff9a4a, 2.6); add(8, 5, -3, 3, 8, 0x8fd8c4, 1.2); add(0, -8, 2, 12, 5, 0x7a4418, 0.8); add(-9, 0, -2, 4, 7, 0xc98a3a, 1);
  const p = new THREE.PMREMGenerator(renderer), t = p.fromScene(s, 0.03).texture; p.dispose(); return t;
}

function boards(random) {
  const X = 18, Z = 17, k = 84, W = X * k, H = Z * k;
  return canvas(W, H, g => {
    g.fillStyle = '#5b3520'; g.fillRect(0, 0, W, H);
    const pw = LANE / 3 * k;
    for (let i = 0; i * pw < W; i++) {
      let y = -random() * 500;
      while (y < H) {
        const len = 420 + random() * 520, l = 27 + random() * 9, h = 20 + random() * 7;
        g.fillStyle = `hsl(${h} 47% ${l}%)`; g.fillRect(i * pw, y, pw, len);
        for (let n = 0; n < 26; n++) { g.strokeStyle = `rgba(${random() < 0.5 ? '30,12,4' : '236,178,112'},${0.03 + random() * 0.09})`; g.lineWidth = 0.6 + random() * 2; const x = i * pw + random() * pw; g.beginPath(); g.moveTo(x, y); g.bezierCurveTo(x + (random() - 0.5) * 12, y + len * 0.3, x + (random() - 0.5) * 12, y + len * 0.6, x + (random() - 0.5) * 6, y + len); g.stroke(); }
        if (random() < 0.4) { const x = i * pw + pw * (0.3 + random() * 0.4), yy = y + random() * len; const q = g.createRadialGradient(x, yy, 1, x, yy, 13); q.addColorStop(0, 'rgba(30,10,3,.75)'); q.addColorStop(1, 'rgba(30,10,3,0)'); g.fillStyle = q; g.beginPath(); g.ellipse(x, yy, 8, 14, 0, 0, 7); g.fill(); }
        g.fillStyle = 'rgba(14,5,2,.85)'; g.fillRect(i * pw, y + len - 2, pw, 3);
        g.fillStyle = 'rgba(230,190,140,.5)'; for (const o of [0.2, 0.8]) { g.beginPath(); g.arc(i * pw + pw * o, y + len - 14, 2.2, 0, 7); g.fill(); }
        y += len;
      }
      g.fillStyle = 'rgba(14,5,2,.8)'; g.fillRect(i * pw - 1.4, 0, 2.8, H);
    }
    // brass lines between the four lanes, and a worn ring where the puppet lands
    const cx = x => (x + X / 2) * k, cz = z => H - (2.4 - z) * k;
    for (let l = 0; l <= 4; l++) { const x = cx((l - 2) * LANE); g.fillStyle = 'rgba(16,6,2,.8)'; g.fillRect(x - 6, 0, 12, H); g.fillStyle = '#c79a45'; g.fillRect(x - 3, 0, 6, H); g.fillStyle = 'rgba(255,236,180,.6)'; g.fillRect(x - 3, 0, 1.6, H); }
    for (let l = 0; l < 4; l++) {
      const x = cx(laneX(l)), y = cz(0);
      const q = g.createRadialGradient(x, y, 10, x, y, 82); q.addColorStop(0, 'rgba(255,214,150,.30)'); q.addColorStop(1, 'rgba(255,214,150,0)'); g.fillStyle = q; g.beginPath(); g.arc(x, y, 82, 0, 7); g.fill();
      g.strokeStyle = 'rgba(16,6,2,.7)'; g.lineWidth = 9; g.beginPath(); g.arc(x, y, 66, 0, 7); g.stroke();
      g.strokeStyle = '#d2a54d'; g.lineWidth = 5; g.beginPath(); g.arc(x, y, 66, 0, 7); g.stroke();
      g.lineWidth = 2; g.beginPath(); g.arc(x, y, 56, 0, 7); g.stroke();
    }
    for (let i = 0; i < 130; i++) { g.strokeStyle = `rgba(20,8,2,${random() * 0.16})`; g.lineWidth = 1 + random(); const x = random() * W, y = random() * H; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (random() - 0.5) * 80, y + (random() - 0.5) * 30); g.stroke(); }
  });
}

// ---- curtains ------------------------------------------------------------------
class Curtain {
  constructor(side, env) {
    this.side = side;
    const g = new THREE.PlaneGeometry(1, 1, 150, 26);
    const m = velvet(0x1a7565, env, 0.78);
    this.u = { uOpen: { value: 0 }, uTime: { value: 0 }, uWide: { value: 12 }, uEdge: { value: 4.35 } };
    const base = m.onBeforeCompile;
    m.onBeforeCompile = s => {
      base(s); Object.assign(s.uniforms, this.u);
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
        uniform float uOpen,uTime,uWide,uEdge; varying float vFold; varying float vDrop;
        vec3 cloth(float u,float v){ // u: 0 at the meeting edge … 1 outside; v: 0 bottom … 1 top
          float o=uOpen, tie=o*(.35+.65*smoothstep(0.,.55,abs(v-.30)))+(1.-o)*0.;
          float x0=mix(-.02,uEdge+ (1.-exp(-v*3.))*.25 + smoothstep(.55,1.,v)*-.0, o);
          float x1=uWide+uEdge;
          float amp=mix(.26,.55,o)*(.55+.45*sin(u*7.+1.));
          float ph=u*mix(54.,62.,o)+sin(v*3.+u*5.)*.5+uTime*.0;
          float w=sin(uTime*.7+u*9.+v*2.)*.06*(1.-v);
          return vec3(mix(x0,x1,u), v, sin(ph)*amp+sin(ph*2.+1.)*amp*.18+w); }`)
        .replace('#include <beginnormal_vertex>', `float U=uv.x, W=uv.y; vec3 c0=cloth(U,W), c1=cloth(U+.0012,W), c2=cloth(U,W+.01);
          vec3 tu=vec3((c1.x-c0.x)*${side.toFixed(1)},0.,c1.z-c0.z), tv=vec3((c2.x-c0.x)*${side.toFixed(1)},.24,c2.z-c0.z);
          vec3 objectNormal=normalize(cross(tu,tv)); vFold=c0.z; vDrop=W;`)
        .replace('#include <begin_vertex>', `vec3 transformed=vec3(c0.x*${side.toFixed(1)}, W*24.-.05, c0.z);`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vFold; varying float vDrop;')
        .replace('#include <color_fragment>', `#include <color_fragment>
          diffuseColor.rgb*=.42+.75*smoothstep(-.5,.5,vFold); float hem=smoothstep(.030,.032,vDrop)*(1.-smoothstep(.040,.042,vDrop)); float fringe=1.-smoothstep(.022,.024,vDrop);
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.62,.36,.08),max(hem,fringe*(.55+.45*step(.4,fract(vFold*30.)))));`);
    };
    m.customProgramCacheKey = () => 'curtain' + side;
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.position.z = 2.0; this.mesh.receiveShadow = true;
  }
}

function valance(env, gold) {
  const N = 220, M = 14, p = [], c = [], idx = [], W = 44;
  for (let i = 0; i <= M; i++) for (let j = 0; j <= N; j++) {
    const v = i / M, x = (j / N - 0.5) * W, sw = abs(((x / 3.5 + 100.5) % 1) - 0.5) * 2; // swags
    const drop = 1.15 + 1.25 * Math.sqrt(max(0, 1 - sw * sw));
    const y = -v * drop, z = 0.5 * sin(v * PI * 0.9) * (1 - 0.6 * sw) + 0.09 * sin(v * 22 + sw * 6) * (1 - sw);
    p.push(x, y, z);
    const f = v > 0.93 ? [2.3, 1.35, 0.3] : [1, 1, 1]; c.push(...f);
  }
  for (let i = 0; i < M; i++) for (let j = 0; j < N; j++) { const a = i * (N + 1) + j, b = a + 1, d = a + N + 1; idx.push(a, d, b, b, d, d + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setIndex(idx); g.computeVertexNormals();
  const m = velvet(0x1a7565, env, 0.78); m.vertexColors = true;
  const mesh = new THREE.Mesh(g, m); const grp = new THREE.Group(); grp.add(mesh);
  // tassels
  const t = new THREE.InstancedMesh(new THREE.ConeGeometry(0.2, 0.85, 12), gold, 13), k = new THREE.InstancedMesh(new THREE.SphereGeometry(0.2, 12, 10), gold, 13), mm = new THREE.Matrix4();
  for (let i = 0; i < 13; i++) { const x = (i - 6) * 3.5 + 1.75; mm.makeTranslation(x, -1.95, 0.12); t.setMatrixAt(i, mm); mm.makeTranslation(x, -1.45, 0.12); k.setMatrixAt(i, mm); }
  grp.add(t, k); return grp;
}

// ---- cardboard scenery -----------------------------------------------------------
// Every piece is painted on a canvas and stands on the stage like a cut-out.
function piece(w, h, draw, px = 90) {
  const c = canvas(Math.round(w * px), Math.round(h * px), (g, W, H) => { g.translate(0, H); g.scale(px, -px); draw(g, w, h); });
  // a white cardboard edge around whatever was painted
  const e = canvas(c.width, c.height, (g, W, H) => {
    for (let a = 0; a < 12; a++) g.drawImage(c, cos(a / 12 * PI * 2) * 6, sin(a / 12 * PI * 2) * 6);
    g.globalCompositeOperation = 'source-in'; g.fillStyle = '#e9dcc3'; g.fillRect(0, 0, W, H); g.globalCompositeOperation = 'source-over'; g.drawImage(c, 0, 0);
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: texture(e), alphaTest: 0.5, roughness: 0.95, side: THREE.DoubleSide }));
  m.geometry.translate(0, h / 2, 0); m.castShadow = true; m.receiveShadow = true;
  const back = new THREE.Mesh(m.geometry, new THREE.MeshStandardMaterial({ map: m.material.map, alphaTest: 0.5, color: 0x8a7a5e, roughness: 1 })); back.position.set(0.05, 0.0, -0.09); m.add(back);
  return m;
}
const grad = (g, y0, y1, ...s) => { const q = g.createLinearGradient(0, y0, 0, y1); s.forEach((c, i) => q.addColorStop(i / (s.length - 1), c)); return q; };
function blob(g, x, y, r, n, rough, random) { g.beginPath(); for (let i = 0; i <= n; i++) { const a = i / n * PI * 2, k = r * (1 + (random() - 0.5) * rough); const px = x + cos(a) * k, py = y + sin(a) * k; i ? g.quadraticCurveTo(x + cos(a - PI / n) * r * 1.16, y + sin(a - PI / n) * r * 1.16, px, py) : g.moveTo(px, py); } g.closePath(); }

function village(random) {
  const set = new THREE.Group(), move = [];
  const hill = (w, h, a, b, c1, c2) => piece(w, h, (g) => { g.fillStyle = grad(g, 0, h, c2, c1); g.beginPath(); g.moveTo(0, 0); g.lineTo(0, h * a); g.bezierCurveTo(w * 0.2, h * (a + 0.5), w * 0.32, h * 0.98, w * 0.5, h * 0.7); g.bezierCurveTo(w * 0.66, h * 0.45, w * 0.8, h * 1.05, w, h * b); g.lineTo(w, 0); g.fill(); g.strokeStyle = 'rgba(255,245,200,.18)'; g.lineWidth = 0.05; for (let i = 0; i < 9; i++) { g.beginPath(); g.moveTo(0, h * (0.05 + i * 0.09)); g.bezierCurveTo(w * 0.3, h * (0.35 + i * 0.09), w * 0.6, h * (-0.05 + i * 0.09), w, h * (0.15 + i * 0.09)); g.stroke(); } }, 60);
  const h1 = hill(26, 4.6, 0.5, 0.5, '#2f7f74', '#16504a'); h1.position.set(-1, -0.2, -10.2); set.add(h1);
  const h2 = hill(24, 3.3, 0.45, 0.3, '#5f9a5b', '#2f6b4c'); h2.position.set(2, -0.2, -9.2); h2.scale.x = -1; set.add(h2);
  const house = (w, h, wall, roof, seed) => piece(w, h, g => {
    const y = h * 0.6; g.fillStyle = grad(g, 0, y, wall[1], wall[0]); g.fillRect(w * 0.14, 0, w * 0.72, y);
    g.fillStyle = roof[0]; g.beginPath(); g.moveTo(0.04, y); g.lineTo(w * 0.5, h - 0.05); g.lineTo(w - 0.04, y); g.fill();
    g.strokeStyle = roof[1]; g.lineWidth = 0.05; for (let i = 1; i < 6; i++) { const t = i / 6; g.beginPath(); g.moveTo(w * 0.5 - (w * 0.5 - 0.04) * t, h - 0.05 - (h - 0.05 - y) * t); g.lineTo(w * 0.5 + (w * 0.5 - 0.04) * t, h - 0.05 - (h - 0.05 - y) * t); g.stroke(); }
    g.fillStyle = roof[0]; g.fillRect(w * 0.68, h * 0.74, w * 0.1, h * 0.2);
    for (const [a, b] of [[0.27, 0.62], [0.57, 0.62], [0.27, 0.3], [0.57, 0.3]]) { g.fillStyle = '#ffd873'; g.fillRect(w * a, y * b, w * 0.16, y * 0.2); g.strokeStyle = '#4a2a16'; g.lineWidth = 0.04; g.strokeRect(w * a, y * b, w * 0.16, y * 0.2); g.beginPath(); g.moveTo(w * (a + 0.08), y * b); g.lineTo(w * (a + 0.08), y * (b + 0.2)); g.stroke(); }
    g.fillStyle = '#4a2a16'; g.beginPath(); g.arc(w * 0.5, y * 0.13, w * 0.09, 0, PI); g.rect(w * 0.41, 0, w * 0.18, y * 0.13); g.fill();
  });
  [[-7.6, 3.3, 5.3, ['#e9c89a', '#c79a66'], ['#b0452c', '#7c2a18'], -7.9], [-4.9, 2.6, 3.7, ['#dfe0cf', '#aab8a4'], ['#2c6d66', '#17443f'], -8.3], [4.6, 2.7, 3.9, ['#f0d9ac', '#cfa869'], ['#7d4a86', '#54305c'], -8.3], [7.3, 3.4, 5.6, ['#d9b08a', '#a97a55'], ['#c4552f', '#8a341a'], -7.9], [-10.8, 3.2, 4.6, ['#cfd6c4', '#94a690'], ['#8d3f2a', '#622718'], -8.2], [10.7, 3.2, 4.4, ['#ead2a4', '#c09a62'], ['#2c6d66', '#17443f'], -8.2]].forEach(([x, w, h, a, b, z]) => { const m = house(w, h, a, b); m.position.set(x, -0.05, z); set.add(m); });
  const tree = (w, h, c1, c2) => piece(w, h, g => { g.fillStyle = '#5a3319'; g.fillRect(w * 0.46, 0, w * 0.08, h * 0.5); g.fillStyle = grad(g, h * 0.3, h, c2, c1); blob(g, w * 0.5, h * 0.66, w * 0.4, 9, 0.12, random); g.fill(); g.strokeStyle = 'rgba(255,255,210,.35)'; g.lineWidth = 0.05; g.beginPath(); for (let a = 0; a < 15; a += 0.3) { const r = w * 0.022 * a; g.lineTo(w * 0.5 + cos(a) * r, h * 0.66 + sin(a) * r); } g.stroke(); });
  [[-5.9, 2.2, 3.1, -6.6], [6.0, 2.4, 3.4, -6.6], [-3.1, 1.3, 1.9, -7.4], [2.9, 1.4, 2.1, -7.4], [-9, 2.6, 3.8, -6.4], [9.2, 2.6, 3.7, -6.4]].forEach(([x, w, h, z], i) => { const m = tree(w, h, i % 2 ? '#8fb84f' : '#5fae6a', i % 2 ? '#4a7a35' : '#2b6d4c'); m.position.set(x, -0.05, z); set.add(m); });
  // the sun, hanging from a rope
  const sun = piece(4.2, 4.2, g => { g.translate(2.1, 2.1); g.fillStyle = '#f2a93b'; for (let i = 0; i < 16; i++) { g.rotate(PI / 8); g.beginPath(); g.moveTo(-0.24, 1.2); g.quadraticCurveTo(i % 2 ? 0.3 : -0.1, 1.6, 0, 2.0); g.quadraticCurveTo(0.24, 1.5, 0.24, 1.2); g.fill(); } g.fillStyle = grad(g, -1.2, 1.2, '#f59f31', '#ffd766'); g.beginPath(); g.arc(0, 0, 1.25, 0, 7); g.fill(); g.strokeStyle = '#9c4a14'; g.lineWidth = 0.07; g.lineCap = 'round'; g.beginPath(); g.arc(-0.42, 0.18, 0.18, 0.2, PI - 0.2); g.stroke(); g.beginPath(); g.arc(0.42, 0.18, 0.18, 0.2, PI - 0.2); g.stroke(); g.beginPath(); g.arc(0, -0.25, 0.42, PI + 0.4, -0.4); g.stroke(); g.fillStyle = 'rgba(220,80,40,.45)'; for (const s of [-1, 1]) { g.beginPath(); g.arc(s * 0.72, -0.2, 0.2, 0, 7); g.fill(); } }, 80);
  sun.geometry.translate(0, -2.1, 0); sun.position.set(-7.4, 9.0, -9.6); set.add(sun); move.push(t => { sun.rotation.z = t * 0.12; });
  const cloud = w => piece(w, w * 0.5, (g, W, H) => { g.fillStyle = grad(g, 0, H, '#b9d8cf', '#f3f1e2'); g.beginPath(); g.moveTo(W * 0.1, 0.1); g.bezierCurveTo(-W * 0.05, H * 0.5, W * 0.15, H * 0.65, W * 0.24, H * 0.5); g.bezierCurveTo(W * 0.28, H * 1.02, W * 0.55, H * 1.02, W * 0.6, H * 0.62); g.bezierCurveTo(W * 0.7, H * 0.85, W * 0.95, H * 0.7, W * 0.86, H * 0.4); g.bezierCurveTo(W * 1.04, H * 0.3, W * 0.98, 0.05, W * 0.86, 0.1); g.closePath(); g.fill(); g.strokeStyle = 'rgba(60,130,120,.35)'; g.lineWidth = 0.06; g.beginPath(); g.arc(W * 0.4, H * 0.5, H * 0.24, 0.5, 3.5); g.stroke(); });
  [[6.8, 11, 4.4, -9.4, 0.5], [-8.6, 6.4, 3.4, -9.2, 0.7], [8.8, 7.0, 3.2, -9.0, 0.9]].forEach(([x, y, w, z, s], i) => { const m = cloud(w); m.position.set(x, y, z); set.add(m); move.push(t => { m.position.x = x + sin(t * 0.25 * s + i * 2) * 0.7; m.position.y = y + sin(t * 0.6 * s + i) * 0.12; }); });
  return { group: set, tick: t => move.forEach(f => f(t)) };
}

function sea(random) {
  const set = new THREE.Group(), move = [];
  const wave = (w, h, n, a, b) => piece(w, h, g => {
    const s = w / n; g.fillStyle = grad(g, 0, h, b, a); g.beginPath(); g.moveTo(0, 0); g.lineTo(0, h * 0.45);
    for (let i = 0; i < n; i++) { const x = i * s; g.bezierCurveTo(x + s * 0.2, h * 0.5, x + s * 0.42, h * 0.98, x + s * 0.74, h * 0.94); g.bezierCurveTo(x + s * 0.98, h * 0.9, x + s * 0.9, h * 0.66, x + s * 0.74, h * 0.7); g.bezierCurveTo(x + s * 0.68, h * 0.5, x + s * 0.88, h * 0.42, x + s, h * 0.45); }
    g.lineTo(w, 0); g.fill();
    g.strokeStyle = 'rgba(240,250,235,.75)'; g.lineWidth = 0.07; g.lineCap = 'round';
    for (let i = 0; i < n; i++) { const x = i * s; g.beginPath(); g.moveTo(x + s * 0.18, h * 0.55); g.bezierCurveTo(x + s * 0.32, h * 0.7, x + s * 0.45, h * 0.88, x + s * 0.7, h * 0.86); g.stroke(); g.globalAlpha = 0.45; g.beginPath(); g.moveTo(x + s * 0.1, h * 0.32); g.bezierCurveTo(x + s * 0.4, h * 0.5, x + s * 0.6, h * 0.2, x + s * 0.95, h * 0.3); g.stroke(); g.globalAlpha = 1; }
  }, 64);
  [[3.4, '#1f6f7f', '#0f4452', -10.0, 0.9, 7], [2.9, '#2a8c93', '#12555f', -8.9, -1.1, 8], [2.3, '#46a9a0', '#1a6a6b', -7.7, 1.3, 9], [1.55, '#79c7b0', '#2b8580', -6.6, -1.5, 11]].forEach(([h, a, b, z, s, n], i) => { const m = wave(30, h, n, a, b); m.position.set(0, -0.1, z); set.add(m); move.push(t => { m.position.x = sin(t * 0.8 + i * 1.7) * 1.25 * Math.sign(s); m.position.y = -0.25 + 0.2 * sin(t * 1.6 + i * 1.3); m.rotation.z = 0.012 * sin(t * 1.1 + i); }); });
  const ship = piece(4.6, 5.2, g => {
    g.fillStyle = '#6b3a1c'; g.fillRect(2.2, 1, 0.14, 4.0);
    g.fillStyle = grad(g, 1.6, 4.8, '#d9c79e', '#f5ead0'); g.beginPath(); g.moveTo(2.4, 4.7); g.quadraticCurveTo(4.3, 3.4, 4.1, 1.7); g.lineTo(2.4, 1.7); g.fill(); g.beginPath(); g.moveTo(2.12, 4.3); g.quadraticCurveTo(0.9, 3.1, 0.7, 1.7); g.lineTo(2.12, 1.7); g.fill();
    g.strokeStyle = 'rgba(200,60,35,.85)'; g.lineWidth = 0.16; for (const y of [2.3, 2.95, 3.6]) { g.beginPath(); g.moveTo(2.42, y); g.lineTo(4.08 - (y - 2.3) * 0.42, y); g.stroke(); }
    g.fillStyle = grad(g, 0, 1.4, '#5b2a14', '#a8562c'); g.beginPath(); g.moveTo(0.2, 1.45); g.bezierCurveTo(0.5, 0.2, 1.2, 0.05, 2.3, 0.05); g.bezierCurveTo(3.4, 0.05, 4.1, 0.3, 4.45, 1.5); g.closePath(); g.fill(); g.strokeStyle = '#e8c272'; g.lineWidth = 0.09; g.beginPath(); g.moveTo(0.35, 1.2); g.lineTo(4.3, 1.24); g.stroke();
    g.fillStyle = '#ffd873'; for (const x of [1.2, 2.0, 2.8, 3.5]) { g.beginPath(); g.arc(x, 0.75, 0.15, 0, 7); g.fill(); } g.fillStyle = '#d8402a'; g.beginPath(); g.moveTo(2.3, 5.1); g.lineTo(1.4, 4.85); g.lineTo(2.3, 4.65); g.fill();
  });
  set.add(ship); move.push(t => { const u = ((t * 0.045) % 1) * 2 - 1; ship.position.set(u * 11, 0.9 + 0.35 * sin(t * 1.5), -8.3); ship.rotation.z = 0.12 * sin(t * 1.5 + 1); });
  const moon = piece(3.6, 3.6, g => { g.translate(1.8, 1.8); g.fillStyle = grad(g, -1.7, 1.7, '#cfd9c2', '#fbf3d4'); g.beginPath(); g.arc(0, 0, 1.65, 0.55, PI * 2 - 0.55); g.bezierCurveTo(0.3, -0.7, 0.3, 0.7, 1.4, 0.87); g.fill(); g.strokeStyle = '#5b7a72'; g.lineWidth = 0.07; g.lineCap = 'round'; g.beginPath(); g.arc(-0.45, 0.4, 0.2, PI + 0.3, -0.3); g.stroke(); g.beginPath(); g.arc(-0.2, -0.45, 0.4, PI + 0.2, PI + 1.5); g.stroke(); }, 80);
  moon.position.set(7.2, 9.2, -9.6); set.add(moon); move.push(t => { moon.rotation.z = 0.08 * sin(t * 0.7); });
  const bolt = () => piece(1.5, 3.8, g => { g.fillStyle = grad(g, 0, 3.8, '#f2a93b', '#ffe27d'); g.beginPath(); g.moveTo(0.9, 3.75); g.lineTo(0.12, 1.75); g.lineTo(0.68, 1.85); g.lineTo(0.4, 0.08); g.lineTo(1.4, 2.3); g.lineTo(0.86, 2.2); g.lineTo(1.42, 3.7); g.fill(); });
  const cl = () => piece(5, 2.2, (g, W, H) => { g.fillStyle = grad(g, 0, H, '#27434c', '#4c6b70'); g.beginPath(); g.moveTo(W * 0.1, 0.1); g.bezierCurveTo(-W * 0.05, H * 0.5, W * 0.15, H * 0.65, W * 0.24, H * 0.5); g.bezierCurveTo(W * 0.28, H * 1.02, W * 0.55, H * 1.02, W * 0.6, H * 0.62); g.bezierCurveTo(W * 0.7, H * 0.85, W * 0.95, H * 0.7, W * 0.86, H * 0.4); g.bezierCurveTo(W * 1.04, H * 0.3, W * 0.98, 0.05, W * 0.86, 0.1); g.closePath(); g.fill(); });
  const bolts = [];
  [[-7.6, 9.6, -9.6], [-4.6, 13.4, -10.2]].forEach(([x, y, z], i) => { const c = cl(), b = bolt(); c.position.set(x, y, z + 0.2); b.position.set(x + 0.4, y - 3.2, z); set.add(b, c); bolts.push(b); move.push(t => { c.position.x = x + sin(t * 0.5 + i) * 0.4; b.rotation.z = 0.05 * sin(t * 2 + i); }); });
  return { group: set, tick: t => move.forEach(f => f(t)), bolts };
}

// ---- the house -------------------------------------------------------------------
function audience(random) {
  const N = 23, g = new THREE.PlaneGeometry(1, 1);
  const kinds = canvas(1024, 256, (c) => {
    c.fillStyle = '#fff';
    const head = (x, r = 46) => { c.beginPath(); c.ellipse(x, 118, r * 0.86, r, 0, 0, 7); c.fill(); c.fillRect(x - 17, 150, 34, 40); c.beginPath(); c.moveTo(x - 112, 256); c.quadraticCurveTo(x - 100, 180, x - 26, 172); c.lineTo(x + 26, 172); c.quadraticCurveTo(x + 100, 180, x + 112, 256); c.fill(); };
    head(128); c.fillRect(128 - 44, 20, 88, 66); c.fillRect(128 - 70, 80, 140, 14);           // top hat
    head(384); c.beginPath(); c.arc(384, 58, 27, 0, 7); c.fill(); c.beginPath(); c.arc(384, 92, 44, 0, 7); c.fill(); // bun
    head(640); c.beginPath(); for (let a = 0; a < 9; a++) { c.moveTo(640, 100); c.arc(640 + cos(PI + a * PI / 8) * 38, 98 + sin(PI + a * PI / 8) * 34, 22, 0, 7); } c.fill(); // curls
    head(896); c.beginPath(); c.moveTo(860, 84); c.quadraticCurveTo(870, 40, 930, 10); c.quadraticCurveTo(906, 56, 934, 86); c.fill(); // feather
  });
  const t = new THREE.CanvasTexture(kinds);
  const m = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ color: 0x020a09, alphaMap: t, transparent: true, alphaTest: 0.35 }), N);
  m.material.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\n#ifdef USE_ALPHAMAP\n vAlphaMapUv.x=(uv.x+floor(mod(float(gl_InstanceID)*1.7,4.)))/4.;\n#endif'); };
  const seat = Array.from({ length: N }, (_, i) => ({ x: (i - (N - 1) / 2) * 1.75 + (random() - 0.5) * 0.5, y: -0.86 - random() * 0.3, s: 2.7 + random() * 0.5, p: random() * 7 }));
  const M = new THREE.Matrix4();
  return { mesh: m, tick(t, cheer) { seat.forEach((o, i) => { const j = abs(sin(t * 7 + o.p)) * cheer * 0.42; M.makeScale(o.s, o.s, 1); M.setPosition(o.x + sin(t * 0.6 + o.p) * 0.05, o.y + j, 6.6 + (i % 2) * 0.5); m.setMatrixAt(i, M); }); m.instanceMatrix.needsUpdate = true; } };
}

export class Theatre {
  constructor(scene, env, gold) {
    const random = seeded(5); this.scene = scene;
    const fl = new THREE.Mesh(new THREE.PlaneGeometry(18, 17), new THREE.MeshStandardMaterial({ map: texture(boards(random)), roughness: 0.55, envMap: env, envMapIntensity: 0.45 }));
    fl.rotation.x = -PI / 2; fl.position.set(0, 0, 2.4 - 8.5); fl.receiveShadow = true; scene.add(fl); this.floor = fl;
    const wing = new THREE.MeshStandardMaterial({ color: 0x2a1509, roughness: 0.9 });
    for (const s of [-1, 1]) { const w = new THREE.Mesh(new THREE.PlaneGeometry(24, 17), wing); w.rotation.x = -PI / 2; w.position.set(s * 21, -0.02, -6.1); scene.add(w); }
    // apron
    const ap = texture(canvas(1024, 256, (g, W, H) => {
      g.fillStyle = grad(g, 0, H, '#0e4a40', '#06241f'); g.fillRect(0, 0, W, H);
      g.fillStyle = '#c2933c'; g.fillRect(0, 0, W, 16); g.fillStyle = '#7d5718'; g.fillRect(0, 16, W, 5); g.fillStyle = '#c2933c'; g.fillRect(0, 34, W, 4);
      g.strokeStyle = '#a97f33'; g.lineWidth = 5; for (let i = 0; i < 4; i++) { const x = 128 + i * 256; g.beginPath(); g.ellipse(x, 140, 88, 62, 0, 0, 7); g.stroke(); for (const s of [-1, 1]) { g.beginPath(); g.moveTo(x + s * 96, 140); g.bezierCurveTo(x + s * 128, 90, x + s * 126, 190, x + s * 104, 178); g.stroke(); } g.beginPath(); for (let a = 0; a < 6.3; a += 0.1) { const r = 34 + 12 * cos(a * 8); g.lineTo(x + cos(a) * r, 140 + sin(a) * r); } g.closePath(); g.stroke(); }
    })); ap.wrapS = THREE.RepeatWrapping; ap.repeat.set(5.5, 1);
    const front = new THREE.Mesh(new THREE.PlaneGeometry(46, 2.1), new THREE.MeshStandardMaterial({ map: ap, roughness: 0.6 })); front.position.set(0, -1.05, 2.41); scene.add(front);
    const pit = new THREE.Mesh(new THREE.PlaneGeometry(60, 30), new THREE.MeshBasicMaterial({ color: 0x0b2a25 })); pit.position.set(0, -17.1, 2.3); scene.add(pit);
    // footlights: one group of three in front of each lane, they count the beat
    const sp = [], NS = 26; for (let j = 0; j < NS; j++) { const q = i => { const a = (i / NS - 0.5) * 2.5, r = 0.62 * (0.94 + 0.06 * cos(a * 22)); return [[0, 0, 0.12], [sin(a) * r * 0.6, cos(a) * r * 0.6, 0.2 + 0.03 * cos(a * 22)], [sin(a) * r, cos(a) * r, 0.03 + 0.03 * cos(a * 22)]]; }; const A = q(j), B = q(j + 1); sp.push(...A[0], ...B[1], ...A[1], ...A[1], ...B[1], ...A[2], ...A[2], ...B[1], ...B[2]); }
    const shell = new THREE.BufferGeometry(); shell.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3)); shell.computeVertexNormals();
    this.shells = new THREE.InstancedMesh(shell, gold, 14); const M = new THREE.Matrix4();
    for (let i = 0; i < 14; i++) { M.makeTranslation((i - 6.5) * LANE, -0.04, 2.36); this.shells.setMatrixAt(i, M); } scene.add(this.shells);
    const beads = new THREE.InstancedMesh(new THREE.SphereGeometry(0.1, 12, 8), gold, 60); for (let i = 0; i < 60; i++) { M.makeTranslation((i - 29.5) * LANE / 5, 0.03, 2.4); beads.setMatrixAt(i, M); } scene.add(beads);
    const glow = texture(canvas(128, 128, g => { const q = g.createRadialGradient(64, 64, 2, 64, 64, 64); q.addColorStop(0, 'rgba(255,255,255,1)'); q.addColorStop(0.25, 'rgba(255,255,255,.5)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, 128, 128); }));
    this.glowTex = glow;
    this.lamps = [0, 1, 2, 3].map(l => { const m = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.5), new THREE.MeshBasicMaterial({ map: glow, color: 0xffb35c, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); m.position.set(laneX(l), 0.28, 2.2); m.renderOrder = 6; scene.add(m); return m; });
    // curtains
    this.curtains = [-1, 1].map(s => { const c = new Curtain(s, env); scene.add(c.mesh); return c; });
    this.valance = valance(env, gold); this.valance.position.set(0, 18.4, 2.7); scene.add(this.valance);
    // back of the stage: darkness with a warm halo behind the head
    const back = new THREE.Mesh(new THREE.PlaneGeometry(110, 70), new THREE.ShaderMaterial({ depthWrite: false, uniforms: { tint: { value: new THREE.Color(0x1c6a5b) }, k: { value: 1 } }, vertexShader: 'varying vec2 v; void main(){ v=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: `varying vec2 v; uniform vec3 tint; uniform float k; void main(){ float d=length((v-vec2(0.,1.5))*vec2(1.,.85)); vec3 c=mix(tint*.95,vec3(.006,.045,.04),smoothstep(2.,24.,d)); float a=atan(v.x,v.y-1.5); c+=tint*.10*smoothstep(.55,1.,sin(a*22.))*smoothstep(30.,6.,d); gl_FragColor=vec4(c*k,1.);
      #include <colorspace_fragment>
    }` })); back.position.set(0, 13, -24); back.renderOrder = -5; scene.add(back); this.back = back;
    this.sets = [village(random), sea(random)]; this.sets.forEach(s => { s.group.visible = false; scene.add(s.group); });
    this.crowd = audience(random); scene.add(this.crowd.mesh);
    this.cheer = 0;
  }
  setAct(i) { this.sets.forEach((s, k) => { s.group.visible = k === i; }); }
  open(v) { this.curtains.forEach(c => { c.u.uOpen.value = v; }); }
  tick(t, dt) {
    this.curtains.forEach(c => { c.u.uTime.value = t; });
    this.sets.forEach(s => { if (s.group.visible) s.tick(t); });
    this.cheer = max(0, this.cheer - dt * 0.55); this.crowd.tick(t, min(1, this.cheer));
  }
}
