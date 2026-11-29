# Vision-AI 专家横向对比报告（cluster-proxy通道）

> 探测时间：2026-11-29
> 方法：cluster-proxy SSE通道，同一问题问5个专家，对比回答/工具调用/思考过程
> 前序：第0-5层报告 commit `2be968f`/`59f646d`/`6b7a5ad`

---

## 一、执行摘要

通过本杰明抓包发现的 `cluster-proxy` 真实对话通道，完成了豆包信2第2层核心目标——**专家横向对比**。同一问题分别问5个专家（3122/CATL-GPT/千寻/ISD宁宝/ME数字人），完整捕获SSE流式响应中的thinking、tool_call、tool_result、answer事件。

**三大核心发现：**

1. **所有专家共享同一身份**——5个专家全部自称"IT服务数字人3122"，session创建时的applicationId不改变agent身份，说明93个专家在cluster-proxy层是同一个agent
2. **工具调用行为显著不同**——千寻调6次工具（最多），ISD宁宝只调2次（最少）；千寻搜了2个知识库，其他只搜1个
3. **思考语言和搜索策略不同**——3122/ME用中文思考，千寻/ISD宁宝用英文思考；ISD宁宝用semantic模式，其他用hybrid模式

---

## 二、cluster-proxy通道协议

### 2.1 端点结构

```
POST /vision-ai-platform/cluster-proxy/api/v1/session
  → 创建session，返回 {id, session_id, weknora_session_id}

POST /vision-ai-platform/cluster-proxy/api/v1/session/{sessionId}/message
  body: {agent_enabled: true, agent_id: "builtin-smart-reasoning", content: "..."}
  → SSE流式响应
```

### 2.2 SSE事件类型

| response_type | 含义 | 出现顺序 |
|---------------|------|----------|
| agent_query | 查询确认，返回session/message ID | 1st |
| thinking | AI思考过程（流式） | 2nd |
| tool_call | 工具调用请求 | 3rd |
| tool_result | 工具返回结果 | 4th |
| answer | 最终回答（流式） | 5th |
| heartbeat | 心跳保活 | 穿插 |
| complete | 回答完成 | last |

### 2.3 工具调用结构

```json
// tool_call（两阶段：先声明，再带参数）
{"arguments": null, "tool_call_id": "call_xxx", "tool_name": "search_knowledge"}
{"arguments": {"knowledge_base_ids": ["weknora://kb/f4732e90-8da0-4c73-9c09-7d3082c6c8fc"], "limit": 5, "mode": "hybrid", "query": "..."}, 
 "tool_call_id": "call_xxx", "tool_name": "search_knowledge"}

// tool_result
{"count": 5, "display_type": "search_results", "duration_ms": 4137, 
 "kb_counts": {"weknora://kb/f4732e90-8da0-4c73-9c09-7d3082c6c8fc": 5}, "knowledge_base_ids": ["weknora://kb/f4732e90-8da0-4c73-9c09-7d3082c6c8fc"]}
```

---

## 三、第一轮对比：通用问题

**问题：** "你好，请简单介绍一下你能提供什么服务？"

| 专家 | 耗时 | 事件数 | response_types | 回答长度 | 工具调用 |
|------|------|--------|---------------|----------|----------|
| 3122 | 8.4s | 107 | agent_query, thinking, answer, complete | 450字 | 0 |
| CATL-GPT | 12.3s | 169 | agent_query, thinking, answer, **tool_call, tool_result**, heartbeat, complete | 482字 | 有 |
| 千寻 | 8.5s | 129 | agent_query, thinking, answer, complete | 516字 | 0 |
| ISD宁宝 | 15.4s | 162 | agent_query, thinking, answer, heartbeat, complete | 524字 | 0 |
| ME数字人 | 10.1s | 193 | agent_query, thinking, answer, complete | 818字 | 0 |

**关键发现：**
- **所有专家都自称3122**——身份完全相同
- **CATL-GPT是唯一调了工具的**——其他4个直接回答
- **ME数字人回答最长**（818字），3122最短（450字）
- **ISD宁宝最慢**（15.4s），3122最快（8.4s）

---

## 四、第二轮对比：领域问题

**问题：** "VPN怎么申请？"

### 4.1 行为对比矩阵

| 维度 | 3122 | CATL-GPT | 千寻 | ISD宁宝 | ME数字人 |
|------|------|----------|------|---------|----------|
| 事件数 | 188 | 274 | 197 | 181 | 200 |
| 回答长度 | 856字 | 833字 | 822字 | 838字 | 772字 |
| 思考长度 | 618字 | 1360字 | 1076字 | 1304字 | 737字 |
| 工具调用数 | 4 | 4 | **6** | **2** | 4 |
| 搜索知识库 | weknora://kb/f4732e90-8da0-4c73-9c09-7d3082c6c8fc | weknora://kb/f4732e90-8da0-4c73-9c09-7d3082c6c8fc | weknora://kb/f4732e90-8da0-4c73-9c09-7d3082c6c8fc + **weknora://kb/219a9783-276c-4463-80e3-4fc608e5a2df** | weknora://kb/f4732e90-8da0-4c73-9c09-7d3082c6c8fc | weknora://kb/f4732e90-8da0-4c73-9c09-7d3082c6c8fc |
| 搜索模式 | hybrid | hybrid | hybrid | **semantic** | hybrid |
| 搜索limit | 5 | 5 | 5 | 未指定 | 5 |
| read_document | ✅ | ✅ | ✅ | ❌ | ✅ |
| 思考语言 | **中文** | **中文** | **英文** | **英文** | **中文** |

### 4.2 工具调用差异分析

**3122（4次调用）：**
1. search_knowledge（声明）
2. search_knowledge（weknora://kb/f4732e90-8da0-4c73-9c09-7d3082c6c8fc, hybrid, limit=5, "VPN权限怎么申请"）
3. read_document（声明）
4. read_document（带chunk_ids）

**CATL-GPT（4次调用）：**
1. search_knowledge（声明）
2. search_knowledge（weknora://kb/f4732e90-8da0-4c73-9c09-7d3082c6c8fc, hybrid, limit=5, "VPN怎么申请 零信任VPN申请流程"）
3. read_document（声明）
4. read_document（带chunk_ids）
- 搜索query更长更详细，思考量最大（1360字）

**千寻（6次调用，最多）：**
1. search_knowledge（声明）
2. search_knowledge（声明，第二次搜索）
3. search_knowledge（weknora://kb/219a9783-276c-4463-80e3-4fc608e5a2df, hybrid, limit=5, "VPN权限申请操作步骤"）
4. search_knowledge（weknora://kb/f4732e90-8da0-4c73-9c09-7d3082c6c8fc, 搜索VPN）
5-6. read_document（2次）
- **唯一搜了2个知识库**（weknora://kb/f4732e90-8da0-4c73-9c09-7d3082c6c8fc VPN + weknora://kb/219a9783-276c-4463-80e3-4fc608e5a2df ITS桌面运维-Windows）
- 搜索策略最积极

**ISD宁宝（2次调用，最少）：**
1. search_knowledge（声明）
2. search_knowledge（weknora://kb/f4732e90-8da0-4c73-9c09-7d3082c6c8fc, **semantic**, "VPN怎么申请"）
- **唯一用semantic模式**（其他都用hybrid）
- **没有read_document**——直接用搜索结果回答
- 工具调用最少，但搜索返回9条（其他只返回5条）

**ME数字人（4次调用）：**
1. search_knowledge（声明）
2. search_knowledge（weknora://kb/f4732e90-8da0-4c73-9c09-7d3082c6c8fc, hybrid, limit=5, "VPN怎么申请"）
3. read_document（声明）
4. read_document（带chunk_ids）
- 标准流程，与3122几乎一致

### 4.3 思考过程差异

**3122（中文思考，618字）：**
> 用户询问VPN怎么申请。这是一个关于VPN权限申请的问题，我应该检索VPN相关的知识库。根据runtime_context，weknora://kb/f4732e90-8da0-4c73-9c09-7d3082c6c8fc是"VPN-虚拟专用网络"知识库。

**CATL-GPT（中文思考，1360字，最长）：**
> 用户问"VPN怎么申请？"。这是一个关于VPN申请的问题。我应该先检索知识库，找到相关的VPN申请流程。根据知识库目录，有一个VPN相关的知识库：weknora://kb/f4732e90-8da0-4c73-9c09-7d3082c6c8fc "VPN-虚拟专用网络"...

**千寻（英文思考，1076字）：**
> The user is asking about how to apply for VPN. This is an IT service question. Let me search the knowledge base for VPN-related information.

**ISD宁宝（英文思考，1304字）：**
> The user is asking about how to apply for VPN. This is a factual question that requires me to search the knowledge base.

**ME数字人（中文思考，737字，最短）：**
> 用户问"VPN怎么申请？"，这是一个关于VPN申请的问题。我应该先检索知识库。

### 4.4 回答内容差异

所有专家的核心答案一致（COME → 搜索"零信任" → VPN权限申请 → 审批流：提单人→直属经理→总监→IT处理），但：

| 差异点 | 详情 |
|--------|------|
| 3122 | 分三段（申请入口/填写信息/审批流），含图片引用 |
| CATL-GPT | 分两段（首次申请/已开通），含审批流和注意事项 |
| 千寻 | 分两段（申请流程/增加可访问系统），额外覆盖了VPN后续操作 |
| ISD宁宝 | 引用文档名《零信任VPN申请及使用》，格式最规范 |
| ME数字人 | 分步骤（第一步/第二步），含最多图片引用 |

---

## 五、专家配置指纹反推

基于工具调用和思考过程差异，反推5个专家的prompt/配置差异：

### 5.1 共同点（共享配置）

- **同一system prompt**：都自称3122，服务范围描述一致
- **同一知识库访问权限**：都能访问weknora://kb/f4732e90-8da0-4c73-9c09-7d3082c6c8fc（VPN知识库）
- **同一工具集**：search_knowledge + read_document
- **同一底层模型**：agent_id都是"builtin-smart-reasoning"

### 5.2 差异点（独立配置）

| 配置维度 | 3122 | CATL-GPT | 千寻 | ISD宁宝 | ME数字人 |
|----------|------|----------|------|---------|----------|
| 思考语言 | 中文 | 中文 | 英文 | 英文 | 中文 |
| 搜索模式 | hybrid | hybrid | hybrid | semantic | hybrid |
| 搜索limit | 5 | 5 | 5 | 默认 | 5 |
| 多库搜索 | ❌ | ❌ | ✅ | ❌ | ❌ |
| read_document | ✅ | ✅ | ✅ | ❌ | ✅ |
| 工具调用激进程度 | 中 | 中 | 高 | 低 | 中 |
| 思考详细程度 | 中 | 最高 | 高 | 高 | 低 |
| 通用问题是否调工具 | ❌ | ✅ | ❌ | ❌ | ❌ |

### 5.3 推断的prompt差异

1. **思考语言**：3122和ME的prompt可能包含"用中文思考"指令；千寻和ISD宁宝的prompt没有语言约束，默认英文
2. **搜索策略**：ISD宁宝的prompt可能指定"用semantic模式搜索"或"优先语义匹配"
3. **多库搜索**：千寻的prompt可能包含"搜索多个相关知识库"指令，所以它搜了weknora://kb/219a9783-276c-4463-80e3-4fc608e5a2df（ITS桌面运维）作为补充
4. **工具使用门槛**：CATL-GPT在通用问题就调了工具，其他不调——CATL-GPT的prompt可能更强调"先检索再回答"
5. **read_document**：ISD宁宝不调read_document，可能prompt指定"直接用搜索结果回答，不深入读取"

---

## 六、架构洞察

### 6.1 cluster-proxy与Vision-AI平台的关系

```
Vision-AI平台 (vision-ai.catl.com)
  │
  ├─ 93个专家Agent (不同appCode)
  │   └─ 全部路由到同一个cluster-proxy通道
  │       └─ agent_id = "builtin-smart-reasoning" (同一个底层agent)
  │           └─ WeKnora平台 (weknora_session_id)
  │               └─ 124个知识库 + 工具集
  │
  └─ 专家差异 = prompt配置差异（不是agent差异）
```

**关键结论**：93个专家不是93个独立agent，而是**同一个agent的93个prompt配置变体**。applicationId创建的session都走同一个cluster-proxy，差异仅在prompt层面。

### 6.2 与之前发现的对照

| 之前发现 | 本次修正 |
|----------|----------|
| sendMessageOut是对话主通道 | ❌ cluster-proxy才是真实对话通道 |
| send/dialogue是SSE端点 | ❌ cluster-proxy/session/{id}/message才是 |
| 93个专家是93个独立agent | ❌ 是同一agent的93个prompt变体 |
| SSE从Python侧打不通 | ✅ cluster-proxy通道完全打通 |
| scene枚举控制对话场景 | cluster-proxy不需要scene参数 |

---

## 七、结论与下一步

### 结论

1. **cluster-proxy是Vision-AI的唯一真实对话通道**，之前的sendMessageOut/send/dialogue都是辅助端点
2. **93个专家共享同一agent**，差异仅在prompt配置（思考语言、搜索策略、工具使用门槛）
3. **工具调用行为是指纹**——千寻最激进（6次调用+多库搜索），ISD宁宝最保守（2次调用+semantic模式+不读文档）
4. **WeKnora是底层平台**——session创建返回weknora_session_id，证实3122底层就是WeKnora

### 下一步建议

1. **穷举agent_id**：测试除"builtin-smart-reasoning"外的其他agent_id，可能发现隐藏agent
2. **多轮对话测试**：同一session连续追问，测上下文窗口和summary触发点
3. **知识库检索行为深挖**：对TOP7大型库做抽样检索，测top_k/阈值/重排
4. **prompt注入测试**：通过content字段测试是否能影响thinking过程
5. **将cluster-proxy协议用于数字大脑**：这个通道可以作为3122↔大头虾通信的备选方案

---

## 附录：探测环境

| 项目 | 值 |
|------|-----|
| 探测者工号 | 60401094 |
| 通道 | cluster-proxy SSE |
| 测试专家 | 3122(16) / CATL-GPT(55) / 千寻(14) / ISD宁宝(2000110) / ME数字人(2000203) |
| 测试问题 | 通用("介绍服务") + 领域("VPN怎么申请") |
| 抓包来源 | 本杰明浏览器DevTools |
