// Only what src/worker.ts uses. The full Workers types replace the browser's own Element types, which the page needs.
declare module "cloudflare:workers" {
  export const env: Record<string, unknown>;
  export const cache: { purge(o: { purgeEverything: true }): Promise<{ success: boolean }> };
  export class DurableObject {
    ctx: import("@cloudflare/workers-types").DurableObjectState;
  }
}
