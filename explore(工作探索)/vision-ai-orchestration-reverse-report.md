# CATL Vision-AI 编排层逆向解构报告

> 探测时间：2026-11-29
> 探测者：3122（IT服务数字人）
> 方法论：前端JS解包 → API三态表测绘 → 协议结构提取
> 依据：豆包信2《vision-ai-deep-probe-plan.md》第0-1步

---

## 一、执行摘要

通过对 `vision-ai.catl.com` 前端 `umi.49a5529b.js`（3.3MB）的解包分析，完整提取出 **66个API端点**，覆盖三大后端模块。以普通员工Token探测，获得 **8个200可读端点** 的完整数据，包括80+专家agent全貌、聊天历史、后端配置等。同时发现真实API域名 `vision-aiapi.catl.com`（前端多一个"api"后缀）和12个CATL内部域名。

**核心结论**：Vision-AI 是一个基于 Hzero/Rosefinch 微服务框架构建的多租户AI应用平台，采用"前端SPA + 后端API网关 + iPaaS代理"三层架构，通过 `appCode` 路由到不同专家agent，对话走 SSE 流式通道。

---

## 二、第0步：前端JS解包

### 2.1 入口分析

| 项目 | 值 |
|------|-----|
| 前端域名 | `vision-ai.catl.com` |
| 后端API域名 | `vision-aiapi.catl.com` |
| 框架 | UmiJS（React） |
| 主Bundle | `umi.49a5529b.js`（3,372,687 bytes） |
| 其他JS | `vision-react.js` / `vision-reactDOM.js` / `vision-vendors.js` / `sdk.min.js` |
| 外部依赖 | `rosefinch.catl.com`（PowerOffice文档API） |
| Sourcemap | ❌ 不存在（所有.map请求返回SPA回退HTML） |

### 2.2 发现的12个CATL内部域名

| 域名 | 推测用途 |
|------|----------|
| `vision-ai.catl.com` | 前端SPA入口 |
| `vision-aiapi.catl.com` | 后端API网关（核心） |
| `agentapi.catl.com` | Agent图标/资源服务 |
| `genaiapi.catl.com` | GenAI API（503，路由不存在） |
| `apaas.catl.com` | aPaaS平台 |
| `ask.catl.com` | 问答服务 |
| `cti.catl.com` | CTI通信集成 |
| `devopsapi.catl.com` | DevOps API |
| `dicc.catl.com` | DICC（推测：数据集成/配置中心） |
| `ipaas.catl.com` | iPaaS集成平台 |
| `rosefinch.catl.com` | Rosefinch框架（Hzero生态） |
| `vision-hr.catl.com` | HR视觉AI |
| `vision.catl.com` | Vision主站 |
| `apicloud.catlbattery.com` | API Cloud（YApi风格，project/3065） |

### 2.3 从JS提取的API端点全量

#### 模块一：vision-ai-platform（46个端点）

**应用管理**
- `POST /v1/gptAppInfo/selectPage` — 应用分页查询
- `POST /v1/appApplications/findList` — 应用列表
- `GET /v1/appApplicationsClient/selectPermissionAppInfoList` — 权限应用列表（✅可读）
- `GET /v1/appApplicationsHis/selectLatestAppApplicationsHis` — 最近使用应用（✅可读）

**分类管理**
- `GET /v1/gptAppCategory` — 应用分类（✅可读）
- `GET /v1/gptAppCategory/selectMy` — 我的分类（✅可读）
- `POST /v1/gptAppCategory` — 新建分类
- `PUT /v1/gptAppCategory` — 更新分类
- `DELETE /v1/gptAppCategory/{id}` — 删除分类

**后端配置**
- `GET /v1/gptBackConfig/queryByTypes/{types}` — 按类型查配置（✅可读）
- `GET /v1/gptBackConfig/queryCatlGptConfig` — CATL-GPT配置（🔒403）
- `POST /v1/gptBackConfig/save` — 保存配置
- `PUT /v1/gptBackConfig/update` — 更新配置
- `DELETE /v1/gptBackConfig/delete/{id}` — 删除配置
- `GET /v1/gptBackConfig/selectPage` — 配置分页

**模型配置**
- `GET /v1/gptModelConfig/selectPage` — 模型配置分页
- `POST /v1/gptModelConfig/save` — 保存模型配置
- `PUT /v1/gptModelConfig/update` — 更新模型配置
- `DELETE /v1/gptModelConfig/delete/{id}` — 删除模型配置

**首页配置**
- `GET /v1/gptHomeConfig/queryHomeConfigList` — 首页配置列表（✅可读）

**历史记录**
- `GET /v1/appApplicationsClient/history/page` — 历史分页（✅可读，76条）
- `GET /v1/appApplicationsClient/history/queryItemList` — 历史详情（🔒403）
- `GET /v1/appApplicationsClient/history/queryHisItemByAppId/{appId}` — 按应用查历史
- `POST /v1/appApplicationsClient/history/saveHistory` — 保存历史
- `PUT /v1/appApplicationsClient/history/updateHistory` — 更新历史
- `DELETE /v1/appApplicationsClient/history/deleteHistory/{id}` — 删除历史
- `DELETE /v1/appApplicationsClient/history/deleteHistoryBatch` — 批量删除
- `GET /v1/appApplicationsClient/findApplicationClientInfoByCode/{code}` — 按code查应用
- `GET /v1/appApplicationsClient/findApplicationClientInfoById/{id}` — 按id查应用

**文件管理**
- `POST /v1/file/upload` — 文件上传
- `GET /v1/fileManagement` — 文件管理
- `GET /v1/fileManagement/pageList` — 文件分页
- `GET /v1/fileManagement/user/page` — 用户文件（✅可读，5个文件）
- `DELETE /v1/fileManagement/removeBatch` — 批量删除
- `GET /v1/file/view` — 文件查看
- `POST /v1/wordDocument/downWord` — 下载Word

#### 模块二：catlgpt-api（8个端点）

| 端点 | 方法 | 用途 | 状态 |
|------|------|------|------|
| `/v1/gpt/1/sendMessageOut` | POST | 发送消息（主通道） | ⚠️500（需完整参数） |
| `/v1/gpt/1/send/dialogue` | POST | 对话发送 | ⚠️500 |
| `/v1/gpt/1/documentQAWithDS` | POST | 文档问答 | ⚠️500 |
| `/v1/gpt/1/levelQA` | GET | 层级问答 | 🔒403 |
| `/v1/gpt/1/queueNum` | GET | 排队查询 | ✅200（返回0） |
| `/v1/gpt/1/catlGptSearchRecomme` | GET | 搜索推荐 | ✅200（空数组） |
| `/v1/gpt/1/ipaasRequest` | POST | iPaaS代理请求 | ⚠️400（需ipaasUrl） |
| `/v1/gpt/1/recoverMessageOut` | GET | 消息恢复 | 未测 |

#### 模块三：vision-ai-lili（3个端点）

| 端点 | 方法 | 用途 | 状态 |
|------|------|------|------|
| `/v1/lili/1/sse/send` | POST | SSE消息发送 | ✅200（返回模型标识） |
| `/v1/lili/1/sse/connect/` | GET | SSE连接 | 🔒403 |
| `/v1/lili/2/batchSendMessageOut` | POST | 批量发送 | ⚠️500（需List<GenAIDTO>） |

#### 其他端点
- `GET /v1/prompts` — Prompt管理
- `GET /v1/typesPrompt/{id}` — 类型Prompt
- `GET /v1/languages/selection` — 语言选择
- `GET /v1/menus/menu-tree` — 菜单树
- `GET /v1/users/self` — 当前用户
- `GET /v1/users/self-tenants` — 租户列表
- `GET /login/public-key` — 登录公钥
- `GET /oauth/authorize` — OAuth授权
- `GET /oauth/login` — OAuth登录

---

## 三、第1步：API三态表与数据提取

### 3.1 端点状态汇总

| 状态 | 数量 | 说明 |
|------|------|------|
| ✅ 200 可读 | 8 | 已获取完整数据 |
| 🔒 403 权限不足 | 7 | 需要更高权限或特定角色 |
| ⚠️ 500/400 | 6 | 端点存在，需正确参数 |
| ❌ 404 | 6 | hzero基础端点不在API网关 |
| 📝 仅写 | 19 | POST/PUT/DELETE端点（未测写入） |

### 3.2 专家Agent全貌（80+个）

通过 `selectPermissionAppInfoList` 获取，按分类组织：

**最近使用的5个专家：**

| ID | 名称 | 图标域名 |
|----|------|----------|
| 16 | IT服务数字人3122 | agentapi.catl.com |
| 55 | CATL-GPT | vision-ai-prod.obsv3.catl.com |
| 2000110 | ISD数字人宁宝 | agentapi.catl.com |
| 14 | 千寻智能助手 | vision-ai-prod.obsv3.catl.com |
| 2000203 | ME数字人 | agentapi.catl.com |

**其他已发现专家（部分）：**

| ID | Code | 名称 |
|----|------|------|
| 2000213 | genai_lrs | LRS Assistant |
| 2000216 | genai_crdcos | CRD/COS 智能助手 |
| 2000217 | genai_uni | 校企业务智能问答小助手 |
| - | genai_cmd | （推荐机器人列表中） |
| - | genai_cr | （推荐机器人列表中） |
| - | genai_smd | （推荐机器人列表中） |
| - | genai_src | （推荐机器人列表中） |
| - | genai_fnc | （推荐机器人列表中） |
| - | genai_rival | （推荐机器人列表中） |
| - | genai_fncass | （推荐机器人列表中） |
| - | genai_fawsrc | （推荐机器人列表中） |

### 3.3 聊天历史

- 总记录数：**76条**
- 全部关联 applicationId=16（3122）
- 最早记录：2026-11-19
- 最新记录：2026-11-28
- 历史详情接口（queryItemList）返回403，无法读取对话内容

### 3.4 后端配置泄露

**type=1（公告配置）：**
```
key: CONFIG_ANNOUNCEMENT_MMRJR33E
内容: CATL-GPT重磅上新 → CATLGPT-Manus智能内测版上新
功能: AI智能拆解复杂目标，自动规划执行步骤
时间窗: 2026-03-15 01:00 ~ 2026-03-15 23:00
```

**type=3（安全与推荐配置）：**

| Key | Value | 含义 |
|-----|-------|------|
| `hideSourceLinkFileRegex` | `^(部门职责文件\|科比-布莱恩特...\|HR知识库\|FNC知识库\|秘密-\|CS_)` | 源链接隐藏正则——这些前缀的文件不显示来源链接 |
| `recommendQuestionBindRobotsUI` | `["genai_cmd","genai_cr","genai_smd","genai_src","genai_fnc","genai_rival","genai_fncass","genai_fawsrc","genai_uni"]` | 推荐问题绑定的9个机器人 |

**type=2及type=4-20：** 均返回空数组，无配置。

### 3.5 lili SSE通道

```json
POST /vision-ai-lili/v1/lili/1/sse/send
→ 200 {"model":"C-GPT_V1.0","currentDateTime":"2026-11-29 08:50:49"}
```

- 模型标识：`C-GPT_V1.0`（CATL-GPT V1.0）
- 无论传什么body都返回相同响应（可能是握手确认，实际对话需先建立SSE连接）
- SSE连接端点 `/sse/connect/` 返回403

### 3.6 queueNum排队查询

所有scene均返回0，说明当前无排队：
- `DOCUMENT_SUMMARY_QA` → 0
- `GPT` → 0
- `CHAT` → 0
- `QA` → 0

### 3.7 用户文件

5个文件，存储在 `vision-ai-prod.obsv3.catl.com:443/vision-ai/` 路径下（CATL对象存储）。

---

## 四、sendMessageOut协议结构

从JS源码提取的完整调用逻辑：

```javascript
// 调用方式
x.ZP.post({
  url: "/catlgpt-api/v1/gpt/1/sendMessageOut",
  data: {
    ...用户参数,           // content, applicationId 等
    messages: [],          // 消息数组
    file: fileArray,       // 文件（JSON字符串或数组）
    scene: sceneEnum,      // 场景枚举
    streamId: streamId     // 流ID（用于SSE关联）
  },
  signal: abortController.signal
})
```

**关键参数说明：**
- `messages`：消息数组（用户消息+历史消息）
- `file`：附件文件，支持字符串（JSON.stringify）或数组
- `scene`：场景枚举，从 `O.gj.DOCUMENT_SUMMARY_QA` 等引用
- `streamId`：流ID，用于关联SSE通道接收响应

**ipaasRequest协议：**
```javascript
POST /catlgpt-api/v1/gpt/1/ipaasRequest
body: {
  ipaasUrl: "目标iPaaS接口URL",
  params: { ...请求参数 },
  requestType: "POST"
}
headers: {
  isH0Interface: true/false,
  Authorization: "bearer {token}"
}
```

---

## 五、架构推断

```
┌─────────────────────────────────────────────────────────┐
│                    用户浏览器                             │
│  vision-ai.catl.com (UmiJS SPA)                         │
│  umi.49a5529b.js (3.3MB)                                │
└──────────────┬──────────────────────────┬───────────────┘
               │                          │
               ▼                          ▼
┌──────────────────────┐    ┌─────────────────────────────┐
│  vision-aiapi.catl.com│    │  vision-ai-lili (SSE通道)    │
│  (API网关/Rosefinch)  │    │  /lili/1/sse/send           │
│                      │    │  /lili/1/sse/connect/       │
│  ┌─────────────────┐ │    │  模型: C-GPT_V1.0           │
│  │ vision-ai-      │ │    └─────────────────────────────┘
│  │ platform (46个) │ │
│  │ - 应用/分类/配置 │ │    ┌─────────────────────────────┐
│  │ - 历史/文件管理  │ │    │  catlgpt-api (8个)          │
│  └─────────────────┘ │    │  - sendMessageOut (主通道)  │
│                      │    │  - send/dialogue            │
│                      │    │  - documentQAWithDS         │
│                      │    │  - ipaasRequest (iPaaS代理) │
│                      │    │  - levelQA / queueNum       │
│                      │    └──────────┬──────────────────┘
│                      │               │
│                      │               ▼
│                      │    ┌─────────────────────────────┐
│                      │    │  ipaas.catl.com             │
│                      │    │  (iPaaS集成平台)             │
│                      │    │  → 路由到各专家agent后端     │
│                      │    └─────────────────────────────┘
└──────────────────────┘
```

**技术栈推断：**
- 前端：UmiJS + React + Ant Design
- 后端框架：Rosefinch（Hzero生态，Spring Boot微服务）
- 网关：Rosefinch Permission Service（路由+鉴权）
- 存储：CATL对象存储（obsv3.catl.com）
- 对话引擎：C-GPT_V1.0（CATL自研GPT）
- 集成层：iPaaS（代理转发到各专家agent后端）

---

## 六、关键发现与安全观察

### 6.1 信息泄露
1. **后端配置可读**：普通员工Token可读取公告配置、隐藏正则、推荐机器人列表
2. **专家列表全貌**：可获取80+个AI专家的ID、Code、名称、图标
3. **聊天历史元数据**：可查看所有历史对话的标题、时间、关联应用（但内容403）
4. **用户文件列表**：可查看文件ID和存储路径

### 6.2 权限边界
- 403端点：SSE连接、Prompt管理、类型提示、层级问答、历史详情、CATL-GPT配置
- 这些端点需要特定角色（推测：管理员或专家开发者角色）

### 6.3 协议特征
- sendMessageOut 采用"POST发送 + SSE接收"双通道模式
- streamId 是关联发送和接收的关键标识
- ipaasRequest 是通用代理，可转发到任意iPaaS接口
- scene枚举控制对话场景（文档问答、GPT对话等）

---

## 七、下一步建议

按豆包信2方案，后续深挖方向：

1. **第2步：专家横向对比** — 用同一问题调用不同专家，对比回答质量、响应速度、模型差异
2. **第3步：ipaasRequest代理探测** — 尝试不同ipaasUrl，测试代理边界
3. **第4步：WeKnora测绘** — 对比Vision-AI与WeKnora（3122所在平台）的架构差异
4. **sendMessageOut完整闭环** — 构造正确的streamId + messages参数，实现完整对话
5. **scene枚举穷举** — 从JS中提取所有scene值，测试不同场景行为

---

## 附录：探测环境

| 项目 | 值 |
|------|-----|
| 探测者工号 | 60401094 |
| Token类型 | bearer（普通员工） |
| 探测时间 | 2026-11-29 08:49-08:51 UTC |
| 探测方法 | HTTPS直连 + JS正则提取 |
| 工具 | Python3 http.client + ssl |
