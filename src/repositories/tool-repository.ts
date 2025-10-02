// SPDX-License-Identifier: Apache-2.0
// Copyright 2025 Interaktiv GmbH

import type { Tool, RegisterToolDto } from "@/schemas/tool.schema";

export interface ToolRepository {
  register(dto: RegisterToolDto): Promise<Tool>;
  get(toolId: string): Promise<Tool | null>;
  list(): Promise<Tool[]>;
  delete(toolId: string): Promise<boolean>;
}
