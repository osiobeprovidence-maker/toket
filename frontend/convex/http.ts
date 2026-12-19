import { httpRouter, httpActionGeneric, makeFunctionReference } from "convex/server";
import type { GenericId } from "convex/values";

const http = httpRouter();
const allowed = new Set(["https://tocket.vercel.app", "http://localhost:3000", "http://localhost:5173"]);
function headers(request: Request): Record<string, string> {
  const origin = request.headers.get("Origin") ?? "";
  return {
    ...(allowed.has(origin) ? { "Access-Control-Allow-Origin": origin } : {}),
    "Access-Control-Allow-Headers": "Authorization, Content-Type",
    "Access-Control-Allow-Methods": "GET, OPTIONS",
    "Cache-Control": "no-store",
    "Vary": "Origin",
  };
}
http.route({ path: "/wallet-file", method: "OPTIONS", handler: httpActionGeneric(async (_ctx, request) =>
  new Response(null, { status: 204, headers: headers(request) })) });
http.route({ path: "/wallet-file", method: "GET", handler: httpActionGeneric(async (ctx, request) => {
  const h = headers(request);
  const id = new URL(request.url).searchParams.get("id");
  if (!id || !(await ctx.auth.getUserIdentity())) return new Response("Unauthorized", { status: 401, headers: h });
  let authorized = false;
  try {
    authorized = await ctx.runQuery(makeFunctionReference<"query">("wallet:canReadFile"), { storageId: id }) as boolean;
  } catch { return new Response("Invalid file", { status: 400, headers: h }); }
  if (!authorized) return new Response("Not found", { status: 404, headers: h });
  const blob = await ctx.storage.get(id as GenericId<"_storage">);
  if (!blob) return new Response("Not found", { status: 404, headers: h });
  return new Response(blob, { headers: { ...h, "Content-Type": blob.type || "application/octet-stream", "X-Content-Type-Options": "nosniff" } });
}) });
export default http;
