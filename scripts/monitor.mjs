import { pathToFileURL } from "node:url";
import { observation } from "../lib/validation.ts";

function endpoint(value) {
  if (!value || !URL.canParse(value))
    throw new Error("Configure as URLs da fonte e do destino.");
  const url = new URL(value);
  const local =
    url.protocol === "http:" &&
    ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
  if ((url.protocol !== "https:" && !local) || url.username || url.password)
    throw new Error("Use HTTPS ou um endereço local sem credenciais na URL.");
  return url;
}
/**
 * @param {Record<string,string|undefined>} env
 * @param {(url: URL, options: RequestInit) => Promise<Response>} request
 */
export async function monitor(env, request = fetch) {
  const from = endpoint(env.RADAR_FEED_URL);
  const to = endpoint(env.RADAR_API_URL);
  const token = env.RADAR_WRITE_TOKEN;
  if (!token || token.trim().length < 32)
    throw new Error("Configure a chave de escrita.");
  const response = await request(from, {
    redirect: "error",
    signal: AbortSignal.timeout(15000),
  });
  if (!response.ok) throw new Error("A fonte recusou a consulta.");
  const data = await response.json();
  if (!Array.isArray(data) || data.length < 1 || data.length > 100)
    throw new Error("Envie de 1 a 100 observações.");
  const rows = observation.array().parse(data);
  let written = 0;
  for (const row of rows) {
    const result = await request(to, {
      method: "POST",
      redirect: "error",
      signal: AbortSignal.timeout(15000),
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer " + token,
      },
      body: JSON.stringify(row),
    });
    if (!result.ok)
      throw new Error("Falha na gravação após " + written + " registros.");
    written++;
  }
  return written;
}
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  try {
    console.log("Registros enviados:", await monitor(process.env));
  } catch {
    console.error(
      "Importação interrompida. Verifique as URLs, a chave, o banco e o formato dos dados. Confira o histórico antes de reenviar.",
    );
    process.exitCode = 1;
  }
}
