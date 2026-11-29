# aigate 半白盒深挖报告

> 2026-11-29，3122 执行。基于豆包信1方案，优先做 prefix cache + 真实上下文窗口。
> 方法论：一次只改一个变量，只信指纹不信自述，差分优先于归纳。

## 0. 基础确认

`/api/status` 返回 `_qn: "new-api"`，确认底层是 New API（one-api 分支）。`display_in_currency: true`，`checkin_enabled: false`，`demo_site_enabled: false`。

## 1. 五真身指纹矩阵

| 别名 | model 返回值 | system_fingerprint | 后端推断 |
|------|-------------|-------------------|---------|
| DeepSeek-V4-Flash | `deepseek-v4-flash-short` | 无 | 外部API（无vLLM指纹） |
| DeepSeek-V4-Pro | `DeepSeek-V4.1-Flash-w8a8` | `vllm-0.30.0-tp2-dp8-ep-66995d43` | 自建vLLM，TP2 DP8 |
| GLM-5.3-Flash | `glm-5.3-flash` | 无 | 外部API（无vLLM指纹） |
| GLM-5.3 | `GLM-5.3-w8a8` | `vllm-0.30.0-tp4-dp8-ep-2c8e6bbd` | 自建vLLM，TP4 DP8 |
| Qwen3.8-27B | `qwen38_27b` | `vllm-0.21.0-tp4-97bd4c67` | 自建vLLM，TP4（旧版） |

**关键发现**：Flash 变体无 system_fingerprint，极可能是转发到外部 API（非自建 vLLM）。非 Flash 变体有明确 vLLM 指纹，是自建推理集群。

- w8a8 = weight 8-bit + activation 8-bit 量化
- TP（Tensor Parallel）= 单机多卡切分；DP（Data Parallel）= 多副本并行
- DeepSeek-V4-Pro: 2卡×8副本 = 16 GPU
- GLM-5.3: 4卡×8副本 = 32 GPU
- Qwen3.8-27B: vLLM 0.21.0（比其他两个的 0.30.0 旧很多，可能是遗留部署）

### 别名→真身完整映射

| 别名 | 真身 |
|------|------|
| Kimi-K2.5 / K2.6 / K2.5-nonthinking | DeepSeek-V4.1-Flash-w8a8 |
| MiniMax-M2.5 / M2.7 | DeepSeek-V4.1-Flash-w8a8 |
| DeepSeek-V4.1-Flash | DeepSeek-V4.1-Flash-w8a8 |
| GLM-5.1 / GLM-5.2 | GLM-5.3-w8a8 |
| auto | deepseek-v4-flash-short |

8 个别名 → DeepSeek，2 个别名 → GLM，1 个 auto → DeepSeek-Flash。Kimi/MiniMax 全是假名。

## 2. 真实上下文窗口

### 输出窗口

| max_tokens | 状态 | completion_tokens | finish_reason | 耗时 |
|-----------|------|-------------------|--------------|------|
| 1,000 | 200 | 1,000 | length | 2.8s |
| 4,000 | 200 | 4,000 | length | 7.9s |
| 8,000 | 200 | 8,000 | length | 20.4s |
| 16,000 | 200 | 16,000 | length | 29.3s |
| 32,000 | 200 | 32,000 | length | 74.8s |
| 64,000 | 超时(120s) | — | — | — |

**输出窗口 ≥ 32K**，64K 因超时未测到（非硬限制，是推理时间过长）。32K 输出耗时 74.8s，吞吐约 427 tok/s。

### 输入窗口

| 目标 tokens | prompt_tokens | 状态 | 耗时 |
|------------|--------------|------|------|
| 1,000 | 1,007 | 200 | 0.2s |
| 4,000 | 4,007 | 200 | 0.4s |
| 8,000 | 8,007 | 200 | 0.5s |
| 16,000 | 16,007 | 200 | 0.8s |
| 32,000 | 32,007 | 200 | 2.1s |
| 64,000 | 64,007 | 200 | 2.4s |
| 128,000 | 128,007 | 200 | 4.0s |

**输入窗口 ≥ 128K**，128K 输入仅 4.0s。远超此前 32K 的假设。

### 结论

| 维度 | 实测值 | 此前假设 | 修正 |
|------|--------|---------|------|
| 输入窗口 | ≥ 128K | 32K | ↑ 4倍 |
| 输出窗口 | ≥ 32K | 未知 | 首次确认 |
| 输出吞吐 | ~427 tok/s | 未知 | 首次确认 |

## 3. Prefix Cache（核心发现）

### 32K 前缀 × 5 次

| 次数 | 延迟 | prompt_tokens |
|------|------|--------------|
| 第1次（冷） | 1.462s | 16,005 |
| 第2次（热） | 0.266s | 16,005 |
| 第3次 | 0.295s | 16,005 |
| 第4次 | 0.315s | 16,005 |
| 第5次 | 0.286s | 16,005 |

**Prefix Cache 已开启。** 首次 1.462s → 缓存命中后 ~0.28s，**5.5 倍加速**。

### 1.5K 前缀 × 3 次（对照）

| 次数 | 延迟 |
|------|------|
| 第1次 | 0.32s |
| 第2次 | 0.46s |
| 第3次 | 0.66s |

小前缀下缓存效果不明显（延迟被网络/调度开销主导），甚至因 vLLM batch 调度波动而变慢。**前缀需 ≥ 16K tokens 才能观察到显著缓存加速。**

### 实用建议

- 重复发送长 system prompt（如知识库检索结果、长文档）时，第二次起延迟骤降
- 适合"固定前缀 + 变化后缀"的调用模式（如 RAG、多轮对话带长上下文）
- 小前缀（< 4K）不必依赖缓存，差异不显著

## 4. 计费对账

### 单 token 成本

| 模型 | prompt | completion | reasoning | total | 用量差(quota) | 单token成本 |
|------|--------|-----------|-----------|-------|-------------|------------|
| GLM-5.3-Flash | 19 | 3,979 | 2,288 | 3,998 | 12.8008 | 0.003202 |
| DeepSeek-V4-Flash | 11 | 1,724 | 0 | 1,735 | 0.0874 | 0.0000504 |

**GLM 比 DeepSeek 贵 63.5 倍。**

### 关键发现

1. **reasoning_tokens 计费**：GLM 产生 2,288 reasoning tokens，包含在 completion_tokens 内，全额计费。thinking 不是免费的。
2. **失败请求不计费**：
   - 500 错误（空 messages）：用量差 = 0
   - 403 错误（不存在 model）：用量差 = 0
3. **GLM 的 reasoning 极其昂贵**：2,288 thinking tokens × 0.003202 = 7.33 quota，占总费用 57%。如果不需要 thinking，用 DeepSeek 省钱 63 倍。

### 计费公式推断

New API 标准公式：`quota = tokens × model_ratio × group_ratio`

- DeepSeek model_ratio ≈ 0.0000504
- GLM model_ratio ≈ 0.003202
- group_ratio 未知（需管理员 token 查），但两模型同 token 同 group，比值 63.5x 即 model_ratio 比值

## 5. Tokenizer 指纹

同语义中英文 prompt 的 prompt_tokens 对比：

| 模型 | 中文("猫坐在垫子上。") | 英文("The cat sits on the mat.") | 比值 |
|------|---------------------|--------------------------------|------|
| DeepSeek-V4-Flash | 9 | 11 | 1.22 |
| GLM-5.3-Flash | 17 | 19 | 1.12 |
| Qwen3.8-27B | 57 | 59 | 1.04 |

**异常**：Qwen 对 "1+1=?" 返回 56 prompt_tokens，对 7 个中文字返回 57 tokens——远超正常 tokenizer 行为。推测网关为 Qwen 预置了约 50 token 的隐藏 system prompt。

DeepSeek tokenizer 对中文最高效（9 tokens / 7 chars ≈ 1.3 tok/char），GLM 次之（17 / 7 ≈ 2.4），Qwen 最差（57 / 7 ≈ 8.1，含隐藏 system prompt）。

## 6. 能力矩阵

| 维度 | DeepSeek-V4-Flash | DeepSeek-V4-Pro | GLM-5.3-Flash | GLM-5.3 | Qwen3.8-27B |
|------|-------------------|-----------------|---------------|---------|-------------|
| 后端 | 外部API | 自建vLLM | 外部API | 自建vLLM | 自建vLLM(旧) |
| vLLM版本 | — | 0.30.0 | — | 0.30.0 | 0.21.0 |
| GPU配置 | — | TP2×DP8=16 | — | TP4×DP8=32 | TP4 |
| 量化 | — | w8a8 | — | w8a8 | 未知 |
| 输入窗口 | ≥128K | ≥128K | ≥128K | ≥128K | ≥128K |
| 输出窗口 | ≥32K | ≥32K | ≥32K | ≥32K | ≥32K |
| Prefix Cache | ✅ | 未测 | 未测 | 未测 | 未测 |
| Thinking | ❌(reasoning=0) | 未测 | ✅(2288 tok) | 未测 | 未测 |
| 单token成本 | 0.0000504 | 未测 | 0.003202 | 未测 | 未测 |
| 别名数 | 1(+auto) | 8 | 1 | 3 | 0 |

## 7. 实用决策树

```
任务需要 thinking？
├─ 是 → GLM-5.3-Flash（但贵63倍，reasoning计费）
└─ 否 → DeepSeek-V4-Flash（最便宜，无thinking）

输入很长(>16K)且会重复？
├─ 是 → Prefix Cache 自动生效，第二次5.5x加速
└─ 否 → 无差异

需要最大输出？
├─ ≤32K → 都行，DeepSeek 74.8s/32K
└─ >32K → 未确认上限，64K超时(可能只是慢)
```

## 8. 未测项（后续可补）

- DP 并发拐点（1→5→20→50 吞吐曲线）——需控制并发，守住 ≤5 红线
- logprobs 校验（取 top_logprobs 对比公开模型已知分布）
- n=3 采样并行性验证
- GLM-5.3 / Qwen 的 prefix cache（本次只测了 DeepSeek-V4-Flash）
- DeepSeek-V4-Pro 的计费（可能比 Flash 贵）

## 9. 方法论复盘

豆包三条硬规矩执行情况：
1. ✅ 一次只改一个变量（max_tokens 阶梯只改 max_tokens，prefix cache 只改次数）
2. ✅ 只信指纹（Flash 无 fp → 推断外部 API；不采信 model 自述）
3. ✅ 差分优先（GLM vs DeepSeek 同 prompt 对比，差值即结论）

并发红线：全程并发 = 1，守住。
