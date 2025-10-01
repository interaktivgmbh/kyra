import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./src/db/schema";
import { createApp } from "./src/app";
import { PostgresToolRepository } from "./src/repositories/postgres-tool-repository";

const PORT = process.env.PORT ? parseInt(process.env.PORT) : 3000;
const DATABASE_URL = process.env.DATABASE_URL || "postgresql://postgres:postgres@localhost:5432/kyra";

// Setup database
const sql = postgres(DATABASE_URL);
const db = drizzle(sql, { schema });

// Setup repositories
const toolRepository = new PostgresToolRepository(db);

// Create and start app
const app = createApp(toolRepository);

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
