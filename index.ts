// SPDX-License-Identifier: Apache-2.0
// Copyright 2025 Interaktiv GmbH

import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./src/db/schema";
import { createApp } from "./src/app";
import { PostgresToolRepository } from "./src/repositories/postgres-tool-repository";
import { loadConfig } from "./src/config";

// Load configuration
const config = loadConfig();

// Setup database
const sql = postgres(config.database.url);
const db = drizzle(sql, { schema });

// Setup repositories
const toolRepository = new PostgresToolRepository(db);

// Create and start app
const app = createApp(config, toolRepository);

app.listen(config.port, () => {
  console.log(`Server running on http://localhost:${config.port}`, {
    keycloak: {
      url: config.keycloak["auth-server-url"],
      realm: config.keycloak.realm
    }
  });
});
