// 天宫空间站 T 字基本构型 —— 交互查看器主程序
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';
import { P, SOURCES, ESTIMATED } from './params.js';
import { makeMaterials } from './materials.js';
import { earthTexture } from './textures.js';
import { buildStation, stepPanels, setPanel } from './station.js';
import { runAudit } from './audit.js';
import { limitPanelAngles, worldTris, meshMeshDist, buildObstacles, panelClearance } from './clearance.js';
import { buildUI } from './ui.js';

const canvas = document.getElementById('view');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
renderer.localClippingEnabled = true;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x02040a);
const camera = new THREE.PerspectiveCamera(38, 1, 0.5, 40000);
camera.up.set(0, 0, 1);
camera.position.set(46, 54, 36);
const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true;
controls.dampingFactor = 0.08;
controls.target.set(0, -3, 0);
controls.minDistance = 2.5;
controls.maxDistance = 300;   // 300 m 处深度分辨率 ≈ 10.7 mm，仍小于最小贴合间隙 40.3 mm

// 环境反射（对接环金属反光表面）
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.5;

// 光照：太阳直射 + 地球反照
const sun = new THREE.DirectionalLight(0xfff6e8, 3.4);
sun.position.set(28, 42, 58);   // 与电池片朝向一致：实验舱翼面法线 +Y、天和翼面法线 +Z
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -45, right: 45, top: 45, bottom: -45, near: 10, far: 220 });
sun.shadow.bias = -0.0006;
sun.shadow.normalBias = 0.03;
scene.add(sun);
const earthshine = new THREE.DirectionalLight(0x6f9fe0, 0.75);
earthshine.position.set(-10, 10, -60);
scene.add(earthshine);
scene.add(new THREE.AmbientLight(0xffffff, 0.12));

// 星空 + 地球
const stars = (() => {
  const n = 2600, pos = new Float32Array(n * 3);
  let seed = 12345;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < n; i++) {
    const u = rnd() * 2 - 1, a = rnd() * Math.PI * 2, s = Math.sqrt(1 - u * u), R = 9000;
    pos[i * 3] = R * s * Math.cos(a); pos[i * 3 + 1] = R * s * Math.sin(a); pos[i * 3 + 2] = R * u;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  return new THREE.Points(g, new THREE.PointsMaterial({ color: 0xffffff, size: 2.0, sizeAttenuation: false, transparent: true, opacity: 0.85, depthWrite: false }));
})();
scene.add(stars);
const earth = new THREE.Mesh(
  new THREE.SphereGeometry(6000, 96, 64),
  new THREE.MeshStandardMaterial({ map: earthTexture(3), roughness: 1, metalness: 0 }),
);
earth.position.set(0, 0, -6500);
earth.rotation.x = Math.PI / 2;
scene.add(earth);

// ---------------------------------------------------------------- 空间站
const M = makeMaterials();
const shellMats = Object.values(M.shell);
let station = buildStation(M);
scene.add(station.root);
// 面板最大开合角：按与其它舱段 / 太阳翼 / 机械臂不干涉自动收敛
let panelLimits = limitPanelAngles(station);
let panelLimitsVersion = 1;

const state = {
  clip: { on: false, axis: 'x', pos: 0 },
  opacity: 1, hidden: false,
  labels: 'ext', labelRange: 26,
  view: 'all',
};
const clipPlane = new THREE.Plane(new THREE.Vector3(-1, 0, 0), 0);

function applyShell() {
  for (const m of shellMats) {
    const tr = state.opacity < 0.999;
    if (m.transparent !== tr) { m.transparent = tr; m.needsUpdate = true; }
    m.opacity = state.opacity;
    m.depthWrite = state.opacity > 0.55;
    m.visible = !state.hidden;
    const cp = state.clip.on ? [clipPlane] : null;
    if ((m.clippingPlanes === null) !== (cp === null)) { m.clippingPlanes = cp; m.needsUpdate = true; }
  }
  if (state.clip.on) {
    clipPlane.normal.set(state.clip.axis === 'x' ? -1 : 0, state.clip.axis === 'y' ? -1 : 0, state.clip.axis === 'z' ? -1 : 0);
    clipPlane.constant = state.clip.pos;
  }
}

// ---------------------------------------------------------------- 标注
const labelLayer = document.getElementById('labels');
let labelEls = [];
const _p = new THREE.Vector3();

function isInterior(w) {
  const rCore = Math.hypot(w.x, w.z);
  const nodeX = station.modules.tianhe.nodeX;
  if (Math.abs(w.x) < 2.05 && w.y < nodeX - 0.4 && w.y > nodeX - P.tianhe.totalLength) {
    const R = (w.y > nodeX - station.modules.tianhe.X.cone0) ? P.tianhe.smallDia / 2 : P.tianhe.maxDia / 2;
    if (rCore < R - 0.03) return true;
  }
  if (Math.abs(w.x) > 1.9 && Math.abs(w.x) < 20 && Math.hypot(w.y, w.z) < P.wentian.dia / 2 - 0.03) return true;
  return false;
}

function rebuildLabels() {
  labelLayer.innerHTML = '';
  labelEls = [];
  for (const l of station.ctx.labels) {
    const el = document.createElement('div');
    el.className = 'lbl';
    el.textContent = l.text;
    el.title = l.src ? `出处：${l.src}` : '';
    el.addEventListener('click', () => api.showInfo(l.text, l.src));
    labelLayer.appendChild(el);
    l.obj.updateWorldMatrix(true, false);
    const w = l.obj.localToWorld((l.offset || new THREE.Vector3()).clone());
    labelEls.push({ el, l, w, interior: isInterior(w) });
  }
}

function updateLabels() {
  const w = canvas.clientWidth, h = canvas.clientHeight;
  const show = state.labels !== 'off';
  const inner = state.labels === 'all' || state.opacity < 0.999 || state.hidden || state.clip.on;
  const items = [];
  for (const it of labelEls) {
    let vis = show && (!it.interior || inner);
    if (vis) {
      const d = it.w.distanceTo(camera.position);
      if (d > state.labelRange) vis = false;
      else {
        _p.copy(it.w).project(camera);
        if (_p.z > 1 || _p.z < -1 || Math.abs(_p.x) > 1.02 || Math.abs(_p.y) > 1.02) vis = false;
        else items.push({ it, d, x: (_p.x * 0.5 + 0.5) * w, y: (-_p.y * 0.5 + 0.5) * h });
      }
    }
    if (!vis) { if (it.el.style.display !== 'none') it.el.style.display = 'none'; }
  }
  items.sort((a, b) => a.d - b.d);
  const placed = [];
  for (const o of items) {
    const bw = Math.min(260, 26 + o.it.el.textContent.length * 12), bh = 20;
    const x0 = o.x + 8, y0 = o.y - bh / 2;
    let hit = false;
    for (const r of placed) if (x0 < r[0] + r[2] && x0 + bw > r[0] && y0 < r[1] + r[3] && y0 + bh > r[1]) { hit = true; break; }
    if (hit) { o.it.el.style.display = 'none'; continue; }
    placed.push([x0, y0, bw, bh]);
    o.it.el.style.display = 'block';
    o.it.el.style.transform = `translate(${Math.round(x0)}px,${Math.round(y0)}px)`;
    o.it.el.style.opacity = String(Math.max(0.45, Math.min(1, 1.25 - o.d / state.labelRange)));
  }
}

// ---------------------------------------------------------------- 视角
const VIEWS = {
  all: { name: '全景（T 字构型）', p: [46, 54, 36], t: [0, -5, 0] },
  tianhe: { name: '天和核心舱', p: [8, -24, 16], t: [0, -7, 0] },
  wentian: { name: '问天实验舱', p: [25, 13, 10], t: [11, 0, 0] },
  mengtian: { name: '梦天实验舱', p: [-25, 13, 10], t: [-11, 0, 0] },
  node: { name: '节点舱 / 对接机构', p: [7.5, 6.5, 6], t: [0, 0, 0] },
  wing: { name: '天和太阳翼', p: [12, -21, 15], t: [6, -5, 0] },
  labwing: { name: '实验舱太阳翼', p: [31, 16, 14], t: [20, 0, 0] },
  platform: { name: '问天舱外暴露平台', p: [15.5, 6.5, 6.5], t: [12.6, 0, 1.6] },
  cargo: { name: '梦天货物气闸舱 / 暴露平台', p: [-13.75, -3, -10], t: [-13.75, 0, -1.0] },
  core: { name: '核心舱剖切（看舱内）', p: [14, -9, 9], t: [0, -7, 0], clip: { axis: 'x', pos: 0 } },
  labcut: { name: '实验舱剖切（看舱内）', p: [11, 12, 5], t: [11, 0, 0], clip: { axis: 'y', pos: 0 } },
};
let tween = null;
function setView(key) {
  const v = VIEWS[key];
  if (!v) return;
  state.view = key;
  tween = { t: 0, p0: camera.position.clone(), t0: controls.target.clone(), p1: new THREE.Vector3(...v.p), t1: new THREE.Vector3(...v.t) };
  if (v.clip) { state.clip.on = true; state.clip.axis = v.clip.axis; state.clip.pos = v.clip.pos; applyShell(); }
  api.onState?.();
}

// ---------------------------------------------------------------- 面板点选
const ray = new THREE.Raycaster();
let down = null;
canvas.addEventListener('pointerdown', e => { down = [e.clientX, e.clientY]; });
canvas.addEventListener('pointerup', e => {
  if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 4) return;
  const r = canvas.getBoundingClientRect();
  ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), camera);
  const targets = station.ctx.panels.filter(p => !p.userData.fixed).map(p => p.children[0]).filter(Boolean);
  const hit = ray.intersectObjects(targets, false)[0];
  if (!hit) return;
  const p = hit.object.parent;
  setPanel(p, p.userData.target > 1 ? 0 : p.userData.max);
  api.onState?.();
});

// ---------------------------------------------------------------- 对外接口
const api = {
  get station() { return station; },
  state, VIEWS, M, P, SOURCES, ESTIMATED, camera, controls, renderer, scene,
  setView,
  setAllPanels(frac) {
    for (const p of station.ctx.panels) if (!p.userData.fixed) setPanel(p, p.userData.max * frac);
    api.onState?.();
  },
  setGroupPanels(prefix, frac) {
    for (const p of station.ctx.panels) if (!p.userData.fixed && p.userData.name.startsWith(prefix)) setPanel(p, p.userData.max * frac);
    api.onState?.();
  },
  setEvaOnly(on) {
    for (const p of station.ctx.panels) if (!p.userData.fixed) setPanel(p, on && p.userData.eva ? p.userData.max : 0);
    api.onState?.();
  },
  setPanel,
  setClip(on, axis, pos) { state.clip = { on, axis: axis ?? state.clip.axis, pos: pos ?? state.clip.pos }; applyShell(); api.onState?.(); },
  setShell(opacity, hidden) { state.opacity = opacity; state.hidden = hidden; applyShell(); api.onState?.(); },
  setLabels(mode, range) { state.labels = mode; if (range != null) state.labelRange = range; api.onState?.(); },
  setWing(kind, prop, deg) {
    const g = station.ctx.groups;
    if (kind === 'tianhe') {
      P.tianhe.wing.pitch = deg;
      for (const k of ['tianheWingA', 'tianheWingB']) if (g[k]) g[k].rotation.y = deg * Math.PI / 180;
    } else {
      P[kind].wing[prop] = deg;
      if (prop === 'yaw' && g[`${kind}Yaw`]) g[`${kind}Yaw`].rotation.x = (g[`${kind}Yaw`].userData.yawBase || 0) + deg * Math.PI / 180;
      if (prop === 'roll') for (const k of [`${kind}WingA`, `${kind}WingB`]) if (g[k]) g[k].rotation.y = (g[k].userData.wing?.rollBase || 0) + deg * Math.PI / 180;
    }
    // 太阳翼姿态变了，面板开合间隙重新收敛
    panelLimits = limitPanelAngles(station);
    panelLimitsVersion++;
    api.onState?.();
  },
  rebuild(newP) {
    const assign = (t, s) => {
      for (const k of Object.keys(s)) {
        if (s[k] && typeof s[k] === 'object' && !Array.isArray(s[k])) assign(t[k] ?? (t[k] = {}), s[k]);
        else t[k] = s[k];
      }
    };
    if (newP) assign(P, newP);
    scene.remove(station.root);
    const keep = new Set(Object.values(M.all));
    station.root.traverse(o => {
      if (o.geometry) o.geometry.dispose();
      if (o.material) for (const m of (Array.isArray(o.material) ? o.material : [o.material])) if (!keep.has(m)) m.dispose();
    });
    station = buildStation(M);
    scene.add(station.root);
    panelLimits = limitPanelAngles(station);
    panelLimitsVersion++;
    applyShell();
    rebuildLabels();
    api.onState?.();
  },
  exportParams() {
    download(new Blob([JSON.stringify({ P, SOURCES, ESTIMATED }, null, 2)], { type: 'application/json' }), 'tiangong-T-2022-params.json');
  },
  exportGLTF() {
    const ex = new GLTFExporter();
    ex.parse(station.root, buf => download(new Blob([buf], { type: 'model/gltf-binary' }), 'tiangong-T-2022.glb'), e => console.error(e), { binary: true });
  },
  runAudit() { return runAudit(station); },
  dbg: { worldTris, meshMeshDist, buildObstacles, panelClearance },
  get panelLimits() { return panelLimits; },
  get panelLimitsVersion() { return panelLimitsVersion; },
  relimitPanels() { panelLimits = limitPanelAngles(station); panelLimitsVersion++; api.onState?.(); return panelLimits; },
  snapshot() { return canvas.toDataURL('image/png'); },
  showInfo(text, src) { api.onInfo?.(text, src); },
};

function download(blob, name) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 3000);
}

// ---------------------------------------------------------------- 循环
function resize() {
  const w = canvas.clientWidth, h = canvas.clientHeight;
  if (canvas.width !== Math.floor(w * renderer.getPixelRatio()) || canvas.height !== Math.floor(h * renderer.getPixelRatio())) {
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
}
const clock = new THREE.Clock();
function frame() {
  resize();
  const dt = Math.min(0.05, clock.getDelta());
  if (tween) {
    tween.t = Math.min(1, tween.t + dt / 0.9);
    const k = tween.t * tween.t * (3 - 2 * tween.t);
    camera.position.lerpVectors(tween.p0, tween.p1, k);
    controls.target.lerpVectors(tween.t0, tween.t1, k);
    if (tween.t >= 1) tween = null;
  }
  controls.update();
  stepPanels(station.ctx, dt);
  renderer.render(scene, camera);
  updateLabels();
  requestAnimationFrame(frame);
}

applyShell();
rebuildLabels();
buildUI(api);
window.__app = api;
requestAnimationFrame(frame);
