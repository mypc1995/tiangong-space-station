// 侧栏界面：视角预设 / 面板开合 / 显示与剖切 / 太阳翼 / 参数编辑与导出 / 自检 / 出处
import { SOURCES, ESTIMATED } from './params.js';

const el = (tag, cls, text) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
};

function section(parent, title, open = true) {
  const d = el('details', 'sec');
  d.open = open;
  d.appendChild(el('summary', '', title));
  const body = el('div', 'body');
  d.appendChild(body);
  parent.appendChild(d);
  return body;
}

function slider(parent, label, min, max, step, value, onInput, fmt = v => v) {
  const row = el('div', 'row');
  const lab = el('label', '', label);
  const inp = el('input');
  inp.type = 'range'; inp.min = min; inp.max = max; inp.step = step; inp.value = value;
  const val = el('span', 'val', fmt(value));
  inp.addEventListener('input', () => { const v = +inp.value; val.textContent = fmt(v); onInput(v); });
  row.append(lab, inp, val);
  parent.appendChild(row);
  return { inp, val, set: v => { inp.value = v; val.textContent = fmt(v); } };
}

function button(parent, text, onClick, cls = '') {
  const b = el('button', cls, text);
  b.type = 'button';
  b.addEventListener('click', onClick);
  parent.appendChild(b);
  return b;
}

export function buildUI(api) {
  const root = document.getElementById('ui');
  root.innerHTML = '';
  const head = el('div', 'head');
  head.appendChild(el('h1', '', '天宫空间站 · T 字基本构型'));
  head.appendChild(el('p', 'sub', '2022-11-03 完成 · 天和 + 问天 + 梦天 · 可编辑参数模型'));
  root.appendChild(head);

  const info = el('div', 'info');
  info.appendChild(el('div', 't', '点选模型上的面板可开合；点击标注查看出处'));
  root.appendChild(info);
  api.onInfo = (text, src) => {
    info.innerHTML = '';
    info.appendChild(el('div', 't', text));
    if (src) {
      const ids = src.split(/[,，]/).map(s => s.trim()).filter(s => /^S\d+$/.test(s));
      for (const id of ids) {
        const s = SOURCES.find(x => x.id === id);
        if (s) {
          const a = el('a', '', `${s.id} ${s.t}`);
          a.href = s.u; a.target = '_blank'; a.rel = 'noopener';
          info.appendChild(a);
        }
      }
      if (!ids.length) info.appendChild(el('div', 's', src));
    }
  };

  // ---------------- 视角
  const v = section(root, '视角预设');
  const grid = el('div', 'grid');
  for (const [k, def] of Object.entries(api.VIEWS)) button(grid, def.name, () => api.setView(k));
  v.appendChild(grid);

  // ---------------- 面板
  const pb = section(root, '面板开合');
  const allS = slider(pb, '全部面板', 0, 100, 1, 0, x => api.setAllPanels(x / 100), x => `${x}%`);
  const bRow = el('div', 'row btns');
  button(bRow, '全部打开', () => api.setAllPanels(1));
  button(bRow, '全部关闭', () => api.setAllPanels(0));
  button(bRow, '仅检修面板', () => api.setEvaOnly(true));
  pb.appendChild(bRow);
  const groups = {};
  const panelRows = [];
  const rebuildPanelList = () => {
    for (const g of Object.values(groups)) g.el.remove();
    for (const k of Object.keys(groups)) delete groups[k];
    panelRows.length = 0;
    for (const p of api.station.ctx.panels) {
      const u = p.userData;
      const gk = u.name.split('·')[0];
      if (!groups[gk]) {
        const d = el('details', 'grp');
        d.appendChild(el('summary', '', `${gk}（${api.station.ctx.panels.filter(q => q.userData.name.startsWith(gk + '·')).length}）`));
        const body = el('div', 'body');
        d.appendChild(body);
        pb.appendChild(d);
        groups[gk] = { el: d, body };
      }
      if (u.fixed) {
        const r = el('div', 'row fixed');
        r.appendChild(el('label', '', u.name.replace(gk + '·', '')));
        r.appendChild(el('span', 'val', u.limit?.blocked ? '不可开' : '固定'));
        if (u.limit?.blocked) r.title = `被「${u.limit.by}」遮挡，开合角自动收敛为 0°`;
        groups[gk].body.appendChild(r);
        continue;
      }
      const s = slider(groups[gk].body, u.name.replace(gk + '·', ''), 0, u.max, 1, Math.round(u.target), x => api.setPanel(p, x), x => `${x}°`);
      if (u.limit) {
        const n = el('div', 'note lim', `最大 ${u.max}°（原 ${u.limit.was}°，受「${u.limit.by}」限制）`);
        groups[gk].body.appendChild(n);
      }
      panelRows.push({ p, s });
    }
  };
  rebuildPanelList();

  // ---------------- 显示
  const db = section(root, '显示 / 剖切 / 标注');
  const opS = slider(db, '外壳透明度', 0.05, 1, 0.01, 1, x => api.setShell(x, api.state.hidden), x => `${Math.round(x * 100)}%`);
  const hideRow = el('div', 'row');
  const hide = el('input'); hide.type = 'checkbox';
  hide.addEventListener('change', () => api.setShell(api.state.opacity, hide.checked));
  hideRow.append(hide, el('label', '', '隐藏外壳（直接看舱内）'));
  db.appendChild(hideRow);
  const clipRow = el('div', 'row tight');
  const clipOn = el('input'); clipOn.type = 'checkbox';
  const axis = el('select');
  for (const [val, t] of [['x', 'X（切核心舱）'], ['y', 'Y（切实验舱）'], ['z', 'Z（天顶/对地）']]) { const o = el('option', '', t); o.value = val; axis.appendChild(o); }
  const clipPos = el('input'); clipPos.type = 'range'; clipPos.min = -22; clipPos.max = 22; clipPos.step = 0.05; clipPos.value = 0;
  const clipVal = el('span', 'val', '0.00 m');
  const updClip = () => { clipVal.textContent = `${(+clipPos.value).toFixed(2)} m`; api.setClip(clipOn.checked, axis.value, +clipPos.value); };
  clipOn.addEventListener('change', updClip);
  axis.addEventListener('change', updClip);
  clipPos.addEventListener('input', updClip);
  clipRow.append(clipOn, el('label', '', '剖切'), axis, clipPos, clipVal);
  db.appendChild(clipRow);
  const labRow = el('div', 'row');
  const labSel = el('select');
  for (const [val, t] of [['off', '标注：关'], ['ext', '标注：舱外'], ['all', '标注：全部（含舱内）']]) { const o = el('option', '', t); o.value = val; labSel.appendChild(o); }
  labSel.value = api.state.labels;
  labSel.addEventListener('change', () => api.setLabels(labSel.value));
  labRow.append(labSel);
  db.appendChild(labRow);
  slider(db, '标注范围', 6, 120, 1, api.state.labelRange, x => api.setLabels(api.state.labels, x), x => `${x} m`);

  // ---------------- 太阳翼
  const wb = section(root, '太阳翼转角', false);
  slider(wb, '天和 · 绕翼长轴', -180, 180, 1, api.P.tianhe.wing.pitch, x => api.setWing('tianhe', 'pitch', x), x => `${x}°`);
  for (const [k, nm] of [['wentian', '问天'], ['mengtian', '梦天']]) {
    slider(wb, `${nm} · 绕舱轴`, -180, 180, 1, api.P[k].wing.yaw, x => api.setWing(k, 'yaw', x), x => `${x}°`);
    slider(wb, `${nm} · 绕翼长轴`, -180, 180, 1, api.P[k].wing.roll, x => api.setWing(k, 'roll', x), x => `${x}°`);
  }

  // ---------------- 参数
  const eb = section(root, '参数编辑 / 导出', false);
  eb.appendChild(el('p', 'note', '全部尺寸参数集中在 params.js；下框为当前参数 JSON，可直接修改后重建模型。标注“估算”的项见文末清单。'));
  const ta = el('textarea');
  ta.spellcheck = false;
  ta.value = JSON.stringify(api.P, null, 1);
  eb.appendChild(ta);
  const msg = el('div', 'msg');
  eb.appendChild(msg);
  const eRow = el('div', 'row btns');
  button(eRow, '应用并重建', () => {
    try {
      const obj = JSON.parse(ta.value);
      api.rebuild(obj);
      rebuildPanelList();
      msg.textContent = '已按新参数重建模型';
      msg.className = 'msg ok';
    } catch (e) {
      msg.textContent = 'JSON 解析失败：' + e.message;
      msg.className = 'msg err';
    }
  });
  button(eRow, '导出参数 JSON', () => api.exportParams());
  button(eRow, '导出 glTF (.glb)', () => api.exportGLTF());
  eb.appendChild(eRow);

  // ---------------- 自检
  const ab = section(root, '自检（面重叠 / 干涉）', false);
  const pre = el('pre', 'audit');
  pre.textContent = '点击“运行自检”检测：共面同向三角形重叠（闪烁来源）、太阳翼与实验舱/大柱段间隙、面板开合时的干涉。';
  ab.appendChild(pre);
  button(ab, '运行自检', () => {
    const r = api.runAudit();
    const L = [];
    L.push(`网格 ${r.stats.meshes} 个 · 三角形 ${r.stats.triangles} 个 · 面板 ${r.stats.panels} 片（可开合 ${r.stats.openable}，被限制 ${r.stats.limited}） · 标注 ${r.stats.labels} 条`);
    L.push('');
    L.push(`① 共面同向重叠：${r.cop.total} 处（阈值 2 cm²）`);
    if (!r.cop.total) L.push('   未发现重叠面');
    for (const h of r.cop.hits.slice(0, 12)) L.push(`   · ${h.a}  ×  ${h.b}   重叠 ${(h.area * 1e4).toFixed(1)} cm²`);
    L.push('');
    L.push('② 构件间隙（负值 = 侵入）：');
    for (const p of r.inter.pairs) L.push(`   · [${p.kind}] ${p.a} ↔ ${p.b}：${p.clearance.toFixed(3)} m`);
    L.push('');
    L.push(`③ 面板开合（仅列出间隙 < 0.6 m 的面板，最不利开角）：`);
    if (!r.inter.panels.length) L.push('   所有面板开合过程均无干涉');
    for (const p of r.inter.panels.slice(0, 20)) L.push(`   · ${p.a} @${p.angle}° ↔ ${p.b}：${p.clearance.toFixed(3)} m`);
    L.push('');
    L.push(`④ 最大开合角自动收敛：${r.inter.limited.length} 片`);
    if (!r.inter.limited.length) L.push('   所有可开合面板均可开到设定最大角');
    for (const p of r.inter.limited) L.push(`   · ${p.name}：${p.was}° → ${p.max}°${p.blocked ? '（不可开）' : ''}，受「${p.by}」限制`);
    L.push('');
    L.push('⑤ 深度精度（camera near = 0.5 m，24 位深度，最大视距 300 m）：');
    for (const d of r.stats.depth) L.push(`   · 视距 ${d.d} m 处 ≈ ${d.mm} mm（贴合面偏移 ≥ 5 mm）`);
    L.push(`   · 最大视距处分辨率 ${r.stats.depth[r.stats.depth.length - 1].mm} mm ${r.stats.depthOk ? '<' : '≥'} 最小间隙 ${(r.inter.worst * 1000).toFixed(1)} mm → ${r.stats.depthOk ? '远景无深度冲突' : '远景可能闪烁，需收紧 maxDistance'}`);
    pre.textContent = L.join('\n');
  });

  // ---------------- 出处
  const sb = section(root, `出处清单（S1–S${SOURCES[SOURCES.length - 1].id.replace('S', '')}）`, false);
  const ul = el('ul', 'src');
  for (const s of SOURCES) {
    const li = el('li');
    li.appendChild(el('b', '', s.id + ' '));
    const a = el('a', '', s.t);
    a.href = s.u; a.target = '_blank'; a.rel = 'noopener';
    li.appendChild(a);
    ul.appendChild(li);
  }
  sb.appendChild(ul);
  sb.appendChild(el('p', 'note', '标注为“估算”的参数（公开资料未给出分项数值，按总长/直径/官方渲染与实拍比例取值，可直接修改）：'));
  const ul2 = el('ul', 'src');
  for (const e of ESTIMATED) ul2.appendChild(el('li', '', e));
  sb.appendChild(ul2);

  // ---------------- 第三方许可（单独分发本 HTML 时同样可见）
  root.appendChild(el('p', 'note', '本查看器内联 three.js r170（MIT，版权归 Three.js Authors）；模型几何与代码以 MIT 许可发布，完整声明见仓库 THIRD-PARTY-NOTICES.md。'));

  let limitsVersion = -1;
  api.onState = () => {
    if (api.panelLimitsVersion !== limitsVersion) { limitsVersion = api.panelLimitsVersion; rebuildPanelList(); }
    allS.set(Math.round(api.station.ctx.panels.filter(p => !p.userData.fixed).reduce((s, p) => s + p.userData.target / p.userData.max, 0) / Math.max(1, api.station.ctx.panels.filter(p => !p.userData.fixed).length) * 100));
    for (const r of panelRows) r.s.set(Math.round(r.p.userData.target));
    clipOn.checked = api.state.clip.on;
    axis.value = api.state.clip.axis;
    clipPos.value = api.state.clip.pos;
    clipVal.textContent = `${(+api.state.clip.pos).toFixed(2)} m`;
    opS.set(api.state.opacity);
    hide.checked = api.state.hidden;
    labSel.value = api.state.labels;
  };
  api.onState();
}
