// 天和核心舱（局部坐标：轴向 +X = 向后；θ=0 天顶，90° = 世界 +X 侧，270° = 世界 -X 侧）
import * as THREE from 'three';
import { P } from '../params.js';
import * as G from '../geo.js';
import * as C from './common.js';
import { decalTexture } from '../textures.js';

export function buildTianhe(ctx) {
  const M = ctx.M, S = P.tianhe, sg = S.seg;
  const g = new THREE.Group();
  g.name = '天和核心舱';
  // 布局（局部 X，合计 16.6 m）
  const Rn = S.nodeDia / 2, Rs = S.smallDia / 2, Rl = S.maxDia / 2, Rr = S.resourceDia / 2, Rch = S.rearDia / 2;
  const rNeck = S.nodeNeckRadius ?? 0.8;
  const sphereHalf = Math.sqrt(Rn * Rn - rNeck * rNeck);   // 球心 → 颈部交线的轴向距离
  const aftDeg = (S.nodeAftDeg ?? 45) * Math.PI / 180;      // 球体自赤道面向后延伸的角度
  const aftCone = S.nodeAftCone ?? 0.45;                     // 节点舱后锥长度
  const rAft = Rn * Math.sin(aftDeg);                        // 球体后端（收窄处）半径
  const X = {
    port0: 0.0,
    neck0: sg.fwdPort,                                   // 0.40 对接机构基座
    sphereJ: sg.fwdPort + sg.nodeNeck,                   // 颈部与球面交线
    node0: sg.fwdPort + sg.nodeNeck + sphereHalf - Rn,   // 球前极点（仅用于审计包络）
    nodeX: sg.fwdPort + sg.nodeNeck + sphereHalf,        // 球心 / 赤道面（4 个径向口所在平面）
    sphereA: 0,                                          // 球体后端（收窄处）
    small0: 0, cone0: 0, large0: 0, rear0: 0, res0: 0, resCyl0: 0,
    aft0: S.totalLength - sg.aftPort,      // 16.20
    end: S.totalLength,                    // 16.60
  };
  X.sphereA = X.nodeX + Rn * Math.cos(aftDeg);   // 球体自赤道面向后延伸 aftDeg 后收窄到 rAft
  X.small0 = X.sphereA + aftCone;                // 后锥末端 = 小柱段起点
  X.cone0 = X.small0 + sg.small;
  X.large0 = X.cone0 + sg.cone;
  X.rear0 = X.large0 + sg.large;
  X.res0 = X.rear0 + sg.rear;
  X.resCyl0 = X.res0 + 0.3;
  const nodeX = X.nodeX;                   // 节点舱球心（局部 X）

  // ---------------- 外壳（分片可开合）
  const matsWhite = { outer: M.shell.mliWhite, inner: M.shell.inner, edge: M.shell.frame };
  const matsPaint = { outer: M.shell.paint, inner: M.shell.inner, edge: M.shell.frame };
  const matsGold = { outer: M.shell.mliGold, inner: M.shell.frame, edge: M.shell.frame };
  const matsSilver = { outer: M.shell.mliSilver, inner: M.shell.frame, edge: M.shell.frame };

  // 节点舱球体（官方 S32/S33：球形舱体，直径 2.8 m，6 个开口；S35：2 对接口 + 2 停泊口 + 顶部出舱口）
  // 极角自前向轴量起——前极区（颈部交线 → 54°）8 片可开合；赤道环（54° → 赤道面）与后球环（赤道面 → 收窄处）
  // 被 4 个径向口接口框覆盖，8 片均设为固定。球体自赤道面继续向后延伸 aftDeg 后收窄，再经后锥接到小柱段，
  // 节点舱因此在外观上是一个独立的球形舱室，而不是核心舱前端的圆头。
  const phiNeck = Math.asin(rNeck / Rn);                    // 颈部与球面交线的极角
  const phiPort = Math.acos(0.78 / Rn);                     // 径向口接口框（外径 0.78）前缘所在极角
  const phiMid = Math.min(54 * Math.PI / 180, phiPort - 2 * Math.PI / 180);
  const phiAft = Math.PI / 2 + aftDeg;                      // 球体后端（收窄处）的极角
  const fixed8 = ['0-0', '0-1', '0-2', '0-3', '0-4', '0-5', '0-6', '0-7'];
  // 三环分别命名为 前极区 / 赤道环 / 后球环：面板名以「节点舱」为前缀，界面上节点舱因此独立成组
  const nodePolar = C.sphereRing(ctx, g, { name: '节点舱·前极区', cx: X.nodeX, R: Rn, phi0: phiNeck, phi1: phiMid, nGore: 8, nRing: 1, mats: matsWhite, thStart: -22.5, src: 'S32,S33,S35' });
  C.sphereRing(ctx, g, { name: '节点舱·赤道环', cx: X.nodeX, R: Rn, phi0: phiMid, phi1: Math.PI / 2, nGore: 8, nRing: 1, mats: matsWhite, thStart: -22.5, fixed: fixed8, src: 'S32,S33,S35' });
  C.sphereRing(ctx, g, { name: '节点舱·后球环', cx: X.nodeX, R: Rn, phi0: Math.PI / 2, phi1: phiAft, nGore: 8, nRing: 1, mats: matsWhite, thStart: -22.5, fixed: fixed8, src: 'S32,S33,S35' });
  // 节点舱后锥（固定整圈）：球体收窄处 → 小柱段起点。起点向前埋入球壳 2 cm，避免露缝；
  // 末端收满到小柱段直径 Rs、止于 X.small0（小柱段面板自 X.small0 + 壳板缝隙起，与其它舱段交界同一做法）。
  // 交界处不设凸出的对接框：官方实拍（中国科技馆 1:1 实物件、发射前实拍）该处为齐平的白色接缝/台阶，
  // 未见凸出的金属法兰；结构上的舱段接口由壳内侧的环形框（X.small0 处的 endFrame）与双向承压舱门承担。
  C.mesh(ctx, g, G.coneGeo({ r0: rAft, r1: Rs, x0: X.sphereA - 0.02, x1: X.small0 }), M.shell.mliWhite, '节点舱·后锥');
  // 后锥内表面（法线朝舱内），使节点舱在打开面板 / 隐藏外壳时仍是一个封闭舱室
  {
    const b = new G.MeshBuilder(), seg = 48, uvM = 1.8;
    const Pt = (r, a, x) => [x, r * Math.sin(a), r * Math.cos(a)], Nin = (a) => [0, -Math.sin(a), -Math.cos(a)];
    // 起点取球体内表面在同一极角处的截口，避免与球壳内表面之间出现台阶
    const Ri = Rn - P.shell.thickness, ri0 = Ri * Math.sin(aftDeg), xi0 = X.nodeX + Ri * Math.cos(aftDeg), ri1 = Rs - P.shell.thickness;
    for (let i = 0; i < seg; i++) {
      const a0 = i / seg * Math.PI * 2, a1 = (i + 1) / seg * Math.PI * 2;
      b.quad(b.v(Pt(ri0, a0, xi0), Nin(a0), a0 * ri0 / uvM, 0), b.v(Pt(ri0, a1, xi0), Nin(a1), a1 * ri0 / uvM, 0),
        b.v(Pt(ri1, a1, X.small0 - 0.01), Nin(a1), a1 * ri1 / uvM, aftCone / uvM), b.v(Pt(ri1, a0, X.small0 - 0.01), Nin(a0), a0 * ri1 / uvM, aftCone / uvM));
    }
    C.mesh(ctx, g, b.build(), M.shell.inner, '节点舱·后锥（内表面）');
  }
  // 小柱段前段 ±Y 两侧面板紧邻实验舱对接端，开启会与实验舱干涉，设为固定；
  // 天顶两片（0-0 / 1-0）被收拢状态的大机械臂遮挡，同样设为固定
  const smallPanels = C.hullRing(ctx, g, { name: '天和·小柱段', x0: X.small0, x1: X.cone0, R: Rs, nGore: 8, nRing: 2, mats: matsWhite, thStart: -22.5, evaGores: [1, 5], fixed: ['0-0', '1-0', '0-2', '0-6'], src: 'S1,S2' });
  const largePanels = C.hullRing(ctx, g, { name: '天和·大柱段', x0: X.large0, x1: X.rear0, R: Rl, nGore: 8, nRing: 2, mats: matsPaint, thStart: -22.5, evaGores: [3], src: 'S1,S2' });
  C.hullRing(ctx, g, { name: '天和·资源舱', x0: X.resCyl0, x1: X.aft0, R: Rr, nGore: 8, nRing: 1, mats: matsGold, thStart: -22.5, evaGores: [2, 6], src: 'S1' });

  // 环形框（节点舱赤道面处为球体结构环，位于球壳内侧）
  for (const x of [X.nodeX, X.small0, X.cone0, X.large0, X.rear0, X.resCyl0, X.aft0]) {
    const R = x < X.cone0 ? Rs : x < X.rear0 ? Rl : Rr;
    C.endFrame(ctx, g, { R, x });
  }

  // ---------------- 颈部 / 过渡锥 / 端段（固定）
  // 前向对接口颈部：自对接机构基座伸到球面（末端埋入球壳 2 cm，避免露缝）
  C.mesh(ctx, g, G.coneGeo({ r0: rNeck, r1: rNeck, x0: X.neck0, x1: X.sphereJ + 0.02 }), M.shell.mliWhite, '节点舱·前向对接口颈部');
  C.mesh(ctx, g, G.coneGeo({ r0: Rs, r1: Rl, x0: X.cone0, x1: X.large0 }), M.shell.mliWhite, '天和·过渡锥');
  // 过渡锥处的 4 个外置球形件：两张官方渲染（S24/S25）均可见，公开资料未说明其功能；
  // 直径与位置为估算。轴向完全落在过渡锥范围内（8.18–9.06 m），不与两侧可开合面板干涉。
  for (let i = 0; i < 4; i++) {
    const a = G.th(45 + i * 90);
    const sph = C.mesh(ctx, g, new THREE.SphereGeometry(0.44, 28, 18), M.shell.paint, `天和·过渡锥外置球形件 ${i + 1}`);
    sph.position.set(X.cone0 + 0.52, Math.sin(a) * 2.15, Math.cos(a) * 2.15);
    if (i === 0) C.label(ctx, sph, '外置球形件 ×4（功能未公开，直径与位置为估算）', 'S24,S25', new THREE.Vector3(0, 0, 0.5));
  }
  C.mesh(ctx, g, G.coneGeo({ r0: Rl, r1: Rch, x0: X.rear0, x1: X.rear0 + 0.4 }), M.shell.mliSilver, '天和·后端通道（锥）');
  C.mesh(ctx, g, G.coneGeo({ r0: Rch, r1: Rch, x0: X.rear0 + 0.4, x1: X.res0 }), M.shell.mliSilver, '天和·后端通道');
  C.mesh(ctx, g, G.coneGeo({ r0: Rch, r1: Rr, x0: X.res0, x1: X.resCyl0 }), M.shell.mliGold, '天和·资源舱前锥');
  C.mesh(ctx, g, G.coneGeo({ r0: Rr, r1: 0.80, x0: X.aft0, x1: X.end }), M.shell.mliGold, '天和·后向对接口过渡段');

  // ---------------- 对接机构
  const dockF = C.dockingMechanism(ctx, g, { name: '节点舱·前向对接口', dir: -1, src: 'S16' });
  dockF.position.set(X.neck0, 0, 0);
  const dockA = C.dockingMechanism(ctx, g, { name: '天和·后向对接口（货运飞船）', dir: 1, src: 'S16' });
  dockA.position.set(X.end, 0, 0);

  // 节点舱四个径向口：两个侧向停泊口（实验舱）、径向对接口（载人飞船）、天顶出舱口
  const portStub = (deg, name, len, ro, ri, src, isDock) => {
    const a = G.th(deg);
    const grp = new THREE.Group();
    grp.position.set(nodeX, 0, 0);
    grp.rotation.x = -a;                       // 把 +Z 转到该径向
    g.add(grp);
    // 接口框：沿径向（+Z）从舱壁内侧 0.3 m 起（埋入弧形舱壁，边缘不悬空）伸出 len
    C.mesh(ctx, grp, G.ringGeo({ ri, ro, x0: Rn - 0.3, x1: Rn + len, seg: 40 }).rotateY(-Math.PI / 2), M.shell.mliSilver, name + '·接口框');
    // 舱内舱门：封住该口，使节点舱成为可独立承压的舱室（直径与位置为示意）
    const hatch = C.mesh(ctx, grp, new THREE.CylinderGeometry(ri - 0.05, ri - 0.05, 0.04, 36).rotateX(Math.PI / 2).translate(0, 0, Rn - 0.26), M.misc.inMetal, name + '·舱门');
    C.mesh(ctx, grp, G.boxGeo(0.05, 0.26, 0.05).translate(0, 0, Rn - 0.30), M.misc.handrail, name + '·舱门手柄');
    C.label(ctx, hatch, name + ' 舱内舱门（示意）', '舱门直径与位置为估算', new THREE.Vector3(0, 0, -0.1));
    if (isDock) {
      const d = C.dockingMechanism(ctx, grp, { name, dir: 1, src, withTunnel: false });
      d.rotation.y = -Math.PI / 2;             // 机构沿 +Z（径向）伸出
      d.position.set(0, 0, Rn + len);
    }
    C.label(ctx, grp, name, src, new THREE.Vector3(0, 0, Rn + len + 0.3));
    return grp;
  };
  // 侧向停泊口：接口框伸出 0.35 m（端面 |X| = 1.75 m）；实验舱舱体端面在 |X| = 1.83 m，
  // 其对接机构对接面在舱体端面内侧 0.10 m ⇒ |X| = 1.73 m，与接口框端面贴合（嵌入 2 cm，导向板交错）
  // 径向对接口（载人飞船）在接口框上装整套对接机构
  portStub(90, '节点舱·侧向停泊口（问天）', 0.35, 0.78, 0.5, 'S5,S17,S35', false);
  portStub(270, '节点舱·侧向停泊口（梦天）', 0.35, 0.78, 0.5, 'S5,S17,S35', false);
  portStub(180, '节点舱·径向对接口（载人飞船）', 0.35, 0.78, 0.5, 'S5,S16,S35', true);

  // 节点舱出舱口（备份气闸舱，舱门约 85 cm）——可开合圆舱门
  {
    const grp = new THREE.Group();
    grp.position.set(nodeX, 0, 0);
    g.add(grp);
    // 出舱口框：沿天顶径向（+Z）伸出；外径 0.53 m 使其不越过天顶整片面板的 ±22.5° 边界
    C.mesh(ctx, grp, G.ringGeo({ ri: 0.43, ro: 0.53, x0: Rn - 0.2, x1: Rn + 0.26, seg: 40 }).rotateY(-Math.PI / 2), M.shell.mliSilver, '节点舱·出舱口框');
    const hatch = new THREE.Group();
    hatch.position.set(-0.44, 0, Rn + 0.30);   // 舱门盖在口框端面上方 5 mm
    grp.add(hatch);
    const disc = C.mesh(ctx, hatch, new THREE.CylinderGeometry(0.43, 0.43, 0.07, 40).rotateX(Math.PI / 2).translate(0.44, 0, 0), M.shell.mliWhite, '节点舱·出舱舱门');
    const wheel = C.mesh(ctx, hatch, G.ringGeo({ ri: 0.12, ro: 0.18, x0: 0, x1: 0.05, seg: 24 }).rotateY(-Math.PI / 2).translate(0.44, 0, 0.04), M.misc.dockMetal, '节点舱·舱门手柄');
    hatch.userData = { kind: 'panel', name: '节点舱·出舱舱门（备份气闸舱）', eva: true, src: 'S5', axis: 'y', sign: -1, open: 0, target: 0, max: 100 };
    ctx.panels.push(hatch);
    C.label(ctx, disc, '节点舱出舱口（备份气闸舱，舱门约 85 cm）', 'S5,S35', new THREE.Vector3(0.44, 0, 0.1));
  }

  // ---------------- 节点舱舱内：舱门与隔板（使节点舱成为可独立承压的独立舱室）
  // 官方（S34）：航天员从对接通道进入节点舱，要依次打开节点舱前舱门、节点舱后舱门（双向承压舱门）才进入核心舱
  {
    const discX = (r, x0, x1, seg = 40) => new THREE.CylinderGeometry(r, r, x1 - x0, seg).rotateZ(-Math.PI / 2).translate((x0 + x1) / 2, 0, 0);
    const rH = (S.nodeHatchDia ?? 0.8) / 2;
    // ① 节点舱后舱门（双向承压舱门）+ 后隔板：位于后锥末端，把节点舱与小柱段隔成两个承压舱段
    const xb = X.small0 - 0.10;
    C.mesh(ctx, g, G.ringGeo({ ri: rH + 0.01, ro: 1.22, x0: xb, x1: xb + 0.04, seg: 48 }), M.misc.inMetal, '节点舱·后隔板');
    const hatchA = C.mesh(ctx, g, discX(rH, xb - 0.03, xb + 0.02), M.misc.inMetalDark, '节点舱·后舱门（双向承压舱门）');
    C.mesh(ctx, g, G.boxGeo(0.05, 0.34, 0.05).translate(xb - 0.035, 0, 0), M.misc.handrail, '节点舱·后舱门手柄');
    C.label(ctx, hatchA, '节点舱后舱门（双向承压舱门）', 'S34', new THREE.Vector3(-0.05, 0, 0.3));
    // ② 节点舱前舱门：位于前向对接通道的舱内端（通道 Ø80 cm × 长约 1 m，S34）
    const xf = X.neck0 + 0.02 + P.docking.channelLen + 0.03;
    const hatchF = C.mesh(ctx, g, discX(0.55, xf, xf + 0.04), M.misc.inMetalDark, '节点舱·前舱门');
    C.mesh(ctx, g, G.boxGeo(0.05, 0.34, 0.05).translate(xf + 0.035, 0, 0), M.misc.handrail, '节点舱·前舱门手柄');
    C.label(ctx, hatchF, '节点舱前舱门', 'S34', new THREE.Vector3(0.05, 0, 0.3));
  }

  // ---------------- 舱内
  // 大柱段：3 台科学实验柜 + 1 台应用任务公用支持机柜；另一侧为锻炼区与就餐区
  const Rlarge = Rl - P.shell.thickness;
  for (const r of S.racksLarge) r.src = 'S3,S6';
  C.rackRow(ctx, g, {
    x0: X.large0 + 0.1, x1: X.rear0 - 0.1, racks: S.racksLarge, corridor: P.corridor, rack: P.rack, Rin: Rlarge, name: '天和·大柱段',
  });
  // 另一侧：锻炼区（跑台/自行车）与就餐区
  {
    const side = 1, yF = side * P.corridor.width / 2;
    const xa = X.large0 + 0.3, xb = X.rear0 - 0.3, L = xb - xa;
    const run = C.mesh(ctx, g, G.boxGeo(L * 0.42, 0.62, 0.12), M.misc.structDark, '天和·太空跑台');
    run.position.set(xa + L * 0.24, yF + side * 0.36, -0.92 + 0.06);
    C.label(ctx, run, '太空跑台（锻炼区）', 'S3', new THREE.Vector3(0, -side * 0.4, 0.2));
    const bike = C.mesh(ctx, g, new THREE.CylinderGeometry(0.28, 0.28, 0.12, 24).rotateX(Math.PI / 2), M.misc.orange, '天和·太空自行车');
    bike.position.set(xa + L * 0.52, yF + side * 0.36, -0.55);
    C.label(ctx, bike, '太空自行车（锻炼区）', 'S3', new THREE.Vector3(0, -side * 0.4, 0.3));
    const galley = C.mesh(ctx, g, G.boxGeo(L * 0.34, 0.55, 1.5), M.misc.rackBody, '天和·就餐区（食品加热/冷藏/饮水/折叠餐桌）');
    galley.position.set(xa + L * 0.82, yF + side * 0.32, -0.1);
    C.label(ctx, galley, '就餐区（食品加热 / 冷藏 / 饮水 / 可收放餐桌）', 'S3', new THREE.Vector3(0, -side * 0.4, 0.4));
    const table = C.mesh(ctx, g, G.boxGeo(0.7, 0.5, 0.04), M.misc.inFloor, '天和·折叠餐桌');
    table.position.set(xa + L * 0.82, yF - side * 0.3, -0.2);
  }
  C.cabinFit(ctx, g, { x0: X.large0 + 0.1, x1: X.rear0 - 0.1, corridor: P.corridor, Rin: Rlarge, name: '天和·大柱段' });

  // 小柱段：3 个睡眠区 + 1 个卫生区（示意排布）
  const smallCorr = { width: 0.9, height: 1.6 };
  const smallRack = { w: 1.0, h: 1.6, d: 0.55 };
  for (const r of S.racksSmall) r.src = 'S3';
  C.rackRow(ctx, g, { x0: X.small0 + 0.2, x1: X.cone0 - 0.2, racks: S.racksSmall, corridor: smallCorr, rack: smallRack, Rin: Rs - P.shell.thickness, name: '天和·小柱段' });
  C.cabinFit(ctx, g, { x0: X.small0 + 0.1, x1: X.cone0 - 0.1, corridor: smallCorr, Rin: Rs - P.shell.thickness, name: '天和·小柱段' });

  // 资源舱：推进剂贮箱 ×4 + 霍尔电推进器 ×4
  {
    const xm = (X.resCyl0 + X.aft0) / 2;
    for (let i = 0; i < S.propTanks; i++) {
      const a = G.th(45 + i * 90);
      const tank = C.mesh(ctx, g, new THREE.CapsuleGeometry(0.36, 0.7, 8, 20).rotateZ(Math.PI / 2), M.misc.tank, `天和·推进剂贮箱 ${i + 1}`);
      tank.position.set(xm, Math.sin(a) * 0.72, Math.cos(a) * 0.72);
      if (i === 0) C.label(ctx, tank, `推进剂贮箱 ×${S.propTanks}（示意）`, '贮箱数量与位置为估算', new THREE.Vector3(0, 0, 0.4));
    }
    for (let i = 0; i < S.hallThrusters; i++) {
      const a = G.th(i * 90);
      const th4 = C.mesh(ctx, g, new THREE.CylinderGeometry(0.13, 0.16, 0.34, 20).rotateZ(-Math.PI / 2), M.misc.thruster, `天和·HET-80 霍尔电推进器 ${i + 1}`);
      th4.position.set(X.aft0 + 0.12, Math.sin(a) * 1.18, Math.cos(a) * 1.18);
      if (i === 0) C.label(ctx, th4, `HET-80 霍尔电推进器 ×${S.hallThrusters}（单台 80 mN）`, 'S4', new THREE.Vector3(0.2, 0, 0.2));
    }
  }

  // ---------------- 通信：第三代中继终端天线（示意位置，随节点舱球面面板转动）
  // 官方记录天线在节点舱；球面赤道环被 4 个径向口占用，故装在前极区 45°/315° 两片球面面板上
  for (const [deg, nm] of [[45, 'A'], [315, 'B']]) {
    const pv = nodePolar[deg === 45 ? 1 : 7];
    const inv = pv.parent.inv;
    const ph = (phiNeck + phiMid) / 2, th = G.th(deg);
    const pos = new THREE.Vector3(X.nodeX - (Rn + 0.05) * Math.cos(ph), (Rn + 0.05) * Math.sin(ph) * Math.sin(th), (Rn + 0.05) * Math.sin(ph) * Math.cos(th)).applyMatrix4(inv);
    const dir = new THREE.Vector3(-Math.cos(ph) + 0.2, Math.sin(ph) * Math.sin(th), Math.sin(ph) * Math.cos(th)).normalize().transformDirection(inv);
    C.dishAntenna(ctx, pv, { pos: [pos.x, pos.y, pos.z], dir: [dir.x, dir.y, dir.z], radius: 0.42, name: `节点舱·中继终端天线 ${nm}（示意位置）`, src: 'S5' });
  }

  // 大型载荷挂点（官方：大柱段舱外 II 象限背风面）
  {
    const pl = C.panelBox(ctx, largePanels[3], { deg: 135, x: X.large0 + 1.2, w: 1.0, h: 0.8, t: 0.12, mat: M.misc.adapter, name: '天和·大型载荷挂点对接装置' });
    C.label(ctx, pl, '大型载荷挂点对接装置（大柱段舱外）', 'S6', new THREE.Vector3(0, 0, 0.2));
  }

  // ---------------- 太阳翼 ×2（单自由度，绕翼长轴转动）
  // 翼根位于小柱段后段，经展开支臂外伸到 rootRadial，保证任意转角下既不碰实验舱也不碰大柱段
  const wings = [];
  for (const s of [1, -1]) {
    const holder = new THREE.Group();
    holder.position.set(S.wing.rootX, s * S.wing.rootRadial, 0);
    if (s < 0) holder.rotation.z = Math.PI;       // 两翼电池片同向（+Z）
    g.add(holder);
    const w = C.solarWing(ctx, holder, {
      length: S.wing.length, blankets: 2, blanketW: (S.wing.width - 0.3) / 2, gap: 0.3, name: `天和·太阳翼 ${s > 0 ? 'A' : 'B'}`,
      src: 'S4,S24', band: false, nSeg: S.wing.nSeg, tipBand: false,
    });
    w.rotation.y = G.th(S.wing.pitch);
    w.userData.wing = { kind: 'tianhe', pitch: S.wing.pitch };
    wings.push(w);
    ctx.groups['tianheWing' + (s > 0 ? 'A' : 'B')] = w;
    const armLen = S.wing.rootRadial - Rs + 0.03;
    const br = C.mesh(ctx, g, G.boxGeo(0.5, armLen, 0.22), M.misc.structGrey, `天和·太阳翼 ${s > 0 ? 'A' : 'B'} 展开支臂`);
    br.position.set(S.wing.rootX, s * (Rs - 0.03 + armLen / 2), 0);
    C.label(ctx, br, '太阳翼展开支臂（估算：按 T 构型不干涉反推）', '翼根轴向位置与支臂长度为估算', new THREE.Vector3(0, 0, 0.2));
  }

  // ---------------- 大机械臂（10.2 m，收拢示意姿态）
  // 基座装在小柱段舱外（官方：小柱段舱外配置大机械臂），让开天顶出舱口，臂杆沿小柱段向后收拢
  C.roboticArm(ctx, g, {
    base: [X.small0 + 0.3, 0, Rs + 0.12],
    dirs: [[1, 0, 0.06], [-1, 0, 0.1]],
    lens: [4.6, 4.6],
    radii: [0.19, 0.17],
    name: '天和·大机械臂（10.2 m，收拢示意姿态）',
    src: 'S4',
  });

  // ---------------- 国旗 / CMS 标识（曲面贴花，随大柱段面板转动）
  // 方位对照官方渲染（S27）：天顶偏梦天一侧（θ = -45°），读向为节点舱→资源舱；
  // 国旗落在第一环外壳面板、CMS 标识落在第二环，各自完整位于所属面板内（不跨环缝）。
  const flag = decalTexture('flag'), cms = decalTexture('cms');
  C.curvedDecal(ctx, largePanels[7], { tex: flag, deg: -45, x: X.large0 + 1.89, w: 0.6, h: 0.4, name: '国旗' });
  C.curvedDecal(ctx, largePanels[15], { tex: cms, deg: -45, x: X.large0 + 2.46, w: 0.5, h: 0.25, name: 'CMS 标识' });

  return {
    group: g, X, nodeX, wings,
    nodeCenterWorldY: 0,
    place(root) {
      // 局部 +X -> 世界 -Y；节点舱中心落在世界 Y = 0
      g.rotation.z = -Math.PI / 2;
      g.position.set(0, nodeX, 0);
      root.add(g);
    },
  };
}
