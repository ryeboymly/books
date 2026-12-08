# CS 射击游戏 — 落日天空背景方案

> **需求**：游戏场景需要落日背景
> **方案**：CanvasTexture 程序化生成渐变天空 + 太阳 + 云层，作为场景背景
> **约束**：零外部图片文件，纯代码生成

---

## 方案：程序化落日天空盒

### 1. 落日天空纹理生成器

```typescript
// lib/textures.ts（追加）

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

### 2. 应用到场景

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

### 3. （可选）天空盒球体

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

### 4. （可选）动态太阳光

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

## 效果说明

| 元素 | 内容 |
|---|---|
| 天空 | 深紫蓝→红紫→橙红→金黄渐变 |
| 太阳 | 右上方，多层光晕 + 本体径向渐变 |
| 云层 | 12 朵半透明暖色云，靠近太阳偏暖 |
| 远山 | 两层山脉剪影，深紫色 |
| 星星 | 顶部 40 颗微弱星点 |
| 雾色 | 紫红色指数雾，配合天空 |
| 光照 | 暖橙色平行光 + 紫色环境光 |

---

> **文档版本**：v1.0  
> **创建日期**：2026-12-08  
> **状态**：待大头虾执行
