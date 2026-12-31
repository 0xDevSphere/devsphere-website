import assert from "node:assert/strict";
import test from "node:test";
import { part } from "../src/lib/part.ts";

test("a film can be asked for in parts, as Safari does", async () => {
  const ask = async (range: string | null) => {
    const r = await part(new Response("0123456789"), range);
    return [r.status, r.headers.get("content-range"), await r.text()];
  };
  assert.deepEqual(await ask(null), [200, null, "0123456789"]);
  assert.deepEqual(await ask("bytes=0-1"), [206, "bytes 0-1/10", "01"]);
  assert.deepEqual(await ask("bytes=7-"), [206, "bytes 7-9/10", "789"]);
  assert.deepEqual(await ask("bytes=-3"), [206, "bytes 7-9/10", "789"]);
  assert.deepEqual(await ask("bytes=8-99"), [206, "bytes 8-9/10", "89"]);
  assert.deepEqual(await ask("bytes=10-"), [416, "bytes */10", ""]);
  assert.deepEqual(await ask("nonsense"), [200, null, "0123456789"]);
});
