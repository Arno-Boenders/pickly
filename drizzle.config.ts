import { defineConfig } from "drizzle-kit";

// Migrations live in drizzle/ and run with `npm run db:migrate` against
// DATABASE_URL (local Postgres in dev; Neon in CI and production).
export default defineConfig({
  dialect: "postgresql",
  schema: "./src/db/schema.ts",
  out: "./drizzle",
  dbCredentials: { url: process.env.DATABASE_URL! },
  strict: true,
});
