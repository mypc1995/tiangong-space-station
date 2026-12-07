#!/usr/bin/env bash
# 下载 Commons 上天和核心舱发射前实拍与科技馆 1:1 实物件原图
# 用法：bash tools/fetch_commons.sh [输出目录]   默认输出到 ./refs-verify
# 说明：图片版权归原权利人所有，仅用于本地核验，不随仓库分发
set -u
OUT="${1:-refs-verify}"
PY="${PY:-python3}"
cd "$(dirname "$0")/.." || exit 1
mkdir -p "$OUT"
dl() {
  curl -sL --max-time 120 -A "Mozilla/5.0 (compatible; tiangong-model-verify)" -o "$OUT/$1" "$2"
  sz=$(stat -c %s "$OUT/$1" 2>/dev/null || echo 0)
  dim=$("$PY" -c "import sys;from PIL import Image;im=Image.open(sys.argv[1]);print(im.size)" "$OUT/$1" 2>/dev/null || echo "not-image")
  echo "$1  $sz  $dim"
}
B=https://upload.wikimedia.org/wikipedia/commons
dl cm_pre01.png "$B/3/38/Tianhe_before_launch_01.png"
dl cm_pre02.png "$B/a/a7/Tianhe_before_launch_02.png"
dl cm_pre03.png "$B/4/48/Tianhe_before_launch_03.png"
dl cm_pre04.png "$B/f/f4/Tianhe_before_launch_04.png"
dl cm_pre05.png "$B/3/33/Tianhe_before_launch_05.png"
dl cm_pre06.png "$B/0/09/Tianhe_before_launch_06.png"
dl cm_pre07.png "$B/a/ad/Tianhe_before_launch_07.png"
dl cm_cstm01.jpg "$B/6/6b/Tianhe_core_module_mockup_at_CSTM_01.jpg"
dl cm_cstm02.jpg "$B/b/be/Tianhe_core_module_mockup_at_CSTM_02.jpg"
dl cm_cstm04.jpg "$B/f/f6/Tianhe_core_module_mockup_at_CSTM_04.jpg"
dl cm_cstm05.jpg "$B/5/5a/Tianhe_core_module_mockup_at_CSTM_05.jpg"
dl cm_cstm06.jpg "$B/1/12/Tianhe_core_module_mockup_at_CSTM_06.jpg"
dl cm_cstm07.jpg "$B/0/08/Tianhe_core_module_mockup_at_CSTM_07.jpg"
dl cm_ground.jpg "$B/6/6b/Tianhe_core_module_at_ground_test.jpg"
