// SPDX-License-Identifier: Apache-2.0
// Copyright 2025 Interaktiv GmbH

import { eq } from "drizzle-orm";
import type { PostgresJsDatabase } from "drizzle-orm/postgres-js";
import { tools } from "@/db/schema";
import type { Tool, RegisterToolDto } from "@/schemas/tool.schema";
import type { ToolRepository } from "@/repositories/tool-repository";
import type * as schema from "@/db/schema";
import { invalidateProxyCache, clearProxyCache } from "@/middleware/proxy.middleware";

export class PostgresToolRepository implements ToolRepository {
  constructor(
    private db: PostgresJsDatabase<typeof schema>
  ) {}

  async register(dto: RegisterToolDto): Promise<Tool> {
    const newTool = {
      id: dto.id,
      baseUrl: dto.baseUrl,
      createdAt: new Date(),
      updatedAt: new Date()
    };

    const [result] = await this.db.insert(tools).values(newTool).returning();
    if (!result) {
      throw new Error("Failed to create tool");
    }
    return result;
  }

  async get(toolId: string): Promise<Tool | null> {
    const [tool] = await this.db
      .select()
      .from(tools)
      .where(eq(tools.id, toolId))
      .limit(1);

    return tool || null;
  }

  async list(): Promise<Tool[]> {
    return await this.db
      .select()
      .from(tools);
  }

  async delete(toolId: string): Promise<boolean> {
    const result = await this.db
      .delete(tools)
      .where(eq(tools.id, toolId))
      .returning();

    // Invalidate proxy cache for deleted tool
    if (result.length > 0) {
      invalidateProxyCache(toolId);
    }

    return result.length > 0;
  }

  async clear(): Promise<void> {
    await this.db.delete(tools);

    // Clear all proxy caches when clearing all tools
    clearProxyCache();
  }
}
