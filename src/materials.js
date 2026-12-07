// 材质表：全部对照官方实拍/渲染图取色与质感（程序化贴图，见 textures.js）
import * as THREE from 'three';
import * as T from './textures.js';

export function makeMaterials() {
  const mliW = T.mliTextures({ seed: 7, base: [238, 236, 230], wrinkle: 1.0 });
  const mliG = T.mliTextures({ seed: 11, base: [206, 172, 108], wrinkle: 1.25, dirty: 0.12 });
  const mliS = T.mliTextures({ seed: 13, base: [198, 200, 204], wrinkle: 1.1, dirty: 0.10 });
  const paint = T.paintTextures({ seed: 21 });
  const inter = T.interiorTextures({ seed: 5 });
  const cell = T.solarCellTextures();
  const band = T.solarBandTexture();
  const edge = T.solarEdgeTexture();
  const adap = T.adapterTextures();

  const std = (o) => new THREE.MeshStandardMaterial(o);

  // 外壳类（参与剖切与透明度）
  const shell = {
    paint: std({ map: paint.map, normalMap: paint.normalMap, normalScale: new THREE.Vector2(0.6, 0.6), roughness: 0.52, metalness: 0.0, name: '舱体白色喷涂' }),
    mliWhite: std({ map: mliW.map, normalMap: mliW.normalMap, normalScale: new THREE.Vector2(1.15, 1.15), roughness: 0.78, metalness: 0.0, name: '多层隔热组件（白色 beta 布）' }),
    mliGold: std({ map: mliG.map, normalMap: mliG.normalMap, normalScale: new THREE.Vector2(1.3, 1.3), roughness: 0.5, metalness: 0.35, name: '多层隔热组件（金色）' }),
    mliSilver: std({ map: mliS.map, normalMap: mliS.normalMap, normalScale: new THREE.Vector2(1.2, 1.2), roughness: 0.42, metalness: 0.55, name: '多层隔热组件（镀铝）' }),
    inner: std({ map: inter.map, roughness: 0.7, metalness: 0.0, name: '舱内衬板' }),
    frame: std({ color: 0x9aa0a6, roughness: 0.45, metalness: 0.75, name: '结构框/端框' }),
  };

  // 非外壳
  const misc = {
    structGrey: std({ color: 0x8b9198, roughness: 0.5, metalness: 0.7, name: '结构件' }),
    // 舱内/夹层金属件：降低金属度，避免朝地的大平面在「地球反照」平行光下整片落入镜面反射峰值而呈饱和蓝
    inMetal: std({ color: 0xa7adb4, roughness: 0.62, metalness: 0.25, name: '舱内金属件' }),
    inMetalDark: std({ color: 0x4a4f56, roughness: 0.62, metalness: 0.25, name: '舱内深色金属件' }),
    structDark: std({ color: 0x3b4046, roughness: 0.55, metalness: 0.6, name: '深色结构件' }),
    truss: std({ color: 0xd9dbde, roughness: 0.45, metalness: 0.6, name: '桁架' }),
    dockMetal: std({ color: 0xcfd3d8, roughness: 0.2, metalness: 1.0, name: '对接环金属反光表面' }),
    dockDark: std({ color: 0x5a6068, roughness: 0.35, metalness: 0.9, name: '对接机构内框' }),
    adapter: std({ map: adap.map, normalMap: adap.normalMap, normalScale: new THREE.Vector2(0.8, 0.8), roughness: 0.5, metalness: 0.6, name: '舱外载荷适配器基板' }),
    solarCell: std({ map: cell.map, roughness: 0.32, metalness: 0.25, name: '柔性太阳翼电池片' }),
    solarBand: std({ map: band, roughness: 0.4, metalness: 0.5, name: '太阳翼分段带' }),
    solarEdge: std({ map: edge, roughness: 0.55, metalness: 0.1, name: '太阳翼聚酰亚胺边缘' }),
    solarBack: std({ color: 0x2b2f36, roughness: 0.6, metalness: 0.3, name: '太阳翼背面' }),
    boom: std({ color: 0x23262b, roughness: 0.5, metalness: 0.7, name: '中央展开梁' }),
    armWhite: std({ color: 0xe6e7e9, roughness: 0.5, metalness: 0.2, name: '机械臂臂杆' }),
    armJoint: std({ color: 0xb8bcc2, roughness: 0.35, metalness: 0.85, name: '机械臂关节' }),
    gold: std({ color: 0xc9a04a, roughness: 0.35, metalness: 0.9, name: '金色镀层' }),
    dish: std({ color: 0xf2f2f0, roughness: 0.6, metalness: 0.05, side: THREE.DoubleSide, name: '天线反射面' }),
    glass: std({ color: 0x0e1a2a, roughness: 0.08, metalness: 0.6, name: '舷窗' }),
    thruster: std({ color: 0x6f7780, roughness: 0.35, metalness: 0.9, name: '霍尔电推进器' }),
    tank: std({ color: 0xc8ccd2, roughness: 0.3, metalness: 0.9, name: '推进剂贮箱' }),
    lamp: std({ color: 0xffffff, emissive: 0xfff2d0, emissiveIntensity: 1.6, roughness: 0.4, name: '云台照明灯' }),
    camera: std({ color: 0x23272c, roughness: 0.4, metalness: 0.7, name: '高清摄像机' }),
    // 舱内
    inWhite: std({ map: inter.map, roughness: 0.72, metalness: 0.0, name: '舱内面板' }),
    inFloor: std({ color: 0xd9dbe0, roughness: 0.75, metalness: 0.05, name: '舱内地板/顶板' }),
    handrail: std({ color: 0x1f4fd8, roughness: 0.5, metalness: 0.2, name: '蓝色扶手' }),
    bag: std({ color: 0xe8e3d2, roughness: 0.85, metalness: 0.0, name: '货物包' }),
    bagStrap: std({ color: 0x1f4fd8, roughness: 0.6, metalness: 0.0, name: '货物包绑带' }),
    orange: std({ color: 0xf08a24, roughness: 0.7, metalness: 0.0, name: '橙色储物箱' }),
    rackBody: std({ color: 0xe4e1d8, roughness: 0.7, metalness: 0.05, name: '实验柜柜体' }),
    rackEmpty: std({ color: 0x4a5058, roughness: 0.6, metalness: 0.3, name: '空置机柜位' }),
    pipeCool: std({ color: 0x2f7de0, roughness: 0.4, metalness: 0.5, name: '冷却液回路管路（示意色）' }),
    pipeGas: std({ color: 0x3fae5a, roughness: 0.4, metalness: 0.5, name: '气体/再生生保管路（示意色）' }),
    cable: std({ color: 0xe2b33c, roughness: 0.6, metalness: 0.2, name: '电缆束（示意色）' }),
    duct: std({ color: 0xc6cad0, roughness: 0.45, metalness: 0.5, name: '通风风管' }),
    lightStrip: std({ color: 0xffffff, emissive: 0xfff4dc, emissiveIntensity: 1.2, roughness: 0.5, name: '舱内照明灯带' }),
  };

  const all = { ...shell, ...misc };
  // 贴图平铺密度（米/次）
  const tile = {
    paint: [2.4, 2.4], mliWhite: [1.8, 1.8], mliGold: [1.6, 1.6], mliSilver: [1.6, 1.6], inner: [1.2, 1.2],
  };
  for (const k of Object.keys(tile)) {
    const t = all[k].map; if (t) t.repeat.set(1, 1);
  }
  return { shell, misc, all, tile };
}
