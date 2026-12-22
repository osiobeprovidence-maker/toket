import test from "node:test";
import assert from "node:assert/strict";
import { makeChallenges } from "./convex/challengeCatalog.ts";
import { invitationQr } from "./src/services/invitationQr.ts";
test("RAVE catalog contains 50 unique numbered challenges across five categories",()=>{
  const c=makeChallenges();
  assert.equal(c.length,50);
  assert.equal(new Set(c.map(x=>x.number)).size,50);
  assert.equal(new Set(c.map(x=>x.category)).size,5);
  assert.deepEqual(new Set(c.map(x=>x.method)),new Set(["confirm","photo","video","text","checkin"]));
});
test("invitation QR has a fixed square and rejects oversized links",()=>{
  const grid=invitationQr("https://tocket.vercel.app/i/0123456789abcdef0123456789abcdef");
  assert.equal(grid.length,41);assert.ok(grid.every(r=>r.length===41));
  assert.equal(grid[0][0],true);assert.equal(grid[3][3],true);
  assert.throws(()=>invitationQr("x".repeat(135)));
});
