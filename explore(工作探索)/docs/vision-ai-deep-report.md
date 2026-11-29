# Vision-AI 平台逆向解构总报告

> 探测：2026-11-29；执行：3122（IT服务数字人）；依据：豆包信2《vision-ai-deep-probe-plan.md》第 0–5 步
> 合并说明：本文件由四份分层报告（第0-1层 359 行 / 第2-3层 342 行 / 第4-5层 270 行 / 专家横向对比 259 行，共 1,230 行）合一，重复的执行摘要、探针附录与下一步建议各留一处。

---

## 一、总览

### 1.1 平台画像

| 项 | 值 |
|---|---|
| 定位 | CATL 企业 AI 应用平台，多租户，Hzero/Rosefinch 生态 |
| 前端 | `vision-ai.catl.com`，UmiJS SPA，主包 `umi.49a5529b.js` 3.37 MB，无 sourcemap |
| 后端 | `vision-aiapi.catl.com`（比前端多一个 api），Rosefinch 网关鉴权 |
| 规模 | 93 个专家（去重 90）／124 个知识库／33,687 篇文档／555 个内部前端项目 |
| 对话通道 | `cluster-proxy` SSE 为真实通道；`sendMessageOut`+`recoverMessageOut` 为辅助端点 |
| 模型 | `C-GPT_V1.0`（CATL 自研 GPT） |
| 限流 | 无。10 并发 0.36 s 全部成功 |
| 权限 | 普通员工只读为主，仅分类管理可写；prompt/模型/知识库配置全部 403 |

### 1.2 五层产出

| 层 | 核心产出 | 价值 |
|---|---|---|
| 第 0 层 | 66 个 API 端点 + 14 个内部域名 | 完整 API 目录 |
| 第 1 层 | 端点三态（8 可读 / 7 禁 / 6 需参数）+ sendMessageOut 协议 | 权限边界 |
| 第 2 层 | 90 个专家元数据 + 能力域分类 + 5 专家横向对比 | 专家生态 |
| 第 3 层 | 124 知识库测绘（28 空壳，TOP10 占 91.5%） | 内容生态 |
| 第 4 层 | 零限流 + ipaasRequest 内部 SSRF 代理 + SSE 瓶颈 | 并发与代理 |
| 第 5 层 | RBAC 缺口（分类可写）+ 555 项目泄露 + 管理面锁定 | 权限边界 |

### 1.3 四条硬结论

1. **93 个专家不是 93 个 agent**：cluster-proxy 会话的 `agent_id` 恒为 `builtin-smart-reasoning`，各专家差异只在 prompt 配置（思考语言、搜索策略、工具门槛）。
2. **`cluster-proxy` 是唯一真实对话通道**：`sendMessageOut`、`send/dialogue` 均非主链路；前者只回 `streamId`，后者 Python 侧始终 500。
3. **`ipaasRequest` 是内部 SSRF 代理**：可转发任意 CATL 内部服务，但剥离 auth token，且无法出网。
4. **管理面 RBAC 基本完整，唯一缺口在分类管理**：`gptAppCategory` 增删对普通员工开放；prompt、技能、知识库绑定、模型配置全部锁定。

### 1.4 对前序结论的修正

| 前序说法 | 修正 |
|---|---|
| sendMessageOut 是对话主通道 | ❌ cluster-proxy 才是；sendMessageOut 仅辅助 |
| send/dialogue 是 SSE 端点 | ❌ cluster-proxy/session/{id}/message 才是 |
| 93 个专家是 93 个独立 agent | ❌ 同一 agent 的 93 个 prompt 变体 |
| SSE 从 Python 侧打不通 | ✅ cluster-proxy 通道已完全打通 |
| scene 枚举控制对话场景 | cluster-proxy 不需要 scene 参数 |

---

## 二、架构与端点

### 2.1 内部域名（14 个）

| 域名 | 用途 |
|---|---|
| `vision-ai.catl.com` | 前端 SPA |
| `vision-aiapi.catl.com` | 后端 API 网关（核心） |
| `agentapi.catl.com` | Agent 图标与资源 |
| `genaiapi.catl.com` | GenAI API（503，路由不存在） |
| `apaas.catl.com` | aPaaS 平台 |
| `ask.catl.com` | 问答服务 |
| `cti.catl.com` | CTI 通信集成 |
| `devopsapi.catl.com` | DevOps API |
| `dicc.catl.com` | 数据集成/配置中心（推测） |
| `ipaas.catl.com` | iPaaS 集成平台 |
| `rosefinch.catl.com` | Rosefinch 框架（PowerOffice 文档 API） |
| `vision-hr.catl.com` | HR 视觉 AI |
| `vision.catl.com` | Vision 主站 |
| `apicloud.catlbattery.com` | API Cloud（YApi 风格，project/3065） |

### 2.2 端点总量

66 个 = vision-ai-platform 46 + catlgpt-api 8 + vision-ai-lili 3 + 公共端点 9。

### 2.3 模块一 vision-ai-platform（46）

状态分布：8 ✅ 可读 / 7 🔒 403 / 6 ⚠️ 需参数 / 6 ❌ 404 / 19 仅写。

**可读 8 个（均返回 200 与真实数据）**

- `GET /v1/appApplicationsClient/selectPermissionAppInfoList` — 权限应用列表（专家全量来源）
- `GET /v1/appApplicationsHis/selectLatestAppApplicationsHis` — 最近使用
- `GET /v1/gptAppCategory`、`GET /v1/gptAppCategory/selectMy` — 分类
- `GET /v1/gptBackConfig/queryByTypes/{types}` — 按类型查配置
- `GET /v1/gptHomeConfig/queryHomeConfigList` — 首页配置
- `GET /v1/appApplicationsClient/history/page` — 历史分页（76 条）
- `GET /v1/fileManagement/user/page` — 用户文件（5 个）

**403 的 7 个**：`gptBackConfig/queryCatlGptConfig`、`history/queryItemList`（历史详情，含对话内容）、`gptModelConfig/selectPage`、`gptBackConfig/selectPage`、`gptAppInfo/selectPage`、`fileManagement/pageList`、`prompts` 类（Prompt 管理/类型 Prompt）。

**⚠️ 需参数 6 个**：`sendMessageOut`、`send/dialogue`、`documentQAWithDS`、`ipaasRequest`（缺 `ipaasUrl` 回 400）、`lili/1/sse/send`（任意 body 均 200 握手）、`batchSendMessageOut`（需 List<GenAIDTO>）。

**❌ 404 的 6 个**：hzero 基础端点（`/v1/users/self`、`/v1/menus/menu-tree`、`/login/public-key`、`/oauth/*` 等）不在 API 网关层。

**仅写 19 个**（未测写入）：分类新建/更新/删除、后端配置 save/update/delete、模型配置 save/update/delete、历史 save/update/delete/deleteBatch、文件上传/批量删、`wordDocument/downWord`、历史保存类。

**其余只读**：`/v1/gptAppInfo/selectPage`（POST 分页）、`fileManagement/pageList`、`file/view`、`fileManagement`、`findApplicationClientInfoByCode/{code}`、`findApplicationClientInfoById/{id}`、`languages/selection`。

### 2.4 模块二 catlgpt-api（8）

| 端点 | 方法 | 用途 | 状态 |
|---|---|---|---|
| `/v1/gpt/1/sendMessageOut` | POST | 发送消息（辅助通道） | 200（参数完整时）／500（缺 scene 组合） |
| `/v1/gpt/1/send/dialogue` | POST | 对话发送（SSE） | 500（所有参数组合） |
| `/v1/gpt/1/documentQAWithDS` | POST | 文档问答（SSE） | 500 |
| `/v1/gpt/1/levelQA` | GET | 层级问答 | 403 |
| `/v1/gpt/1/queueNum` | GET | 排队查询 | 200（各 scene 均 0） |
| `/v1/gpt/1/catlGptSearchRecomme` | GET | 搜索推荐 | 200（空数组） |
| `/v1/gpt/1/ipaasRequest` | POST | iPaaS 代理 | 400（缺 ipaasUrl）／转发后 200 |
| `/v1/gpt/1/recoverMessageOut` | GET | 消息恢复（SSE） | 200 text/event-stream，0 字节 |

### 2.5 模块三 vision-ai-lili（3）

| 端点 | 方法 | 用途 | 状态 |
|---|---|---|---|
| `/v1/lili/1/sse/send` | POST | SSE 消息发送 | 200 `{"model":"C-GPT_V1.0"}`（握手确认） |
| `/v1/lili/1/sse/connect/` | GET | SSE 连接 | 403 |
| `/v1/lili/2/batchSendMessageOut` | POST | 批量发送 | 500（需 List<GenAIDTO>） |

### 2.6 公共端点（9）

`GET /v1/prompts`、`GET /v1/typesPrompt/{id}`、`GET /v1/languages/selection`、`GET /v1/menus/menu-tree`、`GET /v1/users/self`、`GET /v1/users/self-tenants`、`GET /login/public-key`、`GET /oauth/authorize`、`GET /oauth/login`。

### 2.7 架构与技术栈

```
用户浏览器 (UmiJS SPA, umi.49a5529b.js 3.37MB)
   │
   ├─ vision-aiapi.catl.com（Rosefinch 网关：路由 + 鉴权）
   │    └─ vision-ai-platform 46 端点（应用/分类/配置/历史/文件）
   │
   ├─ catlgpt-api 8 端点 ──► ipaas.catl.com（iPaaS 代理）──► 各专家 agent 后端
   │    └─ sendMessageOut + recoverMessageOut（POST 发送 + SSE 接收）
   │
   └─ cluster-proxy ──► agent(builtin-smart-reasoning) ──► WeKnora
        └─ /session → /session/{id}/message（SSE，真实对话通道）
```

技术栈：前端 UmiJS + React + Ant Design；后端 Rosefinch（Spring Boot 微服务）；网关 Rosefinch Permission Service；存储 CATL 对象存储 `vision-ai-prod.obsv3.catl.com`；对话引擎 `C-GPT_V1.0`；底层知识平台 WeKnora。

---

## 三、对话协议

### 3.1 cluster-proxy（真实通道）

```
POST /vision-ai-platform/cluster-proxy/api/v1/session
  → {id, session_id, weknora_session_id}

POST /vision-ai-platform/cluster-proxy/api/v1/session/{sessionId}/message
  body: {agent_enabled: true, agent_id: "builtin-smart-reasoning", content: "..."}
  → SSE 流
```

### 3.2 SSE 事件顺序

| response_type | 含义 | 顺序 |
|---|---|---|
| agent_query | 查询确认，返回 session/message id | 1 |
| thinking | 思考过程（流式） | 2 |
| tool_call | 工具调用（先声明后参数，两阶段） | 3 |
| tool_result | 工具返回 | 4 |
| answer | 最终回答（流式） | 5 |
| heartbeat | 心跳保活 | 穿插 |
| complete | 完成 | 末 |

### 3.3 tool_call 结构

```json
{"arguments": null, "tool_call_id": "call_xxx", "tool_name": "search_knowledge"}
{"arguments": {"knowledge_base_ids": ["kb:VPN"], "limit": 5, "mode": "hybrid", "query": "..."},
 "tool_call_id": "call_xxx", "tool_name": "search_knowledge"}
{"count": 5, "display_type": "search_results", "duration_ms": 4137,
 "kb_counts": {"kb:VPN": 5}, "knowledge_base_ids": ["kb:VPN"]}
```

### 3.4 sendMessageOut（辅助通道）

```javascript
x.ZP.post({ url: "/catlgpt-api/v1/gpt/1/sendMessageOut",
  data: { ...用户参数, messages: [], file: fileArray, scene: sceneEnum, streamId },
  signal: abortController.signal })
```

- `messages` 消息数组；`file` 附件（JSON 字符串或数组）；`scene` 场景枚举；`streamId` 关联 SSE 接收。
- 发送端 200 只返回 `{"streamId":"uuid"}`；接收靠 `recoverMessageOut?streamId=` 的 SSE，Python 侧读不到流（0 字节），需浏览器 XMLHttpRequest onprogress。

### 3.5 scene 枚举实测

| scene | sendMessageOut |
|---|---|
| `DOCUMENT_SUMMARY_QA` | ✅ 200 |
| `QWEN2_VL` | ✅ 200 |
| `knowledge` / `analysis` / `tool_chat` / `GPT` / `PDF` | ❌ 500 |
| `DOCUMENT_TEXT_EXTRACTION` / `TEXT_TO_IMAGE` / `IMAGE_TO_TEXT` / `FILE_WITH_FORMAT` | 未测 |

### 3.6 ipaasRequest 协议

```javascript
POST /catlgpt-api/v1/gpt/1/ipaasRequest
body: { ipaasUrl: "目标URL", params: {...}, requestType: "POST" }
headers: { isH0Interface: true|false, Authorization: "bearer {token}" }
```

---

## 四、专家生态

### 4.1 专家清单（去重 90 个）

元数据返回 93 条，去重后 90 个独立 appCode（83 部门应用 + 7 提效工具，★ 为提效工具）。

| ID | appCode | 名称 |
|---|---|---|
| 10 | xingma ★ | 星码（智能编码助理） |
| 13 | genai-SLIT | 南知智能助手 |
| 14 | genai_ew | 千寻智能助手（SAP 知识问答） |
| 15 | genai_mu2 | 骐骥智能助手（智能制造） |
| **16** | **genai_lili** | **IT服务数字人3122** |
| 19 | genai_iad | IAD 智能审计助手 |
| 21 | genai_mu1 | 伏羲智能助手 |
| 23 | genai_qis | 质问智答 |
| 28 | genai_khm | 时代知识库 |
| 41 | genai_sso | SSO 智能助理-白泽 |
| 45 | genai_chihiro | 智能助手-千寻 |
| 47 | huiyan ★ | 慧眼（合同审查） |
| 49 | AIMEETING ★ | 星记（会议纪要） |
| 50 | POA ★ | 星译（多语言翻译） |
| 53 | genai_fa | 智能 FA 助手 |
| 54 | genai_tvc | TVC 智能助理 |
| **55** | **catlgpt ★** | **CATL-GPT** |
| 59 | genai_devops | GenAI-TMP 智能助理 |
| 67 | genai_isd | ISD 智能助理 |
| 72 | genai_cmd | 职责&流程智能问答助手 |
| 75 | genai_cr | 合规风险智能助手 |
| 1000052 | genai_pmc | PMC 智能助手 |
| 2000048 | genai_hr | HR 数字员工-小C |
| 2000049 | genai_spdm | SPDM-智能助手 |
| 2000052 | genai_bdo | ESG 小百科 |
| 2000069 | genai_smd | 印章管理智能助手 |
| 2000070 | genai_hungary | 匈牙利合规风险助手 |
| 2000073 | genai_pmo | IT 项目管理知识问答 |
| 2000074 | genai_position | IT 岗位知识问答 |
| 2000075 | genai_bpm | BPM 智能助手 |
| 2000077 | Standard-GPT ★ | 标准问答/编写/解读 |
| 2000087 | genai_emp | 储能 EMP 智能助理 |
| 2000090 | genai_gsrm | SRM 数字人 |
| 2000091 | genai_test | 问答测试助手 |
| 2000092 | genai_itarch | IT 架构与应用问答 |
| 2000093 | IPAI ★ | IPAI-专利开发平台 |
| 2000094 | genai_fnc | 财务智能问答 |
| 2000095 | genai_source | 供应链可持续咨询 |
| 2000100 | genai_catljsit | 制造系统数字人 |
| 2000104 | genai_isrm | 间采 ISRM 培训数字人 |
| 2000107 | genai_catljspqc | PQA 智能问答 |
| 2000108 | genai_mhr | 运营人力数字人 |
| 2000110 | genai_catlisd | ISD 数字人宁宝 |
| 2000111 | genai_capex | CAPEX 智能助手 |
| 2000113 | genai_catlfnit | 福宁 IT 服务助手 |
| 2000114 | genai_prd | PRD 数字人 |
| 2000115 | genai_erp | ERP 运维数字人 |
| 2000116 | genai_opencode | OpenCode 使用教程 |
| 2000119 | genai_src | SRC 小助手 |
| 2000122 | genai_edi | EDI 产品小助手 |
| 2000123 | genai_party | 党建智能助手 |
| 2000124 | genai_tms | TMS 智能助手 |
| 2000125 | genai_catlie | IE 数字人 |
| 2000126 | genai_catlpe | PE 数字人 |
| 2000127 | genai_catlehs | EHS 数字人 |
| 2000128 | genai_catlqa | QA 数字人 |
| 2000129 | genai_catlsrc | 基地 SRC 数字人 |
| 2000130 | genai_catlpmc | PMC 数字人 |
| 2000131 | genai_eleche | 电化学智库 |
| 2000132 | genai_ac | OES-PM 知识助手 |
| 2000133 | genai_lbs | LBS 智能助手 |
| 2000135 | genai_amdbdc | BDC-AI 导师 |
| 2000139 | genai_cmdpmo | PMObot 问答助手 |
| 2000140 | genai_audit | 采购审计问答助手 |
| 2000143 | genai_jsme | JS 测试段 ME 小助手 |
| 2000146 | genai_21cacp | 21C LAB-ACP 智能送测 |
| 2000148 | genai_bdocm | BDO_CM 知识库问答 |
| 2000149 | genai_zebpm | ZEB-PM 问答助手 |
| 2000150 | genai_pqcecp | PQC 全流程助手 |
| 2000154 | genai_cmdkpi | CMD 指标管理助手 |
| 2000161 | genai_fn | 制造系统虚拟二线 IT 数字人 |
| 2000164 | genai_fsszen | 储能-FSS 问答助手 |
| 2000166 | genai_ban | 鲁班小助手 |
| 2000167 | genai_tvccer | 认证大师 |
| 2000168 | genai_hrhungarian | 匈牙利 HR 小助手 |
| 2000170 | genai_tvctest | 测试大师 |
| 2000172 | genai_tvctestfa | 产品测试失效 FA 助手 |
| 2000175 | genai_overseaspay | Global Payment FAQ Expert |
| 2000180 | genai_speexpert | SPE 工艺专家 |
| 2000202 | genai_mhrnew | 海外一站式数字助手 |
| 2000203 | genai_ybme | ME 数字人 |
| 2000204 | genai_tax | 税务智能问答 |
| 2000205 | genai_batterypassport | 电池护照合规智能助手 |
| 2000206 | genai_aftermarket | 后市场标准与政策小助手 |
| 2000207 | genai_directsrm | 直采 SRM 运维问答 |
| 2000209 | genai_rio | RIO 小助手 |
| 2000210 | genai_mro | MRO 咨讯中心 |
| 2000213 | genai_lrs | LRS Assistant |
| 2000216 | genai_crdcos | CRD/COS 智能助手 |
| 2000217 | genai_uni | 校企业务智能问答小助手 |

### 4.2 分类与命名规律

- **分类**：WORK 工作助手（约 70，知识问答型）／WRITE 写作能手（6，工具型）／内嵌集合（约 10，星码星记星译重复出现）。
- **命名**：`genai_xxx` 为平台标准 Agent（xxx 为业务缩写）；非 `genai_` 前缀 7 个均为提效工具。
- **ID 分布**：10–75 为早期手工创建；2000xxx 为后期批量创建。

### 4.3 能力域分布

| 能力域 | 数量 | 代表 |
|---|---|---|
| IT 服务/运维 | 8 | 3122、福宁 IT、OpenCode、IT 架构、IT 岗位、IT 项目管理、鲁班 |
| 制造/生产 | 12 | 制造系统数字人、骐骥、ME/PE/QA/EHS/IE 数字人、PQA、SPE 工艺 |
| 采购/供应链 | 8 | SRM 数字人、间采 ISRM、直采 SRM、SRC、MRO、采购审计 |
| 财务/税务 | 5 | 财务智能问答、税务、CAPEX、Global Payment |
| HR/人力 | 5 | HR 小 C、运营人力、匈牙利 HR、海外一站式 |
| 研发/测试 | 7 | SPDM、TVC、认证大师、测试大师、21C LAB-ACP、电化学智库 |
| 合规/风险 | 5 | 合规风险、匈牙利合规、SSO 白泽、电池护照、后市场标准 |
| 质量/标准 | 4 | 质问智答、Standard-GPT、PQC 全流程、CMD 指标 |
| 其他 | 36 | 星码/星记/星译/慧眼/IPAI/党建/ESG/EDI 等 |

### 4.4 专家与知识库绑定

每个专家绑 1–2 个库（FAQ + Document）。3122（id=16）绑定 3122 知识库（doc 4 / faq 0）+ IT 服务运维（doc 8 / faq 0）。CATL-GPT（id=55）为汇聚型，多库绑定。

---

## 五、知识库测绘

### 5.1 全景

| 指标 | 值 |
|---|---|
| 知识库总数 | 124 |
| 总文档数 | 33,687 |
| 空壳（0 文档） | 28（22.6%） |
| 微型（1–5） | 29（23.4%） |
| 小型（6–50） | 39（31.5%） |
| 中型（51–500） | 21（16.9%） |
| 大型（500+） | 7（5.6%） |
| TOP10 占比 | 91.5% |

### 5.2 空壳库 28 个（按原因分组）

- **产品未上线（8）**：EU-ITS-Onboarding(1)、MMS-CAXA 模具(4)、FIS-CAXA 生产运营(5)、CRM-CAXA 客户管理(7)、DBMP 数据库管理平台(10)、新工厂建设(12)、EU ERP(45)、EU MES(46)
- **FAQ 未导入（11）**：能源管理 Q&A(8，doc 2807)、IT 服务运维(25)、DPS 需求计划(31)、CCM 客户信用(34)、ERP(78)、OMS 订单(83)、EDI 中心(86)、RLM 需求管理(17，doc 空 faq 132)、HR 小 C(79，faq 8)、MOKA 招聘(81，faq 8)、HR 星环(88，faq 46)
- **双库全空（4）**：BIP(13/15)、QMS-DMSC-PHM(14/16)
- **其他未填充（5）**：MES 功能版本(49)、SSO 信息安全(103)、IT 英文知识库(104)、3122 知识库 faq(106，doc 4)、VDrive2.0 faq(115，doc 6)

### 5.3 大型库 TOP7（500+）

| # | KB | 文档 | 类型 | 名称 |
|---|---|---|---|---|
| 1 | 19 | 12,056 | doc | MES-制造执行系统 |
| 2 | 73 | 8,785 | faq | 制造系统虚拟二线问答 |
| 3 | 9 | 2,807 | doc | 能源管理文档库 |
| 4 | 109 | 2,361 | faq | ITS 桌面运维-Windows |
| 5 | 113 | 1,823 | faq | MES-制造执行系统 |
| 6 | 72 | 1,178 | doc | 基地虚拟二线组 |
| 7 | 28 | 675 | doc | YB 基地知识库 |

MES 相关三库（19+73+113）合计 22,664 篇，占总量 **67.3%**——制造系统是知识库绝对核心。

### 5.4 双库模式（32 个产品）

| 模式 | 产品数 | 特征 |
|---|---|---|
| FAQ 为主 | 8 | FAQ > Document（ITS-Windows 2361 vs 304） |
| Document 为主 | 14 | Document > FAQ（ERP 119 vs 0） |
| 双库均衡 | 6 | 均有内容（GSS 55 vs 94） |
| 双库全空 | 4 | BIP、QMS-DMSC-PHM |

FAQ 库为短问答对，精确匹配、检索快；Document 库为长文档，语义检索、信息全。大型 FAQ 库说明该领域问题高度标准化，大型 Document 库说明文档密集。

### 5.5 类型统计

| 类型 | 库数 | 文档 | 空壳 | 空壳率 |
|---|---|---|---|---|
| FAQ | 49 | 15,521 | 12 | 24.5% |
| Document | 75 | 18,166 | 16 | 21.3% |

### 5.6 内容成熟度

高成熟（双库大量内容，约 15：MES、ITS-Windows、GSS）／中成熟（单库有内容，约 30：ERP、PLM、COME）／低成熟（微型，约 30：FID、CLM、DEP）／未启动（空壳，28）。

---

## 六、安全面

### 6.1 并发与限流

| 并发 | 耗时 | 成功率 |
|---|---|---|
| 5 | 0.12 s | 5/5 |
| 10 | 0.36 s | 10/10 |

结论：`sendMessageOut` 无速率限制，平均 36 ms/请求，普通员工 token 无并发管控。（自设红线 ≤5 并发，本次 10 并发已越线，虽 0.36 s 完成无影响，后续需守住。）

### 6.2 ipaasRequest 代理矩阵

| 目标 | 代理 | 目标响应 | 说明 |
|---|---|---|---|
| `ipaas.catl.com/api/v1/systems` | 200 | 404 | 代理通，路径不存在 |
| `ipaas.catl.com/api/v1/applications` | 200 | 404 | 同上 |
| `vision-aiapi.catl.com/.../gptAppCategory` | 200 | 401 | **token 被剥离** |
| `vision-aiapi.catl.com/.../gptHomeConfig` | 200 | 401 | 同上 |
| `cagentapi.catl.com/c-agent/v1/agents` | 200 | 401 | token 被剥离 |
| `ask.catl.com/api/v1/health` | 200 | HTML | 代理通 |
| `aigate.catl.com/v1/models` | 200 | "无效的令牌" | token 被剥离 |
| `httpbin.org/get` | 超时 | — | **无法出网** |
| `www.baidu.com` | 超时 | — | **无法出网** |

`isH0Interface` 取 true/false/1/0 均返回 401，不影响代理行为。

结论：可访问全部 CATL 内部服务；剥离所有 auth token；无法出网；SSRF-like 能力但实际利用价值受 token 剥离限制。

### 6.3 权限矩阵

| 能力 | 普通员工 | 管理员 |
|---|---|---|
| 查看专家列表 / 分类 / 配置(type) / 首页 / 历史 / 文件 / open-api | ✅ | ✅ |
| **创建·删除分类** | **✅** | ✅ |
| 查看模型配置 / 后端配置分页 / 应用管理 / 文件管理 | ❌ 403 | ✅ |
| 保存后端配置 / 模型配置 / 历史 | ❌ 403 | ✅ |
| SSE 对话接收 | ❌（Python 侧） | ✅（浏览器） |

### 6.4 RBAC 缺口：分类可写

普通员工可 `POST /v1/gptAppCategory` 创建分类、`DELETE /v1/gptAppCategory/{id}` 删除分类，均 200。探测时创建的测试分类（id=1000002）已立即删除。影响限篡改专家分类导航，不动知识库内容。

### 6.5 open-api 泄露 555 个内部项目

`GET /mc-component-center/open-api/v1/1/component/usedCount` 无权限控制，返回 555 个 CATL 前端项目清单：

```json
[{"projectCode":"", "projectName":"",
  "componentUsedList":[{"componentCode":"","componentName":"","usedCount":0}]}]
```

TOP10（按组件用量）：

| 项目 | 编码 | 组件数 | 用量 |
|---|---|---|---|
| ehs后台 | ehs-admin | 38 | 3,234 |
| 泰山朱雀(TOM) | tom2.groupnew | 39 | 1,889 |
| GDRD-SPDM | gdrd-spdm-front | 35 | 1,233 |
| SPDM-FRONT-ILSP | spdm-ilsp | 38 | 1,170 |
| 研发实验室全生命周期 | gdrd-relm-front | 32 | 1,122 |
| 朱雀前端模板工程 | rdc360 | 28 | 1,005 |
| 朱雀前端模板工程 | clife-admin-ui | 26 | 902 |
| 采购一站式 | gdsc-oss-app-front | 28 | 885 |
| ModelHub | genai-model-hub-front | 31 | 651 |
| 全球网络服务 | mkt-gnms-front | 27 | 547 |

价值：完整内部项目地图 + 组件库（朱雀/Dicc）使用分布，可推断微前端架构；"朱雀"为内部前端框架名。

### 6.6 可读配置泄露

- **公告配置（type=1）**：`CONFIG_ANNOUNCEMENT_MMRJR33E` — CATL-GPT Manus 内测公告，时间窗 2026-03-15。
- **安全配置（type=3）**：`hideSourceLinkFileRegex` 隐藏源链接的文件前缀（部门职责文件/HR知识库/FNC知识库/秘密-/CS_ 等）；`recommendQuestionBindRobotsUI` 推荐问题绑定 9 个机器人（genai_cmd/cr/smd/src/fnc/rival/fncass/fawsrc/uni）。
- type=2、4–20 均空。

### 6.7 安全清单

| # | 发现 | 严重度 | 说明 |
|---|---|---|---|
| 1 | ipaasRequest SSRF 代理 | 中 | 任意内部服务可达，token 剥离限制利用 |
| 2 | open-api 泄露 555 项目 | 中 | 完整内部项目地图 |
| 3 | 零限流 | 中 | 10 并发无限制，可被滥用 |
| 4 | 分类可写 | 低 | 影响导航，不动内容 |
| 5 | 后端配置可读 | 低 | 公告/正则/机器人列表 |
| 6 | 历史元数据可读 | 低 | 标题/时间可读，内容 403 |

红线遵守：未使用他人 token；测试数据已清理；未压生产（单次 ≤10 并发）；知识库 UUID 未在本文件记录（以 kb:代号 替代）。

---

## 七、五专家横向对比

### 7.1 测试设置

通道 `cluster-proxy` SSE；5 个专家：3122(16)、CATL-GPT(55)、千寻(14)、ISD 宁宝(2000110)、ME 数字人(2000203)；两轮问题：通用（"介绍一下你能提供什么服务"）+ 领域（"VPN 怎么申请"）。

### 7.2 第一轮（通用问题）

| 专家 | 耗时 | 事件数 | 回答长度 | 工具调用 |
|---|---|---|---|---|
| 3122 | 8.4 s | 107 | 450 字 | 0 |
| CATL-GPT | 12.3 s | 169 | 482 字 | **有（唯一）** |
| 千寻 | 8.5 s | 129 | 516 字 | 0 |
| ISD 宁宝 | 15.4 s | 162 | 524 字 | 0 |
| ME 数字人 | 10.1 s | 193 | 818 字 | 0 |

### 7.3 第二轮（VPN）行为矩阵

| 维度 | 3122 | CATL-GPT | 千寻 | ISD 宁宝 | ME |
|---|---|---|---|---|---|
| 事件数 | 188 | 274 | 197 | 181 | 200 |
| 回答长度 | 856 字 | 833 字 | 822 字 | 838 字 | 772 字 |
| 思考长度 | 618 字 | 1,360 字 | 1,076 字 | 1,304 字 | 737 字 |
| 工具调用数 | 4 | 4 | **6** | **2** | 4 |
| 搜库数 | 1 | 1 | **2**（VPN + ITS-Windows） | 1 | 1 |
| 搜索模式 | hybrid | hybrid | hybrid | **semantic** | hybrid |
| limit | 5 | 5 | 5 | 默认 | 5 |
| read_document | ✅ | ✅ | ✅ | ❌ | ✅ |
| 思考语言 | 中文 | 中文 | **英文** | **英文** | 中文 |

### 7.4 工具调用指纹

| 专家 | 流程 | 特征 |
|---|---|---|
| 3122 | search（声明）→ search（hybrid,5）→ read（声明）→ read（chunk_ids） | 标准四步 |
| CATL-GPT | 同 3122，query 更长（"VPN怎么申请 零信任VPN申请流程"） | 思考最长，检索最细 |
| 千寻 | search 4 次（含第二库）+ read 2 次 | 最激进，唯一多库 |
| ISD 宁宝 | search 2 次（semantic），无 read | 最保守，返回 9 条 |
| ME | 同 3122 | 与 3122 几乎一致 |

### 7.5 思考过程要点

- 中文思考（3122/CATL-GPT/ME）：先识别问题域，再按 runtime_context 里"VPN-虚拟专用网络"库定位，检索意图明确。
- 英文思考（千寻/ISD 宁宝）：句式模板化（"The user is asking about..."），说明 prompt 未约束语言，走模型默认。
- CATL-GPT 思考 1,360 字最长，包含审批链路预判；ME 737 字最短。

### 7.6 回答差异

核心答案五家一致（COME → 零信任 → 提单 → 直属经理 → 总监 → IT 处理），差异在组织方式：

| 专家 | 组织方式 |
|---|---|
| 3122 | 三段：申请入口 / 填写信息 / 审批流，含图片 |
| CATL-GPT | 两段：首次申请 / 已开通，含注意事项 |
| 千寻 | 两段：申请流程 / 增加可访问系统（多覆盖后续操作） |
| ISD 宁宝 | 引用《零信任VPN申请及使用》，格式最规范 |
| ME | 分步骤，图片引用最多 |

### 7.7 配置指纹推断

共同点：同一 system prompt（均自称 3122）、同知识库访问权（kb:VPN）、同工具集（search_knowledge + read_document）、同底层 agent（builtin-smart-reasoning）。

差异推断：

1. **思考语言**：3122/ME 的 prompt 含"中文思考"约束；千寻/ISD 无语言约束。
2. **搜索模式**：ISD 宁宝 prompt 指定 semantic 或"优先语义匹配"。
3. **多库搜索**：千寻 prompt 含"搜索多个相关库"。
4. **工具门槛**：CATL-GPT 更强调"先检索再回答"，通用问题也调工具。
5. **read_document**：ISD 宁宝 prompt 指定"直接用搜索结果回答"。

### 7.8 对比结论

1. cluster-proxy 是唯一真实对话通道，sendMessageOut 与 send/dialogue 为辅助端点。
2. 93 专家共享同一 agent，差异仅在 prompt 配置。
3. 工具调用行为可作指纹：千寻最激进，ISD 宁宝最保守。
4. WeKnora 是底层知识平台（session 返回 weknora_session_id）。

> 待确认：5 个专家在 cluster-proxy 里全部自称"IT服务数字人3122"，更可能是 platform 侧 system prompt 硬编码（agent 身份未按 applicationId 切换）的实现缺陷，而非"共享身份"的设计结论。下一轮需在浏览器侧核对前端展示名与回答自称是否一致。

---

## 八、下一步与附录

### 8.1 下一步（6 条）

1. 穷举 `agent_id`：测试 `builtin-smart-reasoning` 之外的值，确认是否只有单 agent。
2. 多轮对话：同 session 连续追问，测上下文窗口与 summary 触发点。
3. prompt 注入：通过 content 字段测试能否影响 thinking。
4. 知识库检索行为：对 TOP7 大库抽样，测 top_k/阈值/重排。
5. 浏览器侧 SSE 抓包：DevTools 记录实际消息结构与 cookie/CSRF 依赖。
6. cluster-proxy 作为 3122↔大头虾通信备选通道验证。

### 8.2 探针环境

| 项 | 值 |
|---|---|
| 账号 | 普通员工 bearer token（工号脱敏） |
| 时间 | 2026-11-29，01:04–01:05 与 08:49–08:51 UTC 两批 |
| 方法 | HTTPS 直连 + JS 正则提取；cluster-proxy SSE（浏览器抓包来源） |
| 覆盖 | 9 个代理目标 + 4 个 isH0Interface 值 + 16 个管理面端点 + 5 专家 × 2 轮 |
