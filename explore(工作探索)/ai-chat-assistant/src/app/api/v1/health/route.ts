import { NextRequest } from 'next/server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * GET /api/v1/health
 * 健康检查端点 - C-CLAW 平台部署时用于探活
 */
export async function GET() {
  const apiKey = process.env.AIGATE_API_KEY || process.env.CATL_LLM_KEY;
  return Response.json({
    status: 'UP',
    service: 'ai-chat-assistant',
    timestamp: new Date().toISOString(),
    apiKeyConfigured: !!apiKey,
    gateway: process.env.AIGATE_BASE_URL || 'https://aigate.catl.com/v1',
  });
}
