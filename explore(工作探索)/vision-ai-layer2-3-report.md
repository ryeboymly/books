# Vision-AI 编排层深挖报告（第2-3层）

> 探测时间：2026-11-29
> 依据：豆包信2《vision-ai-deep-probe-plan.md》第2层（专家横向对比）+ 第3层（知识库行为测绘）
> 前序：第0-1层报告已推送 books commit `2be968f`

---

## 一、执行摘要

完成 Vision-AI 平台 **93个专家Agent** 的全量元数据提取与分类分析，以及 **124个知识库** 的真实覆盖测绘。核心发现：

1. **专家生态**：93个Agent中87个为部门应用（genai_xxx），6个为企业提效工具；3122(id=16)与CATL-GPT(id=55)同属一个平台但定位不同
2. **知识库全景**：124个库中 **28个空壳(22.6%)**，TOP10库占据 **91.5%** 的内容；MES相关库独占3.3万文档中的1.4万
3. **SSE对话通道**：`sendMessageOut`+`scene=DOCUMENT_SUMMARY_QA`可成功发送(200)，但SSE接收端从Python侧无法获取流式数据（疑似需浏览器cookie/session）
4. **双库模式**：32个产品采用FAQ+Document双库架构，其中4个产品双库全空

---

## 二、第2层：专家Agent横向对比

### 2.1 专家全量清单（93个，去重后约80个）

按ID排序，完整appCode、名称、描述：

| ID | appCode | 分类 | 名称 | 描述 |
|----|---------|------|------|------|
| 10 | xingma | 企业提效 | 星码 | 高效智能编码助理 |
| 13 | genai-SLIT | 部门应用 | 南知智能助手 | 南部基地知识问答专家 |
| 14 | genai_ew | 部门应用 | 千寻智能助手 | SAP领域知识问答专家 |
| 15 | genai_mu2 | 部门应用 | 骐骥智能助手 | 智能制造领域知识问答专家 |
| **16** | **genai_lili** | **部门应用** | **IT服务数字人3122** | **综合智能办公助手** |
| 19 | genai_iad | 部门应用 | IAD智能审计助手 | 审计领域知识问答专家 |
| 21 | genai_mu1 | 部门应用 | 伏羲智能助手 | GenAI-伏羲智能助理 |
| 23 | genai_qis | 部门应用 | 质问智答 | Questioning and intelligent response |
| 28 | genai_khm | 部门应用 | 时代知识库 | 海量知识的全领域专家 |
| 41 | genai_sso | 部门应用 | SSO智能助理-白泽 | 企业信息安全专家 |
| 45 | genai_chihiro | 部门应用 | 智能助手-千寻 | 智能助手-千寻 |
| 47 | huiyan | 企业提效 | 慧眼 | 智能合同审查工具 |
| 49 | AIMEETING | 企业提效 | 星记 | 上传音频智能生成会议纪要 |
| 50 | POA | 企业提效 | 星译 | 多语言翻译 |
| 53 | genai_fa | 部门应用 | 智能FA助手 | 失效分析智能助手 |
| 54 | genai_tvc | 部门应用 | TVC智能助理 | 测试与认证领域智能专家 |
| **55** | **catlgpt** | **企业提效** | **CATL-GPT** | **全系智能应用汇聚CATLGPT** |
| 59 | genai_devops | 部门应用 | GenAI-TMP智能助理 | GenAI-TMP智能助理 |
| 67 | genai_isd | 部门应用 | ISD智能助理 | ISD智能助理 |
| 72 | genai_cmd | 部门应用 | 职责&流程智能问答助手 | 职责/流程/业务一站式问答 |
| 75 | genai_cr | 部门应用 | 合规风险智能助手 | 合规风险智能助手 |
| 1000052 | genai_pmc | 部门应用 | PMC智能助手 | PMC领域专业知识问答 |
| 2000048 | genai_hr | 部门应用 | HR数字员工-小C | AI-HR智能助理 |
| 2000049 | genai_spdm | 部门应用 | SPDM-智能助手 | SPDM智能助手 |
| 2000052 | genai_bdo | 部门应用 | ESG小百科 | BDO助手 |
| 2000069 | genai_smd | 部门应用 | 印章管理智能助手 | SMD部门印章管理服务 |
| 2000070 | genai_hungary | 部门应用 | 匈牙利合规风险助手 | 匈牙利合规风险知识问答 |
| 2000073 | genai_pmo | 部门应用 | IT项目管理知识问答助手 | IT项目管理知识问答 |
| 2000074 | genai_position | 部门应用 | IT岗位知识问答助手 | IT岗位知识问答 |
| 2000075 | genai_bpm | 部门应用 | BPM智能助手 | BPM智能助手 |
| 2000077 | Standard-GPT | 企业提效 | Standard-GPT | 标准问答/编写/解读工具 |
| 2000087 | genai_emp | 部门应用 | 储能EMP智能助理 | 储能EMP智能助理 |
| 2000090 | genai_gsrm | 部门应用 | SRM数字人 | SRM培训智能助手 |
| 2000091 | genai_test | 部门应用 | 问答测试助手 | 问答测试助手 |
| 2000092 | genai_itarch | 部门应用 | IT架构与应用问答助手 | IT架构与应用问答 |
| 2000093 | IPAI | 企业提效 | IPAI-专利开发平台 | AI赋能知识产权工具 |
| 2000094 | genai_fnc | 部门应用 | 财务智能问答助手 | 财务智能问答 |
| 2000095 | genai_source | 部门应用 | 供应链可持续咨询助手 | 供应链可持续咨询 |
| 2000100 | genai_catljsit | 部门应用 | 制造系统数字人 | 制造系统数字人 |
| 2000104 | genai_isrm | 部门应用 | 间采ISRM培训数字人 | 间采ISRM培训 |
| 2000107 | genai_catljspqc | 部门应用 | PQA智能问答 | PQA智能问答 |
| 2000108 | genai_mhr | 部门应用 | 运营人力数字人 | 运营人力数字人 |
| 2000110 | genai_catlisd | 部门应用 | ISD数字人宁宝 | ISD数字人宁宝 |
| 2000111 | genai_capex | 部门应用 | CAPEX智能助手 | CAPEX智能助手 |
| 2000113 | genai_catlfnit | 部门应用 | 福宁IT服务助手 | 福宁IT服务助手 |
| 2000114 | genai_prd | 部门应用 | PRD数字人 | PRD数字人 |
| 2000115 | genai_erp | 部门应用 | ERP运维数字人 | ERP运维数字人 |
| 2000116 | genai_opencode | 部门应用 | OpenCode使用教程助手 | OpenCode使用教程 |
| 2000119 | genai_src | 部门应用 | SRC小助手 | SRC小助手 |
| 2000122 | genai_edi | 部门应用 | EDI产品小助手 | EDI产品小助手 |
| 2000123 | genai_party | 部门应用 | 党建智能助手 | 党建智能助手 |
| 2000124 | genai_tms | 部门应用 | TMS智能助手 | TMS智能助手 |
| 2000125 | genai_catlie | 部门应用 | IE数字人 | IE数字人 |
| 2000126 | genai_catlpe | 部门应用 | PE数字人 | PE数字人 |
| 2000127 | genai_catlehs | 部门应用 | EHS数字人 | EHS数字人 |
| 2000128 | genai_catlqa | 部门应用 | QA数字人 | QA数字人 |
| 2000129 | genai_catlsrc | 部门应用 | 基地SRC数字人 | 基地SRC数字人 |
| 2000130 | genai_catlpmc | 部门应用 | PMC数字人 | PMC数字人 |
| 2000131 | genai_eleche | 部门应用 | 电化学智库 | 电化学团队智能助手 |
| 2000132 | genai_ac | 部门应用 | OES-PM知识助手 | OES-PM知识助手 |
| 2000133 | genai_lbs | 部门应用 | LBS智能助手 | LBS智能助手 |
| 2000135 | genai_amdbdc | 部门应用 | BDC-AI导师 | BDC-AI导师 |
| 2000139 | genai_cmdpmo | 部门应用 | PMObot问答助手 | PMObot问答助手 |
| 2000140 | genai_audit | 部门应用 | 采购审计问答助手 | 采购审计问答助手 |
| 2000143 | genai_jsme | 部门应用 | JS测试段ME小助手 | JS测试段ME小助手 |
| 2000146 | genai_21cacp | 部门应用 | 21C LAB-ACP智能送测助手 | 21C LAB-ACP智能送测 |
| 2000148 | genai_bdocm | 部门应用 | BDO_CM知识库问答助手 | BDO_CM知识库问答 |
| 2000149 | genai_zebpm | 部门应用 | ZEB-PM问答助手 | ZEB-PM问答助手 |
| 2000150 | genai_pqcecp | 部门应用 | PQC全流程助手 | PQC全流程助手_ECP标准查询 |
| 2000154 | genai_cmdkpi | 部门应用 | CMD指标管理助手 | CMD指标管理助手 |
| 2000161 | genai_fn | 部门应用 | 制造系统虚拟二线IT数字人 | 制造系统虚拟二线IT数字人 |
| 2000164 | genai_fsszen | 部门应用 | 储能-FSS问答助手 | 储能-FSS问答助手 |
| 2000166 | genai_ban | 部门应用 | 鲁班小助手 | 鲁班小助手 |
| 2000167 | genai_tvccer | 部门应用 | 认证大师 | 认证大师 |
| 2000168 | genai_hrhungarian | 部门应用 | 匈牙利HR小助手 | 匈牙利HR小助手 |
| 2000170 | genai_tvctest | 部门应用 | 测试大师 | 测试大师 |
| 2000172 | genai_tvctestfa | 部门应用 | 产品测试失效FA助手 | 产品测试失效FA助手 |
| 2000175 | genai_overseaspay | 部门应用 | Global Payment FAQ Expert | Global Payment FAQ Expert |
| 2000180 | genai_speexpert | 部门应用 | SPE工艺专家 | SPE工艺专家 |
| 2000202 | genai_mhrnew | 部门应用 | 海外一站式数字助手 | 海外一站式数字助手 |
| 2000203 | genai_ybme | 部门应用 | ME数字人 | ME数字人 |
| 2000204 | genai_tax | 部门应用 | 税务智能问答助手 | 税务智能问答助手 |
| 2000205 | genai_batterypassport | 部门应用 | 电池护照合规智能助手 | 电池护照合规智能助手 |
| 2000206 | genai_aftermarket | 部门应用 | 后市场标准与政策小助手 | 后市场标准与政策小助手 |
| 2000207 | genai_directsrm | 部门应用 | 直采SRM运维问答助手 | 直采SRM运维问答助手 |
| 2000209 | genai_rio | 部门应用 | RIO小助手 | RIO小助手 |
| 2000210 | genai_mro | 部门应用 | MRO咨讯中心 | MRO咨讯中心 |
| 2000213 | genai_lrs | 部门应用 | LRS Assistant | LRS Assistant |
| 2000216 | genai_crdcos | 部门应用 | CRD/COS 智能助手 | CRD/COS 智能助手 |
| 2000217 | genai_uni | 部门应用 | 校企业务智能问答小助手 | 校企业务智能问答小助手 |

### 2.2 专家分类分析

**三大分类：**
| 分类code | 分类名 | 专家数 | 特征 |
|----------|--------|--------|------|
| WORK | 工作助手 | ~70 | 部门应用，知识问答型 |
| WRITE | 写作能手 | ~6 | 企业提效，工具型（星码/星记/星译/慧眼等） |
| - | 内嵌集合 | ~10 | 嵌入式应用（星码/星记/星译重复出现） |

**appCode命名规律：**
- `genai_xxx`：87个，标准GenAI平台Agent（xxx为业务缩写）
- 非`genai_`前缀：6个（xingma/huiyan/AIMEETING/POA/catlgpt/Standard-GPT/IPAI），企业提效工具
- ID分布：小ID(10-75)为早期Agent，大ID(2000xxx)为后期批量创建

### 2.3 专家能力谱推断

基于appCode和描述，93个专家可分为以下能力域：

| 能力域 | 专家数 | 代表专家 |
|--------|--------|----------|
| IT服务/运维 | 8 | 3122、福宁IT、OpenCode、IT架构、IT岗位、IT项目管理、鲁班、IT服务运维 |
| 制造/生产 | 12 | 制造系统数字人、骐骥、ME/PE/QA/EHS/IE数字人、PQA、SPE工艺、JS测试段ME |
| 采购/供应链 | 8 | SRM数字人、间采ISRM、直采SRM、SRC、MRO、采购审计、采购需求方、供应链可持续 |
| 财务/税务 | 5 | 财务智能问答、税务、CAPEX、Global Payment、财经产品 |
| HR/人力 | 5 | HR小C、运营人力、匈牙利HR、海外一站式、MOKA普工 |
| 研发/测试 | 7 | SPDM、TVC、认证大师、测试大师、产品测试FA、21C LAB-ACP、电化学智库 |
| 合规/风险 | 5 | 合规风险、匈牙利合规、SSO白泽、电池护照、后市场标准 |
| 质量/标准 | 4 | 质问智答、Standard-GPT、PQC全流程、CMD指标 |
| 其他 | 39 | 星码/星记/星译/慧眼/IPAI/党建/ESG/EDI等 |

### 2.4 SSE对话通道探测结果

**sendMessageOut协议（已打通发送端）：**
```
POST /catlgpt-api/v1/gpt/1/sendMessageOut
body: {content, applicationId, messages:[], scene, streamId}
→ 200 {"streamId":"uuid"}  (scene=DOCUMENT_SUMMARY_QA 或 QWEN2_VL)
→ 500 (scene=GPT/knowledge/analysis/tool_chat/PDF)
```

**scene枚举值（从JS提取）：**
| scene值 | sendMessageOut状态 | 用途 |
|---------|-------------------|------|
| DOCUMENT_SUMMARY_QA | ✅200 | 文档摘要问答 |
| QWEN2_VL | ✅200 | Qwen视觉语言模型 |
| DOCUMENT_TEXT_EXTRACTION | 未测 | 文档文本提取 |
| TEXT_TO_IMAGE | 未测 | 文本生成图片 |
| IMAGE_TO_TEXT | 未测 | 图片转文本 |
| FILE_WITH_FORMAT | 未测 | 带格式文件 |
| knowledge | ❌500 | 知识问答 |
| analysis | ❌500 | 分析 |
| tool_chat | ❌500 | 工具对话 |
| GPT | ❌500 | GPT对话 |
| PDF | ❌500 | PDF处理 |

**SSE接收端（未打通）：**
- `recoverMessageOut` (GET) → 200 text/event-stream，但0字节流式数据
- `lili/sse/connect` (GET) → 200 text/event-stream，但0字节
- `send/dialogue` (POST SSE) → 500（所有参数组合）
- `documentQAWithDS` (POST SSE) → 500

**推断**：SSE接收端可能需要浏览器cookie/session或特定的WebSocket升级握手，Python http.client无法模拟XMLHttpRequest的onprogress流式行为。

---

## 三、第3层：知识库真实覆盖测绘

### 3.1 全景统计

| 指标 | 值 |
|------|-----|
| 知识库总数 | 124 |
| 总文档数 | 33,687 |
| 空壳库(0文档) | 28 (22.6%) |
| 微型库(1-5文档) | 29 (23.4%) |
| 小型库(6-50文档) | 39 (31.5%) |
| 中型库(51-500文档) | 21 (16.9%) |
| 大型库(500+文档) | 7 (5.6%) |
| TOP10库占比 | 91.5% |

### 3.2 空壳库清单（28个）

这些库已创建但无任何内容：

| KB ID | 类型 | 名称 | 推测原因 |
|-------|------|------|----------|
| 1 | doc | EU-ITS-Onboarding | 欧洲IT入职（未启动） |
| 4 | doc | MMS-CAXA模具管理 | 产品未上线 |
| 5 | doc | FIS-CAXA生产运营 | 产品未上线 |
| 7 | doc | CRM-CAXA客户管理 | 产品未上线 |
| 8 | faq | 能源管理Q&A问答库 | FAQ未导入（文档库有2807条） |
| 10 | doc | DBMP-数据库管理平台 | 产品未上线 |
| 12 | doc | 新工厂建设知识库 | 未填充 |
| 13 | faq | BIP-电池系统智能研发管理 | 双库全空 |
| 14 | faq | QMS-DMSC-PHM | 双库全空 |
| 15 | doc | BIP-电池系统智能研发管理 | 双库全空 |
| 16 | doc | QMS-DMSC-PHM | 双库全空 |
| 17 | doc | RLM-产品需求管理 | doc空但faq有132条 |
| 25 | faq | IT服务运维 | FAQ未导入（doc有8条） |
| 31 | faq | DPS-需求计划管理 | FAQ未导入（doc有12条） |
| 34 | faq | CCM-客户信用管理 | FAQ未导入（doc有12条） |
| 45 | doc | EU ERP | 欧洲ERP（未启动） |
| 46 | doc | EU MES | 欧洲MES（未启动） |
| 49 | doc | MES功能版本&功能说明 | 未填充 |
| 78 | faq | ERP-企业资源计划 | FAQ未导入（doc有119条） |
| 79 | doc | HR数智员工-小C | doc空但faq有8条 |
| 81 | doc | MOKA招聘管理系统-普工 | doc空但faq有8条 |
| 83 | faq | OMS-订单管理系统 | FAQ未导入（doc有56条） |
| 86 | faq | EDI中心 | FAQ未导入（doc有10条） |
| 88 | doc | HR数智化工作台(星环) | doc空但faq有46条 |
| 103 | doc | SSO信息安全保密 | 未填充 |
| 104 | faq | IT英文知识库 | 未填充 |
| 106 | faq | 3122知识库 | FAQ空（doc有4条） |
| 115 | faq | VDrive2.0文档生命周期管理 | FAQ空（doc有6条） |

**空壳模式分类：**
- **产品未上线**（8个）：EU系列、CAXA系列、DBMP等
- **FAQ未导入**（11个）：有doc库但faq库为空，说明FAQ还在整理中
- **双库全空**（4个）：BIP、QMS-DMSC-PHM两产品完全未填充
- **其他**（5个）：SSO、IT英文、3122 FAQ等

### 3.3 大型库TOP7（500+文档）

| 排名 | KB ID | 文档数 | 类型 | 名称 |
|------|-------|--------|------|------|
| 1 | 19 | 12,056 | doc | MES-制造执行系统 |
| 2 | 73 | 8,785 | faq | 制造系统虚拟二线问答 |
| 3 | 9 | 2,807 | doc | 能源管理文档库 |
| 4 | 109 | 2,361 | faq | ITS桌面运维-Windows |
| 5 | 113 | 1,823 | faq | MES-制造执行系统 |
| 6 | 72 | 1,178 | doc | 基地虚拟二线组 |
| 7 | 28 | 675 | doc | YB基地知识库 |

**关键发现**：MES相关库（#19+#73+#113）合计 **22,664文档**，占总文档量的 **67.3%**。制造系统是CATL知识库的绝对核心。

### 3.4 双库模式分析（32个产品）

CATL知识库采用"FAQ + Document"双库架构：

| 模式 | 产品数 | 特征 |
|------|--------|------|
| FAQ为主 | 8 | FAQ文档数 > Document（如ITS-Windows: 2361 vs 304） |
| Document为主 | 14 | Document文档数 > FAQ（如ERP: 119 vs 0） |
| 双库均衡 | 6 | 两者都有内容（如GSS: 55 vs 94） |
| 双库全空 | 4 | BIP、QMS-DMSC-PHM完全未填充 |

**FAQ vs Document定位差异：**
- FAQ库：短问答对，适合精确匹配，检索快
- Document库：长文档（PDF/DOCX/PPTX），适合语义检索，信息全
- 大型FAQ库（如ITS-Windows 2361条）说明该领域问题高度标准化
- 大型Document库（如MES 12056条）说明该领域文档密集

### 3.5 按类型统计

| 类型 | 库数 | 总文档 | 空壳数 | 空壳率 |
|------|------|--------|--------|--------|
| FAQ | 49 | 15,521 | 12 | 24.5% |
| Document | 75 | 18,166 | 16 | 21.3% |

FAQ库空壳率略高，说明很多产品的FAQ还在整理中。

---

## 四、架构洞察

### 4.1 专家-知识库映射关系

从93个专家和124个知识库的对应关系看：
- 每个专家Agent绑定1-2个知识库（FAQ+Document）
- 3122(id=16)绑定：3122知识库(doc:4) + 3122知识库(faq:0) + IT服务运维(doc:8, faq:0)
- CATL-GPT(id=55)是汇聚型，可能绑定多个知识库
- 部门应用型专家通常绑定对应业务域的知识库

### 4.2 内容生态成熟度

| 成熟度 | 产品特征 | 代表 | 数量 |
|--------|----------|------|------|
| 高成熟 | 双库均有大量内容 | MES、ITS-Windows、GSS | ~15 |
| 中成熟 | 单库有内容 | ERP、PLM、COME | ~30 |
| 低成熟 | 微型内容 | FID、CLM、DEP | ~30 |
| 未启动 | 空壳 | BIP、QMS、EU系列 | ~28 |

### 4.3 编排层通信架构（更新）

```
用户浏览器
  │
  ├─ POST /sendMessageOut (常规POST，发送消息)
  │    → 200 {"streamId":"uuid"}
  │
  ├─ GET /recoverMessageOut?streamId=xxx (SSE流式接收)
  │    → 200 text/event-stream (需浏览器session)
  │
  ├─ POST /send/dialogue (SSE POST，发送+流式接收一体)
  │    → 500 (Python侧无法打通)
  │
  └─ POST /lili/1/sse/send (lili通道)
       → 200 {"model":"C-GPT_V1.0"} (握手确认)
```

**通信模式**：双通道（POST发送 + SSE接收）或单通道（SSE POST），均依赖XMLHttpRequest的流式能力。

---

## 五、下一步建议

1. **第4层（会话与上下文边界）**：在浏览器中用DevTools抓取实际SSE通信，记录消息结构和上下文窗口
2. **第5层（管理面可达性）**：用3122账号访问vision-ai settings页，测试prompt/技能/知识库配置的可视边界
3. **专家横向对比（需SSE）**：SSE通道打通后，同一问题问15个专家，对比回答质量/引用/技能调用
4. **知识库深度测绘**：对TOP7大型库做抽样检索，测试top_k、阈值、重排行为
5. **ipaasRequest代理探测**：测试不同ipaasUrl，绘制代理边界

---

## 附录：探测环境

| 项目 | 值 |
|------|-----|
| 探测者工号 | 60401094 |
| Token类型 | bearer（普通员工） |
| 探测时间 | 2026-11-29 |
| 专家数据源 | selectPermissionAppInfoList (93条) |
| 知识库数据源 | runtime_context bound_knowledge_bases (124条) |
| SSE探测 | sendMessageOut(✅) + recoverMessageOut(✅200/0bytes) + send/dialogue(❌500) |
