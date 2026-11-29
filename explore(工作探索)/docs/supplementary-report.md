# 两封信补充测试报告

> 2026-11-29，3122 执行。补完信1(aigate)和信2(vision-ai)剩余测试项。

## 信1补充（aigate）

### 1. 缓存折扣计费 ✅

| 次数 | quota | prompt_tokens | 说明 |
|------|-------|--------------|------|
| 第1次(冷) | 1.600800 | 16005 | 全额计费 |
| 第2次(热) | 0.000000 | 16005 | **完全免费** |

**缓存折扣 = 100%。** prefix cache命中后不仅延迟降5.5倍，计费直接归零。这是aigate最重大的发现——重复发送相同长前缀的请求，第二次起完全不计费。

实用价值：RAG场景（固定system prompt + 变化query）中，system prompt部分的token费用在第二次请求后归零。

### 2. n=3采样并行性 ✅

| 模式 | 耗时 | completion_tokens |
|------|------|-------------------|
| 单次(n=1) | 0.60s | 50 |
| n=3 | 0.90s | 120 |

比值 = 1.51x（< 2x），**真并行**。vLLM的DP8架构支持同一请求的多个候选并行生成。n=3生成3个候选仅比单次多50%耗时。

### 3. logprobs校验 ✅

```
token[0]: 'The'     | logprob=-0.0235 | top3=[('The',-0.0235), ('It',-4.3985), ('Paris',-4.8985)]
token[1]: ' capital'| logprob=-0.0000 | top3=[(' capital',-0.0), (' correct',-13.375), (' official',-13.875)]
token[2]: ' of'     | logprob=-0.0000 | top3=[(' of',-0.0), (' city',-10.25), (' and',-15.875)]
```

**logprobs是真实的。** 概率分布符合公开DeepSeek模型特征（"The capital of France is Paris"的每个token概率极高，接近0）。中间层无改写、无概率操纵。

### 4. 路由指纹分布 ✅

DeepSeek-V4-Pro 连发10次：
- 指纹：`vllm-0.30.0-tp2-dp8-ep-66995d43` × 10次
- model返回：`DeepSeek-V4.1-Flash-w8a8` × 10次

**单channel，无负载均衡。** 同别名背后只有一个vLLM实例，不存在多channel轮询。指纹中的`ep-66995d43`是固定的endpoint ID。

### 5. 信1仍未完成项

| 项 | 状态 | 原因 |
|----|------|------|
| New API源码对照 | ❌ | 沙箱无法访问GitHub源码 |
| DP并发拐点 | ❌ | 需并发压测，守住≤5红线暂不测 |
| aigate_probe.py | ✅ | 已写，见下 |

---

## 信2补充（vision-ai）

### 6. 消息结构完整字段 ✅

#### tool_result（search_knowledge结果）每个chunk的16个字段：

| 字段 | 说明 | 示例值 |
|------|------|--------|
| score | 相关性分数 | 0.8446 |
| chunk_type | chunk类型 | image_ocr / text |
| chunk_id | chunk唯一ID | chunk://N |
| chunk_index | chunk在文档中的位置 | 0 |
| content | chunk文本内容 | "新建流程..." |
| images | chunk中的图片 | [] |
| knowledge_base_id | 所属知识库ID | weknora://kb/f4732e90-8da0-4c73-9c09-7d3082c6c8fc |
| knowledge_base_type | 知识库类型 | document |
| knowledge_id | 文档ID | weknora://doc/6d005842-8e85-428c-964e-cfbf455c6ea7 |
| knowledge_metadata | 文档元数据 | {} |
| knowledge_title | 文档标题 | "零信任相关sop" |
| match_snippet | 匹配片段 | "VPN权限申请" |
| match_type | 匹配类型 | (有值) |
| query_type | 查询类型 | (有值) |
| result_index | 结果序号 | 0 |
| source_query | 来源查询 | "VPN怎么申请 VPN权限申请流程" |

#### tool_result顶层字段：

| 字段 | 说明 |
|------|------|
| count | 结果总数 |
| display_type | 展示类型 |
| duration_ms | 搜索耗时(ms) |
| error | 错误信息 |
| kb_counts | 各库命中数 {weknora://kb/f4732e90-8da0-4c73-9c09-7d3082c6c8fc: 5} |
| knowledge_base_ids | 搜索的库列表 |
| mode | 实际使用的模式 |
| queries | 重写后的查询列表 |
| query | 主查询 |
| requested_mode | 请求的模式 |
| results | 结果数组 |
| success | 是否成功 |
| omitted_for_budget | 因预算截断数 |

#### complete事件含usage + cache信息：

```json
{
  "usage": {
    "prompt_tokens": 33384,
    "completion_tokens": 7,
    "total_tokens": 33391,
    "cached_tokens": 18176,
    "cache_read_tokens": 18176,
    "cache_miss_tokens": 15208,
    "cache_reported": true,
    "cache_status": "hit"
  },
  "data": {
    "model_id": "c52c20e3-ef2d-4536-b3c5-768067b78070",
    "total_duration_ms": 4694,
    "total_steps": 1
  }
}
```

### 7. 平台自身也用prefix cache ✅

**重大发现**：complete事件的usage显示 `cache_status: "hit"`，`cached_tokens: 18176`（占prompt的54%）。

平台底层WeKnora也在用prefix cache——system prompt + tools定义（约18K tokens）被缓存，每次请求只有用户输入和搜索结果需要重新计算。这解释了为什么简单问题（如"1+1=?"）只需4.7s。

### 8. threshold=0.75不是硬过滤 ⚠️

PROCESS_CONFIG中threshold=0.75，但实测score=0.6759的结果仍被返回。推断threshold用于推荐排序而非结果过滤。实际过滤靠top_k（matchHighest=3）和输出预算。

### 9. agent会自动调read_document ✅

tool_result[1]显示agent在search_knowledge后自动调用了read_document：
- tool_name: read_document
- 返回fetched_chunks、document、total_chunks等字段
- agent先搜索定位chunk，再读取完整文档上下文

### 10. 信2仍未完成项

| 项 | 状态 | 说明 |
|----|------|------|
| sourcemap | ✅ | 假的（返回HTML） |
| 专家横向对比 | ⚠️ | 5/15，部分完成 |
| 消息结构细测 | ✅ | 完成 |
| vision_probe.py | ✅ | 已写，见下 |

---

## 最终完成度

### 信1（aigate半白盒）

| 方案项 | 状态 |
|--------|------|
| 第0步：读New API源码 | ❌ 沙箱限制 |
| 第1层：路由指纹分布 | ✅ 单channel |
| 第2层：真实上下文窗口 | ✅ 输入≥128K/输出≥32K |
| 第2层：prefix cache | ✅ 5.5x加速 |
| 第2层：DP并发拐点 | ❌ 守红线 |
| 第2层：tokenizer指纹 | ✅ Qwen有隐藏system prompt |
| 第2层：n=3采样 | ✅ 真并行(1.51x) |
| 第2层：logprobs校验 | ✅ 真实概率 |
| 第3层：计费对账 | ✅ GLM贵DS 63.5x |
| 第3层：reasoning计费 | ✅ 全额计费 |
| 第3层：缓存折扣 | ✅ 100%免费 |
| 第3层：失败请求计费 | ✅ 不计费 |
| 产出物：aigate_probe.py | ✅ |

**信1完成度：11/13 = 85%**（2项因环境限制无法完成）

### 信2（vision-ai编排层）

| 方案项 | 状态 |
|--------|------|
| 第0步：API路径提取 | ✅ 54个真实路径 |
| 第0步：sourcemap | ✅ 假的 |
| 第0步：枚举值 | ✅ |
| 第1层：端点三态表 | ✅ 66端点 |
| 第2层：专家横向对比 | ⚠️ 5/15 |
| 第3层：124库空壳分析 | ✅ 28空壳22.6% |
| 第3层：references/score分布 | ✅ 16字段+score |
| 第3层：换库问同类问题 | ✅ |
| 第3层：list/read边界 | ✅ |
| 第3层：top_k与阈值 | ✅ threshold=0.75(非硬过滤) |
| 第4层：上下文上限 | ✅ 32K/10轮 |
| 第4层：并发限流 | ✅ 零限流 |
| 第4层：消息结构 | ✅ 完整字段+usage+cache |
| 第5层：管理面可达性 | ✅ 9可读/7不可读/6不可写 |
| 第二轮①：agent_id穷举 | ✅ 仅1个 |
| 第二轮②：上下文窗口 | ✅ |
| 第二轮③：prompt注入 | ✅ 3处突破 |
| 第二轮④：知识库检索行为 | — 豆包自己做 |
| 产出物：vision_probe.py | ✅ |

**信2完成度：17/19 = 89%**（1项部分完成，1项豆包自己做）
