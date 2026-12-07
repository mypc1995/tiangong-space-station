// 通用部件：外壳环、可开合面板、舱内机柜与管线、对接机构、太阳翼、桁架、天线、机械臂
import * as THREE from 'three';
import { P } from '../params.js';
import * as G from '../geo.js';
import { rackFrontTexture } from '../textures.js';

export function createCtx(M) {
  return { M, panels: [], labels: [], groups: {}, meshes: [], notes: [] };
}

export function label(ctx, obj, text, src = '', offset = null) {
  ctx.labels.push({ obj, text, src, offset });
}

export function mesh(ctx, parent, geo, mat, name = '') {
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = true; m.receiveShadow = true;
  if (name) m.name = name;
  parent.add(m);
  ctx.meshes.push(m);
  return m;
}

// ---------------------------------------------------------------- 外壳环（分片可开合）
export function hullRing(ctx, parent, o) {
  const { name, x0, x1, R, nGore = 8, nRing = 1, mats, thStart = 0, max = P.panelOpenMax, evaGores = [], src = '', fixed = [] } = o;
  const t = o.t ?? P.shell.thickness;
  const gap = P.shell.gap, gapAng = gap / R;
  const out = [];
  for (let r = 0; r < nRing; r++) {
    const xa = x0 + (x1 - x0) * r / nRing, xb = x0 + (x1 - x0) * (r + 1) / nRing;
    for (let g = 0; g < nGore; g++) {
      const a0 = thStart + 360 * g / nGore, a1 = thStart + 360 * (g + 1) / nGore;
      const key = `${r}-${g}`;
      const p = G.makeArcPanel({
        R, t, th0: G.th(a0) + gapAng, th1: G.th(a1) - gapAng, x0: xa + gap, x1: xb - gap,
        hinge: g % 2 === 0 ? 'th0' : 'th1', mats,
        name: `${name}·${evaGores.includes(g) ? '检修面板' : '外壳面板'} ${String.fromCharCode(65 + r)}${g + 1}`,
        max, eva: evaGores.includes(g), src,
      });
      if (fixed.includes(key)) p.userData.fixed = true;
      parent.add(p);
      ctx.panels.push(p);
      out.push(p);
      // 检修面板：舱外扶手（随面板一起转动）
      if (evaGores.includes(g)) {
        const bar = panelBox(ctx, p, { deg: (a0 + a1) / 2, w: Math.min(0.7, (xb - xa) * 0.45), h: 0.035, t: 0.035, d: 0.012, mat: ctx.M.misc.gold, name: `${name}·舱外扶手` });
        bar.castShadow = false;
      }
    }
  }
  return out;
}

// 球面外壳环（节点舱球体）：极角 phi 自前向轴量起（phi = 0 前极点，90° 赤道面）
export function sphereRing(ctx, parent, o) {
  const { name, cx, R, phi0, phi1, nGore = 8, nRing = 1, mats, thStart = 0, max = P.panelOpenMax, src = '', fixed = [] } = o;
  const t = o.t ?? P.shell.thickness;
  const gap = P.shell.gap;
  const out = [];
  for (let r = 0; r < nRing; r++) {
    const pa = phi0 + (phi1 - phi0) * r / nRing, pb = phi0 + (phi1 - phi0) * (r + 1) / nRing;
    const rm = R * Math.sin((pa + pb) / 2);          // 该环平均半径：周向缝隙按弧长换算
    for (let g = 0; g < nGore; g++) {
      const a0 = thStart + 360 * g / nGore, a1 = thStart + 360 * (g + 1) / nGore;
      const key = `${r}-${g}`;
      const { frame, pivot } = G.makeSpherePanel({
        R, t, cx, phi0: pa + gap / R, phi1: pb - gap / R,
        th0: G.th(a0) + gap / rm, th1: G.th(a1) - gap / rm,
        hinge: g % 2 === 0 ? 'th0' : 'th1', mats,
        name: `${name}·球面外壳面板 ${String.fromCharCode(65 + r)}${g + 1}`,
        max, src,
      });
      if (fixed.includes(key)) pivot.userData.fixed = true;
      parent.add(frame);
      ctx.panels.push(pivot);
      out.push(pivot);
    }
  }
  return out;
}

// 端框/环形框（结构件，位于壳板内侧，不与壳板共面）
export function endFrame(ctx, parent, { R, x, w = 0.07, t = P.shell.thickness, mat = null }) {
  const ri = R - t - 0.09, ro = R - t - 0.012;
  const g = G.ringGeo({ ri, ro, x0: x - w / 2, x1: x + w / 2, seg: 40, uvM: 0.6 });
  return mesh(ctx, parent, g, mat ?? ctx.M.shell.frame, '环形框');
}

// ---------------------------------------------------------------- 舱内：机柜
export function rackRow(ctx, parent, o) {
  const { x0, x1, racks, corridor, rack, Rin, name } = o;
  const cw = corridor.width, cwH = corridor.height;
  const slotW = (x1 - x0) / Math.max(1, Math.max(...racks.map(r => r.slot + 1), 1));
  const out = [];
  for (const r of racks) {
    const w = Math.min(rack.w, slotW - 0.03), d = rack.d, h = rack.h;
    const xc = x0 + slotW * (r.slot + 0.5);
    const yF = r.side * cw / 2;                       // 正面所在平面
    const g = new THREE.Group();
    g.position.set(xc, 0, 0);
    parent.add(g);
    // 柜体
    const body = mesh(ctx, g, G.boxGeo(w, d, h, 1.2), r.feat === 'empty' ? ctx.M.misc.rackEmpty : ctx.M.misc.rackBody, r.name);
    body.position.set(0, yF + r.side * d / 2, 0);
    // 正面板（略凸出柜体 20 mm，背面埋入柜体 10 mm，避免共面）
    const fMat = new THREE.MeshStandardMaterial({ map: rackFrontTexture(r.feat, r.name), roughness: 0.6, metalness: 0.05 });
    const front = mesh(ctx, g, G.boxGeo(w - 0.04, 0.03, h - 0.04), fMat, r.name + '·正面');
    front.position.set(0, yF - r.side * 0.005, 0);
    // 底部：实验柜控制器 + 热控抽屉（官方：每个实验柜下方部署）
    if (r.feat !== 'empty' && r.feat !== 'cabin') {
      const base = mesh(ctx, g, G.boxGeo(w - 0.06, 0.05, 0.16), ctx.M.misc.structDark, r.name + '·控制器/热控抽屉');
      base.position.set(0, yF - r.side * 0.035, -h / 2 + 0.105);   // 底面比正面板底边高 5 mm，避免共面闪烁
    }
    // 蓝色扶手
    const hr = mesh(ctx, g, G.boxGeo(0.42, 0.06, 0.04), ctx.M.misc.handrail, r.name + '·扶手');
    hr.position.set(0, yF - r.side * 0.045, h / 2 - 0.22);
    label(ctx, front, r.name, r.src ?? '', new THREE.Vector3(0, -r.side * 0.05, 0));
    out.push({ group: g, front, info: r });
  }
  return out;
}

// ---------------------------------------------------------------- 舱内：地板/顶板/管线/货物
export function cabinFit(ctx, parent, o) {
  const { x0, x1, corridor, Rin, name } = o;
  const cw = corridor.width, ch = corridor.height;
  const L = x1 - x0, xm = (x0 + x1) / 2;
  // 地板 / 顶板
  const floor = mesh(ctx, parent, G.boxGeo(L, cw + 0.24, 0.04, 1.2), ctx.M.misc.inFloor, name + '·地板');
  floor.position.set(xm, 0, -ch / 2 - 0.02);
  const ceil = mesh(ctx, parent, G.boxGeo(L, cw + 0.24, 0.04, 1.2), ctx.M.misc.inFloor, name + '·顶板');
  ceil.position.set(xm, 0, ch / 2 + 0.02);
  // 四角管线（示意路径）：冷却液供/回、气体、电缆
  const c = cw / 2 + 0.35, z = ch / 2 - 0.06;
  const runs = [
    { p: [c, z], r: 0.035, m: ctx.M.misc.pipeCool, n: '冷却液回路（供）' },
    { p: [-c, z], r: 0.035, m: ctx.M.misc.pipeCool, n: '冷却液回路（回）' },
    { p: [c, -z], r: 0.028, m: ctx.M.misc.pipeGas, n: '气体/再生生保管路' },
    { p: [-c, -z], r: 0.03, m: ctx.M.misc.cable, n: '电缆束' },
  ];
  for (const rr of runs) {
    const g = G.tubeGeo([[x0 + 0.05, rr.p[0], rr.p[1]], [xm, rr.p[0], rr.p[1]], [x1 - 0.05, rr.p[0], rr.p[1]]], rr.r, 8, 12);
    const m = mesh(ctx, parent, g, rr.m, name + '·' + rr.n);
    label(ctx, m, rr.n + '（示意）', '管线路径与配色为示意', new THREE.Vector3(0, 0, 0.1));
  }
  // 通风风管（吊在顶板下方，顶部埋入顶板）
  const duct = mesh(ctx, parent, G.boxGeo(L - 0.2, 0.44, 0.22), ctx.M.misc.duct, name + '·通风风管');
  duct.position.set(xm, 0, ch / 2 - 0.09);
  label(ctx, duct, '通风风管（示意）', '主动温控/通风管路为示意', new THREE.Vector3(0, 0, -0.2));
  // 灯带
  for (const sy of [-1, 1]) {
    const ls = mesh(ctx, parent, G.boxGeo(L - 0.4, 0.07, 0.04), ctx.M.misc.lightStrip, name + '·照明灯带');
    ls.position.set(xm, sy * (cw / 2 - 0.12), ch / 2 - 0.01);
    ls.castShadow = false;
  }
  // 货物包（舱内实拍：地板上码放白色货物包 + 蓝色绑带）
  const nBag = Math.max(2, Math.round(L / 1.5));
  for (let i = 0; i < nBag; i++) {
    const bx = x0 + L * (i + 0.5) / nBag;
    const bw = Math.min(0.9, L / nBag - 0.2);
    const bag = mesh(ctx, parent, G.boxGeo(bw, 0.62, 0.34), ctx.M.misc.bag, name + '·货物包');
    bag.position.set(bx, -0.12, -ch / 2 + 0.19);
    const strap = mesh(ctx, parent, G.boxGeo(0.08, 0.66, 0.36), ctx.M.misc.bagStrap, name + '·绑带');
    strap.position.set(bx, -0.12, -ch / 2 + 0.19);
  }
  // 顶板线缆
  for (const sy of [-1, 1]) {
    const cb = mesh(ctx, parent, G.tubeGeo([[x0 + 0.1, sy * 0.42, ch / 2 - 0.05], [xm, sy * 0.5, ch / 2 - 0.05], [x1 - 0.1, sy * 0.42, ch / 2 - 0.05]], 0.022, 6, 12), ctx.M.misc.cable, name + '·线缆');
    cb.castShadow = false;
  }
}

// ---------------------------------------------------------------- 对接机构
// 局部：x = 0 为舱体端面，+X = 朝外（对接面方向）。对接环、锁、导向板向 +X 伸出，
// 通道向 -X 伸入舱内；dir = -1 时整体绕 Z 转 180°（朝 -X 朝外）
export function dockingMechanism(ctx, parent, { name, dir = 1, src = '', withTunnel = true }) {
  const D = P.docking;
  const g = new THREE.Group();
  g.name = name;
  if (dir < 0) g.rotation.z = Math.PI;
  parent.add(g);
  const ro = D.ringOuterDia / 2, ri = D.channelDia / 2 + 0.2;
  const NECK = 0.16, RING = 0.24;
  // 接口颈部（舱体端面 → 对接环）
  mesh(ctx, g, G.ringGeo({ ri, ro, x0: 0, x1: NECK, seg: 48, uvM: 0.6 }), ctx.M.misc.dockDark, name + '·接口颈部');
  // 对接环（金属反光）
  const ring = mesh(ctx, g, G.ringGeo({ ri, ro, x0: NECK, x1: NECK + RING, seg: 56, uvM: 0.5 }), ctx.M.misc.dockMetal, name + '·对接环');
  // 12 把对接锁（环上靠对接面一侧，凸出对接面 1 cm）
  const latchGeo = G.boxGeo(0.10, 0.09, 0.07);
  const latches = [];
  for (let i = 0; i < D.latches; i++) {
    const a = i / D.latches * Math.PI * 2 + 0.13;
    const l = latchGeo.clone();
    l.rotateX(-a);
    l.translate(NECK + RING - 0.04, Math.sin(a) * (ro - 0.09), Math.cos(a) * (ro - 0.09));
    latches.push(l);
  }
  mesh(ctx, g, G.merge(latches), ctx.M.misc.dockDark, name + '·对接锁×12');
  // 3 片导向板（凸出对接面）
  const petals = [];
  for (let i = 0; i < 3; i++) {
    const a = i / 3 * Math.PI * 2 + Math.PI / 6;
    const p = G.boxGeo(0.16, 0.34, 0.05);
    p.rotateX(-a);
    p.translate(NECK + RING + 0.02, Math.sin(a) * (ro + 0.02), Math.cos(a) * (ro + 0.02));
    petals.push(p);
  }
  mesh(ctx, g, G.merge(petals), ctx.M.misc.dockMetal, name + '·导向板×3');
  // 通道（直径 80 cm、长约 1 m，向舱内延伸）
  if (withTunnel) {
    const tun = mesh(ctx, g, G.ringGeo({ ri, ro: ri + 0.05, x0: -(0.02 + D.channelLen), x1: -0.02, seg: 48, uvM: 0.6 }), ctx.M.misc.dockDark, name + '·对接通道');
    label(ctx, tun, `对接通道 Ø${D.channelDia * 100} cm × 长约 ${D.channelLen} m`, src, new THREE.Vector3(-0.5, 0, ri + 0.1));
  }
  label(ctx, ring, name, src, new THREE.Vector3(NECK + RING / 2, 0, ro + 0.05));
  return g;
}

// ---------------------------------------------------------------- 柔性太阳翼
// 局部：翼根在原点，沿 +Y 展开；翼面在 XY 平面（法线 ±Z），宽度沿 X
// 外观对照在轨实拍/官方渲染：两幅毯 + 中央展开梁、四周橙色聚酰亚胺带、
// 距翼尖约 1/3 处的浅色分段带；各段之间留 6 mm 间隙避免共面。
export function solarWing(ctx, parent, o) {
  const { length, blankets = 2, blanketW, gap = 0.3, name, src = '', band = true, bandPos = 0.70, nSeg = 4, tipBand = true } = o;
  const M = ctx.M.misc;
  const g = new THREE.Group();
  g.name = name;
  parent.add(g);
  const totalW = blankets === 2 ? blanketW * 2 + gap : blanketW;
  const y0 = 0.75;                         // 翼根箱体长度
  const edge = 0.32;                       // 根部/翼尖橙色带长度
  const edgeW = 0.10;                      // 长边橙色带宽
  const L = length - 0.85;                 // 翼毯净长（翼根箱 + 翼毯 + 翼尖梁 ≈ 官方翼展）
  const yA = y0 + 0.05 + edge, yB = y0 + 0.05 + L - edge, Li = yB - yA;
  const cellW = blanketW - 2 * edgeW - 0.012;
  // 翼根箱体（收藏箱 / 驱动机构）
  const rootBox = mesh(ctx, g, G.boxGeo(totalW * 0.42, y0, 0.42), M.structDark, name + '·翼根收藏箱');
  rootBox.position.set(0, y0 / 2, 0);
  // 中央展开梁
  if (blankets === 2) {
    const bl = L + 0.1;
    const boom = mesh(ctx, g, G.boxGeo(gap * 0.55, bl, 0.14), M.boom, name + '·中央展开梁');
    boom.position.set(0, y0 + 0.1 + bl / 2, 0);
  }
  // 翼毯分段（相邻段留 6 mm 间隙，避免共面）
  const segs = [];
  const cells = (len) => ({ len, mat: M.solarCell, uv: [cellW / 0.62, len / 0.62] });
  if (band) {
    const bl = 0.06 * L, bc = y0 + 0.05 + L * bandPos;
    segs.push(cells(bc - bl / 2 - yA));
    segs.push({ len: bl, mat: M.solarBand, uv: [cellW / 0.6, bl / 0.6] });
    segs.push(cells(yB - (bc + bl / 2)));
  } else {
    for (let i = 0; i < nSeg; i++) segs.push(cells(Li / nSeg));
  }
  const thick = 0.024, g2 = 0.006;
  for (let b = 0; b < blankets; b++) {
    const xc = blankets === 2 ? (b === 0 ? -(gap / 2 + blanketW / 2) : (gap / 2 + blanketW / 2)) : 0;
    let y = yA;
    for (const s of segs) {
      const geo = new THREE.BoxGeometry(cellW, s.len - g2, thick);
      const uv = geo.attributes.uv;
      for (let i = 16; i < 20; i++) uv.setXY(i, uv.getX(i) * s.uv[0], uv.getY(i) * s.uv[1]);
      const m = mesh(ctx, g, geo, [M.solarBack, M.solarBack, M.solarBack, M.solarBack, s.mat, M.solarBack], name + '·翼毯');
      m.position.set(xc, y + (s.len - g2) / 2, 0);
      y += s.len;
    }
    // 根部 / 翼尖橙色带（整幅宽，厚 30 mm）；tipBand=false 时翼尖只保留灰色翼尖梁（天和太阳翼）
    const bands = [[y0 + 0.05, yA]];
    if (tipBand) bands.push([yB, y0 + 0.05 + L]);
    for (const [ya, yb] of bands) {
      const cap = mesh(ctx, g, G.boxGeo(blanketW, yb - ya, 0.03), M.solarEdge, name + '·聚酰亚胺端带');
      cap.position.set(xc, (ya + yb) / 2, 0);
    }
    // 长边橙色带（电池片两侧，厚 30 mm，与电池片留 6 mm 间隙）
    for (const sx of [-1, 1]) {
      const strip = mesh(ctx, g, G.boxGeo(edgeW, Li - g2, 0.03), M.solarEdge, name + '·聚酰亚胺长边带');
      strip.position.set(xc + sx * (blanketW / 2 - edgeW / 2), (yA + yB) / 2, 0);
    }
    // 两侧导轨
    for (const sx of [-1, 1]) {
      const rail = mesh(ctx, g, G.boxGeo(0.05, L, 0.05), M.boom, name + '·导轨');
      rail.position.set(xc + sx * (blanketW / 2 + 0.03), y0 + 0.05 + L / 2, 0);
    }
  }
  // 翼尖横梁
  const tip = mesh(ctx, g, G.boxGeo(totalW + 0.2, 0.1, 0.1), M.structGrey, name + '·翼尖梁');
  tip.position.set(0, y0 + 0.05 + L + 0.08, 0);
  label(ctx, rootBox, name, src, new THREE.Vector3(0, 0, 0.3));
  return g;
}

// ---------------------------------------------------------------- 尾部短桁架 + 对日定向装置
// 只建固定桁架与驱动机构；端部横梁（承载太阳翼）随对日定向装置转动，由调用方建在转动组里
export function tailTruss(ctx, parent, { x0, len, name, src = '' }) {
  const M = ctx.M.misc;
  const g = new THREE.Group();
  g.name = name;
  parent.add(g);
  const s = 0.55, parts = [];
  const x1 = x0 + len;
  for (const [y, z] of [[s, s], [s, -s], [-s, s], [-s, -s]]) {
    const b = G.boxGeo(len, 0.07, 0.07); b.translate(x0 + len / 2, y, z); parts.push(b);
  }
  const n = Math.max(2, Math.round(len / 0.7));
  for (let i = 0; i <= n; i++) {
    const x = x0 + len * i / n;
    // 每层只有 ±s 两根立杆 + 两根横杆（各建一次，避免重复几何造成共面重叠）；
    // 横杆沿 X 略薄（44 mm vs 立杆 50 mm），避免与立杆端面共面
    for (const a of [s, -s]) {
      const v = G.boxGeo(0.05, 2 * s, 0.05); v.translate(x, 0, a); parts.push(v);
      const h = G.boxGeo(0.044, 0.05, 2 * s); h.translate(x, a, 0); parts.push(h);
    }
    // 斜撑（±s 两个面各一根）；相邻斜撑在同一平面内，端部重叠，
    // 因此奇偶交替错开 6 mm，避免两者的 ±Z 侧面共面闪烁
    if (i < n) {
      const xm = x + len / n / 2;
      for (const a of [s, -s]) {
        const d = G.boxGeo(Math.hypot(len / n, 2 * s), 0.04, 0.04);
        d.rotateZ(Math.atan2(2 * s, len / n) * (i % 2 ? 1 : -1));
        d.translate(xm, 0, a + (i % 2 ? 0.006 : -0.006)); parts.push(d);
      }
    }
  }
  mesh(ctx, g, G.merge(parts), M.truss, name + '·桁架杆');
  // 对日定向驱动机构
  const drv = mesh(ctx, g, G.ringGeo({ ri: 0.28, ro: 0.46, x0: x1 - 0.3, x1: x1 + 0.02, seg: 32 }), M.structDark, name + '·对日定向装置');
  label(ctx, drv, '双自由度对日定向装置', src, new THREE.Vector3(0, 0, 0.5));
  return { group: g, xEnd: x1 + 0.17 };
}

// ---------------------------------------------------------------- 抛物面天线
export function dishAntenna(ctx, parent, { pos, dir = [0, 0, 1], radius = 0.45, name, src = '' }) {
  const M = ctx.M.misc;
  const g = new THREE.Group();
  g.position.set(pos[0], pos[1], pos[2]);
  const d = new THREE.Vector3(dir[0], dir[1], dir[2]).normalize();
  g.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d);
  parent.add(g);
  const pts = [];
  for (let i = 0; i <= 10; i++) { const r = radius * i / 10; pts.push(new THREE.Vector2(r, r * r / (4 * radius * 0.6))); }
  const dish = mesh(ctx, g, new THREE.LatheGeometry(pts, 28), M.dish, name + '·反射面');
  dish.position.y = 0.35;
  const boom = mesh(ctx, g, G.boxGeo(0.06, 0.4, 0.06), M.structGrey, name + '·支杆');
  boom.position.y = 0.18;
  const feed = mesh(ctx, g, G.boxGeo(0.08, 0.08, 0.08), M.structDark, name + '·馈源');
  feed.position.y = 0.35 + radius * 0.55;
  label(ctx, dish, name, src, new THREE.Vector3(0, 0.2, 0));
  return g;
}

// ---------------------------------------------------------------- 机械臂（示意姿态）
export function roboticArm(ctx, parent, { base, dirs, lens, radii, name, src = '' }) {
  const M = ctx.M.misc;
  const g = new THREE.Group();
  g.name = name;
  g.userData.module = parent.name;    // 所属舱段（与 ctx.groups 的舱段命名一致，供间隙自检排除自身舱段）
  parent.add(g);
  ctx.groups['arm:' + name] = g;      // 供面板开合间隙自检引用
  const baseBox = mesh(ctx, g, G.boxGeo(0.5, 0.5, 0.3), M.armJoint, name + '·基座');
  baseBox.position.set(base[0], base[1], base[2]);
  let p = new THREE.Vector3(base[0], base[1], base[2]);
  const joints = [];
  for (let i = 0; i < dirs.length; i++) {
    const d = new THREE.Vector3(...dirs[i]).normalize();
    const q = new THREE.Vector3().copy(p).addScaledVector(d, lens[i]);
    const mid = new THREE.Vector3().copy(p).add(q).multiplyScalar(0.5);
    const cyl = new THREE.CylinderGeometry(radii[i], radii[i], lens[i], 20);
    cyl.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d));
    cyl.translate(mid.x, mid.y, mid.z);
    mesh(ctx, g, cyl, M.armWhite, name + `·臂杆${i + 1}`);
    const j = mesh(ctx, g, new THREE.SphereGeometry(radii[i] * 1.5, 18, 14), M.armJoint, name + `·关节${i + 1}`);
    j.position.copy(q);
    joints.push(j);
    p = q;
  }
  const ee = mesh(ctx, g, new THREE.CylinderGeometry(radii[radii.length - 1] * 1.6, radii[radii.length - 1] * 1.6, 0.35, 20), M.armJoint, name + '·末端执行器');
  ee.position.copy(p);
  label(ctx, baseBox, name, src, new THREE.Vector3(0, 0, 0.3));
  return g;
}

// ---------------------------------------------------------------- 舱外载荷适配器阵列（合并为一个网格）
export function adapterArray(ctx, parent, { items, name, src = '' }) {
  // items: [{pos:[x,y,z], n:[nx,ny,nz]}]，每个 0.34 m 方形基板，外法线 n
  const geos = [];
  const S = 0.34, TH = 0.05;
  for (const it of items) {
    const b = G.boxGeo(S, S, TH);
    const n = new THREE.Vector3(...it.n).normalize();
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), n);
    b.applyQuaternion(q);
    const c = new THREE.Vector3(...it.pos).addScaledVector(n, TH / 2 - 0.008); // 背面埋入 8 mm
    b.translate(c.x, c.y, c.z);
    geos.push(b);
  }
  const m = mesh(ctx, parent, G.merge(geos), ctx.M.misc.adapter, name);
  label(ctx, m, name, src, new THREE.Vector3(0, 0, 0));
  return m;
}

// ---------------------------------------------------------------- 贴花（国旗 / CMS）
export function decal(ctx, parent, { tex, pos, n, w, h, name }) {
  const mat = new THREE.MeshStandardMaterial({
    map: tex, transparent: true, roughness: 0.6, metalness: 0.0,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, depthWrite: false,
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
  const nv = new THREE.Vector3(...n).normalize();
  m.position.set(...pos).addScaledVector(nv, 0.012);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), nv);
  m.renderOrder = 2;
  m.name = name;
  parent.add(m);
  ctx.meshes.push(m);
  return m;
}

// 圆柱面上的贴花位置：θ(度)、半径 R、轴向 x；返回 {pos, n}
export function onCyl(deg, R, x) {
  const a = G.th(deg);
  return { pos: [x, R * Math.sin(a), R * Math.cos(a)], n: [0, Math.sin(a), Math.cos(a)] };
}

// 弧形面板上的点：返回枢轴局部坐标与朝向（rotX 使盒体 +Z 指向径向）
export function panelPoint(panel, deg, d = 0, x = null) {
  const u = panel.userData, th = G.th(deg), thH = u.thH, R = u.R;
  const xx = x ?? (u.x0 + u.x1) / 2;
  return {
    pos: new THREE.Vector3(xx, (R + d) * Math.sin(th) - R * Math.sin(thH), (R + d) * Math.cos(th) - R * Math.cos(thH)),
    rotX: -th,
  };
}

// 在弧形面板上贴装盒体（w 沿舱轴、h 沿周向、t 沿径向，背面埋入 8 mm 避免共面）
export function panelBox(ctx, panel, { deg, x = null, w, h, t, d = 0, mat, name }) {
  const p = panelPoint(panel, deg, d + t / 2 - 0.008, x);
  const m = mesh(ctx, panel, G.boxGeo(w, h, t), mat, name);
  m.position.copy(p.pos);
  m.rotation.x = p.rotX;
  return m;
}

// 曲面贴花（国旗 / CMS）：贴合圆柱面并随面板一起转动
// w = 沿舱轴长度（贴图 U，U 增大 = 沿 +X 读向），h = 沿周向弧长（贴图 V，V 增大 = 朝天顶）
// 手性：t_U × t_V = 轴向 × 周向 = 外法线 → 贴图不镜像。
// 注意：周向弧长必须用 h（早期版本误用 w，贴图被拉伸到 w×w：国旗纵向拉伸 1.5 倍、CMS 拉伸 2 倍）
export function curvedDecal(ctx, panel, { tex, deg, x, w, h, name, seg = 8, d = 0.004 }) {
  const u = panel.userData, thH = u.thH, R = u.R;
  const a0 = G.th(deg) - (h / 2) / R, a1 = G.th(deg) + (h / 2) / R;
  const b = new G.MeshBuilder();
  const rows = [];
  for (let j = 0; j <= 1; j++) {
    const xx = x + (j - 0.5) * w, row = [];
    for (let i = 0; i <= seg; i++) {
      const a = a0 + (a1 - a0) * i / seg;
      row.push(b.v([xx, (R + d) * Math.sin(a) - R * Math.sin(thH), (R + d) * Math.cos(a) - R * Math.cos(thH)],
        [0, Math.sin(a), Math.cos(a)], j, i / seg));
    }
    rows.push(row);
  }
  for (let i = 0; i < seg; i++) b.quad(rows[0][i], rows[0][i + 1], rows[1][i + 1], rows[1][i]);
  const mat = new THREE.MeshStandardMaterial({
    map: tex, transparent: true, roughness: 0.6, metalness: 0.0,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, depthWrite: false,
  });
  const m = new THREE.Mesh(b.build(), mat);
  m.renderOrder = 2;
  m.name = name;
  panel.add(m);
  ctx.meshes.push(m);
  return m;
}
