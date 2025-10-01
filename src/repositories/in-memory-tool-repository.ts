import type { Tool, RegisterToolDto } from "@/schemas/tool.schema";
import type { ToolRepository } from "@/repositories/tool-repository";

export class InMemoryToolRepository implements ToolRepository {
  // Nested map: tenantId -> toolId -> Tool
  private tools: Map<string, Map<string, Tool>> = new Map();

  private getTenantMap(tenantId: string): Map<string, Tool> {
    let tenantMap = this.tools.get(tenantId);
    if (!tenantMap) {
      tenantMap = new Map();
      this.tools.set(tenantId, tenantMap);
    }
    return tenantMap;
  }

  async register(dto: RegisterToolDto): Promise<Tool> {
    const now = new Date();

    const tool: Tool = {
      ...dto,
      createdAt: now,
      updatedAt: now
    };

    const tenantMap = this.getTenantMap(dto.tenantId);
    tenantMap.set(dto.id, tool);
    return tool;
  }

  async get(tenantId: string, toolId: string): Promise<Tool | null> {
    const tenantMap = this.tools.get(tenantId);
    if (!tenantMap) {
      return null;
    }
    return tenantMap.get(toolId) || null;
  }

  async list(tenantId: string): Promise<Tool[]> {
    const tenantMap = this.tools.get(tenantId);
    if (!tenantMap) {
      return [];
    }
    return Array.from(tenantMap.values());
  }

  async delete(tenantId: string, toolId: string): Promise<boolean> {
    const tenantMap = this.tools.get(tenantId);
    if (!tenantMap) {
      return false;
    }

    const deleted = tenantMap.delete(toolId);

    // Clean up empty tenant maps
    if (tenantMap.size === 0) {
      this.tools.delete(tenantId);
    }

    return deleted;
  }

  clear(): void {
    this.tools.clear();
  }

  getAll(): Tool[] {
    const allTools: Tool[] = [];
    for (const tenantMap of this.tools.values()) {
      allTools.push(...tenantMap.values());
    }
    return allTools;
  }
}
