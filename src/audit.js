// 自检：① 共面同向三角形重叠（闪烁/面重叠）② 构件干涉与间隙（太阳翼 / 面板开合）
import * as THREE from 'three';
import { P } from './params.js';
import { LAB_OFFSET_X } from './station.js';
import { boxOf, boxCylDist, boxSquareDist, labEnvelopes, buildObstacles, panelClearance, slideObstacles, slideClearance } from './clearance.js';

const V = () => new THREE.Vector3();

// ---------------------------------------------------------------- 1) 共面同向重叠
function collectTris(ctx) {
  const T = { P: [], N: [], D: [], A: [], M: [] };
  const a = V(), b = V(), c = V(), n = V(), t = V();
  ctx.meshes.forEach((m, mi) => {
    const mats = Array.isArray(m.material) ? m.material : [m.material];
    if (mats.some(x => x && x.polygonOffset)) return;      // 贴花（polygonOffset，不参与）
    const g = m.geometry, pos = g.attributes.position, idx = g.index;
    if (!pos) return;
    const mw = m.matrixWorld;
    const cnt = idx ? idx.count : pos.count;
    const get = (i, out) => { const k = idx ? idx.getX(i) : i; return out.set(pos.getX(k), pos.getY(k), pos.getZ(k)).applyMatrix4(mw); };
    for (let i = 0; i + 2 < cnt; i += 3) {
      get(i, a); get(i + 1, b); get(i + 2, c);
      n.subVectors(b, a).cross(t.subVectors(c, a));
      const area = n.length() * 0.5;
      if (area < 1e-9) continue;
      n.normalize();
      T.P.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
      T.N.push(n.x, n.y, n.z);
      T.D.push(n.dot(a));
      T.A.push(area);
      T.M.push(mi);
    }
  });
  return T;
}

// 三角形裁剪求重叠面积（二维）
function overlapArea(A, B) {
  let poly = A.map(p => [p[0], p[1]]);
  for (let i = 0; i < 3; i++) {
    const p1 = B[i], p2 = B[(i + 1) % 3];
    const ex = p2[0] - p1[0], ey = p2[1] - p1[1];
    const inside = (p) => ex * (p[1] - p1[1]) - ey * (p[0] - p1[0]) >= 0;
    const out = [];
    for (let j = 0; j < poly.length; j++) {
      const cur = poly[j], prev = poly[(j + poly.length - 1) % poly.length];
      const ci = inside(cur), pi = inside(prev);
      if (ci !== pi) {
        const dx = cur[0] - prev[0], dy = cur[1] - prev[1];
        const den = ex * dy - ey * dx;
        const s = den === 0 ? 0 : (ex * (p1[1] - prev[1]) - ey * (p1[0] - prev[0])) / den;
        out.push([prev[0] + dx * s, prev[1] + dy * s]);
      }
      if (ci) out.push(cur);
    }
    poly = out;
    if (poly.length < 3) return 0;
  }
  let s = 0;
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i], q = poly[(i + 1) % poly.length];
    s += p[0] * q[1] - q[0] * p[1];
  }
  return Math.abs(s) / 2;
}

export function auditCoplanar(ctx, { minArea = 2e-4, limit = 40 } = {}) {
  const T = collectTris(ctx);
  const cnt = T.A.length;
  const buckets = new Map();
  for (let i = 0; i < cnt; i++) {
    const k = `${Math.round(T.N[i * 3] * 200)},${Math.round(T.N[i * 3 + 1] * 200)},${Math.round(T.N[i * 3 + 2] * 200)},${Math.round(T.D[i] * 1000)}`;
    let arr = buckets.get(k);
    if (!arr) { arr = []; buckets.set(k, arr); }
    arr.push(i);
  }
  const hits = [];
  const shrink = (pts, e) => {
    const cx = (pts[0][0] + pts[1][0] + pts[2][0]) / 3, cy = (pts[0][1] + pts[1][1] + pts[2][1]) / 3;
    return pts.map(p => {
      const dx = p[0] - cx, dy = p[1] - cy, l = Math.hypot(dx, dy) || 1;
      const k = Math.max(0, 1 - e / l);
      return [cx + dx * k, cy + dy * k];
    });
  };
  const u = V(), v = V(), n = V();
  for (const arr of buckets.values()) {
    if (arr.length < 2) continue;
    for (let x = 0; x < arr.length; x++) {
      const i = arr[x];
      n.set(T.N[i * 3], T.N[i * 3 + 1], T.N[i * 3 + 2]);
      u.set(1, 0, 0);
      if (Math.abs(n.x) > 0.9) u.set(0, 1, 0);
      u.cross(n).normalize();
      v.crossVectors(n, u);
      const proj = (j) => [0, 1, 2].map(k => {
        const px = T.P[j * 9 + k * 3], py = T.P[j * 9 + k * 3 + 1], pz = T.P[j * 9 + k * 3 + 2];
        return [px * u.x + py * u.y + pz * u.z, px * v.x + py * v.y + pz * v.z];
      });
      const Ai = shrink(proj(i), 0.0005);
      for (let y = x + 1; y < arr.length; y++) {
        const j = arr[y];
        const ar = overlapArea(Ai, shrink(proj(j), 0.0005));
        if (ar > minArea) {
          hits.push({
            a: ctx.meshes[T.M[i]].name || ctx.meshes[T.M[i]].parent?.name || '(未命名)',
            b: ctx.meshes[T.M[j]].name || ctx.meshes[T.M[j]].parent?.name || '(未命名)',
            area: ar, n: [n.x, n.y, n.z].map(x2 => +x2.toFixed(3)), d: +T.D[i].toFixed(4),
          });
        }
      }
    }
  }
  hits.sort((p, q) => q.area - p.area);
  return { triangles: cnt, meshes: ctx.meshes.length, buckets: buckets.size, hits: hits.slice(0, limit), total: hits.length };
}

// ---------------------------------------------------------------- 2) 干涉 / 间隙
export function auditInterference(station) {
  const { ctx, modules } = station;
  const out = [];
  const envs = labEnvelopes(modules);
  const labs = envs.filter(e => e.cyl);
  // 天和三段圆柱（世界 Y 轴）：局部 X -> 世界 Y = nodeX - x
  const T = modules.tianhe;
  const yOf = x => T.nodeX - x;
  const coreCyl = (x0, x1, dia) => ({ axis: 'y', t0: Math.min(yOf(x0), yOf(x1)), t1: Math.max(yOf(x0), yOf(x1)), R: dia / 2 });
  const coreLarge = coreCyl(T.X.large0, T.X.rear0, P.tianhe.maxDia);
  const coreSmall = coreCyl(T.X.small0, T.X.cone0, P.tianhe.smallDia);
  const coreNode = coreCyl(T.X.node0, T.X.small0, P.tianhe.nodeDia);

  // (a) 太阳翼 vs 其它舱段 / 自身资源舱
  const wingBoxes = [];
  for (const key of ['tianhe', 'wentian', 'mengtian']) {
    const m = modules[key];
    for (const w of m.wings) {
      const b = boxOf(w);
      wingBoxes.push({ name: w.name, box: b });
      for (const l of labs) {
        if (l.module === m.group.name) continue;
        let d = boxCylDist(b, l.cyl);
        const sq = envs.find(e => e.module === l.module && e.sq);
        if (sq) d = Math.min(d, boxSquareDist(b, sq.sq));
        out.push({ kind: '太阳翼-实验舱', a: w.name, b: l.name, clearance: d });
      }
      if (key === 'tianhe') {
        out.push({ kind: '太阳翼-核心舱', a: w.name, b: '天和·大柱段', clearance: boxCylDist(b, coreLarge) });
        out.push({ kind: '太阳翼-核心舱', a: w.name, b: '天和·小柱段', clearance: boxCylDist(b, coreSmall) });
      } else {
        const sgn = key === 'wentian' ? 1 : -1;
        const a = sgn * (LAB_OFFSET_X + m.X.res0), b2 = sgn * (LAB_OFFSET_X + m.X.res1);
        out.push({
          kind: '太阳翼-资源舱', a: w.name, b: `${m.group.name}·资源舱`,
          clearance: boxCylDist(b, { axis: 'x', t0: Math.min(a, b2), t1: Math.max(a, b2), R: P.lab.resourceDia / 2 }),
        });
        out.push({ kind: '太阳翼-核心舱', a: w.name, b: '节点舱', clearance: boxCylDist(b, coreNode) });
      }
    }
  }

  // (b) 面板开合：按（已自动收敛的）最大开合角复核与障碍物的间隙
  const obstacles = buildObstacles(station);
  const panels = [];
  for (const p of ctx.panels) {
    const u = p.userData;
    if (u.fixed) continue;
    let worst = { clearance: Infinity, angle: 0, target: '' };
    for (const frac of [0, 0.5, 1]) {
      const a = u.max * frac;
      const { clearance, target } = panelClearance(p, a, obstacles);
      if (clearance < worst.clearance) worst = { clearance, angle: Math.round(a), target };
    }
    const slideCache = u.slide ? slideObstacles(ctx, p) : null;
    if (slideCache) {
      // 滑移门：与同舱段其它面板（含暴露平台及其适配器）的真实几何间隙
      for (const frac of [0, 0.5, 1]) {
        const a = u.max * frac;
        const { clearance, target } = slideClearance(p, a, slideCache);
        if (clearance < worst.clearance) worst = { clearance, angle: Math.round(a), target };
      }
    }
    panels.push({ kind: '面板开合', a: u.name, b: worst.target, clearance: worst.clearance, angle: worst.angle, max: u.max, limit: u.limit ?? null });
  }
  const shown = panels.filter(s => s.clearance < 0.6).sort((a, b) => a.clearance - b.clearance);
  const others = out.sort((a, b) => a.clearance - b.clearance);
  const limited = panels.filter(s => s.limit).map(s => ({ name: s.a, max: s.max, was: s.limit.was, by: s.limit.by, blocked: !!s.limit.blocked }));
  return {
    pairs: others, panels: shown, limited,
    worst: Math.min(...others.map(o => o.clearance), ...panels.map(p => p.clearance)),
  };
}

// ---------------------------------------------------------------- 汇总
export function runAudit(station, opts = {}) {
  const cop = auditCoplanar(station.ctx, opts);
  const inter = auditInterference(station);
  const near = 0.5;
  return {
    cop, inter,
    stats: {
      meshes: station.ctx.meshes.length,
      panels: station.ctx.panels.length,
      openable: station.ctx.panels.filter(p => !p.userData.fixed).length,
      limited: station.ctx.panels.filter(p => p.userData.limit).length,
      labels: station.ctx.labels.length,
      triangles: cop.triangles,
      // 深度精度：Δz ≈ d² / (near · 2^24)，near = 0.5 m；最大视距 300 m（controls.maxDistance）
      depth: [20, 50, 100, 200, 300].map(d => ({ d, mm: +(d * d / (near * 16777216) * 1000).toFixed(2) })),
      // 最大视距处的深度分辨率必须小于最小贴合间隙，否则远景会出现深度冲突闪烁
      depthOk: (300 * 300) / (near * 16777216) < inter.worst,
    },
  };
}
