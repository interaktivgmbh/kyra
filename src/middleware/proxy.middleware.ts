// SPDX-License-Identifier: Apache-2.0
// Copyright 2025 Interaktiv GmbH

import { createProxyMiddleware } from "http-proxy-middleware";
import type { RequestHandler } from "http-proxy-middleware";
import type { Request, Response, NextFunction } from "express";
import type { ToolRepository } from "@/repositories/tool-repository";

// Cache for proxy middleware instances
// Key: toolId, Value: proxy middleware
const proxyCache = new Map<string, RequestHandler>();

/**
 * Invalidate cached proxy for a specific tool
 * Called when a tool is deleted or updated
 */
export function invalidateProxyCache(toolId: string): void {
  proxyCache.delete(toolId);
}

/**
 * Clear all cached proxies
 * Useful for testing or complete cache reset
 */
export function clearProxyCache(): void {
  proxyCache.clear();
}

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

    // Check cache first
    let proxy = proxyCache.get(toolId);

    if (!proxy) {
      // Cache miss - query database
      const tool = await toolRepository.get(toolId);
      if (!tool) {
        res.status(404).json({ error: "Tool not found" });
        return;
      }

      // Create proxy middleware and cache it
      proxy = createProxyMiddleware({
        target: tool.baseUrl,
        changeOrigin: true,
        pathRewrite: { [`^/api/tools/${toolId}`]: "" }
      });

      proxyCache.set(toolId, proxy);
    }

    return proxy(req, res, next);
  };
}
