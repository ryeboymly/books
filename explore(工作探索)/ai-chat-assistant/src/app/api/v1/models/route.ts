export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * GET /api/v1/models
 * 返回可用模型列表
 */
export async function GET() {
  const modelsStr = process.env.AVAILABLE_MODELS || 'DeepSeek-V4-Pro,Kimi-K2.6,GLM-5.3';
  const models = modelsStr.split(',').map((m) => m.trim()).filter(Boolean);
  return Response.json({
    models: models.map((m) => ({ id: m, name: m })),
  });
}
