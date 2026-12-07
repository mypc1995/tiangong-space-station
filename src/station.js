// 三舱组装：2022-11-03 完成的 T 字基本构型
// 世界坐标：X = 问天(+X) / 梦天(-X)；Y = 核心舱轴向（+Y 前向，节点舱中心在 Y=0）；Z = 天顶(+Z) / 对地(-Z)
import * as THREE from 'three';
import { createCtx } from './parts/common.js';
import { buildTianhe } from './parts/tianhe.js';
import { buildWentian, buildMengtian } from './parts/lab.js';

export const LAB_OFFSET_X = 1.83;   // 实验舱舱体端面（世界 |X|）。节点舱半径 1.4 + 侧向停泊口接口框 0.35 = 1.75 为接口框端面，
                                     // 实验舱对接机构自舱体端面向内 0.40 m 到对接面 ⇒ 对接面落在 |X| = 1.83 − 0.10 = 1.73（嵌入接口框 2 cm）

export function buildStation(M) {
  const ctx = createCtx(M);
  const root = new THREE.Group();
  root.name = '天宫空间站 T 字基本构型（2022-11-03 完成）';
  const tianhe = buildTianhe(ctx);
  tianhe.place(root);
  const wentian = buildWentian(ctx);
  wentian.place(root, 1);
  const mengtian = buildMengtian(ctx);
  mengtian.place(root, -1);
  root.updateMatrixWorld(true);
  return { root, ctx, modules: { tianhe, wentian, mengtian } };
}

// 面板动画：open 向 target 收敛，并写入枢轴旋转
export function stepPanels(ctx, dt) {
  const k = Math.min(1, dt * 6);
  for (const p of ctx.panels) {
    const u = p.userData;
    if (u.fixed) continue;
    if (Math.abs(u.target - u.open) > 0.01) {
      u.open += (u.target - u.open) * k;
      p.rotation[u.axis] = u.sign * u.open * Math.PI / 180;
    }
  }
}

export function setPanel(p, deg) {
  const u = p.userData;
  if (u.fixed) return;
  u.target = Math.max(0, Math.min(u.max, deg));
}
