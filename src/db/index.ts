import "server-only";
import { cache } from "react";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import * as schema from "./schema";

/**
 * The database for this request. DATABASE_URL wins when set (local Postgres
 * in `next dev`, CI, scripts); on the Worker it goes through the HYPERDRIVE
 * binding, which pools connections in front of Neon.
 *
 * One pool per request, and `maxUses: 1` so no connection outlives it: a
 * Worker can't reuse I/O from another request ("Cannot perform I/O on behalf
 * of a different request"). React's cache() scopes it to the request.
 */
export const getDb = cache(() => {
  const connectionString =
    process.env.DATABASE_URL ?? getCloudflareContext().env.HYPERDRIVE?.connectionString;
  if (!connectionString) throw new Error("No database: set DATABASE_URL or the HYPERDRIVE binding");
  const pool = new Pool({ connectionString, maxUses: 1 });
  // Errors on connections the pool isn't lending out arrive here. Without a
  // listener they'd be unhandled. On Workers, closing a used connection
  // (maxUses) makes pg-cloudflare's read loop report "This socket has been
  // closed", which is expected and dropped.
  pool.on("error", (error) => {
    if (!/socket has been closed/i.test(error.message)) console.error("[db] idle client error", error);
  });
  return drizzle({ client: pool, schema });
});

export type Db = ReturnType<typeof getDb>;
