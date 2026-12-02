'use client';

import { useState, useRef, useEffect } from 'react';
import { Input, Button, Select, Space, Typography } from 'antd';
import { SendOutlined, ClearOutlined, RobotOutlined, UserOutlined, MessageOutlined } from '@ant-design/icons';

const { TextArea } = Input;
const { Text } = Typography;

interface Message {
  role: 'user' | 'assistant';
  content: string;
  timestamp: number;
}

const AVAILABLE_MODELS = [
  { label: 'DeepSeek-V4-Pro', value: 'DeepSeek-V4-Pro' },
  { label: 'Kimi-K2.6', value: 'Kimi-K2.6' },
  { label: 'GLM-5.3', value: 'GLM-5.3' },
];

export default function ChatPage() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [model, setModel] = useState('DeepSeek-V4-Pro');
  const [streamingContent, setStreamingContent] = useState('');
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // 自动滚动到底部
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, streamingContent]);

  // 发送消息
  const handleSend = async () => {
    const content = input.trim();
    if (!content || loading) return;

    const userMsg: Message = { role: 'user', content, timestamp: Date.now() };
    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setLoading(true);
    setStreamingContent('');

    // 构建对话历史
    const history = [...messages, userMsg].map((m) => ({
      role: m.role,
      content: m.content,
    }));

    try {
      const res = await fetch('/api/v1/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ model, messages: history, stream: true }),
      });

      if (!res.ok) {
        const errText = await res.text();
        throw new Error(`HTTP ${res.status}: ${errText}`);
      }

      const reader = res.body?.getReader();
      const decoder = new TextDecoder();
      let fullContent = '';
      let buffer = '';

      if (reader) {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split('\n');
          buffer = lines.pop() || '';

          for (const line of lines) {
            if (!line.startsWith('data:')) continue;
            const data = line.slice(5).trim();
            if (!data || data === '[DONE]') continue;

            try {
              const parsed = JSON.parse(data);
              const delta = parsed.choices?.[0]?.delta?.content || '';
              if (delta) {
                fullContent += delta;
                setStreamingContent(fullContent);
              }
              if (parsed.choices?.[0]?.finishReason === 'stop') break;
            } catch {
              // 忽略解析错误
            }
          }
        }
      }

      const assistantMsg: Message = {
        role: 'assistant',
        content: fullContent || '(空回复)',
        timestamp: Date.now(),
      };
      setMessages((prev) => [...prev, assistantMsg]);
      setStreamingContent('');
    } catch (err: any) {
      const errorMsg: Message = {
        role: 'assistant',
        content: `❌ 请求失败: ${err.message}`,
        timestamp: Date.now(),
      };
      setMessages((prev) => [...prev, errorMsg]);
      setStreamingContent('');
    } finally {
      setLoading(false);
    }
  };

  // 清空对话
  const handleClear = () => {
    setMessages([]);
    setStreamingContent('');
  };

  // 回车发送
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  return (
    <div className="chat-container">
      {/* 顶部栏 */}
      <div className="chat-header">
        <h1>
          <RobotOutlined style={{ color: '#52c41a' }} />
          AI对话助手
        </h1>
        <Space>
          <Select
            value={model}
            onChange={setModel}
            options={AVAILABLE_MODELS}
            style={{ width: 160 }}
            disabled={loading}
          />
          <Button
            icon={<ClearOutlined />}
            onClick={handleClear}
            disabled={loading || messages.length === 0}
          >
            清空对话
          </Button>
        </Space>
      </div>

      {/* 消息列表 */}
      <div className="chat-messages">
        {messages.length === 0 && !streamingContent && (
          <div className="chat-empty">
            <MessageOutlined className="icon" style={{ color: '#d9d9d9' }} />
            <div className="title">AI对话助手</div>
            <div className="desc">输入消息开始对话，支持多轮上下文记忆</div>
          </div>
        )}

        {messages.map((msg, idx) => (
          <div key={idx} className={`message-row ${msg.role}`}>
            <div className={`message-avatar ${msg.role}`}>
              {msg.role === 'user' ? <UserOutlined /> : <RobotOutlined />}
            </div>
            <div className={`message-bubble ${msg.role}`}>{msg.content}</div>
          </div>
        ))}

        {/* 流式输出中的消息 */}
        {streamingContent && (
          <div className="message-row assistant">
            <div className="message-avatar assistant">
              <RobotOutlined />
            </div>
            <div className="message-bubble assistant typing-cursor">
              {streamingContent}
            </div>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* 输入区域 */}
      <div className="chat-input-area">
        <div className="chat-input-wrapper">
          <TextArea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="输入消息，Enter发送，Shift+Enter换行"
            autoSize={{ minRows: 1, maxRows: 4 }}
            disabled={loading}
            style={{ flex: 1, borderRadius: 8 }}
          />
          <Button
            type="primary"
            icon={<SendOutlined />}
            onClick={handleSend}
            loading={loading}
            disabled={!input.trim()}
            style={{ height: 40, borderRadius: 8 }}
          >
            发送
          </Button>
        </div>
      </div>
    </div>
  );
}
