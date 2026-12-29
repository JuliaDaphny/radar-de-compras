import { timingSafeEqual } from "node:crypto";
import { drizzle } from "drizzle-orm/d1";
import { desc } from "drizzle-orm";
import { z } from "zod";
import { priceRecords } from "../db/schema.ts";
import { INITIAL } from "./demo.ts";
import { expire, type PriceRecord } from "./prices.ts";
import { observation, recordSchema } from "./validation.ts";

export type Env = { DB?: D1Database; RADAR_WRITE_TOKEN?: string };
function canWrite(request: Request, env: Env) {
  const secret = env.RADAR_WRITE_TOKEN;
  if (!secret || secret.trim().length < 32) return false;
  const actual = Buffer.from(request.headers.get("Authorization") ?? "");
  const expected = Buffer.from("Bearer " + secret);
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}
const json = (body: unknown, status = 200) =>
  Response.json(body, {
    status,
    headers: {
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
async function payload(request: Request) {
  if (
    request.headers.get("content-type")?.split(";")[0]?.trim() !==
      "application/json" ||
    !request.body
  )
    throw new Error();
  const decoder = new TextDecoder();
  let size = 0,
    content = "";
  const reader = request.body.getReader();
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > 16384) {
      await reader.cancel();
      throw new Error();
    }
    content += decoder.decode(value, { stream: true });
  }
  return JSON.parse(content + decoder.decode()) as unknown;
}
export async function getRecords(env: Env) {
  if (
    !env.DB ||
    !env.RADAR_WRITE_TOKEN ||
    env.RADAR_WRITE_TOKEN.trim().length < 32
  )
    return { records: INITIAL, storage: false };
  const rows = await drizzle(env.DB)
    .select()
    .from(priceRecords)
    .orderBy(desc(priceRecords.checkedAt))
    .limit(5000);
  const imported = rows.map((r) => recordSchema.parse(r));
  // Uma observação importada nunca ganha histórico artificial do catálogo.
  const records = imported.length ? imported : INITIAL;
  return { records: expire(records, Date.now()), storage: true };
}
export async function addRecord(db: D1Database, raw: unknown) {
  const x = observation.parse(raw);
  const r: PriceRecord = {
    ...x,
    id: crypto.randomUUID(),
    checkedAt: new Date().toISOString(),
  };
  await drizzle(db)
    .insert(priceRecords)
    .values({ ...r, comparable: x.comparable });
  return r;
}
export async function api(request: Request, env: Env) {
  if (request.method === "GET") {
    try {
      return json(await getRecords(env));
    } catch {
      return json({ error: "Histórico indisponível." }, 503);
    }
  }
  if (request.method !== "POST")
    return json({ error: "Método inválido." }, 405);
  if (!canWrite(request, env))
    return json({ error: "Escrita não autorizada." }, 401);
  if (!env.DB) return json({ error: "Banco indisponível." }, 503);
  const input = await payload(request).catch(() => null);
  if (!observation.safeParse(input).success)
    return json({ error: "Registro inválido." }, 400);
  try {
    return json({ record: await addRecord(env.DB, input) }, 201);
  } catch {
    return json({ error: "Falha ao gravar." }, 503);
  }
}

// Subconjunto JSON-RPC para clientes que chamam ferramentas diretamente.
const rpc = z.object({
  jsonrpc: z.literal("2.0"),
  id: z.union([z.string(), z.number()]).optional(),
  method: z.string(),
  params: z
    .object({ name: z.string().optional(), arguments: z.unknown().optional() })
    .optional(),
});
export async function mcp(request: Request, env: Env) {
  if (request.method !== "POST")
    return json({ error: "Método inválido." }, 405);
  if (!canWrite(request, env)) return json({ error: "Não autorizado." }, 401);
  const parsed = rpc.safeParse(await payload(request).catch(() => null));
  if (!parsed.success)
    return json(
      {
        jsonrpc: "2.0",
        id: null,
        error: { code: -32600, message: "Requisição inválida" },
      },
      400,
    );
  const body = parsed.data;
  const id = body.id ?? null;
  const output = (result: unknown) => json({ jsonrpc: "2.0", id, result });
  if (body.method === "initialize")
    return output({
      protocolVersion: "2025-06-18",
      capabilities: { tools: {} },
      serverInfo: { name: "Radar de Compras", version: "1.0.0" },
    });
  if (body.method === "tools/list")
    return output({
      tools: [
        {
          name: "list_prices",
          description: "Listar observações de preços.",
          inputSchema: {
            type: "object",
            properties: {},
            additionalProperties: false,
          },
        },
        {
          name: "record_price",
          description: "Registrar um preço na moeda do produto.",
          inputSchema: z.toJSONSchema(observation, { io: "input" }),
        },
      ],
    });
  if (body.method === "tools/call") {
    try {
      const name = body.params?.name;
      const result =
        name === "list_prices"
          ? await getRecords(env)
          : name === "record_price" && env.DB
            ? await addRecord(env.DB, body.params?.arguments)
            : null;
      if (!result) throw new Error();
      return output({
        content: [{ type: "text", text: JSON.stringify(result) }],
      });
    } catch {
      return output({
        isError: true,
        content: [
          { type: "text", text: "Verifique os dados, a ferramenta e o banco." },
        ],
      });
    }
  }
  if (body.method.startsWith("notifications/"))
    return new Response(null, { status: 204 });
  return json({
    jsonrpc: "2.0",
    id,
    error: { code: -32601, message: "Método desconhecido" },
  });
}
