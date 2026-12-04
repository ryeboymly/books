# 仿 DeepSeek AI 聊天应用 — 开发文档

> **整合来源**：LobeChat（UI 设计）+ NextChat（流式逻辑）+ Monte9（工程结构）  
> **技术栈**：Next.js 14 App Router + React 18 + Tailwind CSS  
> **AI 网关**：`aigate.catl.com/v1`（OpenAI 兼容接口）  
> **文档版本**：v1.1（完整版）  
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
│   │   ├── page.tsx                  # 首页（重定向到 /chat）
│   │   ├── globals.css               # 全局样式 + Tailwind 指令
│   │   ├── chat/
│   │   │   └── page.tsx              # 对话页面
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
│   │   ├── ModelSelector.tsx         # 模型选择器
│   │   ├── DeepThinkToggle.tsx       # 深度思考开关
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
├── next.config.js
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

### 2.5 next.config.js

```javascript
/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // 如果部署在子路径下，需要配置 basePath
  // basePath: '/a261203zbhw',
};

module.exports = nextConfig;
```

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
// src/app/page.tsx — 首页重定向到 /chat

import { redirect } from 'next/navigation';

export default function Home() {
  redirect('/chat');
}
```

> ⚠️ **平台注意**：如果部署在大头虾平台，`page.tsx` 中使用 `redirect` 可能导致 401。替代方案：直接在 `page.tsx` 中渲染 `<ChatPage />`，不使用路由跳转。

### 5.10 主页面

```typescript
// src/app/chat/page.tsx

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
| 2 | `src/app/page.tsx` | 新建 | 首页重定向 |
| 3 | `src/app/globals.css` | 新建 | 全局样式 + Tailwind 指令 |
| 4 | `src/app/chat/page.tsx` | 新建 | 对话主页面 |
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
| 23 | `next.config.js` | Monte9 | Next.js 配置 |
| 24 | `package.json` | Monte9 | 依赖配置 |
| 25 | `.env.local` | 新建 | 环境变量 |

---

*本文档基于 LobeChat (86K⭐)、NextChat (89K⭐)、Monte9 (119⭐) 三个开源项目的源码分析整理。*
