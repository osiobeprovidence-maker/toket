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
const eventUpload = httpActionGeneric(async (ctx, request) => {
  const h=headers(request);
  const origin=request.headers.get("Origin") ?? "";
  if (/^https:\/\/[a-z0-9-]+\.vercel\.app$/.test(origin)) h["Access-Control-Allow-Origin"]=origin;
  h["Access-Control-Allow-Methods"]="GET, POST, OPTIONS";
  const url=new URL(request.url);
  if (!(await ctx.auth.getUserIdentity())) return new Response("Unauthorized",{status:401,headers:h});
  try {
    if (request.method==="POST") {
      const eventId=url.searchParams.get("eventId");
      const allowed=await ctx.runQuery(makeFunctionReference("eventMedia:authorize") as any,{eventId});
      if (!allowed) return new Response("Forbidden",{status:403,headers:h});
      const blob=await request.blob();
      if (blob.size>20*1024*1024) return new Response("Too large",{status:413,headers:h});
      const bytes=new Uint8Array(await blob.slice(0,16).arrayBuffer());
      const starts=(a:number[])=>a.every((x,i)=>bytes[i]===x);
      const ascii=(a:number,b:number)=>String.fromCharCode(...bytes.slice(a,b));
      const type=starts([0xff,0xd8,0xff])?"image/jpeg":starts([137,80,78,71,13,10,26,10])?"image/png":
        ascii(0,4)==="RIFF"&&ascii(8,12)==="WEBP"?"image/webp":ascii(4,8)==="ftyp"?"video/mp4":
        starts([0x1a,0x45,0xdf,0xa3])?"video/webm":"";
      if (!type || blob.type!==type) return new Response("Unsupported media",{status:400,headers:h});
      const storageId=await ctx.storage.store(new Blob([blob],{type}));
      try { await ctx.runMutation(makeFunctionReference("eventMedia:register") as any,{eventId,storageId}); }
      catch(e) { await ctx.storage.delete(storageId); throw e; }
      return Response.json({storageId},{headers:h});
    }
    const storageId=url.searchParams.get("id");
    const allowed=await ctx.runQuery(makeFunctionReference("eventMedia:canRead") as any,{storageId});
    if (!allowed) return new Response("Not found",{status:404,headers:h});
    const blob=await ctx.storage.get(storageId as GenericId<"_storage">);
    return blob ? new Response(blob,{headers:{...h,"Content-Type":blob.type,"X-Content-Type-Options":"nosniff"}}) : new Response("Not found",{status:404,headers:h});
  } catch { return new Response("Invalid request",{status:400,headers:h}); }
});
const eventOptions=httpActionGeneric(async (_ctx,request)=>{
  const h=headers(request);const origin=request.headers.get("Origin") ?? "";
  if (/^https:\/\/[a-z0-9-]+\.vercel\.app$/.test(origin)) h["Access-Control-Allow-Origin"]=origin;
  h["Access-Control-Allow-Methods"]="GET, POST, OPTIONS";
  return new Response(null,{status:204,headers:h});
});
http.route({path:"/event-media",method:"OPTIONS",handler:eventOptions});
http.route({path:"/event-media",method:"POST",handler:eventUpload});
http.route({path:"/event-media",method:"GET",handler:eventUpload});

const sharedMedia=httpActionGeneric(async(ctx,request)=>{
  const h=headers(request),origin=request.headers.get("Origin")??"";
  if(/^https:\/\/[a-z0-9-]+\.vercel\.app$/.test(origin))h["Access-Control-Allow-Origin"]=origin;
  h["Access-Control-Allow-Methods"]="GET, POST, OPTIONS";
  if(request.method==="OPTIONS")return new Response(null,{status:204,headers:h});
  if(!(await ctx.auth.getUserIdentity()))return new Response("Unauthorized",{status:401,headers:h});
  const url=new URL(request.url);
  try{
    if(request.method==="POST"){
      const id=url.searchParams.get("id"),visibility=url.searchParams.get("visibility"),challengeId=url.searchParams.get("challengeId");
      if(!await ctx.runQuery(makeFunctionReference("sharedExperience:canUpload") as any,{id}))return new Response("Forbidden",{status:403,headers:h});
      const blob=await request.blob();if(blob.size>20*1024*1024)return new Response("Too large",{status:413,headers:h});
      const b=new Uint8Array(await blob.slice(0,16).arrayBuffer());
      const starts=(a:number[])=>a.every((x,i)=>b[i]===x),ascii=(a:number,z:number)=>String.fromCharCode(...b.slice(a,z));
      const mime=starts([255,216,255])?"image/jpeg":starts([137,80,78,71,13,10,26,10])?"image/png":
        ascii(0,4)==="RIFF"&&ascii(8,12)==="WEBP"?"image/webp":ascii(4,8)==="ftyp"?"video/mp4":starts([26,69,223,163])?"video/webm":"";
      if(!mime||mime!==blob.type)return new Response("Unsupported media",{status:400,headers:h});
      const storageId=await ctx.storage.store(new Blob([blob],{type:mime}));
      try{
        const mediaId=await ctx.runMutation(makeFunctionReference("sharedExperience:registerMedia") as any,{id,visibility,storageId,mime,caption:"",...(challengeId?{challengeId}:{})});
        return Response.json({mediaId},{headers:h});
      }catch(e){await ctx.storage.delete(storageId);throw e;}
    }
    const storageId=url.searchParams.get("storageId");
    if(!await ctx.runQuery(makeFunctionReference("sharedExperience:readable") as any,{storageId}))return new Response("Not found",{status:404,headers:h});
    const blob=await ctx.storage.get(storageId as GenericId<"_storage">);
    return blob?new Response(blob,{headers:{...h,"Content-Type":blob.type,"X-Content-Type-Options":"nosniff"}}):new Response("Not found",{status:404,headers:h});
  }catch{return new Response("Invalid request",{status:400,headers:h});}
});
for(const method of ["OPTIONS","GET","POST"] as const)http.route({path:"/shared-media",method,handler:sharedMedia});

export default http;
