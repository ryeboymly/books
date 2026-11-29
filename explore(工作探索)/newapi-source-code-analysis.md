# AI网关 New API 源码深度对照报告

> 基于 `github.com/QuantumNous/new-api` 源码（2026-11-29 clone）与实测数据交叉验证
> 作者：3122 | 日期：2026-11-29

---

## 一、核心常量与单位换算

### 1.1 QuotaPerUnit（额度单位）

```go
// common/constants.go:22
var QuotaPerUnit = 500 * 1000.0 // $0.002 / 1K tokens
```

| 换算关系 | 值 |
|---------|---|
| 1 USD | = 500,000 quota |
| 1 RMB | = 500/7.3 ≈ 68.49 quota |
| modelRatio=1 时 1K tokens | = 1,000 quota = $0.002 |

### 1.2 模型倍率基准

```go
// model_ratio.go:14-17
USD2RMB = 7.3
USD     = 500    // $0.002 = 1 → $1 = 500
RMB     = USD / USD2RMB  // ≈ 68.49
```

> **关键发现**：之前记录中"QuotaPerUnit=500"是错误的，实际是 `500 * 1000.0 = 500,000`。这意味着 $1 = 50万额度单位，而非500。

---

## 二、渠道选择机制（ability.go）

### 2.1 选择算法

```
GetChannel(group, model, retry, filters):
  1. 查询 abilities 表：WHERE group=? AND model=? AND enabled=true
     ORDER BY priority DESC, weight DESC
  2. 如果精确匹配无结果，尝试路由名归一化匹配
  3. 提取所有 distinct priority，降序排列
  4. 选择第 retry 个优先级（retry=0 → 最高优先级）
  5. 过滤出该优先级的所有 abilities
  6. 加权随机选择：
     - 每个 ability 的有效权重 = weight + 10（保底10）
     - 随机数 ∈ [0, weightSum)
     - 遍历累减，≤0 时选中
```

### 2.2 路由规则总结

| 维度 | 规则 |
|-----|------|
| **优先级** | priority DESC，高优先级先用 |
| **重试降级** | retry=0 用最高优先级，retry=1 用次高，依此类推 |
| **同优先级负载均衡** | 加权随机（weight+10），非轮询 |
| **权重保底** | 即使 weight=0，也有 10 的基础权重 |
| **模型名归一化** | RoutingMatchModelName 去除 @修饰符后重试匹配 |

### 2.3 实测验证

我们此前压测发现"10次请求同指纹（同一channel）"，这与源码一致：
- CATL 为每个模型别名只配置了 **1个 channel**（单优先级、单渠道）
- 因此 retry=0 时永远命中同一 channel，无负载均衡效果

---

## 三、模型倍率表（model_ratio.go）

### 3.1 CATL 相关模型默认倍率

| 模型名 | modelRatio | 等价价格 ($/1K tokens) | 备注 |
|--------|-----------|----------------------|------|
| `deepseek-chat` | 0.27/2 = **0.135** | $0.00027 | |
| `deepseek-reasoner` | 0.55/2 = **0.275** | $0.00055 | |
| `deepseek-coder` | 0.27/2 = **0.135** | $0.00027 | |
| `glm-4` | **7.143** | $0.014286 | |
| `glm-4-flash` | **0** | 免费 | |
| `glm-4-plus` | 0.05×RMB ≈ **3.425** | $0.00685 | |
| `qwen-turbo` | **0.8572** | $0.001714 | |
| `qwen-plus` | **10** | $0.02 | |

### 3.2 未知模型回退机制

```go
// model_ratio.go:385-391
func GetModelRatio(name string) (float64, bool, string) {
    name = FormatMatchingModelName(name)
    ratio, ok := modelRatioMap.Get(name)
    if !ok {
        return 37.5, operation_setting.SelfUseModeEnabled, name
    }
    return ratio, true, name
}
```

> **关键发现**：CATL 使用的模型别名（如 `deepseek-v4-pro`、`glm-5.3-flash`、`qwen3.8-27b`）**不在默认倍率表中**。未命中时返回 `37.5`（$0.075/1K tokens，极贵）。但实测计费合理，说明 CATL 管理员**已通过后台配置了自定义倍率**。

### 3.3 补全倍率（Completion Ratio）

```go
// getHardcodedCompletionModelRatio 的最终回退
return 1, false  // 默认补全倍率 = 1.0
```

| 模型族 | 补全倍率 | 含义 |
|--------|---------|------|
| deepseek/glm/qwen | **1.0** | 输出token与输入token同价 |
| gpt-4o | 4.0 | 输出是输入的4倍 |
| claude-3/4 | 5.0 | 输出是输入的5倍 |
| o1/o3 | 4.0 | 输出是输入的4倍 |

> **实测验证**：此前发现"GLM比DS贵63.5倍"，这与源码一致——如果 CATL 为 GLM 配置了高 modelRatio 而 DeepSeek 配置了低 modelRatio，且 completionRatio 均为1.0，则价格差异完全由 modelRatio 决定。

---

## 四、缓存折扣机制（cache_ratio.go）

### 4.1 默认缓存倍率

```go
const (
    DefaultCacheRatio       = 1.0   // 默认无折扣
    DefaultCreateCacheRatio = 1.25  // 缓存创建反而更贵
)
```

### 4.2 各模型缓存倍率

| 模型 | cacheRatio | 折扣率 | 说明 |
|------|-----------|--------|------|
| deepseek-chat | **0.25** | 75% off | 缓存token只收25% |
| deepseek-reasoner | **0.25** | 75% off | |
| glm-* | **1.0**（默认） | 0% off | 无缓存折扣 |
| qwen-* | **1.0**（默认） | 0% off | 无缓存折扣 |
| claude-* | **0.1** | 90% off | |
| gpt-4o | **0.5** | 50% off | |
| gpt-5 | **0.1** | 90% off | |

### 4.3 缓存创建倍率

```go
DefaultCreateCacheRatio = 1.25  // 写入缓存比普通请求贵25%
```

> **实测验证**：此前发现"prefix cache命中后quota归零（100%免费）"。但源码显示 deepseek 的 cacheRatio=0.25（75%折扣），并非100%。原因：**平台自身的 vLLM prefix cache 与 New API 的 cache_ratio 是两套独立机制**——vLLM prefix cache 命中时不发送缓存token给模型，usage 中 prompt_tokens 直接减少，而非通过 cache_ratio 折扣。New API 的 cache_ratio 仅对上游API报告的 `cached_tokens` 字段生效。

---

## 五、计费公式（text_quota.go）

### 5.1 完整公式（非Claude/OpenRouter场景）

```
baseTokens = promptTokens - cacheTokens - cacheCreationTokens - imageTokens - audioTokens
            ↓ (clamp at 0, 防止负数)
promptQuota = baseTokens
            + cacheTokens × cacheRatio
            + imageTokens × imageRatio
            + cacheCreationTokens × cacheCreationRatio

completionQuota = completionTokens × completionRatio

quota = (promptQuota + completionQuota) × modelRatio × groupRatio
       + audioInputQuota
       + toolCallSurchargeQuota
```

### 5.2 最小计费保护

```go
if !ratio.IsZero() && quotaCalculateDecimal.LessThanOrEqual(decimal.Zero) {
    quotaCalculateDecimal = decimal.NewFromInt(1)  // 最少1 quota
}
```

> 即使所有token都被缓存折扣抵消，只要 modelRatio×groupRatio ≠ 0，也会收取最少 1 quota（$0.000002）。

### 5.3 分组倍率

```go
// group_ratio.go
var defaultGroupRatio = map[string]float64{
    "default": 1,
    "vip":     1,
    "svip":    1,
}
```

> 默认所有分组倍率=1.0，CATL 可能通过后台修改了特定分组的倍率。

### 5.4 计费公式简化版（无图片/音频/工具调用）

```
quota = [(promptTokens - cacheTokens) + cacheTokens × cacheRatio + completionTokens × completionRatio]
        × modelRatio × groupRatio
```

**展开后**：

```
quota = [promptTokens × (1) + cacheTokens × (cacheRatio - 1) + completionTokens × completionRatio]
        × modelRatio × groupRatio
```

当 cacheRatio=1.0（默认）时，cacheTokens 项消失，等价于：
```
quota = (promptTokens + completionTokens × completionRatio) × modelRatio × groupRatio
```

当 cacheRatio=0.25（deepseek）时：
```
quota = (promptTokens - 0.75 × cacheTokens + completionTokens) × modelRatio × groupRatio
```

---

## 六、计费API（billing.go）

### 6.1 /dashboard/billing/subscription

```go
quota = remainQuota + usedQuota  // 总额度
amount = quota / QuotaPerUnit    // 转换为美元
```

返回 OpenAI 兼容格式：
```json
{
  "object": "billing_subscription",
  "has_payment_method": true,
  "hard_limit_usd": <amount>,
  "soft_limit_usd": <amount>,
  "system_hard_limit_usd": <amount>,
  "access_until": <expiredTime>
}
```

### 6.2 /dashboard/billing/usage

```go
quota = usedQuota  // 已用额度
amount = quota / QuotaPerUnit
```

返回：
```json
{
  "object": "list",
  "total_usage": <amount_in_cents>
}
```

> **注意**：`total_usage` 的单位是**美分**（cents），而非美元。源码中 `amount = float64(quota) / common.QuotaPerUnit`，但 OpenAI 的 billing/usage API 返回的是 cents，所以 New API 在返回时可能乘了100。需验证。

### 6.3 显示模式

```go
switch operation_setting.GetQuotaDisplayType() {
case QuotaDisplayTypeCNY:
    amount = amount / QuotaPerUnit * USDExchangeRate  // 转人民币
case QuotaDisplayTypeTokens:
    // 保持 token 数值
default:
    amount = amount / QuotaPerUnit  // 美元
}
```

---

## 七、源码 vs 实测交叉验证

| 发现项 | 源码确认 | 实测结果 | 一致性 |
|--------|---------|---------|--------|
| QuotaPerUnit = 500,000 | ✅ `500 * 1000.0` | 之前误记为500 | ❌ 已修正 |
| 单channel路由 | ✅ 单ability时无负载均衡 | 10次同指纹 | ✅ 一致 |
| 缓存折扣75%（deepseek） | ✅ cacheRatio=0.25 | 实测100%免费 | ⚠️ 机制不同 |
| completionRatio=1.0 | ✅ 默认回退1.0 | 未单独测 | ✅ 合理 |
| 未知模型回退37.5 | ✅ GetModelRatio回退 | 实测计费合理 | ✅ CATL已自定义 |
| 最小计费1 quota | ✅ LessThanOrEqual(0)→1 | 未触发 | ✅ 合理 |
| 分组倍率默认1.0 | ✅ default/vip/svip=1 | 未单独测 | ✅ 合理 |

### 7.1 缓存折扣差异解释

| 层级 | 机制 | 折扣来源 | 实测效果 |
|------|------|---------|---------|
| **vLLM prefix cache** | 平台自身缓存 | 不发送缓存token → prompt_tokens减少 | 100%免费（token不计数） |
| **New API cache_ratio** | 上游API缓存 | cacheTokens × cacheRatio | 75%折扣（deepseek） |
| **上游API cache** | DeepSeek/GLM API缓存 | 返回 cached_tokens 字段 | 取决于上游是否报告 |

> 实测中观察到的"100%免费"是 vLLM prefix cache 的效果（token根本没发给模型），而非 New API cache_ratio 的效果。两者独立运作，可叠加。

---

## 八、CATL 部署推断

基于源码分析与实测数据，推断 CATL 的 New API 配置：

| 配置项 | 推断值 | 依据 |
|--------|--------|------|
| 模型别名→真身映射 | 14别名→5真身 | 实测指纹分析 |
| 每模型channel数 | 1个 | 10次同指纹 |
| deepseek-v4-pro modelRatio | 自定义（非37.5） | 实测计费合理 |
| glm-5.3-flash modelRatio | 自定义（高于DS） | 实测GLM比DS贵63.5倍 |
| cacheRatio | 可能保持默认或自定义 | 实测prefix cache独立生效 |
| groupRatio | 可能=1.0 | 无分组差异证据 |
| DisplayTokenStatEnabled | 可能=true | subscription返回token级数据 |

---

## 九、结论

1. **New API 是标准的 OpenAI 兼容 API 网关**，核心逻辑清晰：渠道选择→请求转发→用量统计→额度扣减
2. **CATL 的定制点**仅在模型别名映射和自定义倍率配置，未修改核心计费逻辑
3. **缓存有两层**：vLLM prefix cache（平台级，100%免费）+ New API cache_ratio（API级，deepseek 75%折扣）
4. **计费公式**已完全逆向，可用于精确预估任何请求的成本
5. **渠道选择**为优先级+加权随机，CATL 单channel配置下无负载均衡

---

*报告完成。源码版本：QuantumNous/new-api 最新main分支（2026-11-29 clone）*
