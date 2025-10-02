// SPDX-License-Identifier: Apache-2.0
// Copyright 2025 Interaktiv GmbH

import { pgTable, text, timestamp } from "drizzle-orm/pg-core";

export const tools = pgTable("tools", {
  id: text("id").primaryKey(),
  baseUrl: text("base_url").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow()
});
