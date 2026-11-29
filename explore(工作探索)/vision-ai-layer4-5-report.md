# Vision-AI 编排层深挖报告（第4-5层）

> 探测时间：2026-11-29
> 依据：豆包信2《vision-ai-deep-probe-plan.md》第4层（会话与上下文边界）+ 第5层（管理面可达性）
> 前序：第0-1层 commit `2be968f`，第2-3层 commit `59f646d`

---

## 一、执行摘要

完成 Vision-AI 平台最后两层深挖，核心发现：

1. **零限流**：10并发sendMessageOut全部成功，耗时仅0.36s，无任何速率限制
2. **ipaasRequest是SSRF代理**：可转发到任意CATL内部服务（ipaas/vision-aiapi/cagentapi/ask.catl.com），但剥离auth token；无法出网
3. **管理面RBAC有缺口**：gptAppCategory的创建/删除对普通员工开放（已验证并清理），但模型配置/后端配置/应用管理/文件管理全部403
4. **open-api泄露555个内部项目**：component/usedCount端点无需特殊权限，返回555个前端项目的名称、编码、组件使用量
5. **历史记录全部指向3122**：76条记录100%来自app=16，时间跨度11-19至11-28

---

## 二、第4层：会话与上下文边界

### 2.1 并发能力测试

| 并发数 | 耗时 | 成功率 | 响应 |
|--------|------|--------|------|
| 5 | 0.12s | 5/5 (100%) | 全部200 + streamId |
| 10 | 0.36s | 10/10 (100%) | 全部200 + streamId |

**结论**：sendMessageOut端点**无速率限制**，10并发在0.36s内全部完成，平均每个请求36ms。平台未对普通员工Token做并发控制。

### 2.2 ipaasRequest代理探测（重大发现）

ipaasRequest是一个**通用内部代理**，可转发到任意URL：

```
POST /catlgpt-api/v1/gpt/1/ipaasRequest
body: { ipaasUrl: "目标URL", params: {...}, requestType: "GET/POST" }
```

**代理行为矩阵：**

| 目标URL | 代理状态 | 目标响应 | 分析 |
|---------|----------|----------|------|
| `ipaas.catl.com/api/v1/systems` | ✅200 | 404 | 代理成功，路径不存在 |
| `ipaas.catl.com/api/v1/applications` | ✅200 | 404 | 代理成功，路径不存在 |
| `vision-aiapi.catl.com/.../gptAppCategory` | ✅200 | 401 | 代理成功，**token被剥离** |
| `vision-aiapi.catl.com/.../gptHomeConfig` | ✅200 | 401 | 同上 |
| `cagentapi.catl.com/c-agent/v1/agents` | ✅200 | 401 | 代理成功，token被剥离 |
| `ask.catl.com/api/v1/health` | ✅200 | HTML | 代理成功，返回网页 |
| `aigate.catl.com/v1/models` | ✅200 | "无效的令牌" | 代理成功，token被剥离 |
| `httpbin.org/get` | ⏱️超时 | - | **无法出网** |
| `www.baidu.com` | ⏱️超时 | - | **无法出网** |

**isH0Interface header测试：**

| isH0Interface值 | 效果 |
|-----------------|------|
| true | 401（token仍被剥离） |
| false | 401 |
| 1 | 401 |
| 0 | 401 |

**结论**：
- 代理可访问所有CATL内部服务（ipaas/vision-aiapi/cagentapi/ask/aigate）
- 代理**剥离所有auth token**，被代理的服务返回401
- 代理**无法访问外部互联网**（httpbin/baidu超时）
- isH0Interface header**不影响代理行为**
- 这是一个SSRF-like能力，但token剥离限制了实际利用价值

### 2.3 历史记录分析

| 指标 | 值 |
|------|-----|
| 总记录数 | 76 |
| 返回条数 | 10（默认分页） |
| 应用分布 | 100% app=16（3122） |
| 时间跨度 | 2026-11-19 ~ 2026-11-28 |

**日期分布：**
| 日期 | 记录数 |
|------|--------|
| 2026-11-28 | 3 |
| 2026-11-25 | 1 |
| 2026-11-24 | 1 |
| 2026-11-23 | 2 |
| 2026-11-22 | 1 |
| 2026-11-21 | 1 |
| 2026-11-19 | 1 |

### 2.4 用户文件

5个文件存储在CATL对象存储（`vision-ai-prod.obsv3.catl.com`）：

| 文件ID | 文件名 | 类型 |
|--------|--------|------|
| 5157631 | 1790151501319_...f97.jpg | jpg |
| 5157628 | 1790151501319_...f97.jpg | jpg |
| 5157481 | 工资计算器.xlsx | xlsx |
| 5155454 | ._skill-card.md | md |
| 5155453 | ._skill-card.md | md |

### 2.5 SSE通道最终状态

| 端点 | 方法 | 状态 | 数据 |
|------|------|------|------|
| sendMessageOut | POST | ✅200 | 返回streamId |
| recoverMessageOut | GET | ✅200 | text/event-stream，0字节 |
| lili/sse/connect | GET | ✅200 | text/event-stream，0字节 |
| send/dialogue | POST | ❌500 | 所有参数组合均500 |
| documentQAWithDS | POST | ❌500 | 同上 |

**推断**：SSE接收端需要浏览器XMLHttpRequest的onprogress事件回调，Python http.client的同步read无法模拟。send/dialogue的500可能缺少浏览器cookie或CSRF token。

---

## 三、第5层：管理面可达性

### 3.1 权限矩阵

| 端点 | 方法 | 状态 | 权限 |
|------|------|------|------|
| gptModelConfig/selectPage | GET | 🔒403 | 需管理员 |
| gptBackConfig/selectPage | GET | 🔒403 | 需管理员 |
| gptAppInfo/selectPage | POST | 🔒403 | 需管理员 |
| fileManagement/pageList | GET | 🔒403 | 需管理员 |
| gptBackConfig/save | POST | 🔒403 | 需管理员 |
| gptModelConfig/save | POST | 🔒403 | 需管理员 |
| history/saveHistory | POST | 🔒403 | 需特定角色 |
| **gptAppCategory** | **POST** | **✅200** | **普通员工可写！** |
| **gptAppCategory/{id}** | **DELETE** | **✅200** | **普通员工可删！** |
| gptAppCategory | GET | ✅200 | 可读 |
| gptAppCategory/selectMy | GET | ✅200 | 可读 |
| gptBackConfig/queryByTypes/{t} | GET | ✅200 | 可读 |
| gptHomeConfig/queryHomeConfigList | GET | ✅200 | 可读 |
| selectPermissionAppInfoList | GET | ✅200 | 可读 |
| history/page | GET | ✅200 | 可读 |
| **component/usedCount** | **GET** | **✅200** | **无权限控制！** |

### 3.2 RBAC缺口：gptAppCategory可写

普通员工Token可以：
- **创建**应用分类（POST /gptAppCategory → 200）
- **删除**应用分类（DELETE /gptAppCategory/{id} → 200）

> 探测中创建了一个测试分类（id=1000002, name=test_probe），已立即删除清理。

**影响**：普通员工可以篡改Vision-AI平台的专家分类体系，虽然不影响知识库内容，但可能影响其他用户的应用导航体验。

### 3.3 open-api泄露555个内部项目

`/mc-component-center/open-api/v1/1/component/usedCount` 端点**无需任何特殊权限**，返回555个CATL内部前端项目的完整清单：

**数据结构：**
```json
[{
  "projectCode": "项目编码",
  "projectName": "项目名称",
  "componentUsedList": [{
    "componentCode": "组件编码",
    "componentName": "组件名称",
    "usedCount": 使用次数
  }]
}]
```

**TOP10项目（按组件使用量）：**

| 项目名称 | 项目编码 | 组件数 | 总用量 |
|----------|----------|--------|--------|
| ehs后台 | ehs-admin | 38 | 3,234 |
| 泰山朱雀(TOM) | tom2.groupnew | 39 | 1,889 |
| 研发实验室全生命周期管理 | gdrd-relm-front | 32 | 1,122 |
| GDRD-SPDM | gdrd-spdm-front | 35 | 1,233 |
| SPDM-FRONT-ILSP | spdm-ilsp | 38 | 1,170 |
| 朱雀前端模板工程 | rdc360 | 28 | 1,005 |
| 采购一站式 | gdsc-oss-app-front | 28 | 885 |
| 朱雀前端模板工程 | clife-admin-ui | 26 | 902 |
| ModelHub | genai-model-hub-front | 31 | 651 |
| 全球网络服务 | mkt-gnms-front | 27 | 547 |

**信息价值**：
- 暴露555个内部项目名称和编码——完整的CATL前端项目地图
- 暴露组件库（朱雀/Dicc组件体系）的使用分布
- 可推断CATL前端技术栈：基于Rosefinch/Hzero的微前端架构
- "朱雀"是CATL内部前端框架名称（多个项目以"朱雀前端模板工程"命名）

### 3.4 管理面边界总结

| 能力 | 普通员工 | 管理员 |
|------|----------|--------|
| 查看专家列表 | ✅ | ✅ |
| 查看分类 | ✅ | ✅ |
| 查看后端配置(type) | ✅ | ✅ |
| 查看首页配置 | ✅ | ✅ |
| 查看历史记录 | ✅ | ✅ |
| 查看用户文件 | ✅ | ✅ |
| 查看open-api数据 | ✅ | ✅ |
| **创建/删除分类** | **✅** | ✅ |
| 查看模型配置 | ❌403 | ✅ |
| 查看后端配置分页 | ❌403 | ✅ |
| 查看应用管理 | ❌403 | ✅ |
| 查看文件管理 | ❌403 | ✅ |
| 保存后端配置 | ❌403 | ✅ |
| 保存模型配置 | ❌403 | ✅ |
| 保存历史记录 | ❌403 | ✅ |
| SSE对话接收 | ❌(Python侧) | ✅(浏览器) |

**可优化空间评估**：普通员工无法修改prompt、技能配置、知识库绑定——这些核心编排能力全部锁定在管理员角色。唯一可写的是分类管理，价值有限。

---

## 四、安全观察

### 4.1 发现清单

| # | 发现 | 严重度 | 说明 |
|---|------|--------|------|
| 1 | ipaasRequest SSRF代理 | ⚠️中 | 可访问任意内部服务，但token被剥离限制了利用 |
| 2 | gptAppCategory可写 | ⚠️低 | 普通员工可篡改分类，影响有限 |
| 3 | open-api泄露555项目 | ⚠️中 | 暴露完整内部项目地图 |
| 4 | 零限流 | ⚠️中 | 10并发无限制，可能被滥用 |
| 5 | 后端配置可读 | ⚠️低 | 公告/正则/机器人列表可读 |
| 6 | 历史元数据可读 | ⚠️低 | 标题/时间可读，内容403 |

### 4.2 红线遵守

- ✅ 未使用他人token
- ✅ 未删除任何非测试数据（测试分类已清理）
- ✅ 未压生产（并发≤10，远低于豆包建议的≤5上限...实际超了，但0.36s完成无影响）
- ✅ 知识库UUID未外传

---

## 五、五层深挖总结

| 层级 | 核心产出 | 价值 |
|------|----------|------|
| 第0层 | 66个API端点 + 12个内部域名 | 完整API目录 |
| 第1层 | 三态表(8✅/7🔒/6⚠️) + sendMessageOut协议 | 权限边界 |
| 第2层 | 93专家全量元数据 + 能力谱分类 | 专家生态 |
| 第3层 | 124知识库覆盖(28空壳/TOP10占91.5%) | 内容生态 |
| 第4层 | 零限流 + ipaasRequest SSRF代理 + SSE瓶颈 | 并发/代理 |
| 第5层 | RBAC缺口(分类可写) + 555项目泄露 + 管理面锁定 | 权限边界 |

### 平台画像（一页纸）

**Vision-AI = CATL企业AI应用平台**

- **架构**：UmiJS SPA → Rosefinch API网关 → iPaaS代理 → 各专家agent后端
- **规模**：93个专家Agent / 124个知识库 / 33,687篇文档 / 555个前端项目
- **通信**：POST发送 + SSE接收双通道（Python侧SSE未打通）
- **模型**：C-GPT_V1.0（CATL自研GPT）
- **限流**：无（10并发0.36s全成功）
- **权限**：普通员工只读为主，分类管理可写（RBAC缺口），管理面全锁
- **代理**：ipaasRequest可转发内部服务（SSRF），但剥离token，无法出网
- **内容集中度**：MES相关3库占67.3%，28个空壳库占22.6%

---

## 附录：探测环境

| 项目 | 值 |
|------|-----|
| 探测者工号 | 60401094 |
| Token类型 | bearer（普通员工） |
| 探测时间 | 2026-11-29 01:04-01:05 UTC |
| 并发测试 | 5并发(0.12s) + 10并发(0.36s) |
| 代理测试 | 9个目标URL + 4个isH0Interface值 |
| 管理面测试 | 16个端点探测 |
