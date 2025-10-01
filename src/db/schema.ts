import { pgTable, text, timestamp, primaryKey } from "drizzle-orm/pg-core";

export const tools = pgTable("tools", {
  tenantId: text("tenant_id").notNull(),
  id: text("id").notNull(),
  baseUrl: text("base_url").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow()
}, (t) => [
  primaryKey({
    name: "tools_tenant_id_pk",
    columns: [t.tenantId, t.id]
  })
]);
