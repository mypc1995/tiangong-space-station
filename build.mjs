// 打包：esbuild 把 src/main.js（含 three.js）打成一个 IIFE，内联进单文件 HTML
// 用法：node build.mjs      产物：dist/tiangong-viewer.html（不依赖外网与外部图片）
import { build } from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(fileURLToPath(import.meta.url));
const out = path.join(root, 'dist');
fs.mkdirSync(out, { recursive: true });

const r = await build({
  entryPoints: [path.join(root, 'src/main.js')],
  bundle: true, minify: true, format: 'iife', write: false, target: 'es2020',
  // 保留 three.js 等依赖的许可声明（MIT 要求随分发保留版权与许可声明）
  legalComments: 'inline', logLevel: 'warning',
});
const js = r.outputFiles[0].text.replace(/<\/script/gi, '<\\/script').replace(/<!--/g, '<\\!--');

const css = `
:root{color-scheme:dark}
*{box-sizing:border-box}
html,body{margin:0;height:100%;background:#02040a;color:#dfe6ee;font:13px/1.55 "Microsoft YaHei","PingFang SC","Noto Sans SC",system-ui,sans-serif;overflow:hidden}
body{display:flex}
#stage{position:relative;flex:1;min-width:0;height:100vh}
#view{position:absolute;inset:0;width:100%;height:100%;display:block;outline:none}
#labels{position:absolute;inset:0;pointer-events:none;overflow:hidden}
.lbl{position:absolute;left:0;top:0;padding:1px 6px;font-size:11px;line-height:16px;white-space:nowrap;color:#eaf2ff;background:rgba(10,18,32,.66);border:1px solid rgba(120,170,255,.38);border-radius:3px;pointer-events:auto;cursor:pointer;will-change:transform}
.lbl:hover{background:rgba(34,70,130,.92);border-color:#8ab4ff}
#hint{position:absolute;left:12px;bottom:10px;padding:4px 10px;font-size:12px;color:#b9c6d6;background:rgba(8,12,20,.6);border:1px solid rgba(255,255,255,.08);border-radius:4px;pointer-events:none}
#ui{width:380px;flex:none;height:100vh;overflow:auto;padding:12px 14px 48px;background:#0a0f18;border-left:1px solid rgba(255,255,255,.09)}
#ui h1{margin:2px 0 2px;font-size:16px;letter-spacing:.5px;color:#fff}
#ui .sub{margin:0 0 10px;font-size:12px;color:#8fa3ba}
.info{padding:8px 10px;margin-bottom:10px;background:rgba(40,80,150,.18);border:1px solid rgba(110,160,255,.28);border-radius:5px}
.info .t{color:#fff;font-weight:600}
.info a{display:block;margin-top:4px;font-size:12px;color:#9cc4ff;word-break:break-all}
.info .s{margin-top:4px;font-size:12px;color:#9fb0c4}
details.sec{margin:0 0 8px;border:1px solid rgba(255,255,255,.08);border-radius:5px;background:rgba(255,255,255,.025)}
details.sec>summary{cursor:pointer;padding:7px 10px;font-weight:600;color:#e9f0f8;list-style:none;user-select:none}
details.sec>summary::before{content:"▸ ";color:#7fb0ff}
details.sec[open]>summary::before{content:"▾ "}
.body{padding:4px 10px 10px}
.row{display:flex;align-items:center;gap:8px;margin:5px 0}
.row label{flex:none;width:132px;font-size:12px;color:#c4d0de;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.row input[type=range]{flex:1;min-width:60px;accent-color:#5b9dff}
.row .val{flex:none;width:52px;text-align:right;font-size:12px;color:#9fb4cc;font-variant-numeric:tabular-nums}
.row.tight{gap:6px}
.row.tight label{width:auto}
.row.tight select{flex:none;max-width:112px;min-width:0}
.row.tight input[type=range]{flex:1;min-width:48px}
.row.tight .val{width:46px}
.row.btns{flex-wrap:wrap;gap:6px}
.row.fixed label{color:#7d8794}
.row.fixed .val{color:#7d8794}
button{font:inherit;font-size:12px;padding:4px 9px;color:#e8f0fb;background:#1b2a44;border:1px solid #35507e;border-radius:4px;cursor:pointer}
button:hover{background:#27406b;border-color:#5b8fe0}
.grid{display:grid;grid-template-columns:1fr 1fr;gap:6px}
.grid button{text-align:left}
select,textarea{font:inherit;font-size:12px;color:#e8f0fb;background:#101a2b;border:1px solid #35507e;border-radius:4px;padding:3px 6px}
textarea{width:100%;height:240px;margin-top:6px;font-family:Consolas,"Cascadia Mono",monospace;font-size:11px;line-height:1.45;white-space:pre;overflow:auto}
.msg{min-height:18px;margin:4px 0;font-size:12px}
.msg.ok{color:#7fe0a0}.msg.err{color:#ff8f8f}
.note{margin:6px 0;font-size:12px;color:#93a5ba}
.note.lim{margin:-2px 0 6px 140px;font-size:11px;color:#e0b070}
pre.audit{margin:6px 0;padding:8px;max-height:340px;overflow:auto;background:#070b12;border:1px solid rgba(255,255,255,.08);border-radius:4px;font-family:Consolas,"Cascadia Mono",monospace;font-size:11px;line-height:1.5;color:#cfe0f5;white-space:pre-wrap}
ul.src{margin:6px 0;padding-left:18px}
ul.src li{margin:3px 0;font-size:12px;color:#c4d0de}
ul.src a{color:#9cc4ff;word-break:break-all}
ul.src b{color:#7fb0ff}
`;

const html = `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>天宫空间站 T 字基本构型（2022-11）· 可编辑 3D 模型查看器</title>
<style>${css}</style>
</head>
<body>
<div id="stage">
  <canvas id="view" tabindex="0"></canvas>
  <div id="labels"></div>
  <div id="hint">左键拖动旋转 · 滚轮缩放 · 右键拖动平移 · 点击舱体面板开合 · 点击标注查看出处</div>
</div>
<aside id="ui"></aside>
<script>${js}</script>
</body>
</html>
`;

const file = path.join(out, 'tiangong-viewer.html');
fs.writeFileSync(file, html);
console.log(`built ${path.relative(process.cwd(), file)}  ${(html.length / 1024).toFixed(0)} KB`);
