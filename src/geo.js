// 几何工具：弧形外壳板（可开合）、平板（可开合）、锥段、圆环、管路等
// 约定：舱段局部坐标系 —— 轴向 = +X；截面角 θ：0 = +Z（天顶），90° = +Y
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

// 简易网格构建器：按顶点法线自动修正三角形绕向，避免正反面错误
export class MeshBuilder {
  constructor() { this.pos = []; this.nor = []; this.uv = []; this.idx = []; }
  v(p, n, u = 0, w = 0) {
    this.pos.push(p[0], p[1], p[2]);
    this.nor.push(n[0], n[1], n[2]);
    this.uv.push(u, w);
    return this.pos.length / 3 - 1;
  }
  quad(a, b, c, d) {
    const A = [this.pos[a * 3], this.pos[a * 3 + 1], this.pos[a * 3 + 2]];
    const B = [this.pos[b * 3], this.pos[b * 3 + 1], this.pos[b * 3 + 2]];
    const C = [this.pos[c * 3], this.pos[c * 3 + 1], this.pos[c * 3 + 2]];
    const cr = cross(sub(B, A), sub(C, A));
    const n = [this.nor[a * 3], this.nor[a * 3 + 1], this.nor[a * 3 + 2]];
    if (dot(cr, n) >= 0) this.idx.push(a, b, c, a, c, d);
    else this.idx.push(a, c, b, a, d, c);
  }
  build(groups = null) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    if (groups) {
      // groups: [[start,count,materialIndex],...]
      const flat = [];
      for (const [s, c] of groups) for (let i = 0; i < c; i++) flat.push(this.idx[s + i]);
      g.setIndex(flat);
      for (const [s, c, mi] of groups) g.addGroup(s, c, mi);
    } else {
      g.setIndex(this.idx);
    }
    g.computeBoundingBox(); g.computeBoundingSphere();
    return g;
  }
}

// ---------------------------------------------------------------- 弧形外壳板
// 三个材质组：0 = 外表面（隔热/喷涂），1 = 内表面（舱内衬板），2 = 四周端面（结构框）
export function arcPanelGeometry({ R, t, th0, th1, x0, x1, segTh = 10, segX = 1, uvM = 1.8 }) {
  const b = new MeshBuilder();
  const P = (r, th, x) => [x, r * Math.sin(th), r * Math.cos(th)];
  const N = (th, s = 1) => [0, s * Math.sin(th), s * Math.cos(th)];
  const Ri = R - t;

  // 外表面
  const o = [];
  for (let j = 0; j <= segX; j++) {
    const x = x0 + (x1 - x0) * j / segX;
    const row = [];
    for (let i = 0; i <= segTh; i++) {
      const th = th0 + (th1 - th0) * i / segTh;
      row.push(b.v(P(R, th, x), N(th, 1), (th - th0) * R / uvM, (x - x0) / uvM));
    }
    o.push(row);
  }
  for (let j = 0; j < segX; j++) for (let i = 0; i < segTh; i++) b.quad(o[j][i], o[j][i + 1], o[j + 1][i + 1], o[j + 1][i]);

  // 内表面
  const n0 = b.idx.length;
  const inn = [];
  for (let j = 0; j <= segX; j++) {
    const x = x0 + (x1 - x0) * j / segX;
    const row = [];
    for (let i = 0; i <= segTh; i++) {
      const th = th0 + (th1 - th0) * i / segTh;
      row.push(b.v(P(Ri, th, x), N(th, -1), (th - th0) * Ri / uvM, (x - x0) / uvM));
    }
    inn.push(row);
  }
  for (let j = 0; j < segX; j++) for (let i = 0; i < segTh; i++) b.quad(inn[j][i], inn[j][i + 1], inn[j + 1][i + 1], inn[j + 1][i]);

  // 端面
  const n1 = b.idx.length;
  const T = (th) => [0, Math.cos(th), -Math.sin(th)];
  for (const [th, sgn] of [[th0, -1], [th1, 1]]) {
    const n = [T(th)[0] * sgn, T(th)[1] * sgn, T(th)[2] * sgn];
    let pa = b.v(P(R, th, x0), n, 0, 0), pb = b.v(P(Ri, th, x0), n, 0, t / uvM);
    for (let j = 0; j < segX; j++) {
      const xa = x0 + (x1 - x0) * j / segX, xb = x0 + (x1 - x0) * (j + 1) / segX;
      const pc = b.v(P(Ri, th, xb), n, (xb - x0) / uvM, t / uvM);
      const pd = b.v(P(R, th, xb), n, (xb - x0) / uvM, 0);
      b.quad(pa, pb, pc, pd);
      pa = pd; pb = pc;
    }
  }
  for (const [x, nx] of [[x0, -1], [x1, 1]]) {
    const n = [nx, 0, 0];
    let pa = b.v(P(R, th0, x), n, 0, 0), pb = b.v(P(Ri, th0, x), n, 0, t / uvM);
    for (let i = 0; i < segTh; i++) {
      const tha = th0 + (th1 - th0) * i / segTh, thb = th0 + (th1 - th0) * (i + 1) / segTh;
      const pc = b.v(P(Ri, thb, x), n, (thb - th0) * R / uvM, t / uvM);
      const pd = b.v(P(R, thb, x), n, (thb - th0) * R / uvM, 0);
      b.quad(pa, pb, pc, pd);
      pa = pd; pb = pc;
    }
  }
  const n2 = b.idx.length;
  return b.build([[0, n0, 0], [n0, n1 - n0, 1], [n1, n2 - n1, 2]]);
}

// ---------------------------------------------------------------- 球面外壳板（节点舱球体）
// 极角 phi 自前向轴（局部 -X）量起：phi = 0 前极点，phi = 90° 赤道面；方位角 th 与弧形板一致。
// 三个材质组：0 = 外表面，1 = 内表面，2 = 四周端面
export function spherePanelGeometry({ R, t, cx, phi0, phi1, th0, th1, segTh = 8, segPhi = 4, uvM = 1.8 }) {
  const b = new MeshBuilder();
  const Ri = R - t;
  const P = (r, phi, th) => [cx - r * Math.cos(phi), r * Math.sin(phi) * Math.sin(th), r * Math.sin(phi) * Math.cos(th)];
  const N = (phi, th, s = 1) => [s * -Math.cos(phi), s * Math.sin(phi) * Math.sin(th), s * Math.sin(phi) * Math.cos(th)];

  // 外表面
  const o = [];
  for (let j = 0; j <= segPhi; j++) {
    const phi = phi0 + (phi1 - phi0) * j / segPhi, row = [];
    for (let i = 0; i <= segTh; i++) {
      const th = th0 + (th1 - th0) * i / segTh;
      row.push(b.v(P(R, phi, th), N(phi, th, 1), (th - th0) * R * Math.sin(phi) / uvM, (phi - phi0) * R / uvM));
    }
    o.push(row);
  }
  for (let j = 0; j < segPhi; j++) for (let i = 0; i < segTh; i++) b.quad(o[j][i], o[j][i + 1], o[j + 1][i + 1], o[j + 1][i]);

  // 内表面
  const n0 = b.idx.length;
  const inn = [];
  for (let j = 0; j <= segPhi; j++) {
    const phi = phi0 + (phi1 - phi0) * j / segPhi, row = [];
    for (let i = 0; i <= segTh; i++) {
      const th = th0 + (th1 - th0) * i / segTh;
      row.push(b.v(P(Ri, phi, th), N(phi, th, -1), (th - th0) * Ri * Math.sin(phi) / uvM, (phi - phi0) * Ri / uvM));
    }
    inn.push(row);
  }
  for (let j = 0; j < segPhi; j++) for (let i = 0; i < segTh; i++) b.quad(inn[j][i], inn[j][i + 1], inn[j + 1][i + 1], inn[j + 1][i]);

  // 端面：两条经线边 + 两条纬线边
  const n1 = b.idx.length;
  const T = (phi, th) => [0, Math.cos(th), -Math.sin(th)];                       // 经线边的切向（+θ）
  for (const [th, sgn] of [[th0, -1], [th1, 1]]) {
    const n = [T(0, th)[0] * sgn, T(0, th)[1] * sgn, T(0, th)[2] * sgn];
    let pa = b.v(P(R, phi0, th), n, 0, 0), pb = b.v(P(Ri, phi0, th), n, 0, t / uvM);
    for (let j = 0; j < segPhi; j++) {
      const pj = phi0 + (phi1 - phi0) * (j + 1) / segPhi;
      const pc = b.v(P(Ri, pj, th), n, (pj - phi0) * R / uvM, t / uvM);
      const pd = b.v(P(R, pj, th), n, (pj - phi0) * R / uvM, 0);
      b.quad(pa, pb, pc, pd);
      pa = pd; pb = pc;
    }
  }
  const S = (phi) => [Math.sin(phi), Math.cos(phi) * Math.sin(th0), Math.cos(phi) * Math.cos(th0)];   // 纬线边的法向（沿 -phi）
  for (const [phi, sgn] of [[phi0, -1], [phi1, 1]]) {
    const n = [S(phi)[0] * sgn, S(phi)[1] * sgn, S(phi)[2] * sgn];
    let pa = b.v(P(R, phi, th0), n, 0, 0), pb = b.v(P(Ri, phi, th0), n, 0, t / uvM);
    for (let i = 0; i < segTh; i++) {
      const tha = th0 + (th1 - th0) * (i + 1) / segTh;
      const pc = b.v(P(Ri, phi, tha), n, (tha - th0) * R * Math.sin(phi) / uvM, t / uvM);
      const pd = b.v(P(R, phi, tha), n, (tha - th0) * R * Math.sin(phi) / uvM, 0);
      b.quad(pa, pb, pc, pd);
      pa = pd; pb = pc;
    }
  }
  const n2 = b.idx.length;
  return b.build([[0, n0, 0], [n0, n1 - n0, 1], [n1, n2 - n1, 2]]);
}

// 球面面板 + 铰链座。铰链沿 thH 经线的弦（phi0 → phi1），因此枢轴需要带朝向：
// 返回 { frame（铰链座，带朝向）, pivot（可开合枢轴，绕自身局部 X 轴转动）}，
// 现有开合 / 干涉 / 限位逻辑只认 pivot 的 rotation[axis]，无需改动。
export function makeSpherePanel({ R, t, cx, phi0, phi1, th0, th1, hinge = 'th0', mats, name, max = 105, segTh, segPhi, uvM = 1.8, eva = false, src = '' }) {
  const g = spherePanelGeometry({
    R, t, cx, phi0, phi1, th0, th1, uvM,
    segTh: segTh ?? Math.max(4, Math.round((th1 - th0) * 10)),
    segPhi: segPhi ?? Math.max(3, Math.round((phi1 - phi0) * 10)),
  });
  const thH = hinge === 'th0' ? th0 : th1;
  const A = new THREE.Vector3(cx - R * Math.cos(phi0), R * Math.sin(phi0) * Math.sin(thH), R * Math.sin(phi0) * Math.cos(thH));
  const B = new THREE.Vector3(cx - R * Math.cos(phi1), R * Math.sin(phi1) * Math.sin(thH), R * Math.sin(phi1) * Math.cos(thH));
  const X = new THREE.Vector3().subVectors(B, A).normalize();                       // 弦方向（phi0 → phi1）
  const pm = (phi0 + phi1) / 2;
  const Y = new THREE.Vector3(-Math.cos(pm), Math.sin(pm) * Math.sin(thH), Math.sin(pm) * Math.cos(thH)).normalize();   // 外法线
  const Z = new THREE.Vector3().crossVectors(X, Y).normalize();
  Y.crossVectors(Z, X).normalize();
  const m = new THREE.Matrix4().makeBasis(X, Y, Z).setPosition(A.x, A.y, A.z);
  g.applyMatrix4(m.clone().invert());                                               // 几何变换到铰链局部系
  const frame = new THREE.Group();
  frame.applyMatrix4(m);
  const pivot = new THREE.Group();
  const mesh = new THREE.Mesh(g, [mats.outer, mats.inner, mats.edge]);
  mesh.castShadow = true; mesh.receiveShadow = true;
  pivot.add(mesh);
  frame.add(pivot);
  // 面板在铰链的哪一侧（局部 z 的符号）决定开合方向：绕局部 X 正转会把 +z 侧压向 -Y（舱内）
  const pos = g.attributes.position;
  let zc = 0;
  for (let i = 0; i < pos.count; i++) zc += pos.getZ(i);
  zc /= pos.count;
  pivot.userData = {
    kind: 'panel', name, eva, src,
    axis: 'x', sign: zc > 0 ? -1 : 1,
    open: 0, target: 0, max, thH, R, cx, phi0, phi1, th0, th1,
  };
  pivot.name = name;
  frame.name = name + '（铰链座）';
  frame.inv = m.clone().invert();          // 舱段局部系 → 铰链局部系（供随面板转动的附件定位，不进 userData）
  return { frame, pivot };
}

// 弧形板 + 铰链枢轴。hinge: 'th0'（沿 θ0 边，板向 +θ 延伸）或 'th1'
export function makeArcPanel({ R, t, th0, th1, x0, x1, hinge = 'th0', mats, name, max = 105, segTh, segX, uvM, eva = false, src = '' }) {
  const g = arcPanelGeometry({ R, t, th0, th1, x0, x1, segTh: segTh ?? Math.max(6, Math.round((th1 - th0) * 14)), segX: segX ?? 1, uvM: uvM ?? 1.8 });
  const thH = hinge === 'th0' ? th0 : th1;
  const hy = R * Math.sin(thH), hz = R * Math.cos(thH);
  g.translate(0, -hy, -hz);
  const pivot = new THREE.Group();
  pivot.position.set(0, hy, hz);
  const mesh = new THREE.Mesh(g, [mats.outer, mats.inner, mats.edge]);
  mesh.castShadow = true; mesh.receiveShadow = true;
  pivot.add(mesh);
  pivot.userData = {
    kind: 'panel', name, eva, src,
    axis: 'x', sign: hinge === 'th0' ? 1 : -1,
    open: 0, target: 0, max, thH, R, x0, x1,
  };
  pivot.name = name;
  return pivot;
}

// ---------------------------------------------------------------- 平板（可开合）
// 局部：宽沿 X、高沿 Y、外表面在 z = 0（法线 +Z），板厚向 -Z
export function makeFlatPanel({ w, h, t = 0.05, mats, hinge = 'left', name, max = 105, uvM = 1.8, eva = false, src = '' }) {
  const g = new THREE.BoxGeometry(w, h, t);
  // BoxGeometry 面序：+x, -x, +y, -y, +z, -z（每面 4 顶点）
  const uv = g.attributes.uv;
  for (let i = 16; i < 24; i++) uv.setXY(i, uv.getX(i) * w / uvM, uv.getY(i) * h / uvM);
  const mesh = new THREE.Mesh(g, [mats.edge, mats.edge, mats.edge, mats.edge, mats.outer, mats.inner]);
  mesh.castShadow = true; mesh.receiveShadow = true;
  const pivot = new THREE.Group();
  let ox = 0, oy = 0, axis = 'y', sign = 1;
  if (hinge === 'left') { ox = w / 2; axis = 'y'; sign = -1; }
  else if (hinge === 'right') { ox = -w / 2; axis = 'y'; sign = 1; }
  else if (hinge === 'top') { oy = -h / 2; axis = 'x'; sign = -1; }
  else { oy = h / 2; axis = 'x'; sign = 1; }
  mesh.position.set(ox, oy, -t / 2);
  pivot.add(mesh);
  pivot.userData = { kind: 'panel', name, eva, src, axis, sign, open: 0, target: 0, max, ox, oy };
  pivot.name = name;
  return pivot;
}

// 圆角矩形路径（用于舱门、端板、门框）
function roundRectPath(target, w, h, r, cx = 0, cy = 0) {
  const x = cx - w / 2, y = cy - h / 2;
  target.moveTo(x + r, y);
  target.lineTo(x + w - r, y); target.absarc(x + w - r, y + r, r, -Math.PI / 2, 0, false);
  target.lineTo(x + w, y + h - r); target.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2, false);
  target.lineTo(x + r, y + h); target.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI, false);
  target.lineTo(x, y + r); target.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5, false);
  return target;
}

// 圆角矩形实体板：外表面在 z = 0（法线 +Z），厚度向 -Z
export function roundRectGeo({ w, h, r = 0.1, t = 0.05, hole = null }) {
  const s = roundRectPath(new THREE.Shape(), w, h, r);
  if (hole) {
    if (hole.w) s.holes.push(roundRectPath(new THREE.Path(), hole.w, hole.h, hole.r ?? 0.08, hole.cx ?? 0, hole.cy ?? 0));
    else {
      const p = new THREE.Path();
      p.absarc(hole.cx ?? 0, hole.cy ?? 0, hole.r, 0, Math.PI * 2, true);
      s.holes.push(p);
    }
  }
  const g = new THREE.ExtrudeGeometry(s, { depth: t, bevelEnabled: false, curveSegments: 6 });
  g.translate(0, 0, -t);
  return g;
}

// 圆角矩形平板（可开合）：局部约定同 makeFlatPanel；slide = true 时绕父级 X 轴沿圆弧滑移
export function makeRoundRectPanel({ w, h, r = 0.1, t = 0.05, mats, name, max = 60, slide = false, src = '', eva = false }) {
  const g = roundRectGeo({ w, h, r, t });
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 1.8, uv.getY(i) / 1.8);
  const mesh = new THREE.Mesh(g, [mats.outer, mats.edge]);
  mesh.castShadow = true; mesh.receiveShadow = true;
  const pivot = new THREE.Group();
  mesh.position.set(0, 0, 0);
  pivot.add(mesh);
  pivot.userData = { kind: 'panel', name, eva, src, axis: 'x', sign: 1, open: 0, target: 0, max, slide, ox: 0, oy: 0 };
  pivot.name = name;
  return pivot;
}

// ---------------------------------------------------------------- 锥段 / 柱段（不透明整圈）
export function coneGeo({ r0, r1, x0, x1, seg = 48, uvM = 1.8, open = true }) {
  const g = new THREE.CylinderGeometry(r1, r0, x1 - x0, seg, 1, open);
  g.rotateZ(-Math.PI / 2);            // +Y -> +X
  g.translate((x0 + x1) / 2, 0, 0);
  const uv = g.attributes.uv;
  const circ = Math.PI * (r0 + r1);
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * circ / uvM, uv.getY(i) * (x1 - x0) / uvM);
  return g;
}

// 圆环（对接环、端框）：内外圆柱面 + 两端环面
export function ringGeo({ ri, ro, x0, x1, seg = 48, uvM = 0.6 }) {
  const b = new MeshBuilder();
  for (let i = 0; i < seg; i++) {
    const a0 = i / seg * Math.PI * 2, a1 = (i + 1) / seg * Math.PI * 2;
    const P = (r, a, x) => [x, r * Math.sin(a), r * Math.cos(a)];
    const N = (a, s = 1) => [0, s * Math.sin(a), s * Math.cos(a)];
    // 外
    b.quad(b.v(P(ro, a0, x0), N(a0), a0 * ro / uvM, 0), b.v(P(ro, a1, x0), N(a1), a1 * ro / uvM, 0),
      b.v(P(ro, a1, x1), N(a1), a1 * ro / uvM, (x1 - x0) / uvM), b.v(P(ro, a0, x1), N(a0), a0 * ro / uvM, (x1 - x0) / uvM));
    // 内
    b.quad(b.v(P(ri, a0, x0), N(a0, -1), a0 * ri / uvM, 0), b.v(P(ri, a1, x0), N(a1, -1), a1 * ri / uvM, 0),
      b.v(P(ri, a1, x1), N(a1, -1), a1 * ri / uvM, (x1 - x0) / uvM), b.v(P(ri, a0, x1), N(a0, -1), a0 * ri / uvM, (x1 - x0) / uvM));
    // 端面
    for (const [x, nx] of [[x0, -1], [x1, 1]]) {
      const n = [nx, 0, 0];
      b.quad(b.v(P(ri, a0, x), n, a0 * ri / uvM, 0), b.v(P(ri, a1, x), n, a1 * ri / uvM, 0),
        b.v(P(ro, a1, x), n, a1 * ro / uvM, (ro - ri) / uvM), b.v(P(ro, a0, x), n, a0 * ro / uvM, (ro - ri) / uvM));
    }
  }
  return b.build();
}

// 盒体（可指定 UV 平铺密度）
export function boxGeo(w, h, d, uvM = 0) {
  const g = new THREE.BoxGeometry(w, h, d);
  if (uvM > 0) {
    const uv = g.attributes.uv;
    const dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
    for (let f = 0; f < 6; f++) for (let i = 0; i < 4; i++) {
      const k = f * 4 + i;
      uv.setXY(k, uv.getX(k) * dims[f][0] / uvM, uv.getY(k) * dims[f][1] / uvM);
    }
  }
  return g;
}

// 管路（沿折线/曲线）
export function tubeGeo(points, radius, seg = 8, tubular = null) {
  const curve = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(p[0], p[1], p[2])), false, 'catmullrom', 0.05);
  return new THREE.TubeGeometry(curve, tubular ?? Math.max(8, points.length * 6), radius, seg, false);
}

export function merge(geos) {
  const list = geos.map(g => {
    const n = g.index ? g.toNonIndexed() : g;
    for (const k of Object.keys(n.attributes)) if (!['position', 'normal', 'uv'].includes(k)) n.deleteAttribute(k);
    return n;
  });
  return mergeGeometries(list, false);
}

// 角度工具
export const D2R = Math.PI / 180;
export const th = (deg) => deg * Math.PI / 180;

// 把"截面角 + 半径 + 轴向位置"换成局部坐标
export const polar = (deg, r, x) => [x, r * Math.sin(deg * Math.PI / 180), r * Math.cos(deg * Math.PI / 180)];
