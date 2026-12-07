// 间隙与干涉：① 障碍物集合（面板开合时不得侵入的构件）② 面板最大开合角自动收敛
// 说明：面板自身所属舱段的外壳不作为障碍（面板绕壳体向外翻开），只与其它舱段、太阳翼、机械臂比对。
import * as THREE from 'three';
import { P } from './params.js';
import { LAB_OFFSET_X } from './station.js';

export function boxOf(obj) {
  const b = new THREE.Box3();
  obj.updateWorldMatrix(true, true);
  obj.traverse(o => {
    if (!o.isMesh) return;
    if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
    b.union(o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld));
  });
  return b;
}

const gapAxis = (a0, a1, b0, b1) => Math.max(a0 - b1, b0 - a1);   // >0 分离，<0 重叠

export function boxBoxDist(a, b) {
  const gx = gapAxis(a.min.x, a.max.x, b.min.x, b.max.x);
  const gy = gapAxis(a.min.y, a.max.y, b.min.y, b.max.y);
  const gz = gapAxis(a.min.z, a.max.z, b.min.z, b.max.z);
  if (gx <= 0 && gy <= 0 && gz <= 0) return Math.max(gx, gy, gz);
  return Math.hypot(Math.max(0, gx), Math.max(0, gy), Math.max(0, gz));
}

// 圆柱（轴沿 X 或 Y，中心在另外两轴的 0 处）
export function boxCylDist(box, cyl) {
  let t0, t1, o1, o2;
  if (cyl.axis === 'x') { t0 = box.min.x; t1 = box.max.x; o1 = [box.min.y, box.max.y]; o2 = [box.min.z, box.max.z]; }
  else { t0 = box.min.y; t1 = box.max.y; o1 = [box.min.x, box.max.x]; o2 = [box.min.z, box.max.z]; }
  const gt = gapAxis(t0, t1, cyl.t0, cyl.t1);
  const c1 = Math.max(o1[0], Math.min(0, o1[1])), c2 = Math.max(o2[0], Math.min(0, o2[1]));
  const gr = Math.hypot(c1, c2) - cyl.R;
  if (gt <= 0) return gr;
  return Math.hypot(gt, Math.max(0, gr));
}

// 方盒（气闸舱方形外壳）：轴向 x0..x1，截面 ±h
export function boxSquareDist(box, sq) {
  const gx = gapAxis(box.min.x, box.max.x, sq.x0, sq.x1);
  const gy = gapAxis(box.min.y, box.max.y, -sq.h, sq.h);
  const gz = gapAxis(box.min.z, box.max.z, -sq.h, sq.h);
  if (gx <= 0 && gy <= 0 && gz <= 0) return Math.max(gx, gy, gz);
  return Math.hypot(Math.max(0, gx), Math.max(0, gy), Math.max(0, gz));
}

// 实验舱舱体（圆柱）与问天气闸舱方形外壳的解析包络
export function labEnvelopes(modules) {
  const R = P.wentian.dia / 2;
  const out = [];
  for (const [key, name, sgn] of [['wentian', '问天实验舱', 1], ['mengtian', '梦天实验舱', -1]]) {
    const X = modules[key].X;
    const a = sgn * (LAB_OFFSET_X + X.cone0), b = sgn * (LAB_OFFSET_X + X.res1);
    out.push({ name, module: name, kind: '实验舱舱体', cyl: { axis: 'x', t0: Math.min(a, b), t1: Math.max(a, b), R } });
    if (key === 'wentian') {
      out.push({
        name: name + '（气闸舱方形外壳）', module: name, kind: '气闸舱方形外壳',
        sq: { x0: LAB_OFFSET_X + X.mid0, x1: LAB_OFFSET_X + X.mid1, h: P.wentian.airlockBox / 2 },
      });
    }
  }
  return out;
}

// 面板开合的障碍物：其它舱段舱体、全部太阳翼、机械臂（示意姿态）
export function buildObstacles(station) {
  const { modules, ctx } = station;
  const obs = [];
  for (const e of labEnvelopes(modules)) {
    obs.push({ name: e.name, module: e.module, kind: e.kind, test: e.cyl ? b => boxCylDist(b, e.cyl) : b => boxSquareDist(b, e.sq) });
  }
  for (const key of ['tianhe', 'wentian', 'mengtian']) {
    const m = modules[key];
    for (const w of m.wings) {
      const box = boxOf(w);
      obs.push({ name: w.name, module: m.group.name, kind: '太阳翼', test: b => boxBoxDist(b, box) });
    }
  }
  for (const [k, g] of Object.entries(ctx.groups)) {
    if (!k.startsWith('arm:')) continue;
    const box = boxOf(g);
    obs.push({ name: g.name, module: g.userData.module || g.name.split('·')[0], kind: '机械臂', test: b => boxBoxDist(b, box) });
  }
  return obs;
}

// 面板在给定开合角下与障碍物的最小间隙
export function panelClearance(p, deg, obstacles) {
  const u = p.userData;
  const own = u.name.split('·')[0];
  const r0 = p.rotation[u.axis];
  p.rotation[u.axis] = u.sign * deg * Math.PI / 180;
  const b = boxOf(p);
  p.rotation[u.axis] = r0;
  let worst = Infinity, who = null;
  for (const o of obstacles) {
    if (o.module === own) continue;
    const d = o.test(b);
    if (d < worst) { worst = d; who = o.name; }
  }
  return { clearance: worst, target: who };
}

// ---------------------------------------------------------------- 真实几何距离（顶点↔三角面）
// 滑移门沿圆弧运动，包围盒过于粗糙（会把「门在舱板外侧 9 cm」误判成相交），改用三角面最近距离。
const _v1 = new THREE.Vector3(), _v2 = new THREE.Vector3(), _v3 = new THREE.Vector3();
const _v4 = new THREE.Vector3(), _v5 = new THREE.Vector3(), _v6 = new THREE.Vector3(), _v7 = new THREE.Vector3();

function pointTriDist(p, a, b, c) {
  const ab = _v1.subVectors(b, a), ac = _v2.subVectors(c, a), ap = _v3.subVectors(p, a);
  const d1 = ab.dot(ap), d2 = ac.dot(ap);
  if (d1 <= 0 && d2 <= 0) return ap.length();
  const bp = _v4.subVectors(p, b);
  const d3 = ab.dot(bp), d4 = ac.dot(bp);
  if (d3 >= 0 && d4 <= d3) return bp.length();
  const vc = d1 * d4 - d3 * d2;
  if (vc <= 0 && d1 >= 0 && d3 <= 0) return _v5.copy(a).addScaledVector(ab, d1 / (d1 - d3)).sub(p).length();
  const cp = _v6.subVectors(p, c);
  const d5 = ab.dot(cp), d6 = ac.dot(cp);
  if (d6 >= 0 && d5 <= d6) return cp.length();
  const vb = d5 * d2 - d1 * d6;
  if (vb <= 0 && d2 >= 0 && d6 <= 0) return _v5.copy(a).addScaledVector(ac, d2 / (d2 - d6)).sub(p).length();
  const va = d3 * d6 - d5 * d4;
  if (va <= 0 && (d4 - d3) >= 0 && (d5 - d6) >= 0) return _v5.copy(b).addScaledVector(_v7.subVectors(c, b), (d4 - d3) / ((d4 - d3) + (d5 - d6))).sub(p).length();
  const den = 1 / (va + vb + vc);
  return _v5.copy(a).addScaledVector(ab, vb * den).addScaledVector(ac, vc * den).sub(p).length();
}

// 射线与三角面相交计数（用于判定顶点是否落在对方实体内部）
function rayHits(p, d, tris) {
  let n = 0;
  for (let i = 0; i < tris.length; i += 9) {
    _v1.set(tris[i], tris[i + 1], tris[i + 2]).sub(p);
    _v2.set(tris[i + 3], tris[i + 4], tris[i + 5]).sub(p);
    _v3.set(tris[i + 6], tris[i + 7], tris[i + 8]).sub(p);
    const e1 = _v4.subVectors(_v2, _v1), e2 = _v5.subVectors(_v3, _v1);
    const h = _v6.crossVectors(d, e2), det = e1.dot(h);
    if (Math.abs(det) < 1e-12) continue;
    const f = 1 / det, s = _v7.copy(_v1).negate();
    const u = f * s.dot(h);
    if (u < 0 || u > 1) continue;
    const q = _v1.crossVectors(s, e1);
    const v = f * d.dot(q);
    if (v < 0 || u + v > 1) continue;
    if (f * e2.dot(q) > 1e-9) n++;
  }
  return n;
}

const DIRS = [new THREE.Vector3(0.31, 0.52, 0.79).normalize(), new THREE.Vector3(-0.63, 0.21, -0.75).normalize(), new THREE.Vector3(0.12, -0.94, 0.32).normalize()];

// 把对象（含子网格，如平台上的载荷适配器）拆成世界坐标顶点与三角形
export function worldTris(obj) {
  const V = [], T = [];
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  obj.updateWorldMatrix(true, true);
  obj.traverse(o => {
    if (!o.isMesh) return;
    const pos = o.geometry.attributes.position, idx = o.geometry.index;
    if (!pos) return;
    const cnt = idx ? idx.count : pos.count;
    for (let i = 0; i < cnt; i += 3) {
      const k0 = idx ? idx.getX(i) : i, k1 = idx ? idx.getX(i + 1) : i + 1, k2 = idx ? idx.getX(i + 2) : i + 2;
      a.fromBufferAttribute(pos, k0).applyMatrix4(o.matrixWorld);
      b.fromBufferAttribute(pos, k1).applyMatrix4(o.matrixWorld);
      c.fromBufferAttribute(pos, k2).applyMatrix4(o.matrixWorld);
      V.push(a.clone(), b.clone(), c.clone());
      T.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
    }
  });
  return { V, T, pre: true, bb: bbOf(T) };
}

function bbOf(T) {
  const bb = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
  for (let i = 0; i < T.length; i += 3) {
    for (let k = 0; k < 3; k++) {
      const v = T[i + k];
      if (v < bb[k]) bb[k] = v;
      if (v > bb[k + 3]) bb[k + 3] = v;
    }
  }
  return bb;
}

// 点到包围盒的距离（在盒内为 0），用于剪枝：真实距离不会小于它
function boxGap(p, bb) {
  const dx = Math.max(bb[0] - p.x, 0, p.x - bb[3]);
  const dy = Math.max(bb[1] - p.y, 0, p.y - bb[4]);
  const dz = Math.max(bb[2] - p.z, 0, p.z - bb[5]);
  return Math.hypot(dx, dy, dz);
}

// 两个对象的最小距离；任一方顶点落在对方实体内部时返回负值（穿透）
export function meshMeshDist(A, B) {
  const ta = A.pre ? A : worldTris(A), tb = B.pre ? B : worldTris(B);
  if (!ta.bb) ta.bb = bbOf(ta.T);
  if (!tb.bb) tb.bb = bbOf(tb.T);
  // 包围盒间距是真实距离的下界：已相距足够远就不必逐三角形计算
  const gx = Math.max(ta.bb[0] - tb.bb[3], tb.bb[0] - ta.bb[3], 0);
  const gy = Math.max(ta.bb[1] - tb.bb[4], tb.bb[1] - ta.bb[4], 0);
  const gz = Math.max(ta.bb[2] - tb.bb[5], tb.bb[2] - ta.bb[5], 0);
  const gap = Math.hypot(gx, gy, gz);
  if (gap > 0.7) return gap;
  const oneWay = (va, tb2) => {
    const bb = tb2.bb, T = tb2.T;
    let best = Infinity, inside = 0;
    for (const p of va) {
      const dBox = boxGap(p, bb);
      if (dBox >= best) continue;                      // 剪枝：不可能更近
      for (let i = 0; i < T.length; i += 9) {
        const d = pointTriDist(p, _a.set(T[i], T[i + 1], T[i + 2]), _b.set(T[i + 3], T[i + 4], T[i + 5]), _c.set(T[i + 6], T[i + 7], T[i + 8]));
        if (d < best) best = d;
      }
      if (dBox > 0) continue;                          // 只有落在对方包围盒内才可能穿透
      let votes = 0;
      for (const dir of DIRS) if (rayHits(p, dir, T) % 2 === 1) votes++;
      if (votes >= 2) inside++;
    }
    return { best, inside };
  };
  const r1 = oneWay(ta.V, tb), r2 = oneWay(tb.V, ta);
  const d = Math.min(r1.best, r2.best);
  return (r1.inside || r2.inside) ? -d : d;
}
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3();

// 滑移门沿圆弧运动，包围盒会把「门体在舱板外侧 9 cm」误判成相交，
// 因此对同舱段的暴露平台（含其载荷适配器）改用真实三角面最近距离。
export function slideObstacles(ctx, p) {
  const own = p.userData.name.split('·')[0];
  const out = [];
  for (const q of ctx.panels) {
    if (q === p || q.userData.name.split('·')[0] !== own) continue;
    out.push({ name: q.userData.name, tris: worldTris(q) });
  }
  return out;
}

// 滑移门在给定滑移角下与同舱段面板的最小间隙（穿透为负）
export function slideClearance(p, deg, cache) {
  const u = p.userData;
  const r0 = p.rotation[u.axis];
  p.rotation[u.axis] = u.sign * deg * Math.PI / 180;
  const tp = worldTris(p);
  p.rotation[u.axis] = r0;
  let worst = Infinity, who = null;
  for (const o of cache) {
    const d = meshMeshDist(tp, o.tris);
    if (d < worst) { worst = d; who = o.name; }
  }
  return { clearance: worst, target: who };
}

// 面板最大开合角自动收敛：逐面板扫角，遇到间隙 < margin 的障碍物即停
export function limitPanelAngles(station, { margin = 0.04, step = 5, minOpen = 10 } = {}) {
  const { ctx } = station;
  const obstacles = buildObstacles(station);
  const report = [];
  for (const p of ctx.panels) {
    const u = p.userData;
    // 首次进入时记下设计值；之后每次都从设计值重新收敛（太阳翼转动后不累计上一次的限制）
    if (u.fixed0 === undefined) u.fixed0 = !!u.fixed;
    if (u.max0 == null) u.max0 = u.max;
    u.fixed = u.fixed0;
    if (u.fixed0) continue;
    u.max = u.max0;
    const max0 = u.max0;
    const slideCache = u.slide ? slideObstacles(ctx, p) : null;
    // 扫角序列必须显式包含 max0，否则 max0 不是 step 整数倍时永远测不到最大角
    const angles = [];
    for (let a = 0; a < max0 - 1e-6; a += step) angles.push(a);
    angles.push(max0);
    let ok = 0, blocker = null, hitAt = null;
    for (const a of angles) {
      let { clearance, target } = panelClearance(p, a, obstacles);
      if (slideCache) {
        const s = slideClearance(p, a, slideCache);
        if (s.clearance < clearance) { clearance = s.clearance; target = s.target; }
      }
      if (clearance < margin) { blocker = target; hitAt = a; break; }
      ok = a;
    }
    if (hitAt === null) { u.limit = null; continue; }      // 全程无干涉：保持设计最大角
    u.max = ok;
    u.limit = { by: blocker, at: hitAt, was: max0 };
    if (u.target > ok) u.target = ok;
    if (u.open > ok) { u.open = ok; p.rotation[u.axis] = u.sign * ok * Math.PI / 180; }
    if (ok < minOpen) {
      // 完全打不开：标为固定，并在界面注明原因
      u.fixed = true;
      u.target = 0; u.open = 0; p.rotation[u.axis] = 0;
      u.limit.blocked = true;
    }
    report.push({ name: u.name, max: ok, was: max0, by: blocker, at: hitAt, blocked: !!u.limit.blocked });
  }
  return report;
}
