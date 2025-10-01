import type { Tool, RegisterToolDto } from "@/schemas/tool.schema";

export interface ToolRepository {
  register(dto: RegisterToolDto): Promise<Tool>;
  get(tenantId: string, toolId: string): Promise<Tool | null>;
  list(tenantId: string): Promise<Tool[]>;
  delete(tenantId: string, toolId: string): Promise<boolean>;
}
