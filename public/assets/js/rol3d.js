// 3D «De Roti Rol» — процедурный роти-рол на чугунной таве (three.js r170, без моделей и файлов-текстур), 7 частей:
// 01 Papieren wikkel (кусок цилиндра крафта, заворачивается шейдером uWrap) · 02 Roti (PlaneGeometry 2.4×2.4 с плотной сеткой: вершинный шейдер сворачивает лист
// в спираль uRoll; подпалины тавы проявляются uSpots по canvas-карте) · 03 Aardappel (InstancedMesh RoundedBox в карри) · 04 Kousenband (InstancedMesh Capsule) ·
// 05 Kip kerrie (InstancedMesh Icosahedron + шум, глянец clearcoat) · 06 Ei (Lathe-белок + желток) · 07 Madame Jeanette (Lathe с лопастями + шум, глянец).
// Поза — чистая функция прогресса pose(p): тава греется → роти падает и крутится, подпалины (счётчик) → начинки падают по одной с bounce → роти сворачивается →
// бумага → разлёт 7 частей по оси рола с выносками → тур «PART 0X/07» → сборка → рол уезжает по рельсам «Waka!». ?p=0.5 — стоп-кадр, ?nofx=1, ?debug.
// mode:'idle' (страница /roti-rol/) — полуразобранный рол вращается, drag, hover-пружина, setFill(hex). Mobile — меньше инстансов/сегментов, без postFX, DPR ≤ 1.5.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const ss = x => { x = clamp(x); return x * x * (3 - 2 * x); };
const seg = (p, a, b) => clamp((p - a) / (b - a));
const lerp = (a, b, t) => a + (b - a) * t;
const bounce = t => { t = clamp(t); if (t < .6) return (t / .6) ** 2; const u = (t - .6) / .4; return 1 - Math.abs(Math.sin(u * Math.PI * 1.5)) * (1 - u) * .18; };
function canvasTex(w, h, fn, srgb = true) { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }
function rng(seed) { let s = seed; return () => (s = (s * 16807) % 2147483647) / 2147483647; }
const C = { ketjap: 0x24140C, kurkuma: 0xD99A1E, roti: 0xF6ECD8, pandan: 0x2E6B35, mj: 0xE8442A, spek: 0x8A4B22, grind: 0x3F3B37 };
export const PH = { HEAT: [0, .06], DROP: [.05, .16], FILL: [.16, .34], ROLL: [.35, .46], WRAP: [.45, .52], EXP: [.53, .6], TOUR: [.6, .84], ASM: [.84, .9], FIN: [.9, .99] };
const R = 1.2, R0 = .3, TH = .05;           // радиус роти, радиус рола, «толщина» витка
const EXX = [-3.1, -2.05, -1.0, 0, 1.0, 2.05, 3.1];   // разлёт по оси рола (x)
const EXY = [.25, 0, .5, .75, .5, .25, .7];
const RANK = [0, 6, 1, 5, 2, 4, 3];

function rotiTex(mob) { return canvasTex(mob ? 512 : 1024, mob ? 512 : 1024, (x, w, h) => {
  const r = rng(5); const g = x.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2); g.addColorStop(0, '#f2dfae'); g.addColorStop(.8, '#ebcf92'); g.addColorStop(.98, '#d9ad62'); g.addColorStop(1, '#c99a50'); x.fillStyle = g; x.fillRect(0, 0, w, h);
  for (let k = 0; k < 3000; k++) { x.fillStyle = `rgba(${r() < .5 ? '255,248,225' : '180,130,60'},${(r() * .08).toFixed(3)})`; x.beginPath(); x.arc(r() * w, r() * h, r() * 3 + .5, 0, 6.3); x.fill(); }
}); }
function spotTex(mob) { return canvasTex(mob ? 256 : 512, mob ? 256 : 512, (x, w, h) => {   // карта подпалин: значение = порог появления
  x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); const r = rng(9);
  for (let k = 0; k < 46; k++) { const v = Math.floor(k / 46 * 230), px = w * (.12 + r() * .76), py = h * (.12 + r() * .76), rr = w * (.015 + r() * .035);
    if (Math.hypot(px - w / 2, py - h / 2) > w * .46) continue;
    const g = x.createRadialGradient(px, py, 0, px, py, rr); g.addColorStop(0, `rgb(${v},${v},${v})`); g.addColorStop(.6, `rgb(${v},${v},${v})`); g.addColorStop(1, '#fff'); x.fillStyle = g;
    x.beginPath(); x.ellipse(px, py, rr * (1 + r() * .6), rr, r() * 3, 0, 6.3); x.fill(); }
}, false); }
function kraftTex(mob) { return canvasTex(mob ? 512 : 1024, mob ? 256 : 512, (x, w, h) => {
  x.fillStyle = '#b98b55'; x.fillRect(0, 0, w, h); const r = rng(11);
  for (let k = 0; k < 2400; k++) { x.strokeStyle = `rgba(${r() < .5 ? '90,55,25' : '235,205,160'},${(.05 + r() * .08).toFixed(3)})`; x.lineWidth = .6 + r(); const px = r() * w, py = r() * h, L = 8 + r() * 26, a = (r() - .5) * .4; x.beginPath(); x.moveTo(px, py); x.lineTo(px + Math.cos(a) * L, py + Math.sin(a) * L); x.stroke(); }
  x.save(); x.translate(w * .5, h * .55); x.fillStyle = 'rgba(36,20,12,.82)'; x.textAlign = 'center'; x.font = `400 ${h * .2}px "Gasoek One", Impact, sans-serif`; x.fillText('WAKA', 0, 0);
  x.fillStyle = 'rgba(36,20,12,.7)'; for (let i = 0; i < 2; i++) x.fillRect(-w * .16, h * (.06 + i * .05), w * .32, h * .012);
  for (let i = 0; i < 11; i++) x.fillRect(-w * .16 + i * w * .032, h * .05, w * .008, h * .07); x.restore();
}); }
function woodTex(mob) { return canvasTex(mob ? 512 : 1024, mob ? 512 : 1024, (x, w, h) => {
  x.fillStyle = '#7a4a26'; x.fillRect(0, 0, w, h); const r = rng(3);
  for (let i = 0; i < 260; i++) { const y = r() * h; x.strokeStyle = `rgba(${r() < .5 ? '40,20,8' : '200,140,80'},${(.06 + r() * .12).toFixed(3)})`; x.lineWidth = 1 + r() * 3; x.beginPath(); x.moveTo(0, y); for (let k = 0; k <= 10; k++) x.lineTo(k / 10 * w, y + Math.sin(k + i) * 6 * r()); x.stroke(); }
  for (let k = 0; k < 5; k++) { x.fillStyle = 'rgba(30,14,6,.35)'; x.fillRect(0, k * h / 5, w, 2); }
}); }
function creamTex(mob) { const t = canvasTex(mob ? 512 : 1024, mob ? 256 : 512, (x, w, h) => {   // стойка: кремовый композит (Roti) с тонкой окантовкой Pandan у края
  x.fillStyle = '#efe2c6'; x.fillRect(0, 0, w, h); const r = rng(13);
  for (let k = 0; k < 900; k++) { x.fillStyle = `rgba(${r() < .5 ? '255,255,255' : '160,120,70'},${(r() * .08).toFixed(3)})`; x.beginPath(); x.arc(r() * w, r() * h, r() * 2.5 + .5, 0, 6.3); x.fill(); }
  x.fillStyle = '#2E6B35'; x.fillRect(0, h * .9, w, h * .03); x.fillStyle = '#D99A1E'; x.fillRect(0, h * .935, w, h * .015);
}); return t; }
function tileTex(mob) { return canvasTex(mob ? 512 : 1024, mob ? 512 : 1024, (x, w, h) => {
  const n = 8, s = w / n; const r = rng(17);
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const l = 150 + r() * 30; x.fillStyle = `rgb(${l + 60 | 0},${l | 0},${30 + r() * 20 | 0})`; x.fillRect(i * s, j * s, s, s);
    const g = x.createLinearGradient(i * s, j * s, i * s + s, j * s + s); g.addColorStop(0, 'rgba(255,255,255,.25)'); g.addColorStop(.5, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(i * s, j * s, s, s); }
  x.fillStyle = 'rgba(60,40,20,.8)'; for (let i = 0; i <= n; i++) { x.fillRect(i * s - 2, 0, 4, h); x.fillRect(0, i * s - 2, w, 4); }
}); }

function noisify(g, amt, seed) { const pos = g.attributes.position, r = rng(seed); const off = [r() * 10, r() * 10, r() * 10];
  for (let i = 0; i < pos.count; i++) { const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i), n = Math.sin(x * 9 + off[0]) * Math.sin(y * 11 + off[1]) * Math.sin(z * 8 + off[2]); const k = 1 + n * amt; pos.setXYZ(i, x * k, y * k, z * k); }
  g.computeVertexNormals(); return g; }

const M_LIP = [];
function buildRol(mob) {
  const root = new THREE.Group(), frame = new THREE.Group(), slide = new THREE.Group(), parts = [];
  frame.rotation.x = -Math.PI / 2; root.add(frame); frame.add(slide);     // локально: лист в XY, нормаль +Z (=мир Y); ось рола = X
  const Q = mob ? .55 : 1, sg = n => Math.max(6, Math.round(n * Q));
  const mk = (name, anchor) => { const g = new THREE.Group(); g.name = name; g.userData.anchor = new THREE.Vector3(...anchor); g.userData.mats = []; slide.add(g); parts.push(g); return g; };
  const reg = (g, m) => { g.userData.mats.push({ m, c: m.color ? m.color.clone() : null }); return m; };
  // 01 бумага
  const W1 = mk('wrap', [-.55, R, R0 + .38]);
  const km = reg(W1, new THREE.MeshStandardMaterial({ map: kraftTex(mob), roughness: .85, side: THREE.DoubleSide }));
  km.onBeforeCompile = sh => { sh.uniforms.uWrap = W1.userData.uWrap = { value: 0 };
    sh.vertexShader = 'varying vec2 vWU;\n' + sh.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\nvWU=uv;');
    sh.fragmentShader = 'uniform float uWrap;varying vec2 vWU;\n' + sh.fragmentShader.replace('void main() {', 'void main() {\nif(vWU.x>uWrap)discard;'); };
  const wg = new THREE.CylinderGeometry(R0 + .045, R0 + .085, 1.25, sg(64), sg(16), true, 0, Math.PI * 1.8);
  { const pos = wg.attributes.position, rr = rng(31); for (let i = 0; i < pos.count; i++) { const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i), a = Math.atan2(x, z), u = (y + .625) / 1.25, k = 1 + .045 * Math.sin(a * 16 + y * 9) * (.4 + u) + .02 * Math.sin(a * 37 + y * 23) + (u > .92 ? (u - .92) * 1.6 : 0); pos.setX(i, x * k); pos.setZ(i, z * k); } wg.computeVertexNormals(); }
  wg.rotateZ(Math.PI / 2);
  const wrap = new THREE.Mesh(wg, km); wrap.position.set(-.55, R, R0 + .035); W1.add(wrap);
  const lip = new THREE.Mesh(new THREE.TorusGeometry(R0 + .09, .012, 6, sg(48), Math.PI * 1.8), km); lip.rotation.y = Math.PI / 2; lip.position.set(.07, R, R0 + .035); W1.add(lip); M_LIP.push(lip);
  // 02 роти
  const P2 = mk('roti', [0, R, R0 * 2 + .05]);
  const rm = reg(P2, new THREE.MeshStandardMaterial({ map: rotiTex(mob), color: 0xcfae78, roughness: .8, envMapIntensity: .6, side: THREE.DoubleSide }));
  const spT = spotTex(mob);
  rm.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, { uRoll: P2.userData.uRoll = { value: 0 }, uSpots: P2.userData.uSpots = { value: 0 }, uSpotT: { value: spT }, uR: { value: R }, uR0: { value: R0 }, uTh: { value: TH } });
    sh.vertexShader = 'uniform float uRoll,uR,uR0,uTh;varying vec2 vRUv;\n' + sh.vertexShader
      .replace('#include <beginnormal_vertex>', `vec3 objectNormal=vec3(0.,0.,1.);vec3 rp=position;{float s=position.y+uR;float L=uRoll*2.*uR;
        if(s<L){float d=L-s;float th=d/uR0;float r=max(.04,uR0-uTh*th/6.2831);float yc=L-uR;rp.y=yc-r*sin(th);rp.z=uR0-r*cos(th);objectNormal=vec3(0.,sin(th),cos(th));}
        float rr=length(position.xy);rp.z+=(1.-step(L,s))*0.+ (s>=L? .012*sin(rr*7.)*(1.-uRoll):0.);}`)
      .replace('#include <begin_vertex>', 'vec3 transformed=rp;vRUv=uv;');
    sh.fragmentShader = 'uniform float uSpots;uniform sampler2D uSpotT;varying vec2 vRUv;\n' + sh.fragmentShader
      .replace('void main() {', 'void main() {\nif(length(vRUv-.5)>.5)discard;')
      .replace('#include <map_fragment>', '#include <map_fragment>\nfloat sv=texture2D(uSpotT,vRUv).r;float sh2=1.-smoothstep(uSpots*.92-.05,uSpots*.92+.03,sv);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.2,.085,.025),sh2*.85);');
  };
  const rg = new THREE.PlaneGeometry(2 * R, 2 * R, sg(110), sg(110));
  const roti = new THREE.Mesh(rg, rm); roti.frustumCulled = false; P2.add(roti);
  // 03 картофель
  const A3 = mk('aardappel', [-.35, 0, .12]);
  const am = reg(A3, new THREE.MeshPhysicalMaterial({ color: 0xE7B54A, roughness: .5, clearcoat: .4, clearcoatRoughness: .4 }));
  const NA = mob ? 8 : 14, aIM = new THREE.InstancedMesh(new RoundedBoxGeometry(.13, .12, .11, 2, .03), am, NA); A3.add(aIM);
  // 04 kousenband
  const K4 = mk('kousenband', [.1, 0, .1]);
  const kbm = reg(K4, new THREE.MeshStandardMaterial({ color: 0x3f6b2a, roughness: .45 }));
  const NK = mob ? 6 : 10, kIM = new THREE.InstancedMesh(new THREE.CapsuleGeometry(.018, .55, 4, sg(8)), kbm, NK); K4.add(kIM);
  // 05 kip kerrie
  const K5 = mk('kip', [.45, 0, .13]);
  const kim = reg(K5, new THREE.MeshPhysicalMaterial({ color: 0xB86A22, roughness: .38, clearcoat: .8, clearcoatRoughness: .25 }));
  const NC = mob ? 7 : 12, cIM = new THREE.InstancedMesh(noisify(new THREE.IcosahedronGeometry(.085, mob ? 1 : 2), .22, 4), kim, NC); K5.add(cIM);
  // 06 ei
  const E6 = mk('ei', [.25, 0, .14]);
  const em = reg(E6, new THREE.MeshPhysicalMaterial({ color: 0xFAF6EC, roughness: .35, clearcoat: .5 })), ym = reg(E6, new THREE.MeshStandardMaterial({ color: 0xF2A61C, roughness: .55 }));
  const ePts = []; for (let i = 0; i <= 12; i++) { const a = i / 12 * Math.PI / 2; ePts.push(new THREE.Vector2(Math.sin(a) * .1, -Math.cos(a) * .14 + .14)); }
  const eggG = new THREE.LatheGeometry(ePts, sg(24)); eggG.rotateX(Math.PI); eggG.translate(0, .14, 0);
  const capG = new THREE.CircleGeometry(.1, sg(24)); capG.rotateX(-Math.PI / 2); capG.translate(0, .14, 0);
  const yolkG = new THREE.SphereGeometry(.06, sg(16), sg(10)); yolkG.scale(1, .45, 1); yolkG.translate(0, .145, 0);
  const halves = [];
  for (let k = 0; k < 2; k++) { const h = new THREE.Group(); h.add(new THREE.Mesh(eggG, em), new THREE.Mesh(capG, em), new THREE.Mesh(yolkG, ym)); h.rotation.x = Math.PI / 2; h.rotation.y = 0; h.position.set(k * .24 - .12, 0, 0); E6.add(h); halves.push(h); }
  // 07 madame jeanette
  const M7 = mk('peper', [.7, 0, .15]);
  const pm = reg(M7, new THREE.MeshPhysicalMaterial({ color: 0xE8442A, roughness: .25, clearcoat: 1, clearcoatRoughness: .12 }));
  const pPts = [[0, 0], [.05, .01], [.085, .04], [.095, .08], [.085, .12], [.06, .15], [.03, .165], [0, .17]].map(([a, b]) => new THREE.Vector2(a, b));
  const pg = new THREE.LatheGeometry(pPts, sg(32)); { const pos = pg.attributes.position; for (let i = 0; i < pos.count; i++) { const x = pos.getX(i), z = pos.getZ(i), y = pos.getY(i), a = Math.atan2(x, z), k = 1 + .12 * Math.cos(a * 4) * Math.sin(y / .17 * Math.PI) + .03 * Math.sin(a * 11 + y * 40); pos.setX(i, x * k); pos.setZ(i, z * k); pos.setY(i, y * (1 + .06 * Math.cos(a * 4))); } pg.computeVertexNormals(); }
  const pep = new THREE.Mesh(pg, pm); pep.rotation.x = Math.PI / 2; M7.add(pep);
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(.008, .014, .07, 6).translate(0, .2, 0), reg(M7, new THREE.MeshStandardMaterial({ color: 0x2E6B35, roughness: .6 }))); stem.rotation.x = Math.PI / 2; M7.add(stem);
  // базовые раскладки начинок на листе (локально, z — над листом)
  const r = rng(21), lay = (n, xs, ys, z) => Array.from({ length: n }, () => ({ x: xs[0] + r() * (xs[1] - xs[0]), y: ys[0] + r() * (ys[1] - ys[0]), z, rx: r() * 6, ry: r() * 6, rz: r() * 6, s: .85 + r() * .3 }));
  const L3 = lay(NA, [-.75, .75], [-.2, .05], .07), L5 = lay(NC, [-.75, .75], [-.05, .22], .1);
  const L4 = Array.from({ length: NK }, (_, i) => ({ x: (r() - .5) * .3, y: -.22 + i / NK * .44, z: .05, rz: Math.PI / 2 + (r() - .5) * .25, s: 1 }));
  return { root, frame, slide, parts, wrap, W1, P2, aIM, kIM, cIM, halves, pep, L3, L4, L5, NA, NK, NC, kim };
}

export async function initRol(opts) {
  const { canvas, section, labels = [], onProgress = () => {}, mode = 'scroll' } = opts;
  const IDLE = mode === 'idle';
  const mob = matchMedia('(max-width: 760px)').matches || (matchMedia('(pointer: coarse)').matches && innerWidth < 1024), RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const QP = new URLSearchParams(location.search), PFIX = IDLE ? null : QP.get('p');
  onProgress(.15);
  if (!document.createElement('canvas').getContext('webgl2')) throw new Error('no webgl2');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !mob, powerPreference: 'high-performance', alpha: IDLE });
  let dprMax = Math.min(devicePixelRatio || 1, mob ? 2 : 1.6), dprScale = 1; const dprMin = mob ? .8 : .6;
  renderer.setPixelRatio(dprMax); renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = .88; renderer.outputColorSpace = THREE.SRGBColorSpace;
  const scene = new THREE.Scene(); if (!IDLE) { scene.background = new THREE.Color(0x2a1d12); scene.fog = new THREE.FogExp2(0x2a1d12, .045); }
  const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), .04).texture; pm.dispose(); scene.environmentIntensity = .75;
  const camera = new THREE.PerspectiveCamera(mob ? 44 : 32, 1, .05, 80);
  scene.add(new THREE.HemisphereLight(0xfff3dc, 0x24140c, .55));
  const key = new THREE.DirectionalLight(0xffe9c4, 1.7); key.position.set(1.5, 6, 3); scene.add(key);
  const lampA = new THREE.PointLight(0xffc070, 3, 9, 1.6); lampA.position.set(-1.6, 3.2, .4); scene.add(lampA);
  const rim = new THREE.DirectionalLight(0xffd59a, 1.6); rim.position.set(-3, 2.5, -4); scene.add(rim);
  const rimP = new THREE.DirectionalLight(0xbfe8a8, 1.4); rimP.position.set(3, 1.6, -3.5); scene.add(rimP);   // контровой Pandanlicht — отделяет части от фона
  onProgress(.3);
  const OD = new THREE.Object3D(), M = buildRol(mob);
  const ROOT = new THREE.Group(); ROOT.add(M.root); scene.add(ROOT);
  // тава + стойка + теак + плитка
  const tawa = new THREE.Group(); scene.add(tawa);
  const iron = new THREE.MeshStandardMaterial({ color: 0x1b1816, metalness: .7, roughness: .42 });
  const tProf = [[0, .0], [1.38, .0], [1.48, .03], [1.5, .07], [1.44, .075], [1.3, .05], [0, .045]].map(([a, b]) => new THREE.Vector2(a, b));
  const tw = new THREE.Mesh(new THREE.LatheGeometry(tProf, mob ? 48 : 96), iron); tawa.add(tw);
  const rimT = new THREE.Mesh(new THREE.TorusGeometry(1.5, .012, 6, mob ? 48 : 96), new THREE.MeshStandardMaterial({ color: 0xD99A1E, metalness: .6, roughness: .3, emissive: 0x3a2400 })); rimT.rotation.x = Math.PI / 2; rimT.position.y = .072; tawa.add(rimT);
  const heatM = new THREE.MeshBasicMaterial({ color: 0xff7a2a, transparent: true, opacity: 0, toneMapped: false });
  const heat = new THREE.Mesh(new THREE.TorusGeometry(1.2, .03, 8, mob ? 48 : 96), heatM); heat.rotation.x = Math.PI / 2; heat.position.y = -.02; tawa.add(heat);
  const heatGlow = new THREE.PointLight(0xff6a20, 0, 4, 2); heatGlow.position.set(0, -.2, 0); tawa.add(heatGlow);
  let counter = null, wall = null;
  if (!IDLE) {
        counter = new THREE.Mesh(new THREE.PlaneGeometry(14, 14), new THREE.MeshStandardMaterial({ map: creamTex(mob), color: 0xa89474, roughness: .7, metalness: .0, envMapIntensity: .4 })); counter.rotation.x = -Math.PI / 2; counter.position.y = -.08; scene.add(counter);
    const tt = tileTex(mob); tt.wrapS = tt.wrapT = THREE.RepeatWrapping; tt.repeat.set(11, 4.6);
    wall = new THREE.Mesh(new THREE.PlaneGeometry(16, 7), new THREE.MeshStandardMaterial({ map: tt, color: 0xc89a58, roughness: .3, metalness: .1, envMapIntensity: .8 })); wall.position.set(0, 3.2, -3.6); scene.add(wall);
  }
  const csT = canvasTex(256, 256, (x, w, h) => { const gr = x.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2); gr.addColorStop(0, 'rgba(0,0,0,.65)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = gr; x.fillRect(0, 0, w, h); });
  const cshadow = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1), new THREE.MeshBasicMaterial({ map: csT, transparent: true, depthWrite: false })); cshadow.rotation.x = -Math.PI / 2; cshadow.position.y = .05; ROOT.add(cshadow);
  // рельсы для финала
  const rails = new THREE.Group(); rails.visible = false; scene.add(rails);
  const steel = new THREE.MeshStandardMaterial({ color: 0xc9c3b8, metalness: 1, roughness: .3 });
  [-.32, .32].forEach(z => { const b = new THREE.Mesh(new THREE.BoxGeometry(16, .05, .05), steel); b.position.set(4, -.03, z); rails.add(b); });
  const NSL = 34, sleepers = new THREE.InstancedMesh(new THREE.BoxGeometry(.12, .04, .9), new THREE.MeshStandardMaterial({ color: 0x5a3a20, roughness: .8 }), NSL); rails.add(sleepers);
  onProgress(.5);
  let composer = null, grade = null;
  if (!mob && !QP.has('nofx') && !IDLE) {
    const [{ EffectComposer }, { RenderPass }, { UnrealBloomPass }, { ShaderPass }, { OutputPass }] = await Promise.all([
      import('three/addons/postprocessing/EffectComposer.js'), import('three/addons/postprocessing/RenderPass.js'), import('three/addons/postprocessing/UnrealBloomPass.js'),
      import('three/addons/postprocessing/ShaderPass.js'), import('three/addons/postprocessing/OutputPass.js')]);
    composer = new EffectComposer(renderer); composer.addPass(new RenderPass(scene, camera));
    composer.addPass(new UnrealBloomPass(new THREE.Vector2(512, 512), .22, .3, 1.25));
    grade = new ShaderPass({ uniforms: { tDiffuse: { value: null }, uT: { value: 0 }, uWarm: { value: 0 } },
      vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: 'uniform sampler2D tDiffuse;uniform float uT,uWarm;varying vec2 vUv;float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}void main(){vec2 d=vUv-.5;vec4 c=texture2D(tDiffuse,vUv);c.r=texture2D(tDiffuse,vUv+d*.002).r;c.rgb*=mix(vec3(1.),vec3(1.08,1.,.9),uWarm);float v=1.-dot(d,d)*1.2;c.rgb*=mix(.62,1.,v);c.rgb+=(h(vUv*vec2(1280.,720.)+uT)-.5)*.04;gl_FragColor=c;}' });
    composer.addPass(grade); composer.addPass(new OutputPass());
  }
  onProgress(.65);
  function resize() {
    const w = canvas.clientWidth || innerWidth, h = canvas.clientHeight || innerHeight;
    renderer.setPixelRatio(dprMax * dprScale); renderer.setSize(w, h, false); camera.aspect = w / h;
    if (IDLE) camera.setViewOffset(w, h, mob ? 0 : -w * .24, mob ? h * .2 : 0, w, h);
    else if (mob) camera.setViewOffset(w, h, 0, h * .14, w, h); else camera.setViewOffset(w, h, -w * .15, 0, w, h);
    camera.updateProjectionMatrix();
    if (composer) { composer.setPixelRatio(dprMax * dprScale); composer.setSize(w, h); }
  }
  addEventListener('resize', resize); resize();

  const hovP = new Array(7).fill(0), hv = new Array(7).fill(0);
  let spots = 0;
  function partE(i, p) { if (IDLE) return IDLE_E; const at = RANK[i] * .004, bt = (6 - RANK[i]) * .005; return ss(seg(p, PH.EXP[0] + at, PH.EXP[1] + at - .024)) * (1 - ss(seg(p, PH.ASM[0] + bt, PH.ASM[1] + bt - .025))); }
  let IDLE_E = .42;
  const dropT = [[.16, .21], [.2, .25], [.24, .29], [.28, .32], [.31, .34]];   // aardappel, kousenband, kip, ei, peper
  function fillPose(L, im, n, p, win, yc, rollE, kind) {
    const e = IDLE ? 1 : bounce(seg(p, win[0], win[1]));
    for (let i = 0; i < n; i++) {
      const b = L[i], dly = i / n * .25, ee = IDLE ? 1 : bounce(seg(p, win[0] + dly * (win[1] - win[0]), win[1] + dly * (win[1] - win[0]) * .5));
      let x = b.x, y = b.y, z = b.z + (1 - ee) * 2.2;
      const inR = IDLE ? 1 : ss((yc - b.y + .1) / .25);           // фронт рола прошёл — начинка уходит внутрь, к оси
      if (inR > 0) { const ax = yc, az = R0; const a = i * 2.4; y = lerp(y, ax + Math.cos(a) * .12 * (kind === 4 ? .3 : 1), inR); z = lerp(z, az + Math.sin(a) * .12 * (kind === 4 ? .3 : 1), inR); x = x * lerp(1, .82, inR); }
      OD.position.set(x, y, z);
      if (kind === 4) OD.rotation.set(0, 0, b.rz); else OD.rotation.set(b.rx + (1 - ee) * 3, b.ry, b.rz);
      OD.scale.setScalar(Math.max(1e-4, (ee > 0 ? 1 : 0) * b.s)); OD.updateMatrix(); im.setMatrixAt(i, OD.matrix);
    }
    im.instanceMatrix.needsUpdate = true; return e;
  }
  function pose(p, ts) {
    const fl = PFIX != null || RM ? 0 : Math.sin(ts * 1.2) * .015;
    const heatE = IDLE ? 0 : ss(seg(p, ...PH.HEAT)) * (1 - ss(seg(p, PH.ROLL[0], PH.WRAP[0])));
    heatM.opacity = heatE * .9; heatGlow.intensity = heatE * 6; iron.emissive.setRGB(.13 * heatE, .03 * heatE, .005 * heatE);
    const dropE = IDLE ? 1 : ss(seg(p, ...PH.DROP));
    spots = IDLE ? 1 : ss(seg(p, PH.DROP[0] + .03, PH.DROP[1] + .02));
    const rollE = IDLE ? 1 : ss(seg(p, ...PH.ROLL));
    const yc = rollE * 2 * R - R;
    M.P2.userData.uRoll && (M.P2.userData.uRoll.value = rollE);
    M.P2.userData.uSpots && (M.P2.userData.uSpots.value = spots);
    M.slide.position.set(0, -R * rollE, 0);   // ось рола уезжает в центр кадра
    // роти падает и крутится
    const P2 = M.P2; P2.position.set(0, 0, IDLE ? 0 : (1 - dropE) * 2.6); P2.rotation.set(0, 0, IDLE ? 0 : (1 - dropE) * 4.2);
    // начинки
    fillPose(M.L3, M.aIM, M.NA, p, dropT[0], yc, rollE, 3);
    fillPose(M.L4, M.kIM, M.NK, p, dropT[1], yc, rollE, 4);
    fillPose(M.L5, M.cIM, M.NC, p, dropT[2], yc, rollE, 5);
    const eggE = IDLE ? 1 : bounce(seg(p, ...dropT[3])), eggIn = IDLE ? 1 : ss((yc + .1) / .25);
    M.halves.forEach((h, k) => { h.position.set(k * .24 - .12 + .25, lerp(0, yc, eggIn), lerp(.02 + (1 - eggE) * 2.4, R0 - .1, eggIn)); h.visible = eggE > .001; });
    const pepE = IDLE ? 1 : bounce(seg(p, ...dropT[4])), pepIn = IDLE ? 1 : ss((yc - .15 + .1) / .25);
    M.pep.position.set(.7 * lerp(1, .9, pepIn), lerp(.15, yc + .08, pepIn), lerp(.09 + (1 - pepE) * 2.4, R0, pepIn)); M.pep.visible = pepE > .001;
    M.parts[6].children[1].position.copy(M.pep.position); M.parts[6].children[1].visible = M.pep.visible;
    // бумага
    const wE = IDLE ? 1 : ss(seg(p, ...PH.WRAP)); M.W1.userData.uWrap && (M.W1.userData.uWrap.value = wE); M.wrap.visible = wE > .002; M_LIP.forEach(l => { l.visible = wE > .98; });
    // разлёт по оси рола
    M.parts.forEach((g, i) => { const e = partE(i, p); g.position.x = EXX[i] * e * (mob ? .62 : 1); g.position.z = (i === 1 ? P2.position.z : EXY[i] * e) + hovP[i]; g.position.y = 0; });
    M.parts[0].rotation.x = partE(0, p) * -.6;
    // тава уходит после сворачивания
    const tawaOut = IDLE ? 1 : ss(seg(p, PH.ROLL[1] - .02, PH.WRAP[1]));
    tawa.position.y = -tawaOut * .6; tawa.visible = tawaOut < .99 && !IDLE;
    ROOT.position.y = (IDLE ? 0 : .085) + fl;
    // финал: рол уезжает по рельсам
    const fin = IDLE ? 0 : ss(seg(p, ...PH.FIN));
    rails.visible = fin > 0;
    if (fin > 0) { rails.scale.set(1, ss(fin * 4), 1);
      for (let i = 0; i < NSL; i++) { OD.position.set(-6 + i * .5 - (fin * 6) % .5, -.06, 0); OD.rotation.set(0, 0, 0); OD.scale.setScalar(1); OD.updateMatrix(); sleepers.setMatrixAt(i, OD.matrix); } sleepers.instanceMatrix.needsUpdate = true; }
    ROOT.position.x = Math.pow(fin, 1.7) * 9;   // рол уезжает вдоль своей оси, как вагон
    cshadow.scale.set(1.1 * (1 + partE(3, p) * 2.2), 1, 1); cshadow.material.opacity = IDLE ? 0 : ss((rollE - .7) / .3); cshadow.visible = cshadow.material.opacity > .01; cshadow.position.y = .0;
    if (grade) grade.uniforms.uWarm.value = heatE * .6 + fin * .5;
    return { fin, spots: Math.round(spots * 40) };
  }
  const DIM = new THREE.Color(0x3a2a1e);
  function setFocus(idx, amt) { M.parts.forEach((g, i) => { const d = idx < 0 || i === idx ? 0 : amt * .7; g.userData.mats.forEach(o => { if (o.c && o.m.color) o.m.color.copy(o.c).lerp(DIM, d); }); }); }
  const tourIdx = p => { if (IDLE || p < PH.TOUR[0] || p >= PH.TOUR[1]) return -1; return Math.min(6, Math.floor((p - PH.TOUR[0]) / ((PH.TOUR[1] - PH.TOUR[0]) / 7))); };
  const camP = new THREE.Vector3(), tgt = new THREE.Vector3(), A1 = new THREE.Vector3(), A2 = new THREE.Vector3(), B1 = new THREE.Vector3(), B2 = new THREE.Vector3(), W = new THREE.Vector3(), V = new THREE.Vector3();
  const SA = new THREE.Spherical(), SB = new THREE.Spherical(), SC = new THREE.Spherical();
  function anchorWorld(i, out) { const g = M.parts[i]; return out.copy(g.userData.anchor).applyMatrix4(g.matrixWorld); }
  function shot(name, outP, outT) {
    if (name === 'hero') { outP.set(.4, 3.9, 3.9); outT.set(0, 0, .1); }
    else if (name === 'fill') { outP.set(.2, 3.0, 2.9); outT.set(0, .05, 0); }
    else if (name === 'roll') { outP.set(1.3, 1.5, 3.4); outT.set(0, .3, 0); }
    else if (name === 'wrap') { outP.set(-1.6, 1.2, 3.1); outT.set(-.2, .35, 0); }
    else if (name === 'wide') { outP.set(0, 2.1, 8.4); outT.set(0, .55, 0); }
    else if (name === 'fin') { outP.set(-.6, 1.4, 5.2); outT.set(1.2, .35, 0); }
    else { anchorWorld(name, outT); outP.copy(outT).add(V.set(.35, .75, 2.1)); }
  }
  function cam(p) {
    if (IDLE) { tgt.set(0, .3, 0); camP.set(0, 1.5, mob ? 7.4 : 6.4); return; }
    if (mob) {
      const e = ss(seg(p, PH.EXP[0] - .03, PH.EXP[1])) * (1 - ss(seg(p, ...PH.ASM))), r = ss(seg(p, PH.ROLL[0], PH.WRAP[1]));
      A2.set(-.25 * r, lerp(0, .35, r), 0); A1.set(lerp(.3, 1.2, r), lerp(5.4, 2.6, r), lerp(4.8, 7.6, r)); B2.set(0, .5, 0); B1.set(0, 2.2, 8.2);
      tgt.lerpVectors(A2, B2, e); camP.lerpVectors(A1, B1, e); return;
    }
    let a, b, t;
    if (p < PH.DROP[1]) { a = b = 'hero'; t = 0; }
    else if (p < PH.FILL[1]) { a = 'hero'; b = 'fill'; t = seg(p, PH.DROP[1], PH.FILL[1]); }
    else if (p < PH.ROLL[1]) { a = 'fill'; b = 'roll'; t = seg(p, PH.ROLL[0], PH.ROLL[1]); }
    else if (p < PH.WRAP[1]) { a = 'roll'; b = 'wrap'; t = seg(p, PH.WRAP[0], PH.WRAP[1]); }
    else if (p < PH.EXP[0]) { a = b = 'wrap'; t = 0; }
    else if (p < PH.TOUR[0]) { a = 'wrap'; b = 'wide'; t = seg(p, PH.EXP[0], PH.TOUR[0]); }
    else if (p < PH.TOUR[1]) { const ti = tourIdx(p), u = ((p - PH.TOUR[0]) / ((PH.TOUR[1] - PH.TOUR[0]) / 7)) % 1; a = 'wide'; b = ti; t = Math.sin(Math.PI * clamp(u * 1.08)) * .55; }
    else if (p < PH.ASM[1]) { a = 'wide'; b = 'fin'; t = seg(p, PH.TOUR[1], PH.ASM[1]); }
    else { a = b = 'fin'; t = 0; }
    shot(a, A1, A2); shot(b, B1, B2); const e = ss(t);
    tgt.lerpVectors(A2, B2, e); SA.setFromVector3(A1.sub(A2)); SB.setFromVector3(B1.sub(B2));
    let dT = SB.theta - SA.theta; if (dT > Math.PI) dT -= Math.PI * 2; if (dT < -Math.PI) dT += Math.PI * 2;
    SC.set(lerp(SA.radius, SB.radius, e), lerp(SA.phi, SB.phi, e), SA.theta + dT * e); camP.setFromSpherical(SC).add(tgt);
  }
  function placeLabels(p) {   // выноски: правые детали — колонка справа, левые — колонка слева ниже текста; порядок коробок = порядку по Y
    if (!labels.length || mob || IDLE) return;
    const w = canvas.clientWidth, h = canvas.clientHeight, TOP = 150, TOPL = Math.max(TOP, h * .58), BW = 236, BAND = 50;
    const ti = tourIdx(p), pos = [], cx = w * .54;
    labels.forEach((el, i) => {
      anchorWorld(i, W); W.project(camera);
      let a = ss(seg(p, PH.EXP[0] + .045 + RANK[i] * .002, PH.EXP[0] + .065 + RANK[i] * .002)) * (1 - ss(seg(p, PH.ASM[0] - .01, PH.ASM[0] + .015)));
      const sx = (W.x * .5 + .5) * w, sy = (-W.y * .5 + .5) * h; if (W.z > 1 || sx < 0 || sx > w) a = 0;
      pos.push({ el, a, sx, sy, left: sx < cx, y: sy, on: i === ti, hh: (el.firstElementChild.offsetHeight || 56) + 10 });
    });
    const stack = (arr, top) => { arr.sort((a, b) => a.sy - b.sy); let yy = top; arr.forEach(o => { o.y = Math.max(yy, Math.min(o.sy, h - 60)); yy = o.y + o.hh; });
      if (arr.length) { const L_ = arr[arr.length - 1], over = L_.y + L_.hh - (h - 40); if (over > 0) for (let k = arr.length - 1; k >= 0; k--) arr[k].y = Math.min(arr[k].y - over, k < arr.length - 1 ? arr[k + 1].y - arr[k].hh : Infinity); }
      if (arr.length && arr[0].y < top) { let y2 = top; arr.forEach(o => { o.y = y2; y2 += o.hh - 4; }); } };
    stack(pos.filter(o => o.a > 0 && !o.left), TOP); stack(pos.filter(o => o.a > 0 && o.left), TOPL);
    pos.forEach(o => {
      o.el.style.opacity = o.a.toFixed(3); o.el.style.visibility = o.a > 0 ? 'visible' : 'hidden'; o.el.classList.toggle('on', o.on); o.el.classList.toggle('left', o.left);
      o.el.style.transform = `translate(${o.sx.toFixed(1)}px, ${o.sy.toFixed(1)}px)`;
      const dy = o.y - o.sy, inn = o.el.firstElementChild, k = o.el.querySelector('.d3-lab-k');
      let x1, x2, boxL;
      if (!o.left) { const bx = w - 24 - BW; x2 = bx - o.sx - 4; x1 = Math.max(0, x2 - BAND); boxL = x2 + 4; }
      else { const bx = 24; x2 = bx + BW - o.sx + 4; x1 = Math.min(0, x2 + BAND); boxL = x2 - 4 - BW; }
      let hx, hw, hy, kx0, ky0, kx1, ky1;
      if (!o.left) { hx = 0; hw = x1; hy = 0; kx0 = x1; ky0 = 0; kx1 = x2; ky1 = dy; }
      else { const xd = -BAND; kx0 = 0; ky0 = 0; kx1 = xd; ky1 = dy; hx = x2; hw = Math.max(0, xd - x2); hy = dy; }
      o.el.style.setProperty('--lx', hx.toFixed(0) + 'px'); o.el.style.setProperty('--lead', hw.toFixed(0) + 'px'); o.el.style.setProperty('--ly', hy.toFixed(0) + 'px');
      if (k) { k.style.left = kx0.toFixed(0) + 'px'; k.style.top = ky0 + 'px'; k.style.width = Math.hypot(kx1 - kx0, ky1 - ky0).toFixed(0) + 'px'; k.style.transform = `rotate(${Math.atan2(ky1 - ky0, kx1 - kx0).toFixed(3)}rad)`; }
      inn.style.left = boxL.toFixed(0) + 'px'; inn.style.top = (dy - 18).toFixed(0) + 'px';
    });
  }
  const ray = new THREE.Raycaster(), mouse = new THREE.Vector2(-9, -9); let mx = 0, my = 0, smx = 0, smy = 0, hoverPart = -1;
  const host = canvas.parentElement;
  let drag = null, spin = 0, spinV = 0;
  if (!mob) host.addEventListener('pointermove', ev => { const r = canvas.getBoundingClientRect(); mouse.set(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1); mx = mouse.x; my = mouse.y; }, { passive: true });
  host.addEventListener('pointerleave', () => { mouse.set(-9, -9); if (hoverPart >= 0) { hoverPart = -1; opts.onHover && opts.onHover(null, -1); } });
  if (IDLE) {
    canvas.addEventListener('pointerdown', e => { drag = { x: e.clientX, s: spin }; canvas.setPointerCapture(e.pointerId); });
    canvas.addEventListener('pointermove', e => { if (drag) { const ns = drag.s + (e.clientX - drag.x) * .01; spinV = ns - spin; spin = ns; } });
    const up = () => { drag = null; }; canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
    canvas.style.touchAction = 'pan-y';
  }
  function hover() {
    if (mob || mouse.x < -2) return;
    ray.setFromCamera(mouse, camera);
    const hit = ray.intersectObjects(M.parts, true)[0];
    let idx = -1; if (hit) { let o = hit.object; while (o && !M.parts.includes(o)) o = o.parent; idx = M.parts.indexOf(o); }
    if (idx !== hoverPart) { hoverPart = idx; opts.onHover && opts.onHover(idx >= 0 ? opts.partNames && opts.partNames[idx] : null, idx); }
  }
  let ps = PFIX != null ? +PFIX : 0, vis = true, last = performance.now(), slow = 0, fast = 0, warm = 0, lastDraw = 0;
  new IntersectionObserver(([e]) => { vis = e.isIntersecting; }, { rootMargin: '20% 0px' }).observe(canvas);
  function progress() { if (!section || IDLE) return .5; const b = section.getBoundingClientRect(); return clamp(-b.top / Math.max(1, b.height - innerHeight)); }
  let resolveWarm; const warmed = new Promise(res => resolveWarm = res);
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(.1, (now - last) / 1000); last = now;
    if ((!vis || document.hidden) && warm >= 20) return;
    const target = PFIX != null ? +PFIX : progress();
    ps += (target - ps) * (RM || QP.has('rec') ? 1 : 1 - Math.exp(-5 * dt));
    if (Math.abs(target - ps) < 1e-5) ps = target;
    const still = Math.abs(target - ps) < 1e-4 && hoverPart < 0 && !drag && Math.abs(mx - smx) < 1e-3 && !IDLE;
    if (still && warm >= 20 && now - lastDraw < 33) return;    // в покое — 30 fps
    lastDraw = now;
    smx += (mx - smx) * .05; smy += (my - smy) * .05;
    const ts = PFIX != null ? 0 : now / 1000;
    hovP.forEach((v, i) => { const tgH = i === hoverPart && !mob && tourIdx(ps) < 0 ? .12 : 0; hv[i] += ((tgH - v) * 190 - hv[i] * 19) * dt; hovP[i] = v + hv[i] * dt; });
    const st = pose(ps, ts); cam(ps);
    if (IDLE) { if (!drag) { spinV *= .94; spin += spinV + (RM ? 0 : dt * .25); } ROOT.rotation.y = spin + smx * .3; ROOT.rotation.x = smy * .08; }
    camera.position.copy(camP); if (!RM && PFIX == null && !IDLE) { camera.position.x += smx * .18; camera.position.y += smy * .1; }
    camera.lookAt(tgt);
    M.root.updateMatrixWorld(true);
    const ti = tourIdx(ps); setFocus(ti, ti >= 0 ? 1 : 0);
    if (grade) grade.uniforms.uT.value = ts * 60 % 1000;
    if (composer) composer.render(); else renderer.render(scene, camera);
    placeLabels(ps); hover();
    opts.onFrame && opts.onFrame(ps, ti, st);
    if (dt > 1 / 40) { slow += dt; fast = 0; } else { fast += dt; slow = Math.max(0, slow - dt * .5); }
    if (slow > 1 && dprScale > dprMin) { dprScale -= .12; slow = 0; resize(); }
    if (fast > 4 && dprScale < 1) { dprScale = Math.min(1, dprScale + .06); fast = 0; resize(); }
    if (warm < 20) { warm++; onProgress(.65 + .35 * warm / 20); if (warm === 20) resolveWarm(); }
  }
  if (QP.has('debug')) window.__rol = { renderer, scene, camera, M };
  requestAnimationFrame(frame);
  await Promise.race([warmed, new Promise(res => setTimeout(res, 4000))]);
  onProgress(1);
  return { get p() { return ps; }, renderer, setFill(hex) { M.kim.color.set(hex); M.parts[4].userData.mats[0].c.set(hex); } };
}
