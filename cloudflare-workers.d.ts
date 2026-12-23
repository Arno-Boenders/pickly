// Just the parts of the Workers runtime module that analytics-buffer.ts uses,
// so the Workers types (which clash with the DOM ones) needn't be loaded.
declare module "cloudflare:workers" {
  type SqlValue = string | number | null | ArrayBuffer;
  export type DurableObjectState = {
    storage: {
      sql: {
        exec<T = Record<string, SqlValue>>(query: string, ...bindings: SqlValue[]): { toArray(): T[] };
      };
    };
  };
  export abstract class DurableObject<Env = unknown> {
    protected ctx: DurableObjectState;
    protected env: Env;
    constructor(ctx: DurableObjectState, env: Env);
  }
}
