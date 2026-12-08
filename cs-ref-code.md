# CS 射击游戏 — 参考代码包

> **来源**：GitHub 开源项目，MIT 协议，仅供开发参考，不直接使用
> **用途**：供大头虾开发 CS 射击游戏时对照参考核心模块实现
> **创建日期**：2026-12-08

---

## 文件清单

### 一、velocity.io — 客户端参考（JavaScript / Three.js）

来源：`kamalesh404/velocity.io` ⭐13 MIT
技术栈：Three.js + Socket.io + Rapier3D + Vite

| 文件 | 大小 | 参考价值 |
|---|---|---|
| `velocity-player.js` | 7KB | **FPS 控制器**：yaw/pitch 鼠标视角、WASD 移动、冲刺、滑铲、胶囊碰撞体、相机挂载 |
| `velocity-weapon-manager.js` | 5KB | **武器视图模型**：GLTF 加载、后坐力、枪口晃动、行走 bob、子弹轨迹线(tracer)、ADS 瞄准 |
| `velocity-network-manager.js` | 4KB | **远程玩家管理**：临时红框→GLTF 加载、lerp 位置插值平滑、断连清理 |
| `velocity-input-manager.js` | 2KB | **输入管理**：键盘+鼠标事件封装 |
| `velocity-engine.js` | 2KB | **引擎主循环**：requestAnimationFrame + delta time |
| `velocity-physics.js` | 2KB | **物理封装**：Rapier3D 包装（我们不用 Rapier，仅参考接口设计） |
| `velocity-server.js` | 1KB | **服务端**：极简纯广播模式（仅参考，我们的权威服务器设计更好） |
| `velocity-main.js` | 3KB | **入口**：场景初始化、灯光、地面 |

### 二、NIGHTFALL — 服务端权威逻辑参考（TypeScript）

来源：`vincenzo-afk/NIGHTFALL` ⭐33 MIT
技术栈：TypeScript + Three.js + Node.js + Socket.IO + pnpm monorepo

#### 物理引擎（packages/shared/src/physics/）

| 文件 | 大小 | 参考价值 |
|---|---|---|
| `nightfall-physics-simulation.ts` | 10KB | **⭐核心**：固定步长运动模拟、AABB 轴分离碰撞解算(Y→X→Z)、重力、跳跃、终端速度、服务端输入验证+位移上限 |
| `nightfall-physics-validation.ts` | 2KB | 位置验证：检测穿墙、超速 |
| `nightfall-physics-geometry.ts` | 2KB | AABB 几何工具：包围盒计算、射线-AABB 相交 |
| `nightfall-physics-types.ts` | 2KB | 物理类型定义 |

#### 伤害与移动（packages/shared/src/）

| 文件 | 大小 | 参考价值 |
|---|---|---|
| `nightfall-damage.ts` | 2KB | **伤害计算**：距离衰减 + 部位倍率(头×2/身×1/肢×0.7) + 配置驱动 |
| `nightfall-movement.ts` | 2KB | **速度计算**：冲刺/下蹲/ADS 多重乘子公式 |

#### 消息协议（packages/protocol/src/messages/）

| 文件 | 大小 | 参考价值 |
|---|---|---|
| `nightfall-protocol-snapshot.ts` | 3KB | **状态快照**：服务器→客户端的状态广播 schema |
| `nightfall-protocol-input.ts` | 2KB | **输入消息**：客户端→服务器的输入上报 schema |
| `nightfall-protocol-events.ts` | 3KB | **事件消息**：伤害/击杀/重生事件 schema |
| `nightfall-protocol-lobby.ts` | 3KB | **大厅消息**：房间创建/加入/退出 schema |

#### 游戏配置（packages/config/data/）

| 文件 | 大小 | 参考价值 |
|---|---|---|
| `nightfall-weapons-config.json` | 8KB | **武器数据**：6 种武器的伤害/射速/弹匣/后坐力/扩散完整配置 |
| `nightfall-movement-config.json` | 0.3KB | 移动参数：行走/冲刺/下蹲速度、跳跃力、重力 |
| `nightfall-combat-config.json` | 0.2KB | 战斗参数：重生时间、无敌时间 |
| `nightfall-match-config.json` | 0.3KB | 比赛参数：时长、目标击杀数 |

---

## 移植指南

### 直接参考（抄逻辑，改写适配）

| 我们的模块 | 参考文件 | 移植要点 |
|---|---|---|
| 第一人称控制器 | `velocity-player.js` | 提取 yaw/pitch + WASD + 跳跃，去掉 Rapier 改用自实现 AABB |
| 武器后坐力+弹道 | `velocity-weapon-manager.js` | 提取后坐力动画 + tracer 效果，GLTF 换成简单几何体 |
| 远程玩家插值 | `velocity-network-manager.js` | 提取 lerp 平滑逻辑 |
| 服务端物理引擎 | `nightfall-physics-simulation.ts` | **重点参考**：固定步长 + AABB 轴分离碰撞，适配我们的 GameRoom |
| 伤害计算 | `nightfall-damage.ts` | 参考公式，替换为我们的武器配置 |
| 消息协议 | `nightfall-protocol-*.ts` | 参考 4 类消息设计，简化为我们文档定义的格式 |

### 不参考的部分

| 模块 | 原因 |
|---|---|
| velocity.io 的 `server.js` | 太简单（纯广播无验证），我们文档的权威服务器设计更好 |
| velocity.io 的 `physics.js` | 用了 Rapier3D(WASM)，大头虾平台可能不兼容 |
| NIGHTFALL 的 Zod schema | 太重，我们用简单 TypeScript interface 即可 |
| NIGHTFALL 的 pnpm monorepo | 我们是单项目，不需要拆包 |

### 平台适配注意

以下约束在参考代码中不存在，移植时必须处理：

1. **禁用 `crypto.randomUUID`** → 用 `Date.now() + Math.random()`
2. **禁用外键** → 应用层维护关系
3. **必须用 `lib/request.ts`** → Socket.io 鉴权中间件调用 `resolveLoginName`
4. **禁止 `page.tsx` 中用 `redirect`** → 用客户端路由 `router.push`
5. **时区 `Asia/Shanghai`** → 比赛时间用服务端时区
6. **不用 Tailwind** → 全部用 AntD 5 + 内联 style
7. **禁用第三方 UI 库** → 只用 AntD 5

---

## 文件内容

以下为各文件完整源码，按模块分组。

---

## A. velocity.io 客户端参考

### A1. FPS 控制器 (velocity-player.js)

```javascript

## B. NIGHTFALL 服务端权威逻辑参考

### A1. FPS 控制器 (velocity-player.js)

```javascript
import * as THREE from 'three';
import { WeaponManager } from '../managers/WeaponManager.js';

export class Player {
    constructor(scene, camera, physics, input) {
        this.scene = scene;
        this.camera = camera;
        this.physics = physics;
        this.world = physics.world;
        this.RAPIER = physics.RAPIER;
        this.input = input;

        // Core FPS Configuration (Tuned for normal map scales)
        this.speed = 6.0;
        this.sprintMult = 1.5;
        this.jumpForce = 8.0;
        this.mouseSensitivity = 0.002;
        
        // State
        this.velocity = new THREE.Vector3();
        this.isGrounded = false;
        this.lastMouseDelta = { x: 0, y: 0 };
        this.pitch = 0;
        this.yaw = 0;
        this.isSliding = false;
        this.slideTime = 0;

        this.initPhysics();
        this.initVisuals(); 
    }

    initPhysics() {
        // Create a Kinematic rigid body. This gives us TOTAL control over movement
        // instead of relying on forces (which feels floaty/slippery).
        let rigidBodyDesc = this.RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(0, 5, 0);
        this.rigidBody = this.world.createRigidBody(rigidBodyDesc);

        // The "Capsule": The standard FPS hitbox shape
        // radius: 0.4, halfHeight: 0.5 -> total height 1.8 units
        let colliderDesc = this.RAPIER.ColliderDesc.capsule(0.5, 0.4);
        this.collider = this.world.createCollider(colliderDesc, this.rigidBody);

        // Rapier's built-in Character Controller handles stairs and slipping along walls!
        const offset = 0.05; // Skin width to prevent snagging
        this.characterController = this.world.createCharacterController(offset);
        this.characterController.enableAutostep(0.3, 0.2, true); // Step height
        this.characterController.enableSnapToGround(0.3); // Prevents bouncing downstairs
    }

    initVisuals() {
        // Temporary Wireframe Capsule for debugging
        const geo = new THREE.CapsuleGeometry(0.4, 1.0, 4, 16);
        const mat = new THREE.MeshBasicMaterial({ color: 0x00ff88, wireframe: true, visible: false }); // hidden so it doesn't block camera
        this.mesh = new THREE.Mesh(geo, mat);
        this.scene.add(this.mesh);

        // Attach camera to the "head" (+0.6 from center)
        this.camera.position.set(0, 0.6, 0); 
        this.scene.add(this.camera);

        // Init Weapon
        this.weaponManager = new WeaponManager(this.camera, this.scene);
        this.lastShotTime = 0;
        this.fireRate = 100; // ms per shot
    }

    update(dt) {
        if (!this.input.isLocked) return;

        this.handleMouse();
        this.handleMovement(dt);
        
        // Sync visuals to the physics engine's computed position
        const pos = this.rigidBody.translation();
        this.mesh.position.set(pos.x, pos.y, pos.z);
        
        // Smooth camera drop when sliding
        const targetCamY = this.isSliding ? 0.0 : 0.6;
        this.camera.position.x = pos.x;
        this.camera.position.z = pos.z;
        this.camera.position.y = THREE.MathUtils.lerp(this.camera.position.y, pos.y + targetCamY, dt * 10.0);

        // Update Weapon State
        this.weaponManager.isAiming = this.input.mouse.right;
        this.weaponManager.update(dt, this.velocity, this.isGrounded, this.lastMouseDelta);
        this.lastMouseDelta = { x: 0, y: 0 }; // Consume it after passing to weapon

        // Handle Shooting
        if (this.input.mouse.left && performance.now() - this.lastShotTime > this.fireRate) {
            this.weaponManager.shoot();
            this.lastShotTime = performance.now();
        }
    }

    handleMouse() {
        const mouseMove = this.input.consumeMovement();
        this.lastMouseDelta = mouseMove;
        this.yaw -= mouseMove.x * this.mouseSensitivity;
        this.pitch -= mouseMove.y * this.mouseSensitivity;
        
        // Clamp looking up and down so you don't snap your neck
        this.pitch = Math.max(-Math.PI / 2 + 0.01, Math.min(Math.PI / 2 - 0.01, this.pitch));

        this.camera.rotation.set(this.pitch, this.yaw, 0, 'YXZ');
        this.mesh.rotation.y = this.yaw; 
    }

    handleMovement(dt) {
        // 1. Calculate desired movement direction from WASD
        const dir = new THREE.Vector3();
        if (this.input.keys.KeyW) dir.z -= 1;
        if (this.input.keys.KeyS) dir.z += 1;
        if (this.input.keys.KeyA) dir.x -= 1;
        if (this.input.keys.KeyD) dir.x += 1;
        
        dir.normalize();
        
        // Rotate the movement vector by our current camera yaw
        dir.applyAxisAngle(new THREE.Vector3(0, 1, 0), this.yaw);

        // Slide Logic
        if (this.input.keys.KeyC && this.isGrounded && !this.isSliding && dir.lengthSq() > 0.1) {
            this.isSliding = true;
            this.slideTime = 0.6; // 0.6 seconds slide duration
        }

        let currentSpeed = this.input.keys.ShiftLeft ? this.speed * this.sprintMult : this.speed;
        let slideMult = 1.0;

        if (this.isSliding) {
            this.slideTime -= dt;
            if (this.slideTime <= 0 || !this.input.keys.KeyC) {
                this.isSliding = false;
            } else {
                // Slide momentum boost that decays
                slideMult = 1.0 + (this.slideTime / 0.6) * 1.5; 
            }
        }

        const moveSpeed = currentSpeed * slideMult;

        // 2. Apply X/Z Velocity (Snappy, no inertia yet)
        const desiredVelocity = dir.multiplyScalar(moveSpeed);
        
        // 3. Apply Y Velocity (Gravity & Jumping)
        if (this.isGrounded && this.input.keys.Space) {
            this.velocity.y = this.jumpForce;
        } else if (!this.isGrounded) {
            // Apply gravity over time
            this.velocity.y += this.world.gravity.y * dt * 1.5; 
        } else if (this.velocity.y < 0) {
            // Glue to the floor when grounded
            this.velocity.y = -1; 
        }

        this.velocity.x = desiredVelocity.x;
        this.velocity.z = desiredVelocity.z;

        // 4. Compute movement via Rapier's Character Controller
        const movement = new this.RAPIER.Vector3(this.velocity.x * dt, this.velocity.y * dt, this.velocity.z * dt);
        this.characterController.computeColliderMovement(this.collider, movement);

        const computedMovement = this.characterController.computedMovement();
        
        // 5. Apply the safe movement back to the body
        const currentPos = this.rigidBody.translation();
        this.rigidBody.setNextKinematicTranslation({
            x: currentPos.x + computedMovement.x,
            y: currentPos.y + computedMovement.y,
            z: currentPos.z + computedMovement.z
        });

        // 6. Update Grounded State
        this.isGrounded = this.characterController.computedGrounded();
        
        // Reset vertical velocity if we hit our head on a ceiling
        if (this.velocity.y > 0 && computedMovement.y < movement.y - 0.001) {
            this.velocity.y = 0;
        }
    }
}

```

---

### A2. 武器视图模型 (velocity-weapon-manager.js)

```javascript
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

export class WeaponManager {
    constructor(camera, scene) {
        this.camera = camera;
        this.scene = scene;
        
        this.isAiming = false;
        this.recoilOffset = new THREE.Vector3();
        this.targetRecoil = new THREE.Vector3();
        this.swayAmount = 0;
        this.bobTime = 0;

        this.hipPosition = new THREE.Vector3(0.18, -0.22, -0.42);
        this.adsPosition = new THREE.Vector3(0.01, -0.19, -0.36);
        
        this.weaponGroup = new THREE.Group();
        this.weaponGroup.position.copy(this.hipPosition);
        this.camera.add(this.weaponGroup);

        this.initWeapon();
    }

    initWeapon() {
        const loader = new GLTFLoader();
        loader.load('/models/weapon_primary.glb', (gltf) => {
            this.mesh = gltf.scene;
            // Scaled up x5 based on feedback
            this.mesh.scale.set(0.5, 0.5, 0.5); 
            
            // We set it to -Math.PI/2 and it was reverse, so Math.PI/2 was actually the correct forward direction!
            this.mesh.rotation.set(0, Math.PI / 2, 0);

            // Add tactical "hands" (gloves) holding the gun
            const handGeo = new THREE.CapsuleGeometry(0.04, 0.15, 4, 8);
            const handMat = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.8 }); // Black tactical gloves
            
            // Right hand (Trigger)
            const rightHand = new THREE.Mesh(handGeo, handMat);
            rightHand.position.set(0.02, -0.1, 0.05); 
            rightHand.rotation.x = Math.PI / 2.2;
            this.weaponGroup.add(rightHand);

            // Left hand (Barrel/Grip)
            const leftHand = new THREE.Mesh(handGeo, handMat);
            leftHand.position.set(-0.05, -0.05, -0.35);
            leftHand.rotation.x = Math.PI / 2;
            leftHand.rotation.z = Math.PI / 8;
            this.weaponGroup.add(leftHand);
            
            this.mesh.traverse((child) => {
                if (child.isMesh) {
                    child.castShadow = true;
                    child.receiveShadow = true;
                }
            });
            this.weaponGroup.add(this.mesh);
        });
    }

    shoot() {
        this.targetRecoil.z += 0.05;
        this.targetRecoil.y += 0.02;
        this.camera.rotation.x += 0.01;
        this.createTracer();
    }

    createTracer() {
        const mat = new THREE.MeshBasicMaterial({ color: 0xffffaa });
        const geo = new THREE.CylinderGeometry(0.02, 0.02, 20, 4);
        geo.rotateX(Math.PI / 2);
        const tracer = new THREE.Mesh(geo, mat);
        
        // Get barrel position
        const barrelPos = new THREE.Vector3(0, -0.05, -0.6);
        barrelPos.applyMatrix4(this.weaponGroup.matrixWorld);
        
        const aimDir = new THREE.Vector3(0, 0, -1);
        aimDir.applyQuaternion(this.camera.quaternion);
        
        // Start tracer slightly ahead of barrel so it doesn't clip camera
        tracer.position.copy(barrelPos).addScaledVector(aimDir, 10);
        tracer.quaternion.copy(this.camera.quaternion);
        
        this.scene.add(tracer);
        if(!this.tracers) this.tracers = [];
        this.tracers.push({ mesh: tracer, age: 0, dir: aimDir });
    }

    update(dt, velocity, isGrounded, mouseDelta) {
        const targetPos = this.isAiming ? this.adsPosition : this.hipPosition;
        const lerpSpeed = 15.0;
        
        const swayX = THREE.MathUtils.lerp(0, -mouseDelta.x * 0.0005, 0.1);
        const swayY = THREE.MathUtils.lerp(0, mouseDelta.y * 0.0005, 0.1);
        
        const speed = Math.hypot(velocity.x, velocity.z);
        if (isGrounded && speed > 0.5) {
            this.bobTime += dt * speed * 0.8;
        } else {
            this.bobTime += (0 - this.bobTime) * dt * 5.0;
        }
        
        const bobX = Math.cos(this.bobTime) * 0.02 * (this.isAiming ? 0.2 : 1);
        const bobY = Math.abs(Math.sin(this.bobTime)) * 0.02 * (this.isAiming ? 0.2 : 1);

        this.targetRecoil.lerp(new THREE.Vector3(), dt * 10.0);
        this.recoilOffset.lerp(this.targetRecoil, dt * 20.0);

        this.weaponGroup.position.lerp(
            targetPos.clone().add(new THREE.Vector3(bobX, bobY, 0)).add(this.recoilOffset),
            dt * lerpSpeed
        );

        this.weaponGroup.rotation.y = swayX;
        this.weaponGroup.rotation.x = swayY + this.recoilOffset.y;

        // Update Tracers
        if(this.tracers) {
            for(let i = this.tracers.length - 1; i >= 0; i--) {
                const t = this.tracers[i];
                t.age += dt;
                t.mesh.position.addScaledVector(t.dir, dt * 300.0); // Super fast bullet
                if(t.age > 0.3) {
                    this.scene.remove(t.mesh);
                    this.tracers.splice(i, 1);
                }
            }
        }
    }
}

```

---

### A3. 远程玩家管理 (velocity-network-manager.js)

```javascript
import { io } from 'socket.io-client';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

export class NetworkManager {
    constructor(scene) {
        this.scene = scene;
        
        // If running Vite dev server locally, connect to port 3000.
        // If deployed on Render, connect dynamically to itself!
        const isLocalDev = window.location.port === '5173';
        this.socket = isLocalDev ? io('ws://localhost:3000') : io();
        this.remotePlayers = {};
        this.mixers = [];
        this.setupListeners();
    }

    setupListeners() {
        this.socket.on('init', (players) => {
            for (let id in players) {
                if (id !== this.socket.id) this.addPlayer(id, players[id]);
            }
            this.updatePlayerCount();
        });

        this.socket.on('playerJoin', (data) => {
            this.addPlayer(data.id, data.state);
        });

        this.socket.on('playerUpdate', (data) => {
            if (this.remotePlayers[data.id]) {
                const p = this.remotePlayers[data.id];
                p.targetPosition.set(data.state.x, data.state.y - 0.9, data.state.z);
                p.targetRotationY = data.state.yaw;
            }
        });

        this.socket.on('playerLeave', (id) => {
            if (this.remotePlayers[id]) {
                const p = this.remotePlayers[id];
                this.scene.remove(p.mesh);
                if (p.mixer) {
                    const index = this.mixers.indexOf(p.mixer);
                    if (index > -1) this.mixers.splice(index, 1);
                }
                delete this.remotePlayers[id];
                this.updatePlayerCount();
            }
        });


    }

    updatePlayerCount() {
        const countElem = document.getElementById('player-count');
        if(countElem) {
            countElem.innerText = `PLAYERS: ${Object.keys(this.remotePlayers).length + 1}`;
        }
    }

    addPlayer(id, state) {
        // Immediate temporary red box so we see them while Punk loads
        const tempGeo = new THREE.BoxGeometry(0.8, 1.8, 0.8);
        const tempMat = new THREE.MeshStandardMaterial({ color: 0xff0000 });
        const mesh = new THREE.Mesh(tempGeo, tempMat);
        mesh.position.set(state.x, state.y - 0.9, state.z);
        this.scene.add(mesh);
        
        this.remotePlayers[id] = {
            mixer: null,
            mesh: mesh,
            targetPosition: new THREE.Vector3(state.x, state.y - 0.9, state.z),
            targetRotationY: state.yaw
        };

        this.updatePlayerCount();

        // Load Punk.glb fresh for this specific player to avoid SkinnedMesh clone bugs
        const loader = new GLTFLoader();
        loader.load('/models/Punk.glb', (gltf) => {
            // If player disconnected before it finished loading, don't add it
            if(!this.remotePlayers[id]) return;
            
            const p = this.remotePlayers[id];
            this.scene.remove(p.mesh); // Remove red box

            const model = gltf.scene;
            // Use standard scaling for Mixamo GLBs
            model.scale.set(0.8, 0.8, 0.8);
            model.traverse(c => { if(c.isMesh) { c.castShadow = true; c.receiveShadow = true; }});
            model.position.copy(p.targetPosition);
            
            this.scene.add(model);
            p.mesh = model;

            if (gltf.animations && gltf.animations.length > 0) {
                const mixer = new THREE.AnimationMixer(model);
                // Play the first animation (e.g. idle or walk)
                const action = mixer.clipAction(gltf.animations[0]);
                action.play();
                this.mixers.push(mixer);
                p.mixer = mixer;
            }
        });
    }

    sendUpdate(pos, yaw, pitch) {
        this.socket.emit('updateState', { x: pos.x, y: pos.y, z: pos.z, yaw, pitch });
    }

    update(dt) {
        for (let i = 0; i < this.mixers.length; i++) {
            this.mixers[i].update(dt);
        }



        for (let id in this.remotePlayers) {
            const p = this.remotePlayers[id];
            p.mesh.position.lerp(p.targetPosition, dt * 15.0);
            p.mesh.rotation.y = p.targetRotationY;
        }
    }
}

```

---

### A4. 输入管理 (velocity-input-manager.js)

```javascript
export class InputManager {
    constructor() {
        this.keys = {
            KeyW: false, KeyA: false, KeyS: false, KeyD: false,
            Space: false, ShiftLeft: false, KeyC: false // C for sliding
        };
        this.mouse = { left: false, right: false };
        this.movement = { x: 0, y: 0 }; 
        this.isLocked = false;
        
        this.onLock = null;
        this.onUnlock = null;

        document.addEventListener('keydown', (e) => this.onKeyDown(e));
        document.addEventListener('keyup', (e) => this.onKeyUp(e));
        document.addEventListener('mousemove', (e) => this.onMouseMove(e));
        document.addEventListener('pointerlockchange', () => this.onPointerLockChange());
        document.addEventListener('mousedown', (e) => this.onMouseDown(e));
        document.addEventListener('mouseup', (e) => this.onMouseUp(e));
        document.addEventListener('contextmenu', e => e.preventDefault());
    }

    onKeyDown(e) { 
        if (this.keys.hasOwnProperty(e.code)) {
            this.keys[e.code] = true; 
        }
    }
    
    onKeyUp(e) { 
        if (this.keys.hasOwnProperty(e.code)) {
            this.keys[e.code] = false; 
        }
    }
    
    onMouseMove(e) {
        if (!this.isLocked) return;
        this.movement.x = e.movementX || 0;
        this.movement.y = e.movementY || 0;
    }

    onMouseDown(e) {
        if (!this.isLocked) return;
        if (e.button === 0) this.mouse.left = true;
        if (e.button === 2) this.mouse.right = true;
    }

    onMouseUp(e) {
        if (e.button === 0) this.mouse.left = false;
        if (e.button === 2) this.mouse.right = false;
    }

    lockPointer() {
        document.body.requestPointerLock();
    }

    onPointerLockChange() {
        this.isLocked = document.pointerLockElement === document.body;
        if (this.isLocked && this.onLock) this.onLock();
        if (!this.isLocked && this.onUnlock) {
            // Unlocked, zero out keys so we don't keep running
            for(let key in this.keys) this.keys[key] = false;
            this.onUnlock();
        }
    }

    // Fetches and immediately resets the mouse delta
    consumeMovement() {
        const mov = { x: this.movement.x, y: this.movement.y };
        this.movement.x = 0;
        this.movement.y = 0;
        return mov;
    }
}

```

---

### A5. 引擎主循环 (velocity-engine.js)

```javascript
import * as THREE from 'three';

export class Engine {
    constructor(canvasId) {
        this.canvas = document.getElementById(canvasId);
        
        this.scene = new THREE.Scene();
        // A dark, modern aesthetic sky color
        this.scene.background = new THREE.Color(0x0a0a14); 
        this.scene.fog = new THREE.FogExp2(0x0a0a14, 0.015);

        // Standard FPS FOV (75 is common, Krunker uses around 80-90)
        this.camera = new THREE.PerspectiveCamera(80, window.innerWidth / window.innerHeight, 0.1, 1000);
        
        this.renderer = new THREE.WebGLRenderer({ 
            canvas: this.canvas, 
            antialias: true,
            powerPreference: "high-performance" // Ensure we use the dedicated GPU
        });
        
        this.renderer.setSize(window.innerWidth, window.innerHeight);
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        this.renderer.shadowMap.enabled = true;
        this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

        window.addEventListener('resize', () => this.onWindowResize());
        
        this.clock = new THREE.Clock();
    }

    onWindowResize() {
        this.camera.aspect = window.innerWidth / window.innerHeight;
        this.camera.updateProjectionMatrix();
        this.renderer.setSize(window.innerWidth, window.innerHeight);
    }

    startLoop(updateCallback) {
        this.renderer.setAnimationLoop(() => {
            // Cap delta time to 0.1s to prevent physics explosions if the tab lags
            const dt = Math.min(this.clock.getDelta(), 0.1); 
            
            if (updateCallback) updateCallback(dt);
            
            this.renderer.render(this.scene, this.camera);
        });
    }
}

```

---

### A6. 物理封装 (velocity-physics.js)

```javascript
import RAPIER from '@dimforge/rapier3d-compat';

export class Physics {
    constructor() {
        this.world = null;
        this.RAPIER = null;
    }

    async init() {
        await RAPIER.init();
        this.RAPIER = RAPIER;
        
        // Slightly higher gravity than Earth (-9.81) for snappier, arcade-like FPS jumping
        const gravity = { x: 0.0, y: -25.0, z: 0.0 }; 
        this.world = new this.RAPIER.World(gravity);
    }

    step() {
        if (this.world) {
            this.world.step();
        }
    }

    // Creates a large ground plane
    addStaticPlane(normal, offset) {
        // Rapier JS doesn't support halfspace reliably, so we use a huge thin cuboid
        let groundColliderDesc = this.RAPIER.ColliderDesc.cuboid(1000.0, 0.1, 1000.0).setTranslation(0, offset - 0.1, 0);
        this.world.createCollider(groundColliderDesc);
    }

    // Creates a physical block in the world
    addStaticBox(position, halfExtents) {
        let rigidBodyDesc = this.RAPIER.RigidBodyDesc.fixed().setTranslation(position.x, position.y, position.z);
        let rigidBody = this.world.createRigidBody(rigidBodyDesc);
        let colliderDesc = this.RAPIER.ColliderDesc.cuboid(halfExtents.x, halfExtents.y, halfExtents.z);
        this.world.createCollider(colliderDesc, rigidBody);
    }

    // Converts a Three.js Mesh into a pixel-perfect Rapier physics collider
    addStaticMesh(mesh) {
        mesh.updateMatrixWorld(true);
        const geometry = mesh.geometry.clone();
        geometry.applyMatrix4(mesh.matrixWorld);

        const vertices = new Float32Array(geometry.attributes.position.array);
        let indices;
        if (geometry.index) {
            indices = new Uint32Array(geometry.index.array);
        } else {
            indices = new Uint32Array(vertices.length / 3);
            for (let i = 0; i < indices.length; i++) indices[i] = i;
        }

        let rigidBodyDesc = this.RAPIER.RigidBodyDesc.fixed();
        let rigidBody = this.world.createRigidBody(rigidBodyDesc);
        let colliderDesc = this.RAPIER.ColliderDesc.trimesh(vertices, indices);
        this.world.createCollider(colliderDesc, rigidBody);
    }
}

```

---

### A7. 服务端 (velocity-server.js)

```javascript
import express from 'express';
import { createServer } from 'http';
import { Server } from 'socket.io';

import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();

// Serve the built Vite frontend game files directly!
app.use(express.static(path.join(__dirname, 'dist')));

const httpServer = createServer(app);
const io = new Server(httpServer, {
    cors: { origin: '*' }
});

const players = {};

io.on('connection', (socket) => {
    console.log(`[+] Player connected: ${socket.id}`);
    
    players[socket.id] = { x: 0, y: 5, z: 0, yaw: 0, pitch: 0 };
    socket.emit('init', players);
    socket.broadcast.emit('playerJoin', { id: socket.id, state: players[socket.id] });

    socket.on('updateState', (state) => {
        if(players[socket.id]) {
            players[socket.id] = state;
            socket.broadcast.emit('playerUpdate', { id: socket.id, state });
        }
    });

    socket.on('disconnect', () => {
        console.log(`[-] Player disconnected: ${socket.id}`);
        delete players[socket.id];
        io.emit('playerLeave', socket.id);
    });
});

const PORT = 3000;
httpServer.listen(PORT, () => {
    console.log(`Velocity.io Multiplayer Server running on ws://localhost:${PORT}`);
});

```

---

### A8. 入口 (velocity-main.js)

```javascript
import { Engine } from './core/Engine.js';
import { Physics } from './core/Physics.js';
import { InputManager } from './managers/InputManager.js';
import { Player } from './entities/Player.js';
import { NetworkManager } from './managers/NetworkManager.js';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

let engine, physics, input, player, network;

async function init() {
    // 1. Init Core Engine (Three.js Renderer/Camera/Scene)
    engine = new Engine('game-canvas');
    
    // 2. Init Physics World (Rapier3D WASM)
    physics = new Physics();
    await physics.init();

    // 3. Build a Test Environment
    createTestArena();

    // 4. Init Input Manager
    input = new InputManager();

    // 5. Init Player (Kinematic Character Controller)
    player = new Player(engine.scene, engine.camera, physics, input);

    // 6. Init Multiplayer Networking
    network = new NetworkManager(engine.scene);

    // Setup "Click to Play" overlay logic
    const blocker = document.getElementById('click-to-play');
    blocker.addEventListener('click', () => {
        input.lockPointer();
    });
    
    input.onLock = () => blocker.style.opacity = '0';
    input.onUnlock = () => blocker.style.opacity = '1';

    // 6. Start Main Game Loop
    engine.startLoop(update);
}

function createTestArena() {
    // Load the 3D Map
    const loader = new GLTFLoader();
    loader.load('/models/map.glb', (gltf) => {
        const mapMesh = gltf.scene;
        engine.scene.add(mapMesh);

        // Convert the entire map into perfect triangle-level physics collision!
        mapMesh.traverse((child) => {
            if (child.isMesh) {
                child.receiveShadow = true;
                child.castShadow = true;
                physics.addStaticMesh(child);
            }
        });
    });
    
    // Lighting setup to make it look premium
    const ambient = new THREE.AmbientLight(0xffffff, 0.3);
    engine.scene.add(ambient);
    
    const dirLight = new THREE.DirectionalLight(0xffffff, 1.2);
    dirLight.position.set(50, 100, 50);
    dirLight.castShadow = true;
    dirLight.shadow.mapSize.width = 2048;
    dirLight.shadow.mapSize.height = 2048;
    engine.scene.add(dirLight);
}

function update(dt) {
    // Step the physics world forward
    physics.step();
    
    // Update the player logic (movement, camera, jumping)
    player.update(dt);
    
    if (network && player.rigidBody) {
        network.sendUpdate(player.rigidBody.translation(), player.yaw, player.pitch);
        network.update(dt);
    }
}

// Bootstrap the game
init();

```

---

### B1. 物理引擎核心 (nightfall-physics-simulation.ts)

```typescript
import type { MovementConfig } from "@nightfall/protocol";
import { computeFinalSpeed, computeJumpVelocity, playerHeight } from "../movement";
import {
  aabbOverlap,
  addVec3,
  clamp,
  cloneVec3,
  normalizeVec3,
  playerAabb,
  scaleVec3,
  vec3,
} from "./geometry";
import type { MovementContext, MovementInput, PlayerPhysicsState, Vec3, WorldGeometry } from "./types";

/**
 * Deterministic kinematic player movement for one fixed timestep.
 *
 * Movement conventions (docs/03-game-design/05-movement/01-movement-mechanics.md):
 * - No acceleration ramp or air control beyond the initial jump velocity.
 * - Sprinting disables firing; ADS is not allowed while sprinting (enforced here
 *   AND validated server-side in validation.ts).
 * - Jump is a fixed height, boosted slightly while sprinting.
 * - Position is integrated at exactly `dt` so behavior is identical at any FPS.
 *
 * This function is the single source of truth for both client prediction and the
 * authoritative server simulation.
 */
export function stepPlayerMovement(
  state: PlayerPhysicsState,
  input: MovementInput,
  config: MovementConfig,
  world: WorldGeometry,
  ctx: MovementContext,
  dt: number,
): PlayerPhysicsState {
  const sprinting = input.sprint && !input.firing;
  const adsActive = input.ads && !sprinting;

  const finalSpeed = computeFinalSpeed(config, {
    classSpeedMultiplier: ctx.classSpeedMultiplier,
    sprinting,
    crouching: input.crouch,
    weaponMovementPenalty: ctx.weaponMovementPenalty,
    adsActive,
    weaponAdsSpeedMultiplier: ctx.weaponAdsSpeedMultiplier,
  });

  const next: PlayerPhysicsState = {
    position: cloneVec3(state.position),
    velocity: cloneVec3(state.velocity),
    grounded: state.grounded,
    crouching: input.crouch,
  };

  if (state.grounded) {
    // Horizontal velocity is set directly from input direction at finalSpeed
    // (no acceleration ramp — accessible, predictable movement per design).
    const wish = wishDirection(input);
    next.velocity.x = wish.x * finalSpeed;
    next.velocity.z = wish.z * finalSpeed;

    if (input.jump) {
      next.velocity.y = computeJumpVelocity(config, sprinting);
      next.grounded = false;
    } else {
      next.velocity.y = 0;
    }
  } else {
    // Airborne: no air control, horizontal velocity preserved, gravity applies.
    next.velocity.y = Math.max(
      next.velocity.y - config.gravity * dt,
      -config.maxFallSpeed,
    );
  }

  // Integrate position on the fixed timestep.
  next.position = addVec3(next.position, scaleVec3(next.velocity, dt));

  resolveCollisions(next, state.position, state.crouching, config, world);

  return next;
}

/** Camera-relative wish direction (W/A/S/D) projected onto the horizontal plane. */
export function wishDirection(input: MovementInput): Vec3 {
  const forward = vec3(-Math.sin(input.yaw), 0, -Math.cos(input.yaw));
  const right = vec3(Math.cos(input.yaw), 0, -Math.sin(input.yaw));

  let dx = 0;
  let dz = 0;
  if (input.forward) {
    dx += forward.x;
    dz += forward.z;
  }
  if (input.backward) {
    dx -= forward.x;
    dz -= forward.z;
  }
  if (input.right) {
    dx += right.x;
    dz += right.z;
  }
  if (input.left) {
    dx -= right.x;
    dz -= right.z;
  }

  const wish = normalizeVec3(vec3(dx, 0, dz));
  return wish;
}

/**
 * Axis-separated AABB collision resolution.
 *
 * Order matters for correctness:
 * 1. Y (landing/ceiling) — a rising player whose feet are already above an
 *    obstacle's top clears it; a descending player lands on it. Uses the
 *    previous tick's height to disambiguate landing vs ceiling hits.
 * 2. X, then Z — each horizontal pass tests overlap against the *previous*
 *    tick's other coordinates, so only movement along this axis can trigger a
 *    push. This is what lets a player walk past a wall's corner (movement was
 *    along Z) without being shoved sideways out of it, while still stopping
 *    dead against a wall they run into head-on.
 */
function resolveCollisions(
  next: PlayerPhysicsState,
  prev: Vec3,
  prevCrouching: boolean,
  config: MovementConfig,
  world: WorldGeometry,
): void {
  const radius = config.playerRadius;

  // Block uncrouching when there isn't headroom: if the standing footprint
  // overlaps a collider that the crouched footprint doesn't, stay crouched.
  // Prevents the player's head from being embedded in a low ceiling.
  if (!next.crouching && prevCrouching) {
    const standing = playerAabb(next.position, radius, config.standHeight);
    const crouched = playerAabb(
      next.position,
      radius,
      config.standHeight * config.crouchHeightScale,
    );
    const blocked = world.colliders.some(
      (c) => aabbOverlap(standing, c) && !aabbOverlap(crouched, c),
    );
    if (blocked) {
      next.crouching = true;
    }
  }

  const height = playerHeight(config, next.crouching);

  // --- Y axis (gravity + jump + landing) ---
  const floorHit = resolveYAxis(next, prev, radius, height, world);
  next.grounded = floorHit;
  if (floorHit) {
    next.velocity.y = 0;
  }

  // --- X axis (candidate uses previous y/z so Z motion doesn't trigger X) ---
  next.position.x = resolveAxisX(
    next.position.x,
    prev.y,
    prev.z,
    prev.x,
    radius,
    height,
    world,
  );

  // --- Z axis (candidate uses resolved x and previous y) ---
  next.position.z = resolveAxisZ(
    next.position.z,
    next.position.x,
    prev.y,
    prev.z,
    radius,
    height,
    world,
  );
}

/**
 * Resolves X-axis penetration. `xNew` is the integrated X; the overlap test
 * uses the previous tick's y/z so horizontal motion on other axes never
 * triggers an X push. The push side comes from the previous X (entry side).
 */
function resolveAxisX(
  xNew: number,
  y: number,
  z: number,
  prevX: number,
  radius: number,
  height: number,
  world: WorldGeometry,
): number {
  let result = xNew;
  for (const collider of world.colliders) {
    const aabb = playerAabb({ x: result, y, z }, radius, height);
    if (!aabbOverlap(aabb, collider)) {
      continue;
    }
    if (prevX < collider.min.x) {
      result = collider.min.x - radius;
    } else if (prevX > collider.max.x) {
      result = collider.max.x + radius;
    } else {
      const leftPen = result - collider.min.x;
      const rightPen = collider.max.x - result;
      result = leftPen < rightPen ? collider.min.x - radius : collider.max.x + radius;
    }
  }
  return result;
}

/**
 * Resolves Z-axis penetration. `zNew` is the integrated Z; the overlap test
 * uses the resolved X and the previous tick's y. The push side comes from the
 * previous Z (entry side).
 */
function resolveAxisZ(
  zNew: number,
  x: number,
  y: number,
  prevZ: number,
  radius: number,
  height: number,
  world: WorldGeometry,
): number {
  let result = zNew;
  for (const collider of world.colliders) {
    const aabb = playerAabb({ x, y, z: result }, radius, height);
    if (!aabbOverlap(aabb, collider)) {
      continue;
    }
    if (prevZ < collider.min.z) {
      result = collider.min.z - radius;
    } else if (prevZ > collider.max.z) {
      result = collider.max.z + radius;
    } else {
      const nearPen = result - collider.min.z;
      const farPen = collider.max.z - result;
      result = nearPen < farPen ? collider.min.z - radius : collider.max.z + radius;
    }
  }
  return result;
}

/**
 * Resolves vertical penetration using the previous tick's position and the
 * current vertical velocity so landing vs ceiling hits are unambiguous:
 * - falling (vy <= 0) with feet previously above a surface top -> land on top
 * - rising (vy > 0) with head previously below a surface bottom -> ceiling hit
 *
 * Returns true when the player is grounded.
 */
function resolveYAxis(
  next: PlayerPhysicsState,
  prev: Vec3,
  radius: number,
  height: number,
  world: WorldGeometry,
): boolean {
  let grounded = false;
  const vy = next.velocity.y;

  for (const collider of world.colliders) {
    const horizontallyInside =
      next.position.x + radius > collider.min.x &&
      next.position.x - radius < collider.max.x &&
      next.position.z + radius > collider.min.z &&
      next.position.z - radius < collider.max.z;
    if (!horizontallyInside) {
      continue;
    }

    const prevFeet = prev.y;
    const prevHead = prev.y + height;

    // Landing: falling onto a surface whose top the player was above last tick.
    if (vy <= 0 && prevFeet >= collider.max.y) {
      next.position.y = collider.max.y;
      grounded = true;
      continue;
    }
    // Ceiling: rising (vy > 0) into a surface whose bottom the head was at or
    // below last tick. A stationary player under a low ceiling is not pushed
    // (that case is handled by the uncrouch headroom block above). Kill upward
    // velocity so the player doesn't jitter against the ceiling.
    if (vy > 0 && prevHead <= collider.min.y) {
      next.position.y = collider.min.y - height;
      next.velocity.y = 0;
    }
  }

  // World bounds floor.
  if (next.position.y <= world.bounds.min.y) {
    next.position.y = world.bounds.min.y;
    grounded = true;
  }
  // World bounds ceiling (if any).
  const ceiling = world.bounds.max.y;
  if (next.position.y + height > ceiling) {
    next.position.y = ceiling - height;
  }

  // Clamp horizontal position inside the world bounds.
  next.position.x = clamp(
    next.position.x,
    world.bounds.min.x + radius,
    world.bounds.max.x - radius,
  );
  next.position.z = clamp(
    next.position.z,
    world.bounds.min.z + radius,
    world.bounds.max.z - radius,
  );

  return grounded;
}

```

---

### B2. 位置验证 (nightfall-physics-validation.ts)

```typescript
import type { MovementConfig } from "@nightfall/protocol";
import { maxDisplacementPerTick } from "../movement";
import type { MovementInput } from "./types";

/**
 * Server-side input validation (docs/03-game-design/05-movement/03-movement-validation.md).
 * The server never trusts a client-reported position — these checks reject illegal
 * input states before any simulation happens, and the displacement cap is used to
 * verify movement deltas against the authoritative physics step.
 */

export type InputViolation =
  | "sprint-while-firing"
  | "ads-while-sprinting";

/**
 * State legality: sprint while firing, and ADS while sprinting, are rejected
 * server-side even if the client UI should have prevented them.
 * Returns null when the input is legal.
 */
export function validateInputState(input: MovementInput): InputViolation | null {
  if (input.sprint && input.firing) {
    return "sprint-while-firing";
  }
  if (input.ads && input.sprint) {
    return "ads-while-sprinting";
  }
  return null;
}

export interface SpeedValidationParams {
  classSpeedMultiplier: number;
  sprinting: boolean;
  crouching: boolean;
  weaponMovementPenalty: number;
  adsActive: boolean;
  weaponAdsSpeedMultiplier: number;
}

/**
 * True when a reported horizontal displacement (meters moved since the last
 * validated tick) exceeds the allowed maximum: finalSpeed * tickDelta, plus a
 * small tolerance for network jitter. Used to reject speed-hacking deltas.
 */
export function isDisplacementOverCap(
  config: MovementConfig,
  params: SpeedValidationParams,
  displacement: number,
): boolean {
  const cap = maxDisplacementPerTick(config, params);
  return displacement > cap;
}

```

---

### B3. AABB几何工具 (nightfall-physics-geometry.ts)

```typescript
import type { Aabb, Vec3 } from "./types";

/** Small, allocation-light vector/AABB helpers. All pure and deterministic. */

export function vec3(x: number, y: number, z: number): Vec3 {
  return { x, y, z };
}

export function cloneVec3(v: Vec3): Vec3 {
  return { x: v.x, y: v.y, z: v.z };
}

export function addVec3(a: Vec3, b: Vec3): Vec3 {
  return { x: a.x + b.x, y: a.y + b.y, z: a.z + b.z };
}

export function scaleVec3(v: Vec3, s: number): Vec3 {
  return { x: v.x * s, y: v.y * s, z: v.z * s };
}

export function lengthVec3(v: Vec3): number {
  return Math.sqrt(v.x * v.x + v.y * v.y + v.z * v.z);
}

/** Normalized copy, or a zero vector when the input is (near) zero. */
export function normalizeVec3(v: Vec3): Vec3 {
  const len = lengthVec3(v);
  if (len === 0) {
    return vec3(0, 0, 0);
  }
  return scaleVec3(v, 1 / len);
}

export function aabbOverlap(a: Aabb, b: Aabb): boolean {
  return (
    a.min.x < b.max.x &&
    a.max.x > b.min.x &&
    a.min.y < b.max.y &&
    a.max.y > b.min.y &&
    a.min.z < b.max.z &&
    a.max.z > b.min.z
  );
}

/**
 * Player footprint as an AABB centered horizontally on `position` (feet at
 * position.y, standing `height` tall).
 */
export function playerAabb(position: Vec3, radius: number, height: number): Aabb {
  return {
    min: vec3(position.x - radius, position.y, position.z - radius),
    max: vec3(position.x + radius, position.y + height, position.z + radius),
  };
}

/** Clamp a value into [min, max]. */
export function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

```

---

### B4. 物理类型定义 (nightfall-physics-types.ts)

```typescript
/**
 * Core physics types shared verbatim between client prediction and the
 * authoritative server simulation. See docs/02-tech-stack/06-physics-integration.md.
 */

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

/** Axis-aligned bounding box, used for player footprint and world colliders. */
export interface Aabb {
  min: Vec3;
  max: Vec3;
}

/**
 * Static world collision: an axis-aligned box list plus the outer playable
 * boundary. Phase 1 maps are built from modular boxes (containers, walls,
 * pillars), so AABB collision is exact for them.
 */
export interface WorldGeometry {
  colliders: Aabb[];
  bounds: Aabb;
}

/** A single player's physics state (feet position, capsule = AABB footprint). */
export interface PlayerPhysicsState {
  /** Feet position (bottom center of the collision footprint). */
  position: Vec3;
  /** Velocity in m/s. */
  velocity: Vec3;
  /** True when standing on a floor surface or the world bounds floor. */
  grounded: boolean;
  /** Current crouch state (drives footprint height and speed multiplier). */
  crouching: boolean;
}

/** Raw client movement input for one tick. */
export interface MovementInput {
  forward: boolean;
  backward: boolean;
  left: boolean;
  right: boolean;
  jump: boolean;
  sprint: boolean;
  crouch: boolean;
  firing: boolean;
  ads: boolean;
  /** Camera yaw in radians (0 = facing -Z). */
  yaw: number;
}

/** Per-player simulation context derived from class + equipped weapon config. */
export interface MovementContext {
  classSpeedMultiplier: number;
  weaponMovementPenalty: number;
  weaponAdsSpeedMultiplier: number;
}

```

---

### B5. 伤害计算 (nightfall-damage.ts)

```typescript
import type { WeaponConfig } from "@nightfall/protocol";

/**
 * Damage math shared between client (prediction/feedback) and the authoritative
 * server (hit resolution). Server is the source of truth for outcomes.
 * See docs/03-game-design/06-combat/02-damage-calculation.md.
 */

/**
 * Returns 1.0 within weapon.range, then linearly decreases beyond it down to
 * weapon.falloffMin at weapon.falloffEndRange. Exact curve is config-driven
 * per weapon (range, falloffEndRange, falloffMin in weapons.json), never
 * hardcoded in combat code.
 */
export function rangeFalloffFactor(
  weapon: WeaponConfig,
  distance: number,
): number {
  if (distance <= weapon.range) {
    return 1;
  }
  if (distance >= weapon.falloffEndRange) {
    return weapon.falloffMin;
  }
  const t = (distance - weapon.range) / (weapon.falloffEndRange - weapon.range);
  return 1 - (1 - weapon.falloffMin) * t;
}

/**
 * finalDamage = baseDamage
 *             * (isHeadshot ? weapon.headshotMultiplier : 1.0)
 *             * rangeFalloffFactor(distance, weapon.range)
 *
 * There is no armor system; HP is the only damage-absorption mechanic.
 */
export function calculateDamage(
  weapon: WeaponConfig,
  distance: number,
  isHeadshot: boolean,
): number {
  const headshotMult = isHeadshot ? weapon.headshotMultiplier : 1;
  return weapon.damage * headshotMult * rangeFalloffFactor(weapon, distance);
}

/**
 * Total damage of one shotgun pull: per-pellet damage x pellet count,
 * each pellet resolved separately against the target's distance.
 */
export function calculateShotgunDamage(
  weapon: WeaponConfig,
  distance: number,
  isHeadshot: boolean,
): number {
  return calculateDamage(weapon, distance, isHeadshot) * weapon.pellets;
}

```

---

### B6. 速度计算 (nightfall-movement.ts)

```typescript
import type { MovementConfig } from "@nightfall/protocol";

/**
 * Movement math shared verbatim between client prediction and the authoritative
 * server simulation so both sides run identical logic.
 * See docs/03-game-design/05-movement/02-movement-values.md.
 */

export interface MovementModifiers {
  classSpeedMultiplier: number;
  sprinting: boolean;
  crouching: boolean;
  weaponMovementPenalty: number;
  adsActive: boolean;
  weaponAdsSpeedMultiplier: number;
}

/**
 * finalSpeed = baseSpeed
 *            * classSpeedMultiplier
 *            * (sprinting ? sprintMultiplier : 1.0)
 *            * (crouching ? crouchMultiplier : 1.0)
 *            * weaponMovementPenalty
 *            * (adsActive ? weaponAdsSpeedMultiplier : 1.0)
 *
 * All modifiers multiply; never add them.
 */
export function computeFinalSpeed(
  config: MovementConfig,
  modifiers: MovementModifiers,
): number {
  return (
    config.baseSpeed *
    modifiers.classSpeedMultiplier *
    (modifiers.sprinting ? config.sprintMultiplier : 1) *
    (modifiers.crouching ? config.crouchMultiplier : 1) *
    modifiers.weaponMovementPenalty *
    (modifiers.adsActive ? modifiers.weaponAdsSpeedMultiplier : 1)
  );
}

/** Player capsule height given crouch state. */
export function playerHeight(config: MovementConfig, crouching: boolean): number {
  return crouching ? config.standHeight * config.crouchHeightScale : config.standHeight;
}

/**
 * Upward launch velocity (m/s) needed to reach `height` under gravity:
 * v = sqrt(2 * g * h). Jumping while sprinting uses a boosted height.
 */
export function computeJumpVelocity(config: MovementConfig, sprinting: boolean): number {
  const height = sprinting ? config.jumpHeight * config.sprintJumpHeightMultiplier : config.jumpHeight;
  return Math.sqrt(2 * config.gravity * height);
}

/** Fixed simulation timestep in seconds for the configured tick rate. */
export function tickDeltaSeconds(config: MovementConfig): number {
  return 1 / config.tickRate;
}

/**
 * Maximum allowed horizontal displacement per tick for server-side speed
 * validation (docs/03-game-design/05-movement/03-movement-validation.md):
 * finalSpeed * tickDelta, plus a small tolerance for network jitter.
 */
export function maxDisplacementPerTick(
  config: MovementConfig,
  modifiers: MovementModifiers,
): number {
  return computeFinalSpeed(config, modifiers) * tickDeltaSeconds(config) * config.speedValidationTolerance;
}

```

---

### B7. 状态快照协议 (nightfall-protocol-snapshot.ts)

```typescript
import { z } from "zod";
import { GameModeSchema } from "../schemas/match";

/**
 * State snapshot (server -> client), broadcast once per 20Hz tick.
 * See docs/04-networking/02-message-protocol.md.
 */

export const TeamSchema = z.enum(["red", "blue"]).nullable();

/** One player's authoritative state inside a snapshot. */
export const SnapshotPlayerSchema = z.object({
  id: z.string().min(1),
  /** True for AI bot players. */
  isBot: z.boolean(),
  classId: z.string().min(1),
  team: TeamSchema,
  position: z.object({ x: z.number(), y: z.number(), z: z.number() }),
  velocity: z.object({ x: z.number(), y: z.number(), z: z.number() }),
  yaw: z.number(),
  pitch: z.number(),
  health: z.number().int().nonnegative(),
  ammoMag: z.number().int().nonnegative(),
  ammoReserve: z.number().int().nonnegative(),
  /** Whether the player is currently alive (0 = instant respawn so usually true). */
  alive: z.boolean(),
  /** Input sequence number the server processed for this player (reconciliation). */
  lastProcessedInputSeq: z.number().int().nonnegative(),
  score: z.number().int(),
  kills: z.number().int().nonnegative(),
  deaths: z.number().int().nonnegative(),
  assists: z.number().int().nonnegative(),
  headshots: z.number().int().nonnegative(),
});

/** Team scores or FFA standings header. */
export const ScoreBoardSchema = z.object({
  red: z.number().int().nonnegative(),
  blue: z.number().int().nonnegative(),
});

/** Hardpoint zone status. */
export const HardpointZoneSchema = z.object({
  index: z.number().int().nonnegative(),
  position: z.object({ x: z.number(), y: z.number(), z: z.number() }),
  radius: z.number().positive(),
  /** Which team currently controls the zone, or null when contested. */
  controllingTeam: z.enum(["red", "blue"]).nullable(),
  captureProgress: z.number().min(0).max(1),
});

/** Capture-the-flag carrier state. */
export const FlagStateSchema = z.object({
  redCarrierId: z.string().min(1).nullable(),
  blueCarrierId: z.string().min(1).nullable(),
  redAtHome: z.boolean(),
  blueAtHome: z.boolean(),
});

/** Match status inside a snapshot. */
export const MatchStatusSchema = z.enum(["pregame", "live", "postgame"]);

export const SnapshotMessageSchema = z.object({
  tick: z.number().int().nonnegative(),
  /** Server time remaining in seconds. */
  timeRemainingSec: z.number().int().nonnegative(),
  mode: GameModeSchema,
  status: MatchStatusSchema,
  scoreboard: ScoreBoardSchema,
  players: z.array(SnapshotPlayerSchema),
  hardpointZones: z.array(HardpointZoneSchema),
  flags: FlagStateSchema.nullable(),
});

export type SnapshotMessage = z.infer<typeof SnapshotMessageSchema>;
export type SnapshotPlayer = z.infer<typeof SnapshotPlayerSchema>;
export type Team = z.infer<typeof TeamSchema>;
export type MatchStatus = z.infer<typeof MatchStatusSchema>;

```

---

### B8. 输入消息协议 (nightfall-protocol-input.ts)

```typescript
import { z } from "zod";

/**
 * Input message (client -> server), sent every client frame.
 * See docs/04-networking/02-message-protocol.md.
 * The server re-derives all authoritative state from these fields; it never
 * trusts a client-reported position or outcome.
 */

/** Movement + action keys for one frame. */
export const InputKeysSchema = z.object({
  forward: z.boolean(),
  backward: z.boolean(),
  left: z.boolean(),
  right: z.boolean(),
  jump: z.boolean(),
  sprint: z.boolean(),
  crouch: z.boolean(),
  /** Fire is held (auto weapons) or a single press (semi/burst). */
  firing: z.boolean(),
  /** Aim-down-sights held. */
  ads: z.boolean(),
  /** Reload request edge-triggered by the client. */
  reload: z.boolean(),
  /** Weapon slot to switch to: 0 primary, 1 secondary. */
  weaponSwitch: z.number().int().min(0).max(1).nullable(),
  /** Melee slash request (contextual or Katana). */
  melee: z.boolean(),
  /** Ability use (currently a placeholder; classes have no active abilities in Phase 1). */
  ability: z.boolean(),
});

/** Mouse look delta for one frame, radians. */
export const LookDeltaSchema = z.object({
  yaw: z.number(),
  pitch: z.number(),
});

export const InputMessageSchema = z.object({
  /** Client-side sequence number for prediction/reconciliation. */
  seq: z.number().int().nonnegative(),
  /** Client timestamp (ms) used for basic lag compensation. */
  timestampMs: z.number().int().nonnegative(),
  keys: InputKeysSchema,
  look: LookDeltaSchema,
});

export type InputMessage = z.infer<typeof InputMessageSchema>;
export type InputKeys = z.infer<typeof InputKeysSchema>;
export type LookDelta = z.infer<typeof LookDeltaSchema>;

```

---

### B9. 事件消息协议 (nightfall-protocol-events.ts)

```typescript
import { z } from "zod";

/**
 * Event messages (server -> client), sent immediately on occurrence — never
 * batched into the next snapshot. See docs/04-networking/02-message-protocol.md.
 */

/** Damage dealt to a player (drives damage indicators + hitmarker). */
export const DamageEventSchema = z.object({
  targetId: z.string().min(1),
  attackerId: z.string().min(1).nullable(),
  damage: z.number().nonnegative(),
  isHeadshot: z.boolean(),
  distance: z.number().nonnegative(),
});

/** A kill — also carries the assist chain that fed it. */
export const KillEventSchema = z.object({
  killerId: z.string().min(1).nullable(), // null = environmental/fall
  victimId: z.string().min(1),
  weaponId: z.string().min(1),
  isHeadshot: z.boolean(),
  isFirstBlood: z.boolean(),
  /** Medal awarded for the killstreak, if any (defaults to none). */
  medal: z
    .enum(["double-kill", "triple-kill", "rampage", "dominating"])
    .nullable()
    .default(null),
  /** True when the victim was the enemy flag carrier (CTF). */
  flagCarrierKill: z.boolean().default(false),
});

/** A death, from the victim's perspective (drives death cam / spectator UI). */
export const DeathEventSchema = z.object({
  victimId: z.string().min(1),
  killerId: z.string().min(1).nullable(),
  weaponId: z.string().min(1),
  /** Victim position at death, for death cam. */
  position: z.object({ x: z.number(), y: z.number(), z: z.number() }),
  isHeadshot: z.boolean(),
});

export const AssistEventSchema = z.object({
  assistantId: z.string().min(1),
  killerId: z.string().min(1),
  victimId: z.string().min(1),
});

export const MedalEventSchema = z.object({
  playerId: z.string().min(1),
  medal: z.enum([
    "double-kill",
    "triple-kill",
    "rampage",
    "dominating",
    "headshot",
    "first-blood",
  ]),
});

export const ObjectiveEventSchema = z.object({
  playerId: z.string().min(1).nullable(),
  type: z.enum(["flag-capture", "flag-touch", "flag-return", "hardpoint-secure"]),
});

export const EventMessageSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("damage"), payload: DamageEventSchema }),
  z.object({ kind: z.literal("kill"), payload: KillEventSchema }),
  z.object({ kind: z.literal("death"), payload: DeathEventSchema }),
  z.object({ kind: z.literal("assist"), payload: AssistEventSchema }),
  z.object({ kind: z.literal("medal"), payload: MedalEventSchema }),
  z.object({ kind: z.literal("objective"), payload: ObjectiveEventSchema }),
]);

export type EventMessage = z.infer<typeof EventMessageSchema>;
export type KillEvent = z.infer<typeof KillEventSchema>;
export type DeathEvent = z.infer<typeof DeathEventSchema>;
export type DamageEvent = z.infer<typeof DamageEventSchema>;
export type AssistEvent = z.infer<typeof AssistEventSchema>;
export type MedalEvent = z.infer<typeof MedalEventSchema>;
export type ObjectiveEvent = z.infer<typeof ObjectiveEventSchema>;
export type EventKind = EventMessage["kind"];

```

---

### B10. 大厅消息协议 (nightfall-protocol-lobby.ts)

```typescript
import { z } from "zod";
import { BotDifficultySchema, GameModeSchema } from "../schemas/match";

/**
 * Lobby messages (bidirectional) — room lifecycle, match start countdown,
 * map voting. See docs/04-networking/02-message-protocol.md.
 */

export const CreateRoomRequestSchema = z.object({
  name: z.string().min(1).max(32),
  mode: GameModeSchema,
  mapId: z.string().min(1),
  /** Private rooms support up to 12 players; public up to 8. */
  isPrivate: z.boolean(),
  botDifficulty: BotDifficultySchema.optional(),
});

export const CreateRoomResponseSchema = z.object({
  roomId: z.string().min(1),
  /** Join code for private rooms (4-6 chars). */
  code: z.string().min(4).max(6).nullable(),
  maxPlayers: z.number().int().positive(),
});

export const JoinRoomRequestSchema = z.object({
  roomId: z.string().min(1).nullable(),
  /** For private rooms: the join code instead of roomId. */
  code: z.string().min(4).max(6).nullable(),
});

export const PlayerInfoSchema = z.object({
  id: z.string().min(1),
  username: z.string().min(1).max(24),
  isHost: z.boolean(),
  isBot: z.boolean(),
  classId: z.string().min(1),
  team: z.enum(["red", "blue"]).nullable(),
  ready: z.boolean(),
});

export const RoomStateSchema = z.object({
  roomId: z.string().min(1),
  name: z.string(),
  mode: GameModeSchema,
  mapId: z.string().min(1),
  isPrivate: z.boolean(),
  maxPlayers: z.number().int().positive(),
  players: z.array(PlayerInfoSchema),
  /** Seconds until match start, or null when waiting for players. */
  countdownSec: z.number().int().nonnegative().nullable(),
});

export const LeaveRoomSchema = z.object({
  playerId: z.string().min(1),
  reason: z.enum(["host-left", "kicked", "disconnected", "match-ended"]),
});

export const MatchStartCountdownSchema = z.object({
  roomId: z.string().min(1),
  seconds: z.number().int().nonnegative(),
});

export const MapVoteSchema = z.object({
  roomId: z.string().min(1),
  mapId: z.enum(["rustpoint", "fallen-sanctuary", "emerald-park"]),
});

export const MapVoteResultSchema = z.object({
  roomId: z.string().min(1),
  counts: z.record(z.enum(["rustpoint", "fallen-sanctuary", "emerald-park"]), z.number().int().nonnegative()),
  winner: z.enum(["rustpoint", "fallen-sanctuary", "emerald-park"]),
});

export const LobbyMessageSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("create-room"), payload: CreateRoomRequestSchema }),
  z.object({ kind: z.literal("room-created"), payload: CreateRoomResponseSchema }),
  z.object({ kind: z.literal("join-room"), payload: JoinRoomRequestSchema }),
  z.object({ kind: z.literal("room-state"), payload: RoomStateSchema }),
  z.object({ kind: z.literal("leave-room"), payload: LeaveRoomSchema }),
  z.object({ kind: z.literal("match-countdown"), payload: MatchStartCountdownSchema }),
  z.object({ kind: z.literal("map-vote"), payload: MapVoteSchema }),
  z.object({ kind: z.literal("map-vote-result"), payload: MapVoteResultSchema }),
]);

export type LobbyMessage = z.infer<typeof LobbyMessageSchema>;
export type RoomState = z.infer<typeof RoomStateSchema>;
export type PlayerInfo = z.infer<typeof PlayerInfoSchema>;
export type MapVote = z.infer<typeof MapVoteSchema>;
export type LobbyKind = LobbyMessage["kind"];

```

---

### B11. 武器配置数据 (nightfall-weapons-config.json)

```json
{
  "assault-rifle": {
    "id": "assault-rifle",
    "name": "Assault Rifle",
    "slot": "primary",
    "hitModel": "hitscan",
    "fireMode": "auto",
    "damage": 24,
    "pellets": 1,
    "fireRate": 8.5,
    "burstCount": 1,
    "burstDelaySec": 0,
    "reloadTimeSec": 2.2,
    "magazineCapacity": 30,
    "magazineCount": 1,
    "reserveAmmo": 90,
    "accuracyDeg": 1.4,
    "range": 45,
    "falloffEndRange": 90,
    "falloffMin": 0.3,
    "headshotMultiplier": 2.0,
    "recoilPattern": [
      { "v": 0.7, "h": 0.2 },
      { "v": 0.8, "h": -0.1 },
      { "v": 0.9, "h": 0.3 },
      { "v": 1.0, "h": -0.2 },
      { "v": 1.1, "h": 0.1 },
      { "v": 1.2, "h": -0.3 },
      { "v": 1.3, "h": 0.2 },
      { "v": 1.4, "h": -0.1 }
    ],
    "recoilRecoverySec": 0.5,
    "movementPenalty": 0.96,
    "adsSpeedMultiplier": 0.7,
    "adsSpeedMs": 180,
    "instantKill": false
  },
  "sniper-rifle": {
    "id": "sniper-rifle",
    "name": "Sniper Rifle",
    "slot": "primary",
    "hitModel": "hitscan",
    "fireMode": "semi",
    "damage": 95,
    "pellets": 1,
    "fireRate": 1.1,
    "burstCount": 1,
    "burstDelaySec": 0,
    "reloadTimeSec": 3.0,
    "magazineCapacity": 5,
    "magazineCount": 1,
    "reserveAmmo": 15,
    "accuracyDeg": 0.2,
    "range": 120,
    "falloffEndRange": 240,
    "falloffMin": 0.5,
    "headshotMultiplier": 2.5,
    "recoilPattern": [
      { "v": 3.0, "h": 0.0 }
    ],
    "recoilRecoverySec": 0.8,
    "movementPenalty": 0.55,
    "adsSpeedMultiplier": 0.45,
    "adsSpeedMs": 320,
    "scopeZoom": 6,
    "instantKill": false
  },
  "shotgun": {
    "id": "shotgun",
    "name": "Shotgun",
    "slot": "primary",
    "hitModel": "hitscan",
    "fireMode": "semi",
    "damage": 8,
    "pellets": 8,
    "fireRate": 1.2,
    "burstCount": 1,
    "burstDelaySec": 0,
    "reloadTimeSec": 3.5,
    "magazineCapacity": 8,
    "magazineCount": 1,
    "reserveAmmo": 24,
    "accuracyDeg": 6.0,
    "range": 15,
    "falloffEndRange": 25,
    "falloffMin": 0.2,
    "headshotMultiplier": 1.5,
    "recoilPattern": [
      { "v": 2.2, "h": 0.4 },
      { "v": 2.0, "h": -0.4 }
    ],
    "recoilRecoverySec": 0.6,
    "movementPenalty": 0.94,
    "adsSpeedMultiplier": 0.75,
    "adsSpeedMs": 140,
    "instantKill": false
  },
  "heavy-machine-gun": {
    "id": "heavy-machine-gun",
    "name": "Heavy Machine Gun",
    "slot": "primary",
    "hitModel": "hitscan",
    "fireMode": "auto",
    "damage": 20,
    "pellets": 1,
    "fireRate": 11.0,
    "burstCount": 1,
    "burstDelaySec": 0,
    "reloadTimeSec": 4.5,
    "magazineCapacity": 100,
    "magazineCount": 1,
    "reserveAmmo": 200,
    "accuracyDeg": 2.2,
    "range": 40,
    "falloffEndRange": 80,
    "falloffMin": 0.3,
    "headshotMultiplier": 1.8,
    "recoilPattern": [
      { "v": 0.9, "h": 0.3 },
      { "v": 1.1, "h": -0.2 },
      { "v": 1.3, "h": 0.4 },
      { "v": 1.5, "h": -0.3 },
      { "v": 1.7, "h": 0.2 },
      { "v": 1.9, "h": -0.4 },
      { "v": 2.1, "h": 0.3 },
      { "v": 2.3, "h": -0.2 },
      { "v": 2.5, "h": 0.1 },
      { "v": 2.7, "h": -0.3 }
    ],
    "recoilRecoverySec": 0.6,
    "movementPenalty": 0.8,
    "adsSpeedMultiplier": 0.6,
    "adsSpeedMs": 260,
    "instantKill": false
  },
  "tactical-rifle": {
    "id": "tactical-rifle",
    "name": "Tactical Rifle",
    "slot": "primary",
    "hitModel": "hitscan",
    "fireMode": "semi",
    "damage": 32,
    "pellets": 1,
    "fireRate": 5.0,
    "burstCount": 1,
    "burstDelaySec": 0,
    "reloadTimeSec": 2.4,
    "magazineCapacity": 20,
    "magazineCount": 1,
    "reserveAmmo": 60,
    "accuracyDeg": 0.8,
    "range": 65,
    "falloffEndRange": 130,
    "falloffMin": 0.4,
    "headshotMultiplier": 2.2,
    "recoilPattern": [
      { "v": 1.2, "h": 0.2 },
      { "v": 1.3, "h": -0.2 },
      { "v": 1.4, "h": 0.1 },
      { "v": 1.5, "h": -0.1 }
    ],
    "recoilRecoverySec": 0.5,
    "movementPenalty": 0.95,
    "adsSpeedMultiplier": 0.7,
    "adsSpeedMs": 200,
    "instantKill": false
  },
  "silenced-smg": {
    "id": "silenced-smg",
    "name": "Silenced SMG",
    "slot": "primary",
    "hitModel": "hitscan",
    "fireMode": "auto",
    "damage": 16,
    "pellets": 1,
    "fireRate": 13.0,
    "burstCount": 1,
    "burstDelaySec": 0,
    "reloadTimeSec": 1.8,
    "magazineCapacity": 35,
    "magazineCount": 1,
    "reserveAmmo": 105,
    "accuracyDeg": 1.6,
    "range": 25,
    "falloffEndRange": 50,
    "falloffMin": 0.3,
    "headshotMultiplier": 2.0,
    "recoilPattern": [
      { "v": 0.5, "h": 0.3 },
      { "v": 0.6, "h": -0.2 },
      { "v": 0.7, "h": 0.3 },
      { "v": 0.8, "h": -0.3 },
      { "v": 0.9, "h": 0.2 },
      { "v": 1.0, "h": -0.2 }
    ],
    "recoilRecoverySec": 0.4,
    "movementPenalty": 1.0,
    "adsSpeedMultiplier": 0.85,
    "adsSpeedMs": 120,
    "instantKill": false
  },
  "burst-rifle": {
    "id": "burst-rifle",
    "name": "Burst Rifle",
    "slot": "primary",
    "hitModel": "hitscan",
    "fireMode": "burst",
    "damage": 26,
    "pellets": 1,
    "fireRate": 14.0,
    "burstCount": 3,
    "burstDelaySec": 0.18,
    "reloadTimeSec": 2.1,
    "magazineCapacity": 24,
    "magazineCount": 1,
    "reserveAmmo": 72,
    "accuracyDeg": 0.6,
    "range": 55,
    "falloffEndRange": 110,
    "falloffMin": 0.4,
    "headshotMultiplier": 2.2,
    "recoilPattern": [
      { "v": 1.0, "h": 0.3 },
      { "v": 1.2, "h": -0.2 },
      { "v": 1.4, "h": 0.1 }
    ],
    "recoilRecoverySec": 0.4,
    "movementPenalty": 0.97,
    "adsSpeedMultiplier": 0.75,
    "adsSpeedMs": 170,
    "instantKill": false
  },
  "rocket-launcher": {
    "id": "rocket-launcher",
    "name": "Rocket Launcher",
    "slot": "primary",
    "hitModel": "projectile",
    "fireMode": "semi",
    "damage": 110,
    "pellets": 1,
    "fireRate": 0.6,
    "burstCount": 1,
    "burstDelaySec": 0,
    "reloadTimeSec": 3.2,
    "magazineCapacity": 1,
    "magazineCount": 1,
    "reserveAmmo": 5,
    "accuracyDeg": 0.0,
    "range": 50,
    "falloffEndRange": 100,
    "falloffMin": 0.5,
    "headshotMultiplier": 1.0,
    "recoilPattern": [
      { "v": 4.0, "h": 0.5 }
    ],
    "recoilRecoverySec": 1.0,
    "movementPenalty": 0.9,
    "adsSpeedMultiplier": 0.7,
    "adsSpeedMs": 200,
    "splash": { "damage": 70, "radius": 5.0 },
    "instantKill": false
  },
  "dual-pistols": {
    "id": "dual-pistols",
    "name": "Dual Pistols",
    "slot": "primary",
    "hitModel": "hitscan",
    "fireMode": "semi",
    "damage": 18,
    "pellets": 1,
    "fireRate": 10.0,
    "burstCount": 1,
    "burstDelaySec": 0,
    "reloadTimeSec": 1.6,
    "magazineCapacity": 12,
    "magazineCount": 2,
    "reserveAmmo": 48,
    "accuracyDeg": 2.0,
    "range": 20,
    "falloffEndRange": 40,
    "falloffMin": 0.3,
    "headshotMultiplier": 2.0,
    "recoilPattern": [
      { "v": 0.8, "h": 0.5 },
      { "v": 0.8, "h": -0.5 },
      { "v": 0.9, "h": 0.5 },
      { "v": 0.9, "h": -0.5 }
    ],
    "recoilRecoverySec": 0.4,
    "movementPenalty": 1.02,
    "adsSpeedMultiplier": 0.85,
    "adsSpeedMs": 100,
    "instantKill": false
  },
  "katana": {
    "id": "katana",
    "name": "Katana",
    "slot": "primary",
    "hitModel": "melee",
    "fireMode": "semi",
    "damage": 0,
    "pellets": 1,
    "fireRate": 1.5,
    "burstCount": 1,
    "burstDelaySec": 0,
    "reloadTimeSec": 0,
    "magazineCapacity": 1,
    "magazineCount": 1,
    "reserveAmmo": 0,
    "accuracyDeg": 0.0,
    "range": 2.5,
    "falloffEndRange": 5,
    "falloffMin": 1.0,
    "headshotMultiplier": 1.0,
    "recoilPattern": [
      { "v": 0.0, "h": 0.0 }
    ],
    "recoilRecoverySec": 0.3,
    "movementPenalty": 1.1,
    "adsSpeedMultiplier": 1.0,
    "adsSpeedMs": 0,
    "instantKill": true
  },
  "p-18-pistol": {
    "id": "p-18-pistol",
    "name": "P-18 Pistol",
    "slot": "secondary",
    "hitModel": "hitscan",
    "fireMode": "semi",
    "damage": 22,
    "pellets": 1,
    "fireRate": 6.0,
    "burstCount": 1,
    "burstDelaySec": 0,
    "reloadTimeSec": 1.4,
    "magazineCapacity": 12,
    "magazineCount": 1,
    "reserveAmmo": 36,
    "accuracyDeg": 1.2,
    "range": 30,
    "falloffEndRange": 60,
    "falloffMin": 0.4,
    "headshotMultiplier": 2.0,
    "recoilPattern": [
      { "v": 1.5, "h": 0.3 },
      { "v": 1.5, "h": -0.3 }
    ],
    "recoilRecoverySec": 0.5,
    "movementPenalty": 1.0,
    "adsSpeedMultiplier": 0.85,
    "adsSpeedMs": 110,
    "instantKill": false
  }
}

```

---

### B12. 移动参数配置 (nightfall-movement-config.json)

```json
{
  "baseSpeed": 7.0,
  "sprintMultiplier": 1.5,
  "crouchMultiplier": 0.5,
  "crouchHeightScale": 0.5,
  "standHeight": 1.8,
  "playerRadius": 0.35,
  "jumpHeight": 1.2,
  "maxFallSpeed": 30,
  "sprintJumpHeightMultiplier": 1.2,
  "gravity": 20.0,
  "tickRate": 20,
  "speedValidationTolerance": 1.1
}

```

---

### B13. 战斗参数配置 (nightfall-combat-config.json)

```json
{
  "meleeDamage": 40,
  "meleeCooldownSec": 0.9,
  "meleeRange": 2.0,
  "assistDamageThreshold": 40,
  "assistWindowSec": 3,
  "killstreakWindowSec": 4
}

```

---

### B14. 比赛参数配置 (nightfall-match-config.json)

```json
{
  "durationSec": 240,
  "respawnSec": 0,
  "scoreLimits": {
    "ffa": 30,
    "tdm": 40,
    "ctf": 3,
    "hardpoint": 250
  },
  "botDifficulty": "normal",
  "hardpointRotationSec": 60,
  "hardpointZonesPerMatch": 3,
  "mapVoteSec": 15,
  "publicMaxPlayers": 8,
  "privateMaxPlayers": 12,
  "preMatchCountdownSec": 5
}

```

---

---

> **协议声明**：所有代码来自 GitHub MIT 协议开源项目，仅供开发参考。
> - velocity.io: https://github.com/kamalesh404/velocity.io (MIT)
> - NIGHTFALL: https://github.com/vincenzo-afk/NIGHTFALL (MIT)
> 
> **文档版本**：v1.0  
> **创建日期**：2026-12-08  
> **状态**：供大头虾开发参考
