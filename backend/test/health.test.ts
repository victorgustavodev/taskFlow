import assert from "node:assert/strict";
import { once } from "node:events";
import { test } from "node:test";
import { createApp } from "../src/app.js";

async function startHealthServer(checkDatabase: () => Promise<void>) {
  const server = createApp(checkDatabase).listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address();
  assert.ok(address && typeof address === "object");
  return { server, url: `http://127.0.0.1:${address.port}/api/health` };
}

test("GET /api/health returns 200 when the database responds", async (context) => {
  const { server, url } = await startHealthServer(async () => {});
  context.after(() => server.close());

  const response = await fetch(url);

  assert.equal(response.status, 200);
  assert.equal(response.headers.get("cache-control"), "no-store");
  assert.deepEqual(await response.json(), { status: "ok", database: "up" });
});

test("GET /api/health returns 503 when the database is unavailable", async (context) => {
  const { server, url } = await startHealthServer(async () => {
    throw new Error("Database connection failed");
  });
  context.after(() => server.close());

  const response = await fetch(url);

  assert.equal(response.status, 503);
  assert.deepEqual(await response.json(), {
    status: "unavailable",
    database: "down",
  });
});
