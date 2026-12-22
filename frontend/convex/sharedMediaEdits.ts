import { mutation } from "./_generated/server";
import { v } from "convex/values";
export const caption=mutation({args:{id:v.id("experienceMedia"),caption:v.string()},handler:async(ctx,a)=>{
  const u=await ctx.auth.getUserIdentity(),m=await ctx.db.get(a.id);
  if(!u||!m||m.owner!==u.tokenIdentifier)throw new Error("Media unavailable.");
  await ctx.db.patch(m._id,{caption:a.caption.trim().slice(0,2000)});
}});
