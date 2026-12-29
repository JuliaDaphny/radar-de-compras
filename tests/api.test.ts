import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { getPlatformProxy } from "wrangler";
import { api, mcp, getRecords, type Env } from "../lib/price-server.ts";
import { INITIAL } from "../lib/demo.ts";
import { monitor } from "../scripts/monitor.mjs";

const key = crypto.randomUUID();
const http = "http://127.0.0.1:5173/api/prices";
const feed = JSON.parse(
  readFileSync(new URL("../docs/feed.json", import.meta.url), "utf8"),
);
const config = {
  RADAR_FEED_URL: "https://example.org/feed.json",
  RADAR_API_URL: http,
  RADAR_WRITE_TOKEN: key,
};
function post(body: unknown, bearer = key) {
  return new Request(http, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: "Bearer " + bearer,
    },
    body: JSON.stringify(body),
  });
}
test("GET da demonstração funciona sem chave, conta ou banco", async () => {
  const res = await api(new Request(http), {});
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), { records: INITIAL, storage: false });
  assert.equal(res.headers.get("Cache-Control"), "no-store");
});
test("POST e RPC ficam desativados sem segredo válido", async () => {
  for (const fn of [api, mcp]) {
    assert.equal((await fn(post(feed[0]), {})).status, 401);
    assert.equal(
      (await fn(post(feed[0], crypto.randomUUID()), { RADAR_WRITE_TOKEN: key }))
        .status,
      401,
    );
    assert.equal(
      (await fn(post(feed[0]), { RADAR_WRITE_TOKEN: key.slice(0, 8) })).status,
      401,
    );
    assert.equal(
      (await fn(new Request(http, { method: "DELETE" }), {})).status,
      405,
    );
  }
});
test("escrita indisponível não aparenta sucesso", async () => {
  const res = await api(post(feed[0]), { RADAR_WRITE_TOKEN: key });
  assert.equal(res.status, 503);
  assert.equal((await res.text()).includes(key), false);
});
test("lote incorreto é rejeitado antes da primeira gravação", async () => {
  let calls = 0;
  await assert.rejects(
    monitor(config, async () => {
      calls++;
      return Response.json([...feed, {}]);
    }),
  );
  assert.equal(calls, 1);
});
test("a chave não é enviada a uma fonte HTTP ou destino remoto sem TLS", async () => {
  for (const change of [
    { RADAR_FEED_URL: "http://example.org/feed" },
    { RADAR_API_URL: "http://example.org/price" },
  ]) {
    let calls = 0;
    await assert.rejects(
      monitor({ ...config, ...change }, async () => {
        calls++;
        return Response.json([]);
      }),
    );
    assert.equal(calls, 0);
  }
});
test("feed → API → Drizzle → D1 isolado → consulta HTTP e JSON-RPC", async (t) => {
  const proxy = await getPlatformProxy<{ DB: D1Database }>({
    configPath: "wrangler.jsonc",
    envFiles: [],
    persist: false,
    remoteBindings: false,
  });
  t.after(() => proxy.dispose());
  const db = proxy.env.DB;
  const env: Env = { DB: db, RADAR_WRITE_TOKEN: key };
  const sql = readFileSync(
    new URL("../db/0001_prices.sql", import.meta.url),
    "utf8",
  );
  await db.prepare(sql).run();
  assert.equal((await getRecords(env)).records.length, INITIAL.length);
  assert.equal((await api(post({ amount: -2 }), env)).status, 400);
  assert.equal((await api(post({ note: "x".repeat(17000) }), env)).status, 400);
  assert.equal(
    (await api(post({ ...feed[0], url: "javascript:void(0)" }), env)).status,
    400,
  );
  const count = await monitor(config, async (url: URL, init: RequestInit) => {
    assert.equal(init.redirect, "error");
    const req = new Request(url, init);
    if (url.href === config.RADAR_FEED_URL) {
      assert.equal(req.headers.get("authorization"), null);
      return Response.json(feed);
    }
    assert.equal(url.href, http);
    return api(req, env);
  });
  assert.equal(count, 1);
  const data = await getRecords(env);
  assert.equal(data.storage, true);
  assert.equal(data.records.length, 1);
  assert.equal(data.records[0].coupon, feed[0].coupon);
  assert.equal(data.records[0].amount, feed[0].amount);
  const call = async (method: string, params: unknown = {}) => {
    const r = await mcp(post({ jsonrpc: "2.0", id: 1, method, params }), env);
    assert.equal(r.status, 200);
    return (
      (await r.json()) as {
        result: { tools: { name: string }[]; content: { text: string }[] };
      }
    ).result;
  };
  assert.deepEqual(
    (await call("tools/list")).tools.map((x) => x.name),
    ["list_prices", "record_price"],
  );
  await call("tools/call", {
    name: "record_price",
    arguments: { ...feed[0], amount: 240 },
  });
  const reply = await call("tools/call", { name: "list_prices" });
  assert.equal(JSON.parse(reply.content[0].text).records.length, 2);
});
