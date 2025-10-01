import type { Tool, RegisterToolDto } from "@/schemas/tool.schema";
import type { ToolRepository } from "@/repositories/tool-repository";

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
    return this.tools.delete(toolId);
  }

  clear(): void {
    this.tools.clear();
  }

  getAll(): Tool[] {
    return Array.from(this.tools.values());
  }
}
