import express from "express";
import type { ToolRepository } from "@/repositories/tool-repository";
import { createToolRoutes } from "@/routes/tool.routes";
import { createToolProxyMiddleware } from "@/middleware/proxy.middleware";

export function createApp(toolRepository: ToolRepository) {
  const app = express();

  // Parse JSON for all requests
  app.use(express.json());

  // Health check
  app.get("/health", (_req, res) => {
    res.json({ ok: true });
  });

  // Tool management routes
  const toolRoutes = createToolRoutes(toolRepository);
  const toolProxyMiddleware = createToolProxyMiddleware(toolRepository);

  // Management routes at /api/admin/tools
  app.use("/api/admin/tools", toolRoutes);

  // Proxy routes at /api/tools/:toolId
  app.all("/api/tools/:toolId", toolProxyMiddleware);
  app.all("/api/tools/:toolId/*path", toolProxyMiddleware);

  return app;
}
