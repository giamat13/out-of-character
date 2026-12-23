// The puppeteer's face: a sculpted porcelain mask with doll eyes and a wooden-dummy jaw.
// The surface is a height function; the mesh, the shading and the shards all come from it.
import * as THREE from './three.module.min.js';

const { exp, abs, pow, sqrt, min, max, cos, sin, PI } = Math;
export const S = 4.5;                       // half the face width, in stage units
const bump = (x, y, cx, cy, sx, sy) => exp(-(((x - cx) / sx) ** 2) - (((y - cy) / sy) ** 2));
const smooth = (a, b, x) => { const t = min(1, max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

const wide = y => 1 - 0.25 * smooth(0.05, 1.35, -y) - 0.05 * smooth(0.5, 1.25, y);
const tall = y => (y > 0 ? 1.27 : 1.4);
const MOUTH = -0.6, JAW = 0.275;
const EYE = { x: 0.41, y: 0.17, a: 0.25, up: 0.165, down: 0.115 };

export function depth(x, y) {
  const ax = abs(x);
  const r = sqrt((x / wide(y)) ** 2 + (y / tall(y)) ** 2);
  let z = 0.86 * sqrt(max(0, 1 - pow(min(1, r), 2.5)));
  const brow = 0.45 - 0.42 * (ax - 0.36) ** 2;
  z += 0.075 * exp(-(((y - brow) / 0.11) ** 2)) * smooth(0.04, 0.2, ax) * (1 - smooth(0.6, 0.9, ax));
  z -= 0.17 * bump(ax, y, 0.41, 0.17, 0.27, 0.2);
  z -= 0.05 * bump(ax, y, 0.16, 0.27, 0.09, 0.12);
  // nose
  const t = min(1, max(0, (0.36 - y) / 0.62));
  const nose = (0.06 + 0.25 * pow(t, 1.35)) * (y < -0.26 ? exp(-(((y + 0.26) / 0.055) ** 2)) : 1) * (y > 0.36 ? exp(-(((y - 0.36) / 0.12) ** 2)) : 1);
  const nw = 0.07 + 0.05 * t;
  z += nose * exp(-(pow(ax / nw, 2.2)));
  z += 0.075 * bump(ax, y, 0.125, -0.235, 0.065, 0.06);
  z -= 0.035 * bump(ax, y, 0.075, -0.31, 0.04, 0.03);
  // cheeks, mouth, chin
  z += 0.11 * bump(ax, y, 0.56, -0.13, 0.26, 0.24);
  z -= 0.05 * bump(ax, y, 0.55, -0.62, 0.2, 0.22);
  z += 0.075 * bump(x, y, 0, -0.57, 0.33, 0.2);
  const lip = 1 - smooth(0.17, 0.25, ax);
  z += 0.05 * exp(-(((y - (-0.545 + 0.012 * cos(ax * 20))) / 0.044) ** 2)) * lip;
  z += 0.07 * exp(-(((y + 0.665) / 0.046) ** 2)) * (1 - smooth(0.12, 0.21, ax));
  z -= 0.03 * exp(-(((y - MOUTH) / 0.022) ** 2)) * (1 - smooth(0.17, 0.25, ax));
  z -= 0.04 * bump(x, y, 0, -0.775, 0.19, 0.05);
  z += 0.11 * bump(x, y, 0, -1.02, 0.24, 0.17);
  z -= 0.05 * bump(ax, y, 0.84, 0.42, 0.16, 0.32);
  z += 0.04 * bump(x, y, 0, 0.82, 0.5, 0.3);
  return z;
}

const eyeInside = (x, y) => {
  const u = (abs(x) - EYE.x) / EYE.a, v = y - EYE.y - 0.03 * u;
  if (abs(u) >= 1) return false;
  const k = 1 - u * u;
  return v < EYE.up * pow(k, 0.75) && v > -EYE.down * pow(k, 0.85);
};
const jawInside = (x, y) => y < MOUTH && abs(x) < JAW + 0.05 * (MOUTH - y);

const CUTS = /* glsl */`
  bool inEye(vec2 p){ float u=(abs(p.x)-${EYE.x})/${EYE.a}; if(abs(u)>=1.) return false; float v=p.y-${EYE.y}-.03*u; float k=1.-u*u;
    return v<${EYE.up}*pow(k,.75) && v>-${EYE.down}*pow(k,.85); }
  bool inJaw(vec2 p){ return p.y<${MOUTH.toFixed(3)} && abs(p.x)<${JAW}+.05*(${MOUTH.toFixed(3)}-p.y); }`;

// ---- paint -----------------------------------------------------------------
const TX = 1024, TY = 1400;
const X0 = -1.03, X1 = 1.03, Y0 = -1.44, Y1 = 1.31;
function paint(random) {
  const c = document.createElement('canvas'); c.width = TX; c.height = TY;
  const g = c.getContext('2d');
  const px = x => (x - X0) / (X1 - X0) * TX, py = y => (Y1 - y) / (Y1 - Y0) * TY, k = TX / (X1 - X0);
  g.fillStyle = '#efe6d8'; g.fillRect(0, 0, TX, TY);
  for (let i = 0; i < 90; i++) { // kiln clouds
    const x = random() * TX, y = random() * TY, r = 60 + random() * 200;
    const q = g.createRadialGradient(x, y, 0, x, y, r), a = 0.05 * random();
    q.addColorStop(0, random() < 0.5 ? `rgba(196,160,120,${a})` : `rgba(255,252,246,${a * 2})`); q.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = q; g.fillRect(x - r, y - r, 2 * r, 2 * r);
  }
  // rouge
  for (const s of [-1, 1]) {
    const x = px(s * 0.57), y = py(-0.2), r = 0.255 * k;
    const q = g.createRadialGradient(x, y, r * 0.1, x, y, r);
    q.addColorStop(0, 'rgba(214,74,52,.72)'); q.addColorStop(0.7, 'rgba(217,84,62,.5)'); q.addColorStop(0.93, 'rgba(220,96,74,.18)'); q.addColorStop(1, 'rgba(220,96,74,0)');
    g.fillStyle = q; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
  }
  // harlequin diamonds through the eyes
  for (const s of [-1, 1]) {
    const x = px(s * EYE.x), top = py(0.94), bot = py(-0.36), mid = py(EYE.y), w = 0.115 * k;
    const dia = d => { g.beginPath(); g.moveTo(x, top + d * 3); g.quadraticCurveTo(x + (w - d) * 0.55, mid - 90, x + w - d, mid); g.quadraticCurveTo(x + (w - d) * 0.5, mid + 70, x, bot - d * 3); g.quadraticCurveTo(x - (w - d) * 0.5, mid + 70, x - w + d, mid); g.quadraticCurveTo(x - (w - d) * 0.55, mid - 90, x, top + d * 3); g.closePath(); };
    g.fillStyle = '#c39a45'; dia(-5); g.fill();
    const q = g.createLinearGradient(0, top, 0, bot); q.addColorStop(0, '#1d5c50'); q.addColorStop(0.5, '#0f3d37'); q.addColorStop(1, '#1d5c50');
    g.fillStyle = q; dia(0); g.fill();
    // soft shadow round the eye
    const sh = g.createRadialGradient(x, mid, 20, x, mid, 0.34 * k); sh.addColorStop(0, 'rgba(60,30,20,.55)'); sh.addColorStop(1, 'rgba(60,30,20,0)');
    g.fillStyle = sh; g.beginPath(); g.ellipse(x, mid, 0.34 * k, 0.24 * k, 0, 0, 7); g.fill();
  }
  // lips
  g.fillStyle = '#a81f1b';
  g.beginPath();
  g.moveTo(px(-0.205), py(MOUTH)); g.quadraticCurveTo(px(-0.1), py(-0.5), px(-0.045), py(-0.497)); g.quadraticCurveTo(px(0), py(-0.527), px(0.045), py(-0.497)); g.quadraticCurveTo(px(0.1), py(-0.5), px(0.205), py(MOUTH));
  g.quadraticCurveTo(px(0.13), py(-0.722), px(0), py(-0.727)); g.quadraticCurveTo(px(-0.13), py(-0.722), px(-0.205), py(MOUTH)); g.fill();
  // jaw slits
  g.strokeStyle = 'rgba(38,20,14,.9)'; g.lineWidth = 9; g.lineCap = 'round';
  g.beginPath(); g.moveTo(px(-JAW), py(MOUTH)); g.lineTo(px(JAW), py(MOUTH));
  for (const s of [-1, 1]) { g.moveTo(px(s * JAW), py(MOUTH)); g.lineTo(px(s * (JAW + 0.042)), py(-1.42)); } g.stroke();
  // an old crack, mended with gold: somebody surprised him once
  const seam = [[0.55, 1.2], [0.47, 1.05], [0.52, 0.93], [0.42, 0.8], [0.45, 0.7], [0.35, 0.6], [0.34, 0.52]];
  const side = [[0.42, 0.8], [0.3, 0.84], [0.24, 0.95], [0.13, 0.99]];
  for (const [col, lw] of [['rgba(90,50,10,.5)', 13], ['#c08a2a', 8], ['#f3d27c', 3]]) {
    g.strokeStyle = col; g.lineJoin = 'round';
    for (const line of [seam, side]) { g.lineWidth = lw * (line === side ? 0.7 : 1); g.beginPath(); line.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](px(x), py(y))); g.stroke(); }
  }
  // fine glaze crackle
  g.lineWidth = 1.3;
  for (let i = 0; i < 260; i++) {
    let x = random() * TX, y = random() * TY, a = random() * 7;
    g.strokeStyle = `rgba(92,62,40,${0.05 + 0.1 * random()})`; g.beginPath(); g.moveTo(x, y);
    for (let j = 0; j < 7; j++) { a += (random() - 0.5) * 1.3; x += cos(a) * 16; y += sin(a) * 16; g.lineTo(x, y); } g.stroke();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

// ---- mesh ------------------------------------------------------------------
export function seeded(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

function surface() {
  const NR = 74, NA = 176, P = [], N = [], C = [], U = [], I = [];
  const e = 0.004;
  for (let i = 0; i <= NR; i++) for (let j = 0; j < NA; j++) {
    const r = i / NR, a = (j / NA) * PI * 2;
    const y = r * sin(a) * (sin(a) > 0 ? 1.27 : 1.4), x = r * cos(a) * wide(y), z = depth(x, y);
    P.push(x, y, z);
    const q = min(0.985, r) / max(r, 1e-6), xx = x * q, yy = y * q;
    const n = new THREE.Vector3(-(depth(xx + e, yy) - depth(xx - e, yy)) / (2 * e), -(depth(xx, yy + e) - depth(xx, yy - e)) / (2 * e), 1).normalize();
    N.push(n.x, n.y, n.z);
    // darker in the hollows
    const h = 0.055, lap = (depth(xx + h, yy) + depth(xx - h, yy) + depth(xx, yy + h) + depth(xx, yy - h) - 4 * depth(xx, yy)) / (h * h);
    const ao = min(1.06, max(0.42, 1 - max(0, lap) * 0.07 + max(0, -lap) * 0.006)) * (1 - 0.35 * smooth(0.86, 1, r));
    C.push(ao, ao * (0.96 + 0.04 * ao), ao * (0.9 + 0.1 * ao));
    U.push((x - X0) / (X1 - X0), (y - Y0) / (Y1 - Y0));
  }
  for (let i = 0; i < NR; i++) for (let j = 0; j < NA; j++) {
    const a = i * NA + j, b = i * NA + (j + 1) % NA, c = a + NA, d = b + NA;
    if (i) I.push(a, c, b); I.push(b, c, d);
  }
  return { P, N, C, U, I };
}

// Break lines: every texel of this map knows which shard it belongs to.
const CW = 512, CH = 700;
function cells(count, random) {
  const seeds = [];
  while (seeds.length < count) {
    const a = random() * PI * 2, r = sqrt(random()) * 0.97, y = r * sin(a) * tall(sin(a)), x = r * cos(a) * wide(y);
    if (jawInside(x, y)) continue;
    if (seeds.every(s => (s[0] - x) ** 2 + (s[1] - y) ** 2 > 0.06 * (1.5 - r * 0.7)) || random() < 0.004) seeds.push([x, y]);
  }
  const id = new Uint8Array(CW * CH * 4);
  const at = (x, y) => {
    // bent coordinates give the lines their ceramic zigzag
    const wx = x + 0.034 * sin(y * 11 + x * 5) + 0.017 * sin(y * 29 - x * 13) + 0.009 * sin(y * 67 + x * 41);
    const wy = y + 0.034 * sin(x * 12 - y * 4) + 0.017 * sin(x * 31 + y * 17) + 0.009 * sin(x * 73 - y * 37);
    let b = 0, bd = 1e9, b2 = 1e9;
    for (let s = 0; s < count; s++) { const d = (seeds[s][0] - wx) ** 2 + (seeds[s][1] - wy) ** 2; if (d < bd) { b2 = bd; bd = d; b = s; } else if (d < b2) b2 = d; }
    gap = sqrt(b2) - sqrt(bd);
    return b;
  };
  let gap = 0;
  const near = new Uint8Array(CW * CH * 4);
  for (let j = 0; j < CH; j++) for (let i = 0; i < CW; i++) {
    const k = (j * CW + i) * 4;
    id[k] = at(X0 + (i + 0.5) / CW * (X1 - X0), Y0 + (j + 0.5) / CH * (Y1 - Y0));
    near[k] = min(255, gap * 1500);
  }
  const tex = new THREE.DataTexture(id, CW, CH); tex.needsUpdate = true;
  const edge = new THREE.DataTexture(near, CW, CH); edge.magFilter = edge.minFilter = THREE.LinearFilter; edge.needsUpdate = true;
  const read = (x, y) => id[(min(CH - 1, max(0, ((y - Y0) / (Y1 - Y0) * CH) | 0)) * CW + min(CW - 1, max(0, ((x - X0) / (X1 - X0) * CW) | 0))) * 4];
  return { read, tex, edge, seeds };
}

// One mesh per shard. Triangles on a border go to every shard they touch, and the
// cell map trims them, so the breaks stay thin and smooth.
function shards(src, cell) {
  const { P, N, C, U, I } = src, bins = cell.seeds.map(() => []), G = 6, found = new Set();
  for (let t = 0; t < I.length; t += 3) {
    const a = I[t] * 3, b = I[t + 1] * 3, c = I[t + 2] * 3; found.clear();
    for (let i = 0; i <= G; i++) for (let j = 0; j <= G - i; j++) { const u = i / G, v = j / G, w = 1 - u - v; found.add(cell.read(P[a] * u + P[b] * v + P[c] * w, P[a + 1] * u + P[b + 1] * v + P[c + 1] * w)); }
    for (const s of found) bins[s].push(I[t], I[t + 1], I[t + 2]);
  }
  return bins.map((tri, id) => {
    const p = [], n = [], c = [], u = [], f = [], sid = [], idx = [];
    for (const back of [0, 1]) {
      const map = new Map();
      for (let t = 0; t < tri.length; t += 3) {
        const v = [tri[t], tri[t + 1], tri[t + 2]].map(i => {
          if (!map.has(i)) {
            map.set(i, p.length / 3);
            const o = back * 0.055;
            p.push(P[i * 3] - N[i * 3] * o, P[i * 3 + 1] - N[i * 3 + 1] * o, P[i * 3 + 2] - N[i * 3 + 2] * o);
            n.push(N[i * 3], N[i * 3 + 1], N[i * 3 + 2]); c.push(C[i * 3], C[i * 3 + 1], C[i * 3 + 2]); u.push(U[i * 2], U[i * 2 + 1]);
            f.push(P[i * 3], P[i * 3 + 1]); sid.push(id + back * 100);
          }
          return map.get(i);
        });
        idx.push(...v);
      }
    }
    const m = p.length / 3, k = new THREE.Vector3();
    for (let i = 0; i < m; i++) k.add(new THREE.Vector3(p[i * 3], p[i * 3 + 1], p[i * 3 + 2]).divideScalar(m));
    for (let i = 0; i < m; i++) { p[i * 3] -= k.x; p[i * 3 + 1] -= k.y; p[i * 3 + 2] -= k.z; }
    const g = new THREE.BufferGeometry();
    for (const [name, arr, size] of [['position', p, 3], ['normal', n, 3], ['color', c, 3], ['uv', u, 2], ['flat2', f, 2], ['sid', sid, 1], ['loose', sid.map(() => 0), 1]]) g.setAttribute(name, new THREE.Float32BufferAttribute(arr, size));
    g.setIndex(idx); g.setDrawRange(0, idx.length / 2);
    return { g, c: k };
  }).filter(o => o.g.index.count > 30);
}

function porcelain(map, env, cell) {
  const m = new THREE.MeshStandardMaterial({ map, vertexColors: true, roughness: 0.3, metalness: 0, envMap: env, envMapIntensity: 0.9, side: THREE.DoubleSide });
  m.userData.glow = { value: 1 };
  m.onBeforeCompile = s => {
    if (cell) { s.uniforms.cells = { value: cell.tex }; s.uniforms.edge = { value: cell.edge }; s.uniforms.glow = m.userData.glow; }
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nattribute vec2 flat2; varying vec2 vFlat;${cell ? 'attribute float sid; attribute float loose; varying float vSid; varying float vLoose;' : ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nvFlat=flat2;${cell ? 'vSid=sid; vLoose=loose;' : ''}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec2 vFlat;${cell ? 'varying float vSid; varying float vLoose; uniform sampler2D cells; uniform sampler2D edge; uniform float glow;' : ''}` + CUTS)
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>\nif(inEye(vFlat)) discard; if(${cell ? '' : '!'}inJaw(vFlat)) discard;
        ${cell ? 'float inner=step(50.,vSid); if(abs(floor(texture2D(cells,vMapUv).r*255.+.5)-(vSid-inner*100.))>.5) discard;' : ''}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n${cell ? 'float gap=texture2D(edge,vMapUv).r*.17; float crack=vLoose*(1.-smoothstep(.006,.016,gap)); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.86,.74,.60),inner); diffuseColor.rgb*=1.-.96*crack;' : ''}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${cell ? 'totalEmissiveRadiance+=vec3(1.,.09,.03)*vLoose*glow*(1.6*(1.-smoothstep(.0,.012,gap))+.32*(1.-smoothstep(.0,.075,gap)));' : ''}`);
  };
  m.customProgramCacheKey = () => 'porcelain' + (cell ? 'M' : 'J');
  return m;
}

const eyeball = () => new THREE.ShaderMaterial({
  uniforms: { gaze: { value: new THREE.Vector3(0, 0, 1) }, pupil: { value: 0.16 }, glow: { value: 0.4 }, time: { value: 0 }, light: { value: 1 } },
  vertexShader: `varying vec3 vN; varying vec3 vV; void main(){ vN=normalize(position); vec4 mv=modelViewMatrix*vec4(position,1.); vV=normalize(-mv.xyz); vV=(inverse(mat4(mat3(modelViewMatrix)))*vec4(vV,0.)).xyz; gl_Position=projectionMatrix*mv; }`,
  fragmentShader: `uniform vec3 gaze; uniform float pupil,glow,time,light; varying vec3 vN; varying vec3 vV;
    float h(float n){ return fract(sin(n*91.7)*43758.5); }
    void main(){
      vec3 n=normalize(vN), g=normalize(gaze); float a=acos(clamp(dot(n,g),-1.,1.));
      vec3 u=normalize(cross(vec3(0.,1.,0.),g)), v=cross(g,u); float th=atan(dot(n,v),dot(n,u));
      float R=.56; vec3 white=mix(vec3(.93,.88,.80),vec3(.72,.50,.42),smoothstep(.7,1.35,a));
      float veins=smoothstep(.93,1.,sin(th*17.+sin(a*22.)*1.6))*smoothstep(.75,1.2,a)*.35; white=mix(white,vec3(.75,.12,.08),veins);
      float k=th*13., f=mix(h(floor(k)),h(floor(k)+1.),fract(k)); float k2=th*31.; float f2=mix(h(floor(k2)+7.),h(floor(k2)+8.),fract(k2));
      float ring=smoothstep(pupil,R,a);
      vec3 iris=mix(vec3(.95,.20,.03),vec3(.46,.025,.012),ring)*(.35+.6*f+.4*f2); iris*=1.-.8*smoothstep(R-.12,R,a); iris*=.8+glow*2.4;
      vec3 c=mix(iris,white,smoothstep(R-.02,R+.02,a)); c=mix(vec3(.02,.005,.005),c,smoothstep(pupil-.03,pupil+.02,a));
      vec3 r=reflect(-normalize(vV),n); float s=pow(max(dot(r,normalize(vec3(-.45,.65,.8))),0.),60.)+.35*pow(max(dot(r,normalize(vec3(.5,-.5,.8))),0.),30.);
      c*=mix(.45,1.,smoothstep(-1.,.4,n.y*-1.+.45)); c=c*light*.8+s*.8*light;
      gl_FragColor=vec4(c,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
});

export class Face {
  constructor(env) {
    const random = seeded(11);
    this.group = new THREE.Group();
    this.map = paint(random);
    const src = surface();
    const cell = cells(38, random);
    this.skin = porcelain(this.map, env, cell);
    this.pieces = shards(src, cell).map(({ g, c }) => {
      const m = new THREE.Mesh(g, this.skin); m.position.copy(c);
      const out = c.clone(); out.z += 0.25; out.normalize();
      m.userData = { home: c, out, spin: new THREE.Vector3(random() - 0.5, random() - 0.5, random() - 0.5), order: random(), v: random() };
      this.group.add(m); return m;
    });
    this.pieces.sort((a, b) => a.userData.order - b.userData.order);
    // jaw
    const jg = new THREE.BufferGeometry(), J = { p: [], n: [], c: [], u: [], f: [] }, tri = [];
    for (let t = 0; t < src.I.length; t += 3) {
      const v = [src.I[t], src.I[t + 1], src.I[t + 2]];
      if (v.some(i => src.P[i * 3 + 1] < MOUTH + 0.05 && abs(src.P[i * 3]) < JAW + 0.12)) for (const i of v) {
        J.p.push(src.P[i * 3], src.P[i * 3 + 1], src.P[i * 3 + 2]); J.n.push(src.N[i * 3], src.N[i * 3 + 1], src.N[i * 3 + 2]);
        J.c.push(src.C[i * 3], src.C[i * 3 + 1], src.C[i * 3 + 2]); J.u.push(src.U[i * 2], src.U[i * 2 + 1]); J.f.push(src.P[i * 3], src.P[i * 3 + 1]);
      }
    }
    for (const [k, a, n] of [['position', J.p, 3], ['normal', J.n, 3], ['color', J.c, 3], ['uv', J.u, 2], ['flat2', J.f, 2]]) jg.setAttribute(k, new THREE.Float32BufferAttribute(a, n));
    this.jaw = new THREE.Mesh(jg, porcelain(this.map, env, null));
    this.group.add(this.jaw);
    // inside of the mouth and head
    const dark = new THREE.MeshBasicMaterial({ color: 0x1a0503 });
    const hollow = jg.clone(), hp = hollow.attributes.position;
    for (let i = 0; i < hp.count; i++) hp.setXYZ(i, hp.getX(i) * 0.97, hp.getY(i) * 0.955 + 0.0, hp.getZ(i) - 0.2);
    this.mouth = new THREE.Mesh(hollow, dark); this.group.add(this.mouth);
    this.inside = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 20), new THREE.MeshBasicMaterial({ color: 0x5a0d05 }));
    this.inside.scale.set(0.9, 1.2, 0.45); this.inside.position.z = 0.02; this.group.add(this.inside);

    // eyes
    this.eyes = [];
    const lidMat = new THREE.MeshStandardMaterial({ color: 0xe9dcc9, roughness: 0.35, envMap: env, envMapIntensity: 0.7, side: THREE.DoubleSide });
    const lashMat = new THREE.MeshStandardMaterial({ color: 0x0b2b27, roughness: 0.5 });
    for (const s of [-1, 1]) {
      const g = new THREE.Group(); g.position.set(s * EYE.x, EYE.y + 0.01, depth(EYE.x, EYE.y) - 0.315);
      const ball = new THREE.Mesh(new THREE.SphereGeometry(0.31, 40, 28), eyeball()); g.add(ball);
      const lid = new THREE.Group();
      lid.add(new THREE.Mesh(new THREE.SphereGeometry(0.322, 36, 14, 0, PI * 2, 0, PI * 0.5), lidMat));
      const lash = new THREE.Mesh(new THREE.TorusGeometry(0.322, 0.011, 8, 48), lashMat); lash.rotation.x = PI / 2; lid.add(lash);
      const low = lid.clone(); low.rotation.x = PI + 0.3; low.scale.setScalar(0.995);
      g.add(lid, low); this.group.add(g);
      // lacquered rim
      const pts = []; for (let i = 0; i <= 60; i++) { const a = i / 60 * PI * 2, u = cos(a), k = max(0, 1 - u * u); const v = sin(a) >= 0 ? EYE.up * pow(k, 0.75) : -EYE.down * pow(k, 0.85); const x = s * (EYE.x + u * EYE.a), y = EYE.y + v + 0.03 * u; if (i < 60) pts.push(new THREE.Vector3(x, y, depth(x, y) + 0.004)); }
      const rim = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 90, 0.0165, 7, true), lashMat); this.group.add(rim);
      this.eyes.push({ g, ball, lid, rim, low });
    }
    // brows
    this.brows = [-1, 1].map(s => {
      const g = new THREE.Group(), pts = [];
      for (let i = 0; i <= 12; i++) { const t = i / 12, x = 0.17 + t * 0.5, y = 0.44 + 0.13 * sin(t * 2.5) - 0.05 * t; pts.push([s * x, y]); }
      const cx = s * 0.42, cy = 0.5, cz = depth(cx, cy);
      const curve = new THREE.CatmullRomCurve3(pts.map(([x, y]) => new THREE.Vector3(x - cx, y - cy, depth(x, y) - cz + 0.018)));
      const geo = new THREE.TubeGeometry(curve, 40, 1, 8, false), p = geo.attributes.position, ring = 9;
      for (let i = 0; i < p.count; i++) { const t = Math.floor(i / ring) / 40, c = curve.getPointAt(t), w = 0.034 * pow(sin(PI * min(1, 0.12 + t * 0.86)), 0.7) + 0.004; const d = new THREE.Vector3().fromBufferAttribute(p, i).sub(c).multiplyScalar(w); d.z *= 0.45; p.setXYZ(i, c.x + d.x, c.y + d.y, c.z + d.z); }
      geo.computeVertexNormals();
      g.add(new THREE.Mesh(geo, lashMat)); g.position.set(cx, cy, cz); this.group.add(g);
      g.userData = { y: cy, s }; return g;
    });
    this.group.scale.setScalar(S);
    this.gaze = new THREE.Vector2(); this.open = 1; this.jawOpen = 0; this.mood = 0; this.loose = 0; this.broken = 0;
  }

  // open: 0 shut … 1 open … 1.3 wide. mood: -1 worried … 1 smug.
  pose({ gx, gy, open, jaw, mood, pupil, glow, loose, time }) {
    for (const e of this.eyes) {
      const u = e.ball.material.uniforms;
      u.gaze.value.set(gx, gy, 1).normalize(); u.pupil.value = pupil; u.glow.value = glow; u.time.value = time;
      e.lid.rotation.x = 0.4 - open * 0.72;
      e.low.rotation.x = PI + 0.3 + (open > 1 ? (open - 1) * 0.4 : 0) - (1 - min(1, open)) * 0.1;
    }
    this.brows.forEach(b => { const s = b.userData.s; b.rotation.z = s * (mood * 0.3); b.position.y = b.userData.y + max(0, -mood) * 0.1 + (open - 1) * 0.05 - max(0, mood) * 0.03; });
    this.jaw.position.y = -jaw * 0.17; this.jaw.rotation.x = jaw * 0.06;
    this.pieces.forEach((m, i) => { // cracks: shards let go one after another
      const d = m.userData, k = min(1, max(0, loose * this.pieces.length - i));
      m.position.copy(d.home).addScaledVector(d.out, k * 0.022 * d.v);
      m.rotation.set(d.spin.x * 0.035 * k, d.spin.y * 0.035 * k, 0);
      if (d.k !== k) { d.k = k; m.geometry.setDrawRange(0, k > 0 ? Infinity : m.geometry.index.count / 2); m.geometry.attributes.loose.array.fill(k); m.geometry.attributes.loose.needsUpdate = true; }
    });
  }
}
