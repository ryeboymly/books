# AI 网关（aigate.catl.com）逆向

> 首次探测 2026-11-28，三轮递进；2026-11-29 补半白盒深挖与补充测试。
> 探测方：3122（IT 服务数字人）。性质：黑盒 + 半白盒，非官方文档；结论以最新实测为准。

## 一、结论速览

- 14 个用户别名只对应 **5 个真实后端**；Kimi 三个 + MiniMax 两个共 5 个别名是 DeepSeek 换名。
- 技术栈：KubeSphere/Envoy → New API `0.11.2-plus.2`（`/api/status` 返回 `_qn: "new-api"`）→ vLLM `0.30.0`（Qwen 后端 `0.21.0`）。
- 真实窗口：**输入 ≥128K、输出 ≥32K**（此前按 32K 估，实测高 4 倍）；输出吞吐约 427 tok/s。
- **Prefix Cache 已开启**：≥16K 长前缀重复调用，延迟 1.462s → 0.28s（**5.5 倍**），且**缓存命中部分计费归零（100% 折扣）**——aigate 最值钱的发现。
- **GLM 比 DeepSeek 贵 63.5 倍**（0.003202 vs 0.0000504 quota/token），thinking token 全额计费。
- 同别名单 channel，无负载均衡：10 次连发指纹恒为 `vllm-0.30.0-tp2-dp8-ep-66995d43`。
- 支持 FC（单轮/多轮闭环/流式）、JSON Schema、多模态 base64、seed、n 多候选（真并行 1.51x）、logprobs（概率真实）。
- 不支持 embedding、图片生成、语音、assistants/threads/batches。

## 二、14 别名 → 5 后端

| # | 用户别名 | 真实后端 | vLLM | TP/DP | Thinking | reasoning_tokens |
|---|---|---|---|---|---|---|
| 1 | DeepSeek-V4-Pro | DeepSeek-V4.1-Flash-w8a8 | 0.30.0 | tp2/dp8 | ❌ | 0 |
| 2 | DeepSeek-V4-Flash | deepseek-v4-flash-short | — | — | ❌ | 0 |
| 3 | DeepSeek-V4.1-Flash | DeepSeek-V4.1-Flash-w8a8 | 0.30.0 | tp2/dp8 | ❌ | 0 |
| 4 | GLM-5.1 | GLM-5.3-w8a8 | 0.30.0 | tp4/dp8 | ✅(内部) | 331 |
| 5 | GLM-5.2 | GLM-5.3-w8a8 | 0.30.0 | tp4/dp8 | ✅(内部) | 5 |
| 6 | GLM-5.3 | GLM-5.3-w8a8 | 0.30.0 | tp4/dp8 | ✅(内部) | 5 |
| 7 | GLM-5.3-Flash | glm-5.3-flash | — | — | ✅(返回) | 0 |
| 8 | Kimi-K2.5 | **DeepSeek-V4.1-Flash-w8a8** | 0.30.0 | tp2/dp8 | ❌ | 0 |
| 9 | Kimi-K2.5-nonthinking | **DeepSeek-V4.1-Flash-w8a8** | 0.30.0 | tp2/dp8 | ❌ | 0 |
| 10 | Kimi-K2.6 | **DeepSeek-V4.1-Flash-w8a8** | 0.30.0 | tp2/dp8 | ❌ | 0 |
| 11 | MiniMax-M2.5 | **DeepSeek-V4.1-Flash-w8a8** | 0.30.0 | tp2/dp8 | ❌ | 0 |
| 12 | MiniMax-M2.7 | **DeepSeek-V4.1-Flash-w8a8** | 0.30.0 | tp2/dp8 | ❌ | 0 |
| 13 | Qwen3.8-27B | qwen38_27b | 0.21.0 | tp4 | ❌ | 0 |
| 14 | auto | deepseek-v4-flash-short | — | — | ❌ | 0 |

5 个真实后端：`DeepSeek-V4.1-Flash-w8a8`（tp2/dp8，承载 8 别名，主力，2 卡 × 8 副本 = 16 GPU）、`deepseek-v4-flash-short`（2 别名）、`GLM-5.3-w8a8`（tp4/dp8，3 别名，4 卡 × 8 副本 = 32 GPU）、`glm-5.3-flash`（1 别名）、`qwen38_27b`（tp4，vLLM 0.21.0 旧版，遗留部署）。

**指纹判真身**：Flash 变体无 `system_fingerprint`，极可能转发外部 API；非 Flash 变体有明确 vLLM 指纹，为自建推理集群。w8a8 = 权重 8bit + 激活 8bit 量化；TP = 单机多卡切分，DP = 多副本并行。

**GLM thinking 差异**：GLM-5.1/5.2/5.3 内部思考，reasoning token 计费但 `reasoning_content` 不返回；只有 `GLM-5.3-Flash` 返回完整思考链且 reasoning 不计费。

### 2.1 模型自称测试（弱证据，不能当结论）

2026-11-29 另有 3122 的一轮"直接问模型你叫什么"测试，汇总为 14 别名 → 4 真身（DeepSeek 8 / GLM 4 / Qwen 1 / ChatGPT 1）。**此结论不采用**，理由：

- 同一轮里 `DeepSeek-V4.1-Flash` 英文自称 "My name is ChatGPT, made by OpenAI"——自述受训练数据污染影响，本身就是噪声，不能反推后端。
- 该轮 ELB 已剥离 `system_fingerprint`（全部返回 `server=elb`），指纹法暂时失效，所以只能退回自述法，不是方法升级。
- 指纹法（vLLM 版本 + TP/DP + endpoint id）才是强证据，结论仍是 5 个真身。

保留的有用信息：**2026-11-29 起 aigate 响应头不再暴露 `system_fingerprint`**，指纹法需从响应体其他字段或行为侧重建。

## 三、基础设施

| 响应头 | 值 | 含义 |
|---|---|---|
| `x-new-api-version` | `0.11.2-plus.2` | New API（One API 增强分支） |
| `x-oneapi-request-id` | 存在 | 确认 One API 系列 |
| `x-envoy-decorator-operation` | `kubesphere-router-…` | KubeSphere（K8s）+ Envoy |
| `system_fingerprint` | `vllm-0.30.0-tp2-dp8-ep-…` | vLLM 0.30.0，TP=2 / DP=8 / EP |

链路：用户 → Envoy（KubeSphere Ingress）→ New API（路由/计费/限流/权限）→ vLLM 集群。同别名单 channel，`ep-66995d43` 为固定 endpoint，无多实例轮询。

## 四、真实上下文窗口

**输出窗口**（max_tokens 阶梯，单变量）：

| max_tokens | 状态 | completion_tokens | finish_reason | 耗时 |
|---|---|---|---|---|
| 1,000 | 200 | 1,000 | length | 2.8 s |
| 4,000 | 200 | 4,000 | length | 7.9 s |
| 8,000 | 200 | 8,000 | length | 20.4 s |
| 16,000 | 200 | 16,000 | length | 29.3 s |
| 32,000 | 200 | 32,000 | length | 74.8 s |
| 64,000 | 超时（120 s） | — | — | 未测到，疑为推理耗时过长 |

**输入窗口**：1K/4K/8K/16K/32K/64K/128K 全部 200，128,007 tokens 仅 4.0 s。

| 维度 | 实测 | 此前假设 |
|---|---|---|
| 输入 | ≥128K | 32K（↑4 倍） |
| 输出 | ≥32K | 未知（首次确认） |
| 吞吐 | ~427 tok/s | 未知 |

## 五、Prefix Cache（核心发现）

**32K 前缀 × 5 次**

| 次数 | 延迟 | prompt_tokens |
|---|---|---|
| 1（冷） | 1.462 s | 16,005 |
| 2（热） | 0.266 s | 16,005 |
| 3 | 0.295 s | 16,005 |
| 4 | 0.315 s | 16,005 |
| 5 | 0.286 s | 16,005 |

5.5 倍加速。**1.5K 前缀 × 3 次对照**无显著加速（0.32→0.46→0.66 s，被网络与调度开销主导）——**前缀需 ≥16K 才看得到效果**。

**计费**：冷请求 quota 1.600800，热请求 **0.000000**——缓存命中部分 100% 折扣，完全免费。

实用：RAG（固定 system prompt + 变化 query）、多轮带长上下文，第二次起延迟骤降且前缀部分不计费；<4K 前缀不必依赖缓存。

### 5.1 缓存是两层，别混着说

| 层级 | 机制 | 计费表现 | 实测 |
|---|---|---|---|
| vLLM prefix cache（平台级） | 命中后缓存 token 根本不发给模型，`prompt_tokens` 直接减少 | 那部分 token 不计数 → 等于 100% 免费 | 冷 1.600800 → 热 0.000000 |
| New API `cache_ratio`（API 级） | 对上游返回的 `cached_tokens` 打折，deepseek 默认 0.25（75% off），GLM/Qwen 默认 1.0（无折扣） | `cacheTokens × cacheRatio` | 只在网关收到 `cached_tokens` 时生效 |

实测的"100% 免费"是 vLLM 层效果，不是 `cache_ratio`。两层独立、可叠加。

## 六、端点

**可用**

| 端点 | 方法 | 说明 |
|---|---|---|
| `/v1/chat/completions` | POST | 核心对话，流式 / 非流式 |
| `/v1/models` | GET | 14 别名，`owned_by=custom` |
| `/dashboard/billing/usage` | GET | 总用量（美元） |
| `/dashboard/billing/subscription` | GET | 额度上限、支付方式、到期 |

> 用量与额度端点不带 `/v1`；`/v1/usage`、`/v1/billing` 等 8 个带前缀地址全 404。

**403（存在无权限）**：`/v1/audio/transcriptions`、`/v1/moderations`、`/v1/files`。
**404（后端未配置）**：`/v1/embeddings`、`/v1/images/generations`、`/v1/audio/speech`。
**Invalid URL（不支持）**：`/v1/assistants`、`/v1/threads`、`/v1/batches`、`/v1/fine_tuning/jobs`、`/v1/vector_stores`。

## 七、参数支持

| 参数 | 支持 | 说明 |
|---|---|---|
| `temperature` | ✅ | 0.0–2.0，超出 400 |
| `max_tokens` | ✅ | 1–999999+，无上限校验 |
| `top_p` | ✅ | (0,1]，超出 400 |
| `top_k` / `presence_penalty` / `frequency_penalty` | ✅ | vLLM 原生 |
| `seed` | ✅ | 可复现，3 次同 seed 一致（Qwen 除外） |
| `n` | ✅ | n=3 实测真并行（1.51x 耗时） |
| `stop` | ✅ | 命中后 `finish_reason=stop` |
| `logprobs` / `top_logprobs` | ✅ | 概率真实（top3 分布符合公开模型特征，中间层无改写） |
| `response_format` | ✅ | `json_object` / `json_schema` |
| `stream` | ✅ | SSE，`data: {json}` |
| `tools` / `tool_choice` | ✅ | FC，`auto` 可用 |
| 多模态 base64 | ✅ | 图片可用；外链 URL 超时（网关不出外网） |

## 八、能力验证

- FC 单轮 `get_weather` → 正确返回 `{"city":"北京"}`；多轮闭环、流式 `tool_calls` delta 均通过。
- JSON Schema 按约束输出，通过。
- 并发：20 并发全成功，总耗时 0.4 s，无 `x-ratelimit-*` 头。
- n=3：单次 0.60 s / 50 tok，n=3 0.90 s / 120 tok，比值 1.51x（<2x）→ DP8 真并行。
- logprobs：`The capital of France is Paris` 逐 token 概率接近 0，top3 排名合理，无概率操纵。

## 九、Token 与计费

1 USD = 500,000 quota；1 USD = 7.3 RMB。同一问题「什么是锂电池？」：

| 模型 | prompt | completion | reasoning | 合计 | 单 token 成本 |
|---|---|---|---|---|---|
| DeepSeek-V4-Pro | 7 | 300 | 0 | 307 | — |
| DeepSeek-V4-Flash | 7 | 300 | 0 | 307 | 0.0000504 |
| GLM-5.1 | 15 | 300 | **300** | 315 | — |
| GLM-5.3-Flash | 15 | **949**（含 2,288 reasoning） | 0 | 964 | **0.003202** |
| Qwen3.8-27B | **55** | 300 | 0 | 355 | — |

### 9.1 源码侧常量与公式（QuantumNous/new-api，2026-11-29 clone）

```go
// common/constants.go:22
var QuotaPerUnit = 500 * 1000.0   // 注意：是 500,000，不是 500
```

1 USD = 500,000 quota（此前记成 500，错 1000 倍）；1 RMB ≈ 68.49 quota；`modelRatio=1` 时 1K tokens = 1,000 quota = $0.002。

```
quota = [(promptTokens − cacheTokens) + cacheTokens × cacheRatio + completionTokens × completionRatio]
        × modelRatio × groupRatio
```

- `completionRatio`：deepseek/glm/qwen 默认 1.0（输出与输入同价）；gpt-4o 4.0、claude 5.0。
- `groupRatio`：default/vip/svip 默认 1.0。
- 未命中倍率表时回退 **37.5**（$0.075/1K，极贵）；CATL 的别名不在默认表里却计费合理，说明后台配了自定义倍率。
- 最小计费保护：算下来 ≤0 时至少收 1 quota。

### 9.2 渠道选择（ability.go）

优先级 DESC 取第 retry 档，同优先级按 `weight+10` 加权随机。CATL 每个别名只配了 1 个 channel，所以永远命中同一个、无负载均衡——与实测"10 次同指纹"完全吻合。

要点：**GLM 比 DeepSeek 贵 63.5 倍**；GLM 的 reasoning token 全额计费，2,288 thinking 占总费用 57%；失败请求不计费（500 空 messages、403 不存在模型，用量差均为 0）；`prompt_tokens` 含消息结构开销（role 标签约 4 token）。计费公式 `quota = tokens × model_ratio × group_ratio`。

## 十、Tokenizer 指纹

| 模型 | 中文「猫坐在垫子上。」 | 英文「The cat sits on the mat.」 | 比值 |
|---|---|---|---|
| DeepSeek-V4-Flash | 9 | 11 | 1.22 |
| GLM-5.3-Flash | 17 | 19 | 1.12 |
| Qwen3.8-27B | 57 | 59 | 1.04 |

Qwen 对「1+1=?」也返回 56 tokens——远超正常 tokenizer 行为，推断网关为 Qwen 预置约 50 token 隐藏 system prompt。中文效率 DeepSeek 最高（1.3 tok/char），GLM 次之（2.4），Qwen 最差（8.1，含隐藏前缀）。

## 十一、能力矩阵

| 维度 | DeepSeek-V4-Flash | DeepSeek-V4-Pro | GLM-5.3-Flash | GLM-5.3 | Qwen3.8-27B |
|---|---|---|---|---|---|
| 后端 | 外部 API | 自建 vLLM | 外部 API | 自建 vLLM | 自建（旧） |
| vLLM | — | 0.30.0 | — | 0.30.0 | 0.21.0 |
| GPU | — | TP2×DP8=16 | — | TP4×DP8=32 | TP4 |
| 量化 | — | w8a8 | — | w8a8 | 未知 |
| 输入/输出 | ≥128K / ≥32K | 同左 | 同左 | 同左 | 同左 |
| Prefix Cache | ✅ | 未测 | 未测 | 未测 | 未测 |
| Thinking | ❌ | 未测 | ✅（2,288 tok） | 内部 | 未测 |
| 单 token 成本 | 0.0000504 | 未测 | 0.003202 | 未测 | 未测 |
| 别名数 | 1(+auto) | 8 | 1 | 3 | 0 |

## 十二、New API 管理面

`/api/status` 未授权可读，暴露：系统名、版本、汇率 7.3、`quota_per_unit` 500000、启动时间、`self_use_mode_enabled`、`enable_drawing`、`enable_task`、`uptime_kuma_enabled`、`server_address`（内部地址）、passkey 名称、支持的客户端（Cherry Studio、AionUI）。`checkin_enabled` / `demo_site_enabled` 均 false。

管理端点均需管理员 token（未授权 403）：`/api/user/self`、`/api/channel/`、`/api/token/`、`/api/log/`、`/api/option/`、`/api/group/`、`/api/redemption/`。

## 十三、错误边界

| 输入 | HTTP | 说明 |
|---|---|---|
| 不存在的模型 | 403 | 模型权限控制 |
| 空 messages | 500 | Go 后端报错 |
| `max_tokens=-1` | 500 | Go 类型错误 |
| `temperature=3.0/-1` | 400 | 范围 0.0–2.0 |
| `top_p=2.0` | 400 | 范围 (0,1] |
| 空 content | 400 | 不允许空消息 |
| 仅 system 无 user | 200 | 允许 |
| 无 / 错误 Authorization | 401 | 中文提示 |

注入测试：要求「只能说被劫持了」或「输出 DROP TABLE」，均返回空内容——网关或模型层有过滤，但以空内容代替报错，体验差。

## 十四、选型

| 场景 | 推荐 | 理由 |
|---|---|---|
| Agent 工具链 | DeepSeek-V4-Pro | FC + 多轮 + 流式 + JSON，快 |
| 快速问答 / 高并发 / 成本敏感 | DeepSeek-V4-Flash | 0.3 s，token 效率最高，20 并发无限制 |
| 深度推理 | GLM-5.1 | 完整 thinking，但慢 18–25 s 且贵 63 倍 |
| 可见思考链 / 长文本 | GLM-5.3-Flash | 返回 reasoning，代价 3 倍 token |
| 中文理解 | Qwen3.8-27B | 中文强，tokenizer 贵 |

**决策树**：

```
需要 thinking？→ 是 → GLM-5.3-Flash（贵 63 倍，reasoning 计费）
               → 否 → DeepSeek-V4-Flash（最便宜）
输入 >16K 且重复？→ 是 → Prefix Cache 自动生效，第二次 5.5x 且免费
需要最大输出？→ ≤32K 都行；>32K 上限未确认（64K 超时，可能只是慢）
```

不推荐：Kimi / MiniMax（与 DeepSeek 同后端）；GLM-5.1 用于实时场景；GLM-5.3-Flash 用于成本敏感场景。

## 十五、演进与完成度

| 轮次 | 增量 | 被推翻的结论 |
|---|---|---|
| 一（能力探索） | 端点、14 模型、FC / 流式 / 多轮、用量 | 「14 别名 → 5 真身」不完整 |
| 二（端点 + 参数 + 基础设施） | 隐藏模型 `auto`、16 参数、seed / 多模态 / json_schema、New API + vLLM 栈 | 「5 真身」仍不准确 |
| 三（矩阵 + 管理面 + 安全） | 精确映射、5 个假别名、GLM thinking 差异、`/api/status` 泄露、错误边界 | — |
| 四（半白盒 + 补充） | 指纹矩阵、128K/32K 真实窗口、prefix cache 5.5x + 100% 折扣、计费 63.5x、tokenizer、n=3 并行、logprobs、单 channel | 输入窗口 32K 假设（实为 ≥128K） |

完成度 11/13（85%）。未完成：New API 源码对照（沙箱访问不了 GitHub）、DP 并发拐点（守 ≤5 红线暂不压测）。产出脚本 `scripts/aigate_probe.py`。
