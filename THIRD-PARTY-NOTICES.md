# 第三方许可声明 / Third-Party Notices

本项目自身代码采用 MIT 许可（见 [LICENSE](LICENSE)）。以下第三方组件随源码或随构建产物一并分发：

## three.js

- 版本：r170（npm 包 `three@0.170.0`）
- 许可：MIT
- 版权：Copyright 2010-2024 Three.js Authors
- SPDX-License-Identifier: MIT
- 主页：https://threejs.org/

构建产物 `dist/tiangong-viewer.html` 内联了 three.js 的运行时代码。`build.mjs` 中 esbuild 使用 `legalComments: 'inline'`，因此上游的版权与许可声明原样保留在产物中：

```js
/**
 * @license
 * Copyright 2010-2024 Three.js Authors
 * SPDX-License-Identifier: MIT
 */
```

three.js MIT 许可全文：

```
The MIT License

Copyright © 2010-2024 three.js authors

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

## esbuild

- 版本：0.28.x（仅构建期依赖，不随产物分发）
- 许可：MIT
- 版权：Copyright 2018-present Evan Wallace

## 说明

- 本仓库**不包含**任何第三方图片、照片、视频或模型素材。核验用的公开图片由 `tools/fetch_verify.sh`、`tools/fetch_commons.sh` 按需下载到本地 `refs-verify/`（已在 `.gitignore` 中排除），版权归原权利人所有。
- 查看器中的所有纹理均为运行时程序化生成，无外部素材嵌入（可用 `python tools/check_selfcontained.py` 核验：外部加载 0 处）。
