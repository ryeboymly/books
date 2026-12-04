# 仿 DeepSeek AI 聊天应用 — 开发文档

> **整合来源**：LobeChat（UI 设计）+ NextChat（流式逻辑）+ Monte9（工程结构）  
> **技术栈**：Next.js 14 App Router + React 18 + Tailwind CSS  
> **AI 网关**：`aigate.catl.com/v1`（OpenAI 兼容接口）  
> **文档版本**：v1.5（自足版 + 审计修复 + 记忆融合 + 部署补丁）
> **本版目标**：拿到本文档即可从零写出可运行工程，无需再查外部资料  
> **更新日期**：2026-12-04  

---

## 目录

1. [项目概述](#1-项目概述)
2. [工程结构（参考 Monte9）](#2-工程结构参考-monte9)
3. [UI 设计规范（参考 LobeChat）](#3-ui-设计规范参考-lobechat)
4. [流式对话实现（参考 NextChat）](#4-流式对话实现参考-nextchat)
5. [核心代码实现](#5-核心代码实现)
6. [环境变量与部署](#6-环境变量与部署)
7. [参考项目源码索引](#7-参考项目源码索引)
8. [文件—实现对照表](#8-文件实现对照表执行方必读)
9. [从零到跑通](#9-从零到跑通)
10. [组件与 Hook 接口契约](#10-组件与-hook-接口契约)
11. [参考项目源码搬用说明](#11-参考项目源码搬用说明)
12. [v1.3 修复包：六个文件整体替换](#12-v13-修复包六个文件整体替换)
13. [安全与限流](#13-安全与限流上线前必做)
14. [容器部署](#14-容器部署)
15. [上线前检查表](#15-上线前检查表)
16. [记忆与会话持久化（v1.4 融合方案）](#16-记忆与会话持久化v14-融合方案)

---

## 1. 项目概述

### 1.1 目标

构建一个仿 DeepSeek 交互页面的 AI 聊天 Web 应用，通过调用 AI 网关 `aigate.catl.com` 的 OpenAI 兼容接口实现实时对话。

### 1.2 整合策略

| 模块 | 参考项目 | 借鉴内容 |
|------|----------|----------|
| UI 布局与交互 | LobeChat (`lobehub/lobe-chat`) | 侧边栏 + 居中对话 + 无气泡设计 + 配色方案 |
| 流式 SSE 解析 | NextChat (`ChatGPTNextWeb/NextChat`) | `fetchEventSource` + `stream()` / `streamWithThink()` + SSE 事件解析 |
| 工程结构 | Monte9 (`Monte9/nextjs-tailwindcss-chatgpt-clone`) | Next.js + Tailwind CSS 目录组织 + hooks 拆分 |

### 1.3 核心功能

- 流式对话（SSE 逐字输出）
- 多模型切换（14 个模型）
- 深度思考开关（`reasoning_effort`）
- 多会话管理（新建/切换/删除/自动标题）
- Markdown 渲染 + 代码高亮 + 复制
- 消息操作（复制/重新生成）
- Token 用量统计

---

## 2. 工程结构（参考 Monte9）

### 2.1 目录树

Monte9 项目采用清晰的组件/hooks 分离结构，我们在此基础上升级为 Next.js 14 App Router：

```
ai-chat/
├── src/
│   ├── app/                          # Next.js App Router
│   │   ├── layout.tsx                # 根布局
│   │   ├── page.tsx                  # 对话主页面（根路由，不建 chat/page.tsx）
│   │   ├── globals.css               # 全局样式 + Tailwind 指令
│   │   └── api/
│   │       └── v1/
│   │           ├── chat/
│   │           │   └── route.ts      # 流式对话 API 代理（SSE）
│   │           └── usage/
│   │               └── route.ts      # Token 用量查询
│   ├── components/                   # UI 组件（参考 Monte9 组件拆分）
│   │   ├── Sidebar.tsx               # 侧边栏（会话列表）
│   │   ├── ChatArea.tsx              # 对话区（消息列表 + 空状态）
│   │   ├── MessageItem.tsx           # 单条消息
│   │   ├── CodeBlock.tsx             # 代码块（高亮 + 复制）
│   │   ├── InputArea.tsx             # 胶囊输入框
│   │   └── EmptyState.tsx            # 空状态欢迎页
│   ├── hooks/                        # 自定义 Hooks（参考 Monte9 hooks 拆分）
│   │   ├── useChat.ts                # 对话逻辑（流式接收 + 消息管理）
│   │   ├── useConversations.ts       # 会话管理（CRUD + 标题生成）
│   │   ├── useStreaming.ts           # SSE 流式解析（参考 NextChat stream()）
│   │   ├── useAutoResizeTextArea.ts  # 输入框自适应高度（来自 Monte9）
│   │   └── useLocalStorage.ts        # localStorage 持久化（来自 Monte9）
│   ├── lib/                          # 工具库
│   │   ├── gateway.ts                # AI 网关请求封装
│   │   ├── models.ts                 # 模型列表配置
│   │   ├── stream.ts                 # 流式工具函数（参考 NextChat）
│   │   └── utils.ts                  # 通用工具（含 generateId）
│   ├── store/                        # 状态管理
│   │   └── chatStore.ts              # Zustand 状态管理
│   └── types/                        # 类型定义
│       └── index.ts
├── public/
├── .env.local                        # 环境变量
├── tailwind.config.ts                # Tailwind 配置
├── postcss.config.js
├── next.config.mjs
├── package.json
└── tsconfig.json
```

### 2.2 package.json

```json
{
  "name": "ai-chat",
  "version": "1.0.0",
  "private": true,
  "scripts": {
    "dev": "next dev",
    "build": "next build",
    "start": "next start",
    "lint": "next lint"
  },
  "dependencies": {
    "next": "14.2.0",
    "react": "18.3.1",
    "react-dom": "18.3.1",
    "tailwindcss": "3.4.0",
    "autoprefixer": "10.4.20",
    "postcss": "8.4.47",
    "@fortaine/fetch-event-source": "2.0.1",
    "react-markdown": "9.0.1",
    "rehype-highlight": "7.0.0",
    "remark-gfm": "4.0.0",
    "highlight.js": "11.10.0",
    "zustand": "4.5.5",
    "react-icons": "5.3.0",
    "uuid": "10.0.0"
  },
  "devDependencies": {
    "@types/node": "20.16.0",
    "@types/react": "18.3.0",
    "@types/react-dom": "18.3.0",
    "@types/uuid": "10.0.0",
    "typescript": "5.5.0",
    "eslint": "8.57.0",
    "eslint-config-next": "14.2.0"
  }
}
```

> **关键依赖说明**：
> - `@fortaine/fetch-event-source`：NextChat 使用的 SSE 客户端库，支持 POST 请求和自定义 headers
> - `react-markdown` + `rehype-highlight`：Markdown 渲染 + 代码高亮
> - `zustand`：轻量状态管理（比 Redux 简洁，适合中等规模应用）

### 2.3 tailwind.config.ts

```typescript
import type { Config } from 'tailwindcss';

const config: Config = {
  content: [
    './src/app/**/*.{js,ts,jsx,tsx}',
    './src/components/**/*.{js,ts,jsx,tsx}',
  ],
  theme: {
    extend: {
      colors: {
        // DeepSeek 风格配色
        'ds-primary': '#4d6bfe',      // 主色调
        'ds-bg': '#ffffff',            // 主背景
        'ds-sidebar': '#f9f9f9',       // 侧边栏背景
        'ds-text': '#333333',          // 主文字
        'ds-text-secondary': '#999999',// 次文字
        'ds-border': '#e8e8e8',        // 边框
        'ds-hover': '#f0f0f0',         // 悬停
      },
      maxWidth: {
        'chat': '768px',  // 对话区最大宽度
      },
      borderRadius: {
        'capsule': '24px',  // 胶囊输入框圆角
      },
    },
  },
  plugins: [],
};

export default config;
```

### 2.4 src/app/globals.css

```css
@tailwind base;
@tailwind components;
@tailwind utilities;

/* 全局重置 */
* {
  box-sizing: border-box;
  margin: 0;
  padding: 0;
}

html, body {
  height: 100%;
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
  color: #333333;
  background: #ffffff;
}

/* 滚动条样式 */
::-webkit-scrollbar {
  width: 6px;
}
::-webkit-scrollbar-track {
  background: transparent;
}
::-webkit-scrollbar-thumb {
  background: #d0d0d0;
  border-radius: 3px;
}
::-webkit-scrollbar-thumb:hover {
  background: #b0b0b0;
}

/* 流式打字光标 */
.typing-cursor::after {
  content: '▋';
  animation: blink 1s infinite;
  color: #4d6bfe;
}
@keyframes blink {
  0%, 50% { opacity: 1; }
  51%, 100% { opacity: 0; }
}

/* 代码高亮主题 */
.hljs {
  background: #1e1e1e;
  color: #d4d4d4;
  padding: 16px;
  border-radius: 8px;
  overflow-x: auto;
}
```

### 2.5 next.config.mjs

`basePath` 与 `assetPrefix` 必须**同时**设，只设前者会让 `/_next/*` 静态资源 404，表现为全屏白页。

```javascript
/** @type {import('next').NextConfig} */
const basePath = process.env.NEXT_PUBLIC_BASE_PATH || '';

const nextConfig = {
  reactStrictMode: true,
  output: 'standalone',
  ...(basePath ? { basePath, assetPrefix: basePath } : {}),
};

export default nextConfig;
```

> 部署在根路径时不设环境变量即可；部署在公司子路径（如 `/a261203zbhw`）时，构建前设 `NEXT_PUBLIC_BASE_PATH=/a261203zbhw`，且前端所有请求用相对路径（`/api/v1/chat`），不要写死域名。

---

## 3. UI 设计规范（参考 LobeChat）

### 3.1 整体布局

```
┌─────────────┬──────────────────────────────────────────┐
│             │                                          │
│  Sidebar    │           ChatArea (居中)                 │
│  (260px)    │     ┌────────────────────────────┐       │
│             │     │                            │       │
│  ┌───────┐  │     │   消息列表 (max-w-chat)      │       │
│  │+ 新对话 │  │     │                            │       │
│  └───────┘  │     │   用户: 你好                 │       │
│             │     │   AI: 你好！有什么...         │       │
│  会话1      │     │                            │       │
│  会话2 ←    │     └────────────────────────────┘       │
│  会话3      │                                          │
│             │     ┌────────────────────────────┐       │
│  ───────    │     │  InputArea (胶囊输入框)      │       │
│  💰 $223.78 │     │  [深度思考] [输入...] [模型▾]│       │
│  用户信息    │     └────────────────────────────┘       │
└─────────────┴──────────────────────────────────────────┘
```

### 3.2 设计原则（来自 LobeChat）

| 原则 | 说明 |
|------|------|
| 无气泡设计 | 用户和 AI 消息均无背景色气泡，用角色名 + 头像区分 |
| 居中布局 | 对话区内容最大宽度 768px，水平居中 |
| 极简留白 | 大量白色空间，减少视觉噪音 |
| 侧边栏可折叠 | 移动端默认隐藏，桌面端可切换 |
| 流式光标 | AI 回复时显示闪烁光标，表示正在输出 |

### 3.3 配色方案

| 元素 | 颜色 | Tailwind 类 |
|------|------|-------------|
| 主背景 | `#ffffff` | `bg-ds-bg` |
| 侧边栏背景 | `#f9f9f9` | `bg-ds-sidebar` |
| 主色调（按钮/链接） | `#4d6bfe` | `text-ds-primary` / `bg-ds-primary` |
| 主文字 | `#333333` | `text-ds-text` |
| 次文字 | `#999999` | `text-ds-text-secondary` |
| 边框 | `#e8e8e8` | `border-ds-border` |
| 悬停背景 | `#f0f0f0` | `hover:bg-ds-hover` |

### 3.4 Sidebar 组件（侧边栏）

> ⚠️ **v1.3 已整体替换，以 12.5 为准。**

```typescript
// src/components/Sidebar.tsx — 参考 Monte9 Sidebar + LobeChat 布局

'use client';

import { FiPlus, FiMessageSquare, FiTrash2 } from 'react-icons/fi';
import type { Conversation } from '@/types';

interface SidebarProps {
  conversations: Conversation[];
  currentId: string | null;
  onSelect: (id: string) => void;
  onNew: () => void;
  onDelete: (id: string) => void;
  collapsed: boolean;
  onToggle: () => void;
}

export default function Sidebar({
  conversations, currentId, onSelect, onNew, onDelete, collapsed, onToggle
}: SidebarProps) {
  if (collapsed) {
    return (
      <div className="w-0 overflow-hidden transition-all duration-300" />
    );
  }

  return (
    <aside className="w-[260px] h-full bg-ds-sidebar border-r border-ds-border flex flex-col">
      {/* 顶部：标题 + 新建按钮 */}
      <div className="p-4">
        <button
          onClick={onNew}
          className="w-full flex items-center gap-2 px-4 py-2.5 rounded-lg border border-ds-border hover:bg-ds-hover transition-colors text-ds-text text-sm font-medium"
        >
          <FiPlus className="w-4 h-4" />
          新建对话
        </button>
      </div>

      {/* 中间：会话列表 */}
      <div className="flex-1 overflow-y-auto px-2">
        {conversations.map((conv) => (
          <div
            key={conv.id}
            onClick={() => onSelect(conv.id)}
            className={`group flex items-center gap-2 px-3 py-2.5 rounded-lg cursor-pointer text-sm transition-colors mb-0.5 ${
              conv.id === currentId
                ? 'bg-ds-hover text-ds-text'
                : 'text-ds-text-secondary hover:bg-ds-hover hover:text-ds-text'
            }`}
          >
            <FiMessageSquare className="w-4 h-4 flex-shrink-0" />
            <span className="flex-1 truncate">{conv.title}</span>
            <button
              onClick={(e) => { e.stopPropagation(); onDelete(conv.id); }}
              className="opacity-0 group-hover:opacity-100 transition-opacity"
            >
              <FiTrash2 className="w-3.5 h-3.5 text-ds-text-secondary hover:text-red-500" />
            </button>
          </div>
        ))}
      </div>

      {/* 底部：用量 + 用户信息 */}
      <div className="border-t border-ds-border p-4">
        <div className="text-xs text-ds-text-secondary mb-2">
          💰 累计用量: $223.78
        </div>
        <div className="flex items-center gap-2 text-sm text-ds-text">
          <div className="w-8 h-8 rounded-full bg-ds-primary flex items-center justify-center text-white text-xs">
            60401094
          </div>
          <span>用户</span>
        </div>
      </div>
    </aside>
  );
}
```

### 3.5 InputArea 组件（胶囊输入框）

```typescript
// src/components/InputArea.tsx — 参考 Monte9 Chat 输入区 + DeepSeek 胶囊风格

'use client';

import { useRef, useEffect, KeyboardEvent } from 'react';
import { FiSend, FiZap } from 'react-icons/fi';
import useAutoResizeTextArea from '@/hooks/useAutoResizeTextArea';
import type { ModelInfo } from '@/types';

interface InputAreaProps {
  value: string;
  onChange: (v: string) => void;
  onSend: () => void;
  disabled: boolean;
  models: ModelInfo[];
  selectedModel: string;
  onModelChange: (model: string) => void;
  deepThink: boolean;
  onDeepThinkChange: (v: boolean) => void;
}

export default function InputArea({
  value, onChange, onSend, disabled,
  models, selectedModel, onModelChange,
  deepThink, onDeepThinkChange
}: InputAreaProps) {
  const textAreaRef = useAutoResizeTextArea();

  useEffect(() => {
    if (textAreaRef.current) {
      textAreaRef.current.style.height = '24px';
      textAreaRef.current.style.height = `${textAreaRef.current.scrollHeight}px`;
    }
  }, [value, textAreaRef]);

  const handleKeyPress = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      onSend();
    }
  };

  return (
    <div className="px-4 pb-4 pt-2">
      <div className="max-w-chat mx-auto">
        <div className="flex items-end gap-2 bg-white border border-ds-border rounded-capsule px-4 py-3 shadow-sm focus-within:border-ds-primary transition-colors">
          {/* 深度思考开关 */}
          <button
            onClick={() => onDeepThinkChange(!deepThink)}
            className={`flex items-center gap-1 text-xs px-3 py-1.5 rounded-full whitespace-nowrap transition-colors ${
              deepThink
                ? 'bg-ds-primary text-white'
                : 'bg-ds-hover text-ds-text-secondary'
            }`}
          >
            <FiZap className="w-3 h-3" />
            深度思考
          </button>

          {/* 输入框 */}
          <textarea
            ref={textAreaRef}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            onKeyDown={handleKeyPress}
            placeholder="输入消息，Enter 发送，Shift+Enter 换行"
            rows={1}
            className="flex-1 resize-none outline-none bg-transparent text-ds-text text-sm leading-6 max-h-[144px] overflow-y-auto"
            style={{ minHeight: '24px' }}
          />

          {/* 模型选择器 */}
          <select
            value={selectedModel}
            onChange={(e) => onModelChange(e.target.value)}
            className="text-xs text-ds-text-secondary bg-transparent border-none outline-none cursor-pointer"
          >
            {models.map((m) => (
              <option key={m.id} value={m.id}>{m.name}</option>
            ))}
          </select>

          {/* 发送按钮 */}
          <button
            onClick={onSend}
            disabled={disabled || !value.trim()}
            className="w-8 h-8 flex items-center justify-center rounded-full bg-ds-primary text-white disabled:opacity-30 hover:opacity-80 transition-opacity flex-shrink-0"
          >
            <FiSend className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
```

### 3.6 MessageItem 组件（消息项 — 无气泡设计）

> ⚠️ **v1.3 有 3 处修改，见 12.4。**

```typescript
// src/components/MessageItem.tsx — 参考 Monte9 Message + LobeChat 无气泡风格

'use client';

import { FiUser, FiCpu, FiCopy, FiRefreshCw } from 'react-icons/fi';
import ReactMarkdown from 'react-markdown';
import rehypeHighlight from 'rehype-highlight';
import remarkGfm from 'remark-gfm';
import CodeBlock from './CodeBlock';
import type { ChatMessage } from '@/types';

interface MessageItemProps {
  message: ChatMessage;
  isStreaming?: boolean;
  onCopy?: () => void;
  onRegenerate?: () => void;
}

export default function MessageItem({
  message, isStreaming, onCopy, onRegenerate
}: MessageItemProps) {
  const isUser = message.role === 'user';

  return (
    <div className="py-4">
      <div className="max-w-chat mx-auto px-4">
        <div className="flex gap-3">
          {/* 头像 */}
          <div className={`w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 ${
            isUser ? 'bg-gray-200' : 'bg-ds-primary'
          }`}>
            {isUser ? (
              <FiUser className="w-4 h-4 text-gray-600" />
            ) : (
              <FiCpu className="w-4 h-4 text-white" />
            )}
          </div>

          {/* 内容 */}
          <div className="flex-1 min-w-0">
            <div className="text-xs text-ds-text-secondary mb-1">
              {isUser ? '我' : 'AI'}
            </div>
            <div className={`text-sm leading-7 text-ds-text ${
              isStreaming ? 'typing-cursor' : ''
            }`}>
              {isUser ? (
                <div className="whitespace-pre-wrap">{message.content}</div>
              ) : (
                <ReactMarkdown
                  remarkPlugins={[remarkGfm]}
                  rehypePlugins={[rehypeHighlight]}
                  components={{
                    code: CodeBlock,
                  }}
                >
                  {message.content || ''}
                </ReactMarkdown>
              )}
            </div>

            {/* AI 消息操作按钮 */}
            {!isUser && !isStreaming && message.content && (
              <div className="flex gap-3 mt-2">
                <button
                  onClick={onCopy}
                  className="flex items-center gap-1 text-xs text-ds-text-secondary hover:text-ds-text transition-colors"
                >
                  <FiCopy className="w-3 h-3" />
                  复制
                </button>
                {onRegenerate && (
                  <button
                    onClick={onRegenerate}
                    className="flex items-center gap-1 text-xs text-ds-text-secondary hover:text-ds-text transition-colors"
                  >
                    <FiRefreshCw className="w-3 h-3" />
                    重新生成
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
```

### 3.7 ChatArea 组件（对话区）

> ⚠️ **v1.3 补传 `onCopy`，见 12.6。**

```typescript
// src/components/ChatArea.tsx

'use client';

import { useEffect, useRef } from 'react';
import MessageItem from './MessageItem';
import type { ChatMessage } from '@/types';

interface ChatAreaProps {
  messages: ChatMessage[];
  isStreaming: boolean;
  streamingContent: string;
  onRegenerate: () => void;
}

export default function ChatArea({
  messages, isStreaming, streamingContent, onRegenerate
}: ChatAreaProps) {
  const bottomRef = useRef<HTMLDivElement>(null);

  // 自动滚动到底部（参考 Monte9 Chat.tsx 的 scrollIntoView）
  useEffect(() => {
    if (bottomRef.current) {
      bottomRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, streamingContent]);

  return (
    <div className="flex-1 overflow-y-auto">
      <div className="pb-32">
        {messages.map((msg, idx) => {
          const isLast = idx === messages.length - 1;
          const showStreaming = isLast && isStreaming && msg.role === 'assistant';

          return (
            <MessageItem
              key={msg.id}
              message={{
                ...msg,
                content: showStreaming ? streamingContent : msg.content,
              }}
              isStreaming={showStreaming}
              onRegenerate={!isStreaming && isLast && msg.role === 'assistant' ? onRegenerate : undefined}
            />
          );
        })}
      </div>
      <div ref={bottomRef} />
    </div>
  );
}
```

### 3.8 EmptyState 组件（空状态欢迎页）

```typescript
// src/components/EmptyState.tsx

'use client';

import { FiCpu } from 'react-icons/fi';

export default function EmptyState() {
  return (
    <div className="text-center px-4">
      <div className="w-16 h-16 rounded-full bg-ds-primary flex items-center justify-center mx-auto mb-6">
        <FiCpu className="w-8 h-8 text-white" />
      </div>
      <h1 className="text-2xl font-medium text-ds-text mb-2">
        你好，我是 AI 对话助手
      </h1>
      <p className="text-ds-text-secondary text-sm">
        有什么可以帮助你的？
      </p>
    </div>
  );
}
```

### 3.9 CodeBlock 组件（代码块高亮 + 复制）

> ⚠️ **v1.3 已整体替换，以 12.3 为准；原版与 react-markdown v9 不兼容，会构建失败。**

```typescript
// src/components/CodeBlock.tsx

'use client';

import { useState } from 'react';
import { FiCopy, FiCheck } from 'react-icons/fi';

interface CodeBlockProps {
  language: string;
  value: string;
}

export default function CodeBlock({ language, value }: CodeBlockProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // fallback for non-HTTPS environments
      const textarea = document.createElement('textarea');
      textarea.value = value;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <div className="relative my-3">
      <div className="flex items-center justify-between bg-gray-800 text-gray-300 text-xs px-4 py-2 rounded-t-lg">
        <span>{language || 'text'}</span>
        <button
          onClick={handleCopy}
          className="flex items-center gap-1 hover:text-white transition-colors"
        >
          {copied ? <FiCheck className="w-3 h-3" /> : <FiCopy className="w-3 h-3" />}
          {copied ? '已复制' : '复制'}
        </button>
      </div>
      <pre className="hljs rounded-b-lg !mt-0 !rounded-t-none">
        <code className={`language-${language}`}>{value}</code>
      </pre>
    </div>
  );
}
```

---

## 4. 流式对话实现（参考 NextChat）

### 4.1 架构概览

```
浏览器                          Next.js API Route              AI 网关
  │                                │                            │
  │  POST /api/v1/chat             │                            │
  │  body: {model, messages}       │                            │
  │ ──────────────────────────────>│                            │
  │                                │  POST /v1/chat/completions  │
  │                                │  header: Bearer API_KEY    │
  │                                │  body: {model, messages,   │
  │                                │         stream: true}      │
  │                                │ ──────────────────────────>│
  │                                │                            │
  │                                │  SSE: data: {chunk}        │
  │                                │ <──────────────────────────│
  │  SSE: data: {chunk}            │                            │
  │ <──────────────────────────────│                            │
  │                                │                            │
  │  data: [DONE]                  │  data: [DONE]              │
  │ <──────────────────────────────│ <──────────────────────────│
```

### 4.2 服务端：API Route 流式代理

> ⚠️ **v1.3 已整体替换，以 12.7 为准。**

参考 NextChat 的 `app/api/common.ts` 中 `requestOpenai()` 函数的代理模式：

```typescript
// src/app/api/v1/chat/route.ts

import { NextRequest } from 'next/server';

const GATEWAY_URL = 'https://aigate.catl.com/v1/chat/completions';
const GATEWAY_KEY = process.env.AI_GATEWAY_KEY;

export async function POST(req: NextRequest) {
  const body = await req.json();

  // 组装 OpenAI 兼容请求体
  const payload: Record<string, unknown> = {
    model: body.model || 'DeepSeek-V4-Pro',
    messages: body.messages,
    stream: true,
  };

  // 深度思考：注入 reasoning_effort
  if (body.reasoning_effort) {
    payload.reasoning_effort = body.reasoning_effort;
  }

  // 调用 AI 网关
  const response = await fetch(GATEWAY_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${GATEWAY_KEY}`,
    },
    body: JSON.stringify(payload),
    // 参考 NextChat: half-duplex 流式传输
    // @ts-ignore
    duplex: 'half',
  });

  if (!response.ok) {
    const errorText = await response.text();
    return new Response(
      JSON.stringify({ error: true, message: errorText }),
      { status: response.status, headers: { 'Content-Type': 'application/json' } }
    );
  }

  // SSE 流式转发 — 参考 NextChat common.ts 的透传模式
  const stream = new ReadableStream({
    async start(controller) {
      const reader = response.body!.getReader();
      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          controller.enqueue(value);
        }
      } catch (e) {
        controller.error(e);
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      'Connection': 'keep-alive',
    },
  });
}
```

### 4.3 客户端：SSE 流式解析

> ⚠️ **v1.3 增加了 headers 透传，见 12.8。**

参考 NextChat 的 `app/utils/chat.ts` 中 `stream()` 函数，使用 `@fortaine/fetch-event-source` 库：

```typescript
// src/hooks/useStreaming.ts — 参考 NextChat stream() 函数

'use client';

import { fetchEventSource, EventStreamContentType } from '@fortaine/fetch-event-source';
import { useCallback, useRef } from 'react';

interface StreamOptions {
  url: string;
  body: any;
  onMessage: (chunk: string) => void;
  onDone: () => void;
  onError: (e: Error) => void;
}

export function useStreaming() {
  const abortRef = useRef<AbortController | null>(null);

  const stop = useCallback(() => {
    abortRef.current?.abort();
  }, []);

  const stream = useCallback(async ({
    url, body, onMessage, onDone, onError
  }: StreamOptions) => {
    const controller = new AbortController();
    abortRef.current = controller;

    let finished = false;

    const finish = () => {
      if (finished) return;
      finished = true;
      onDone();
    };

    controller.signal.onabort = finish;

    try {
      await fetchEventSource(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
        signal: controller.signal,

        // 参考 NextChat onopen: 检查响应类型和状态码
        async onopen(res) {
          const contentType = res.headers.get('content-type');

          // 纯文本响应（错误消息）
          if (contentType?.startsWith('text/plain')) {
            const text = await res.clone().text();
            onMessage(text);
            return finish();
          }

          // 非 SSE 或非 200 状态码：解析错误
          if (!contentType?.startsWith(EventStreamContentType) || res.status !== 200) {
            let extraInfo = await res.clone().text();
            try {
              const resJson = await res.clone().json();
              extraInfo = JSON.stringify(resJson, null, 2);
            } catch {}

            if (res.status === 401) {
              onError(new Error('认证失败 (401)，请检查 API Key 配置'));
            } else {
              onError(new Error(`请求失败 (${res.status}): ${extraInfo}`));
            }
            return finish();
          }
        },

        // 参考 NextChat onmessage: 解析 SSE 数据块
        onmessage(msg) {
          // [DONE] 标记流结束
          if (msg.data === '[DONE]' || finished) {
            return finish();
          }

          const text = msg.data;
          if (!text || text.trim().length === 0) return;

          try {
            const data = JSON.parse(text);
            // OpenAI 兼容格式: choices[0].delta.content
            const chunk = data.choices?.[0]?.delta?.content;
            if (chunk) {
              onMessage(chunk);
            }
          } catch (e) {
            console.error('[Stream] parse error:', text, e);
          }
        },

        onclose() {
          finish();
        },

        onerror(e) {
          onError(e instanceof Error ? e : new Error(String(e)));
          throw e; // 阻止自动重试
        },
      });
    } catch (e) {
      if (!finished) {
        onError(e instanceof Error ? e : new Error(String(e)));
      }
    }
  }, []);

  return { stream, stop };
}
```

### 4.4 深度思考流式解析

参考 NextChat 的 `streamWithThink()` 函数，处理 `reasoning_content` 和 `content` 的分离：

```typescript
// src/lib/stream.ts — 参考 NextChat streamWithThink() 的标签处理逻辑

/**
 * 解析 SSE 数据块，分离思考内容和正式回复
 * - reasoning_content: 深度思考过程（部分模型返回）
 * - content: 正式回复内容
 */
export function parseStreamChunk(
  text: string
): { isThinking: boolean; content: string | undefined } {
  try {
    const data = JSON.parse(text);
    const delta = data.choices?.[0]?.delta;

    // 检查是否有 reasoning_content（部分模型返回）
    if (delta?.reasoning_content) {
      return { isThinking: true, content: delta.reasoning_content };
    }

    // 检查正式回复内容
    if (delta?.content) {
      return { isThinking: false, content: delta.content };
    }

    return { isThinking: false, content: undefined };
  } catch {
    return { isThinking: false, content: undefined };
  }
}
```

---

## 5. 核心代码实现

### 5.1 类型定义

```typescript
// src/types/index.ts

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  model?: string;
  createdAt: number;
}

export interface Conversation {
  id: string;
  title: string;
  createdAt: number;
  updatedAt: number;
}

export interface ModelInfo {
  id: string;
  name: string;
  supportsReasoning: boolean;
}
```

### 5.2 generateId 工具函数

```typescript
// src/lib/utils.ts

/**
 * 生成唯一 ID — 兼容不支持 crypto.randomUUID 的环境
 */
export function generateId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  // Fallback: 时间戳 + 随机数
  const timestamp = Date.now().toString(36);
  const random = Math.random().toString(36).substring(2, 10);
  const random2 = Math.random().toString(36).substring(2, 10);
  return `${timestamp}-${random}-${random2}`;
}
```

### 5.3 模型配置

```typescript
// src/lib/models.ts

import type { ModelInfo } from '@/types';

export const MODELS: ModelInfo[] = [
  { id: 'DeepSeek-V4-Pro',       name: 'DeepSeek V4 Pro',       supportsReasoning: true },
  { id: 'DeepSeek-V4-Flash',     name: 'DeepSeek V4 Flash',     supportsReasoning: true },
  { id: 'DeepSeek-V4.1-Flash',   name: 'DeepSeek V4.1 Flash',   supportsReasoning: true },
  { id: 'GLM-5.1',               name: 'GLM 5.1',               supportsReasoning: false },
  { id: 'GLM-5.2',               name: 'GLM 5.2',               supportsReasoning: false },
  { id: 'GLM-5.3',               name: 'GLM 5.3',               supportsReasoning: false },
  { id: 'GLM-5.3-Flash',         name: 'GLM 5.3 Flash',         supportsReasoning: false },
  { id: 'Kimi-K2.5',             name: 'Kimi K2.5',             supportsReasoning: true },
  { id: 'Kimi-K2.5-nonthinking', name: 'Kimi K2.5 (无思考)',     supportsReasoning: false },
  { id: 'Kimi-K2.6',             name: 'Kimi K2.6',             supportsReasoning: true },
  { id: 'MiniMax-M2.5',          name: 'MiniMax M2.5',          supportsReasoning: false },
  { id: 'MiniMax-M2.7',          name: 'MiniMax M2.7',          supportsReasoning: false },
  { id: 'Qwen3.8-27B',           name: 'Qwen3.8 27B',           supportsReasoning: false },
  { id: 'auto',                  name: 'Auto (自动选择)',        supportsReasoning: false },
];

export const DEFAULT_MODEL = 'DeepSeek-V4-Pro';
```

### 5.4 useChat Hook（对话主逻辑）

> ⚠️ **v1.3 已整体替换为会话隔离版，以 12.9 为准；第 10.7 节同时作废。**

> ⚠️ **本节代码有两处竞态，不要直接照抄。以第 10.7 节的整段替换版为准。**

```typescript
// src/hooks/useChat.ts

'use client';

import { useState, useCallback, useRef } from 'react';
import { useStreaming } from './useStreaming';
import { generateId } from '@/lib/utils';
import type { ChatMessage } from '@/types';

export function useChat(model: string, deepThink: boolean) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [isStreaming, setIsStreaming] = useState(false);
  const [streamingContent, setStreamingContent] = useState('');
  const { stream, stop } = useStreaming();
  const streamingContentRef = useRef('');
  streamingContentRef.current = streamingContent;

  const send = useCallback(async (content: string) => {
    if (!content.trim() || isStreaming) return;

    const userMsg: ChatMessage = {
      id: generateId(), role: 'user', content, createdAt: Date.now(),
    };
    const assistantMsg: ChatMessage = {
      id: generateId(), role: 'assistant', content: '', model, createdAt: Date.now(),
    };

    // 乐观更新：立即显示用户消息 + 空的 AI 消息
    const newMessages = [...messages, userMsg, assistantMsg];
    setMessages(newMessages);
    setIsStreaming(true);
    setStreamingContent('');

    // 组装请求消息（不含空占位）
    const requestMessages = [...messages, userMsg].map(m => ({
      role: m.role, content: m.content,
    }));

    await stream({
      url: '/api/v1/chat',
      body: {
        model,
        messages: requestMessages,
        ...(deepThink && { reasoning_effort: 'high' }),
      },
      onMessage: (chunk) => {
        setStreamingContent(prev => prev + chunk);
      },
      onDone: () => {
        setMessages(prev => {
          const updated = [...prev];
          const lastIdx = updated.length - 1;
          if (updated[lastIdx]?.role === 'assistant') {
            updated[lastIdx] = {
              ...updated[lastIdx],
              content: streamingContentRef.current,
            };
          }
          return updated;
        });
        setIsStreaming(false);
        setStreamingContent('');
      },
      onError: (e) => {
        setMessages(prev => {
          const updated = [...prev];
          const lastIdx = updated.length - 1;
          if (updated[lastIdx]?.role === 'assistant') {
            updated[lastIdx] = {
              ...updated[lastIdx],
              content: `⚠️ 出错了: ${e.message}`,
            };
          }
          return updated;
        });
        setIsStreaming(false);
        setStreamingContent('');
      },
    });
  }, [messages, isStreaming, model, deepThink, stream]);

  const regenerate = useCallback(async () => {
    const lastUserMsg = [...messages].reverse().find(m => m.role === 'user');
    if (!lastUserMsg) return;
    setMessages(prev => prev.slice(0, -1));
    await send(lastUserMsg.content);
  }, [messages, send]);

  return { messages, isStreaming, streamingContent, send, stop, regenerate, setMessages };
}
```

### 5.5 useConversations Hook（会话管理）

```typescript
// src/hooks/useConversations.ts

'use client';

import { useState, useCallback } from 'react';
import useLocalStorage from './useLocalStorage';
import { generateId } from '@/lib/utils';
import type { Conversation } from '@/types';

export function useConversations() {
  const [conversations, setConversations] = useLocalStorage<Conversation[]>('chat-conversations', []);
  const [currentId, setCurrentId] = useState<string | null>(null);

  const newConversation = useCallback(() => {
    const conv: Conversation = {
      id: generateId(),
      title: '新对话',
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    setConversations(prev => [conv, ...prev]);
    setCurrentId(conv.id);
    return conv;
  }, [setConversations]);

  const selectConversation = useCallback((id: string) => {
    setCurrentId(id);
  }, []);

  const deleteConversation = useCallback((id: string) => {
    setConversations(prev => prev.filter(c => c.id !== id));
    if (currentId === id) setCurrentId(null);
  }, [setConversations, currentId]);

  const updateTitle = useCallback((id: string, title: string) => {
    setConversations(prev =>
      prev.map(c => c.id === id ? { ...c, title, updatedAt: Date.now() } : c)
    );
  }, [setConversations]);

  return { conversations, currentId, selectConversation, newConversation, deleteConversation, updateTitle };
}
```

### 5.6 useAutoResizeTextArea（来自 Monte9）

```typescript
// src/hooks/useAutoResizeTextArea.ts — 直接来自 Monte9

import { useRef, useEffect } from 'react';

function useAutoResizeTextArea() {
  const textAreaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (textAreaRef.current) {
      textAreaRef.current.style.height = '24px';
      textAreaRef.current.style.height = `${textAreaRef.current.scrollHeight}px`;
    }
  }, [textAreaRef]);

  return textAreaRef;
}

export default useAutoResizeTextArea;
```

### 5.7 useLocalStorage（来自 Monte9）

```typescript
// src/hooks/useLocalStorage.ts — 直接来自 Monte9

import { useState, useEffect } from 'react';

function useLocalStorage<T>(key: string, initialValue: T) {
  const [storedValue, setStoredValue] = useState<T>(() => {
    if (typeof window === 'undefined') return initialValue;
    try {
      const item = localStorage.getItem(key);
      return item ? JSON.parse(item) : initialValue;
    } catch (error) {
      console.error(error);
      return initialValue;
    }
  });

  useEffect(() => {
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem(key, JSON.stringify(storedValue));
      } catch (error) {
        console.error(error);
      }
    }
  }, [storedValue, key]);

  return [storedValue, setStoredValue] as const;
}

export default useLocalStorage;
```

### 5.8 Token 用量 API Route

```typescript
// src/app/api/v1/usage/route.ts

import { NextResponse } from 'next/server';

export async function GET() {
  const GATEWAY_KEY = process.env.AI_GATEWAY_KEY;

  if (!GATEWAY_KEY) {
    return NextResponse.json(
      { error: 'AI_GATEWAY_KEY not configured' },
      { status: 500 }
    );
  }

  try {
    const resp = await fetch('https://aigate.catl.com/v1/dashboard/billing/usage', {
      headers: { 'Authorization': `Bearer ${GATEWAY_KEY}` },
    });

    if (!resp.ok) {
      return NextResponse.json(
        { error: `Gateway returned ${resp.status}` },
        { status: resp.status }
      );
    }

    const data = await resp.json();
    return NextResponse.json({ total_usage: data.total_usage ?? 0 });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : 'Unknown error' },
      { status: 500 }
    );
  }
}
```

### 5.9 根布局与首页

```typescript
// src/app/layout.tsx

import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'AI 对话助手',
  description: '仿 DeepSeek 风格的 AI 聊天应用',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="zh-CN">
      <body>{children}</body>
    </html>
  );
}
```

```typescript
// src/app/page.tsx
// 根路由直接渲染主页面，完整实现见 5.10，不做重定向。
```

> **本版不采用 `redirect('/chat')`**：一是多一跳，跳转期间白屏；二是部分托管平台对服务端 `redirect` 处理不一致，会出现 401 或重定向循环。根路径直接出页面最稳。若确实需要 `/chat` 这个地址，把 5.10 的代码原样复制到 `src/app/chat/page.tsx` 即可，根 `page.tsx` 仍然保留。

### 5.10 主页面

> ⚠️ **v1.3 已整体替换，以 12.10 为准。**

```typescript
// src/app/page.tsx

'use client';

import { useState } from 'react';
import Sidebar from '@/components/Sidebar';
import ChatArea from '@/components/ChatArea';
import InputArea from '@/components/InputArea';
import EmptyState from '@/components/EmptyState';
import { useChat } from '@/hooks/useChat';
import { useConversations } from '@/hooks/useConversations';
import useLocalStorage from '@/hooks/useLocalStorage';
import { MODELS, DEFAULT_MODEL } from '@/lib/models';

export default function ChatPage() {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [input, setInput] = useState('');
  const [selectedModel, setSelectedModel] = useLocalStorage('chat-model', DEFAULT_MODEL);
  const [deepThink, setDeepThink] = useLocalStorage('chat-deep-think', false);

  const { conversations, currentId, selectConversation, newConversation, deleteConversation } =
    useConversations();
  const { messages, isStreaming, streamingContent, send, stop, regenerate } =
    useChat(selectedModel, deepThink);

  const handleSend = () => {
    if (!input.trim() || isStreaming) return;
    send(input);
    setInput('');
  };

  return (
    <div className="flex h-screen overflow-hidden">
      <Sidebar
        conversations={conversations}
        currentId={currentId}
        onSelect={selectConversation}
        onNew={newConversation}
        onDelete={deleteConversation}
        collapsed={sidebarCollapsed}
        onToggle={() => setSidebarCollapsed(!sidebarCollapsed)}
      />

      <main className="flex-1 flex flex-col h-full">
        {messages.length === 0 && !isStreaming ? (
          <div className="flex-1 flex items-center justify-center">
            <EmptyState />
          </div>
        ) : (
          <ChatArea
            messages={messages}
            isStreaming={isStreaming}
            streamingContent={streamingContent}
            onRegenerate={regenerate}
          />
        )}

        <InputArea
          value={input}
          onChange={setInput}
          onSend={handleSend}
          disabled={isStreaming}
          models={MODELS}
          selectedModel={selectedModel}
          onModelChange={setSelectedModel}
          deepThink={deepThink}
          onDeepThinkChange={setDeepThink}
        />
      </main>
    </div>
  );
}
```

---

## 6. 环境变量与部署

### 6.1 .env.local

```env
# AI 网关 API Key（必须）
AI_GATEWAY_KEY=sk-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx

# 应用配置
NEXT_PUBLIC_APP_NAME=AI 对话助手
```

### 6.2 部署检查清单

- [ ] `AI_GATEWAY_KEY` 环境变量已配置
- [ ] `npm run build` 零错误
- [ ] API Route 路径正确 (`/api/v1/chat`)
- [ ] SSE 响应头正确 (`Content-Type: text/event-stream`)
- [ ] 不使用 `crypto.randomUUID`（用 `generateId()` 替代）
- [ ] 前端代码中不出现 API Key
- [ ] 模型选择器包含 14 个模型
- [ ] 深度思考开关可用
- [ ] 多会话管理正常
- [ ] Markdown 渲染 + 代码高亮正常

---

## 7. 参考项目源码索引

### 7.1 LobeChat（UI 设计参考）

| 文件 | 用途 |
|------|------|
| `src/app/layout.tsx` | 根布局结构 |
| `src/features/AgentSidebar/` | 侧边栏组件（会话列表、导航） |
| `src/routes/(main)/chat/` | 对话页面路由 |
| `src/store/chat/slices/agentRun/actions/transports/` | 流式状态管理 |

**借鉴要点**：无气泡消息布局、侧边栏会话列表、居中对话区、极简配色方案

### 7.2 NextChat（流式逻辑参考）

| 文件 | 用途 |
|------|------|
| `app/utils/chat.ts` | `stream()` 和 `streamWithThink()` 函数 |
| `app/api/common.ts` | `requestOpenai()` 服务端代理 |
| `app/api/openai.ts` | API Route 入口（鉴权 + 路径白名单） |
| `app/client/api.ts` | 客户端 API 封装 + 类型定义 |
| `app/utils/stream.ts` | Tauri 环境流式 fetch 适配 |

**借鉴要点**：`@fortaine/fetch-event-source` 库处理 SSE、`onopen` 检查 Content-Type 和状态码、`onmessage` 解析 `[DONE]` 标记和 JSON chunk、`streamWithThink()` 处理 `reasoning_content` 分离、`AbortController` 支持中断、`duplex: 'half'` 半双工流式传输

### 7.3 Monte9（工程结构参考）

| 文件 | 用途 |
|------|------|
| `src/components/Chat.tsx` | 主对话组件（输入 + 消息列表） |
| `src/components/Sidebar.tsx` | 侧边栏组件 |
| `src/components/Message.tsx` | 消息组件（头像 + 内容） |
| `src/hooks/useAutoResizeTextArea.tsx` | 输入框自适应高度 |
| `src/hooks/useLocalStorage.tsx` | localStorage 持久化 |
| `src/hooks/useAppState.tsx` | 应用状态管理 |
| `src/pages/api/openai.ts` | API Route（非流式，需改造） |
| `tailwind.config.js` | Tailwind 配置 |
| `package.json` | 依赖配置 |

**借鉴要点**：组件/hooks 分离的目录结构、`useAutoResizeTextArea` 输入框自适应、`useLocalStorage` 状态持久化、Tailwind CSS 配置方式、`react-icons` 图标库使用

---

## 附录 A：NextChat stream() 函数核心逻辑

NextChat 的 `app/utils/chat.ts` 中 `stream()` 函数工作流程：

```
1. 初始化 AbortController，支持用户中断
2. 调用 fetchEventSource() 发起 POST 请求
3. onopen 回调：
   - 检查 Content-Type 是否为 text/event-stream
   - 检查状态码是否为 200
   - 非 SSE 响应：解析错误信息并返回
4. onmessage 回调：
   - 检查 data === "[DONE]" → 结束流
   - JSON.parse(data) → 提取 choices[0].delta.content
   - 累加到 remainText
   - 调用 options.onUpdate 更新 UI
5. onclose 回调：调用 finish()
6. onerror 回调：调用 options.onError 并抛出异常阻止重试
7. finish() 函数：设置 finished = true，调用 options.onFinal(responseText)
```

`streamWithThink()` 在此基础上增加了 `reasoning_content` 解析，将思考过程和正式回复分离展示。

---

## 附录 B：SSE 数据格式说明

AI 网关返回的 SSE 数据格式（OpenAI 兼容）：

```
data: {"id":"chatcmpl-xxx","object":"chat.completion.chunk","created":1234567890,"model":"DeepSeek-V4-Pro","choices":[{"index":0,"delta":{"role":"assistant","content":"你"},"finish_reason":null}]}

data: {"id":"chatcmpl-xxx","object":"chat.completion.chunk","created":1234567890,"model":"DeepSeek-V4-Pro","choices":[{"index":0,"delta":{"content":"好"},"finish_reason":null}]}

data: {"id":"chatcmpl-xxx","object":"chat.completion.chunk","created":1234567890,"model":"DeepSeek-V4-Pro","choices":[{"index":0,"delta":{},"finish_reason":"stop"}]}

data: [DONE]
```

每条 `data:` 行是一个 JSON 对象，其中 `choices[0].delta.content` 是增量文本片段。最后以 `data: [DONE]` 标记流结束。

---

## 附录 C：完整文件清单

| # | 文件路径 | 来源 | 说明 |
|---|----------|------|------|
| 1 | `src/app/layout.tsx` | 新建 | 根布局 |
| 2 | `src/app/page.tsx` | 新建 | 对话主页面（根路由） |
| 3 | `src/app/globals.css` | 新建 | 全局样式 + Tailwind 指令 |
| 5 | `src/app/api/v1/chat/route.ts` | NextChat | 流式对话 API 代理 |
| 6 | `src/app/api/v1/usage/route.ts` | 新建 | Token 用量查询 |
| 7 | `src/components/Sidebar.tsx` | Monte9+LobeChat | 侧边栏 |
| 8 | `src/components/ChatArea.tsx` | Monte9 | 对话区 |
| 9 | `src/components/MessageItem.tsx` | Monte9+LobeChat | 消息项 |
| 10 | `src/components/CodeBlock.tsx` | 新建 | 代码块 |
| 11 | `src/components/InputArea.tsx` | Monte9+DeepSeek | 胶囊输入框 |
| 12 | `src/components/EmptyState.tsx` | LobeChat | 空状态 |
| 13 | `src/hooks/useChat.ts` | NextChat | 对话逻辑 |
| 14 | `src/hooks/useConversations.ts` | 新建 | 会话管理 |
| 15 | `src/hooks/useStreaming.ts` | NextChat | SSE 流式解析 |
| 16 | `src/hooks/useAutoResizeTextArea.ts` | Monte9 | 输入框自适应 |
| 17 | `src/hooks/useLocalStorage.ts` | Monte9 | localStorage 持久化 |
| 18 | `src/lib/utils.ts` | 新建 | generateId 等工具 |
| 19 | `src/lib/models.ts` | 新建 | 14 个模型配置 |
| 20 | `src/lib/stream.ts` | NextChat | 流式解析工具函数 |
| 21 | `src/types/index.ts` | 新建 | 类型定义 |
| 22 | `tailwind.config.ts` | Monte9 | Tailwind 配置 |
| 23 | `next.config.mjs` | Monte9 | Next.js 配置（含动态 basePath） |
| 24 | `package.json` | Monte9 | 依赖配置 |
| 25 | `.env.local` | 新建 | 环境变量（从 `.env.example` 复制） |
| 26 | `src/components/MarkdownCode.tsx` | 新建 | markdown 代码渲染适配层（12.2） |
| 27 | `src/lib/db.ts` | 新建 | SQLite 连接与建表（16.3.3） |
| 28 | `src/app/api/conversations/route.ts` | 新建 | 会话列表与新建（16.3.4） |
| 29 | `src/app/api/conversations/[id]/route.ts` | 新建 | 会话消息读取与删除（16.3.4） |
| 30 | `src/app/api/memories/extract/route.ts` | 新建 | 记忆抽取（16.3.6） |
| 31 | `src/app/error.tsx` / `loading.tsx` | 新建 | 兜底页（12.12） |
| 32 | `src/lib/rate-limit.ts` | 新建 | 频率限制（13.3） |

---

*本文档基于 LobeChat (86K⭐)、NextChat (89K⭐)、Monte9 (119⭐) 三个开源项目的源码分析整理。*

---

## 8. 文件—实现对照表（执行方必读）

本表是本文档的唯一进度基准。标记「已给」的文件，代码在对应章节，逐字使用；标记「自写」的文件，接口契约在第 10 章，按契约实现，不要自创签名。

**v1.3 说明：第 12 章的修复包优先级高于本表，冲突时以第 12 章为准。**

**先看一条总原则：目录树里出现的文件，不等于都要建。** 下列 32 项已剔除原 v1.1 中的两个幽灵文件（`ModelSelector.tsx`、`DeepThinkToggle.tsx`）——模型选择器和深度思考开关已经内联在 `InputArea` 里（3.5），单独建了也不会被引用。

| # | 文件 | 状态 | 代码位置 / 说明 |
|---|------|------|----------------|
| 1 | `src/app/layout.tsx` | 已给 | 5.9 |
| 2 | `src/app/page.tsx` | 已给 | 5.10（**根路由，不要再建 `app/chat/page.tsx`**） |
| 3 | `src/app/globals.css` | 已给 | 2.4 |
| 4 | `src/app/api/v1/chat/route.ts` | 已给 | 4.2 |
| 5 | `src/app/api/v1/usage/route.ts` | 已给 | 5.8 |
| 6 | `src/components/Sidebar.tsx` | 已给 | 3.4 |
| 7 | `src/components/ChatArea.tsx` | 已给 | 3.7 |
| 8 | `src/components/MessageItem.tsx` | 已给 | 3.6 |
| 9 | `src/components/CodeBlock.tsx` | 已给 | 3.9 |
| 10 | `src/components/InputArea.tsx` | 已给 | 3.5（内含模型选择器与深度思考开关） |
| 11 | `src/components/EmptyState.tsx` | 已给 | 3.8 |
| 12 | `src/hooks/useChat.ts` | 已给 | 5.4，**但必须用 10.7 的整段替换版**（原文有两处竞态） |
| 13 | `src/hooks/useConversations.ts` | 已给 | 5.5 |
| 14 | `src/hooks/useStreaming.ts` | 已给 | 4.3，**打 10.7 修正 3 的补丁** |
| 15 | `src/hooks/useAutoResizeTextArea.ts` | 已给 | 5.6，直接可用 |
| 16 | `src/hooks/useLocalStorage.ts` | 已给 | 5.7，直接可用 |
| 17 | `src/lib/utils.ts` | 已给 | 5.2 |
| 18 | `src/lib/models.ts` | 已给 | 5.3 |
| 19 | `src/lib/stream.ts` | 已给 | 4.4 |
| 20 | `src/lib/gateway.ts` | **自写** | 10.5 完整实现（供 route.ts 复用，可选） |
| 21 | `src/store/chatStore.ts` | **可选** | 10.4；与 `useConversations` 二选一，不要同时用 |
| 22 | `src/types/index.ts` | 已给 | 5.1 |
| 23 | `tailwind.config.ts` | 已给 | 2.3 |
| 24 | `next.config.mjs` | 已给 | 2.5（v1.2 已改为 .mjs + 动态 basePath） |
| 25 | `postcss.config.js` | **自写** | 10.6.1 |
| 26 | `tsconfig.json` | **自写** | 10.6.2（`@/` 别名必须配，否则全项目报错） |
| 27 | `package.json` | 已给 | 2.2 |
| 28 | `.env.local` | 已给 | 6.1，从 `.env.example` 复制 |
| 29 | `src/lib/db.ts` | **自写** | 16.3.3（采用方案 A 时必须建） |
| 30 | `src/app/api/conversations/route.ts` | **自写** | 16.3.4 |
| 31 | `src/app/api/conversations/[id]/route.ts` | **自写** | 16.3.4 |
| 32 | `src/app/api/memories/extract/route.ts` | **自写** | 16.3.6 |

**开工顺序**：先建 26 号 `tsconfig.json` → 27 号 `package.json` → 25 号 `postcss.config.js` → 23 号 `tailwind.config.ts` → 24 号 `next.config.mjs`，再建 `src/types`、`src/lib`，最后组件与页面。**顺序反了会出现一堆找不到模块的报错，那些不是代码错误。**

---

## 9. 从零到跑通

### 9.1 前置条件

- Node.js ≥ 18.17（Next.js 14 硬要求），建议 20 LTS
- npm ≥ 9
- 一个可用的 `AI_GATEWAY_KEY`（没有 key 时页面能开，发消息会 401）
- 内网可访问 `aigate.catl.com`

### 9.2 命令序列

```bash
# 1. 建工程并进入
mkdir ai-chat && cd ai-chat

# 2. 按第 8 章清单创建目录（缺一层都会导致 import 失败）
mkdir -p src/app/api/v1/chat src/app/api/v1/usage \
         src/components src/hooks src/lib src/store src/types public

# 3. 写入 package.json（2.2）、tsconfig.json（10.6.2）、postcss.config.js（10.6.1）、
#    tailwind.config.ts（2.3）、next.config.mjs（2.5）、.env.example（6.1）

# 4. 安装依赖
npm install

# 5. 配置密钥
cp .env.example .env.local
# 编辑 .env.local，填入真实 AI_GATEWAY_KEY

# 6. 启动开发服务器
npm run dev
# 打开 http://localhost:3000

# 7. 构建验证（部署前必做）
npm run build && npm start
```

> 文档不给 `npm install` 这一步会直接卡死执行方——依赖没装，`next` 命令不存在，所有报错都是 `command not found`。

### 9.3 验收清单

按顺序勾，任何一项不过就不算完成：

- [ ] `npm run build` 零错误、零 TS 报错
- [ ] 首页打开无白屏，能看到空状态欢迎页与输入框
- [ ] 侧边栏能新建会话，刷新后会话还在（localStorage 生效）
- [ ] 输入「你好」回车，回复逐字出现，不是一次性蹦出
- [ ] 回复过程中点「停止」，输出立即中断
- [ ] 切换模型后，请求体里的 `model` 字段跟着变（看 Network 面板）
- [ ] 打开深度思考，请求体出现 `reasoning_effort`，思考内容与正式回复分开显示
- [ ] 刷新页面后消息记录仍在
- [ ] 浏览器 Network 里搜不到 `sk-` 开头的字符串（Key 没有泄漏到前端）

### 9.4 常见故障对照

| 现象 | 原因 | 处理 |
|------|------|------|
| 全屏白页面，控制台 404 | `basePath` 配了但静态资源没带前缀 | 按 2.5 同时设 `basePath` 与 `assetPrefix` |
| `Module not found: @/types` | `tsconfig.json` 缺 `paths` | 用 10.6.2 的完整版 |
| 发消息 401 | `.env.local` 没配 key，或进程没重启 | 配好后重启 `npm run dev` |
| 发消息 500 且返回 HTML | 网关地址写错或被内网代理拦 | 检查 `AI_GATEWAY_BASE`，用 curl 直连验证 |
| 回复一次性出现 | 客户端没用 `fetchEventSource`，走了普通 fetch | 用 4.3 的实现 |
| 回复到一半卡住 | 服务端没设 `Cache-Control: no-cache`，被中间层缓冲 | 按 4.2 补响应头 |
| 打字光标不消失 | 收到 `[DONE]` 后没有真正中断连接 | 见 10.7 修正 3 |
| 最后几个字丢失 | `onDone` 读的是 React state 快照 | 见 10.7 修正 1 |

---

## 10. 组件与 Hook 接口契约

第 8 章标「自写」的文件，按本节签名实现。**签名是硬约束**，与第 5 章已有代码的调用处一一对应，改了就连不上。

### 10.1 数据契约

```typescript
// src/types/index.ts
export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  model?: string;
  createdAt: number;
}

export interface Conversation {
  id: string;
  title: string;
  createdAt: number;
  updatedAt: number;
}

export interface ModelInfo {
  id: string;                  // 传给网关的 model 字段
  name: string;                // 界面显示名
  supportsReasoning: boolean;  // 是否支持深度思考
}
```

### 10.2 关于两个"幽灵文件"

原 v1.1 的目录树列了 `ModelSelector.tsx` 与 `DeepThinkToggle.tsx`，但 3.5 的 `InputArea` 已经把两者内联实现（一个 `<select>` 和一个带 `FiZap` 的按钮），主页面 5.10 也把 `models / selectedModel / onModelChange / deepThink / onDeepThinkChange` 全部传给了 `InputArea`。

**结论：这两个文件不要建。** 建了不会被引用，反而会让执行方以为还要额外接线。若后续想把它们拆成独立组件，从 `InputArea` 里把对应 JSX 原样搬出，props 就是同名那几个字段。

### 10.3 组件 Props 契约

| 组件 | Props | 说明 |
|------|-------|------|
| `Sidebar` | `conversations, currentId, onSelect, onNew, onDelete, collapsed, onToggle` | 全部必填，`onSelect(id)` |
| `ChatArea` | `messages, isStreaming, streamingContent, onRegenerate` | `streamingContent` 单独传，不塞进 messages |
| `MessageItem` | `message: ChatMessage, isStreaming?: boolean` | 单条渲染，Markdown 走 `CodeBlock` |
| `InputArea` | `value, onChange, onSend, disabled, models, selectedModel, onModelChange, deepThink, onDeepThinkChange` | 九个字段全必填，缺一个模型选择器或开关就不显示 |
| `EmptyState` | 无 | 纯展示 |
| `CodeBlock` | `language?: string, value: string` | 由 `react-markdown` 的 `code` 渲染器调用 |

### 10.4 Hook 返回值契约

| Hook | 入参 | 返回 | 调用方 |
|------|------|------|--------|
| `useChat(model, deepThink)` | `string, boolean` | `{ messages, isStreaming, streamingContent, send, stop, regenerate, setMessages }` | 主页面 5.10 |
| `useConversations()` | 无 | `{ conversations, currentId, selectConversation, newConversation, deleteConversation, updateTitle }` | Sidebar + 主页面 |
| `useStreaming()` | 无 | `{ stream(opts), stop() }` | `useChat` |
| `useAutoResizeTextArea()` | 无 | `RefObject<HTMLTextAreaElement>` | `InputArea`（直接挂到 `<textarea ref>`） |
| `useLocalStorage(key, initial)` | `string, T` | `[T, Dispatch<SetStateAction<T>>]` | 主页面两处、`useConversations` |

> 这张表按第 3、5 章的真实代码反推，照抄即可；不要按名字猜接口。

### 10.5 可选：`src/store/chatStore.ts`

**只在放弃 `useConversations`、改用全局状态时使用。两者同时存在会出现「侧边栏有会话、消息不跟着切」的错位。**

```typescript
'use client';

import { create } from 'zustand';
import type { ChatMessage, Conversation } from '@/types';

interface ChatState {
  conversations: Conversation[];
  messagesByConversation: Record<string, ChatMessage[]>;
  currentId: string | null;
  setCurrentId: (id: string | null) => void;
  upsertConversation: (conversation: Conversation) => void;
  removeConversation: (id: string) => void;
  setMessages: (conversationId: string, messages: ChatMessage[]) => void;
}

export const useChatStore = create<ChatState>((set) => ({
  conversations: [],
  messagesByConversation: {},
  currentId: null,
  setCurrentId: (id) => set({ currentId: id }),
  upsertConversation: (conversation) =>
    set((state) => {
      const exists = state.conversations.some((c) => c.id === conversation.id);
      return {
        conversations: exists
          ? state.conversations.map((c) => (c.id === conversation.id ? conversation : c))
          : [conversation, ...state.conversations],
      };
    }),
  removeConversation: (id) =>
    set((state) => {
      const next = { ...state.messagesByConversation };
      delete next[id];
      return {
        conversations: state.conversations.filter((c) => c.id !== id),
        messagesByConversation: next,
        currentId: state.currentId === id ? null : state.currentId,
      };
    }),
  setMessages: (conversationId, messages) =>
    set((state) => ({
      messagesByConversation: { ...state.messagesByConversation, [conversationId]: messages },
    })),
}));
```

### 10.6 配置文件

#### 10.6.1 `postcss.config.js`

```javascript
module.exports = {
  plugins: {
    tailwindcss: {},
    autoprefixer: {},
  },
};
```

#### 10.6.2 `tsconfig.json`

```json
{
  "compilerOptions": {
    "target": "ES2020",
    "lib": ["dom", "dom.iterable", "esnext"],
    "allowJs": true,
    "skipLibCheck": true,
    "strict": true,
    "noEmit": true,
    "esModuleInterop": true,
    "module": "esnext",
    "moduleResolution": "bundler",
    "resolveJsonModule": true,
    "isolatedModules": true,
    "jsx": "preserve",
    "incremental": true,
    "plugins": [{ "name": "next" }],
    "paths": { "@/*": ["./src/*"] }
  },
  "include": ["next-env.d.ts", "**/*.ts", "**/*.tsx", ".next/types/**/*.ts"],
  "exclude": ["node_modules"]
}
```

### 10.7 必须替换的 `useChat`（原文有两处竞态）

> ⚠️ **v1.3 起本节作废，`useChat` 以 12.9 的会话隔离版为准。**

原文 5.4 有两个真实缺陷：`onDone` 读 `streamingContentRef.current`，React 批量更新下会丢掉最后几个字；`regenerate` 先 `setMessages(prev => prev.slice(0,-1))` 再调 `send`，而 `send` 闭包里还是旧 `messages`，会重复追加一轮。

**用下面这段整体替换 5.4**，其余 hook 不动：

```typescript
// src/hooks/useChat.ts

'use client';

import { useState, useCallback } from 'react';
import { useStreaming } from './useStreaming';
import { generateId } from '@/lib/utils';
import type { ChatMessage } from '@/types';

export function useChat(model: string, deepThink: boolean) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [isStreaming, setIsStreaming] = useState(false);
  const [streamingContent, setStreamingContent] = useState('');
  const { stream, stop } = useStreaming();

  // history 由调用方显式传入，避免闭包读到旧的 messages
  const run = useCallback(
    async (history: ChatMessage[], userContent: string) => {
      const userMsg: ChatMessage = {
        id: generateId(), role: 'user', content: userContent, createdAt: Date.now(),
      };
      const assistantMsg: ChatMessage = {
        id: generateId(), role: 'assistant', content: '', model, createdAt: Date.now(),
      };
      const base = [...history, userMsg];

      setMessages([...base, assistantMsg]);
      setIsStreaming(true);
      setStreamingContent('');

      let acc = '';

      await stream({
        url: '/api/v1/chat',
        body: {
          model,
          messages: base.map((m) => ({ role: m.role, content: m.content })),
          ...(deepThink && { reasoning_effort: 'high' }),
        },
        onMessage: (chunk) => {
          acc += chunk;
          setStreamingContent(acc);
        },
        onDone: () => {
          setMessages((prev) => {
            const next = [...prev];
            const last = next.length - 1;
            if (next[last]?.role === 'assistant') {
              next[last] = { ...next[last], content: acc || '（模型没有返回内容）' };
            }
            return next;
          });
          setIsStreaming(false);
          setStreamingContent('');
        },
        onError: (e) => {
          setMessages((prev) => {
            const next = [...prev];
            const last = next.length - 1;
            if (next[last]?.role === 'assistant') {
              next[last] = { ...next[last], content: `出错了：${e.message}` };
            }
            return next;
          });
          setIsStreaming(false);
          setStreamingContent('');
        },
      });
    },
    [model, deepThink, stream],
  );

  const send = useCallback(
    (content: string) => {
      if (isStreaming || !content.trim()) return;
      void run(messages, content);
    },
    [isStreaming, messages, run],
  );

  const regenerate = useCallback(() => {
    if (isStreaming) return;
    const lastUserIndex = messages.map((m) => m.role).lastIndexOf('user');
    if (lastUserIndex < 0) return;
    void run(messages.slice(0, lastUserIndex), messages[lastUserIndex].content);
  }, [isStreaming, messages, run]);

  return { messages, isStreaming, streamingContent, send, stop, regenerate, setMessages };
}
```

### 10.8 `useStreaming` 的一处补丁（收到 `[DONE]` 要真断开）

4.3 里 `if (msg.data === '[DONE]') return finish();` 只置了标志位，底层连接还在读。改成：

```typescript
if (msg.data === '[DONE]') {
  finish();
  controller.abort();
  return;
}
```

`abort` 会触发 `signal.onabort = finish`，`finished` 标志保证 `onDone` 只跑一次。

---

## 11. 参考项目源码搬用说明

### 11.1 许可证状态（先看这张表再抄代码）

| 项目 | 许可证 | 能否直接复制 | 实际处理 |
|------|--------|-------------|----------|
| NextChat | MIT | 可以，保留版权与许可声明 | 4.3 的 SSE 结构、附录 A 的流程参考其实现 |
| LobeChat | Apache-2.0（含商用附加条款） | 代码层面可以，但组件强耦合 `antd-style` 与内部 store | **只搬设计规范**（色值、间距、无气泡布局），不复制组件源码 |
| Monte9 | **仓库内无 LICENSE 文件** | 严格意义上不可复制，默认保留所有权利 | 5.6 / 5.7 是按接口重写的等价实现，不使用其原始代码 |

> Monte9 那一行是重点：没有许可证的公开仓库，代码不等于可自由使用。5.6 / 5.7 保留的是接口形状与实现思路，不是原文。

### 11.2 NextChat 的 SSE 解析（MIT）

参考 `app/utils/chat.ts` 中 `stream()` / `streamWithThink()` 的分支结构，等价实现已在 4.3、4.4 给出。关键分支就四条，照这个顺序判：

```
1. content-type 是 text/plain        → 服务端返回的是纯文本错误，直接展示并结束
2. 非 text/event-stream 或 status !== 200 → 解析错误体，结束
3. data === "[DONE]"                 → 结束并 abort
4. 其余                              → JSON.parse，取 choices[0].delta.content 或 .reasoning_content
```

搬用时保留以下声明：

```typescript
/**
 * SSE 流式解析思路参考 NextChat (https://github.com/ChatGPTNextWeb/NextChat)
 * MIT License, Copyright (c) 2023-2025 NextChat
 */
```

### 11.3 Monte9 的两个 Hook：5.6 / 5.7 直接可用，不要替换

5.6 的 `useAutoResizeTextArea()` 返回 `RefObject`，直接挂到 `<textarea ref={textAreaRef}>`；5.7 的 `useLocalStorage` 返回 `[value, setValue]` 元组。两者签名与 3.5、5.10、5.5 的调用处完全吻合，**照抄即可，不需要改写**。

唯一建议加的一行防护在 5.7：读写 `localStorage` 的 `try/catch` 里，失败时不要 `console.error` 后返回初始值覆盖已有数据，保持静默降级即可，避免隐私模式下整个页面崩掉。

### 11.4 LobeChat 设计规范对照（只搬规范）

| 维度 | LobeChat 做法 | 本项目取值 |
|------|--------------|-----------|
| 主色 | 品牌蓝，用于选中与关键操作 | `#4d6bfe` |
| 背景 | 主区纯白，侧栏浅灰分层 | `#ffffff` / `#f9f9f9` |
| 气泡 | 不用气泡，靠角色标签与缩进区分 | 无气泡，左对齐正文 |
| 对话宽度 | 居中定宽，长文可读 | `max-width: 768px` |
| 输入框 | 胶囊形，圆角大于高度一半 | `border-radius: 24px` |
| 分隔 | 用 1px 浅灰线，不用阴影 | `#e8e8e8` |
| 图标 | 线性图标，1.5px 描边 | `react-icons` 线性系列 |

### 11.5 归属声明（放在 README 与文档页脚）

```text
本项目的交互设计与流式实现参考了以下开源项目：
- LobeChat (https://github.com/lobehub/lobe-chat) — Apache-2.0，UI 设计规范参考
- NextChat (https://github.com/ChatGPTNextWeb/NextChat) — MIT，SSE 流式解析思路参考
- Monte9/nextjs-tailwindcss-chatgpt-clone — 工程目录结构参考（无许可证，未复制源码）
```

---

## 附录 D：v1.2 变更记录

| 项 | 变更 |
|---|---|
| 新增第 8 章 | 28 个文件的状态对照表与开工顺序，剔除两个幽灵文件 |
| 新增第 9 章 | 从零到跑通的命令序列、9 条验收标准、8 类故障对照 |
| 新增第 10 章 | 真实 Props/Hook 契约表、配置文件、`useChat` 整段替换版、`useStreaming` 补丁 |
| 新增第 11 章 | 三个参考项目的许可证状态、可搬用边界、归属声明 |
| 修正 | 路径统一为 `src/app/page.tsx`，删除 `src/app/chat/page.tsx` 与 `redirect('/chat')` |
| 修正 | `next.config.js` → `next.config.mjs`，补动态 `basePath` 与 `assetPrefix` |
| 修正 | 删除 `ModelSelector.tsx`、`DeepThinkToggle.tsx`（已内联在 InputArea） |
| 修正 | 明确 `store/chatStore.ts` 与 `useConversations` 二选一 |

---

## 12. v1.3 修复包：六个文件整体替换

本章代码用于**整体替换**正文对应小节。替换后，正文原代码作废，以本章为准。第 8 章对照表已同步更新。

| 文件 | 动作 | 替换正文 |
|------|------|---------|
| `src/components/MarkdownCode.tsx` | 新增 | — |
| `src/components/CodeBlock.tsx` | 整体替换 | 3.9 |
| `src/components/MessageItem.tsx` | 改 3 处 | 3.6 |
| `src/components/Sidebar.tsx` | 整体替换 | 3.4 |
| `src/components/ChatArea.tsx` | 改 1 处 | 3.7 |
| `src/app/api/v1/chat/route.ts` | 整体替换 | 4.2 |
| `src/hooks/useStreaming.ts` | 改 2 处 | 4.3 |
| `src/hooks/useChat.ts` | 整体替换 | 5.4（同时作废 10.7） |
| `src/app/page.tsx` | 整体替换 | 5.10 |

### 12.1 问题根因（一句话版）

- `react-markdown` v9 的 `components.code` 收到的是 `{ node, className, children }`，不是 `{ language, value }`。直接挂 `CodeBlock` 会**类型报错、构建失败**。
- `useChat` 只维护一份全局 `messages`，与会话 id 无关，所以切换会话不换消息、新建会话不清空。
- 侧边栏底部是从别处抄来的写死数据。

### 12.2 新增 `src/components/MarkdownCode.tsx`

```tsx
'use client';

import CodeBlock from './CodeBlock';

interface MarkdownCodeProps {
  className?: string;
  children?: React.ReactNode;
  [key: string]: unknown;
}

/**
 * react-markdown v9 的 code 渲染器适配层。
 * 行内代码（无 language-xxx className）走 <code>，块级代码交给 CodeBlock。
 */
export function MarkdownCode({ className, children, ...rest }: MarkdownCodeProps) {
  const match = /language-(\w+)/.exec(className ?? '');
  const text = String(children ?? '').replace(/\n$/, '');

  if (!match) {
    return (
      <code className="rounded bg-ds-hover px-1.5 py-0.5 text-[13px] text-ds-text" {...rest}>
        {children}
      </code>
    );
  }

  return <CodeBlock language={match[1]} value={text} />;
}

export default MarkdownCode;
```

### 12.3 替换 `src/components/CodeBlock.tsx`

```tsx
'use client';

import { useState } from 'react';
import { FiCopy, FiCheck } from 'react-icons/fi';
import hljs from 'highlight.js';

interface CodeBlockProps {
  language: string;
  value: string;
}

export default function CodeBlock({ language, value }: CodeBlockProps) {
  const [copied, setCopied] = useState(false);

  const highlighted =
    language && hljs.getLanguage(language)
      ? hljs.highlight(value, { language }).value
      : hljs.highlightAuto(value).value;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(value);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = value;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="relative my-3">
      <div className="flex items-center justify-between rounded-t-lg bg-gray-800 px-4 py-2 text-xs text-gray-300">
        <span>{language || 'text'}</span>
        <button onClick={handleCopy} className="flex items-center gap-1 hover:text-white">
          {copied ? <FiCheck className="w-3 h-3" /> : <FiCopy className="w-3 h-3" />}
          {copied ? '已复制' : '复制'}
        </button>
      </div>
      <pre className="hljs !mt-0 overflow-x-auto !rounded-t-none">
        <code
          className={`language-${language}`}
          dangerouslySetInnerHTML={{ __html: highlighted }}
        />
      </pre>
    </div>
  );
}
```

> 高亮由 `hljs.highlight()` 在组件内完成，`rehype-highlight` 不再参与块级代码（它会被自定义渲染器顶掉）。`hljs.highlight` 会转义 HTML，`dangerouslySetInnerHTML` 在这里是安全的；不要把它换成直接插入原始 `value`。

### 12.4 修改 `src/components/MessageItem.tsx`（3 处）

```tsx
// 1) 改导入
import MarkdownCode from './MarkdownCode';

// 2) 删除 rehypeHighlight 的导入与使用
import remarkGfm from 'remark-gfm';
// <ReactMarkdown remarkPlugins={[remarkGfm]} rehypePlugins={[rehypeHighlight]}>
// 改为：
<ReactMarkdown remarkPlugins={[remarkGfm]}>

// 3) 改 components
components={{ code: MarkdownCode }}
```

`onCopy` 传不传都不会报错，但按钮会没反应——由 12.6 在 `ChatArea` 补上。

### 12.5 替换 `src/components/Sidebar.tsx`

去掉写死的用量与头像编号，用量改为外部传入，未知时显示破折号。

```tsx
'use client';

import { FiPlus, FiMessageSquare, FiTrash2 } from 'react-icons/fi';
import type { Conversation } from '@/types';

interface SidebarProps {
  conversations: Conversation[];
  currentId: string | null;
  onSelect: (id: string) => void;
  onNew: () => void;
  onDelete: (id: string) => void;
  collapsed: boolean;
  onToggle: () => void;
  usageLabel?: string;   // 例如 "本月已用 12.4%"，取不到就传 undefined
}

export default function Sidebar({
  conversations, currentId, onSelect, onNew, onDelete, collapsed, onToggle, usageLabel,
}: SidebarProps) {
  return (
    <>
      {/* 遮罩只在移动端抽屉打开时出现 */}
      {!collapsed && (
        <div
          className="fixed inset-0 z-20 bg-black/30 md:hidden"
          onClick={onToggle}
          aria-hidden
        />
      )}

      <aside
        className={`z-30 w-[260px] shrink-0 flex-col border-r border-ds-border bg-ds-sidebar md:static md:z-auto md:flex ${
          collapsed ? 'hidden' : 'fixed inset-y-0 left-0 flex'
        }`}
      >
        <div className="p-4">
          <button
            onClick={onNew}
            className="flex w-full items-center gap-2 rounded-lg border border-ds-border px-4 py-2.5 text-sm font-medium text-ds-text transition-colors hover:bg-ds-hover"
          >
            <FiPlus className="w-4 h-4" />
            新建对话
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-2">
          {conversations.map((conv) => (
            <div
              key={conv.id}
              onClick={() => onSelect(conv.id)}
              className={`group mb-0.5 flex cursor-pointer items-center gap-2 rounded-lg px-3 py-2.5 text-sm transition-colors ${
                conv.id === currentId
                  ? 'bg-ds-hover text-ds-text'
                  : 'text-ds-text-secondary hover:bg-ds-hover hover:text-ds-text'
              }`}
            >
              <FiMessageSquare className="w-4 h-4 flex-shrink-0" />
              <span className="flex-1 truncate">{conv.title}</span>
              <button
                onClick={(e) => { e.stopPropagation(); onDelete(conv.id); }}
                aria-label="删除会话"
                className="opacity-0 transition-opacity group-hover:opacity-100"
              >
                <FiTrash2 className="w-3.5 h-3.5 text-ds-text-secondary hover:text-red-500" />
              </button>
            </div>
          ))}
        </div>

        <div className="border-t border-ds-border p-4">
          <div className="mb-2 text-xs text-ds-text-secondary">
            用量：{usageLabel ?? '—'}
          </div>
          <div className="flex items-center gap-2 text-sm text-ds-text">
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-ds-primary text-xs text-white">
              AI
            </div>
            <span>当前用户</span>
          </div>
        </div>
      </aside>
    </>
  );
}
```

> 用量标签由页面传入，取不到就是「—」。**不要为占位写任何具体数字**，那是上一版最容易被当成真实数据带出去的地方。

### 12.6 修改 `src/components/ChatArea.tsx`（1 处）

给 `MessageItem` 补 `onCopy`：

```tsx
<MessageItem
  key={msg.id}
  message={{ ...msg, content: showStreaming ? streamingContent : msg.content }}
  isStreaming={showStreaming}
  onCopy={() => navigator.clipboard.writeText(msg.content)}
  onRegenerate={!isStreaming && isLast && msg.role === 'assistant' ? onRegenerate : undefined}
/>
```

### 12.7 替换 `src/app/api/v1/chat/route.ts`

补上入参校验、超时、异常兜底、反代不缓冲。

```typescript
import { NextRequest } from 'next/server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const MAX_MESSAGES = 60;
const MAX_CONTENT = 20000;
const UPSTREAM_TIMEOUT_MS = 120_000;

function gatewayBase(): string {
  return (process.env.AI_GATEWAY_BASE ?? 'https://aigate.catl.com/v1').replace(/\/+$/, '');
}

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  });
}

export async function POST(req: NextRequest) {
  // 1. 访问口令（未配置时跳过，便于本地调试；生产必须配）
  const required = process.env.APP_ACCESS_TOKEN;
  if (required) {
    const got = req.headers.get('authorization')?.replace(/^Bearer\s+/i, '');
    if (got !== required) return json({ error: 'unauthorized' }, 401);
  }

  // 2. 入参校验
  let body: { model?: string; messages?: unknown; reasoning_effort?: string };
  try {
    body = await req.json();
  } catch {
    return json({ error: 'invalid json body' }, 400);
  }

  const messages = body.messages;
  if (!Array.isArray(messages) || messages.length === 0) {
    return json({ error: 'messages is required' }, 400);
  }
  if (messages.length > MAX_MESSAGES) {
    return json({ error: `messages exceeds ${MAX_MESSAGES}` }, 413);
  }
  for (const m of messages as Array<{ role?: string; content?: unknown }>) {
    if (typeof m?.content !== 'string' || m.content.length > MAX_CONTENT) {
      return json({ error: `single message exceeds ${MAX_CONTENT} chars` }, 413);
    }
  }

  const key = process.env.AI_GATEWAY_KEY;
  if (!key) return json({ error: 'AI_GATEWAY_KEY not configured' }, 500);

  // 3. 上游请求，带超时与客户端断开联动
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), UPSTREAM_TIMEOUT_MS);
  req.signal.addEventListener('abort', () => controller.abort());

  let upstream: Response;
  try {
    upstream = await fetch(`${gatewayBase()}/chat/completions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
      body: JSON.stringify({
        model: body.model || 'DeepSeek-V4-Pro',
        messages,
        stream: true,
        ...(body.reasoning_effort ? { reasoning_effort: body.reasoning_effort } : {}),
      }),
      signal: controller.signal,
    });
  } catch {
    clearTimeout(timer);
    return json({ error: 'gateway unreachable or timeout' }, 502);
  }

  if (!upstream.ok) {
    clearTimeout(timer);
    const text = await upstream.text().catch(() => '');
    return json({ error: true, message: text.slice(0, 500) }, upstream.status);
  }
  if (!upstream.body) {
    clearTimeout(timer);
    return json({ error: 'gateway returned empty stream' }, 502);
  }

  // 4. 透传
  const reader = upstream.body.getReader();
  const stream = new ReadableStream<Uint8Array>({
    async start(c) {
      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          c.enqueue(value);
        }
      } catch (e) {
        c.error(e);
      } finally {
        clearTimeout(timer);
        try { c.close(); } catch { /* 已关闭 */ }
      }
    },
    cancel(reason) {
      clearTimeout(timer);
      controller.abort(reason);
    },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      'Connection': 'keep-alive',
      'X-Accel-Buffering': 'no',
    },
  });
}
```

### 12.8 修改 `src/hooks/useStreaming.ts`（2 处）

前端要带口令，`stream()` 的选项加 `headers`：

```typescript
interface StreamOptions {
  url: string;
  body: unknown;
  headers?: Record<string, string>;
  onMessage: (chunk: string) => void;
  onDone: () => void;
  onError: (e: Error) => void;
}
```

```typescript
await fetchEventSource(url, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json', ...(headers ?? {}) },
  body: JSON.stringify(body),
  signal: controller.signal,
  // ...其余不变
});
```

`useChat` 里统一带上：

```typescript
const token = typeof window !== 'undefined' ? sessionStorage.getItem('access-token') : null;
await stream({
  url: '/api/v1/chat',
  headers: token ? { Authorization: `Bearer ${token}` } : undefined,
  // ...
});
```

### 12.9 替换 `src/hooks/useChat.ts`（会话隔离版）

**这一版是修复「切换会话不换消息」的核心。** 消息按会话 id 分桶存在 localStorage。

```typescript
'use client';

import { useCallback, useState } from 'react';
import { useStreaming } from './useStreaming';
import useLocalStorage from './useLocalStorage';
import { generateId } from '@/lib/utils';
import type { ChatMessage } from '@/types';

interface UseChatOptions {
  conversationId: string | null;
  model: string;
  deepThink: boolean;
  /** 当前没有会话时，创建一个并返回 id */
  ensureConversation: () => string;
  /** 首条用户消息发出时回调，用于生成会话标题 */
  onTitle?: (id: string, title: string) => void;
}

export function useChat({ conversationId, model, deepThink, ensureConversation, onTitle }: UseChatOptions) {
  const [store, setStore] = useLocalStorage<Record<string, ChatMessage[]>>('chat-messages', {});
  const [isStreaming, setIsStreaming] = useState(false);
  const [streamingContent, setStreamingContent] = useState('');
  const { stream, stop } = useStreaming();

  const messages = conversationId ? store[conversationId] ?? [] : [];

  const write = useCallback(
    (cid: string, updater: (prev: ChatMessage[]) => ChatMessage[]) => {
      setStore((prev) => ({ ...prev, [cid]: updater(prev[cid] ?? []) }));
    },
    [setStore],
  );

  const run = useCallback(
    async (cid: string, history: ChatMessage[], content: string) => {
      const userMsg: ChatMessage = {
        id: generateId(), role: 'user', content, createdAt: Date.now(),
      };
      const assistantMsg: ChatMessage = {
        id: generateId(), role: 'assistant', content: '', model, createdAt: Date.now(),
      };
      const base = [...history, userMsg];

      write(cid, () => [...base, assistantMsg]);
      setIsStreaming(true);
      setStreamingContent('');

      let acc = '';
      const token = typeof window !== 'undefined' ? sessionStorage.getItem('access-token') : null;

      await stream({
        url: '/api/v1/chat',
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
        body: {
          model,
          messages: base.map((m) => ({ role: m.role, content: m.content })),
          ...(deepThink && { reasoning_effort: 'high' }),
        },
        onMessage: (chunk) => {
          acc += chunk;
          setStreamingContent(acc);
        },
        onDone: () => {
          write(cid, (prev) =>
            prev.map((m) =>
              m.id === assistantMsg.id ? { ...m, content: acc || '（模型没有返回内容）' } : m,
            ),
          );
          setIsStreaming(false);
          setStreamingContent('');
        },
        onError: (e) => {
          write(cid, (prev) =>
            prev.map((m) => (m.id === assistantMsg.id ? { ...m, content: `出错了：${e.message}` } : m)),
          );
          setIsStreaming(false);
          setStreamingContent('');
        },
      });
    },
    [model, deepThink, stream, write],
  );

  const send = useCallback(
    (content: string) => {
      if (isStreaming || !content.trim()) return;
      const cid = conversationId ?? ensureConversation();
      const history = store[cid] ?? [];
      if (history.every((m) => m.role !== 'user')) {
        onTitle?.(cid, content.slice(0, 20));
      }
      void run(cid, history, content);
    },
    [conversationId, ensureConversation, isStreaming, onTitle, run, store],
  );

  const regenerate = useCallback(() => {
    if (isStreaming || !conversationId) return;
    const history = store[conversationId] ?? [];
    const lastUserIndex = history.map((m) => m.role).lastIndexOf('user');
    if (lastUserIndex < 0) return;
    void run(conversationId, history.slice(0, lastUserIndex), history[lastUserIndex].content);
  }, [conversationId, isStreaming, run, store]);

  return { messages, isStreaming, streamingContent, send, stop, regenerate };
}
```

> 与旧版的三个差别：消息按 `conversationId` 分桶；`send` 在无会话时先建会话；首条消息触发 `onTitle`。`setMessages` 不再对外暴露，页面不需要它。

### 12.10 替换 `src/app/page.tsx`

```tsx
'use client';

import { useCallback, useEffect, useState } from 'react';
import Sidebar from '@/components/Sidebar';
import ChatArea from '@/components/ChatArea';
import InputArea from '@/components/InputArea';
import EmptyState from '@/components/EmptyState';
import { useChat } from '@/hooks/useChat';
import { useConversations } from '@/hooks/useConversations';
import useLocalStorage from '@/hooks/useLocalStorage';
import { MODELS, DEFAULT_MODEL } from '@/lib/models';

export default function ChatPage() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [input, setInput] = useState('');
  const [selectedModel, setSelectedModel] = useLocalStorage('chat-model', DEFAULT_MODEL);
  const [deepThink, setDeepThink] = useLocalStorage('chat-deep-think', false);
  const [usageLabel, setUsageLabel] = useState<string | undefined>(undefined);

  const {
    conversations, currentId, selectConversation, newConversation, deleteConversation, updateTitle,
  } = useConversations();

  const ensureConversation = useCallback(() => newConversation().id, [newConversation]);

  const { messages, isStreaming, streamingContent, send, stop, regenerate } = useChat({
    conversationId: currentId,
    model: selectedModel,
    deepThink,
    ensureConversation,
    onTitle: updateTitle,
  });

  // 首次进入：没有会话就建一个；有会话但未选中，就选第一条
  useEffect(() => {
    if (conversations.length === 0) newConversation();
    else if (!currentId) selectConversation(conversations[0].id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 用量标签（接口不可用时保持 undefined，显示「—」）
  useEffect(() => {
    let alive = true;
    fetch('/api/v1/usage')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (alive && d && typeof d.total_usage === 'number') {
          setUsageLabel(`$${d.total_usage.toFixed(2)}`);
        }
      })
      .catch(() => { /* 忽略，保持 — */ });
    return () => { alive = false; };
  }, []);

  const handleSend = () => {
    if (!input.trim() || isStreaming) return;
    send(input);
    setInput('');
    setSidebarOpen(false);
  };

  return (
    <div className="flex h-screen overflow-hidden">
      <Sidebar
        conversations={conversations}
        currentId={currentId}
        onSelect={(id) => { selectConversation(id); setSidebarOpen(false); }}
        onNew={() => { newConversation(); setSidebarOpen(false); }}
        onDelete={deleteConversation}
        collapsed={!sidebarOpen}
        onToggle={() => setSidebarOpen((v) => !v)}
        usageLabel={usageLabel}
      />

      <main className="flex h-full flex-1 flex-col">
        <div className="flex items-center gap-2 border-b border-ds-border px-4 py-2 md:hidden">
          <button
            onClick={() => setSidebarOpen(true)}
            className="rounded-lg border border-ds-border px-3 py-1.5 text-sm text-ds-text"
          >
            会话
          </button>
          <span className="truncate text-sm text-ds-text-secondary">
            {conversations.find((c) => c.id === currentId)?.title ?? '新对话'}
          </span>
        </div>

        {messages.length === 0 && !isStreaming ? (
          <div className="flex flex-1 items-center justify-center">
            <EmptyState />
          </div>
        ) : (
          <ChatArea
            messages={messages}
            isStreaming={isStreaming}
            streamingContent={streamingContent}
            onRegenerate={regenerate}
          />
        )}

        <InputArea
          value={input}
          onChange={setInput}
          onSend={handleSend}
          disabled={isStreaming}
          models={MODELS}
          selectedModel={selectedModel}
          onModelChange={setSelectedModel}
          deepThink={deepThink}
          onDeepThinkChange={setDeepThink}
        />
      </main>
    </div>
  );
}
```

> **两个容易踩的点**：① `currentId` 不持久化，刷新后会回到第一条会话，这是有意的简化；要保留「上次打开的那条」，把 `currentId` 也放进 `useLocalStorage`。② `useLocalStorage` 用惰性初始化读取，客户端首帧与服务端渲染可能不一致，控制台出现 hydration 警告时，在 `<html>` 或包裹层加 `suppressHydrationWarning`，不要为此改成 `useEffect` 读取——那会让首屏必然空一轮，`useEffect` 里的建会话逻辑就会多建一个空会话。
>
> `stop` 已从 `useChat` 返回，若 `InputArea` 需要「停止生成」按钮，把 `stop` 传进去，在 `disabled` 状态下渲染停止键。当前 `InputArea` 没有这个键，属可选增强。

### 12.11 补两个工程文件

`.gitignore`：

```gitignore
node_modules/
.next/
out/
build/
.env
.env.local
.env.*.local
*.log
.DS_Store
```

`.env.example`：

```env
# 必填：AI 网关密钥（只在服务端使用，不要加 NEXT_PUBLIC_）
AI_GATEWAY_KEY=sk-xxxxxxxx

# 可选：网关地址，默认 https://aigate.catl.com/v1
AI_GATEWAY_BASE=https://aigate.catl.com/v1

# 可选：访问口令。生产必填，未配置时接口不校验口令
APP_ACCESS_TOKEN=

# 可选：部署在子路径时填写，例如 /a261203zbhw
NEXT_PUBLIC_BASE_PATH=
```

### 12.12 补两个兜底页面

```tsx
// src/app/error.tsx
'use client';

export default function GlobalError({
  error, reset,
}: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="flex h-screen flex-col items-center justify-center gap-3">
      <p className="text-sm text-ds-text">页面出错了：{error.message}</p>
      <button onClick={reset} className="rounded-lg bg-ds-primary px-4 py-2 text-sm text-white">
        重试
      </button>
    </div>
  );
}
```

```tsx
// src/app/loading.tsx
export default function Loading() {
  return (
    <div className="flex h-screen items-center justify-center text-sm text-ds-text-secondary">
      加载中…
    </div>
  );
}
```

---

## 13. 安全与限流（上线前必做）

### 13.1 三层防护

| 层 | 作用 | 实现 |
|---|---|---|
| 访问口令 | 拦住拿到地址就能用的人 | `APP_ACCESS_TOKEN` + 前端 `sessionStorage` |
| 单请求限额 | 拦住超长文本、超多轮次 | 12.7 里的 `MAX_MESSAGES` / `MAX_CONTENT` |
| 频率限制 | 拦住脚本刷额度 | 见 13.3 |

### 13.2 口令怎么给到前端

口令不能写进代码，也不能放在 `NEXT_PUBLIC_` 变量里。最简做法：进页面时让用户输一次，存 `sessionStorage`，随请求带 `Authorization`。

```tsx
// src/components/TokenGate.tsx（可选增强）
'use client';

import { useEffect, useState } from 'react';

export function TokenGate({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [value, setValue] = useState('');

  useEffect(() => {
    if (sessionStorage.getItem('access-token')) setReady(true);
  }, []);

  if (ready) return <>{children}</>;

  return (
    <div className="flex h-screen items-center justify-center">
      <div className="w-80 space-y-3">
        <div className="text-sm text-ds-text">请输入访问口令</div>
        <input
          type="password"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          className="w-full rounded-lg border border-ds-border px-3 py-2 text-sm outline-none focus:border-ds-primary"
        />
        <button
          onClick={() => {
            if (!value.trim()) return;
            sessionStorage.setItem('access-token', value.trim());
            setReady(true);
          }}
          className="w-full rounded-lg bg-ds-primary py-2 text-sm text-white"
        >
          进入
        </button>
      </div>
    </div>
  );
}
```

在 `layout.tsx` 里包住 `{children}` 即可。口令错了会在发送时收到 401，前端显示「认证失败 (401)，请检查 API Key 配置」。

> 这是「防误用」级别，不是「防攻击」级别。真正的身份认证要接公司 SSO，那是另一套工作量，别用这个口令方案对外。

### 13.3 频率限制（单实例内存版）

多实例部署下内存计数不共享，需要 Redis；单容器足够用这个。

```typescript
// src/lib/rate-limit.ts
const WINDOW_MS = 60_000;
const MAX_PER_WINDOW = 20;

const hits = new Map<string, number[]>();

export function allow(key: string): boolean {
  const now = Date.now();
  const list = (hits.get(key) ?? []).filter((t) => now - t < WINDOW_MS);
  if (list.length >= MAX_PER_WINDOW) {
    hits.set(key, list);
    return false;
  }
  list.push(now);
  hits.set(key, list);
  return true;
}
```

在 `route.ts` 校验口令之后插入：

```typescript
import { allow } from '@/lib/rate-limit';
// ...
const who = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'local';
if (!allow(who)) return json({ error: 'too many requests' }, 429);
```

### 13.4 反代与网关侧注意

- Nginx 必须关缓冲：`proxy_buffering off;`，或依赖 12.7 已加的 `X-Accel-Buffering: no`。
- 网关侧如果有单独配额，把 `AI_GATEWAY_KEY` 用成一个专用 key，便于单独限流与吊销，不要和别的系统共用。
- 不要把 `AI_GATEWAY_KEY` 打进镜像层（`ENV` 指令会留在镜像历史里），用运行时环境变量注入。

---

## 14. 容器部署

### 14.1 `Dockerfile`

配合 2.5 的 `output: 'standalone'`：

```dockerfile
# 用 slim（glibc）而不是 alpine（musl）：better-sqlite3 的预编译包只覆盖 glibc，
# alpine 下每次都要现编译，还得额外装 python3/make/g++。
FROM node:20-slim AS deps
WORKDIR /app
RUN apt-get update \
 && apt-get install -y --no-install-recommends python3 make g++ \
 && rm -rf /var/lib/apt/lists/*
COPY package.json package-lock.json* ./
RUN npm ci

FROM node:20-slim AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
ENV NEXT_TELEMETRY_DISABLED=1
RUN npm run build

FROM node:20-slim AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=3000
RUN groupadd -r nodejs && useradd -r -g nodejs nextjs

# 关键：先建数据目录并交给运行用户，否则 USER nextjs 之后无法创建 SQLite 文件
RUN mkdir -p /app/data && chown -R nextjs:nodejs /app/data

COPY --from=builder /app/public ./public
COPY --from=builder /app/.next/standalone ./
COPY --from=builder /app/.next/static ./.next/static

USER nextjs
VOLUME ["/app/data"]
EXPOSE 3000
CMD ["node", "server.js"]
```

> 三个必查点：① 基础镜像必须是 glibc（slim/debian），alpine 会在 `npm ci` 阶段编译失败；② `/app/data` 必须先 `chown` 给 `nextjs`，否则 `db.ts` 的 `mkdirSync` 抛 `EACCES`；③ 必须声明 `VOLUME` 或 compose 挂载，否则容器重建记忆全丢。

### 14.2 `start.sh`

```bash
#!/usr/bin/env sh
set -eu
: "${AI_GATEWAY_KEY:?AI_GATEWAY_KEY 未设置}"
exec node server.js
```

### 14.3 `docker-compose.yml`

```yaml
services:
  ai-chat:
    build: .
    ports:
      - "3000:3000"
    environment:
      AI_GATEWAY_KEY: ${AI_GATEWAY_KEY}
      AI_GATEWAY_BASE: ${AI_GATEWAY_BASE:-https://aigate.catl.com/v1}
      APP_ACCESS_TOKEN: ${APP_ACCESS_TOKEN:-}
      SQLITE_PATH: /app/data/app.db
    volumes:
      - ./data:/app/data
    restart: unless-stopped
```

### 14.4 子路径部署

```bash
NEXT_PUBLIC_BASE_PATH=/a261203zbhw npm run build
```

构建时就要带上，运行时改无效——`basePath` 是编译期注入的。前端请求一律用相对路径，不要拼域名。

---

## 15. 上线前检查表

**能跑**
- [ ] `npm run build` 零错误
- [ ] 代码块有高亮、能复制（验证 12.2 / 12.3 生效）
- [ ] 新建会话后消息为空，切回旧会话消息还在（验证 12.9）
- [ ] 首条消息发出后，侧边栏标题从「新对话」变成消息前 20 字
- [ ] 侧边栏底部没有写死的金额或编号（验证 12.5）

**安全**
- [ ] `.env.local` 不在 Git 里（`git status` 看不到）
- [ ] 仓库历史里搜不到 `sk-`（`git log -p | grep sk-`）
- [ ] 生产环境配了 `APP_ACCESS_TOKEN`，不带口令请求返回 401
- [ ] 超过 60 条消息或单条 2 万字的请求返回 413
- [ ] 同一 IP 一分钟第 21 次请求返回 429

**记忆与持久化（仅采用第 16 章时）**
- [ ] 重启容器后会话与记忆还在（`/app/data` 已挂 volume）
- [ ] 同一会话 5 分钟内连续发消息，只触发一次抽取
- [ ] 抽出来的记忆是「事实」不是「提问」，人工抽检 10 条
- [ ] 删除会话后，`memories` 里 `source_conv` 对应的记录一并消失
- [ ] 新写入的记忆能在下一轮被召回（不要被已用记忆挤到 200 条之外）

**部署**
- [ ] 容器内只有运行时环境变量，镜像里没有 key
- [ ] 反代关闭缓冲，流式是真逐字
- [ ] 子路径部署时静态资源 200，不是 404
- [ ] 网关断开时页面给出错误提示，不白屏

---

## 附录 E：v1.3 变更记录

| 项 | 变更 |
|---|---|
| 修复 P0-1 | 新增 `MarkdownCode` 适配层，`CodeBlock` 改用 `hljs.highlight`，解决 react-markdown v9 类型不匹配导致的构建失败 |
| 修复 P0-2 | `useChat` 改为按会话 id 分桶存储，切换会话生效；`send` 自动创建会话 |
| 修复 P0-3 | 首条消息回调 `onTitle`，会话标题不再是固定的「新对话」 |
| 修复 P0-4 | 删除 Sidebar 写死的 `$223.78` 与 `60401094`，用量改为接口传入 |
| 修复 P1-5 | 补 `.gitignore` 与 `.env.example`，密钥不再进仓库 |
| 修复 P1-6 | 新增第 13 章：口令、单请求限额、频率限制 |
| 修复 P1-7 | `route.ts` 补入参校验、120 秒超时、`X-Accel-Buffering: no`、客户端断开联动 |
| 修复 P1-8 | 新增第 14 章：Dockerfile、start.sh、compose、子路径构建 |
| 修复 P2-9 | `ChatArea` 补传 `onCopy` |
| 修复 P2-10 | Sidebar 改为移动端抽屉式，主页面加小屏会话按钮 |
| 修复 P2-11 | 会话消息改由 `useLocalStorage` 分桶持久化，刷新不丢 |
| 修复 P2-12 | 补 `error.tsx` / `loading.tsx` 兜底页 |
| 修复 P2-13 | usage 单位按「美元」展示，接口不可用时显示「—」 |

---

## 16. 记忆与会话持久化（v1.4 融合方案）

### 16.1 先把三件事分开

| 概念 | 现在有没有 | 边界 |
|------|-----------|------|
| 上下文 | 有 | 当前会话的消息全部重发给模型，受 60 条 / 单条 2 万字限制 |
| 历史 | 有，但只在本机 | localStorage，换浏览器即丢，多人同机可见 |
| 记忆 | 没有 | 跨会话不保留任何用户事实 |

本章解决后两个。**不要指望模型自己“记住”**——它不是记忆，只是每次把同一段文字重新读一遍。

### 16.2 选型对比（2026-12 实测数据）

| 方案 | Star | 许可证 | 形态 | 接入成本 | 适配判断 |
|------|------|--------|------|---------|---------|
| `mem0ai/mem0` | 70.0k | Apache-2.0 | Python 库 + TS SDK `mem0ai` | 中 | **最贴合**。`npm i mem0ai` 即可，不强制额外服务 |
| `letta-ai/letta` | 25.6k | Apache-2.0 | Python 独立服务 | 高 | 功能全，但要单开容器 + 自己的 DB |
| `getzep/zep` | 5.0k | Apache-2.0 | Go/Python 服务 | 高 | 企业级，Go 服务，运维重 |
| `memodb-io/memobase` | 3.0k | Apache-2.0 | Python 服务 | 高 | 偏用户画像，仍需独立服务 |
| `LibreChat-AI/LibreChat` | 47.8k | MIT | 完整聊天平台（MongoDB） | 不适用 | 不适合内嵌，**只参考其会话 schema 思路** |
| 自建 SQLite | — | — | 无额外依赖 | 低 | 单容器、内网、几十人规模的最优解 |

**结论：单容器内网部署选自建；已有 Python 生态、要做多用户画像再上 mem0。** 本章两套都给，代码可以并存（自建为主，mem0 为可选增强）。

### 16.3 方案 A：自建 SQLite（推荐）

#### 16.3.1 依赖与构建配置

```bash
npm i better-sqlite3
npm i -D @types/better-sqlite3
```

`better-sqlite3` 是原生模块，Next.js 打包时必须外置，否则 standalone 产物运行时报 `Cannot find module`：

```javascript
// next.config.mjs 追加
const nextConfig = {
  // ...原配置
  experimental: {
    serverComponentsExternalPackages: ['better-sqlite3'],
  },
};
```

#### 16.3.2 表结构

```sql
CREATE TABLE IF NOT EXISTS conversations (
  id          TEXT PRIMARY KEY,
  user_id     TEXT NOT NULL DEFAULT 'local',
  title       TEXT NOT NULL DEFAULT '新对话',
  created_at  INTEGER NOT NULL,
  updated_at  INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS messages (
  id              TEXT PRIMARY KEY,
  conversation_id TEXT NOT NULL,
  role            TEXT NOT NULL,          -- user | assistant
  content         TEXT NOT NULL,
  created_at      INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_messages_conv ON messages(conversation_id, created_at);

CREATE TABLE IF NOT EXISTS memories (
  id           TEXT PRIMARY KEY,
  user_id      TEXT NOT NULL DEFAULT 'local',
  content      TEXT NOT NULL,             -- 一条事实，一句话
  keywords     TEXT NOT NULL DEFAULT '',  -- 空格分隔，用于粗召回
  source_conv  TEXT,                      -- 来源会话，便于追溯与删除
  created_at   INTEGER NOT NULL,
  last_used_at INTEGER
);
CREATE INDEX IF NOT EXISTS idx_memories_user ON memories(user_id, last_used_at);
```

设计取舍：

- **不做向量检索**。内网几十人、记忆量在千条以内，关键词 + 时间衰减足够；上向量要多一个 embedding 服务和一库依赖。
- **一条记忆一句话**，不做长文档切片。切片是给知识库用的，不是给“记住你是谁”用的。
- **`source_conv` 保留来源**，用户要求删某段对话时能连带删掉它产生的记忆。

#### 16.3.2.1 单用户假设（必须知道）

本章全部代码把 `user_id` 写死为 `'local'`，与第 13 章那个「只防误用」的口令方案配套。这意味着：**同一台部署上的所有人共享会话与记忆。**

- 内部小范围试用：可以接受，但要在产品说明里写清楚。
- 要区分到人：第 13 章的口令换成每人一个，请求进来时用 `sha256(token).slice(0,16)` 当 `user_id`，所有 SQL 的 `'local'` 换成该值。
- 要真正多用户：接公司 SSO，`user_id` 用员工号，别自建账号体系。

#### 16.3.3 `src/lib/db.ts`

```typescript
import Database from 'better-sqlite3';
import path from 'node:path';
import fs from 'node:fs';

const file = process.env.SQLITE_PATH ?? path.join(process.cwd(), 'data', 'app.db');
fs.mkdirSync(path.dirname(file), { recursive: true });

const db = new Database(file);
db.pragma('journal_mode = WAL');

db.exec(`
CREATE TABLE IF NOT EXISTS conversations (
  id TEXT PRIMARY KEY, user_id TEXT NOT NULL DEFAULT 'local',
  title TEXT NOT NULL DEFAULT '新对话', created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS messages (
  id TEXT PRIMARY KEY, conversation_id TEXT NOT NULL, role TEXT NOT NULL,
  content TEXT NOT NULL, created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_messages_conv ON messages(conversation_id, created_at);
CREATE TABLE IF NOT EXISTS memories (
  id TEXT PRIMARY KEY, user_id TEXT NOT NULL DEFAULT 'local', content TEXT NOT NULL,
  keywords TEXT NOT NULL DEFAULT '', source_conv TEXT, created_at INTEGER NOT NULL, last_used_at INTEGER
);
CREATE INDEX IF NOT EXISTS idx_memories_user ON memories(user_id, last_used_at);
`);

export default db;
```

#### 16.3.4 会话与消息 API

```typescript
// src/app/api/conversations/route.ts
import { NextRequest } from 'next/server';
import db from '@/lib/db';
import { randomUUID } from 'node:crypto';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  const rows = db.prepare(
    `SELECT id, title, created_at AS createdAt, updated_at AS updatedAt
     FROM conversations WHERE user_id = 'local' ORDER BY updated_at DESC LIMIT 200`,
  ).all();
  return Response.json({ conversations: rows });
}

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const now = Date.now();
  const id = randomUUID();
  db.prepare(
    `INSERT INTO conversations (id, user_id, title, created_at, updated_at) VALUES (?, 'local', ?, ?, ?)`,
  ).run(id, String(body.title ?? '新对话').slice(0, 40), now, now);
  return Response.json({ id, title: body.title ?? '新对话', createdAt: now, updatedAt: now });
}
```

```typescript
// src/app/api/conversations/[id]/route.ts
import db from '@/lib/db';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const USER_ID = 'local';

/** 所有读写都带 user_id 条件，避免知道 id 就能读别人的会话 */
function owns(id: string): boolean {
  return !!db.prepare(`SELECT 1 FROM conversations WHERE id = ? AND user_id = ? LIMIT 1`)
    .get(id, USER_ID);
}

export async function GET(_: Request, { params }: { params: { id: string } }) {
  if (!owns(params.id)) return Response.json({ error: 'not found' }, { status: 404 });

  const messages = db.prepare(
    `SELECT id, role, content, created_at AS createdAt FROM messages
     WHERE conversation_id = ? ORDER BY created_at ASC`,
  ).all(params.id);
  return Response.json({ messages });
}

export async function DELETE(_: Request, { params }: { params: { id: string } }) {
  if (!owns(params.id)) return Response.json({ error: 'not found' }, { status: 404 });

  const tx = db.transaction((id: string) => {
    db.prepare(`DELETE FROM messages WHERE conversation_id = ?`).run(id);
    db.prepare(`DELETE FROM conversations WHERE id = ? AND user_id = ?`).run(id, USER_ID);
    db.prepare(`DELETE FROM memories WHERE source_conv = ? AND user_id = ?`).run(id, USER_ID);
  });
  tx(params.id);
  return Response.json({ ok: true });
}
```

#### 16.3.5 聊天路由最终版（召回 + 落库 + 流式解析）

**整段替换 12.7 的 `route.ts`。** 这一版把召回、用户消息落库、助手回复落库、SSE 有状态解析都放进去了，不再需要额外拼补丁。

```typescript
// src/app/api/v1/chat/route.ts
import { NextRequest } from 'next/server';
import { randomUUID } from 'node:crypto';
import db from '@/lib/db';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const MAX_MESSAGES = 60;
const MAX_CONTENT = 20000;
const UPSTREAM_TIMEOUT_MS = 120_000;
const USER_ID = 'local';

function gatewayBase(): string {
  return (process.env.AI_GATEWAY_BASE ?? 'https://aigate.catl.com/v1').replace(/\/+$/, '');
}

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  });
}

/** 有状态 SSE 增量解析：跨 TCP 块的半行会留在 buffer 里等下一次 */
class SseDeltaExtractor {
  private buffer = '';

  push(chunk: string): string {
    this.buffer += chunk;
    const lines = this.buffer.split('\n');
    this.buffer = lines.pop() ?? '';
    let out = '';
    for (const line of lines) {
      const t = line.trim();
      if (!t.startsWith('data:')) continue;
      const payload = t.slice(5).trim();
      if (!payload || payload === '[DONE]') continue;
      try {
        const parsed = JSON.parse(payload);
        out += parsed.choices?.[0]?.delta?.content ?? '';
      } catch {
        /* 半包或非 JSON，跳过 */
      }
    }
    return out;
  }
}

export async function POST(req: NextRequest) {
  // 1. 口令
  const required = process.env.APP_ACCESS_TOKEN;
  if (required) {
    const got = req.headers.get('authorization')?.replace(/^Bearer\s+/i, '');
    if (got !== required) return json({ error: 'unauthorized' }, 401);
  }

  // 2. 入参
  let body: {
    model?: string;
    messages?: unknown;
    reasoning_effort?: string;
    conversation_id?: string;
  };
  try {
    body = await req.json();
  } catch {
    return json({ error: 'invalid json body' }, 400);
  }

  const messages = body.messages as Array<{ role: string; content: string }> | undefined;
  if (!Array.isArray(messages) || messages.length === 0) {
    return json({ error: 'messages is required' }, 400);
  }
  if (messages.length > MAX_MESSAGES) {
    return json({ error: `messages exceeds ${MAX_MESSAGES}` }, 413);
  }
  for (const m of messages) {
    if (typeof m?.content !== 'string' || m.content.length > MAX_CONTENT) {
      return json({ error: `single message exceeds ${MAX_CONTENT} chars` }, 413);
    }
  }

  const key = process.env.AI_GATEWAY_KEY;
  if (!key) return json({ error: 'AI_GATEWAY_KEY not configured' }, 500);

  const convId = String(body.conversation_id ?? '');
  const lastUserText = String([...messages].reverse().find((m) => m.role === 'user')?.content ?? '');

  // 3. 召回：新记忆也要能进候选，所以用 COALESCE 兜住 last_used_at 为空的情况
  const candidates = db.prepare(
    `SELECT id, content, keywords, last_used_at AS lastUsedAt
     FROM memories
     WHERE user_id = ?
     ORDER BY COALESCE(last_used_at, created_at) DESC
     LIMIT 200`,
  ).all(USER_ID) as Array<{ id: string; content: string; keywords: string; lastUsedAt: number | null }>;

  const picked = candidates
    .map((m) => {
      let score = 0;
      for (const kw of m.keywords.split(/\s+/).filter(Boolean)) {
        if (kw.length >= 2 && lastUserText.includes(kw)) score += 2;
      }
      const days = m.lastUsedAt ? (Date.now() - m.lastUsedAt) / 86400000 : 30;
      score += Math.max(0, 1 - days / 30) * 0.5;
      return { ...m, score };
    })
    .filter((m) => m.score > 0.2)
    .sort((a, b) => b.score - a.score)
    .slice(0, 5);

  const memoryBlock = picked.length
    ? `以下是关于当前用户的长期记忆，仅在相关时使用，不要主动复述：\n${picked
        .map((m) => `- ${m.content}`)
        .join('\n')}`
    : '';

  const finalMessages = memoryBlock
    ? [{ role: 'system', content: memoryBlock }, ...messages]
    : messages;

  // 4. 用户消息落库
  if (convId) {
    db.prepare(
      `INSERT INTO messages (id, conversation_id, role, content, created_at) VALUES (?,?,?,?,?)`,
    ).run(randomUUID(), convId, 'user', lastUserText, Date.now());
    db.prepare(`UPDATE conversations SET updated_at = ? WHERE id = ? AND user_id = ?`)
      .run(Date.now(), convId, USER_ID);

    if (picked.length) {
      const placeholders = picked.map(() => '?').join(',');
      db.prepare(`UPDATE memories SET last_used_at = ? WHERE id IN (${placeholders})`)
        .run(Date.now(), ...picked.map((m) => m.id));
    }
  }

  // 5. 上游请求
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), UPSTREAM_TIMEOUT_MS);
  req.signal.addEventListener('abort', () => controller.abort());

  let upstream: Response;
  try {
    upstream = await fetch(`${gatewayBase()}/chat/completions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
      body: JSON.stringify({
        model: body.model || 'DeepSeek-V4-Pro',
        messages: finalMessages,
        stream: true,
        ...(body.reasoning_effort ? { reasoning_effort: body.reasoning_effort } : {}),
      }),
      signal: controller.signal,
    });
  } catch {
    clearTimeout(timer);
    return json({ error: 'gateway unreachable or timeout' }, 502);
  }

  if (!upstream.ok) {
    clearTimeout(timer);
    const text = await upstream.text().catch(() => '');
    return json({ error: true, message: text.slice(0, 500) }, upstream.status);
  }
  if (!upstream.body) {
    clearTimeout(timer);
    return json({ error: 'gateway returned empty stream' }, 502);
  }

  // 6. 透传 + 顺手抽取助手文本
  const reader = upstream.body.getReader();
  const decoder = new TextDecoder();
  const extractor = new SseDeltaExtractor();
  let assistantText = '';

  const stream = new ReadableStream<Uint8Array>({
    async start(c) {
      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          c.enqueue(value);
          assistantText += extractor.push(decoder.decode(value, { stream: true }));
        }
      } catch (e) {
        c.error(e);
      } finally {
        clearTimeout(timer);
        if (convId && assistantText.trim()) {
          try {
            db.prepare(
              `INSERT INTO messages (id, conversation_id, role, content, created_at) VALUES (?,?,?,?,?)`,
            ).run(randomUUID(), convId, 'assistant', assistantText, Date.now());
            db.prepare(`UPDATE conversations SET updated_at = ? WHERE id = ? AND user_id = ?`)
              .run(Date.now(), convId, USER_ID);
          } catch {
            /* 落库失败不影响已经发出去的回复 */
          }
        }
        try { c.close(); } catch { /* 已关闭 */ }
      }
    },
    cancel(reason) {
      clearTimeout(timer);
      controller.abort(reason);
    },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      'Connection': 'keep-alive',
      'X-Accel-Buffering': 'no',
    },
  });
}
```

> 与 12.7 的差别只有四处：`finalMessages` 带记忆、请求前后各写一次库、`SseDeltaExtractor` 处理跨块半行、落库失败被吞掉不打断输出。**不要在两处同时保留旧版 `route.ts`，只留这一份。**

#### 16.3.6 记忆抽取（每轮结束后异步跑）

```typescript
// src/app/api/memories/extract/route.ts
import { NextRequest } from 'next/server';
import db from '@/lib/db';
import { randomUUID } from 'node:crypto';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const PROMPT = `从下面这段对话里抽取关于用户的长期事实，最多 3 条。
只抽稳定信息（身份、职业、长期偏好、正在做的项目、明确的目标），
不抽一次性的情绪、临时安排、提问内容。
每条一句话，不超过 30 字，并给 1-3 个用于检索的关键词。
只输出 JSON 数组，形如 [{"content":"...","keywords":["...","..."]}]，不要任何解释。`;

// 节流：同一会话 5 分钟内只抽一次，否则每轮对话都要多打一次 LLM
const lastRun = new Map<string, number>();
const MIN_INTERVAL_MS = 5 * 60_000;

export async function POST(req: NextRequest) {
  const { conversationId } = await req.json().catch(() => ({ conversationId: '' }));
  if (!conversationId) return Response.json({ ok: false }, { status: 400 });

  const now = Date.now();
  if (now - (lastRun.get(conversationId) ?? 0) < MIN_INTERVAL_MS) {
    return Response.json({ ok: true, skipped: true });
  }
  lastRun.set(conversationId, now);

  const rows = db.prepare(
    `SELECT role, content FROM messages WHERE conversation_id = ? ORDER BY created_at DESC LIMIT 20`,
  ).all(conversationId) as Array<{ role: string; content: string }>;
  if (rows.length < 2) return Response.json({ ok: true, added: 0 });

  const dialogue = rows.reverse().map((r) => `${r.role}: ${r.content}`).join('\n');
  const key = process.env.AI_GATEWAY_KEY ?? '';
  const base = (process.env.AI_GATEWAY_BASE ?? 'https://aigate.catl.com/v1').replace(/\/+$/, '');

  const resp = await fetch(`${base}/chat/completions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
    body: JSON.stringify({
      model: process.env.MEMORY_MODEL ?? 'DeepSeek-V4-Flash',
      messages: [{ role: 'system', content: PROMPT }, { role: 'user', content: dialogue }],
      temperature: 0.2,
    }),
  }).catch(() => null);

  if (!resp?.ok) return Response.json({ ok: false }, { status: 502 });

  const data = await resp.json().catch(() => null);
  const text: string = data?.choices?.[0]?.message?.content ?? '';
  const jsonText = text.slice(text.indexOf('['), text.lastIndexOf(']') + 1);

  let items: Array<{ content?: string; keywords?: string[] }> = [];
  try { items = JSON.parse(jsonText); } catch { return Response.json({ ok: true, added: 0 }); }

  const insert = db.prepare(
    `INSERT INTO memories (id, user_id, content, keywords, source_conv, created_at)
     VALUES (?, 'local', ?, ?, ?, ?)`,
  );
  const exists = db.prepare(`SELECT 1 FROM memories WHERE content = ? LIMIT 1`);

  let added = 0;
  for (const it of items.slice(0, 3)) {
    const content = String(it.content ?? '').trim();
    if (content.length < 4 || content.length > 60) continue;
    if (exists.get(content)) continue;
    insert.run(randomUUID(), content, (it.keywords ?? []).join(' '), conversationId, Date.now());
    added += 1;
  }
  return Response.json({ ok: true, added });
}
```

#### 16.3.7 前端改造点

> **与 12.9 的关系（二选一，不要并存）**：采用方案 A 时，用 16.3.7 替换 12.9 中「用 `useLocalStorage` 存消息」的那两段；`send` / `run` / `onDone` 的结构仍按 12.9。12.9 的 localStorage 版只在「不做后端持久化」时使用。

| 位置 | 改什么 |
|------|--------|
| `useConversations` | 不再用 localStorage，改为挂载时 `GET /api/conversations`，新建走 `POST`，删除走 `DELETE` |
| `useChat` | 打开会话时 `GET /api/conversations/:id` 拿历史；请求体加 `conversation_id` |
| `onDone` | 追加一次 `fetch('/api/memories/extract', { method:'POST', body: JSON.stringify({ conversationId }) })`，不 await |
| Sidebar | 不变，数据结构仍是 `{id,title}` |

`useChat` 的关键改动只有三处：

```typescript
// 1) 不再用 useLocalStorage 存消息，改为 state + 拉取
const [messages, setMessages] = useState<ChatMessage[]>([]);
useEffect(() => {
  if (!conversationId) { setMessages([]); return; }
  fetch(`/api/conversations/${conversationId}`)
    .then((r) => r.json())
    .then((d) => setMessages(d.messages ?? []));
}, [conversationId]);

// 2) 请求体加会话 id
body: { model, messages: [...], conversation_id: cid, ...(deepThink && { reasoning_effort: 'high' }) }

// 3) onDone 里触发抽取（不阻塞 UI）
void fetch('/api/memories/extract', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ conversationId: cid }),
});
```

### 16.4 方案 B：接 mem0（可选增强）

#### 16.4.1 安装与最小配置

```bash
npm i mem0ai
```

```typescript
// src/lib/memory.ts
import { Memory } from 'mem0ai/oss';

const base = (process.env.AI_GATEWAY_BASE ?? 'https://aigate.catl.com/v1').replace(/\/+$/, '');

export const memory = new Memory({
  llm: {
    provider: 'openai',
    config: {
      apiKey: process.env.AI_GATEWAY_KEY ?? '',
      model: process.env.MEMORY_MODEL ?? 'DeepSeek-V4-Flash',
      baseURL: base,
    },
  },
  embedder: {
    provider: 'openai',
    config: {
      apiKey: process.env.AI_GATEWAY_KEY ?? '',
      model: 'text-embedding-3-small',
      baseURL: base,
    },
  },
  vectorStore: {
    provider: 'memory',
    config: { collectionName: 'memories', dimension: 1536 },
  },
});
```

#### 16.4.2 三个调用点

```typescript
// 写完一轮对话后
await memory.add(
  messages.map((m) => ({ role: m.role, content: m.content })),
  { userId: 'local' },
);

// 发请求前召回
const found = await memory.search(lastUserText, { filters: { user_id: 'local' } });
const memoryBlock = found.results.length
  ? `关于用户的长期记忆：\n${found.results.map((r) => `- ${r.memory}`).join('\n')}`
  : '';

// 清空（deleteAll 在不同版本里方法名不一致，用 getAll + delete 更稳）
const all = await memory.getAll({ userId: 'local' });
for (const item of all) await memory.delete(item.id);
```

#### 16.4.3 三个必须先验证的前提

1. **网关要支持 `/embeddings`**。mem0 默认用 `text-embedding-3-small`，aigate 是 OpenAI 兼容网关，但 embedding 端点是否开放、模型名是否一致，**必须先 curl 验证**：
   ```bash
   curl -s https://aigate.catl.com/v1/embeddings \
     -H "Authorization: Bearer $AI_GATEWAY_KEY" -H "Content-Type: application/json" \
     -d '{"model":"text-embedding-3-small","input":"test"}' | head -c 200
   ```
   不通就换本地 embedder（`provider: 'huggingface'` 或 `'ollama'`），代价是多一个模型下载或一个 ollama 服务。

2. **`vectorStore: 'memory'` 重启即丢**。生产要换 `qdrant`（多一个容器）或确认 mem0 的 sqlite 向量支持可用。

3. **`baseURL` 是否被 mem0 的 openai provider 透传**，以 `mem0ai` 当前版本实测为准；不通就把网关包成一层标准 OpenAI 代理，或改用 `provider: 'ollama'` 指向本地。

### 16.5 两方案怎么选

| 场景 | 选择 |
|------|------|
| 单容器、内网、几十人、要快 | **方案 A**（SQLite + 关键词召回） |
| 要做用户画像、跨项目共享记忆、能加服务 | 方案 B（mem0） |
| 要完整多用户聊天平台 | 不改造，直接用 LibreChat（MIT，MongoDB） |

**不建议两套并行**：同一份记忆存两个地方，删不干净，用户会看到 A 记住了 B 没记住。

### 16.6 隐私边界（写进产品说明）

- 记忆只存判断结论，**不存原文对话**（原文在 messages 表，删会话即删）。
- 明确禁止抽取：身份证号、手机号、银行卡、密钥、token、密码、健康诊断细节。
- 抽取提示词里加一条硬约束：`遇到上述敏感信息一律跳过`。
- 必须提供「清空我的记忆」入口，调 `DELETE FROM memories WHERE user_id = ?`。
- 记忆是用户可查、可删的，不能做成黑盒。

---

## 附录 F：v1.4 变更记录

| 项 | 变更 |
|---|---|
| 新增 16.1 | 上下文 / 历史 / 记忆三层定义与现状对照 |
| 新增 16.2 | 5 个开源方案实测对比（star / 许可证 / 形态 / 成本） |
| 新增 16.3 | 方案 A 完整实现：表结构、`db.ts`、会话与消息 API、记忆召回、抽取接口、前端改造点 |
| 新增 16.4 | 方案 B mem0 接入：`mem0ai` 安装、`Memory` 配置、三个调用点、三个前置验证 |
| 新增 16.5 | 选型判据与「不要并行」的结论 |
| 新增 16.6 | 记忆的隐私边界与删除能力 |

---

## 附录 G：v1.5 审计修复记录

| 项 | 问题 | 修复 |
|---|---|---|
| P0-1 | Dockerfile `USER nextjs` 后 `/app` 不可写，SQLite 建库失败 | 加 `mkdir /app/data` + `chown`，声明 `VOLUME` |
| P0-2 | alpine 缺构建工具，`better-sqlite3` 装不上 | 基础镜像改 `node:20-slim`，deps 阶段装 `python3 make g++` |
| P0-3 | 第 8 章对照表缺 4 个新增文件 | 补到 32 项，标注章节 |
| P0-4 | 12.9 与 16.3.7 两套 `useChat` 并存 | 16.3.7 标明二选一 |
| P1-5 | 新记忆 `last_used_at` 为 NULL，被 `NULLS LAST` 挤出候选 | 改 `COALESCE(last_used_at, created_at)` |
| P1-6 | 记忆抽取每轮调一次 LLM | 同会话 5 分钟节流 |
| P1-7 | `user_id` 写死未说明 | 新增 16.3.2.1 单用户假设与改造路径 |
| P1-8 | `[id]` 路由无归属校验 | 加 `owns()` 与 404 |
| P1-9 | 助手回复落库只有注释，SSE 跨块丢字 | 给出完整 `route.ts` 与有状态 `SseDeltaExtractor` |
| P2-10 | mem0 `deleteAll` 方法名未验证 | 改为 `getAll` + 逐条 `delete` |
| P2-11 | 第 15 章缺记忆检查项 | 补 5 条 |
| P2-12 | `body` 类型缺 `conversation_id` | 完整版已含 |
| P2-13 | 附录 C 缺新增文件 | 补到 32 项 |
