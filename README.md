<div align="center">

# 天宫空间站 · T 字基本构型 可编辑 3D 模型

**2022-11-03 完工构型 · 参数化重建 · 单文件离线运行 · 舱段面板可开合 · 出处可点查**

[![License](https://img.shields.io/badge/License-MIT-2ea44f)](LICENSE)
[![three.js](https://img.shields.io/badge/three.js-r170-000000)](https://threejs.org/)
[![Node](https://img.shields.io/badge/Node-%E2%89%A518-5FA04E)](https://nodejs.org/)
[![Build](https://img.shields.io/badge/build-esbuild-646464)](https://esbuild.github.io/)
[![Platform](https://img.shields.io/badge/platform-Web%20%7C%20Windows%20%7C%20Linux-007ec6)]()
[![Language](https://img.shields.io/badge/language-JavaScript-F7DF1E)]()
[![Offline](https://img.shields.io/badge/external%20requests-0-success)]()
[![Size](https://img.shields.io/badge/single%20file-688%20KB-brightgreen)](dist/tiangong-viewer.html)

[中文](README.md) · [English](README.en.md)

![预览](docs/preview.png)

</div>

## 这是什么

天宫空间站 **T 字基本构型**（天和核心舱 + 问天 + 梦天，2022-11-03 完工）的可编辑 3D 模型与查看器。

几何完全由 `src/params.js` 里的参数表驱动：改一个数字就能重建整个模型。舱段外壳按分片建模，可逐片开合；每个可点选的标注都挂着一手出处链接，公开资料没给出的分项数值一律标「估算」。

| 特性 | 说明 |
|---|---|
| 参数化建模 | 全部分段长度、直径、位置、姿态集中在 `src/params.js`，改完 `npm run build` 即重建 |
| 单文件离线 | 产物 `dist/tiangong-viewer.html`（约 688 KB）内联 three.js，**0 处外部加载**，双击即可打开 |
| 面板可开合 | 139 片外壳按「天和 / 节点舱 / 问天 / 梦天」分组独立控制，最大开合角随干涉自动收敛 |
| 剖切与隐藏外壳 | 三轴剖切 + 隐藏外壳，直接看舱内机柜、隔板、舱门 |
| 出处可点查 | S1–S36 一手出处（官方发布图、实拍照片、公开文字口径），点模型上的标注直接跳原文 |
| 自检 | 内置共面重叠检测（闪烁来源）与构件干涉/间隙复核，一键出报告 |
| 导出 | 导出当前参数 JSON 与 glTF 2.0 模型，供下游继续建模 |

## 快速开始

```bash
git clone https://github.com/mypc1995/tiangong-space-station.git
cd tiangong-space-station
npm install
npm run build          # → dist/tiangong-viewer.html（约 688 KB 单文件）
npm run serve          # → http://127.0.0.1:8765
```

不想装依赖也行：直接下载 [`dist/tiangong-viewer.html`](dist/tiangong-viewer.html)，双击用浏览器打开即可（`file://` 下同样完整运行，无任何网络请求）。

## 模型构成

| 舱段 / 部件 | 官方尺寸 | 建模说明 | 出处 |
|---|---|---|---|
| 天和核心舱 | 全长 16.6 m，最大直径 4.2 m，发射质量 22.5 t | 节点舱（球形 Ø2.8 m）+ 小柱段 + 大柱段 + 后端通道 + 资源舱 | S1、S32–S36 |
| 节点舱 | 球形 Ø2.8 m，6 个开口 | 4 个径向口 + 顶出舱口 + 前向对接口；壳体分 8×3 环共 24 片 | S32、S33、S35 |
| 问天实验舱 | 17.9 m，Ø4.2 m，23 t | 工作舱 + 气闸舱（外方内圆）+ 资源舱 + 22 个载荷适配器 | S1、S5、S6 |
| 梦天实验舱 | 17.88 m，Ø4.2 m，23 t | 工作舱 + 货物气闸舱 + 资源舱 + 载荷舱 | S1、S12、S20 |
| 太阳翼 | 天和单翼 12.6 m / 67 m²；实验舱单翼 27 m / 138 m² | 4 段折叠，yaw / roll 可调 | S1 |
| 机械臂 | 大臂 10.2 m / 25 t；小臂 5 m / 3 t | 姿态为示意 | S1 |

**本版本实测规模**：543 个网格 / 56,824 个三角形 / 139 片面板（可开合 109，被干涉收敛 5）/ 118 条标注。

## 参数与出处

- 全部参数集中在 [`src/params.js`](src/params.js)，逐项标注「官方」或「估算」。
- 界面右侧「出处清单」列出 S1–S36 的完整说明与原文链接（央视、人民日报、腾讯新闻、中国科技馆、维基共享资源等）。
- 公开资料没给出的分项（分段长度、球壳分片方式、舱门位置等）在 `ESTIMATED` 清单中逐条列出，可直接改。
- 出处里没有官方依据的推断，模型里就不建（例如节点舱与小柱段交界曾被误做成凸出的金属对接框，经实拍核验后已删除）。

## 自检：面重叠与干涉

模型严格避免共面同向重叠（闪烁的主要来源），贴合面留 ≥ 5 mm。界面「自检」区点「运行自检」即出报告：

| 指标 | 本版本实测 | 含义 |
|---|---|---|
| 共面同向三角形重叠 | **0 处** | 阈值 2 cm²，无面重叠、无 z-fighting |
| 构件最小间隙 | **46.6 mm** | 太阳翼 / 实验舱 / 面板开合全路径最小值 |
| 深度精度 vs 最小间隙 | 10.73 mm @300 m < 46.6 mm | 远景不出现深度冲突闪烁 |
| 外部加载 | **0 处** | 自包含检查（`python tools/check_selfcontained.py`） |

## 目录结构

<details>
<summary><b>点击展开</b></summary>

```
tiangong-space-station/
├── build.mjs                 # esbuild 打包 → dist/tiangong-viewer.html
├── serve.mjs                 # 本地静态预览（127.0.0.1:8765）
├── src/
│   ├── main.js               # 场景装配、渲染循环、导出入口
│   ├── params.js             # ★ 全部参数 + S1–S36 出处 + 估算清单
│   ├── station.js            # 三舱坐标系与站体布局
│   ├── geo.js                # 球面分片、锥段、圆环、面板几何
│   ├── materials.js          # 材质（全部程序化，无外部贴图）
│   ├── textures.js           # 程序化纹理（隔热层 / 太阳翼 / 国旗 / 标识）
│   ├── audit.js              # 共面重叠检测 + 干涉/间隙自检
│   ├── clearance.js          # 解析包络与开合角自动收敛
│   ├── ui.js                 # 侧栏面板、标注、出处清单
│   └── parts/
│       ├── tianhe.js         # 天和核心舱 + 节点舱
│       ├── lab.js            # 问天 / 梦天实验舱
│       └── common.js         # 外壳环、机柜、对接机构、太阳翼、机械臂、天线
├── tools/
│   ├── check_selfcontained.py # 单文件自包含检查（外部加载应为 0）
│   ├── fetch_verify.sh        # 下载公开核验图（央视 / 人民日报 / 腾讯等）
│   ├── fetch_commons.sh       # 下载维基共享资源的实拍图
│   ├── crop_ref.py            # 核验图局部放大
│   └── tiangong-viewer.service# systemd 单元（静态服务）
├── dist/tiangong-viewer.html  # ★ 构建产物：单文件查看器
└── docs/preview.png
```

</details>

## 部署到服务器（可选）

<details>
<summary><b>点击展开</b></summary>

仓库自带 systemd 单元，用 Python 标准库起静态服务，不依赖 nginx：

```bash
sudo install -d -m 0755 /opt/tiangong-viewer
sudo install -m 0644 dist/tiangong-viewer.html /opt/tiangong-viewer/tiangong-viewer.html
sudo ln -sfn tiangong-viewer.html /opt/tiangong-viewer/index.html
sudo install -m 0644 tools/tiangong-viewer.service /etc/systemd/system/
sudo systemctl daemon-reload && sudo systemctl enable --now tiangong-viewer
sudo firewall-cmd --add-port=8088/tcp --permanent && sudo firewall-cmd --reload
```

更新模型：覆盖同名文件即可（静态服务每次请求读盘，无需重启）：

```bash
scp dist/tiangong-viewer.html user@host:/opt/tiangong-viewer/tiangong-viewer.html
```

</details>

## 核验素材

<details>
<summary><b>点击展开</b></summary>

几何不是拍脑袋画的：每一处非官方可查的造型都回到实拍或官方图上比对过。

```bash
bash tools/fetch_verify.sh      # 官方结构图 / 实拍图，下载到 refs-verify/
bash tools/fetch_commons.sh     # 维基共享资源：发射前实拍、科技馆 1:1 实物件
```

图片只落在本地 `refs-verify/`（已 gitignore），**不随仓库分发**，版权归原权利人。

</details>

## 免责声明

- 本模型是依据公开资料（官方发布图、实拍照片、公开文字口径）量测重建的**展示/教学用模型**，不是官方模型，尺寸与布局存在误差，不可用于任何工程用途。
- 「天宫」「中国载人航天」等名称与标识的权利归相关权利人所有；本项目与相关机构无隶属关系。
- 仓库不含任何第三方图片素材，查看器内所有纹理均在运行时程序化生成。

## 许可证

代码采用 [MIT](LICENSE)。随构建产物分发的 three.js 为 MIT，完整声明见 [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md)。
