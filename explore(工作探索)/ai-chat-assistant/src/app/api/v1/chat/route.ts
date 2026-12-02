import { NextRequest } from 'next/server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const AIGATE_BASE_URL = process.env.AIGATE_BASE_URL || 'https://aigate.catl.com/v1';
const AIGATE_API_KEY = process.env.AIGATE_API_KEY || process.env.CATL_LLM_KEY || '';

interface ChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

interface ChatRequest {
  model: string;
  messages: ChatMessage[];
  stream?: boolean;
  temperature?: number;
  max_tokens?: number;
}

/**
 * POST /api/v1/chat
 * 代理 AI 网关的 OpenAI 兼容接口，支持流式和非流式
 */
export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as ChatRequest;

    // 参数校验
    if (!body.messages || body.messages.length === 0) {
      return Response.json(
        { error: 'messages不能为空' },
        { status: 400 }
      );
    }
    if (!body.model) {
      return Response.json(
        { error: 'model不能为空' },
        { status: 400 }
      );
    }

    // API KEY 检查
    if (!AIGATE_API_KEY) {
      return Response.json(
        {
          error: 'API KEY 未配置。请联系管理员设置环境变量 AIGATE_API_KEY。',
        },
        { status: 503 }
      );
    }

    // 构建转发请求
    const payload: any = {
      model: body.model,
      messages: body.messages,
      stream: body.stream ?? false,
    };
    if (body.temperature !== undefined) payload.temperature = body.temperature;
    if (body.max_tokens !== undefined) payload.max_tokens = body.max_tokens;

    // 调用 AI 网关
    const upstream = await fetch(`${AIGATE_BASE_URL}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${AIGATE_API_KEY}`,
      },
      body: JSON.stringify(payload),
    });

    if (!upstream.ok) {
      const errText = await upstream.text();
      console.error('[chat] Upstream error:', upstream.status, errText);
      return Response.json(
        { error: `AI网关返回错误: ${upstream.status}`, detail: errText.slice(0, 500) },
        { status: upstream.status }
      );
    }

    // 流式响应 - 直接透传 SSE
    if (body.stream && upstream.body) {
      const encoder = new TextEncoder();
      const decoder = new TextDecoder();

      const stream = new ReadableStream({
        async start(controller) {
          const reader = upstream.body!.getReader();
          try {
            while (true) {
              const { done, value } = await reader.read();
              if (done) break;
              // 透传原始数据
              controller.enqueue(value);
            }
          } catch (err) {
            console.error('[chat] Stream error:', err);
          } finally {
            controller.close();
          }
        },
      });

      return new Response(stream, {
        headers: {
          'Content-Type': 'text/event-stream',
          'Cache-Control': 'no-cache',
          Connection: 'keep-alive',
        },
      });
    }

    // 非流式响应
    const data = await upstream.json();
    return Response.json(data);
  } catch (err: any) {
    console.error('[chat] Fatal error:', err);
    return Response.json(
      { error: '服务器内部错误', detail: err.message },
      { status: 500 }
    );
  }
}
