import assert from "node:assert/strict";
async function main(){
 const {default:server}=await import("../backend/dist/main/server/app.js");
 const {default:db}=await import("../backend/dist/infra/database/prisma/index.js");
 const {default:muse}=await import("../backend/dist/modules/muse-capture/database.js");
 await new Promise<void>(r=>server.listen(0,"127.0.0.1",r));
 const address=server.address();assert.ok(address && typeof address!=="string");
 const base=`http://127.0.0.1:${address.port}`;
 try{
  for(const path of ["/health","/ready"]){const response=await fetch(base+path); assert.equal(response.status,200);console.log(path+": 200");}
  const intake=await fetch(base+"/api/public/analytics/distribution-exposure/measurement",{method:"POST",headers:{"Content-Type":"application/json"},body:"{}"}); assert.equal(intake.status,204); console.log("Measurement disabled: 204");
  const disabled=await fetch(base+"/api/private/ai-read/v1/meta");
  assert.equal(disabled.status,404);assert.equal((await disabled.json() as {schema_version:string}).schema_version,"1.0");
  process.env.MUSE_READ_ENABLED="true";
  const denied=await fetch(base+"/api/private/ai-read/v1/content/videos");
  assert.equal(denied.status,401);assert.equal((await denied.json() as {schema_version:string}).schema_version,"1.0");
  console.log("Full-app Muse mount: disabled 404, unauthenticated 401, schema_version preserved.");
 }finally{
  server.closeAllConnections();
  await new Promise<void>(r=>server.close(()=>r()));
  await db.$disconnect();await muse.$disconnect();
 }
}
void main().catch(()=>{console.error("Smoke failed");process.exitCode=1;});


