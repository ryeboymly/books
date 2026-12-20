// Next.js App Router API 路由
// 文件位置: src/app/api/v1/chat/route.ts
// 平台会自动注册为 /api/v1/chat
import { NextRequest } from "next/server";
import https from "https";

const AIGATE_URL = "https://aigate.catl.com/v1/chat/completions";
const AIGATE_KEY = process.env.AI_GATEWAY_KEY;

export async function POST(req: NextRequest) {
  if (!AIGATE_KEY) {
    return new Response("Gateway not configured", { status: 503 });
  }
  try {
    const body = await req.text();
    const urlObj = new URL(AIGATE_URL);

    const response = await new Promise<Response>((resolve, reject) => {
      const options = {
        hostname: urlObj.hostname,
        port: 443,
        path: urlObj.pathname,
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": "Bearer " + AIGATE_KEY,
          "Content-Length": Buffer.byteLength(body),
        },
      };

      const proxyReq = https.request(options, (proxyRes) => {
        if (proxyRes.statusCode !== 200) {
          let errData = "";
          proxyRes.on("data", (c) => { errData += c; });
          proxyRes.on("end", () => {
            resolve(new Response(errData, {
              status: proxyRes.statusCode || 500,
              headers: { "Content-Type": "application/json" },
            }));
          });
          return;
        }

        const encoder = new TextEncoder();
        const stream = new ReadableStream({
          start(controller) {
            proxyRes.on("data", (chunk) => {
              controller.enqueue(new Uint8Array(chunk));
            });
            proxyRes.on("end", () => {
              controller.close();
            });
            proxyRes.on("error", (e) => {
              controller.error(e);
            });
          },
        });

        resolve(new Response(stream, {
          status: 200,
          headers: {
            "Content-Type": "text/event-stream",
            "Cache-Control": "no-cache",
            "Connection": "keep-alive",
            "X-Accel-Buffering": "no",
          },
        }));
      });

      proxyReq.on("error", (e) => {
        reject(e);
      });

      proxyReq.write(body);
      proxyReq.end();
    });

    return response;
  } catch (err: any) {
    return new Response(JSON.stringify({ error: true, message: err.message }), {
      status: 500,
      headers: { "Content-Type": "application/json" },
    });
  }
}
