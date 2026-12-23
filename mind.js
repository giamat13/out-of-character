// What is behind the porcelain: a face woven from red thread, and the real network
// of brain.js drawn as threads and beads. Thickness is weight, brightness is activity.
import * as THREE from './three.module.min.js';
import { depth, S } from './face.js';
import { INPUTS, HIDDEN, LANES, Brain } from './brain.js';
import { laneX } from './theatre.js';

const { sin, cos, PI, min, max, abs, sqrt } = Math;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

// Static ribbons: each line is a list of points.
function ribbons(lines) {
  let n = 0, s = 0; for (const l of lines) { n += l.pts.length; s += l.pts.length - 1; }
  const pos = new Float32Array(n * 6), dir = new Float32Array(n * 6), side = new Float32Array(n * 2), along = new Float32Array(n * 2), a = new Float32Array(n * 6), idx = new Uint32Array(s * 6);
  let v = 0, k = 0;
  for (const l of lines) {
    const P = l.pts, N = P.length;
    for (let i = 0; i < N; i++) {
      const p = P[i], q = P[max(0, i - 1)], r = P[min(N - 1, i + 1)];
      for (const e of [0, 1]) { const o = (v + i) * 2 + e; pos.set([p.x, p.y, p.z], o * 3); dir.set([r.x - q.x, r.y - q.y, r.z - q.z], o * 3); side[o] = e ? 1 : -1; along[o] = i / (N - 1); a.set([l.a || 0, l.b || 0, l.light ? l.light[i] : 1], o * 3); }
      if (i < N - 1) { const o = (v + i) * 2; idx.set([o, o + 1, o + 2, o + 1, o + 3, o + 2], k); k += 6; }
    }
    v += N;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('dir', new THREE.BufferAttribute(dir, 3)); g.setAttribute('side', new THREE.BufferAttribute(side, 1)); g.setAttribute('along', new THREE.BufferAttribute(along, 1)); g.setAttribute('data', new THREE.BufferAttribute(a, 3)); g.setIndex(new THREE.BufferAttribute(idx, 1));
  return g;
}

export class ThreadFace {
  constructor() {
    const lines = [], wide = y => { const s = (a, b, x) => { const t = min(1, max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }; return 1 - 0.25 * s(0.05, 1.35, -y) - 0.05 * s(0.5, 1.25, y); };
    const inside = (x, y) => (x / wide(y)) ** 2 + (y / (y > 0 ? 1.27 : 1.4)) ** 2 < 0.97;
    const eye = (x, y) => ((abs(x) - 0.41) / 0.27) ** 2 + ((y - 0.18) / 0.17) ** 2 < 1;
    const lit = (x, y) => { const e = 0.01, nx = -(depth(x + e, y) - depth(x - e, y)) / (2 * e), ny = -(depth(x, y + e) - depth(x, y - e)) / (2 * e), l = 1 / sqrt(nx * nx + ny * ny + 1); return min(1, max(0.1, (nx * -0.42 + ny * 0.5 + 0.78) * l)); };
    const weave = (slope, count, bend) => {
      for (let i = 0; i < count; i++) {
        const c = (i / (count - 1) - 0.5) * 3.3; let pts = [], light = [];
        const flush = () => { if (pts.length > 2) lines.push({ pts, light, a: i * 1.7 + bend * 9, b: 0 }); pts = []; light = []; };
        for (let j = 0; j <= 120; j++) {
          const x = -1.05 + j / 120 * 2.1, y = c + slope * x + bend * 0.1 * sin(x * 3 + i);
          if (!inside(x, y) || eye(x, y)) { flush(); continue; }
          pts.push(V(x, y, depth(x, y) - 0.03 - (y < -0.56 && abs(x) < 0.34 ? 0.07 : x > 0.04 ? 0.05 : 0) + 0.012 * sin(i * 2.4 + j * 0.8))); light.push(lit(x, y));
        }
        flush();
      }
    };
    weave(0.42, 50, 1); weave(-0.42, 50, -1);
    // coils round the eyes and the outline
    for (const s of [-1]) for (let k = 0; k < 4; k++) { const pts = [], light = []; for (let j = 0; j <= 48; j++) { const a = j / 48 * PI * 2, x = s * (0.41 + cos(a) * (0.27 + k * 0.022)), y = 0.18 + sin(a) * (0.165 + k * 0.02); pts.push(V(x, y, depth(x, y) + 0.012)); light.push(1.25); } lines.push({ pts, light, a: k + s, b: 0 }); }
    for (let k = 0; k < 4; k++) { const pts = [], light = []; for (let j = 0; j <= 90; j++) { const a = j / 90 * PI * 2, r = 0.97 + k * 0.01, y = r * sin(a) * (sin(a) > 0 ? 1.27 : 1.4), x = r * cos(a) * wide(y); pts.push(V(x, y, 0.06 + k * 0.03)); light.push(0.7); } lines.push({ pts, light, a: k * 3, b: 0 }); }
    for (let k = 0; k < 5; k++) { const pts = [], light = []; for (let j = 0; j <= 20; j++) { const x = -0.21 + j / 20 * 0.42, y = -0.6 + (k - 2) * 0.03 * cos(x * 7); pts.push(V(x, y, depth(x, y) + 0.02)); light.push(1.3); } lines.push({ pts, light, a: k, b: 0 }); }
    this.u = { time: { value: 0 }, jaw: { value: 0 }, show: { value: 0 }, heat: { value: 0.3 }, fall: { value: 0 }, width: { value: 0.0085 } };
    this.mesh = new THREE.Mesh(ribbons(lines), new THREE.ShaderMaterial({
      uniforms: this.u, transparent: true, side: THREE.DoubleSide,
      vertexShader: `attribute vec3 dir; attribute float side; attribute float along; attribute vec3 data; uniform float time,jaw,width,fall; varying float vS,vL,vP,vA;
        void main(){ vec3 p=position; float j=smoothstep(-.56,-.64,p.y)*smoothstep(.40,.30,abs(p.x)); p.y-=jaw*.17*j; p.z+=.012*sin(time*3.+data.x*3.+along*9.);
          float f=max(0.,fall*2.2-fract(data.x*.37)); p.y-=f*f*2.6; p.x+=sin(data.x*5.+along*4.)*f*.25; p.z+=f*.3*along;
          vec4 mv=modelViewMatrix*vec4(p,1.); vec3 d=mat3(modelViewMatrix)*dir; vec2 n=normalize(vec2(-d.y,d.x)+1e-6); mv.xy+=n*side*width*${S.toFixed(1)}*(.75+.5*data.z); vS=side; vL=data.z; vP=fract(along*.6+data.x*.31-time*.55); vA=1.-clamp(f*.7,0.,1.); gl_Position=projectionMatrix*mv; }`,
      fragmentShader: `uniform float show,heat; varying float vS,vL,vP,vA; void main(){ float r=sqrt(max(0.,1.-vS*vS)); float pulse=pow(vP,14.); vec3 c=mix(vec3(.16,.006,.004),vec3(.86,.05,.022),vL*vL)*(.45+.75*r); c+=vec3(1.,.22,.08)*pulse*(.35+heat*1.6)*r; c*=.8+heat*.5; gl_FragColor=vec4(c,show*vA);
        #include <colorspace_fragment>
      }` }));
    this.mesh.renderOrder = 2; this.mesh.visible = false;
  }
}

export class Net {
  constructor() {
    this.group = new THREE.Group(); this.group.visible = false;
    const inP = [], hidP = [], outP = [];
    for (let i = 0; i < INPUTS; i++) { const t = i / (INPUTS - 1) - 0.5; inP.push(V(t * 8.2, 19.0 - (t * t) * 7.5, -8.4)); }
    for (let j = 0; j < HIDDEN; j++) { const t = j / (HIDDEN - 1) - 0.5; hidP.push(V(t * 9.4, 10.6 - (t * t) * 3 + (j % 2) * 0.7, -5.4)); }
    for (let l = 0; l < LANES; l++) outP.push(V(laneX(l), 4.55, -1.2));
    this.inP = inP; this.hidP = hidP; this.outP = outP;
    const lines = [], curve = (a, b, k) => { const pts = []; for (let i = 0; i <= 12; i++) { const t = i / 12, e = t * t * (3 - 2 * t); pts.push(V(a.x + (b.x - a.x) * e, a.y + (b.y - a.y) * t, a.z + (b.z - a.z) * t + sin(PI * t) * k)); } return pts; };
    this.edges = [];
    for (let j = 0; j < HIDDEN; j++) for (let i = 0; i < INPUTS; i++) { this.edges.push([0, i, j]); lines.push({ pts: curve(inP[i], hidP[j], 0.4), a: 0 }); }
    for (let j = 0; j < HIDDEN; j++) for (let l = 0; l < LANES; l++) { this.edges.push([1, j, l]); lines.push({ pts: curve(hidP[j], outP[l], 0.7), a: 0 }); }
    const g = ribbons(lines); this.data = g.attributes.data; this.data.setUsage(THREE.DynamicDrawUsage); this.per = 13 * 2;
    this.u = { time: { value: 0 }, show: { value: 0 }, flow: { value: 0 } };
    this.lines = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: this.u, transparent: true, depthWrite: false, depthTest: false, side: THREE.DoubleSide,
      vertexShader: `attribute vec3 dir; attribute float side; attribute float along; attribute vec3 data; varying float vS,vA,vT,vL; void main(){ if(data.x<.004){ gl_Position=vec4(2.,2.,2.,1.); return; } vec4 mv=modelViewMatrix*vec4(position,1.); vec3 d=mat3(modelViewMatrix)*dir; vec2 n=normalize(vec2(-d.y,d.x)+1e-6); mv.xy+=n*side*(.022+data.x*.10); vS=side; vA=data.x; vT=along; vL=data.y; gl_Position=projectionMatrix*mv; }`,
      fragmentShader: `uniform float time,show,flow; varying float vS,vA,vT,vL; void main(){ float r=1.-vS*vS; float front=flow*2.4-vL-vT; if(front<0.) discard; float head=exp(-front*7.); float p=pow(fract(vT*1.5-time*1.6+vA*7.),10.); vec3 c=mix(vec3(.55,.018,.008),vec3(1.,.20,.05),clamp(vA*1.25+head+p*.7,0.,1.)); gl_FragColor=vec4(c,min(1.,(.34+.9*vA)*(.35+.65*r)*show+head*r*show*.8));
        #include <colorspace_fragment>
      }` }));
    this.lines.frustumCulled = false; this.lines.renderOrder = 20; this.group.add(this.lines);
    this.veil = new THREE.Mesh(new THREE.PlaneGeometry(90, 60), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { k: { value: 0 } }, vertexShader: 'varying float h; void main(){ vec4 w=modelMatrix*vec4(position,1.); h=w.y; gl_Position=projectionMatrix*viewMatrix*w; }', fragmentShader: 'varying float h; uniform float k; void main(){ gl_FragColor=vec4(.002,.018,.015,k*smoothstep(-.2,5.,h)); }' })); this.veil.position.set(0, 12, -1.7); this.veil.renderOrder = 18; this.group.add(this.veil);
    const bead = new THREE.SphereGeometry(1, 14, 10), mat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthTest: false, toneMapped: false }); this.beadMat = mat;
    this.beads = new THREE.InstancedMesh(bead, mat, INPUTS + HIDDEN + LANES); this.beads.frustumCulled = false; this.beads.renderOrder = 21; this.beads.setColorAt(0, new THREE.Color()); this.group.add(this.beads);
  }

  // Take the actual numbers of the last prediction.
  read(brain, focus) {
    const { X, H, P } = brain.last, w = brain.w, { W1, W2 } = Brain.at, d = this.data.array, per = this.per;
    const top = focus; // lane whose computation is drawn
    const raw = this.edges.map(([k, a, b]) => k === 0 ? w[W1 + b * INPUTS + a] * X[top * INPUTS + a] * w[W2 + b] : w[W2 + a] * H[b * HIDDEN + a]);
    const m0 = max(...raw.filter((_, i) => this.edges[i][0] === 0).map(abs)) || 1, m1 = max(...raw.filter((_, i) => this.edges[i][0] === 1).map(abs)) || 1;
    raw.forEach((v, e) => { const k = this.edges[e][0]; let s = abs(v) / (k ? m1 : m0); s = k ? 0.05 + 0.6 * s * (0.35 + 0.65 * P[this.edges[e][2]] / P[top]) : (s < 0.09 ? 0 : s * 0.7); for (let i = 0; i < per; i++) { const o = (e * per + i) * 3; d[o] = s; d[o + 1] = k; } });
    this.data.needsUpdate = true;
    const M = new THREE.Matrix4(), C = new THREE.Color(); let n = 0;
    const put = (p, r, heat) => { M.makeScale(r, r, r); M.setPosition(p); this.beads.setMatrixAt(n, M); C.setRGB(0.42 + 0.58 * heat, 0.012 + 0.2 * heat * heat, 0.006 + 0.045 * heat * heat); this.beads.setColorAt(n, C); n++; };
    this.inP.forEach((p, i) => put(p, 0.07 + 0.07 * min(1, abs(X[top * INPUTS + i])), min(1, abs(X[top * INPUTS + i]) * 0.8)));
    this.hidP.forEach((p, j) => put(p, 0.1 + 0.1 * abs(H[top * HIDDEN + j]), abs(H[top * HIDDEN + j])));
    this.outP.forEach((p, l) => put(p, 0.16 + 0.42 * sqrt(P[l]), 0.25 + 0.75 * P[l]));
    this.beads.instanceMatrix.needsUpdate = true; this.beads.instanceColor.needsUpdate = true;
  }
}
