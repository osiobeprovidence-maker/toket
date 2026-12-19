"use node";
import { actionGeneric, makeFunctionReference } from "convex/server";
import { v } from "convex/values";
import { createHash } from "node:crypto";

export const exchange = actionGeneric({
  args: { code: v.string(), verifier: v.string() },
  handler: async (ctx, { code, verifier }) => {
    if (!/^[a-f0-9]{64}$/.test(code) || !/^[A-Za-z0-9_-]{43}$/.test(verifier)) throw new Error("Invalid sign-in request.");
    const challenge = createHash("sha256").update(verifier).digest("base64url");
    const token = await ctx.runMutation(makeFunctionReference("mobileAuth:consume") as any, { code, challenge });
    if (!token) throw new Error("Sign-in expired. Please try again.");
    return token;
  },
});
