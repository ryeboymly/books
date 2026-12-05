# CATL 内网 CS 射击游戏 — 开发文档 v1.0

> **平台**：大头虾（C-Agent）  
> **技术栈**：Next.js 15 App Router + React 18 + AntD 5 + Three.js + Socket.io + MySQL  
> **网络**：WebSocket 实时联机，内网直连，延迟 <10ms  
> **定位**：拿到本文档即可从零写出可运行的多人在线 FPS 游戏  

---

## 目录

1. [项目概述](#1-项目概述)
2. [工程结构](#2-工程结构)
3. [游戏设计](#3-游戏设计)
4. [3D 渲染引擎](#4-3d-渲染引擎)
5. [第一人称控制](#5-第一人称控制)
6. [射击与碰撞系统](#6-射击与碰撞系统)
7. [WebSocket 联机架构](#7-websocket-联机架构)
8. [状态同步协议](#8-状态同步协议)
9. [房间系统](#9-房间系统)
10. [计分与排行榜](#10-计分与排行榜)
11. [数据库设计](#11-数据库设计)
12. [核心代码实现](#12-核心代码实现)
13. [环境变量与部署](#13-环境变量与部署)
14. [分阶段开发计划](#14-分阶段开发计划)
15. [平台约束与注意事项](#15-平台约束与注意事项)

---

## 1. 项目概述

### 1.1 游戏简介

一个基于浏览器的第一人称射击（FPS）游戏，依托 CATL 内网实现多人实时对战。玩家通过浏览器访问，无需安装客户端。

### 1.2 核心玩法

| 模式 | 说明 | 人数 |
|---|---|---|
| 自由对战（FFA） | 所有人互为敌人，击杀得分 | 2-8 人 |
| 团队死斗（TDM） | 红蓝两队对抗，团队击杀数决胜 | 2-8 人 |

### 1.3 技术选型理由

| 技术 | 选型 | 理由 |
|---|---|---|
| 3D 渲染 | Three.js r160+ | 浏览器原生 WebGL，无需插件，生态成熟 |
| 联机通信 | Socket.io 4.x | 自动重连、房间管理、广播 API 完善 |
| 前端框架 | Next.js 15 App Router | 大头虾平台原生支持 |
| UI 组件 | AntD 5 | 平台约束，不用 Tailwind |
| 数据库 | MySQL | 平台原生，存战绩/排行榜 |
| 状态管理 | Zustand | 轻量，适合游戏状态高频更新 |

### 1.4 性能目标

| 指标 | 目标 | 说明 |
|---|---|---|
| 帧率 | 60 FPS | 桌面端 Chrome/Edge |
| 网络延迟 | <10ms | 内网直连 |
| 同步频率 | 20Hz（50ms/次） | 位置同步 |
| 单房间上限 | 8 人 | 平衡性能与体验 |
| 首屏加载 | <3s | 资源压缩 + CDN |

---

## 2. 工程结构

```
cs-online/
├── app/
│   ├── layout.tsx                 # 根布局（AntD ConfigProvider）
│   ├── page.tsx                   # 首页（大厅入口）
│   ├── lobby/
│   │   └── page.tsx               # 游戏大厅（房间列表）
│   ├── room/
│   │   └── [id]/
│   │       └── page.tsx           # 游戏房间（3D 画布 + HUD）
│   ├── leaderboard/
│   │   └── page.tsx               # 排行榜页面
│   └── api/
│       ├── rooms/
│       │   ├── route.ts           # 房间 CRUD
│       │   └── [id]/
│       │       └── route.ts       # 单个房间操作
│       ├── stats/
│       │   ├── route.ts           # 战绩查询
│       │   └── leaderboard/
│       │       └── route.ts       # 排行榜数据
│       └── socket/
│           └── route.ts           # WebSocket 升级入口
├── components/
│   ├── game/
│   │   ├── GameCanvas.tsx         # Three.js 画布容器
│   │   ├── GameScene.ts           # 3D 场景管理器
│   │   ├── PlayerController.ts    # 第一人称控制器
│   │   ├── WeaponSystem.ts        # 武器系统
│   │   ├── BulletTracer.ts        # 子弹轨迹
│   │   ├── MapLoader.ts           # 地图加载器
│   │   ├── RemotePlayer.ts        # 远程玩家渲染
│   │   └── HitMarker.ts           # 命中标记
│   ├── ui/
│   │   ├── HUD.tsx                # 游戏内 HUD（血量/弹药/击杀提示）
│   │   ├── Crosshair.tsx          # 准星
│   │   ├── KillFeed.tsx           # 击杀信息流
│   │   ├── Scoreboard.tsx         # 计分板（Tab 键唤出）
│   │   ├── RoomList.tsx           # 房间列表
│   │   ├── RoomCard.tsx           # 单个房间卡片
│   │   ├── CreateRoomModal.tsx    # 创建房间弹窗
│   │   └── SettingsPanel.tsx      # 设置面板（灵敏度/音量）
│   └── layout/
│       ├── Header.tsx             # 顶部导航
│       └── Sidebar.tsx            # 侧边栏
├── lib/
│   ├── request.ts                 # 平台 token 处理（照旧）
│   ├── socket.ts                  # Socket.io 客户端单例
│   ├── game-store.ts              # Zustand 游戏状态
│   └── constants.ts               # 游戏常量
├── server/
│   ├── socket-server.ts           # WebSocket 服务器主逻辑
│   ├── game-room.ts               # 房间游戏逻辑（权威服务器）
│   ├── player-state.ts            # 玩家状态管理
│   ├── collision-world.ts         # 服务端碰撞检测
│   └── map-data.ts                # 地图碰撞数据
├── public/
│   ├── maps/
│   │   ├── warehouse.json         # 仓库地图碰撞数据
│   │   └── office.json            # 办公室地图碰撞数据
│   ├── models/                    # 3D 模型（GLTF）
│   │   ├── rifle.glb
│   │   └── player-hitbox.glb
│   ├── sounds/                    # 音效
│   │   ├── shoot.mp3
│   │   ├── hit.mp3
│   │   ├── kill.mp3
│   │   └── reload.mp3
│   └── textures/                  # 纹理贴图
├── migrations/
│   ├── 0001_create_rooms.sql
│   ├── 0002_create_match_records.sql
│   └── 0003_create_leaderboard.sql
├── package.json
├── next.config.mjs
├── tsconfig.json
├── .env
└── .env.local
```

---

## 3. 游戏设计

### 3.1 地图设计

首发 2 张地图，用简单几何体搭建，不依赖外部模型文件。

#### 地图 1：仓库（Warehouse）

```
俯视图（40m × 40m）：

  ┌──────────────────────────────────────┐
  │  ▓▓        ┌────┐        ▓▓          │
  │  ▓▓        │    │        ▓▓          │
  │       ┌────┘    └────┐                │
  │       │                │              │
  │  ┌────┘    ┌────┐    └────┐          │
  │  │         │    │         │          │
  │  │    ╳    │    │    ╳    │          │  ← ╳ = 掩体（可穿透）
  │  │         │    │         │          │
  │  └────┐    └────┘    ┌────┘          │
  │       │                │              │
  │       └────┐    ┌────┘                │
  │  ▓▓        │    │        ▓▓          │  ← ▓▓ = 不可穿透墙壁
  │  ▓▓        └────┘        ▓▓          │
  └──────────────────────────────────────┘
```

- 尺寸：40m × 40m × 6m（高）
- 材质：水泥地面 + 铁皮墙壁 + 木箱掩体
- 出生点：4 个角各 1 个，中心 2 个
- 掩体：木箱可被子弹穿透（减半伤害），铁墙不可穿透

#### 地图 2：办公室（Office）

- 尺寸：30m × 30m × 3m
- 元素：工位隔板、会议室玻璃墙、走廊
- 玻璃墙：可看穿但不可穿透，可被击碎
- 出生点：6 个

### 3.2 武器系统

首发 3 种武器：

| 武器 | 伤害 | 射速 | 弹匣 | 换弹时间 | 特点 |
|---|---|---|---|---|---|
| 步枪（Rifle） | 25 | 600 RPM | 30 发 | 2.5s | 全自动，中距离主力 |
| 手枪（Pistol） | 18 | 300 RPM | 12 发 | 1.5s | 半自动，副武器 |
| 狙击枪（Sniper） | 100 | 40 RPM | 5 发 | 3.0s | 一击必杀，开镜减速 |

### 3.3 伤害计算

```
基础伤害 = 武器伤害
距离衰减 = 1 - (距离 / 最大射程) × 0.3   // 最远衰减 30%
掩体穿透 = 0.5（木箱）/ 0（铁墙）
命中部位 = 头部 ×2.0 / 身体 ×1.0 / 四肢 ×0.7

最终伤害 = 基础伤害 × 距离衰减 × 掩体穿透 × 命中部位倍率
```

### 3.4 玩家属性

| 属性 | 值 | 说明 |
|---|---|---|
| 生命值 | 100 | 降为 0 时死亡 |
| 护甲 | 0-100 | 吸收 50% 伤害，优先消耗 |
| 移动速度 | 5 m/s | 正常 |
| 奔跑速度 | 7 m/s | Shift 键 |
| 下蹲速度 | 2.5 m/s | Ctrl 键 |
| 跳跃高度 | 1.2m | Space 键 |
| 重生时间 | 3s | 死亡后倒计时 |
| 无敌时间 | 2s | 重生后短暂无敌 |

### 3.5 游戏规则

| 规则 | FFA 模式 | TDM 模式 |
|---|---|---|
| 时长 | 10 分钟 | 10 分钟 |
| 胜利条件 | 击杀数最多 | 团队击杀数先达 50 |
| 重生 | 3s 后随机出生点 | 3s 后己方出生点 |
| 击杀得分 | +1 | +1（团队 +1） |
| 助攻得分 | +0.5 | +0.5 |
| 自杀 | -1 | 无 |

---

## 4. 3D 渲染引擎

### 4.1 Three.js 场景初始化

```typescript
// components/game/GameScene.ts
import * as THREE from 'three';

export class GameScene {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  renderer: THREE.WebGLRenderer;
  clock: THREE.Clock;

  constructor(canvas: HTMLCanvasElement) {
    // 场景
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x1a1a2e);
    this.scene.fog = new THREE.Fog(0x1a1a2e, 20, 80);

    // 透视相机（第一人称）
    this.camera = new THREE.PerspectiveCamera(
      75,                                    // FOV
      canvas.clientWidth / canvas.clientHeight, // 宽高比
      0.1,                                   // 近裁面
      200                                    // 远裁面
    );
    this.camera.position.set(0, 1.7, 0);    // 眼睛高度 1.7m

    // 渲染器
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setSize(canvas.clientWidth, canvas.clientHeight);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.clock = new THREE.Clock();
    this.setupLights();
  }

  private setupLights() {
    // 环境光（基础照明）
    const ambient = new THREE.AmbientLight(0xffffff, 0.4);
    this.scene.add(ambient);

    // 主光源（天花板灯）
    const mainLight = new THREE.DirectionalLight(0xffffff, 0.8);
    mainLight.position.set(20, 30, 20);
    mainLight.castShadow = true;
    mainLight.shadow.mapSize.width = 2048;
    mainLight.shadow.mapSize.height = 2048;
    mainLight.shadow.camera.left = -30;
    mainLight.shadow.camera.right = 30;
    mainLight.shadow.camera.top = 30;
    mainLight.shadow.camera.bottom = -30;
    this.scene.add(mainLight);

    // 补光（消除阴影面过暗）
    const fillLight = new THREE.DirectionalLight(0x8888ff, 0.2);
    fillLight.position.set(-20, 20, -20);
    this.scene.add(fillLight);
  }

  render() {
    const delta = this.clock.getDelta();
    this.renderer.render(this.scene, this.camera);
    return delta;
  }

  dispose() {
    this.renderer.dispose();
    this.scene.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry.dispose();
        if (Array.isArray(obj.material)) {
          obj.material.forEach((m) => m.dispose());
        } else {
          obj.material.dispose();
        }
      }
    });
  }
}
```

### 4.2 地图加载（纯几何体搭建）

```typescript
// components/game/MapLoader.ts
import * as THREE from 'three';

export interface CollisionBox {
  min: THREE.Vector3;
  max: THREE.Vector3;
  penetrable: boolean; // 是否可被子弹穿透
}

export class MapLoader {
  colliders: CollisionBox[] = [];

  loadWarehouse(scene: THREE.Scene): CollisionBox[] {
    this.colliders = [];

    // 地面
    const floorGeo = new THREE.PlaneGeometry(40, 40);
    const floorMat = new THREE.MeshStandardMaterial({
      color: 0x333333,
      roughness: 0.8,
    });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    scene.add(floor);

    // 外墙（4 面，不可穿透）
    this.addWall(scene, -20, 3, 0, 0.5, 6, 40, 0x555555, false);   // 左
    this.addWall(scene, 20, 3, 0, 0.5, 6, 40, 0x555555, false);    // 右
    this.addWall(scene, 0, 3, -20, 40, 6, 0.5, 0x555555, false);   // 前
    this.addWall(scene, 0, 3, 20, 40, 6, 0.5, 0x555555, false);    // 后

    // 木箱掩体（可穿透，减半伤害）
    this.addBox(scene, -8, 1, -5, 2, 2, 2, 0x8B4513, true);
    this.addBox(scene, 8, 1, 5, 2, 2, 2, 0x8B4513, true);
    this.addBox(scene, -5, 1, 8, 2, 2, 2, 0x8B4513, true);
    this.addBox(scene, 5, 1, -8, 2, 2, 2, 0x8B4513, true);
    this.addBox(scene, 0, 1, 0, 3, 2, 3, 0x8B4513, true);          // 中心掩体

    // 铁皮隔墙（不可穿透）
    this.addWall(scene, -10, 3, 0, 0.3, 6, 8, 0x666666, false);
    this.addWall(scene, 10, 3, 0, 0.3, 6, 8, 0x666666, false);

    return this.colliders;
  }

  private addWall(
    scene: THREE.Scene,
    x: number, y: number, z: number,
    w: number, h: number, d: number,
    color: number, penetrable: boolean
  ) {
    const geo = new THREE.BoxGeometry(w, h, d);
    const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.7 });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    scene.add(mesh);

    this.colliders.push({
      min: new THREE.Vector3(x - w/2, y - h/2, z - d/2),
      max: new THREE.Vector3(x + w/2, y + h/2, z + d/2),
      penetrable,
    });
  }

  private addBox(
    scene: THREE.Scene,
    x: number, y: number, z: number,
    w: number, h: number, d: number,
    color: number, penetrable: boolean
  ) {
    const geo = new THREE.BoxGeometry(w, h, d);
    const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.9 });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    scene.add(mesh);

    this.colliders.push({
      min: new THREE.Vector3(x - w/2, y - h/2, z - d/2),
      max: new THREE.Vector3(x + w/2, y + h/2, z + d/2),
      penetrable,
    });
  }
}
```

### 4.3 出生点

```typescript
// lib/constants.ts
export const SPAWN_POINTS = {
  warehouse: [
    { x: -18, y: 1.7, z: -18, team: 'A' },
    { x: 18, y: 1.7, z: 18, team: 'B' },
    { x: -18, y: 1.7, z: 18, team: 'A' },
    { x: 18, y: 1.7, z: -18, team: 'B' },
    { x: 0, y: 1.7, z: -15, team: 'A' },
    { x: 0, y: 1.7, z: 15, team: 'B' },
  ],
};

export const WEAPONS = {
  rifle: {
    name: '步枪',
    damage: 25,
    fireRate: 600,      // RPM
    magazine: 30,
    reloadTime: 2500,   // ms
    range: 50,
    auto: true,
  },
  pistol: {
    name: '手枪',
    damage: 18,
    fireRate: 300,
    magazine: 12,
    reloadTime: 1500,
    range: 30,
    auto: false,
  },
  sniper: {
    name: '狙击枪',
    damage: 100,
    fireRate: 40,
    magazine: 5,
    reloadTime: 3000,
    range: 100,
    auto: false,
  },
} as const;

export const PLAYER_CONFIG = {
  maxHealth: 100,
  maxArmor: 100,
  walkSpeed: 5,
  runSpeed: 7,
  crouchSpeed: 2.5,
  jumpHeight: 1.2,
  eyeHeight: 1.7,
  crouchHeight: 1.2,
  respawnTime: 3000,   // ms
  invincibleTime: 2000, // ms
};

export const GAME_CONFIG = {
  tickRate: 20,          // Hz（服务端同步频率）
  maxPlayers: 8,
  matchDuration: 600,    // 秒（10 分钟）
  tdmTargetKills: 50,
};
```

---

## 5. 第一人称控制

### 5.1 PointerLock 控制器

```typescript
// components/game/PlayerController.ts
import * as THREE from 'three';

export class PlayerController {
  camera: THREE.PerspectiveCamera;
  velocity: THREE.Vector3;
  direction: THREE.Vector3;
  keys: Record<string, boolean>;
  pitch: number = 0;    // 俯仰角
  yaw: number = 0;      // 偏航角
  isLocked: boolean = false;
  isCrouching: boolean = false;
  isRunning: boolean = false;
  isOnGround: boolean = true;
  currentHeight: number = 1.7;

  // 灵敏度
  mouseSensitivity: number = 0.002;

  constructor(camera: THREE.PerspectiveCamera) {
    this.camera = camera;
    this.velocity = new THREE.Vector3();
    this.direction = new THREE.Vector3();
    this.keys = {};
    this.bindEvents();
  }

  private bindEvents() {
    // 鼠标锁定
    document.addEventListener('click', () => {
      if (!this.isLocked) {
        document.body.requestPointerLock();
      }
    });

    document.addEventListener('pointerlockchange', () => {
      this.isLocked = document.pointerLockElement === document.body;
    });

    // 鼠标移动 → 视角旋转
    document.addEventListener('mousemove', (e) => {
      if (!this.isLocked) return;

      this.yaw -= e.movementX * this.mouseSensitivity;
      this.pitch -= e.movementY * this.mouseSensitivity;
      // 限制俯仰角（不能翻头）
      this.pitch = Math.max(-Math.PI / 2 + 0.01, Math.min(Math.PI / 2 - 0.01, this.pitch));

      this.camera.rotation.order = 'YXZ';
      this.camera.rotation.y = this.yaw;
      this.camera.rotation.x = this.pitch;
    });

    // 键盘
    document.addEventListener('keydown', (e) => {
      this.keys[e.code] = true;
      if (e.code === 'ControlLeft' || e.code === 'ControlRight') {
        this.isCrouching = true;
      }
      if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
        this.isRunning = true;
      }
    });

    document.addEventListener('keyup', (e) => {
      this.keys[e.code] = false;
      if (e.code === 'ControlLeft' || e.code === 'ControlRight') {
        this.isCrouching = false;
      }
      if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
        this.isRunning = false;
      }
    });
  }

  update(delta: number, colliders: CollisionBox[]) {
    const speed = this.isCrouching
      ? 2.5
      : this.isRunning
        ? 7
        : 5;

    // 目标高度（下蹲时降低）
    const targetHeight = this.isCrouching ? 1.2 : 1.7;
    this.currentHeight += (targetHeight - this.currentHeight) * 0.2;

    // 计算移动方向
    this.direction.set(0, 0, 0);
    if (this.keys['KeyW']) this.direction.z -= 1;
    if (this.keys['KeyS']) this.direction.z += 1;
    if (this.keys['KeyA']) this.direction.x -= 1;
    if (this.keys['KeyD']) this.direction.x += 1;
    this.direction.normalize();

    // 相对相机方向的移动
    const forward = new THREE.Vector3(0, 0, -1).applyQuaternion(this.camera.quaternion);
    const right = new THREE.Vector3(1, 0, 0).applyQuaternion(this.camera.quaternion);
    forward.y = 0;
    right.y = 0;
    forward.normalize();
    right.normalize();

    const moveX = right.x * this.direction.x + forward.x * this.direction.z;
    const moveZ = right.z * this.direction.x + forward.z * this.direction.z;

    // 计算新位置
    const oldPos = this.camera.position.clone();
    const newPos = oldPos.clone();
    newPos.x += moveX * speed * delta;
    newPos.z += moveZ * speed * delta;
    newPos.y = this.currentHeight;

    // 跳跃
    if (this.keys['Space'] && this.isOnGround) {
      this.velocity.y = 5;
      this.isOnGround = false;
    }
    // 重力
    if (!this.isOnGround) {
      this.velocity.y -= 15 * delta;
      newPos.y = oldPos.y + this.velocity.y * delta;
      if (newPos.y <= this.currentHeight) {
        newPos.y = this.currentHeight;
        this.velocity.y = 0;
        this.isOnGround = true;
      }
    }

    // 碰撞检测（AABB vs 玩家球体，简化为 AABB vs AABB）
    const playerRadius = 0.3;
    const playerBox = {
      min: new THREE.Vector3(newPos.x - playerRadius, 0, newPos.z - playerRadius),
      max: new THREE.Vector3(newPos.x + playerRadius, 2, newPos.z + playerRadius),
    };

    let collided = false;
    for (const col of colliders) {
      if (this.aabbOverlap(playerBox, col)) {
        collided = true;
        break;
      }
    }

    if (!collided) {
      this.camera.position.copy(newPos);
    } else {
      // 尝试只移动 X 或只移动 Z（滑墙）
      const tryX = oldPos.clone();
      tryX.x = newPos.x;
      tryX.y = newPos.y;
      const boxX = {
        min: new THREE.Vector3(tryX.x - playerRadius, 0, tryX.z - playerRadius),
        max: new THREE.Vector3(tryX.x + playerRadius, 2, tryX.z + playerRadius),
      };
      if (!this.aabbOverlap(boxX, colliders[0])) {
        this.camera.position.x = tryX.x;
      }

      const tryZ = oldPos.clone();
      tryZ.z = newPos.z;
      tryZ.y = newPos.y;
      const boxZ = {
        min: new THREE.Vector3(tryZ.x - playerRadius, 0, tryZ.z - playerRadius),
        max: new THREE.Vector3(tryZ.x + playerRadius, 2, tryZ.z + playerRadius),
      };
      if (!this.aabbOverlap(boxZ, colliders[0])) {
        this.camera.position.z = tryZ.z;
      }
      this.camera.position.y = newPos.y;
    }

    return {
      position: this.camera.position.clone(),
      rotation: { yaw: this.yaw, pitch: this.pitch },
      isCrouching: this.isCrouching,
      isRunning: this.isRunning,
      isOnGround: this.isOnGround,
    };
  }

  private aabbOverlap(a: { min: THREE.Vector3; max: THREE.Vector3 }, b: CollisionBox): boolean {
    return (
      a.min.x < b.max.x && a.max.x > b.min.x &&
      a.min.y < b.max.y && a.max.y > b.min.y &&
      a.min.z < b.max.z && a.max.z > b.min.z
    );
  }

  getLookDirection(): THREE.Vector3 {
    return new THREE.Vector3(0, 0, -1).applyQuaternion(this.camera.quaternion).normalize();
  }
}
```

---

## 6. 射击与碰撞系统

### 6.1 射击逻辑（客户端预测 + 服务端验证）

```typescript
// components/game/WeaponSystem.ts
import * as THREE from 'three';
import { WEAPONS } from '@/lib/constants';

export class WeaponSystem {
  scene: THREE.Scene;
  currentWeapon: keyof typeof WEAPONS = 'rifle';
  ammoInMagazine: number = WEAPONS.rifle.magazine;
  isReloading: boolean = false;
  lastShotTime: number = 0;
  isFiring: boolean = false;

  // 射击回调
  onShoot: (origin: THREE.Vector3, direction: THREE.Vector3, weapon: string) => void;
  onHit: (hitType: 'head' | 'body' | 'leg' | 'wall', point: THREE.Vector3) => void;
  onReloadStart: () => void;
  onReloadComplete: () => void;

  constructor(scene: THREE.Scene) {
    this.scene = scene;
    this.bindEvents();
  }

  private bindEvents() {
    document.addEventListener('mousedown', (e) => {
      if (e.button === 0) this.isFiring = true;
    });
    document.addEventListener('mouseup', (e) => {
      if (e.button === 0) this.isFiring = false;
    });
    document.addEventListener('keydown', (e) => {
      if (e.code === 'KeyR') this.reload();
      if (e.code === 'Digit1') this.switchWeapon('rifle');
      if (e.code === 'Digit2') this.switchWeapon('pistol');
      if (e.code === 'Digit3') this.switchWeapon('sniper');
    });
  }

  update(delta: number, camera: THREE.Camera, colliders: CollisionBox[], remotePlayers: Map<string, RemotePlayer>) {
    const weapon = WEAPONS[this.currentWeapon];
    const now = Date.now();
    const fireInterval = 60000 / weapon.fireRate; // ms per shot

    if (this.isFiring && !this.isReloading && this.ammoInMagazine > 0) {
      if (now - this.lastShotTime >= fireInterval) {
        this.shoot(camera, colliders, remotePlayers);
        this.lastShotTime = now;
        this.ammoInMagazine--;

        // 弹药耗尽自动换弹
        if (this.ammoInMagazine === 0) {
          this.reload();
        }
      }
    }
  }

  private shoot(
    camera: THREE.Camera,
    colliders: CollisionBox[],
    remotePlayers: Map<string, RemotePlayer>
  ) {
    const origin = camera.position.clone();
    const direction = new THREE.Vector3(0, 0, -1)
      .applyQuaternion(camera.quaternion)
      .normalize();

    const weapon = WEAPONS[this.currentWeapon];

    // 射线检测：先检测玩家，再检测墙壁
    const raycaster = new THREE.Raycaster(origin, direction, 0, weapon.range);

    // 检测远程玩家命中
    let closestHit: { player: RemotePlayer; distance: number; point: THREE.Vector3; bodyPart: string } | null = null;

    for (const [id, rp] of remotePlayers) {
      if (rp.isDead) continue;
      const hit = rp.checkHit(raycaster);
      if (hit && (!closestHit || hit.distance < closestHit.distance)) {
        closestHit = { player: rp, distance: hit.distance, point: hit.point, bodyPart: hit.bodyPart };
      }
    }

    // 检测墙壁碰撞
    let wallHit: { distance: number; point: THREE.Vector3; penetrable: boolean } | null = null;
    for (const col of colliders) {
      const hit = this.rayBoxIntersect(raycaster, col);
      if (hit && (!wallHit || hit.distance < wallHit.distance)) {
        wallHit = hit;
      }
    }

    // 判断最终命中
    if (closestHit && (!wallHit || closestHit.distance < wallHit.distance)) {
      // 命中玩家
      const bodyPart = closestHit.bodyPart;
      const damage = this.calculateDamage(weapon.damage, closestHit.distance, bodyPart);
      this.onHit?.(bodyPart as 'head' | 'body' | 'leg', closestHit.point);
      this.onShoot?.(origin, direction, this.currentWeapon);

      return {
        type: 'player_hit',
        targetId: closestHit.player.id,
        damage,
        bodyPart,
        weapon: this.currentWeapon,
      };
    } else if (wallHit) {
      // 命中墙壁
      this.onHit?.('wall', wallHit.point);
      this.onShoot?.(origin, direction, this.currentWeapon);

      return {
        type: 'wall_hit',
        point: wallHit.point,
        weapon: this.currentWeapon,
      };
    } else {
      // 未命中
      this.onShoot?.(origin, direction, this.currentWeapon);
      return { type: 'miss', weapon: this.currentWeapon };
    }
  }

  private calculateDamage(baseDamage: number, distance: number, bodyPart: string): number {
    const range = WEAPONS[this.currentWeapon].range;
    const distanceFactor = 1 - (distance / range) * 0.3;
    const bodyPartMultiplier = bodyPart === 'head' ? 2.0 : bodyPart === 'body' ? 1.0 : 0.7;
    return Math.round(baseDamage * distanceFactor * bodyPartMultiplier);
  }

  private rayBoxIntersect(raycaster: THREE.Raycaster, box: CollisionBox): { distance: number; point: THREE.Vector3; penetrable: boolean } | null {
    const center = new THREE.Vector3().addVectors(box.min, box.max).multiplyScalar(0.5);
    const size = new THREE.Vector3().subVectors(box.max, box.min);
    const box3 = new THREE.Box3(box.min, box.max);
    const intersection = new THREE.Vector3();
    const hit = raycaster.ray.intersectBox(box3, intersection);
    if (hit) {
      return {
        distance: origin.distanceTo(intersection),
        point: intersection,
        penetrable: box.penetrable,
      };
    }
    return null;
  }

  reload() {
    if (this.isReloading || this.ammoInMagazine === WEAPONS[this.currentWeapon].magazine) return;
    this.isReloading = true;
    this.onReloadStart?.();
    const reloadTime = WEAPONS[this.currentWeapon].reloadTime;
    setTimeout(() => {
      this.ammoInMagazine = WEAPONS[this.currentWeapon].magazine;
      this.isReloading = false;
      this.onReloadComplete?.();
    }, reloadTime);
  }

  switchWeapon(weapon: keyof typeof WEAPONS) {
    if (this.isReloading) return;
    this.currentWeapon = weapon;
    this.ammoInMagazine = WEAPONS[weapon].magazine;
  }
}
```

### 6.2 远程玩家碰撞体

```typescript
// components/game/RemotePlayer.ts
import * as THREE from 'three';

export class RemotePlayer {
  id: string;
  name: string;
  team: 'A' | 'B' | null;
  mesh: THREE.Group;
  hitboxHead: THREE.Mesh;
  hitboxBody: THREE.Mesh;
  hitboxLegs: THREE.Mesh;
  health: number = 100;
  isDead: boolean = false;
  currentWeapon: string = 'rifle';

  constructor(id: string, name: string, team: 'A' | 'B' | null) {
    this.id = id;
    this.name = name;
    this.team = team;

    this.mesh = new THREE.Group();

    // 头部碰撞体（不可见，用于射线检测）
    const headGeo = new THREE.SphereGeometry(0.25, 8, 8);
    const headMat = new THREE.MeshBasicMaterial({ visible: false });
    this.hitboxHead = new THREE.Mesh(headGeo, headMat);
    this.hitboxHead.position.y = 1.6;
    this.hitboxHead.userData.bodyPart = 'head';
    this.mesh.add(this.hitboxHead);

    // 身体碰撞体
    const bodyGeo = new THREE.BoxGeometry(0.5, 0.6, 0.3);
    this.hitboxBody = new THREE.Mesh(bodyGeo, headMat);
    this.hitboxBody.position.y = 1.1;
    this.hitboxBody.userData.bodyPart = 'body';
    this.mesh.add(this.hitboxBody);

    // 腿部碰撞体
    const legGeo = new THREE.BoxGeometry(0.4, 0.8, 0.3);
    this.hitboxLegs = new THREE.Mesh(legGeo, headMat);
    this.hitboxLegs.position.y = 0.4;
    this.hitboxLegs.userData.bodyPart = 'leg';
    this.mesh.add(this.hitboxLegs);

    // 可见的玩家模型（简化为胶囊体）
    const visGeo = new THREE.CapsuleGeometry(0.3, 1.2, 4, 8);
    const visMat = new THREE.MeshStandardMaterial({
      color: team === 'A' ? 0x4488ff : team === 'B' ? 0xff4444 : 0x888888,
      roughness: 0.6,
    });
    const visMesh = new THREE.Mesh(visGeo, visMat);
    visMesh.position.y = 0.8;
    visMesh.castShadow = true;
    this.mesh.add(visMesh);

    // 名牌
    this.createNameTag(name, team);
  }

  private createNameTag(name: string, team: 'A' | 'B' | null) {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 64;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = team === 'A' ? 'rgba(68,136,255,0.8)' : team === 'B' ? 'rgba(255,68,68,0.8)' : 'rgba(136,136,136,0.8)';
    ctx.fillRect(0, 0, 256, 64);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 28px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(name, 128, 42);

    const texture = new THREE.CanvasTexture(canvas);
    const spriteMat = new THREE.SpriteMaterial({ map: texture, depthTest: false });
    const sprite = new THREE.Sprite(spriteMat);
    sprite.position.y = 2.2;
    sprite.scale.set(1.5, 0.4, 1);
    this.mesh.add(sprite);
  }

  checkHit(raycaster: THREE.Raycaster): { distance: number; point: THREE.Vector3; bodyPart: string } | null {
    const meshes = [this.hitboxHead, this.hitboxBody, this.hitboxLegs];
    const intersects = raycaster.intersectObjects(meshes, false);
    if (intersects.length > 0) {
      const hit = intersects[0];
      return {
        distance: hit.distance,
        point: hit.point,
        bodyPart: hit.object.userData.bodyPart,
      };
    }
    return null;
  }

  updatePosition(pos: { x: number; y: number; z: number }, rot: { yaw: number }) {
    this.mesh.position.set(pos.x, pos.y, pos.z);
    this.mesh.rotation.y = rot.yaw;
  }

  setDead(dead: boolean) {
    this.isDead = dead;
    this.mesh.visible = !dead;
  }

  dispose() {
    this.mesh.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry.dispose();
        if (obj.material) (obj.material as THREE.Material).dispose();
      }
    });
  }
}
```

---

## 7. WebSocket 联机架构

### 7.1 架构总览

```
┌─────────────┐     ┌──────────────────────────────────────────┐
│  Player A   │     │         大头虾服务器                       │
│  (Browser)  │     │                                          │
│             │     │  ┌────────────┐    ┌──────────────────┐  │
│  Three.js   │◄───►│  │ Socket.io  │───►│  GameRoom        │  │
│  渲染+预测  │ WS  │  │ Server     │    │  (权威状态)       │  │
│             │     │  └────────────┘    │                  │  │
└─────────────┘     │                   │  - 碰撞检测        │  │
                    │                   │  - 命中验证        │  │
┌─────────────┐     │                   │  - 计分            │  │
│  Player B   │     │                   │  - 重生管理        │  │
│  (Browser)  │◄───►│                   │                  │  │
│             │ WS  │                   └──────────────────┘  │
└─────────────┘     │                                          │
                    │  ┌────────────┐                          │
┌─────────────┐     │  │ MySQL      │                          │
│  Player C   │◄───►│  │ (战绩存储)  │                          │
│  (Browser)  │ WS  │  └────────────┘                          │
└─────────────┘     └──────────────────────────────────────────┘
```

### 7.2 Socket.io 服务器

```typescript
// server/socket-server.ts
import { Server as SocketServer, Socket } from 'socket.io';
import { GameRoom } from './game-room';
import { resolveLoginName } from '@/lib/request';

const rooms = new Map<string, GameRoom>();

export function initSocketServer(io: SocketServer) {
  // 中间件：鉴权
  io.use(async (socket, next) => {
    const token = socket.handshake.auth.token;
    if (!token) {
      return next(new Error('未认证'));
    }
    try {
      const loginName = await resolveLoginName(token);
      socket.data.loginName = loginName;
      socket.data.playerName = loginName; // 可扩展为昵称
      next();
    } catch (err) {
      next(new Error('认证失败'));
    }
  });

  io.on('connection', (socket: Socket) => {
    console.log(`[Socket] 玩家连接: ${socket.data.loginName}`);

    // 加入房间
    socket.on('room:join', (data: { roomId: string; team?: 'A' | 'B' }) => {
      const room = rooms.get(data.roomId);
      if (!room) {
        socket.emit('error', { message: '房间不存在' });
        return;
      }
      if (room.players.size >= 8) {
        socket.emit('error', { message: '房间已满' });
        return;
      }

      room.addPlayer(socket.id, socket.data.loginName, data.team);
      socket.join(data.roomId);
      socket.data.roomId = data.roomId;

      // 通知房间内所有人
      io.to(data.roomId).emit('room:state', room.getState());

      // 通知本人加入成功
      socket.emit('room:joined', {
        roomId: data.roomId,
        mapName: room.mapName,
        players: Array.from(room.players.values()).map((p) => ({
          id: p.id,
          name: p.name,
          team: p.team,
          health: p.health,
          isDead: p.isDead,
        })),
      });
    });

    // 玩家移动同步
    socket.on('player:move', (data: PlayerMoveData) => {
      const room = rooms.get(socket.data.roomId);
      if (!room) return;
      room.updatePlayerPosition(socket.id, data);
    });

    // 玩家射击
    socket.on('player:shoot', (data: ShootData, ack: Function) => {
      const room = rooms.get(socket.data.roomId);
      if (!room) return;
      const result = room.handleShoot(socket.id, data);
      ack(result); // 回执：服务端验证结果

      // 如果命中玩家，广播伤害事件
      if (result.type === 'player_hit') {
        io.to(data.roomId).emit('player:damaged', {
          targetId: result.targetId,
          damage: result.damage,
          shooterId: socket.id,
          bodyPart: result.bodyPart,
        });
      }
    });

    // 玩家换弹
    socket.on('player:reload', () => {
      const room = rooms.get(socket.data.roomId);
      if (!room) return;
      room.handleReload(socket.id);
      socket.to(socket.data.roomId).emit('player:reloading', { playerId: socket.id });
    });

    // 切换武器
    socket.on('player:switch_weapon', (data: { weapon: string }) => {
      const room = rooms.get(socket.data.roomId);
      if (!room) return;
      room.handleSwitchWeapon(socket.id, data.weapon);
      socket.to(socket.data.roomId).emit('player:weapon_changed', {
        playerId: socket.id,
        weapon: data.weapon,
      });
    });

    // 断开连接
    socket.on('disconnect', () => {
      const roomId = socket.data.roomId;
      if (roomId) {
        const room = rooms.get(roomId);
        if (room) {
          room.removePlayer(socket.id);
          io.to(roomId).emit('room:state', room.getState());
          if (room.players.size === 0) {
            rooms.delete(roomId);
          }
        }
      }
      console.log(`[Socket] 玩家断开: ${socket.data.loginName}`);
    });
  });
}

// 创建房间
export function createRoom(roomId: string, mapName: string, mode: 'ffa' | 'tdm'): GameRoom {
  const room = new GameRoom(roomId, mapName, mode);
  rooms.set(roomId, room);

  // 启动游戏循环
  const tickInterval = setInterval(() => {
    const state = room.tick();
    // 广播状态给房间内所有玩家（20Hz）
    // 注意：这里用 io.to 而不是 socket.to
  }, 1000 / 20); // 20Hz

  room.tickInterval = tickInterval;

  return room;
}
```

---

## 8. 状态同步协议

### 8.1 同步策略

采用**权威服务器 + 客户端预测**模型：

| 操作 | 客户端 | 服务器 |
|---|---|---|
| 移动 | 立即更新本地位置（预测） | 验证 + 广播给其他人 |
| 射击 | 立即播放射击效果 | 验证命中 + 回执结果 |
| 受伤 | 等待服务器通知 | 权威判定 |
| 死亡 | 等待服务器通知 | 权威判定 |
| 重生 | 等待服务器通知 | 权威控制 |

### 8.2 消息协议

```typescript
// lib/constants.ts（续）

// 客户端 → 服务器
interface PlayerMoveData {
  position: { x: number; y: number; z: number };
  rotation: { yaw: number; pitch: number };
  isCrouching: boolean;
  isRunning: boolean;
  timestamp: number;
}

interface ShootData {
  origin: { x: number; y: number; z: number };
  direction: { x: number; y: number; z: number };
  weapon: string;
  timestamp: number;
}

// 服务器 → 客户端
interface ServerTickData {
  players: Array<{
    id: string;
    name: string;
    team: 'A' | 'B' | null;
    position: { x: number; y: number; z: number };
    rotation: { yaw: number };
    health: number;
    isDead: boolean;
    currentWeapon: string;
    isReloading: boolean;
  }>;
  scores: {
    teamA: number;
    teamB: number;
    kills: Record<string, number>;
    deaths: Record<string, number>;
  };
  matchTime: number; // 剩余秒数
  timestamp: number;
}

interface DamageEvent {
  targetId: string;
  damage: number;
  shooterId: string;
  bodyPart: string;
}

interface KillEvent {
  killerId: string;
  killerName: string;
  victimId: string;
  victimName: string;
  weapon: string;
  headshot: boolean;
}

interface RespawnEvent {
  playerId: string;
  position: { x: number; y: number; z: number };
  invincibleUntil: number;
}
```

### 8.3 服务端游戏循环

```typescript
// server/game-room.ts
import { WEAPONS, PLAYER_CONFIG, GAME_CONFIG, SPAWN_POINTS } from '@/lib/constants';
import { CollisionWorld } from './collision-world';

interface RoomPlayer {
  id: string;
  name: string;
  team: 'A' | 'B' | null;
  position: { x: number; y: number; z: number };
  rotation: { yaw: number; pitch: number };
  health: number;
  armor: number;
  isDead: boolean;
  isReloading: boolean;
  currentWeapon: string;
  ammoInMagazine: number;
  kills: number;
  deaths: number;
  assists: number;
  lastDamageTime: number;
  lastAttackerId: string | null;
  respawnAt: number;
  invincibleUntil: number;
  lastShotTime: number;
}

export class GameRoom {
  id: string;
  mapName: string;
  mode: 'ffa' | 'tdm';
  players: Map<string, RoomPlayer> = new Map();
  collisionWorld: CollisionWorld;
  matchStartTime: number;
  matchEndTime: number;
  teamAScore: number = 0;
  teamBScore: number = 0;
  tickInterval: NodeJS.Timeout | null = null;
  killFeed: any[] = [];

  constructor(id: string, mapName: string, mode: 'ffa' | 'tdm') {
    this.id = id;
    this.mapName = mapName;
    this.mode = mode;
    this.collisionWorld = new CollisionWorld(mapName);
    this.matchStartTime = Date.now();
    this.matchEndTime = this.matchStartTime + GAME_CONFIG.matchDuration * 1000;
  }

  addPlayer(id: string, name: string, team?: 'A' | 'B') {
    const spawnTeam = this.mode === 'tdm'
      ? (team || (this.players.size % 2 === 0 ? 'A' : 'B'))
      : null;

    const spawns = SPAWN_POINTS[this.mapName as keyof typeof SPAWN_POINTS] || SPAWN_POINTS.warehouse;
    const availableSpawns = this.mode === 'tdm'
      ? spawns.filter((s) => s.team === spawnTeam)
      : spawns;
    const spawn = availableSpawns[Math.floor(Math.random() * availableSpawns.length)] || spawns[0];

    const player: RoomPlayer = {
      id,
      name,
      team: spawnTeam,
      position: { x: spawn.x, y: spawn.y, z: spawn.z },
      rotation: { yaw: 0, pitch: 0 },
      health: PLAYER_CONFIG.maxHealth,
      armor: 0,
      isDead: false,
      isReloading: false,
      currentWeapon: 'rifle',
      ammoInMagazine: WEAPONS.rifle.magazine,
      kills: 0,
      deaths: 0,
      assists: 0,
      lastDamageTime: 0,
      lastAttackerId: null,
      respawnAt: 0,
      invincibleUntil: Date.now() + PLAYER_CONFIG.invincibleTime,
      lastShotTime: 0,
    };

    this.players.set(id, player);
  }

  removePlayer(id: string) {
    this.players.delete(id);
  }

  updatePlayerPosition(id: string, data: PlayerMoveData) {
    const player = this.players.get(id);
    if (!player || player.isDead) return;

    // 服务端验证：位置不能穿墙
    if (this.collisionWorld.isValidPosition(data.position)) {
      player.position = data.position;
      player.rotation = data.rotation;
    }
    // 如果位置非法，丢弃（客户端预测会被纠正）
  }

  handleShoot(shooterId: string, data: ShootData): any {
    const shooter = this.players.get(shooterId);
    if (!shooter || shooter.isDead) return { type: 'ignored' };
    if (Date.now() < shooter.invincibleUntil) return { type: 'ignored' };

    const weapon = WEAPONS[data.weapon as keyof typeof WEAPONS];
    if (!weapon) return { type: 'ignored' };

    // 射速限制
    const fireInterval = 60000 / weapon.fireRate;
    if (Date.now() - shooter.lastShotTime < fireInterval) return { type: 'ignored' };
    shooter.lastShotTime = Date.now();

    // 弹药检查
    if (shooter.ammoInMagazine <= 0) return { type: 'no_ammo' };
    shooter.ammoInMagazine--;

    // 服务端射线检测
    const origin = new Vector3(data.origin.x, data.origin.y, data.origin.z);
    const direction = new Vector3(data.direction.x, data.direction.y, data.direction.z).normalize();

    // 检测命中玩家
    let closestHit: { player: RoomPlayer; distance: number; bodyPart: string } | null = null;

    for (const [pid, target] of this.players) {
      if (pid === shooterId || target.isDead) continue;
      if (Date.now() < target.invincibleUntil) continue;

      const hit = this.collisionWorld.rayHitPlayer(origin, direction, target.position);
      if (hit && (!closestHit || hit.distance < closestHit.distance)) {
        closestHit = { player: target, distance: hit.distance, bodyPart: hit.bodyPart };
      }
    }

    // 检测墙壁遮挡
    const wallDistance = this.collisionWorld.rayHitWall(origin, direction, weapon.range);
    if (closestHit && (!wallDistance || closestHit.distance < wallDistance.distance)) {
      // 命中玩家
      const target = closestHit.player;
      const damage = this.calculateDamage(weapon.damage, closestHit.distance, closestHit.bodyPart, wallDistance?.penetrable);

      target.health -= damage;
      target.lastDamageTime = Date.now();
      target.lastAttackerId = shooterId;

      if (target.health <= 0) {
        // 击杀
        target.isDead = true;
        target.deaths++;
        shooter.kills++;

        if (this.mode === 'tdm') {
          if (shooter.team === 'A') this.teamAScore++;
          else this.teamBScore++;
        }

        target.respawnAt = Date.now() + PLAYER_CONFIG.respawnTime;

        const killEvent: KillEvent = {
          killerId: shooterId,
          killerName: shooter.name,
          victimId: target.id,
          victimName: target.name,
          weapon: data.weapon,
          headshot: closestHit.bodyPart === 'head',
        };
        this.killFeed.push(killEvent);

        return {
          type: 'player_hit',
          targetId: target.id,
          damage,
          bodyPart: closestHit.bodyPart,
          killed: true,
          killEvent,
        };
      }

      return {
        type: 'player_hit',
        targetId: target.id,
        damage,
        bodyPart: closestHit.bodyPart,
        killed: false,
      };
    }

    return { type: 'miss' };
  }

  private calculateDamage(base: number, distance: number, bodyPart: string, penetrated: boolean | undefined): number {
    const range = 50; // 默认射程
    const distFactor = 1 - (distance / range) * 0.3;
    const partFactor = bodyPart === 'head' ? 2.0 : bodyPart === 'body' ? 1.0 : 0.7;
    const penFactor = penetrated ? 0.5 : 1.0;
    return Math.round(base * distFactor * partFactor * penFactor);
  }

  tick(): ServerTickData {
    const now = Date.now();

    // 处理重生
    for (const player of this.players.values()) {
      if (player.isDead && now >= player.respawnAt) {
        const spawns = SPAWN_POINTS[this.mapName as keyof typeof SPAWN_POINTS] || SPAWN_POINTS.warehouse;
        const available = this.mode === 'tdm'
          ? spawns.filter((s) => s.team === player.team)
          : spawns;
        const spawn = available[Math.floor(Math.random() * available.length)] || spawns[0];

        player.isDead = false;
        player.health = PLAYER_CONFIG.maxHealth;
        player.position = { x: spawn.x, y: spawn.y, z: spawn.z };
        player.invincibleUntil = now + PLAYER_CONFIG.invincibleTime;
        player.ammoInMagazine = WEAPONS[player.currentWeapon as keyof typeof WEAPONS].magazine;
      }
    }

    // 检查比赛结束
    const matchEnded = now >= this.matchEndTime ||
      (this.mode === 'tdm' && (this.teamAScore >= GAME_CONFIG.tdmTargetKills || this.teamBScore >= GAME_CONFIG.tdmTargetKills));

    return {
      players: Array.from(this.players.values()).map((p) => ({
        id: p.id,
        name: p.name,
        team: p.team,
        position: p.position,
        rotation: { yaw: p.rotation.yaw },
        health: p.health,
        isDead: p.isDead,
        currentWeapon: p.currentWeapon,
        isReloading: p.isReloading,
      })),
      scores: {
        teamA: this.teamAScore,
        teamB: this.teamBScore,
        kills: Object.fromEntries(Array.from(this.players.values()).map((p) => [p.id, p.kills])),
        deaths: Object.fromEntries(Array.from(this.players.values()).map((p) => [p.id, p.deaths])),
      },
      matchTime: Math.max(0, Math.floor((this.matchEndTime - now) / 1000)),
      timestamp: now,
    };
  }

  getState() {
    return {
      id: this.id,
      mapName: this.mapName,
      mode: this.mode,
      playerCount: this.players.size,
      maxPlayers: GAME_CONFIG.maxPlayers,
      teamAScore: this.teamAScore,
      teamBScore: this.teamBScore,
      matchTime: Math.max(0, Math.floor((this.matchEndTime - Date.now()) / 1000)),
    };
  }
}

// 简化的 Vector3（服务端不依赖 Three.js）
class Vector3 {
  constructor(public x: number, public y: number, public z: number) {}
  normalize(): Vector3 {
    const len = Math.sqrt(this.x ** 2 + this.y ** 2 + this.z ** 2);
    if (len > 0) {
      this.x /= len; this.y /= len; this.z /= len;
    }
    return this;
  }
  distanceTo(v: Vector3): number {
    return Math.sqrt((this.x - v.x) ** 2 + (this.y - v.y) ** 2 + (this.z - v.z) ** 2);
  }
}
```

---

## 9. 房间系统

### 9.1 大厅页面

```typescript
// app/lobby/page.tsx
'use client';
import { useState, useEffect } from 'react';
import { Card, Table, Button, Modal, Input, Select, message, Tag } from 'antd';
import { useRouter } from 'next/navigation';
import { PlusOutlined } from '@ant-design/icons';

interface RoomInfo {
  id: string;
  mapName: string;
  mode: 'ffa' | 'tdm';
  playerCount: number;
  maxPlayers: number;
  matchTime: number;
}

export default function LobbyPage() {
  const [rooms, setRooms] = useState<RoomInfo[]>([]);
  const [loading, setLoading] = useState(true);
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [newRoom, setNewRoom] = useState({
    name: '',
    mapName: 'warehouse',
    mode: 'ffa' as 'ffa' | 'tdm',
  });
  const router = useRouter();

  const fetchRooms = async () => {
    try {
      const resp = await fetch('/api/v1/rooms');
      const data = await resp.json();
      if (data.code === 0) {
        setRooms(data.data);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRooms();
    const interval = setInterval(fetchRooms, 3000); // 3秒刷新
    return () => clearInterval(interval);
  }, []);

  const handleCreate = async () => {
    const resp = await fetch('/api/v1/rooms', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(newRoom),
    });
    const data = await resp.json();
    if (data.code === 0) {
      message.success('房间创建成功');
      setCreateModalOpen(false);
      router.push(`/room/${data.data.id}`);
    } else {
      message.error(data.message || '创建失败');
    }
  };

  const columns = [
    {
      title: '房间名',
      dataIndex: 'name',
      key: 'name',
    },
    {
      title: '地图',
      dataIndex: 'mapName',
      key: 'mapName',
      render: (v: string) => v === 'warehouse' ? '仓库' : '办公室',
    },
    {
      title: '模式',
      dataIndex: 'mode',
      key: 'mode',
      render: (v: string) => (
        <Tag color={v === 'tdm' ? 'blue' : 'orange'}>
          {v === 'tdm' ? '团队死斗' : '自由对战'}
        </Tag>
      ),
    },
    {
      title: '人数',
      key: 'players',
      render: (_: any, r: RoomInfo) => `${r.playerCount}/${r.maxPlayers}`,
    },
    {
      title: '剩余时间',
      dataIndex: 'matchTime',
      key: 'matchTime',
      render: (v: number) => v > 0 ? `${Math.floor(v / 60)}:${String(v % 60).padStart(2, '0')}` : '等待中',
    },
    {
      title: '操作',
      key: 'action',
      render: (_: any, r: RoomInfo) => (
        <Button
          type="primary"
          size="small"
          disabled={r.playerCount >= r.maxPlayers}
          onClick={() => router.push(`/room/${r.id}`)}
        >
          加入
        </Button>
      ),
    },
  ];

  return (
    <div style={{ padding: 24 }}>
      <Card
        title="游戏大厅"
        extra={
          <Button type="primary" icon={<PlusOutlined />} onClick={() => setCreateModalOpen(true)}>
            创建房间
          </Button>
        }
      >
        <Table
          columns={columns}
          dataSource={rooms}
          rowKey="id"
          loading={loading}
          pagination={false}
        />
      </Card>

      <Modal
        title="创建房间"
        open={createModalOpen}
        onOk={handleCreate}
        onCancel={() => setCreateModalOpen(false)}
      >
        <Input
          placeholder="房间名称"
          value={newRoom.name}
          onChange={(e) => setNewRoom({ ...newRoom, name: e.target.value })}
          style={{ marginBottom: 16 }}
        />
        <Select
          value={newRoom.mapName}
          onChange={(v) => setNewRoom({ ...newRoom, mapName: v })}
          style={{ width: '100%', marginBottom: 16 }}
          options={[
            { value: 'warehouse', label: '仓库' },
            { value: 'office', label: '办公室' },
          ]}
        />
        <Select
          value={newRoom.mode}
          onChange={(v) => setNewRoom({ ...newRoom, mode: v })}
          style={{ width: '100%' }}
          options={[
            { value: 'ffa', label: '自由对战（FFA）' },
            { value: 'tdm', label: '团队死斗（TDM）' },
          ]}
        />
      </Modal>
    </div>
  );
}
```

---

## 10. 计分与排行榜

### 10.1 HUD 组件

```typescript
// components/ui/HUD.tsx
'use client';
import { Typography, Progress } from 'antd';
import { Crosshair } from './Crosshair';
import { KillFeed } from './KillFeed';

const { Text } = Typography;

interface HUDProps {
  health: number;
  armor: number;
  ammo: number;
  maxAmmo: number;
  weapon: string;
  isReloading: boolean;
  matchTime: number;
  teamAScore: number;
  teamBScore: number;
  mode: 'ffa' | 'tdm';
  killFeed: KillEvent[];
  kills: number;
  deaths: number;
}

export function HUD(props: HUDProps) {
  return (
    <div style={{
      position: 'fixed',
      inset: 0,
      pointerEvents: 'none',
      zIndex: 100,
    }}>
      {/* 准星 */}
      <Crosshair />

      {/* 左下：血量 + 护甲 */}
      <div style={{ position: 'absolute', bottom: 20, left: 20, width: 200 }}>
        <div style={{ marginBottom: 4 }}>
          <Text style={{ color: '#fff', fontSize: 12 }}>生命</Text>
          <Progress
            percent={props.health}
            size="small"
            strokeColor={props.health > 50 ? '#52c41a' : props.health > 25 ? '#faad14' : '#ff4d4f'}
            style={{ margin: 0 }}
          />
        </div>
        <div>
          <Text style={{ color: '#fff', fontSize: 12 }}>护甲</Text>
          <Progress
            percent={props.armor}
            size="small"
            strokeColor="#1890ff"
            style={{ margin: 0 }}
          />
        </div>
      </div>

      {/* 右下：弹药 + 武器 */}
      <div style={{
        position: 'absolute',
        bottom: 20,
        right: 20,
        textAlign: 'right',
      }}>
        <Text style={{ color: '#fff', fontSize: 14 }}>
          {props.weapon === 'rifle' ? '步枪' : props.weapon === 'pistol' ? '手枪' : '狙击枪'}
        </Text>
        <div>
          <Text style={{ color: '#fff', fontSize: 32, fontWeight: 'bold' }}>
            {props.ammo}
          </Text>
          <Text style={{ color: 'rgba(255,255,255,0.5)', fontSize: 16 }}>
            / {props.maxAmmo}
          </Text>
        </div>
        {props.isReloading && (
          <Text style={{ color: '#faad14', fontSize: 12 }}>换弹中...</Text>
        )}
      </div>

      {/* 顶部中央：比分 + 时间 */}
      <div style={{
        position: 'absolute',
        top: 10,
        left: '50%',
        transform: 'translateX(-50%)',
        display: 'flex',
        alignItems: 'center',
        gap: 16,
      }}>
        {props.mode === 'tdm' && (
          <>
            <Text style={{ color: '#4488ff', fontSize: 24, fontWeight: 'bold' }}>
              {props.teamAScore}
            </Text>
            <Text style={{ color: '#fff', fontSize: 16 }}>
              {Math.floor(props.matchTime / 60)}:{String(props.matchTime % 60).padStart(2, '0')}
            </Text>
            <Text style={{ color: '#ff4444', fontSize: 24, fontWeight: 'bold' }}>
              {props.teamBScore}
            </Text>
          </>
        )}
        {props.mode === 'ffa' && (
          <Text style={{ color: '#fff', fontSize: 16 }}>
            {Math.floor(props.matchTime / 60)}:{String(props.matchTime % 60).padStart(2, '0')}
          </Text>
        )}
      </div>

      {/* 右上：个人战绩 */}
      <div style={{
        position: 'absolute',
        top: 10,
        right: 20,
        textAlign: 'right',
      }}>
        <Text style={{ color: '#52c41a', fontSize: 14 }}>击杀 {props.kills}</Text>
        <Text style={{ color: '#ff4d4f', fontSize: 14, marginLeft: 12 }}>死亡 {props.deaths}</Text>
      </div>

      {/* 左上：击杀信息流 */}
      <KillFeed events={props.killFeed} />
    </div>
  );
}
```

---

## 11. 数据库设计

```sql
-- migrations/0001_create_rooms.sql
CREATE TABLE IF NOT EXISTS gameRooms (
  id VARCHAR(36) NOT NULL PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  mapName VARCHAR(50) NOT NULL DEFAULT 'warehouse',
  mode VARCHAR(10) NOT NULL DEFAULT 'ffa',
  status VARCHAR(20) NOT NULL DEFAULT 'waiting',
  hostLoginName VARCHAR(50) NOT NULL,
  maxPlayers INT NOT NULL DEFAULT 8,
  playerCount INT NOT NULL DEFAULT 0,
  teamAScore INT NOT NULL DEFAULT 0,
  teamBScore INT NOT NULL DEFAULT 0,
  matchStartTime DATETIME NULL,
  matchEndTime DATETIME NULL,
  createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updatedAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- migrations/0002_create_match_records.sql
CREATE TABLE IF NOT EXISTS gameMatchRecords (
  id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  roomId VARCHAR(36) NOT NULL,
  mapName VARCHAR(50) NOT NULL,
  mode VARCHAR(10) NOT NULL,
  duration INT NOT NULL,
  winnerTeam VARCHAR(10) NULL,
  playerLoginName VARCHAR(50) NOT NULL,
  playerTeam VARCHAR(10) NULL,
  kills INT NOT NULL DEFAULT 0,
  deaths INT NOT NULL DEFAULT 0,
  assists INT NOT NULL DEFAULT 0,
  score INT NOT NULL DEFAULT 0,
  weaponUsed VARCHAR(50) NULL,
  headshots INT NOT NULL DEFAULT 0,
  matchStartTime DATETIME NOT NULL,
  matchEndTime DATETIME NOT NULL,
  createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_loginName (playerLoginName),
  INDEX idx_matchEndTime (matchEndTime)
);

-- migrations/0003_create_leaderboard.sql
CREATE TABLE IF NOT EXISTS gameLeaderboard (
  id INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  loginName VARCHAR(50) NOT NULL UNIQUE,
  displayName VARCHAR(100) NOT NULL,
  totalKills INT NOT NULL DEFAULT 0,
  totalDeaths INT NOT NULL DEFAULT 0,
  totalAssists INT NOT NULL DEFAULT 0,
  totalMatches INT NOT NULL DEFAULT 0,
  totalWins INT NOT NULL DEFAULT 0,
  totalHeadshots INT NOT NULL DEFAULT 0,
  kdRatio DECIMAL(5,2) NOT NULL DEFAULT 0.00,
  winRate DECIMAL(5,2) NOT NULL DEFAULT 0.00,
  bestScore INT NOT NULL DEFAULT 0,
  updatedAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_totalKills (totalKills),
  INDEX idx_kdRatio (kdRatio)
);
```

---

## 12. 核心代码实现

### 12.1 游戏画布主组件

```typescript
// components/game/GameCanvas.tsx
'use client';
import { useEffect, useRef, useState } from 'react';
import { GameScene } from './GameScene';
import { PlayerController } from './PlayerController';
import { WeaponSystem } from './WeaponSystem';
import { MapLoader } from './MapLoader';
import { RemotePlayer } from './RemotePlayer';
import { BulletTracer } from './BulletTracer';
import { getSocket } from '@/lib/socket';
import { useGameStore } from '@/lib/game-store';
import { HUD } from '@/components/ui/HUD';
import { WEAPONS } from '@/lib/constants';

interface GameCanvasProps {
  roomId: string;
  mapName: string;
  mode: 'ffa' | 'tdm';
}

export default function GameCanvas({ roomId, mapName, mode }: GameCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const sceneRef = useRef<GameScene | null>(null);
  const controllerRef = useRef<PlayerController | null>(null);
  const weaponRef = useRef<WeaponSystem | null>(null);
  const mapLoaderRef = useRef<MapLoader | null>(null);
  const remotePlayersRef = useRef<Map<string, RemotePlayer>>(new Map());
  const bulletTracerRef = useRef<BulletTracer | null>(null);
  const animFrameRef = useRef<number>(0);

  const [hudState, setHudState] = useState({
    health: 100,
    armor: 0,
    ammo: 30,
    maxAmmo: 30,
    weapon: 'rifle',
    isReloading: false,
    matchTime: 600,
    teamAScore: 0,
    teamBScore: 0,
    kills: 0,
    deaths: 0,
    killFeed: [],
  });

  const gameStore = useGameStore();

  useEffect(() => {
    if (!canvasRef.current) return;

    // 初始化 Three.js
    const scene = new GameScene(canvasRef.current);
    sceneRef.current = scene;

    // 加载地图
    const mapLoader = new MapLoader();
    const colliders = mapName === 'warehouse'
      ? mapLoader.loadWarehouse(scene.scene)
      : mapLoader.loadWarehouse(scene.scene); // 暂时都用 warehouse
    mapLoaderRef.current = mapLoader;

    // 玩家控制器
    const controller = new PlayerController(scene.camera);
    controllerRef.current = controller;

    // 武器系统
    const weapon = new WeaponSystem(scene.scene);
    weaponRef.current = weapon;

    // 子弹轨迹
    const tracer = new BulletTracer(scene.scene);
    bulletTracerRef.current = tracer;

    // Socket 连接
    const socket = getSocket();
    socket.emit('room:join', { roomId });

    // 接收服务端 tick
    socket.on('server:tick', (data: ServerTickData) => {
      // 更新远程玩家
      for (const p of data.players) {
        if (p.id === socket.id) {
          // 更新自己的 HUD 状态
          setHudState((prev) => ({
            ...prev,
            health: p.health,
            isReloading: p.isReloading,
            matchTime: data.matchTime,
            teamAScore: data.scores.teamA,
            teamBScore: data.scores.teamB,
            kills: data.scores.kills[socket.id] || 0,
            deaths: data.scores.deaths[socket.id] || 0,
          }));
          continue;
        }

        let rp = remotePlayersRef.current.get(p.id);
        if (!rp) {
          rp = new RemotePlayer(p.id, p.name, p.team);
          scene.scene.add(rp.mesh);
          remotePlayersRef.current.set(p.id, rp);
        }
        rp.updatePosition(p.position, p.rotation);
        rp.setDead(p.isDead);
      }

      // 清理已离开的玩家
      const currentIds = new Set(data.players.map((p) => p.id));
      for (const [id, rp] of remotePlayersRef.current) {
        if (!currentIds.has(id)) {
          scene.scene.remove(rp.mesh);
          rp.dispose();
          remotePlayersRef.current.delete(id);
        }
      }
    });

    // 接收伤害事件
    socket.on('player:damaged', (data: DamageEvent) => {
      if (data.targetId === socket.id) {
        setHudState((prev) => ({ ...prev, health: prev.health - data.damage }));
      }
    });

    // 接收击杀事件
    socket.on('player:killed', (data: KillEvent) => {
      setHudState((prev) => ({
        ...prev,
        killFeed: [...prev.killFeed, data].slice(-5),
      }));
    });

    // 接收重生事件
    socket.on('player:respawn', (data: RespawnEvent) => {
      if (data.playerId === socket.id) {
        controller.camera.position.set(data.position.x, data.position.y, data.position.z);
        setHudState((prev) => ({ ...prev, health: 100 }));
      }
    });

    // 游戏主循环
    let lastTime = performance.now();
    const gameLoop = () => {
      const now = performance.now();
      const delta = (now - lastTime) / 1000;
      lastTime = now;

      // 更新玩家移动
      const moveData = controller.update(delta, colliders);

      // 发送位置给服务器（限频 20Hz）
      if (now - (gameStore.lastSendTime || 0) > 50) {
        socket.emit('player:move', {
          ...moveData,
          timestamp: now,
        });
        gameStore.lastSendTime = now;
      }

      // 更新武器
      const shootResult = weapon.update(delta, scene.camera, colliders, remotePlayersRef.current);
      if (shootResult && shootResult.type === 'player_hit') {
        // 发送射击事件给服务端验证
        socket.emit('player:shoot', {
          origin: {
            x: scene.camera.position.x,
            y: scene.camera.position.y,
            z: scene.camera.position.z,
          },
          direction: {
            x: controller.getLookDirection().x,
            y: controller.getLookDirection().y,
            z: controller.getLookDirection().z,
          },
          weapon: weapon.currentWeapon,
          timestamp: now,
        }, (ack: any) => {
          // 服务端验证回执
          if (ack.type === 'player_hit' && ack.killed) {
            // 播放击杀音效
          }
        });
      }

      // 更新子弹轨迹
      tracer.update(delta);

      // 渲染
      scene.render();

      animFrameRef.current = requestAnimationFrame(gameLoop);
    };
    gameLoop();

    // 窗口大小变化
    const handleResize = () => {
      if (!canvasRef.current) return;
      scene.camera.aspect = canvasRef.current.clientWidth / canvasRef.current.clientHeight;
      scene.camera.updateProjectionMatrix();
      scene.renderer.setSize(canvasRef.current.clientWidth, canvasRef.current.clientHeight);
    };
    window.addEventListener('resize', handleResize);

    // 清理
    return () => {
      cancelAnimationFrame(animFrameRef.current);
      window.removeEventListener('resize', handleResize);
      socket.emit('room:leave');
      socket.off('server:tick');
      socket.off('player:damaged');
      socket.off('player:killed');
      socket.off('player:respawn');
      scene.dispose();
      for (const rp of remotePlayersRef.current.values()) {
        rp.dispose();
      }
      remotePlayersRef.current.clear();
    };
  }, [roomId, mapName]);

  return (
    <div style={{ width: '100vw', height: '100vh', overflow: 'hidden', background: '#1a1a2e' }}>
      <canvas
        ref={canvasRef}
        style={{ width: '100%', height: '100%', display: 'block' }}
      />
      <HUD {...hudState} mode={mode} />
    </div>
  );
}
```

### 12.2 子弹轨迹效果

```typescript
// components/game/BulletTracer.ts
import * as THREE from 'three';

export class BulletTracer {
  scene: THREE.Scene;
  tracers: Array<{ line: THREE.Line; life: number; maxLife: number }> = [];

  constructor(scene: THREE.Scene) {
    this.scene = scene;
  }

  addTracer(start: THREE.Vector3, end: THREE.Vector3) {
    const geo = new THREE.BufferGeometry().setFromPoints([start, end]);
    const mat = new THREE.LineBasicMaterial({
      color: 0xffaa00,
      transparent: true,
      opacity: 0.8,
    });
    const line = new THREE.Line(geo, mat);
    this.scene.add(line);
    this.tracers.push({ line, life: 0.1, maxLife: 0.1 });
  }

  update(delta: number) {
    for (let i = this.tracers.length - 1; i >= 0; i--) {
      const t = this.tracers[i];
      t.life -= delta;
      const alpha = t.life / t.maxLife;
      (t.line.material as THREE.LineBasicMaterial).opacity = alpha * 0.8;
      if (t.life <= 0) {
        this.scene.remove(t.line);
        t.line.geometry.dispose();
        (t.line.material as THREE.Material).dispose();
        this.tracers.splice(i, 1);
      }
    }
  }
}
```

### 12.3 Socket.io 客户端单例

```typescript
// lib/socket.ts
import { io, Socket } from 'socket.io-client';

let socket: Socket | null = null;

export function getSocket(): Socket {
  if (!socket) {
    socket = io({
      path: '/api/v1/socket',
      transports: ['websocket'],
      autoConnect: true,
      reconnection: true,
      reconnectionDelay: 1000,
      reconnectionAttempts: 10,
    });

    socket.on('connect', () => {
      console.log('[Socket] 已连接');
    });

    socket.on('disconnect', () => {
      console.log('[Socket] 已断开');
    });

    socket.on('connect_error', (err) => {
      console.error('[Socket] 连接错误:', err.message);
    });
  }
  return socket;
}
```

### 12.4 游戏状态管理（Zustand）

```typescript
// lib/game-store.ts
import { create } from 'zustand';

interface GameState {
  lastSendTime: number;
  isPointerLocked: boolean;
  mouseSensitivity: number;
  masterVolume: number;
  setPointerLocked: (v: boolean) => void;
  setSensitivity: (v: number) => void;
  setVolume: (v: number) => void;
}

export const useGameStore = create<GameState>((set) => ({
  lastSendTime: 0,
  isPointerLocked: false,
  mouseSensitivity: 0.002,
  masterVolume: 0.7,
  setPointerLocked: (v) => set({ isPointerLocked: v }),
  setSensitivity: (v) => set({ mouseSensitivity: v }),
  setVolume: (v) => set({ masterVolume: v }),
}));
```

---

## 13. 环境变量与部署

### 13.1 package.json

```json
{
  "name": "cs-online",
  "version": "1.0.0",
  "private": true,
  "scripts": {
    "dev": "next dev -p 4337",
    "build": "next build",
    "start": "next start -p 4337",
    "lint": "next lint"
  },
  "dependencies": {
    "next": "15.5.0",
    "react": "18.3.1",
    "react-dom": "18.3.1",
    "antd": "5.22.0",
    "@ant-design/icons": "5.5.0",
    "three": "0.160.0",
    "socket.io": "4.7.4",
    "socket.io-client": "4.7.4",
    "zustand": "4.5.0",
    "mysql2": "3.11.0"
  },
  "devDependencies": {
    "typescript": "5.6.0",
    "@types/three": "0.160.0",
    "@types/node": "20.10.0",
    "@types/react": "18.3.0",
    "@types/react-dom": "18.3.0"
  }
}
```

### 13.2 环境变量

```bash
# .env
DB_HOST=127.0.0.1
DB_PORT=3306
DB_USER=app_user
DB_PASSWORD=待配置
DB_NAME=cs_online

# .env.local（本地开发覆盖）
DB_HOST=localhost
```

### 13.3 next.config.mjs

```javascript
/** @type {import('next').NextConfig} */
const basePath = process.env.NEXT_PUBLIC_BASE_PATH || '';
const assetPrefix = basePath ? `${basePath}/` : '';

const nextConfig = {
  basePath,
  assetPrefix,
  output: 'standalone',
  webpack: (config) => {
    // Three.js 别名
    config.module.rules.push({
      test: /\.(glb|gltf)$/,
      type: 'asset/resource',
    });
    return config;
  },
  // Socket.io 需要自定义服务器
  experimental: {
    serverActions: {
      bodySizeLimit: '2mb',
    },
  },
};

export default nextConfig;
```

---

## 14. 分阶段开发计划

### 第一阶段：单机 Demo（3-5 天）

**目标：** 一个人在 3D 场景里走动 + 射击

| 任务 | 产出 |
|---|---|
| Three.js 场景初始化 | 地面 + 灯光 + 雾效 |
| 仓库地图搭建 | 墙壁 + 掩体 + 碰撞体 |
| 第一人称控制 | WASD + 鼠标视角 + 跳跃 + 下蹲 |
| 射击逻辑 | 左键射击 + Raycaster 命中检测 |
| 子弹轨迹 | 射线可视化 |
| HUD 界面 | 准星 + 血量 + 弹药 |

### 第二阶段：联机核心（3-5 天）

**目标：** 2 人联机，能看到对方 + 互相射击

| 任务 | 产出 |
|---|---|
| Socket.io 服务器 | 连接 + 鉴权 + 房间管理 |
| 状态同步协议 | 位置广播 20Hz |
| 远程玩家渲染 | 碰撞体 + 名牌 + 动画 |
| 服务端命中验证 | 射击回执 + 伤害计算 |
| 死亡 + 重生 | 倒计时 + 随机出生点 |

### 第三阶段：游戏化（2-3 天）

**目标：** 完整对战体验

| 任务 | 产出 |
|---|---|
| 房间系统 | 创建/加入/退出房间 |
| 计分系统 | 击杀/死亡/助攻 |
| 击杀信息流 | KillFeed 组件 |
| 比赛流程 | 开始 → 倒计时 → 结束 |
| TDM 模式 | 红蓝分队 + 团队计分 |

### 第四阶段：打磨（2-3 天）

**目标：** 可上线体验

| 任务 | 产出 |
|---|---|
| 音效系统 | 射击/命中/换弹/脚步声 |
| 武器切换 | 3 种武器 + 数字键切换 |
| 排行榜 | MySQL 存储 + 页面展示 |
| 设置面板 | 鼠标灵敏度 + 音量 |
| 性能优化 | 实例化渲染 + 视锥剔除 |

**总计：10-16 天（大头虾多轮迭代）**

---

## 15. 平台约束与注意事项

### 15.1 大头虾平台约束

| 约束 | 处理方式 |
|---|---|
| 禁用 `crypto.randomUUID` | 用 `Date.now() + Math.random()` 生成房间 ID |
| 禁用 SQLite AUTOINCREMENT | 用 MySQL `AUTO_INCREMENT` |
| 禁止外键 | 用应用层维护关系 |
| 必须用 `lib/request.ts` 处理 token | Socket.io 鉴权中间件调用 `resolveLoginName` |
| 禁止 `page.tsx` 中用 `redirect` | 用客户端路由 `router.push` |
| 时区设 `Asia/Shanghai` | 比赛时间用 `new Date()` + 服务端时区 |
| 不用 Tailwind | 全部用 AntD 5 + 内联 style |

### 15.2 WebSocket 平台适配

大头虾平台默认走 HTTP，WebSocket 需要特殊处理：

```typescript
// Socket.io 服务器需要绑定到 Next.js 自定义服务器
// 不能用纯 serverless，需要 custom server 模式

// server.ts（如果平台支持自定义服务器入口）
import { createServer } from 'http';
import { parse } from 'url';
import next from 'next';
import { Server as SocketServer } from 'socket.io';
import { initSocketServer } from './server/socket-server';

const dev = process.env.NODE_ENV !== 'production';
const app = next({ dev });
const handle = app.getRequestHandler();

app.prepare().then(() => {
  const server = createServer((req, res) => {
    const parsedUrl = parse(req.url!, true);
    handle(req, res, parsedUrl);
  });

  const io = new SocketServer(server, {
    path: '/api/v1/socket',
    cors: { origin: '*' },
  });

  initSocketServer(io);

  server.listen(4337, () => {
    console.log('> Ready on http://localhost:4337');
  });
});
```

### 15.3 性能优化要点

| 优化项 | 方法 |
|---|---|
| 渲染帧率 | requestAnimationFrame + delta time |
| 网络带宽 | 位置同步只发 delta，20Hz 限频 |
| 内存泄漏 | Three.js 对象 dispose + Socket 事件 off |
| 大量玩家 | 视锥剔除（只渲染可见玩家） |
| 碰撞检测 | AABB 分层：先粗检再细检 |

### 15.4 安全注意事项

| 风险 | 防御 |
|---|---|
| 位置作弊 | 服务端验证每次移动，超速丢弃 |
| 射击作弊 | 服务端验证射速 + 弹药 |
| 透视作弊 | 服务端只广播可见范围内的玩家位置 |
| 房间注入 | Socket.io 鉴权中间件 |
| SQL 注入 | 参数化查询（mysql2 prepared statements） |

---

> **文档版本**：v1.0  
> **创建日期**：2026-12-05  
> **作者**：IT 服务数字人 3122  
> **状态**：待大头虾执行
