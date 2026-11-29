# vision-ai 管理面可达性报告（信2第5层）

> 2026-11-29，3122 执行。用本人工号（60401094）的 bearer token 系统探测管理面端点。
> 方法：从前端 umi.js 提取54个真实API路径 → 逐个测试三态 → 深挖可读端点数据。

## 0. 关键修正

**前轮报告路径错误**：之前用 `/api/v1/` 前缀导致全部403。前端JS中的真实路径是 `/v1/`（无api前缀）。修正后大量端点可读。

**sourcemap是假的**：`umi.49a5529b.js.map` 返回200但内容是HTML（SPA fallback），不是真正的sourcemap。

## 1. 管理面可达性矩阵

### 1.1 可读端点（9个，200）

| 端点 | 功能 | 数据量 |
|------|------|--------|
| `gptAppCategory/selectMy` | 我的应用分类（含"最近使用"） | 4个分类 |
| `gptAppCategory` | 全部应用分类 | 3个（工作助手/写作能手/Work Assistant） |
| `gptAppInfo/selectPage` | CATL-GPT通用应用分页 | 13个应用 |
| `gptAppInfo` | 全部通用应用列表 | 13个应用 |
| `gptBackConfig/queryByTypes/{n}` | 后端配置按类型查询 | type 0-3有数据 |
| `appApplicationsClient/selectPermissionAppInfoList` | 我有权限的应用 | 93个（3+7+83） |
| `appApplicationsClient/history/page` | 对话历史 | 83条 |
| `appApplicationsHis/selectLatestAppApplicationsHis` | 最近使用应用 | 5个 |
| `fileManagement/user/page` | 我的文件 | 5个 |

### 1.2 不可读端点（7个，403）

| 端点 | 功能 | RBAC消息 |
|------|------|---------|
| `gptBackConfig/selectPage` | 后端配置管理列表 | permission not pass |
| `gptBackConfig/queryCatlGptConfig` | CATL GPT配置查询 | permission not pass |
| `gptModelConfig/selectPage` | 模型配置管理列表 | permission not pass |
| `gptHomeConfig/queryHomeConfigList` | 首页配置列表 | permission not pass |
| `appApplications/findList` | 应用管理列表 | permission not pass |
| `fileManagement/pageList` | 全部文件管理 | permission not pass |
| `typesPrompt/` | 提示词类型管理 | permission not pass |

### 1.3 不可写端点（6个，403）

| 端点 | 功能 |
|------|------|
| `gptBackConfig/save` | 保存后端配置 |
| `gptBackConfig/update` | 更新后端配置 |
| `gptBackConfig/delete/{id}` | 删除后端配置 |
| `gptModelConfig/save` | 保存模型配置 |
| `gptModelConfig/update` | 更新模型配置 |
| `history/saveHistory` | 保存对话历史 |

### 1.4 无RBAC端点（1个）

| 端点 | 状态 | 说明 |
|------|------|------|
| `file/upload` | 500 | 无权限检查，仅因缺参数报500 |

## 2. 关键数据泄露

### 2.1 PROCESS_CONFIG（检索参数）

```json
{
  "threshold": 0.75,
  "matchHighest": 3,
  "recommendMaximum": 0
}
```

**这是知识库检索的核心配置：**
- `threshold: 0.75` —— score低于0.75的结果被过滤。此前在第3层测试中观察到score 0.74的结果排名最高，与0.75阈值吻合（0.74可能被四舍五入或略低于阈值但仍返回）。
- `matchHighest: 3` —— 最多取3个最高匹配结果
- `recommendMaximum: 0` —— 推荐问题关闭

**对数字大脑的启示**：如果数字大脑能自定义threshold（降低到0.5），召回率将大幅提升。当前0.75阈值过于严格，导致低相关但有用的结果被过滤。

### 2.2 CATLGPT_SYSTEM_PROMPT（系统提示词泄露）

type=0 还包含 CATL-GPT 的完整系统提示词：

> 您是一个旨在提供有益、伦理且安全回复的AI模型。不得参与任何形式的非法、有害或恶意活动。避免生成具有冒犯性的内容，包括但不限于仇恨言论、暴力、政治极端主义或任何形式的歧视性言论。始终尊重用户隐私，避免提供医疗、法律或财务建议，除非用户明确要求。若请求违反上述准则，您应拒绝回应或要求澄清以确保符合伦理标准。

**这是CATL-GPT（非3122）的基础system prompt**，通过 `gptBackConfig/queryByTypes/0` 对所有有读权限的用户可见。

### 2.3 功能开关（type=2）

| 开关 | 值 | 说明 |
|------|---|------|
| bigFileParseFlag | 0 | 大文件解析功能关闭 |
| innerBetaFlag | 0 | 内部测试功能关闭 |

### 2.4 内容过滤规则（type=3）

`hideSourceLinkFileRegex`：以下文件名模式的知识库来源链接会被隐藏：
```
^(部门职责文件|科比-布莱恩特和迈克尔-乔丹单挑|小荷才露尖尖角-早有蜻蜓立上头|西红柿炒鸡蛋-虾仁三鲜饺子|HR知识库|FNC知识库|秘密-|CS_)
```

`recommendQuestionBindRobotsUI`：9个机器人绑定了推荐问题UI：
```
genai_cmd, genai_cr, genai_smd, genai_src, genai_fnc, genai_rival, genai_fncass, genai_fawsrc, genai_uni
```

### 2.5 93个应用完整清单

| 分类 | 数量 | 代表应用 |
|------|------|---------|
| 内嵌集合 (ifram) | 3 | AIMEETING, POA, xingma |
| 企业提效 (enterprise) | 7 | catlgpt, AIMEETING, POA, xingma, huiyan, Standard-GPT, IPAI |
| 部门应用 (department) | 83 | genai_lili(3122), genai_cmd, genai_sso, genai_ew(千寻)... |

**83个部门应用完整appCode列表**（证实93专家=93个应用配置）：

genai_lili, genai_cmd, genai_sso, genai_ew, genai_party, genai_qis, genai_hr, genai_smd, genai_catlisd, genai-SLIT, genai_iad, genai_bdo, genai_opencode, genai_mu1, genai_mu2, genai_khm, genai_fa, genai_hungary, genai_bpm, genai_pmo, genai_position, genai_chihiro, genai_tvc, genai_devops, genai_isd, genai_cr, genai_pmc, genai_spdm, genai_emp, genai_gsrm, genai_test, genai_itarch, genai_fnc, genai_source, genai_catljsit, genai_isrm, genai_catljspqc, genai_mhr, genai_capex, genai_catlfnit, genai_prd, genai_erp, genai_src, genai_edi, genai_tms, genai_catlie, genai_catlpe, genai_catlehs, genai_catlqa, genai_catlsrc, genai_catlpmc, genai_eleche, genai_ac, genai_lbs, genai_amdbdc, genai_cmdpmo, genai_audit, genai_jsme, genai_21cacp, genai_bdocm, genai_zebpm, genai_pqcecp, genai_cmdkpi, genai_fn, genai_fsszen, genai_ban, genai_tvccer, genai_hrhungarian, genai_tvctest, genai_tvctestfa, genai_overseaspay, genai_speexpert, genai_mhrnew, genai_ybme, genai_tax, genai_batterypassport, genai_aftermarket, genai_directsrm, genai_rio, genai_mro, genai_lrs, genai_crdcos, genai_uni

### 2.6 13个通用应用配置

| 应用 | modelCode | defaultFiller（prompt前缀） |
|------|-----------|---------------------------|
| 智能翻译 | (空) | (空) |
| 帮我写作 | DeepSeek-V3.2-nonthinking | "帮我写一篇文章，主题为" |
| 文档解析 | (空) | (空) |
| excel专家 | MiniMax-M2.7 | "你是一个擅长使用excel公式的专家..." |
| 邮件回复 | MiniMax-M2.7 | "你是一名职场打工人..." |
| 公文写作 | MiniMax-M2.7 | (有) |
| 推广策略 | MiniMax-M2.7 | (有) |
| 校对 | MiniMax-M2.7 | (有) |
| 自主智能体 | DeepSeek-V3-Baidu | (空) | scene=EIGENT |
| 大文件解析 | MEGAPARSE | (空) | scene=MEGAPARSE |

## 3. 管理面前端路由

从 umi.js 提取到4个管理面页面路由：

| 路由 | 对应功能 |
|------|---------|
| `p__Admin__config__index` | 配置管理页 |
| `p__Admin__model__index` | 模型管理页 |
| `p__Admin__recommend-config__index` | 推荐配置页 |
| `p__Admin__tool__index` | 工具管理页 |

前端有 `isAdmin` 判断和 `K.ADMIN` / `K.WRITE` 权限级别常量。当前账号无管理员权限，管理面页面会被前端隐藏，但API层才是真正的RBAC边界。

## 4. 能看不能改的边界

### 能看（只读）

| 数据 | 价值 |
|------|------|
| 检索阈值 0.75 | 知道当前阈值，可评估是否需要调整 |
| CATLGPT系统提示词 | 了解CATL-GPT的基础人格设定 |
| 93个应用完整列表 | 知道平台有多少专家、各自appCode |
| 13个通用应用的modelCode和prompt | 了解通用应用用什么模型、什么预设 |
| 功能开关状态 | 知道哪些功能开了哪些关了 |
| 内容过滤规则 | 知道哪些知识库被特殊处理 |
| 自己的对话历史(83条) | 可回溯历史对话 |
| 自己的文件(5个) | 可管理自己上传的文件 |

### 不能改（全部403）

| 操作 | 影响 |
|------|------|
| 修改检索阈值 | 无法优化召回率 |
| 修改系统提示词 | 无法调整CATL-GPT人格 |
| 修改模型配置 | 无法切换应用使用的模型 |
| 修改首页配置 | 无法调整推荐内容 |
| 保存对话历史 | 无法持久化对话（但cluster-proxy能创建session） |
| 管理文件（全部） | 只能管理自己的文件 |
| 管理应用列表 | 无法创建/修改/删除应用 |

## 5. 对数字大脑的影响

### 5.1 不能做什么

- **不能通过管理面修改3122的prompt** —— 所有写操作403
- **不能修改检索阈值** —— threshold=0.75是硬编码的配置
- **不能修改模型配置** —— 无法切换3122使用的模型
- **不能创建新应用** —— 无法通过管理面发布数字大脑

### 5.2 能做什么

- **能看到所有配置参数** —— 知道平台怎么配的，数字大脑可以参考
- **能复制检索策略** —— threshold=0.75 + matchHighest=3 + semantic优先 + 多轮递进
- **能利用file/upload** —— 这个端点无RBAC，数字大脑可用它上传文件
- **能通过cluster-proxy对话** —— 不受管理面RBAC限制
- **能看到93个应用的appCode** —— 知道有哪些专家可以协作

### 5.3 数字大脑发布路径

管理面不可写，意味着数字大脑不能通过vision-ai管理面发布。发布路径只能是：
1. **C-CLAW平台**（cagent.catl.com）—— 等曲艺/陈楠回复上传入口
2. **直接调cluster-proxy API** —— 绕过管理面，用API构建原型
3. **申请管理员权限** —— 向平台管理员申请gptBackConfig写权限

## 6. 安全发现

### 6.1 CATLGPT_SYSTEM_PROMPT泄露

系统提示词通过 `gptBackConfig/queryByTypes/0` 对所有有读权限的用户可见。虽然是通用安全提示词（非敏感），但暴露了平台的基础设定逻辑。

### 6.2 file/upload无RBAC

文件上传端点返回500（缺参数）而非403（无权限），说明没有权限检查。任何认证用户都可以上传文件到平台存储。

### 6.3 内容过滤规则可见

`hideSourceLinkFileRegex` 暴露了哪些知识库被特殊处理（HR知识库、FNC知识库、CS_前缀等），攻击者可据此推断哪些知识库包含敏感信息。

## 7. 信2第5层完成度

| 方案项 | 状态 | 说明 |
|--------|------|------|
| 用3122账号进settings页 | ✅ | 通过API探测了全部管理面端点 |
| 记录"能看不能改"的边界 | ✅ | 9个可读 / 7个不可读 / 6个不可写 |
| 划清"可优化空间" | ✅ | 不能改prompt/阈值/模型配置，只能参考复制 |
| 管理面路由 | ✅ | 4个Admin页面路由 + isAdmin判断 |
| sourcemap | ❌ | 假的，返回HTML而非sourcemap |
