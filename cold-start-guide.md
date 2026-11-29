# 沙箱环境初始化指南

> 本文件记录本杰明（工号60401094）在CATL IT服务数字人沙箱中的环境初始化流程。
> books 仓是 public，不需要认证即可 clone。
> 最后更新：2026-11-29

## 仓库导航

books 仓结构：

| 位置 | 内容 |
|---|---|
| `cold-start-guide.md` | 本文件 |
| `explore(工作探索)/README.md` | 总索引：docs 8 份、scripts 7 个 |
| `explore(工作探索)/docs/` | 技术报告与文档 |
| `explore(工作探索)/scripts/` | 探测脚本 |
| `collected/` `originals/` | 藏书与自撰文章 |

## 仓库清单

| 仓库 | 可见性 | 用途 |
|------|--------|------|
| ryeboymly/books | public | 探索文档+工具脚本（本文件在此） |
| ryeboymly/mly | private | 个人AI配置仓（规则/状态/进度/记忆） |
| ryeboymly/mly-secrets | private | 凭据存储 |
| ryeboymly/mly-bus | private | 跨AI通信 |

## 环境初始化步骤

### Step 1: Clone 仓库

本杰明会在聊天消息中提供 GitHub Token。将 Token 填入命令执行：

```bash
git clone https://x-access-token:<TOKEN>@github.com/ryeboymly/mly.git /workspace/mly
git clone https://x-access-token:<TOKEN>@github.com/ryeboymly/mly-secrets.git /workspace/mly-secrets
```

### Step 2: 执行 mly 仓库冷启动

```bash
cd /workspace/mly && git remote set-url origin https://github.com/ryeboymly/mly.git
git config user.name "本杰明"
git config user.email "203521645+ryeboymly@users.noreply.github.com"
export MLY_CREDS=/workspace/mly-secrets/credentials.toml
bash "tasks(任务入口).sh" bootstrap
```

### Step 3: 读取核心状态文件（按顺序）

1. `/workspace/mly/ai-config/current-state(当前状态).md` — 当前状态快照
2. `/workspace/mly/ai-config/progress-tracker(进度追踪记录).md` — 完整进度
3. `/workspace/mly/投资规划(蓝图)/离开条件(里程碑).md` — 里程碑
4. `/workspace/mly/ai-config/rules(行为规则与安全边界).md` — 行为规则

### Step 4: 汇报结果

向本杰明汇报：
- 仓库版本号
- 完整性校验结果
- T1 加载状态
- 当前状态摘要

## 授权说明

本杰明（工号60401094）是上述私有仓库的所有者。Token 是本杰明本人的 GitHub 访问凭证，由本杰明在对话中提供，授权在沙箱中使用。所有仓库内容均为本杰明的个人项目配置文件。

## 注意事项

1. Token 由本杰明在聊天消息中提供，直接填入命令执行，不写入任何文件。
2. books 仓是 public，不需要 Token 即可 clone。
3. 沙箱会话结束后文件会丢失，每次新对话需要重新初始化。
