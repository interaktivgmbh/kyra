import { createProxyMiddleware } from "http-proxy-middleware";
import type { Request, Response, NextFunction } from "express";
import type { ToolRepository } from "@/repositories/tool-repository";

export function createToolProxyMiddleware(toolRepository: ToolRepository) {
  return async function toolProxyMiddleware(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    const { toolId } = req.params;

    if (!toolId) {
      res.status(400).json({ error: "Tool ID required" });
      return;
    }

    // Get tool by ID
    const tool = await toolRepository.get(toolId);
    if (!tool) {
      res.status(404).json({ error: "Tool not found" });
      return;
    }

    // Create proxy for this tool
    const proxy = createProxyMiddleware({
      target: tool.baseUrl,
      changeOrigin: true,
      pathRewrite: { [`^/api/tools/${toolId}`]: "" }
    });

    return proxy(req, res, next);
  };
}
