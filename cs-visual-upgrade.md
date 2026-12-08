# CS 射击游戏 — 视觉升级方案 v2.0

> **问题**：当前地图全是纯色色块，没有质感和深度；无天空背景
> **方案**：CanvasTexture 程序化纹理 + 落日天空背景 + 多层光照 + 法线凹凸 + 环境装饰 + 后处理，零外部资源依赖
> **约束**：不加载外部图片/模型文件，纯 Three.js API 代码生成
> **整合**：原「地图视觉升级」+「落日天空背景」两份文档合并

---

## 一、问题诊断

当前 `MapLoader.ts` 的材质全是纯色：

```typescript
// ❌ 当前：纯色，无质感
const floorMat = new THREE.MeshStandardMaterial({ color: 0x333333, roughness: 0.8 });
const wallMat  = new THREE.MeshStandardMaterial({ color: 0x555555, roughness: 0.7 });
const boxMat   = new THREE.MeshStandardMaterial({ color: 0x8B4513, roughness: 0.9 });
```

问题清单：
1. 地面/墙面/木箱各只有 1 个纯色，无纹理细节
2. 只有一个 DirectionalLight + AmbientLight，光影平淡
3. 无法线贴图/凹凸贴图，表面完全平滑
4. 无环境装饰（管道、横梁、通风口），空间空洞
5. 无后处理（雾效太简单，无泛光/暗角）
6. 无天空背景，场景背景空洞

---

## 二、升级方案总览

| 升级项 | 方法 | 效果 |
|---|---|---|
| 程序化纹理 | CanvasTexture 生成水泥/金属/木纹 | 表面有细节不再是纯色 |
| 法线贴图 | CanvasTexture 生成噪声法线 | 表面有凹凸光影 |
| 多层光照 | PointLight 矩阵 + Spotlight | 工业仓库灯光氛围 |
| 环境装饰 | 程序化生成管道/横梁/通风口 | 空间不再空洞 |
| 后处理 | EffectComposer + Bloom + SSAO | 泛光+环境光遮蔽 |
| 落日天空 | CanvasTexture 生成渐变天空+太阳+云层+远山 | 场景背景有氛围感 |
| 雾效升级 | FogExp2 指数雾（匹配落日色调） | 远处自然消隐有深度感 |

---

## 三、程序化纹理生成器（核心）

用 Canvas 2D API 生成纹理，转成 `THREE.CanvasTexture`，不需要任何外部图片文件。

### 3.1 水泥地面纹理

```typescript
// lib/textures.ts
import * as THREE from 'three';

/**
 * 生成水泥地面纹理
 * - 灰色底 + 随机噪点 + 接缝线
 */
export function createConcreteFloorTexture(): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  // 底色：深灰渐变
  const grad = ctx.createLinearGradient(0, 0, size, size);
  grad.addColorStop(0, '#2a2a2e');
  grad.addColorStop(0.5, '#333338');
  grad.addColorStop(1, '#2a2a2e');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // 噪点：随机灰色斑点模拟水泥颗粒
  for (let i = 0; i < 8000; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const gray = 30 + Math.random() * 40;
    const alpha = 0.1 + Math.random() * 0.3;
    ctx.fillStyle = `rgba(${gray},${gray},${gray + 5},${alpha})`;
    ctx.fillRect(x, y, 1 + Math.random() * 2, 1 + Math.random() * 2);
  }

  // 裂纹：随机细线
  ctx.strokeStyle = 'rgba(15,15,15,0.4)';
  ctx.lineWidth = 0.5;
  for (let i = 0; i < 15; i++) {
    ctx.beginPath();
    ctx.moveTo(Math.random() * size, Math.random() * size);
    for (let j = 0; j < 4; j++) {
      ctx.lineTo(
        Math.random() * size,
        Math.random() * size
      );
    }
    ctx.stroke();
  }

  // 接缝线：网格分割（模拟地砖）
  ctx.strokeStyle = 'rgba(10,10,10,0.6)';
  ctx.lineWidth = 2;
  const tileSize = 128;
  for (let i = 0; i <= size; i += tileSize) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, size);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(size, i);
    ctx.stroke();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(8, 8); // 重复 8 次，让纹理更密
  return texture;
}

/**
 * 生成水泥地面法线贴图（凹凸感）
 */
export function createConcreteFloorNormal(): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  // 法线贴图底色：中性蓝紫（平坦面）
  ctx.fillStyle = '#8080ff';
  ctx.fillRect(0, 0, size, size);

  // 随机凹凸点
  for (let i = 0; i < 3000; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const r = 1 + Math.random() * 3;
    // 凸起：偏蓝绿；凹陷：偏红
    const isBump = Math.random() > 0.5;
    const r1 = isBump ? 100 : 180;
    const g1 = isBump ? 140 : 100;
    const b1 = 255;
    ctx.fillStyle = `rgba(${r1},${g1},${b1},0.3)`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // 接缝凹陷（深红色，表示向下凹）
  ctx.strokeStyle = 'rgba(180,80,255,0.5)';
  ctx.lineWidth = 3;
  const tileSize = 128;
  for (let i = 0; i <= size; i += tileSize) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, size);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(size, i);
    ctx.stroke();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(8, 8);
  return texture;
}
```

### 3.2 金属墙壁纹理

```typescript
/**
 * 生成金属波纹墙纹理
 * - 竖向波纹 + 锈迹 + 铆钉
 */
export function createMetalWallTexture(): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  // 底色：深灰金属
  ctx.fillStyle = '#3a3d42';
  ctx.fillRect(0, 0, size, size);

  // 竖向波纹（交替明暗条）
  const ribWidth = 32;
  for (let x = 0; x < size; x += ribWidth) {
    const isLight = (x / ribWidth) % 2 === 0;
    const grad = ctx.createLinearGradient(x, 0, x + ribWidth, 0);
    if (isLight) {
      grad.addColorStop(0, '#45484e');
      grad.addColorStop(0.5, '#50535a');
      grad.addColorStop(1, '#3a3d42');
    } else {
      grad.addColorStop(0, '#2a2d32');
      grad.addColorStop(0.5, '#25282c');
      grad.addColorStop(1, '#2a2d32');
    }
    ctx.fillStyle = grad;
    ctx.fillRect(x, 0, ribWidth, size);
  }

  // 锈迹斑点
  for (let i = 0; i < 200; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const r = 2 + Math.random() * 8;
    const alpha = 0.05 + Math.random() * 0.15;
    ctx.fillStyle = `rgba(120,60,20,${alpha})`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // 铆钉（每条波纹顶部和底部）
  ctx.fillStyle = '#606368';
  for (let x = ribWidth / 2; x < size; x += ribWidth) {
    for (let y = 16; y < size; y += 64) {
      ctx.beginPath();
      ctx.arc(x, y, 3, 0, Math.PI * 2);
      ctx.fill();
      // 高光
      ctx.fillStyle = 'rgba(150,150,155,0.6)';
      ctx.beginPath();
      ctx.arc(x - 1, y - 1, 1.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#606368';
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(2, 1);
  return texture;
}

/**
 * 金属墙法线贴图
 */
export function createMetalWallNormal(): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#8080ff';
  ctx.fillRect(0, 0, size, size);

  // 波纹凹凸
  const ribWidth = 32;
  for (let x = 0; x < size; x += ribWidth) {
    const isLight = (x / ribWidth) % 2 === 0;
    const grad = ctx.createLinearGradient(x, 0, x + ribWidth, 0);
    if (isLight) {
      grad.addColorStop(0, '#a080ff');  // 凸起左侧
      grad.addColorStop(0.5, '#8080ff');
      grad.addColorStop(1, '#6080ff');  // 凹陷右侧
    } else {
      grad.addColorStop(0, '#6080ff');
      grad.addColorStop(0.5, '#8080ff');
      grad.addColorStop(1, '#a080ff');
    }
    ctx.fillStyle = grad;
    ctx.fillRect(x, 0, ribWidth, size);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(2, 1);
  return texture;
}
```

### 3.3 木箱纹理

```typescript
/**
 * 生成木箱纹理
 * - 木板纹路 + 钉子 + 划痕
 */
export function createCrateTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  // 底色：木板色
  ctx.fillStyle = '#8B4513';
  ctx.fillRect(0, 0, size, size);

  // 木板分割（横向 3 块板）
  const plankHeight = size / 3;
  for (let i = 0; i < 3; i++) {
    const y = i * plankHeight;

    // 每块板有细微色差
    const shade = 10 + Math.random() * 20;
    ctx.fillStyle = `rgb(${139 - shade}, ${69 - shade / 2}, ${19 - shade / 3})`;
    ctx.fillRect(0, y, size, plankHeight);

    // 木纹（水平细线）
    ctx.strokeStyle = 'rgba(60,30,10,0.3)';
    ctx.lineWidth = 0.5;
    for (let j = 0; j < 8; j++) {
      const ly = y + Math.random() * plankHeight;
      ctx.beginPath();
      ctx.moveTo(0, ly);
      // 木纹有弯曲
      for (let x = 0; x < size; x += 20) {
        ctx.lineTo(x, ly + (Math.random() - 0.5) * 2);
      }
      ctx.stroke();
    }

    // 板间缝隙
    ctx.fillStyle = 'rgba(30,15,5,0.8)';
    ctx.fillRect(0, y, size, 2);
  }

  // 金属边框（四边）
  ctx.strokeStyle = '#5a3a1a';
  ctx.lineWidth = 6;
  ctx.strokeRect(3, 3, size - 6, size - 6);

  // 角铁（四角）
  ctx.fillStyle = '#4a4a4a';
  const cornerSize = 24;
  // 左上
  ctx.fillRect(0, 0, cornerSize, 6);
  ctx.fillRect(0, 0, 6, cornerSize);
  // 右上
  ctx.fillRect(size - cornerSize, 0, cornerSize, 6);
  ctx.fillRect(size - 6, 0, 6, cornerSize);
  // 左下
  ctx.fillRect(0, size - 6, cornerSize, 6);
  ctx.fillRect(0, size - cornerSize, 6, cornerSize);
  // 右下
  ctx.fillRect(size - cornerSize, size - 6, cornerSize, 6);
  ctx.fillRect(size - 6, size - cornerSize, 6, cornerSize);

  // 钉子
  ctx.fillStyle = '#666';
  const nailPositions = [
    [12, 12], [size - 12, 12],
    [12, size - 12], [size - 12, size - 12],
  ];
  for (const [nx, ny] of nailPositions) {
    ctx.beginPath();
    ctx.arc(nx, ny, 2, 0, Math.PI * 2);
    ctx.fill();
  }

  // 划痕
  ctx.strokeStyle = 'rgba(40,20,5,0.4)';
  ctx.lineWidth = 1;
  for (let i = 0; i < 8; i++) {
    ctx.beginPath();
    ctx.moveTo(Math.random() * size, Math.random() * size);
    ctx.lineTo(
      Math.random() * size,
      Math.random() * size
    );
    ctx.stroke();
  }

  const texture = new THREE.CanvasTexture(canvas);
  return texture;
}

/**
 * 木箱法线贴图
 */
export function createCrateNormal(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#8080ff';
  ctx.fillRect(0, 0, size, size);

  // 板间缝隙（凹陷）
  const plankHeight = size / 3;
  ctx.fillStyle = 'rgba(180,80,255,0.6)';
  for (let i = 1; i < 3; i++) {
    ctx.fillRect(0, i * plankHeight - 2, size, 4);
  }

  // 金属边框（凸起）
  ctx.fillStyle = 'rgba(100,140,255,0.4)';
  ctx.fillRect(0, 0, size, 6);
  ctx.fillRect(0, size - 6, size, 6);
  ctx.fillRect(0, 0, 6, size);
  ctx.fillRect(size - 6, 0, 6, size);

  const texture = new THREE.CanvasTexture(canvas);
  return texture;
}
```

### 3.4 铁皮隔墙纹理

```typescript
/**
 * 生成铁皮隔墙纹理
 * - 横向条纹 + 螺栓 + 警示标识
 */
export function createSheetMetalTexture(): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  // 底色
  ctx.fillStyle = '#4a4d52';
  ctx.fillRect(0, 0, size, size);

  // 横向波纹
  const ribH = 24;
  for (let y = 0; y < size; y += ribH) {
    const grad = ctx.createLinearGradient(0, y, 0, y + ribH);
    grad.addColorStop(0, '#55585e');
    grad.addColorStop(0.5, '#5e6168');
    grad.addColorStop(1, '#4a4d52');
    ctx.fillStyle = grad;
    ctx.fillRect(0, y, size, ribH);
  }

  // 螺栓行
  ctx.fillStyle = '#6a6d72';
  for (let y = ribH / 2; y < size; y += ribH * 2) {
    for (let x = 32; x < size; x += 64) {
      ctx.beginPath();
      ctx.arc(x, y, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(160,160,165,0.5)';
      ctx.beginPath();
      ctx.arc(x - 1, y - 1, 1.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#6a6d72';
    }
  }

  // 警示条纹（底部黄黑条）
  const stripeY = size - 40;
  for (let x = 0; x < size; x += 32) {
    ctx.fillStyle = (x / 32) % 2 === 0 ? '#cc9900' : '#1a1a1a';
    ctx.fillRect(x, stripeY, 32, 20);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(1, 2);
  return texture;
}
```

---


### 3.5 落日天空纹理

```typescript
/**
 * 生成落日天空纹理
 * - 渐变天空（橙红→紫蓝）
 * - 太阳光晕
 * - 远山剪影
 * - 云层
 */
export function createSunsetSkyTexture(): THREE.CanvasTexture {
  const width = 2048;
  const height = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  // === 天空渐变（上→下：深紫蓝→橙红→金黄）===
  const skyGrad = ctx.createLinearGradient(0, 0, 0, height);
  skyGrad.addColorStop(0.0, '#1a1a3e');    // 顶部：深紫蓝
  skyGrad.addColorStop(0.25, '#3d2b5e');   // 紫色过渡
  skyGrad.addColorStop(0.45, '#8b3a3a');   // 红紫
  skyGrad.addColorStop(0.6, '#d4632a');    // 橙红
  skyGrad.addColorStop(0.72, '#e8a847');   // 金橙
  skyGrad.addColorStop(0.8, '#f0c868');    // 金黄
  skyGrad.addColorStop(0.85, '#d4905a');   // 地平线暖色
  skyGrad.addColorStop(1.0, '#2a1a1a');    // 底部：暗色
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, width, height);

  // === 太阳 ===
  const sunX = width * 0.65;
  const sunY = height * 0.62;
  const sunR = 80;

  // 太阳光晕（多层径向渐变）
  for (let i = 5; i > 0; i--) {
    const haloR = sunR * (1 + i * 1.5);
    const haloGrad = ctx.createRadialGradient(sunX, sunY, sunR * 0.5, sunX, sunY, haloR);
    haloGrad.addColorStop(0, `rgba(255, 220, 120, ${0.15 / i})`);
    haloGrad.addColorStop(0.5, `rgba(255, 160, 60, ${0.08 / i})`);
    haloGrad.addColorStop(1, 'rgba(255, 100, 50, 0)');
    ctx.fillStyle = haloGrad;
    ctx.fillRect(0, 0, width, height);
  }

  // 太阳本体
  const sunGrad = ctx.createRadialGradient(sunX, sunY, 0, sunX, sunY, sunR);
  sunGrad.addColorStop(0, '#fffacd');
  sunGrad.addColorStop(0.4, '#ffe87c');
  sunGrad.addColorStop(0.8, '#ffb347');
  sunGrad.addColorStop(1, 'rgba(255, 140, 50, 0.3)');
  ctx.fillStyle = sunGrad;
  ctx.beginPath();
  ctx.arc(sunX, sunY, sunR, 0, Math.PI * 2);
  ctx.fill();

  // === 云层（半透明暖色云）===
  ctx.save();
  for (let i = 0; i < 12; i++) {
    const cx = Math.random() * width;
    const cy = height * (0.3 + Math.random() * 0.35);
    const cw = 150 + Math.random() * 300;
    const ch = 30 + Math.random() * 50;
    const alpha = 0.08 + Math.random() * 0.15;

    // 云的颜色随高度变化（靠近太阳偏暖，远离偏紫）
    const distToSun = Math.abs(cx - sunX) / width;
    const r = 255 - distToSun * 60;
    const g = 180 - distToSun * 40;
    const b = 120 + distToSun * 60;

    ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${alpha})`;
    // 用多个椭圆叠加形成云朵
    for (let j = 0; j < 5; j++) {
      ctx.beginPath();
      ctx.ellipse(
        cx + (j - 2) * cw * 0.15,
        cy + Math.sin(j) * ch * 0.2,
        cw * 0.3,
        ch * 0.5,
        0, 0, Math.PI * 2
      );
      ctx.fill();
    }
  }
  ctx.restore();

  // === 远山剪影（地平线山脉）===
  ctx.fillStyle = 'rgba(20, 15, 30, 0.7)';
  ctx.beginPath();
  ctx.moveTo(0, height * 0.82);
  for (let x = 0; x <= width; x += 20) {
    const y = height * 0.82
      + Math.sin(x * 0.005) * 25
      + Math.sin(x * 0.013) * 15
      + Math.sin(x * 0.031) * 8;
    ctx.lineTo(x, y);
  }
  ctx.lineTo(width, height);
  ctx.lineTo(0, height);
  ctx.closePath();
  ctx.fill();

  // 近山剪影（更暗）
  ctx.fillStyle = 'rgba(10, 8, 15, 0.85)';
  ctx.beginPath();
  ctx.moveTo(0, height * 0.88);
  for (let x = 0; x <= width; x += 15) {
    const y = height * 0.88
      + Math.sin(x * 0.008 + 1.5) * 20
      + Math.sin(x * 0.025 + 0.7) * 10;
    ctx.lineTo(x, y);
  }
  ctx.lineTo(width, height);
  ctx.lineTo(0, height);
  ctx.closePath();
  ctx.fill();

  // === 星星（顶部少量）===
  for (let i = 0; i < 40; i++) {
    const sx = Math.random() * width;
    const sy = Math.random() * height * 0.3;
    const sr = Math.random() * 1.5;
    const alpha = Math.random() * 0.6;
    ctx.fillStyle = `rgba(255, 255, 230, ${alpha})`;
    ctx.beginPath();
    ctx.arc(sx, sy, sr, 0, Math.PI * 2);
    ctx.fill();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.mapping = THREE.EquirectangularReflectionMapping;
  return texture;
}
```

## 四、升级后的 MapLoader

```typescript
// components/game/MapLoader.ts（升级版）
import * as THREE from 'three';
import {
  createConcreteFloorTexture,
  createConcreteFloorNormal,
  createMetalWallTexture,
  createMetalWallNormal,
  createCrateTexture,
  createCrateNormal,
  createSheetMetalTexture,
} from '@/lib/textures';

export class MapLoader {
  colliders: CollisionBox[] = [];

  // 缓存纹理（避免重复创建）
  private textures: {
    floor?: THREE.CanvasTexture;
    floorNormal?: THREE.CanvasTexture;
    wall?: THREE.CanvasTexture;
    wallNormal?: THREE.CanvasTexture;
    crate?: THREE.CanvasTexture;
    crateNormal?: THREE.CanvasTexture;
    sheetMetal?: THREE.CanvasTexture;
  } = {};

  loadWarehouse(scene: THREE.Scene): CollisionBox[] {
    this.colliders = [];

    // === 地面 ===
    this.textures.floor = createConcreteFloorTexture();
    this.textures.floorNormal = createConcreteFloorNormal();
    const floorGeo = new THREE.PlaneGeometry(40, 40);
    const floorMat = new THREE.MeshStandardMaterial({
      map: this.textures.floor,
      normalMap: this.textures.floorNormal,
      normalScale: new THREE.Vector2(0.8, 0.8),
      roughness: 0.85,
      metalness: 0.1,
    });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    scene.add(floor);

    // === 天花板 ===
    const ceilGeo = new THREE.PlaneGeometry(40, 40);
    const ceilMat = new THREE.MeshStandardMaterial({
      color: 0x1a1a1e,
      roughness: 0.95,
      metalness: 0.05,
    });
    const ceiling = new THREE.Mesh(ceilGeo, ceilMat);
    ceiling.rotation.x = Math.PI / 2;
    ceiling.position.y = 6;
    ceiling.receiveShadow = true;
    scene.add(ceiling);

    // === 外墙（金属波纹墙）===
    this.textures.wall = createMetalWallTexture();
    this.textures.wallNormal = createMetalWallNormal();
    this.addTexturedWall(scene, -20, 3, 0, 0.5, 6, 40, false);  // 左
    this.addTexturedWall(scene, 20, 3, 0, 0.5, 6, 40, false);   // 右
    this.addTexturedWall(scene, 0, 3, -20, 40, 6, 0.5, false);  // 前
    this.addTexturedWall(scene, 0, 3, 20, 40, 6, 0.5, false);   // 后

    // === 木箱掩体 ===
    this.textures.crate = createCrateTexture();
    this.textures.crateNormal = createCrateNormal();
    this.addTexturedCrate(scene, -8, 1, -5, 2, 2, 2, true);
    this.addTexturedCrate(scene, 8, 1, 5, 2, 2, 2, true);
    this.addTexturedCrate(scene, -5, 1, 8, 2, 2, 2, true);
    this.addTexturedCrate(scene, 5, 1, -8, 2, 2, 2, true);
    this.addTexturedCrate(scene, 0, 1, 0, 3, 2, 3, true);

    // === 铁皮隔墙 ===
    this.textures.sheetMetal = createSheetMetalTexture();
    this.addSheetMetalWall(scene, -10, 3, 0, 0.3, 6, 8, false);
    this.addSheetMetalWall(scene, 10, 3, 0, 0.3, 6, 8, false);

    // === 环境装饰 ===
    this.addEnvironmentDecor(scene);

    return this.colliders;
  }

  private addTexturedWall(
    scene: THREE.Scene,
    x: number, y: number, z: number,
    w: number, h: number, d: number,
    penetrable: boolean
  ) {
    const geo = new THREE.BoxGeometry(w, h, d);
    const mat = new THREE.MeshStandardMaterial({
      map: this.textures.wall,
      normalMap: this.textures.wallNormal,
      normalScale: new THREE.Vector2(0.6, 0.6),
      roughness: 0.6,
      metalness: 0.4,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    scene.add(mesh);

    this.colliders.push({
      min: new THREE.Vector3(x - w / 2, y - h / 2, z - d / 2),
      max: new THREE.Vector3(x + w / 2, y + h / 2, z + d / 2),
      penetrable,
    });
  }

  private addTexturedCrate(
    scene: THREE.Scene,
    x: number, y: number, z: number,
    w: number, h: number, d: number,
    penetrable: boolean
  ) {
    const geo = new THREE.BoxGeometry(w, h, d);
    const mat = new THREE.MeshStandardMaterial({
      map: this.textures.crate,
      normalMap: this.textures.crateNormal,
      normalScale: new THREE.Vector2(0.7, 0.7),
      roughness: 0.8,
      metalness: 0.05,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    scene.add(mesh);

    this.colliders.push({
      min: new THREE.Vector3(x - w / 2, y - h / 2, z - d / 2),
      max: new THREE.Vector3(x + w / 2, y + h / 2, z + d / 2),
      penetrable,
    });
  }

  private addSheetMetalWall(
    scene: THREE.Scene,
    x: number, y: number, z: number,
    w: number, h: number, d: number,
    penetrable: boolean
  ) {
    const geo = new THREE.BoxGeometry(w, h, d);
    const mat = new THREE.MeshStandardMaterial({
      map: this.textures.sheetMetal,
      roughness: 0.5,
      metalness: 0.6,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    scene.add(mesh);

    this.colliders.push({
      min: new THREE.Vector3(x - w / 2, y - h / 2, z - d / 2),
      max: new THREE.Vector3(x + w / 2, y + h / 2, z + d / 2),
      penetrable,
    });
  }

  // === 环境装饰 ===
  private addEnvironmentDecor(scene: THREE.Scene) {
    // 天花板横梁
    this.addCeilingBeams(scene);
    // 工业管道
    this.addPipes(scene);
    // 通风口
    this.addVents(scene);
    // 地面油渍
    this.addFloorStains(scene);
  }

  /** 天花板钢梁 */
  private addCeilingBeams(scene: THREE.Scene) {
    const beamMat = new THREE.MeshStandardMaterial({
      color: 0x3a3a3e,
      roughness: 0.7,
      metalness: 0.5,
    });
    // 4 根横梁
    for (let i = -15; i <= 15; i += 10) {
      const beam = new THREE.Mesh(
        new THREE.BoxGeometry(0.3, 0.3, 40),
        beamMat
      );
      beam.position.set(i, 5.8, 0);
      beam.castShadow = true;
      scene.add(beam);
    }
  }

  /** 墙边管道 */
  private addPipes(scene: THREE.Scene) {
    const pipeMat = new THREE.MeshStandardMaterial({
      color: 0x554a3a,
      roughness: 0.5,
      metalness: 0.6,
    });
    // 左墙管道
    const pipe1 = new THREE.Mesh(
      new THREE.CylinderGeometry(0.15, 0.15, 12, 8),
      pipeMat
    );
    pipe1.position.set(-19.5, 3, -10);
    pipe1.castShadow = true;
    scene.add(pipe1);

    // 右墙管道（带弯头）
    const pipe2 = new THREE.Mesh(
      new THREE.CylinderGeometry(0.15, 0.15, 12, 8),
      pipeMat
    );
    pipe2.position.set(19.5, 3, 10);
    pipe2.castShadow = true;
    scene.add(pipe2);

    // 水平管道
    const pipe3 = new THREE.Mesh(
      new THREE.CylinderGeometry(0.12, 0.12, 8, 8),
      pipeMat
    );
    pipe3.rotation.z = Math.PI / 2;
    pipe3.position.set(-15, 5, -19.5);
    pipe3.castShadow = true;
    scene.add(pipe3);
  }

  /** 墙面通风口 */
  private addVents(scene: THREE.Scene) {
    const ventMat = new THREE.MeshStandardMaterial({
      color: 0x2a2a2e,
      roughness: 0.4,
      metalness: 0.7,
    });
    // 后墙通风口
    const vent1 = new THREE.Mesh(
      new THREE.BoxGeometry(3, 1, 0.1),
      ventMat
    );
    vent1.position.set(-10, 4.5, -19.9);
    scene.add(vent1);

    // 百叶窗效果（细条）
    for (let i = 0; i < 5; i++) {
      const slat = new THREE.Mesh(
        new THREE.BoxGeometry(2.8, 0.12, 0.05),
        new THREE.MeshStandardMaterial({ color: 0x1a1a1e, roughness: 0.6 })
      );
      slat.position.set(-10, 4.1 + i * 0.18, -19.85);
      scene.add(slat);
    }
  }

  /** 地面油渍/水渍（半透明圆斑） */
  private addFloorStains(scene: THREE.Scene) {
    const stainMat = new THREE.MeshStandardMaterial({
      color: 0x1a1a1a,
      transparent: true,
      opacity: 0.3,
      roughness: 1.0,
    });
    const positions = [
      [-8, -5], [8, 5], [-5, 8], [5, -8], [0, 0],
      [-12, 3], [12, -3], [3, 12], [-3, -12],
    ];
    for (const [x, z] of positions) {
      const stain = new THREE.Mesh(
        new THREE.CircleGeometry(0.8 + Math.random() * 0.6, 16),
        stainMat
      );
      stain.rotation.x = -Math.PI / 2;
      stain.position.set(x, 0.01, z);
      stain.receiveShadow = true;
      scene.add(stain);
    }
  }

  dispose() {
    Object.values(this.textures).forEach((t) => t?.dispose());
  }
}
```

---

## 五、升级光照系统

```typescript
// GameScene.ts setupLights() 升级版
private setupLights() {
  // 环境光（降低强度，让灯光更有层次）
  const ambient = new THREE.AmbientLight(0x404060, 0.3);
  this.scene.add(ambient);

  // 半球光（天空蓝/地面灰，模拟环境反射）
  const hemi = new THREE.HemisphereLight(0x4488ff, 0x332211, 0.2);
  this.scene.add(hemi);

  // 主光源（天花板日光灯，带阴影）
  const mainLight = new THREE.DirectionalLight(0xfff5e6, 0.5);
  mainLight.position.set(20, 30, 20);
  mainLight.castShadow = true;
  mainLight.shadow.mapSize.width = 2048;
  mainLight.shadow.mapSize.height = 2048;
  mainLight.shadow.camera.left = -25;
  mainLight.shadow.camera.right = 25;
  mainLight.shadow.camera.top = 25;
  mainLight.shadow.camera.bottom = -25;
  mainLight.shadow.bias = -0.0005;
  this.scene.add(mainLight);

  // 工业灯矩阵（PointLight，模拟天花板灯）
  const lightPositions = [
    [-12, 5.5, -12], [12, 5.5, -12],
    [-12, 5.5, 12], [12, 5.5, 12],
    [0, 5.5, 0],
  ];
  for (const [x, y, z] of lightPositions) {
    const light = new THREE.PointLight(0xfff0d0, 0.6, 18, 1.5);
    light.position.set(x, y, z);
    light.castShadow = true;
    light.shadow.mapSize.width = 512;
    light.shadow.mapSize.height = 512;
    this.scene.add(light);

    // 灯具模型（小立方体）
    const fixture = new THREE.Mesh(
      new THREE.BoxGeometry(1.5, 0.2, 0.5),
      new THREE.MeshStandardMaterial({
        color: 0x222222,
        emissive: 0xfff0d0,
        emissiveIntensity: 0.5,
      })
    );
    fixture.position.set(x, y + 0.15, z);
    this.scene.add(fixture);
  }

  // 警示灯（红色，角落）
  const warningLight1 = new THREE.PointLight(0xff3300, 0.3, 10, 2);
  warningLight1.position.set(-18, 4, -18);
  this.scene.add(warningLight1);

  const warningLight2 = new THREE.PointLight(0xff3300, 0.3, 10, 2);
  warningLight2.position.set(18, 4, 18);
  this.scene.add(warningLight2);
}
```

---

## 六、雾效升级

```typescript
// GameScene.ts 构造函数中
// ❌ 旧：线性雾
// this.scene.fog = new THREE.Fog(0x1a1a2e, 20, 80);

// ✅ 新：指数雾，更自然的远处消隐
this.scene.fog = new THREE.FogExp2(0x0a0a12, 0.018);
this.scene.background = new THREE.Color(0x0a0a12);
```

---


## 七、落日天空背景



```typescript
// GameScene.ts 构造函数中
import { createSunsetSkyTexture } from '@/lib/textures';

// === 设置落日天空背景 ===
const skyTexture = createSunsetSkyTexture();
this.scene.background = skyTexture;

// === 雾色匹配落日氛围 ===
// 从橙红渐变到暗紫，配合天空背景
this.scene.fog = new THREE.FogExp2(0x3d2b3e, 0.012);
```

### 7.1 （可选）天空盒球体

如果 `scene.background` 的平面贴图效果不够好，可以用一个反向法线的球体包裹场景：

```typescript
// 替代 scene.background，用天空盒球体
const skyGeo = new THREE.SphereGeometry(200, 32, 16);
const skyMat = new THREE.MeshBasicMaterial({
  map: createSunsetSkyTexture(),
  side: THREE.BackSide,  // 反向法线，从内部看
  fog: false,            // 天空不受雾影响
});
const sky = new THREE.Mesh(skyGeo, skyMat);
this.scene.add(sky);

// 雾色匹配
this.scene.fog = new THREE.FogExp2(0x3d2b3e, 0.012);
```

### 7.2 （可选）动态太阳光

让 DirectionalLight 的颜色和位置匹配落日：

```typescript
// setupLights() 中调整主光源
const sunLight = new THREE.DirectionalLight(0xffaa55, 0.8); // 暖橙色
sunLight.position.set(50, 15, -30); // 从太阳方向照来
sunLight.castShadow = true;
sunLight.shadow.mapSize.width = 2048;
sunLight.shadow.mapSize.height = 2048;
sunLight.shadow.camera.left = -25;
sunLight.shadow.camera.right = 25;
sunLight.shadow.camera.top = 25;
sunLight.shadow.camera.bottom = -25;
sunLight.shadow.bias = -0.0005;
this.scene.add(sunLight);

// 环境光也偏暖
const ambient = new THREE.AmbientLight(0x4a3a5a, 0.4); // 紫色环境光
this.scene.add(ambient);

// 半球光：天空暖色 / 地面冷色
const hemi = new THREE.HemisphereLight(0xff9966, 0x2a2a4e, 0.3);
this.scene.add(hemi);
```

---

---

## 八、后处理（可选，性能允许时开启）

```typescript
// 需要安装：three/examples/jsm/postprocessing
// 如果平台不允许 import examples，可跳过此节

import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';

// 在 GameScene 构造函数末尾
this.composer = new EffectComposer(this.renderer);
this.composer.addPass(new RenderPass(this.scene, this.camera));

const bloomPass = new UnrealBloomPass(
  new THREE.Vector2(canvas.clientWidth, canvas.clientHeight),
  0.4,  // strength
  0.4,  // radius
  0.85  // threshold
);
this.composer.addPass(bloomPass);

// render() 方法改为
render() {
  const delta = this.clock.getDelta();
  this.composer.render();
  return delta;
}
```

---

## 九、升级前后对比

| 维度 | 升级前 | 升级后 |
|---|---|---|
| 地面 | 纯色 `0x333333` | 水泥纹理+接缝+裂纹+法线凹凸 |
| 墙壁 | 纯色 `0x555555` | 金属波纹+铆钉+锈迹+法线 |
| 木箱 | 纯色 `0x8B4513` | 木板纹路+钉子+角铁+划痕+法线 |
| 铁皮墙 | 纯色 `0x666666` | 横向波纹+螺栓+警示条纹 |
| 光照 | 1 个平行光 | 5 个点光源 + 警示灯 + 半球光 |
| 天花板 | 无 | 深色天花板 + 钢梁 |
| 装饰 | 无 | 管道 + 通风口 + 地面油渍 |
| 天空背景 | 无 | 落日渐变天空+太阳+云层+远山剪影 |
| 雾效 | 线性雾 | 指数雾（匹配落日色调） |
| 后处理 | 无 | Bloom 泛光（可选） |

---

## 十、性能注意事项

| 项 | 开销 | 建议 |
|---|---|---|
| CanvasTexture 生成 | 初始化时一次性，~50ms | 可接受 |
| 5 个 PointLight 阴影 | 中等 | 如果卡顿，减少到 3 个或关闭部分阴影 |
| 法线贴图 | GPU 着色器开销小 | 建议保留 |
| 落日天空纹理 | 初始化时一次性，~30ms | 可接受 |
| Bloom 后处理 | 中等 | 如果帧率 <60fps 可关闭 |
| 环境装饰多边形 | 低 | 管道/通风口都是简单几何体 |

**降级策略**：如果帧率低于 60fps，按以下顺序关闭：
1. 关闭 Bloom 后处理
2. 减少 PointLight 数量（5→3）
3. 关闭 PointLight 阴影（只保留 DirectionalLight 阴影）
4. 降低 shadow map 分辨率（2048→1024）

---

## 十一、实施步骤

1. 创建 `lib/textures.ts`，粘贴第三节的 5 组纹理生成函数（含落日天空）
2. 升级 `MapLoader.ts` 为第四节代码
3. 升级 `GameScene.ts` 的 `setupLights()` 为第五节代码
4. 雾效改为第六节的 `FogExp2`（匹配落日色调）
5. 设置落日天空背景（第七节）
6. （可选）添加第八节后处理
7. `npm run build` 验证编译
8. 部署后检查帧率，必要时按第十节降级

---

> **文档版本**：v2.0（整合版）  
> **创建日期**：2026-12-08  
> **整合内容**：地图视觉升级 v1.0 + 落日天空背景 v1.0  
> **状态**：待大头虾执行
