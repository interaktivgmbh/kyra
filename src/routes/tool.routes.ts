// SPDX-License-Identifier: Apache-2.0
// Copyright 2025 Interaktiv GmbH

import { Router } from "express";
import type { Request, Response, NextFunction } from "express";
import type { ToolRepository } from "@/repositories/tool-repository";
import { RegisterToolSchema, type RegisterToolDto } from "@/schemas/tool.schema";

interface ValidatedRequest<T> extends Request {
  validated?: T;
}

function validateBody<T>(schema: { parse: (data: unknown) => T }) {
  return (req: Request, res: Response, next: NextFunction) => {
    try {
      (req as ValidatedRequest<T>).validated = schema.parse(req.body);
      next();
    } catch (error) {
      res.status(400).json({ error: "Validation failed", details: error });
    }
  };
}

export function createToolRoutes(repository: ToolRepository): Router {
  const router = Router();

  // List all tools
  router.get("/", async (_req: Request, res: Response) => {
    const tools = await repository.list();
    res.json({ tools });
  });

  // Get specific tool
  router.get("/:toolId", async (req: Request, res: Response) => {
    const { toolId } = req.params;

    if (!toolId) {
      return res.status(400).json({ error: "Tool ID required" });
    }

    const tool = await repository.get(toolId);
    if (!tool) {
      return res.status(404).json({ error: "Tool not found" });
    }

    res.json(tool);
  });

  // Register new tool
  router.post("/", validateBody(RegisterToolSchema), async (req: ValidatedRequest<RegisterToolDto>, res: Response) => {
    if (!req.validated) return;

    const tool = await repository.register(req.validated);
    res.status(201).json(tool);
  });

  // Delete tool
  router.delete("/:toolId", async (req: Request, res: Response) => {
    const { toolId } = req.params;

    if (!toolId) {
      return res.status(400).json({ error: "Tool ID required" });
    }

    const deleted = await repository.delete(toolId);
    if (!deleted) {
      return res.status(404).json({ error: "Tool not found" });
    }

    res.status(204).send();
  });

  return router;
}
