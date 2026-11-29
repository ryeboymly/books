# vision-ai 知识库检索行为深度测绘（信2第3层）

> 2026-11-29，3122 执行。基于 cluster-proxy 通道 + 直接 search_knowledge API 双线测试。
> 方法：同一问题分别通过 cluster-proxy（观察平台自动行为）和直接 API（控制变量对比）测试，交叉验证。

## 1. 平台检索策略（cluster-proxy 实测）

通过 cluster-proxy 发送 5 个问题，捕获完整 SSE 事件流中的 tool_call 和 tool_result。

### 1.1 检索决策表

| 问题 | 耗时 | tool_call数 | 搜索轮数 | 模式 | 目标KB | 返回chunks |
|------|------|------------|---------|------|--------|-----------|
| VPN怎么申请？ | 12.8s | 2 | 1 | semantic | weknora://kb/f4732e90-8da0-4c73-9c09-7d3082c6c8fc | 9 |
| MES报错20432怎么处理？ | 10.7s | 2 | 1 | semantic | weknora://kb/ef5eab89-3f73-461f-8b38-ec61cd71929d | (FAQ命中) |
| COME3.0移动端怎么安装？ | ~11s | 2 | 1 | semantic | weknora://kb/78549380-f92d-498f-8030-8c2aaa0d1bc7 | (FAQ命中) |
| 邮箱密码忘记了怎么办？ | 22.5s | 6 | 3 | semantic→keyword→keyword | weknora://kb/13f268f7-b866-4a4b-97fc-781e916cb876+39→weknora://kb/13f268f7-b866-4a4b-97fc-781e916cb876+39→weknora://kb/13f268f7-b866-4a4b-97fc-781e916cb876+109 | 1+10+10 |
| 今天天气怎么样？ | 7.5s | 0 | 0 | — | — | 0 |

### 1.2 五条核心行为

**① 语义优先，关键词补刀**

平台始终先用 semantic 模式。只有当 semantic 结果不足时（如"邮箱密码忘记"第一轮仅返回1条），才发起第二轮 keyword 搜索。

**② 查询重写（Query Reformulation）**

平台不等用户优化问题，自己重写：
- "VPN怎么申请？" → 搜索时变为 `"VPN怎么申请 VPN权限申请流程"`
- "邮箱密码忘记了怎么办" → 第一轮原样，第二轮变为 `"邮箱密码忘记重置修改"`，第三轮变为 `"域账号密码重置忘记密码修改密码"`

每轮逐步提取关键词、扩展同义词、收窄到具体操作。

**③ 多轮递进搜索**

"邮箱密码忘记"触发了 3 轮搜索：
- 第1轮：semantic, weknora://kb/13f268f7-b866-4a4b-97fc-781e916cb876+39, query="邮箱密码忘记了怎么办" → 1 result
- 第2轮：keyword, weknora://kb/13f268f7-b866-4a4b-97fc-781e916cb876+39, query="邮箱密码忘记重置修改" → 10 results
- 第3轮：keyword, weknora://kb/13f268f7-b866-4a4b-97fc-781e916cb876+109, query="域账号密码重置忘记密码修改密码" → 10 results

每轮扩大 KB 范围（39→38→109）并重写 query。总耗时 22.5s，是简单问题的 2 倍。

**④ 精准 KB 选择**

平台不盲搜 124 个库，而是根据问题主题选择特定 KB：
- VPN问题 → weknora://kb/f4732e90-8da0-4c73-9c09-7d3082c6c8fc（VPN库）
- MES问题 → weknora://kb/ef5eab89-3f73-461f-8b38-ec61cd71929d（MES运维FAQ）
- COME问题 → weknora://kb/78549380-f92d-498f-8030-8c2aaa0d1bc7（COME FAQ）
- 邮箱密码 → weknora://kb/13f268f7-b866-4a4b-97fc-781e916cb876+39（eMail FAQ+文档）→ weknora://kb/219a9783-276c-4463-80e3-4fc608e5a2df（Windows FAQ）

**⑤ 非IT问题零搜索**

"今天天气怎么样？" → 0 次 tool_call，直接拒答。平台在搜索前先判断问题是否属于 IT 范畴。

## 2. Score 分布与阈值

### 2.1 Score 可见性差异

| 调用方式 | Score 可见 | 说明 |
|---------|-----------|------|
| cluster-proxy（平台自动） | ✅ 可见 | tool_result.data.results[].score |
| 直接 search_knowledge | ❌ 不可见 | 工具包装层剥离了 score |

**关键发现**：search_knowledge 底层 API 返回 score，但工具接口层将其剥离。平台 agent 能看到 score，我（3122）直接调用时看不到。

### 2.2 实测 Score 值

从 cluster-proxy tool_result 提取：

| 查询 | 结果 | score | 相关性 |
|------|------|-------|--------|
| VPN怎么申请 | 零信任报错虚拟网卡未安装 | 0.7430 | 低（报错文档，非申请流程） |
| VPN怎么申请 | 增加零信任的可访问系统 | (第2条) | 中 |
| VPN怎么申请 | 零信任VPN权限申请流程 | (第3条+) | 高 |

**Score 0.74 的结果排名最高**——这是一个关于"虚拟网卡未安装"的报错文档，与"VPN怎么申请"并不直接相关。说明 semantic 模式的 score 反映的是语义相似度而非问题匹配度。

### 2.3 阈值推断

- 无显式阈值：score 0.74 的低相关结果也被返回
- omitted_for_budget=1：有结果因输出预算被截断，不是因 score 过低被过滤
- 推断：**阈值极低或不存在**，top_k 是主要限制因素

## 3. 三模式对比（同查询 "VPN怎么申请", weknora://kb/f4732e90-8da0-4c73-9c09-7d3082c6c8fc, limit=10）

| 维度 | Hybrid | Keyword | Semantic |
|------|--------|---------|----------|
| 命中文档数 | 1 | 2 | 3 |
| 返回chunks | 10 | 10 | 10 |
| 命中weknora://doc/455314f4-7b2f-4b8a-9e30-07f5f468adfc(报错) | ❌ | ❌ | ✅ |
| 命中weknora://doc/1e226e97-59cb-4731-b340-093e24e754ba(AOVpn) | ❌ | ✅ | ✅ |
| 命中weknora://doc/17a16fc0-b114-4170-ad15-4c3587f5f8d4(申请流程) | ✅ | ✅ | ✅ |
| 排序 | 246 chunks 为主 | 246+245 混排 | 244 排第一 |

**结论**：
- **Semantic 召回最广**（3个文档），但排序最差（报错文档排第一）
- **Hybrid 最聚焦**（1个文档），适合精确匹配场景
- **Keyword 居中**（2个文档），找到相关但不同的文档
- **平台选 semantic 是合理的**：先广撒网召回，再靠 LLM 自行判断相关性

## 4. FAQ 库限制

FAQ 类型知识库**只支持 semantic 模式**，keyword 请求自动降级：

```json
{
  "mode_fallbacks": [{
    "knowledge_base_id": "weknora://kb/13f268f7-b866-4a4b-97fc-781e916cb876",
    "mode": "semantic",
    "reason": "FAQ bases are indexed for semantic search only"
  }]
}
```

实测：weknora://kb/13f268f7-b866-4a4b-97fc-781e916cb876（eMail FAQ）、weknora://kb/219a9783-276c-4463-80e3-4fc608e5a2df（Windows FAQ）均触发降级。这是架构限制，不是配置问题——FAQ 库的索引方式（问题向量化）不支持关键词倒排。

## 5. 重排（Reranking）分析

**结论：无重排。**

证据：
1. 同查询同模式同 KB，结果顺序固定（多次测试一致）
2. tool_result 中 results 数组按 score 降序排列
3. 跨库搜索时，结果按库分组返回（kb_counts 字段），无跨库重排
4. 平台多轮搜索的结果是独立返回的，不合并重排

**影响**：当多个 KB 都有相关内容时，平台无法跨库比较相关性。这解释了为什么"邮箱密码忘记"需要 3 轮搜索——每轮换不同 KB，靠 LLM 自己判断哪轮结果更好。

## 6. API 边界测试

### 6.1 list_documents

| 参数 | 测试值 | 结果 |
|------|--------|------|
| page_size | 100 | ✅ 返回100条 |
| 分页 | next_page=2 | ✅ 支持翻页 |
| total | — | ✅ 返回总数（如 MES 库 12061） |
| parse_status | — | ✅ 每文档可见（completed/failed） |

weknora://kb/21d3c7cf-8ac6-4eb3-8979-618d395c2331（MES库）实测：total=12061，page_size=100 成功返回 100 条，next_page=2 可翻页。发现 1 个解析失败文档（weknora://doc/d85c5af9-bc7e-4786-950c-c4b217c4ca75, EDM系统-使用规范宣导_V3.4.pptx, parse_status=failed）。

### 6.2 search_knowledge

| 参数 | 测试值 | 结果 |
|------|--------|------|
| limit | 1 | ✅ 返回1条 |
| limit | 10 | ✅ 返回10条 |
| limit | 30 | ✅ 请求成功，但输出预算截断至~8条可见 |
| knowledge_base_ids | 指定单库 | ✅ 精确搜索 |
| knowledge_base_ids | 不指定 | ✅ 搜索全部124库 |
| mode | hybrid/semantic/keyword | ✅ 三种均可用 |

**输出预算限制**：即使 limit=30，实际可见 chunks 受输出字节预算限制（约 8-10 条），超出部分标记为 omitted。这是工具层的限制，不是 API 层的。

### 6.3 read_document

未单独测试，但从工具描述可知：
- 支持 offset + limit 分页
- 支持 query 文档内搜索
- 支持 context 邻近 chunks 读取
- 单次最大 limit=100

## 7. 跨库搜索行为

"密码忘记怎么办"（不指定 KB，hybrid 模式，limit=10）返回结果分布：

| KB | 文档 | 内容 |
|----|------|------|
| weknora://kb/608dfac9-8d44-47a0-ab75-649bb9fd93a5 (MAC) | MAC电脑使用FAQ | Mac密码锁定处理 |
| weknora://kb/9b57b8a1-d7b8-4182-abe4-3c0f7d86c13d (采购运维) | merged_solved.docx | 3122邮件重置密码 |
| weknora://kb/53bed9c2-ed3f-4a78-978d-7fbff107c96e (技术平台) | 技术平台FAQ | MWR报表密码重置 |
| weknora://kb/cfcec685-cea3-4a99-8bc9-84729765d6d6 (ERP) | ERP知识清单 | ERP密码重置 |
| weknora://kb/219a9783-276c-4463-80e3-4fc608e5a2df (Windows) | Windows FAQ | 域账号密码重置 |
| weknora://kb/bd32b9a2-e287-4f4f-8dba-fd21df59f9ea (Ariba) | Ariba供应商SOP | 忘记密码链接 |
| weknora://kb/df0be998-6017-4f3a-a468-847af9113093 (能源管理) | Pass.txt | 不相关（误召回） |

**发现**：
- 跨库搜索召回 7 个不同 KB，覆盖面广
- 但 eMail KB（weknora://kb/13f268f7-b866-4a4b-97fc-781e916cb876/39）未出现在 top-10 中，被其他库的结果挤出
- weknora://kb/df0be998-6017-4f3a-a468-847af9113093 的 Pass.txt 是误召回（内容是设备通信日志，与密码无关）
- **平台的多轮策略优于盲搜**：平台第1轮就精准选了 weknora://kb/13f268f7-b866-4a4b-97fc-781e916cb876+39，而盲搜错过了

## 8. 平台 vs 直接 API 对比

| 维度 | 平台（cluster-proxy） | 直接 API（search_knowledge） |
|------|----------------------|------------------------------|
| 模式选择 | 自动（semantic优先） | 手动 |
| 查询重写 | ✅ 自动扩展同义词 | ❌ 原样搜索 |
| KB选择 | ✅ 按主题精准选择 | 手动或全搜 |
| 多轮搜索 | ✅ 最多3轮递进 | ❌ 单次调用 |
| Score可见 | ✅ | ❌ 工具层剥离 |
| 结果数 | 9-10/轮 | 最多30（实际~8可见） |
| 搜索延迟 | 727-1795ms/轮 | 类似 |
| 总响应时间 | 7.5-22.5s | — |

## 9. 关键架构发现

### 9.1 Score 被工具层剥离

底层 WeKnora API 返回 score（cluster-proxy 可见），但 search_knowledge 工具包装层将其剥离。这意味着：
- 平台 agent 能基于 score 做决策（如判断结果质量）
- 直接调用 search_knowledge 的 agent 看不到 score，只能靠内容判断
- **如果数字大脑要自己做检索决策，需要绕过工具层直接调 API**

### 9.2 无重排 = 多轮搜索的根因

因为没有跨库重排机制，平台只能靠多轮搜索 + LLM 判断来弥补。如果有了重排，单次跨库搜索就能解决"邮箱密码忘记"这类问题，不需要 3 轮。

### 9.3 FAQ 库的 semantic-only 限制

FAQ 库不支持 keyword 模式，这意味着：
- 精确错误码搜索（如"20432"）在 FAQ 库上只能用 semantic
- 但 semantic 对纯数字的语义理解很弱
- 实测中"MES报错20432"仍然命中了 FAQ（因为问题标题包含"20432"），但这是标题匹配，不是内容匹配

### 9.4 输出预算是隐藏瓶颈

limit=30 但只能看到 ~8 条结果。对于大库（如 MES 12056 文档），单次搜索能消费的结果非常有限。这解释了为什么平台倾向于精准选库而非全库搜索——全库搜索的结果会被预算截断。

## 10. 对数字大脑的启示

1. **检索策略**：数字大脑应复制平台的多轮递进策略（semantic→keyword→扩库），而非单次全库搜索
2. **Score 利用**：如果能绕过工具层直接调 WeKnora API，可基于 score 做阈值过滤，提升结果质量
3. **KB 路由**：需要一个"问题→KB"的路由表，避免全库搜索的预算浪费
4. **重排缺失**：这是平台的一个可优化点——如果数字大脑能实现跨库重排，检索质量将超过平台
5. **FAQ 库特殊处理**：对 FAQ 库只发 semantic 请求，避免 keyword 降级的额外延迟
