// SPDX-License-Identifier: Apache-2.0
// Copyright 2025 Interaktiv GmbH

import type { Tool, RegisterToolDto } from "@/schemas/tool.schema";
import type { ToolRepository } from "@/repositories/tool-repository";
import { invalidateProxyCache, clearProxyCache } from "@/middleware/proxy.middleware";

export class InMemoryToolRepository implements ToolRepository {
  private tools: Map<string, Tool> = new Map();

  async register(dto: RegisterToolDto): Promise<Tool> {
    const now = new Date();

    const tool: Tool = {
      ...dto,
      createdAt: now,
      updatedAt: now
    };

    this.tools.set(dto.id, tool);
    return tool;
  }

  async get(toolId: string): Promise<Tool | null> {
    return this.tools.get(toolId) || null;
  }

  async list(): Promise<Tool[]> {
    return Array.from(this.tools.values());
  }

  async delete(toolId: string): Promise<boolean> {
    const deleted = this.tools.delete(toolId);

    // Invalidate proxy cache for deleted tool
    if (deleted) {
      invalidateProxyCache(toolId);
    }

    return deleted;
  }

  clear(): void {
    this.tools.clear();

    // Clear all proxy caches when clearing all tools
    clearProxyCache();
  }

  getAll(): Tool[] {
    return Array.from(this.tools.values());
  }
}
