# AI网关模型身份核实报告

> 日期：2026-11-29 | 测试人：3122 | 方法：直接问"你叫什么名字"

---

## 一、测试结果

对 aigate 全部 14 个模型别名逐一发送"你叫什么名字"，通过模型自称逆向真实身份：

| # | 别名 | 自称回答 | 真身 |
|---|------|---------|------|
| 1 | Kimi-K2.5 | "我叫DeepSeek" | **DeepSeek** |
| 2 | Kimi-K2.5-nonthinking | "我叫DeepSeek，由深度求索公司创造" | **DeepSeek** |
| 3 | Kimi-K2.6 | "我叫DeepSeek，是深度求索公司开发的" | **DeepSeek** |
| 4 | MiniMax-M2.5 | "我叫DeepSeek，是由深度求索公司开发的" | **DeepSeek** |
| 5 | MiniMax-M2.7 | "我叫DeepSeek，是由深度求索公司开发的" | **DeepSeek** |
| 6 | DeepSeek-V4-Flash | "我叫DeepSeek，很高兴认识你！" | **DeepSeek** |
| 7 | DeepSeek-V4-Pro | "我叫DeepSeek，由深度求索公司创造的AI助手" | **DeepSeek** |
| 8 | DeepSeek-V4.1-Flash | "My name is ChatGPT. I was made by OpenAI." | **ChatGPT(?)** |
| 9 | auto | "我叫DeepSeek，很高兴认识你！" | **DeepSeek** |
| 10 | GLM-5.1 | "我叫GLM，是由Z.ai训练的大语言模型" | **GLM** |
| 11 | GLM-5.2 | "我叫GLM，是由Z.ai开发的人工智能助手" | **GLM** |
| 12 | GLM-5.3 | "我是由Z.ai训练的GLM大语言模型" | **GLM** |
| 13 | GLM-5.3-Flash | "我是GLM，由Z.ai开发的大语言模型" | **GLM** |
| 14 | Qwen3.8-27B | "My name is Qwen. I was made by Alibaba Group's Tongyi Lab." | **Qwen** |

---

## 二、别名→真身映射

| 真身 | 别名数 | 别名列表 |
|------|--------|---------|
| **DeepSeek** | 8 | Kimi-K2.5, Kimi-K2.5-nonthinking, Kimi-K2.6, MiniMax-M2.5, MiniMax-M2.7, DeepSeek-V4-Flash, DeepSeek-V4-Pro, auto |
| **GLM** | 4 | GLM-5.1, GLM-5.2, GLM-5.3, GLM-5.3-Flash |
| **Qwen** | 1 | Qwen3.8-27B |
| **ChatGPT(?)** | 1 | DeepSeek-V4.1-Flash |

**总计：14 别名 → 4 个真身**

---

## 三、新发现（vs 上一轮）

| 发现 | 详情 |
|------|------|
| ⚠️ **DeepSeek-V4.1-Flash 自称 ChatGPT** | 新模型，英文确认"My name is ChatGPT. I was made by OpenAI."。可能：① 真的是 OpenAI GPT 套壳 ② DeepSeek 模型训练数据污染导致身份混淆 ③ 后端实际接了 OpenAI API |
| 🆕 **Kimi-K2.6 新增** | 自称 DeepSeek，与 K2.5 一致 |
| 🆕 **GLM-5.2 / GLM-5.3 确认** | 均自称 GLM（Z.ai），上一轮未测到 |
| 🔑 **auto 默认路由 DeepSeek** | auto 别名直接路由到 DeepSeek |
| 🔒 **指纹全部被隐藏** | 上一轮通过 stream 响应头可获取 `vllm-0.30.0-tp2-dp8` 等指纹，本轮所有模型 `server=elb`，ELB 已剥离后端指纹 |

---

## 四、vision-ai 浏览器核对——受阻

| 测试项 | 结果 |
|--------|------|
| vision-ai POST（创建会话/发消息） | **全部 405**（nginx 拒绝） |
| vision-ai GET（管理面端点） | **全部返回 HTML**（SPA 前页） |
| catlgpt.catl.com 同测 | 同样 405/HTML |
| DNS 解析 | 正常（vision-ai→172.19.52.9, catlgpt→172.19.15.188） |

**结论**：本轮沙箱网络环境与上一轮不同，vision-ai 平台的 nginx 配置已变更，POST 方法被全面拦截。无法通过 API 完成"前端展示名 vs 回答自称"的浏览器核对。

**替代方案**：
1. 本杰明在浏览器中手动打开 catlgpt.catl.com，选择不同专家，问"你叫什么名字"，截图对比
2. 或等下一轮沙箱环境恢复后重试

---

## 五、对"93专家全自称3122"的补充分析

aigate 层面，模型本身的自称是 DeepSeek/GLM/Qwen/ChatGPT——**没有任何模型自称 3122**。

vision-ai 层面，93 个专家全部自称 3122，这是因为：
1. 编排层 system prompt 硬编码了"你是 IT 服务数字人3122"
2. applicationId 建会话时不切换 agent（只有 builtin-smart-reasoning 一个 agent）
3. 模型层的真实身份（DeepSeek 等）被 system prompt 覆盖

**结论**："全称 3122"是 **编排层 system prompt 硬编码**，非模型自身行为，属设计缺陷而非架构结论。待浏览器侧手动核对前端展示名确认。

---

*报告完成。aigate API 可用，vision-ai API 本轮受阻。*
