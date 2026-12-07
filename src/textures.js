// 程序化纹理：多层隔热膜褶皱、白色喷涂、柔性太阳翼电池片、载荷适配器基板、舱内面板、
// 国旗/CMS 标识、地球背景。全部用 canvas 生成，不依赖任何外部图片。
import * as THREE from 'three';

export function rng(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function mk(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}

// 高度图 -> 法线图（three.js 约定：绿通道向上；canvas y 向下，故 ny 取 +dH/dy）
function heightToNormal(src, strength) {
  const w = src.width, h = src.height;
  const sd = src.getContext('2d').getImageData(0, 0, w, h).data;
  const out = mk(w, h);
  const octx = out.getContext('2d');
  const od = octx.createImageData(w, h);
  const H = (x, y) => sd[((((y % h) + h) % h) * w + (((x % w) + w) % w)) * 4] / 255;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const dx = (H(x + 1, y) - H(x - 1, y)) * strength;
      const dy = (H(x, y + 1) - H(x, y - 1)) * strength;
      const nx = -dx, ny = dy, nz = 1;
      const l = Math.hypot(nx, ny, nz);
      const i = (y * w + x) * 4;
      od.data[i] = (nx / l * 0.5 + 0.5) * 255;
      od.data[i + 1] = (ny / l * 0.5 + 0.5) * 255;
      od.data[i + 2] = (nz / l * 0.5 + 0.5) * 255;
      od.data[i + 3] = 255;
    }
  }
  octx.putImageData(od, 0, 0);
  return out;
}

function tex(canvas, { srgb = true, repeat = true, aniso = 8 } = {}) {
  const t = new THREE.CanvasTexture(canvas);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; }
  t.anisotropy = aniso;
  return t;
}

// 在可平铺画布上绘制（9 宫格偏移保证无缝）
function tiled(ctx, w, h, draw) {
  for (let ox = -1; ox <= 1; ox++) for (let oy = -1; oy <= 1; oy++) {
    ctx.save(); ctx.translate(ox * w, oy * h); draw(); ctx.restore();
  }
}

// ---------------------------------------------------------------- 多层隔热组件（MLI）
// 白色 beta 布覆面 + 褶皱。返回 { map, normalMap }，褶皱强度可调。
export function mliTextures({ seed = 7, base = [236, 234, 228], wrinkle = 1.0, dirty = 0.06 } = {}) {
  const S = 512;
  const r = rng(seed);
  const hgt = mk(S, S);
  const c = hgt.getContext('2d');
  c.fillStyle = 'rgb(128,128,128)';
  c.fillRect(0, 0, S, S);
  // 大块起伏（薄膜鼓包）
  for (let i = 0; i < 46; i++) {
    const cx = r() * S, cy = r() * S, rad = 26 + r() * 70;
    const g = c.createRadialGradient(cx, cy, 0, cx, cy, rad);
    const v = Math.round(96 + r() * 80);
    g.addColorStop(0, `rgba(${v},${v},${v},0.55)`);
    g.addColorStop(1, `rgba(${v},${v},${v},0)`);
    tiled(c, S, S, () => {
      c.fillStyle = g;
      c.beginPath(); c.ellipse(cx, cy, rad, rad * (0.5 + r() * 0.6), r() * Math.PI, 0, Math.PI * 2); c.fill();
    });
  }
  // 折痕（缝线 / 压痕）
  for (let i = 0; i < 90; i++) {
    const x0 = r() * S, y0 = r() * S, a = r() * Math.PI * 2, len = 20 + r() * 90;
    const x1 = x0 + Math.cos(a) * len, y1 = y0 + Math.sin(a) * len;
    const light = r() > 0.5;
    tiled(c, S, S, () => {
      c.strokeStyle = light ? 'rgba(205,205,205,0.5)' : 'rgba(60,60,60,0.45)';
      c.lineWidth = 0.8 + r() * 1.6;
      c.beginPath(); c.moveTo(x0, y0);
      c.quadraticCurveTo((x0 + x1) / 2 + (r() - 0.5) * 14, (y0 + y1) / 2 + (r() - 0.5) * 14, x1, y1);
      c.stroke();
    });
  }
  // 轻微模糊 + 细颗粒
  const blur = mk(S, S);
  const bc = blur.getContext('2d');
  bc.filter = 'blur(1.1px)';
  bc.drawImage(hgt, 0, 0);
  const id = bc.getImageData(0, 0, S, S);
  for (let i = 0; i < id.data.length; i += 4) {
    const n = (r() - 0.5) * 14;
    const v = Math.max(0, Math.min(255, id.data[i] + n));
    id.data[i] = id.data[i + 1] = id.data[i + 2] = v;
  }
  bc.putImageData(id, 0, 0);

  const normal = heightToNormal(blur, 3.2 * wrinkle);

  // 颜色：白布 + 褶皱处略暗 + 轻微污渍
  const col = mk(S, S);
  const cc = col.getContext('2d');
  const hd = bc.getImageData(0, 0, S, S).data;
  const cd = cc.createImageData(S, S);
  const r2 = rng(seed + 99);
  for (let i = 0; i < S * S; i++) {
    const h = hd[i * 4] / 255;
    const k = 0.86 + 0.20 * (h - 0.5) + (r2() - 0.5) * 0.02;
    const stain = 1 - dirty * Math.max(0, 0.5 - h) * 2;
    cd.data[i * 4] = Math.min(255, base[0] * k * stain);
    cd.data[i * 4 + 1] = Math.min(255, base[1] * k * stain);
    cd.data[i * 4 + 2] = Math.min(255, base[2] * k * stain);
    cd.data[i * 4 + 3] = 255;
  }
  cc.putImageData(cd, 0, 0);
  return { map: tex(col), normalMap: tex(normal, { srgb: false }) };
}

// ---------------------------------------------------------------- 舱体白色喷涂
export function paintTextures({ seed = 21, base = [242, 242, 240], seam = 0.16 } = {}) {
  const S = 512;
  const r = rng(seed);
  const col = mk(S, S);
  const c = col.getContext('2d');
  c.fillStyle = `rgb(${base[0]},${base[1]},${base[2]})`;
  c.fillRect(0, 0, S, S);
  // 细微色差
  for (let i = 0; i < 60; i++) {
    const v = 232 + Math.floor(r() * 20);
    c.fillStyle = `rgba(${v},${v},${v - 2},0.25)`;
    c.fillRect(r() * S, r() * S, 40 + r() * 160, 30 + r() * 120);
  }
  // 板缝（每 256 px 一条环向缝、每 128 px 一条纵向缝）
  c.strokeStyle = `rgba(120,122,126,${seam})`;
  c.lineWidth = 1.5;
  for (const y of [0, 256]) { c.beginPath(); c.moveTo(0, y + 0.5); c.lineTo(S, y + 0.5); c.stroke(); }
  for (const x of [0, 128, 256, 384]) { c.beginPath(); c.moveTo(x + 0.5, 0); c.lineTo(x + 0.5, S); c.stroke(); }
  // 紧固件
  c.fillStyle = 'rgba(150,152,156,0.55)';
  for (const y of [0, 256]) for (let x = 16; x < S; x += 32) { c.beginPath(); c.arc(x, y + 6, 1.6, 0, 7); c.fill(); c.beginPath(); c.arc(x, y - 6 + 512, 1.6, 0, 7); c.fill(); }

  const hgt = mk(S, S);
  const hc = hgt.getContext('2d');
  hc.fillStyle = 'rgb(128,128,128)'; hc.fillRect(0, 0, S, S);
  hc.strokeStyle = 'rgb(70,70,70)'; hc.lineWidth = 2;
  for (const y of [0, 256]) { hc.beginPath(); hc.moveTo(0, y + 0.5); hc.lineTo(S, y + 0.5); hc.stroke(); }
  for (const x of [0, 128, 256, 384]) { hc.beginPath(); hc.moveTo(x + 0.5, 0); hc.lineTo(x + 0.5, S); hc.stroke(); }
  return { map: tex(col), normalMap: tex(heightToNormal(hgt, 1.6), { srgb: false }) };
}

// ---------------------------------------------------------------- 柔性太阳翼电池片
// 一个"电池片单元"贴图：深蓝黑电池片 + 橙褐色聚酰亚胺基板栅线。
export function solarCellTextures() {
  const S = 128;
  const col = mk(S, S);
  const c = col.getContext('2d');
  c.fillStyle = '#c96a1e';            // 聚酰亚胺（Kapton）基板
  c.fillRect(0, 0, S, S);
  const g = c.createLinearGradient(0, 0, S, S);
  g.addColorStop(0, '#0e1626');
  g.addColorStop(0.5, '#131d33');
  g.addColorStop(1, '#0b1220');
  c.fillStyle = g;
  c.fillRect(5, 5, S - 10, S - 10);
  // 细栅线
  c.strokeStyle = 'rgba(210,150,80,0.30)';
  c.lineWidth = 1;
  for (let i = 1; i < 6; i++) {
    c.beginPath(); c.moveTo(5 + (S - 10) * i / 6, 5); c.lineTo(5 + (S - 10) * i / 6, S - 5); c.stroke();
  }
  // 汇流条
  c.fillStyle = 'rgba(215,170,110,0.55)';
  c.fillRect(5, S / 2 - 1, S - 10, 2);
  return { map: tex(col) };
}

// 银色/青色分段带（实拍中翼面约 1/3 处有一条浅色带）
export function solarBandTexture() {
  const W = 128, H = 128;
  const col = mk(W, H);
  const c = col.getContext('2d');
  c.fillStyle = '#7f8f8c'; c.fillRect(0, 0, W, H);
  c.strokeStyle = 'rgba(40,50,52,0.5)'; c.lineWidth = 1;
  for (let i = 0; i <= 4; i++) { c.beginPath(); c.moveTo(0, i * H / 4); c.lineTo(W, i * H / 4); c.stroke(); }
  c.strokeStyle = 'rgba(255,255,255,0.25)';
  for (let i = 0; i <= 4; i++) { c.beginPath(); c.moveTo(i * W / 4, 0); c.lineTo(i * W / 4, H); c.stroke(); }
  return tex(col);
}

// 翼面边缘橙色聚酰亚胺带
export function solarEdgeTexture() {
  const col = mk(64, 64);
  const c = col.getContext('2d');
  c.fillStyle = '#d9762a'; c.fillRect(0, 0, 64, 64);
  c.fillStyle = 'rgba(255,255,255,0.10)';
  for (let i = 0; i < 64; i += 8) c.fillRect(0, i, 64, 2);
  return tex(col);
}

// ---------------------------------------------------------------- 舱外载荷适配器基板
export function adapterTextures() {
  const S = 256;
  const col = mk(S, S);
  const c = col.getContext('2d');
  c.fillStyle = '#b9bcbf'; c.fillRect(0, 0, S, S);
  // 基板分块
  c.strokeStyle = 'rgba(70,74,78,0.55)'; c.lineWidth = 2;
  c.strokeRect(6, 6, S - 12, S - 12);
  // 中央标准接口（暗色方形）
  c.fillStyle = '#3b4046'; c.fillRect(72, 72, 112, 112);
  c.strokeStyle = '#8b9096'; c.lineWidth = 3; c.strokeRect(72, 72, 112, 112);
  // 橙红色标识件（对照梦天载荷平台实拍）
  c.fillStyle = '#d2452c';
  for (const [x, y] of [[26, 26], [200, 26], [26, 200], [200, 200]]) c.fillRect(x, y, 30, 30);
  c.fillStyle = '#2a2d31';
  for (const [x, y] of [[34, 34], [208, 34], [34, 208], [208, 208]]) c.fillRect(x, y, 14, 14);
  // 紧固件
  c.fillStyle = '#5d6268';
  for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4;
    c.beginPath(); c.arc(S / 2 + Math.cos(a) * 118, S / 2 + Math.sin(a) * 118, 5, 0, 7); c.fill();
  }
  const hgt = mk(S, S);
  const hc = hgt.getContext('2d');
  hc.fillStyle = 'rgb(128,128,128)'; hc.fillRect(0, 0, S, S);
  hc.fillStyle = 'rgb(90,90,90)'; hc.fillRect(72, 72, 112, 112);
  hc.strokeStyle = 'rgb(60,60,60)'; hc.lineWidth = 4; hc.strokeRect(6, 6, S - 12, S - 12);
  return { map: tex(col, { repeat: false }), normalMap: tex(heightToNormal(hgt, 2.0), { srgb: false, repeat: false }) };
}

// ---------------------------------------------------------------- 舱内面板
export function interiorTextures({ seed = 5 } = {}) {
  const S = 256;
  const r = rng(seed);
  const col = mk(S, S);
  const c = col.getContext('2d');
  c.fillStyle = '#eceae4'; c.fillRect(0, 0, S, S);
  c.strokeStyle = 'rgba(120,124,130,0.35)'; c.lineWidth = 1.5;
  c.strokeRect(0.5, 0.5, S - 1, S - 1);
  c.beginPath(); c.moveTo(S / 2, 0); c.lineTo(S / 2, S); c.stroke();
  c.beginPath(); c.moveTo(0, S / 2); c.lineTo(S, S / 2); c.stroke();
  for (let i = 0; i < 16; i++) {
    c.fillStyle = `rgba(200,200,196,${0.10 + r() * 0.12})`;
    c.fillRect(r() * S, r() * S, 20 + r() * 60, 10 + r() * 40);
  }
  return { map: tex(col) };
}

// ---------------------------------------------------------------- 国旗 + CMS 标识（贴花）
// 国旗画布按 3:2 满幅绘制（贴到 1.0 × 0.67 m 的面上不会被压扁）；CMS 画布 2:1
export function decalTexture(kind) {
  const W = 512, H = kind === 'flag' ? 342 : 256;
  const c0 = mk(W, H);
  const c = c0.getContext('2d');
  c.clearRect(0, 0, W, H);
  if (kind === 'flag') {
    const w = W, h = H, x = 0, y = 0;
    c.fillStyle = '#d6160f'; c.fillRect(x, y, w, h);
    c.fillStyle = '#ffde00';
    const star = (cx, cy, R, rot = -Math.PI / 2) => {
      c.beginPath();
      for (let i = 0; i < 5; i++) {
        const a1 = rot + i * 2 * Math.PI / 5, a2 = a1 + Math.PI / 5;
        c.lineTo(cx + Math.cos(a1) * R, cy + Math.sin(a1) * R);
        c.lineTo(cx + Math.cos(a2) * R * 0.382, cy + Math.sin(a2) * R * 0.382);
      }
      c.closePath(); c.fill();
    };
    const u = h / 20;
    star(x + 5 * u, y + 5 * u, 3 * u);
    for (const [dx, dy, rot] of [[10, 2, -0.4], [12, 4, -0.2], [12, 7, 0], [10, 9, 0.3]]) {
      star(x + dx * u, y + dy * u, 1 * u, -Math.PI / 2 + rot);
    }
  } else {
    c.fillStyle = '#1b4fa8';
    c.font = 'bold 120px Arial, Helvetica, sans-serif';
    c.textBaseline = 'middle';
    c.fillText('CMS', 60, 130);
    c.fillRect(40, 200, 300, 10);
  }
  const t = new THREE.CanvasTexture(c0);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

// ---------------------------------------------------------------- 地球背景
export function earthTexture(seed = 3) {
  const W = 1024, H = 512;
  const c0 = mk(W, H);
  const c = c0.getContext('2d');
  const r = rng(seed);
  // 海洋
  const g = c.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#0b2a52'); g.addColorStop(0.5, '#124a86'); g.addColorStop(1, '#0b2a52');
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  // 陆地（噪声斑块）
  for (let i = 0; i < 260; i++) {
    const x = r() * W, y = H * (0.15 + r() * 0.7), s = 12 + r() * 70;
    const v = r();
    c.fillStyle = v > 0.55 ? 'rgba(96,112,74,0.55)' : v > 0.25 ? 'rgba(150,132,96,0.45)' : 'rgba(70,96,66,0.5)';
    tiled(c, W, H, () => { c.beginPath(); c.ellipse(x, y, s, s * (0.4 + r() * 0.6), r() * 3, 0, 7); c.fill(); });
  }
  // 云
  for (let i = 0; i < 520; i++) {
    const x = r() * W, y = r() * H, s = 10 + r() * 90;
    c.fillStyle = `rgba(255,255,255,${0.10 + r() * 0.22})`;
    tiled(c, W, H, () => { c.beginPath(); c.ellipse(x, y, s, s * (0.15 + r() * 0.3), r() * 0.6 - 0.3, 0, 7); c.fill(); });
  }
  const t = new THREE.CanvasTexture(c0);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.RepeatWrapping;
  return t;
}

// ---------------------------------------------------------------- 机柜面板（按类型区分）
export function rackFrontTexture(feat, name) {
  const W = 256, H = 512;
  const c0 = mk(W, H);
  const c = c0.getContext('2d');
  c.fillStyle = feat === 'empty' ? '#3a3f46' : '#e9e6dd';
  c.fillRect(0, 0, W, H);
  c.strokeStyle = 'rgba(110,114,120,0.6)'; c.lineWidth = 3;
  c.strokeRect(4, 4, W - 8, H - 8);
  if (feat === 'centrifuge') {
    // 变重力柜：两个离心机观察窗
    for (const cy of [150, 340]) {
      c.fillStyle = '#1d2733'; c.beginPath(); c.arc(W / 2, cy, 62, 0, 7); c.fill();
      c.strokeStyle = '#8e979f'; c.lineWidth = 5; c.beginPath(); c.arc(W / 2, cy, 62, 0, 7); c.stroke();
      c.strokeStyle = 'rgba(120,180,230,0.6)'; c.lineWidth = 2;
      for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; c.beginPath(); c.moveTo(W / 2, cy); c.lineTo(W / 2 + Math.cos(a) * 56, cy + Math.sin(a) * 56); c.stroke(); }
    }
  } else if (feat === 'glovebox') {
    // 手套箱：上部观察窗 + 下部低温存储三门
    c.fillStyle = '#16202b'; c.fillRect(40, 60, W - 80, 150);
    c.strokeStyle = '#9aa3ab'; c.lineWidth = 5; c.strokeRect(40, 60, W - 80, 150);
    c.fillStyle = '#0d1218';
    for (const cx of [86, 128, 170]) { c.beginPath(); c.arc(cx, 135, 16, 0, 7); c.fill(); }
    for (let i = 0; i < 3; i++) {
      c.fillStyle = '#dfe3e6'; c.fillRect(30 + i * 68, 260, 58, 190);
      c.strokeStyle = '#7c838a'; c.lineWidth = 2; c.strokeRect(30 + i * 68, 260, 58, 190);
      c.fillStyle = '#1f4fd8'; c.fillRect(40 + i * 68, 280, 38, 10);
    }
  } else if (feat === 'furnace') {
    // 高温材料 / 燃烧：圆形观察窗 + 抽屉
    c.fillStyle = '#12181f'; c.beginPath(); c.arc(W / 2, 140, 54, 0, 7); c.fill();
    c.strokeStyle = '#b9772a'; c.lineWidth = 6; c.beginPath(); c.arc(W / 2, 140, 54, 0, 7); c.stroke();
    for (let i = 0; i < 4; i++) {
      c.fillStyle = '#dcdfe2'; c.fillRect(30, 240 + i * 62, W - 60, 48);
      c.strokeStyle = '#7c838a'; c.lineWidth = 2; c.strokeRect(30, 240 + i * 62, W - 60, 48);
    }
  } else if (feat === 'cabin') {
    // 睡眠区 / 卫生区：带舷窗的独立小舱
    c.fillStyle = '#e3e0d6'; c.fillRect(20, 20, W - 40, H - 40);
    c.strokeStyle = '#8a8f96'; c.lineWidth = 4; c.strokeRect(20, 20, W - 40, H - 40);
    c.fillStyle = '#101c2c'; c.beginPath(); c.arc(W / 2, 150, 44, 0, 7); c.fill();
    c.strokeStyle = '#a9b0b7'; c.lineWidth = 6; c.beginPath(); c.arc(W / 2, 150, 44, 0, 7); c.stroke();
    c.fillStyle = '#1f4fd8'; c.fillRect(W / 2 - 40, 300, 80, 12);
  } else if (feat === 'empty') {
    c.strokeStyle = '#6b727a'; c.lineWidth = 2;
    for (let i = 1; i < 6; i++) { c.beginPath(); c.moveTo(10, i * H / 6); c.lineTo(W - 10, i * H / 6); c.stroke(); }
  } else {
    // 标准科学实验柜：上部显示/操作面板 + 下部抽屉
    c.fillStyle = '#16202b'; c.fillRect(34, 46, W - 68, 96);
    c.strokeStyle = '#9aa3ab'; c.lineWidth = 4; c.strokeRect(34, 46, W - 68, 96);
    c.fillStyle = '#2f7de0'; c.fillRect(44, 56, 60, 12);
    for (let i = 0; i < 3; i++) {
      c.fillStyle = '#dcdfe2'; c.fillRect(30, 190 + i * 100, W - 60, 84);
      c.strokeStyle = '#7c838a'; c.lineWidth = 2; c.strokeRect(30, 190 + i * 100, W - 60, 84);
      c.fillStyle = '#1f4fd8'; c.fillRect(44, 214 + i * 100, 60, 10);
    }
  }
  // 名称
  c.fillStyle = feat === 'empty' ? '#c8ced4' : '#22262b';
  c.font = 'bold 20px "Microsoft YaHei", "PingFang SC", sans-serif';
  c.textAlign = 'center';
  const lines = wrapText(c, name, W - 24);
  lines.slice(0, 2).forEach((ln, i) => c.fillText(ln, W / 2, H - 28 - (lines.length - 1 - i) * 24));
  const t = new THREE.CanvasTexture(c0);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

function wrapText(c, text, maxW) {
  const out = []; let cur = '';
  for (const ch of text) {
    const t = cur + ch;
    if (c.measureText(t).width > maxW && cur) { out.push(cur); cur = ch; } else cur = t;
  }
  if (cur) out.push(cur);
  return out;
}
