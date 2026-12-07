// 问天 / 梦天实验舱共用建模
// 局部坐标：轴向 +X = 背离核心舱节点舱；θ=0 天顶（+Z），θ=90° = 局部 +Y
// 问天：局部 +Y = 世界 +Y；梦天：整体绕 Z 转 180°（局部 +Y = 世界 -Y），天顶保持 +Z
import * as THREE from 'three';
import { P } from '../params.js';
import * as G from '../geo.js';
import * as C from './common.js';
import { decalTexture } from '../textures.js';

const matsOf = (M) => ({
  white: { outer: M.shell.mliWhite, inner: M.shell.inner, edge: M.shell.frame },
  paint: { outer: M.shell.paint, inner: M.shell.inner, edge: M.shell.frame },
  silver: { outer: M.shell.mliSilver, inner: M.shell.frame, edge: M.shell.frame },
});

// 平板贴在圆柱面上（宽沿舱轴、高沿周向）；hinge: 'top' = 铰链在 θ 增大一侧
function tangentPanel(ctx, parent, { xc, R, deg, w, h, t = 0.04, mats, hinge = 'top', standoff = 0.06, name, max = 90, src = '', fixed = false }) {
  const holder = new THREE.Group();
  holder.position.set(xc, 0, 0);
  holder.rotation.x = -G.th(deg);
  parent.add(holder);
  const panel = G.makeFlatPanel({ w, h, t, mats, hinge, name, max, src });
  panel.position.set(0, 0, R + standoff);
  if (fixed) panel.userData.fixed = true;
  holder.add(panel);
  ctx.panels.push(panel);
  // 平台支座（固定在舱壁上，不随面板转动）
  const fy = hinge === 'top' ? h / 2 - 0.12 : -h / 2 + 0.12;
  const fr = C.mesh(ctx, holder, G.boxGeo(w - 0.3, 0.1, standoff + 0.005), ctx.M.misc.structGrey, name + '·支座');
  fr.position.set(0, fy, R + (standoff - 0.025) / 2);
  return { holder, panel };
}

// 在平板面板外表面贴装载荷适配器（pts: [u, v]，以面板中心为原点）
function panelAdapters(ctx, panel, pts, name, src) {
  const { ox, oy } = panel.userData;
  return C.adapterArray(ctx, panel, { items: pts.map(([u, v]) => ({ pos: [ox + u, oy + v, 0], n: [0, 0, 1] })), name, src });
}

const grid = (us, vs) => us.flatMap(u => vs.map(v => [u, v]));

// ---------------------------------------------------------------- 问天：气闸舱（外方内圆）
function buildAirlockBox(ctx, g, { X, S, title, MT }) {
  const M = ctx.M, gap = P.shell.gap, t = P.shell.thickness;
  const half = S.airlockBox / 2, rc = 0.25;
  const x0 = X.mid0, x1 = X.mid1, Lm = x1 - x0, xc = (x0 + x1) / 2;
  const Rin = S.airlockInnerDia / 2;
  const wF = Lm - 2 * gap, hF = 2 * (half - rc) - 2 * gap;

  // 三个整面：天顶（舱外暴露平台）、+Y 侧面、-Y 侧面
  const mk = (name, rotX, pos) => {
    const holder = new THREE.Group();
    holder.position.set(pos[0], pos[1], pos[2]);
    holder.rotation.x = rotX;
    g.add(holder);
    const p = G.makeFlatPanel({ w: wF, h: hF, t, mats: MT.paint, hinge: 'left', name: `${title}·气闸舱方形外壳·${name}`, max: P.panelOpenMax, src: 'S8' });
    holder.add(p);
    ctx.panels.push(p);
    return p;
  };
  const pZ = mk('天顶面（舱外暴露平台）', 0, [x0 + gap, 0, half]);
  const pY = mk('+Y 侧面', -Math.PI / 2, [x0 + gap, half, 0]);
  const pM = mk('-Y 侧面', Math.PI / 2, [x0 + gap, -half, 0]);

  // 对地面：围绕出舱口分成 4 块，中间留 1.3 m 方形开口
  const nH = new THREE.Group();
  nH.position.set(xc, 0, 0);
  nH.rotation.x = Math.PI;                     // 局部 +Z → 对地
  g.add(nH);
  const hole = S.evaHatchDia + 0.3;
  const sideW = (wF - hole) / 2, topH = (hF - hole) / 2;
  for (const [nm, u, v, w, h] of [
    ['左', -(hole / 2 + sideW / 2), 0, sideW - gap, hF],
    ['右', (hole / 2 + sideW / 2), 0, sideW - gap, hF],
    ['上', 0, (hole / 2 + topH / 2), hole - gap, topH - gap],
    ['下', 0, -(hole / 2 + topH / 2), hole - gap, topH - gap],
  ]) {
    const p = G.makeFlatPanel({ w, h, t, mats: MT.paint, hinge: 'left', name: `${title}·气闸舱方形外壳·对地面·${nm}`, max: P.panelOpenMax, src: 'S8' });
    p.position.set(u - w / 2, v, half);
    nH.add(p);
    ctx.panels.push(p);
  }
  // 出舱口基座（带圆孔）、口框、通道、舱门
  const plate = C.mesh(ctx, nH, G.roundRectGeo({ w: hole - 0.01, h: hole - 0.01, r: 0.02, t: 0.05, hole: { r: S.evaHatchDia / 2 + 0.02 } }), [MT.paint.outer, MT.paint.edge], `${title}·出舱口基座`);
  plate.position.set(0, 0, half - 0.005);
  const frame = C.mesh(ctx, nH, G.ringGeo({ ri: S.evaHatchDia / 2, ro: S.evaHatchDia / 2 + 0.14, x0: 0, x1: 0.14, seg: 40 }).rotateY(-Math.PI / 2), M.misc.dockMetal, `${title}·出舱口框`);
  frame.position.set(0, 0, half - 0.04);
  const tun = C.mesh(ctx, nH, G.ringGeo({ ri: S.evaHatchDia / 2, ro: S.evaHatchDia / 2 + 0.08, x0: 0, x1: 0.21, seg: 40 }).rotateY(-Math.PI / 2), M.misc.dockDark, `${title}·出舱通道`);
  tun.position.set(0, 0, Rin - 0.05);
  const hatch = new THREE.Group();
  hatch.position.set(-S.evaHatchDia / 2, 0, half + 0.105);
  nH.add(hatch);
  const disc = C.mesh(ctx, hatch, new THREE.CylinderGeometry(S.evaHatchDia / 2 - 0.01, S.evaHatchDia / 2 - 0.01, 0.07, 40).rotateX(Math.PI / 2).translate(S.evaHatchDia / 2, 0, 0), M.shell.mliWhite, `${title}·出舱舱门`);
  C.mesh(ctx, hatch, G.ringGeo({ ri: 0.12, ro: 0.18, x0: 0, x1: 0.05, seg: 24 }).rotateY(-Math.PI / 2).translate(S.evaHatchDia / 2, 0, 0.03), M.misc.dockMetal, `${title}·舱门手柄`);
  hatch.userData = { kind: 'panel', name: `${title}·出舱舱门（Ø${S.evaHatchDia} m）`, eva: true, src: 'S8', axis: 'y', sign: -1, open: 0, target: 0, max: 100 };
  ctx.panels.push(hatch);
  C.label(ctx, disc, `气闸舱出舱舱门（直径 ${S.evaHatchDia} m）`, 'S8', new THREE.Vector3(S.evaHatchDia / 2, 0, 0.1));

  // 四角圆角（固定）
  const fillet = (d0, d1, cy, cz, nm) => {
    const p = G.makeArcPanel({ R: rc, t, th0: G.th(d0) + gap / rc, th1: G.th(d1) - gap / rc, x0: x0 + gap, x1: x1 - gap, hinge: 'th0', mats: MT.paint, name: `${title}·气闸舱方形外壳·${nm}（固定）`, max: 0 });
    p.position.y += cy; p.position.z += cz;
    p.userData.fixed = true;
    g.add(p);
    ctx.panels.push(p);
  };
  fillet(0, 90, half - rc, half - rc, '天顶/+Y 圆角');
  fillet(270, 360, -(half - rc), half - rc, '天顶/-Y 圆角');
  fillet(90, 180, half - rc, -(half - rc), '对地/+Y 圆角');
  fillet(180, 270, -(half - rc), -(half - rc), '对地/-Y 圆角');

  // 前/后端板（圆角方形，盖住锥段端面）
  for (const [x, ry, nm] of [[x0 - 0.01, -Math.PI / 2, '前端板'], [x1 + 0.01, Math.PI / 2, '后端板']]) {
    const pl = C.mesh(ctx, g, G.roundRectGeo({ w: 2 * half - 0.02, h: 2 * half - 0.02, r: rc, t: 0.06 }), [MT.paint.outer, MT.paint.edge], `${title}·气闸舱方形外壳·${nm}`);
    pl.rotation.y = ry;
    pl.position.set(x, 0, 0);
  }

  // 内部圆柱气闸（内圆）
  const cyl = C.mesh(ctx, g, G.ringGeo({ ri: Rin - 0.05, ro: Rin, x0: x0 + 0.05, x1: x1 - 0.05, seg: 48, uvM: 1.8 }), M.shell.paint, `${title}·气闸舱圆柱舱体（内圆）`);
  C.label(ctx, cyl, `气闸舱圆柱舱体（外方内圆，内径约 ${S.airlockInnerDia} m）`, 'S8', new THREE.Vector3(0, 0, Rin + 0.1));
  // 四角夹层设备（示意）
  for (const [sy, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
    const eq = C.mesh(ctx, g, G.boxGeo(Lm - 0.5, 0.34, 0.34), M.misc.inMetal, `${title}·气闸舱设备（示意）`);
    eq.position.set(xc, sy * 1.3, sz * 1.3);
    if (sy === 1 && sz === 1) C.label(ctx, eq, '气闸舱设备 / 热控组件（夹层，示意）', '夹层设备为示意', new THREE.Vector3(0, 0, 0.25));
  }

  // 舱外载荷适配器 22 个：天顶 12（4×3）+ 两侧各 5
  panelAdapters(ctx, pZ, grid([-1.05, -0.35, 0.35, 1.05], [-0.9, 0, 0.9]), `${title}·舱外载荷适配器（天顶面 12 个）`, 'S7,S8,S22');
  panelAdapters(ctx, pY, [-1.2, -0.6, 0, 0.6, 1.2].map(u => [u, -0.55]), `${title}·舱外载荷适配器（+Y 侧面 5 个）`, 'S7,S8');
  panelAdapters(ctx, pM, [-1.2, -0.6, 0, 0.6, 1.2].map(u => [u, 0.55]), `${title}·舱外载荷适配器（-Y 侧面 5 个）`, 'S7,S8');
}

// ---------------------------------------------------------------- 梦天：载荷舱 + 货物气闸舱 + 暴露平台
function buildPayloadCabin(ctx, g, { X, S, title, MT }) {
  const M = ctx.M, gap = P.shell.gap, t = P.shell.thickness;
  const R = S.payloadDia / 2, x0 = X.mid0, x1 = X.mid1, xc = (x0 + x1) / 2, Lm = x1 - x0;
  const gapAng = gap / R;
  // 外壳 8 片：0 天顶（展开式平台）、3 固定平台、4 货物气闸舱门、5 展开式平台（朝地）固定，其余可开合
  const fixedG = new Set([0, 3, 5]);
  const panels = {};
  for (let gi = 0; gi < 8; gi++) {
    if (gi === 4) continue;
    const a0 = -22.5 + 45 * gi, a1 = a0 + 45;
    const p = G.makeArcPanel({
      R, t, th0: G.th(a0) + gapAng, th1: G.th(a1) - gapAng, x0: x0 + gap, x1: x1 - gap,
      hinge: gi % 2 === 0 ? 'th0' : 'th1', mats: MT.white,
      name: `${title}·载荷舱·${fixedG.has(gi) ? '固定外壳面板' : '外壳面板'} A${gi + 1}`, max: P.panelOpenMax, src: 'S11,S20',
    });
    if (fixedG.has(gi)) p.userData.fixed = true;
    g.add(p);
    ctx.panels.push(p);
    panels[gi] = p;
  }
  // 货物气闸舱门所在扇区（θ=157.5°~202.5°）：门框两侧补两块外壳板，避免门框周围露空
  const frHalf = 0.8 + gap;                                    // 门框半宽 + 缝
  for (const [nm, xa, xb] of [['门框内侧段', x0 + gap, xc - frHalf], ['门框外侧段', xc + frHalf, x1 - gap]]) {
    const p = G.makeArcPanel({
      R, t, th0: G.th(157.5) + gapAng, th1: G.th(202.5) - gapAng, x0: xa, x1: xb,
      hinge: 'th0', mats: MT.white, name: `${title}·载荷舱·外壳面板 A5·${nm}`, max: P.panelOpenMax, src: 'S11,S20',
    });
    g.add(p);
    ctx.panels.push(p);
  }
  C.endFrame(ctx, g, { R, x: x0 });
  C.endFrame(ctx, g, { R, x: x1 });

  // 货物气闸舱外舱门（1.2 m 方形，自动弧形滑移，面向地球）
  const dw = S.cargoDoorW;
  const dH = new THREE.Group();
  dH.position.set(xc, 0, 0);
  dH.rotation.x = Math.PI;                     // 局部 +Z → 对地
  g.add(dH);
  const frame = C.mesh(ctx, dH, G.roundRectGeo({ w: 1.6, h: 1.6, r: 0.12, t: 0.33, hole: { w: dw, h: dw, r: 0.1 } }), [MT.paint.outer, MT.paint.edge], `${title}·货物气闸舱门框`);
  frame.position.set(0, 0, R + 0.03);
  const door = G.makeRoundRectPanel({ w: dw - 0.01, h: dw - 0.01, r: 0.09, t: 0.05, mats: MT.paint, name: `${title}·货物气闸舱外舱门（${dw} m 方形·自动弧形滑移）`, max: 32, slide: true, eva: true, src: 'S14,S21' });
  door.children[0].position.set(0, 0, R + 0.14);   // 门体凸出门框 6 cm，滑移时不与门框侧壁相交
  door.userData.sign = 1;                           // 朝 +Y（固定式暴露平台一侧）滑移：该侧适配器在 103°–127°，门全开 32° 时最近 7.8 cm
  dH.add(door);
  ctx.panels.push(door);
  C.label(ctx, door.children[0], `货物气闸舱外舱门（宽 ${dw} m，方形自动弧形滑移，面向地球）`, 'S14,S21', new THREE.Vector3(0, 0, 0.1));

  // 暴露平台：展开式（对天 12 + 朝地 12）+ 固定式（对地 13）
  const g12 = grid([-1.05, -0.35, 0.35, 1.05], [-0.45, 0, 0.45]);
  const g13 = [[-1.12, 0.45], [-0.56, 0.45], [0, 0.45], [0.56, 0.45], [1.12, 0.45], [-0.84, 0], [-0.28, 0], [0.28, 0], [0.84, 0], [-0.84, -0.45], [-0.28, -0.45], [0.28, -0.45], [0.84, -0.45]];
  const mkPlat = (deg, pts, name, fixed) => {
    const { panel } = tangentPanel(ctx, g, { xc, R, deg, w: Lm - 0.3, h: 1.5, t: 0.04, mats: MT.white, hinge: 'top', standoff: 0.06, name, max: 90, src: 'S20,S23', fixed });
    panelAdapters(ctx, panel, pts, `${name}·载荷适配器 ×${pts.length}`, 'S20');
    return panel;
  };
  const pz = mkPlat(0, g12, `${title}·展开式暴露平台（对天）`, false);
  const pn = mkPlat(225, g12, `${title}·展开式暴露平台（朝地）`, false);
  mkPlat(135, g13, `${title}·固定式暴露平台（对地）`, true);
  // T 字构型（2022-11）状态下展开式平台已展开
  for (const p of [pz, pn]) { p.userData.open = 90; p.userData.target = 90; p.rotation.x = -G.th(90); }

  // 货物气闸舱（双舱嵌套：同轴置于载荷舱内部，官方 Ø2.2 m、8 m³）
  const ra = S.cargoAirlockDia / 2, wall = 0.04;
  const La = S.cargoAirlockVol / (Math.PI * ra * ra);        // 由 8 m³ 与 Ø2.2 m 推得轴向长 ≈ 2.1 m
  const cx0 = xc - La / 2, cx1 = xc + La / 2;
  const ch = new THREE.Group();
  ch.name = `${title}·货物气闸舱`;
  g.add(ch);
  // 筒壁：外舱门所在扇区（θ=180°）留缺口，缺口轴向仅宽通道宽度，其余整圈
  const gHalf = Math.asin((dw / 2 + 0.02) / ra);              // 门洞半角
  const ductW = dw + 0.12;                                    // 通道轴向宽
  const mAx = (La - ductW) / 2;
  const thD = Math.PI;
  const arcWall = (th0, th1, xa, xb, nm) => C.mesh(ctx, ch, G.arcPanelGeometry({
    R: ra, t: wall, th0, th1, x0: xa, x1: xb, segTh: Math.max(6, Math.round((th1 - th0) * 14)), uvM: 1.2,
  }), M.misc.inWhite, `${title}·货物气闸舱筒壁${nm}`);
  const wallMain = arcWall(thD + gHalf, thD + Math.PI * 2 - gHalf, cx0, cx1, '（主体）');
  if (mAx > 0.02) {
    arcWall(thD - gHalf, thD + gHalf, cx0, cx0 + mAx, '（内侧段）');
    arcWall(thD - gHalf, thD + gHalf, cx1 - mAx, cx1, '（外侧段）');
  }
  C.label(ctx, wallMain, `货物气闸舱（Ø${S.cargoAirlockDia} m、约 ${S.cargoAirlockVol} m³，同轴嵌套于载荷舱内）`, 'S11,S14,S29', new THREE.Vector3(xc, 0, ra + 0.15));
  // 端壁：内侧（通往工作舱）留方形内舱门洞，外侧封闭
  const capIn = C.mesh(ctx, ch, G.roundRectGeo({ w: 2 * ra - 0.02, h: 2 * ra - 0.02, r: ra - 0.01, t: wall, hole: { w: 1.0, h: 1.0, r: 0.06 } }), M.misc.inWhite, `${title}·货物气闸舱内端壁（留内舱门洞）`);
  capIn.rotation.y = -Math.PI / 2;
  capIn.position.set(cx0 + 0.01, 0, 0);                   // 内缩 10 mm：端面不与筒壁轴向端面共面
  const capOut = C.mesh(ctx, ch, G.roundRectGeo({ w: 2 * ra - 0.02, h: 2 * ra - 0.02, r: ra - 0.01, t: wall }), M.misc.inWhite, `${title}·货物气闸舱外端壁`);
  capOut.rotation.y = Math.PI / 2;
  capOut.position.set(cx1 - 0.01, 0, 0);
  // 外舱门通道（载荷舱夹层内，连接外壳舱门与气闸舱筒壁缺口）
  const dz0 = Math.sqrt((ra - wall) ** 2 - (dw / 2 + 0.02) ** 2);   // 侧壁内端：贴到筒壁内表面
  const dz1 = R - t - 0.005;                                          // 外壳内表面
  for (const sy of [-1, 1]) {
    const m = C.mesh(ctx, dH, G.boxGeo(ductW, 0.04, dz1 - dz0), M.misc.inWhite, `${title}·外舱门通道侧壁`);
    m.position.set(0, sy * (dw / 2 + 0.04), (dz0 + dz1) / 2);
  }
  for (const sx of [-1, 1]) {                                        // 端壁：内缘贴合筒壁外表面圆弧
    const b = new G.MeshBuilder();
    const xs = sx * (ductW / 2 - 0.02), y1 = dw / 2 + 0.06, n = 16;
    for (const nx of [1, -1]) for (let i = 0; i < n; i++) {
      const ya = -y1 + 2 * y1 * i / n, yb = -y1 + 2 * y1 * (i + 1) / n;
      const za = Math.sqrt(ra * ra - ya * ya), zb = Math.sqrt(ra * ra - yb * yb);
      b.quad(b.v([xs, ya, za], [nx, 0, 0]), b.v([xs, yb, zb], [nx, 0, 0]), b.v([xs, yb, dz1], [nx, 0, 0]), b.v([xs, ya, dz1], [nx, 0, 0]));
    }
    C.mesh(ctx, dH, b.build(), M.misc.inWhite, `${title}·外舱门通道端壁`);
  }
  // 载荷转移机构（沿舱轴伸缩、可绕轴转 90°）+ 货物
  const env = S.transferEnvelope;
  const cargo = C.mesh(ctx, ch, G.boxGeo(env[0], env[1], env[2]), M.misc.orange, `${title}·货物（包络 ${env.join('×')} m）`);
  cargo.position.set(xc, 0, 0);
  const plate = C.mesh(ctx, ch, G.boxGeo(env[0] + 0.15, env[1] + 0.1, 0.05), M.misc.inMetal, `${title}·载荷转移机构·托板`);
  plate.position.set(xc, 0, -(env[2] / 2 + 0.03));
  for (const sy of [-1, 1]) {
    const rail = C.mesh(ctx, ch, G.boxGeo(La - 0.1, 0.06, 0.06), M.misc.inMetalDark, `${title}·载荷转移机构·导轨`);
    rail.position.set(xc, sy * (env[1] / 2 + 0.12), 0);
  }
  C.label(ctx, plate, `载荷转移机构（运送能力 ${S.transferMechLoad} kg，货物包络 ${env.join('×')} m）`, 'S14,S21', new THREE.Vector3(0, 0, -0.2));
  // 内舱门（通往工作舱，位于舱轴上）
  const ih = new THREE.Group();
  ih.position.set(cx0 - 0.045, 0, 0);
  ih.rotation.y = -Math.PI / 2;
  ch.add(ih);
  const inner = G.makeFlatPanel({ w: 1.0, h: 1.0, t: 0.04, mats: MT.paint, hinge: 'left', name: `${title}·货物气闸舱内舱门（通往工作舱）`, max: 90, src: 'S14,S21' });
  ih.add(inner);
  ctx.panels.push(inner);

  // 载荷舱夹层：舱外流体回路等设备（示意）
  for (const sy of [-1, 1]) {
    const fb = C.mesh(ctx, g, G.boxGeo(1.6, 0.5, 0.4), M.misc.inMetal, `${title}·舱外流体回路设备（示意）`);
    fb.position.set(xc, sy * 0.85, 1.45);                    // 夹层：气闸舱筒壁（r=1.1）与外壳内表面（r=2.04）之间
    if (sy === 1) C.label(ctx, fb, '舱外流体回路设备（载荷舱夹层，示意）', 'S19：载荷舱夹层内安装舱外流体回路等设备', new THREE.Vector3(0, 0, 0.3));
  }
  C.mesh(ctx, g, G.tubeGeo([[x0 + 0.3, 0, 1.3], [xc, 0, 1.45], [x1 - 0.3, 0, 1.3]], 0.04, 8, 16), M.misc.pipeCool, `${title}·流体回路管路（示意）`);

  // 微小飞行器在轨释放机构
  const rel = C.panelBox(ctx, panels[6], { deg: 270, x: xc, w: 0.9, h: 0.6, t: 0.35, mat: M.misc.structDark, name: `${title}·微小飞行器释放机构` });
  C.label(ctx, rel, '微小飞行器在轨释放机构（百公斤级 / 立方星）', 'S14', new THREE.Vector3(0, 0, 0.25));
}

// ---------------------------------------------------------------- 主构建
export function buildLab(ctx, cfg) {
  const { key, S, title, mid, srcMain, srcRacks } = cfg;
  const M = ctx.M, sg = S.seg, L = P.lab, MT = matsOf(M);
  const g = new THREE.Group();
  g.name = title;
  const R = S.dia / 2, Rr = L.resourceDia / 2, gap = P.shell.gap;
  const midLen = mid === 'airlock' ? sg.airlock : sg.payload;
  const X = {};
  X.cone0 = sg.dock;
  X.work0 = X.cone0 + sg.fwdCone;
  X.work1 = X.work0 + sg.work;
  X.mid0 = X.work1 + sg.aftCone;
  X.mid1 = X.mid0 + midLen;
  X.res0 = X.mid1;
  X.res1 = X.res0 + sg.resource;
  X.end = X.res1 + sg.truss;

  // 对接机构（朝 -X，与核心舱节点舱侧向停泊口对接）；x = sg.dock 为舱体端面
  const dock = C.dockingMechanism(ctx, g, { name: `${title}·对接机构`, dir: -1, src: 'S16' });
  dock.position.set(X.cone0, 0, 0);
  // 前锥
  C.mesh(ctx, g, G.coneGeo({ r0: 0.80, r1: R, x0: X.cone0, x1: X.work0 }), M.shell.mliWhite, `${title}·前锥`);
  // 工作舱外壳（8 片 × 2 环）
  const workPanels = C.hullRing(ctx, g, { name: `${title}·工作舱`, x0: X.work0, x1: X.work1, R, nGore: 8, nRing: 2, mats: MT.paint, thStart: -22.5, evaGores: [1, 5], src: srcMain });
  for (const x of [X.work0, (X.work0 + X.work1) / 2, X.work1]) C.endFrame(ctx, g, { R, x });
  // 后锥
  const midR = mid === 'airlock' ? S.airlockBox / 2 - 0.05 : S.payloadDia / 2;
  C.mesh(ctx, g, G.coneGeo({ r0: R, r1: midR, x0: X.work1, x1: X.mid0 }), M.shell.mliWhite, `${title}·后锥`);
  // 中段
  if (mid === 'airlock') buildAirlockBox(ctx, g, { X, S, title, MT });
  else buildPayloadCabin(ctx, g, { X, S, title, MT });

  // 资源舱
  C.mesh(ctx, g, G.coneGeo({ r0: midR, r1: Rr, x0: X.res0, x1: X.res0 + 0.3 }), M.shell.mliWhite, `${title}·资源舱前锥`);
  const resPanels = C.hullRing(ctx, g, { name: `${title}·资源舱`, x0: X.res0 + 0.3, x1: X.res1 - 0.35, R: Rr, nGore: 8, nRing: 1, mats: MT.white, thStart: -22.5, evaGores: [1, 5], src: srcMain });
  C.mesh(ctx, g, G.coneGeo({ r0: Rr, r1: 0.75, x0: X.res1 - 0.35, x1: X.res1 }), M.shell.mliSilver, `${title}·资源舱后锥`);
  C.endFrame(ctx, g, { R: Rr, x: X.res0 + 0.3 });
  C.endFrame(ctx, g, { R: Rr, x: X.res1 - 0.35 });

  // 资源舱内部：推进剂贮箱 ×4（+ 控制力矩陀螺 ×4）
  {
    const xm = (X.res0 + 0.3 + X.res1 - 0.35) / 2;
    for (let i = 0; i < L.propTanks; i++) {
      const a = G.th(45 + i * 90);
      const tank = C.mesh(ctx, g, new THREE.CapsuleGeometry(0.34, 0.6, 8, 20).rotateZ(Math.PI / 2), M.misc.tank, `${title}·推进剂贮箱 ${i + 1}`);
      tank.position.set(xm, Math.sin(a) * 0.85, Math.cos(a) * 0.85);
      if (i === 0) C.label(ctx, tank, `推进剂贮箱 ×${L.propTanks}（示意）`, '贮箱数量与位置为估算', new THREE.Vector3(0, 0, 0.4));
    }
    if (S.cmg) {
      for (let i = 0; i < S.cmg; i++) {
        const a = G.th(i * 90);
        const c = C.mesh(ctx, g, new THREE.CylinderGeometry(0.26, 0.26, 0.3, 24).rotateZ(Math.PI / 2), M.misc.structGrey, `${title}·控制力矩陀螺 ${i + 1}`);
        c.position.set(xm, Math.sin(a) * 1.3, Math.cos(a) * 1.3);
        if (i === 0) C.label(ctx, c, `控制力矩陀螺 ×${S.cmg}`, 'S9', new THREE.Vector3(0, 0, 0.3));
      }
    }
  }

  // 工作舱内部：实验机柜（官方清单）+ 管线/风管/货物（示意）
  for (const r of S.racks) r.src = srcRacks;
  C.rackRow(ctx, g, { x0: X.work0 + 0.05, x1: X.work1 - 0.05, racks: S.racks, corridor: P.corridor, rack: P.rack, Rin: R - P.shell.thickness, name: `${title}·工作舱` });
  C.cabinFit(ctx, g, { x0: X.work0 + 0.05, x1: X.work1 - 0.05, corridor: P.corridor, Rin: R - P.shell.thickness, name: `${title}·工作舱` });

  // 通信天线（资源舱天顶，随面板转动）
  {
    const pp = C.panelPoint(resPanels[0], 0, -0.02, X.res0 + 0.6);
    C.dishAntenna(ctx, resPanels[0], { pos: [pp.pos.x, pp.pos.y, pp.pos.z], dir: [0, 0, 1], radius: 0.42, name: `${title}·中继天线（示意位置）`, src: 'S9' });
  }

  // 云台灯 ×2 + 高清摄像机 ×4（问天，官方）
  if (S.gimbalLamps) {
    [[0, 8], [90, 10]].forEach(([deg, gi], i) => {
      C.panelBox(ctx, workPanels[gi], { deg, x: X.work1 - 1.2, w: 0.22, h: 0.22, t: 0.16, mat: M.misc.structGrey, name: `${title}·云台灯基座 ${i + 1}` });
      const pp = C.panelPoint(workPanels[gi], deg, 0.2, X.work1 - 1.2);
      const lamp = C.mesh(ctx, workPanels[gi], new THREE.SphereGeometry(0.1, 16, 12), M.misc.lamp, `${title}·云台灯 ${i + 1}`);
      lamp.position.copy(pp.pos);
      lamp.castShadow = false;
      C.label(ctx, lamp, `云台照明灯 ×${S.gimbalLamps}`, 'S9', new THREE.Vector3(0, 0, 0.15));
    });
  }
  if (S.hdCameras) {
    [[0, 0], [90, 2], [180, 4], [315, 7]].forEach(([deg, gi], i) => {
      const cam = C.panelBox(ctx, workPanels[gi], { deg, x: X.work0 + 0.9, w: 0.2, h: 0.16, t: 0.14, mat: M.misc.camera, name: `${title}·高清摄像机 ${i + 1}` });
      if (i === 0) C.label(ctx, cam, `高清摄像机 ×${S.hdCameras}`, 'S9', new THREE.Vector3(0, 0, 0.12));
    });
  }

  // 小机械臂（问天，5 m，收拢示意姿态；装在 +Y 侧，避开核心舱太阳翼）
  if (S.smallArmLength) {
    const bx = X.work1 + 0.35;
    const br = C.mesh(ctx, g, G.boxGeo(0.3, 0.34, 0.26), M.misc.structGrey, `${title}·小机械臂基座支架`);
    br.position.set(bx, 1.78, -0.9);
    C.roboticArm(ctx, g, {
      base: [bx, 1.9, -0.9], dirs: [[1, 0, 0], [-1, 0, -0.12]], lens: [2.4, 2.4], radii: [0.1, 0.09],
      name: `${title}·小机械臂（${S.smallArmLength} m，收拢示意姿态）`, src: 'S9',
    });
  }

  // 国旗 / CMS 标识（曲面贴花，随工作舱面板转动）
  // 方位对照官方渲染与在轨后视实拍（S27）：问天在背向前向的一侧、梦天在朝前向的一侧（局部 θ = -45°），
  // 位于工作舱靠节点舱一端（距对接面约 3.3 m），读向为节点舱→外端；
  // 尺寸按官方影像量测（国旗约 0.6 × 0.4 m，CMS 标识约 0.5 × 0.25 m，长轴均沿舱轴）。
  const flag = decalTexture('flag'), cms = decalTexture('cms');
  C.curvedDecal(ctx, workPanels[7], { tex: flag, deg: -45, x: X.work0 + 2.0, w: 0.6, h: 0.4, name: '国旗' });
  C.curvedDecal(ctx, workPanels[7], { tex: cms, deg: -45, x: X.work0 + 2.55, w: 0.5, h: 0.25, name: 'CMS 标识' });

  // 尾部短桁架（固定）+ 端部横梁与两套柔性太阳翼
  // 太阳翼沿天顶/对地（±Z）展开，翼面宽度沿舱轴 —— 对照在轨后视实拍与 2022 构型渲染（S25）
  // 双自由度对日定向：yaw 绕舱轴，roll 绕翼长轴
  const tr = C.tailTruss(ctx, g, { x0: X.res1, len: sg.truss - 0.34, name: `${title}·尾部桁架`, src: 'S9,S15' });
  const yawG = new THREE.Group();
  yawG.name = `${title}·对日定向（绕舱轴）`;
  g.add(yawG);
  const beam = C.mesh(ctx, yawG, G.boxGeo(0.34, 0.34, L.wingHalfSpan * 2), M.misc.truss, `${title}·尾部桁架·端部横梁`);
  beam.position.set(tr.xEnd, 0, 0);
  C.label(ctx, beam, '尾部桁架端部横梁（沿天顶/对地方向，承载两侧太阳翼）', 'S9,S15,S25', new THREE.Vector3(0, 0, 0.25));
  const wings = [];
  for (const s of [1, -1]) {
    const holder = new THREE.Group();
    holder.position.set(tr.xEnd, 0, s * (L.wingHalfSpan + 0.01));
    holder.rotation.x = s > 0 ? Math.PI / 2 : -Math.PI / 2;   // 翼长轴（局部 +Y）-> ±Z
    yawG.add(holder);
    const w = C.solarWing(ctx, holder, {
      length: S.wing.length, blankets: 2, blanketW: S.wing.blanketWidth, gap: S.wing.boomGap,
      band: true, bandPos: S.wing.bandPos, name: `${title}·太阳翼 ${s > 0 ? 'A（天顶）' : 'B（对地）'}`, src: 'S9,S15,S22',
    });
    w.rotation.y = G.th(S.wing.roll) + (s > 0 ? Math.PI : 0);    // 两翼电池片同向（局部 +Y）
    w.userData.wing = { kind: key, roll: S.wing.roll, rollBase: s > 0 ? Math.PI : 0 };
    wings.push(w);
    ctx.groups[`${key}Wing${s > 0 ? 'A' : 'B'}`] = w;
  }
  // 梦天整体绕 Z 转 180°（局部 +Y = 世界 -Y）：对日定向组再转 180°，使两舱太阳翼电池片同朝世界 +Y
  const yawBase = key === 'mengtian' ? Math.PI : 0;
  yawG.rotation.x = G.th(S.wing.yaw) + yawBase;
  yawG.userData.yawBase = yawBase;
  ctx.groups[`${key}Yaw`] = yawG;

  return {
    group: g, X, wings, yawG, R,
    place(root, side) {
      // side = +1：问天（世界 +X）；-1：梦天（世界 -X，绕 Z 转 180°，天顶保持 +Z）
      if (side > 0) { g.rotation.set(0, 0, 0); g.position.set(1.83, 0, 0); }
      else { g.rotation.z = Math.PI; g.position.set(-1.83, 0, 0); }
      root.add(g);
    },
  };
}

export function buildWentian(ctx) {
  return buildLab(ctx, { key: 'wentian', S: P.wentian, title: '问天实验舱', mid: 'airlock', srcMain: 'S7,S8', srcRacks: 'S7,S9' });
}

export function buildMengtian(ctx) {
  return buildLab(ctx, { key: 'mengtian', S: P.mengtian, title: '梦天实验舱', mid: 'payload', srcMain: 'S11,S20', srcRacks: 'S12,S13' });
}
