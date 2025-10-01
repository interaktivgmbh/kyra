import express from "express";
import Keycloak from "keycloak-connect";
import type { AppConfig } from "@/config";
import type { ToolRepository } from "@/repositories/tool-repository";
import { createToolRoutes } from "@/routes/tool.routes";
import { createToolProxyMiddleware } from "@/middleware/proxy.middleware";

export function createApp(config: AppConfig, toolRepository: ToolRepository) {
  const app = express();

  // Apply body parsing only to non-proxy routes
  // Proxy routes need the raw request body to forward to upstream services
  app.use((req, res, next) => {
    if (req.path.startsWith('/api/tools/')) {
      // Skip body parsing for proxy routes
      next();
    } else {
      // Parse JSON for other routes
      express.json()(req, res, next);
    }
  });

  // Setup Keycloak for bearer-only authentication
  const keycloak = new Keycloak({}, config.keycloak);
  app.use(keycloak.middleware());

  // Health check (unprotected)
  app.get("/health", (_req, res) => {
    res.json({ ok: true });
  });

  // Tool management routes
  const toolRoutes = createToolRoutes(toolRepository);
  const toolProxyMiddleware = createToolProxyMiddleware(toolRepository);

  // Management routes at /api/admin/tools (protected)
  app.use("/api/admin/tools", keycloak.protect(), toolRoutes);

  // Proxy routes at /api/tools/:toolId (protected)
  app.all("/api/tools/:toolId", keycloak.protect(), toolProxyMiddleware);
  app.all("/api/tools/:toolId/*path", keycloak.protect(), toolProxyMiddleware);

  return app;
}
