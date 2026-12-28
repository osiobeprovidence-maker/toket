"use node";
import { internalActionGeneric, makeFunctionReference } from "convex/server";
import { v } from "convex/values";
import { createECDH, createHmac, createCipheriv, createPrivateKey, sign, randomBytes, hkdfSync } from "node:crypto";

const ref = (name: string) => makeFunctionReference(name) as any;
function encrypt(payload: string, p256dh: string, auth: string) {
  const ua = Buffer.from(p256dh, "base64url");
  const ecdh = createECDH("prime256v1");
  const pub = ecdh.generateKeys();
  const shared = ecdh.computeSecret(ua);
  const salt = randomBytes(16);
  const ikm = Buffer.from(hkdfSync("sha256", shared, Buffer.from(auth, "base64url"), Buffer.concat([Buffer.from("WebPush: info\0"), ua, pub]), 32));
  const key = Buffer.from(hkdfSync("sha256", ikm, salt, Buffer.from("Content-Encoding: aes128gcm\0"), 16));
  const nonce = Buffer.from(hkdfSync("sha256", ikm, salt, Buffer.from("Content-Encoding: nonce\0"), 12));
  const cipher = createCipheriv("aes-128-gcm", key, nonce);
  const encrypted = Buffer.concat([cipher.update(Buffer.concat([Buffer.from(payload), Buffer.from([2])])), cipher.final(), cipher.getAuthTag()]);
  const size = Buffer.alloc(4); size.writeUInt32BE(4096);
  return Buffer.concat([salt, size, Buffer.from([pub.length]), pub, encrypted]);
}
function vapid(endpoint: string) {
  const publicKey = process.env.VAPID_PUBLIC_KEY!;
  const privateKey = process.env.VAPID_PRIVATE_KEY!;
  const raw = Buffer.from(publicKey, "base64url");
  const key = createPrivateKey({ key: { kty: "EC", crv: "P-256", x: raw.subarray(1,33).toString("base64url"), y: raw.subarray(33,65).toString("base64url"), d: privateKey }, format: "jwk" });
  const enc = (s: string) => Buffer.from(s).toString("base64url");
  const unsigned = enc(JSON.stringify({ typ: "JWT", alg: "ES256" })) + "." + enc(JSON.stringify({ aud: new URL(endpoint).origin, exp: Math.floor(Date.now()/1000)+43200, sub: process.env.VAPID_SUBJECT || "mailto:riderezzy@gmail.com" }));
  return "vapid t=" + unsigned + "." + sign("sha256", Buffer.from(unsigned), { key, dsaEncoding: "ieee-p1363" }).toString("base64url") + ", k=" + publicKey;
}
export const send = internalActionGeneric({
  args: { id: v.id("eventNotifications"),subscriptionIds:v.optional(v.array(v.id("pushSubscriptions"))),attempt:v.optional(v.number()) },
  handler: async (ctx, { id,subscriptionIds,attempt }) => {
    const data = await ctx.runQuery(ref("notifications:delivery"), { id });
    if (!data) return;
    const n=attempt||1,wrapped=data.channel==="wrapped";
    const record=async(state:string,retryIds:any[]=[])=>{if(wrapped)await ctx.runMutation(ref("notifications:recordWrappedPush"),{id,state,attempt:n,retryIds});};
    if (!process.env.VAPID_PUBLIC_KEY || !process.env.VAPID_PRIVATE_KEY){await record("skipped");return;}
    const targets=data.subscriptions.filter((s:any)=>!subscriptionIds||subscriptionIds.includes(s._id));
    if(!targets.length){await record("skipped");return;}
    const failed=await Promise.all(targets.map(async (s: any) => {
      try {
        const body = encrypt(JSON.stringify({ title: data.title, body: data.body, url: data.destination || "/wallet/inbox" }), s.p256dh, s.auth);
        const res = await fetch(s.endpoint, { method: "POST", redirect: "error", headers: { Authorization: vapid(s.endpoint), "Content-Encoding": "aes128gcm", "Content-Type": "application/octet-stream", TTL: "86400" }, body });
        if (res.status === 404 || res.status === 410) await ctx.runMutation(ref("notifications:prune"), { id: s._id });
        else if (!res.ok){console.error("Push delivery failed",res.status);return s._id;}
      } catch (e) { console.error("Push delivery failed", String(e));return s._id; }
      return null;
    }));
    const retry=failed.filter(Boolean);
    await record(retry.length?(n<3?"pending":"failed"):"sent",retry);
  },
});

export const sendChat = internalActionGeneric({
  args: { owner: v.string(), group: v.boolean(), title: v.string(), body: v.string() },
  handler: async (ctx, args) => {
    if (!process.env.VAPID_PUBLIC_KEY || !process.env.VAPID_PRIVATE_KEY) return;
    const subscriptions = await ctx.runQuery(ref("chats:pushDelivery"), { owner: args.owner, group: args.group });
    await Promise.all(subscriptions.map(async (subscription: any) => {
      try {
        const body = encrypt(JSON.stringify({ title: args.title, body: args.body, url: "/chat" }), subscription.p256dh, subscription.auth);
        const response = await fetch(subscription.endpoint, { method: "POST", redirect: "error", headers: { Authorization: vapid(subscription.endpoint), "Content-Encoding": "aes128gcm", "Content-Type": "application/octet-stream", TTL: "86400" }, body });
        if (response.status === 404 || response.status === 410) await ctx.runMutation(ref("notifications:prune"), { id: subscription._id });
        else if (!response.ok) console.error("Chat push delivery failed", response.status);
      } catch (error) { console.error("Chat push delivery failed", String(error)); }
    }));
  },
});
