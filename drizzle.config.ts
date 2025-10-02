// SPDX-License-Identifier: Apache-2.0
// Copyright 2025 Interaktiv GmbH

import type { Config } from "drizzle-kit";

const getDbUrl = () => {
  if (process.env.DATABASE_URL) return process.env.DATABASE_URL;
  if (process.env.NODE_ENV === "test") {
    return "postgresql://postgres:postgres@localhost:5433/kyra_test";
  }
  return "postgresql://postgres:postgres@localhost:5432/kyra";
};

export default {
  schema: "./src/db/schema.ts",
  out: "./drizzle",
  dialect: "postgresql",
  dbCredentials: {
    url: getDbUrl()
  }
} satisfies Config;
