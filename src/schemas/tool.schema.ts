import { z } from "zod";

export const ToolSchema = z.object({
  id: z.string().min(1),
  baseUrl: z.url(),
  tenantId: z.string().min(1),
  createdAt: z.date().default(() => new Date()),
  updatedAt: z.date().default(() => new Date())
});

export const RegisterToolSchema = ToolSchema.omit({
  createdAt: true,
  updatedAt: true
});

export type Tool = z.infer<typeof ToolSchema>;
export type RegisterToolDto = z.infer<typeof RegisterToolSchema>;
