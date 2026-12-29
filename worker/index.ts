import { api, mcp, type Env } from "../lib/price-server";
import handler from "vinext/server/fetch-handler";

const worker = {
  fetch(request: Request, env: Env, ctx: ExecutionContext) {
    const url = new URL(request.url);
    if (url.pathname === "/api/prices") return api(request, env);
    if (url.pathname === "/mcp") return mcp(request, env);
    return handler.fetch(request, env, ctx);
  },
};
export default worker;
