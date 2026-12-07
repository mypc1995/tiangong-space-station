#!/usr/bin/env bash
# 批量下载节点舱/小柱段交界核验用图
# 用法：bash tools/fetch_verify.sh [输出目录]   默认输出到 ./refs-verify
# 说明：图片版权归原权利人所有，仅用于本地核验，不随仓库分发
set -u
OUT="${1:-refs-verify}"
PY="${PY:-python3}"
cd "$(dirname "$0")/.." || exit 1
mkdir -p "$OUT"
dl() { # name url
  curl -sL --max-time 60 -A "Mozilla/5.0" -o "$OUT/$1" "$2"
  sz=$(stat -c %s "$OUT/$1" 2>/dev/null || echo 0)
  dim=$("$PY" -c "import sys;from PIL import Image;im=Image.open(sys.argv[1]);print(im.size)" "$OUT/$1" 2>/dev/null || echo "not-image")
  echo "$1  $sz  $dim"
}
dl cctv_len16.jpg   "https://p1.img.cctvpic.com/cportal/cnews-yz/img/2021/04/29/914b22f8af584dbf83df993932c50c48_16x9.jpg"
dl cctv_struct2.jpg "https://p1.img.cctvpic.com/cportal/cnews-yz/img/2021/04/29/5024370f8af740528d036b89a44f5886_16x9.jpg"
dl cctv_anim.jpg    "https://p1.img.cctvpic.com/cportal/cnews-yz/img/2021/04/29/eedd7f756c024c2aa6fecaf35d0bb1be_16x9.jpg"
dl cctv_launch1.jpg "https://p1.img.cctvpic.com/cportal/cnews-yz/img/2021/04/29/c97b936260204f2d8f936d169b288909_16x9.jpg"
dl cctv_launch2.jpg "https://p1.img.cctvpic.com/cportal/cnews-yz/img/2021/04/29/96d54b57b586485a8299e0dfaa08dce6_16x9.jpg"
dl people_core.jpg  "https://rmrbcmsonline.peopleapp.com/rb_recsys/img/2021/0507/d00893078dafaccdb20e40adfcbdf1fe_575256276343189504.jpeg"
dl people_model.jpg "https://rmrbcmsonline.peopleapp.com/rb_recsys/img/2021/0507/d00893078dafaccdb20e40adfcbdf1fe_575256276661956608.jpeg"
dl people_cfg.jpg   "https://rmrbcmsonline.peopleapp.com/rb_recsys/img/2021/0507/d00893078dafaccdb20e40adfcbdf1fe_575256275705655296.jpeg"
dl qq_joint.jpg     "http://inews.gtimg.com/newsapp_bt/0/13361355270/641"
dl qq_struct.jpg    "http://inews.gtimg.com/newsapp_bt/0/13470306234/641"
dl qq_nodeport.jpg  "http://inews.gtimg.com/newsapp_bt/0/13470306202/641"
dl qq_core.jpg      "http://inews.gtimg.com/newsapp_bt/0/13361355233/641"
dl baike_shop.jpg   "https://bkimg.cdn.bcebos.com/pic/8694a4c27d1ed21b0ef42c562e3bcac451da81cb9171?x-bce-process=image/resize,m_lfit,w_2538,limit_1"
dl baike_len.jpg    "https://bkimg.cdn.bcebos.com/pic/63d0f703918fa0ec08fa67acc6db4eee3d6d55fb6d77?x-bce-process=image/resize,m_lfit,w_1270,limit_1"
