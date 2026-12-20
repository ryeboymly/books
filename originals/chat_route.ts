// 后端API路由：代理转发到 aigate.catl.com
// 文件位置：src/chat/index.ts （平台会自动注册为 /api/v1/chat）
import { Router, Request, Response } from "express";
import https from "https";

const router = Router();

const AIGATE_URL = "https://aigate.catl.com/v1/chat/completions";
const AIGATE_KEY = process.env.AI_GATEWAY_KEY;

router.post("/", async (req: Request, res: Response) => {
  if (!AIGATE_KEY) {
    res.status(503).json({ error: true, message: "Gateway not configured" });
    return;
  }
  try {
    const bodyStr = JSON.stringify(req.body);

    const urlObj = new URL(AIGATE_URL);
    const options = {
      hostname: urlObj.hostname,
      port: 443,
      path: urlObj.pathname,
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": "Bearer " + AIGATE_KEY,
        "Content-Length": Buffer.byteLength(bodyStr),
      },
    };

    const proxyReq = https.request(options, function (proxyRes) {
      if (proxyRes.statusCode !== 200) {
        let errData = "";
        proxyRes.on("data", function (c) { errData += c; });
        proxyRes.on("end", function () {
          res.status(proxyRes.statusCode || 500).json({
            error: true,
            status: proxyRes.statusCode,
            message: errData.slice(0, 500),
          });
        });
        return;
      }

      res.setHeader("Content-Type", "text/event-stream");
      res.setHeader("Cache-Control", "no-cache");
      res.setHeader("Connection", "keep-alive");
      res.setHeader("X-Accel-Buffering", "no");

      proxyRes.on("data", function (chunk) {
        res.write(chunk);
      });
      proxyRes.on("end", function () {
        res.end();
      });
      proxyRes.on("error", function (e) {
        res.end();
      });
    });

    proxyReq.on("error", function (e: any) {
      if (!res.headersSent) {
        res.status(502).json({ error: true, message: "aigate连接失败: " + e.message });
      }
    });

    proxyReq.write(bodyStr);
    proxyReq.end();
  } catch (err: any) {
    if (!res.headersSent) {
      res.status(500).json({ error: true, message: err.message });
    }
  }
});

export default router;
