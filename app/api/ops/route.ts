import { env } from "cloudflare:workers";
import { canSignIn, isLoopback, sessionAccount, startSession, endSession, validEmail, validPassword, hashPassword, verifyPassword, reserveLoginAttempt } from "../../../lib/local-accounts";
import { validateEvidence, SubmissionInputError, MAX_SUBMISSION_BYTES, type CleaningArea } from "../../../lib/cleaning-submission";
export const dynamic = "force-dynamic";
const json=(data:any,status=200)=>Response.json(data,{status,headers:{"Cache-Control":"no-store"}});
const uuid=()=>crypto.randomUUID();
const token=()=>uuid().replace(/-/g,"");
const clean=(v:unknown,max=120)=>typeof v==="string"?v.trim().slice(0,max):"";
const authResult=(cookie:string)=>Response.json({ok:true},{headers:{"Cache-Control":"no-store","Set-Cookie":cookie}});
async function identity(req:Request) {
 const account=await sessionAccount(req,env.DB!);
 return account?{user:{displayName:account.name,email:account.email},admin:{role:account.role,id:account.id}}:{user:null,admin:null};
}
async function getSite(t:string){
 const site=await env.DB!.prepare("SELECT id,name,address,token FROM sites WHERE token=? AND active=1").bind(t).first<any>();
 if(!site)return null;
 const locs=await env.DB!.prepare("SELECT id,name,token FROM locations WHERE site_id=? AND active=1 ORDER BY name").bind(site.id).all();
 return {site,locations:locs.results};
}
export async function GET(req:Request){
 try{
 const p=new URL(req.url).searchParams, action=p.get("action"),db=env.DB!;
 if(action==="site"){
  const data=await getSite(p.get("token")||""); if(!data)return json({error:"This QR link is no longer active."},404);
  const loc=p.get("location"); if(loc&&!data.locations.some((l:any)=>l.token===loc))return json({error:"This cleaning area is no longer active."},404);
  return json({...data,locations:loc?data.locations.filter((l:any)=>l.token===loc):data.locations});
 }
 const {user,admin}=await identity(req);
 if(action==="session"){
  const any=await db.prepare("SELECT COUNT(*) AS count FROM local_accounts").first<number>("count");
  return json({user:user?{name:user.displayName,email:user.email}:null,admin:admin?{role:admin.role}:null,setup:!any && isLoopback(req), signInAllowed:canSignIn(req)});
 }
 if(!admin)return json({error:"Admin access required."},403);
 if(action==="photo"){
  const photo=await db.prepare("SELECT key,mime FROM photos WHERE id=?").bind(p.get("id")||"").first<any>();
  if(!photo)return json({error:"Photo not found."},404);
  const file=await env.BUCKET!.get(photo.key);
  if(!file)return json({error:"Photo not found."},404);
  return new Response(file.body,{headers:{"Content-Type":photo.mime,"Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff"}});
 }
 const [s,l,sub,ph,team]=await Promise.all([
  db.prepare("SELECT * FROM sites ORDER BY active DESC, created_at DESC").all(),
  db.prepare("SELECT * FROM locations ORDER BY active DESC,name").all(),
  db.prepare("SELECT * FROM submissions ORDER BY created_at DESC").all(),
  db.prepare("SELECT id,submission_id,filename,size FROM photos").all(),
  admin.role==="owner"?db.prepare("SELECT email,role,created_at FROM local_accounts ORDER BY created_at").all():Promise.resolve({results:[]})
 ]);
 return json({sites:s.results,locations:l.results,submissions:sub.results,photos:ph.results,team:team.results});
 }catch(e){console.error(e);return json({error:"Could not load records. Please try again."},500)}
}
export async function POST(req:Request){
 try {
 const db=env.DB!;
 // Only accept browser mutations from the application's own origin.
 const origin=req.headers.get("origin");
 if((origin&&origin!==new URL(req.url).origin)||req.headers.get("sec-fetch-site")==="cross-site")return json({error:"Invalid origin."},403);
 if(req.headers.get("content-type")?.includes("multipart/form-data")){
  const size=Number(req.headers.get("content-length")||0);
  if(size>MAX_SUBMISSION_BYTES+2*1024*1024)return json({error:"The combined photo upload is too large."},413);
  const form=await req.formData(),siteToken=clean(form.get("siteToken")),cleaner=clean(form.get("cleaner")),notes=clean(form.get("notes"),1000);
  const data=await getSite(siteToken);
  if(!data)return json({error:"This site is no longer active."},404);
  if(!cleaner)return json({error:"Enter your name."},400);
  let groups;
  try { groups=await validateEvidence(form,data.locations as CleaningArea[]); }
  catch(e){ if(e instanceof SubmissionInputError)return json({error:e.message},e.status);throw e; }

  // Each area keeps its own evidence record. All records share a timestamp
  // and are committed in one D1 batch, so an incomplete checklist is never saved.
  const time=Date.now(),stored:string[]=[],ids:string[]=[];
  const statements:D1PreparedStatement[]=[];
  let count=0;
  try{
   for(const {location:loc,photos} of groups){
    const id=uuid();ids.push(id);
    statements.push(db.prepare("INSERT INTO submissions (id,site_id,location_id,site_name,location_name,cleaner,notes,created_at) VALUES (?,?,?,?,?,?,?,?)").bind(id,data.site.id,loc.id,data.site.name,loc.name,cleaner,notes,time));
    for(const file of photos){
     const pid=uuid(),key="evidence/"+id+"/"+pid;
     await env.BUCKET!.put(key,file,{httpMetadata:{contentType:file.type}});
     stored.push(key);count++;
     statements.push(db.prepare("INSERT INTO photos (id,submission_id,key,mime,size,filename) VALUES (?,?,?,?,?,?)").bind(pid,id,key,file.type,file.size,clean(file.name)||"Photo"));
    }
   }
   // Recheck active locations before recording: archiving or adding an area
   // while the cleaner is uploading must not silently create an incomplete record.
   const current=await getSite(siteToken);
   const nowAreas=current?.locations as CleaningArea[]|undefined;
   const currentTokens=(form.get("scope")==="location"?nowAreas?.filter(a=>a.token===form.get("locationToken")):nowAreas)?.map(a=>a.token).sort();
   const submittedTokens=groups.map(g=>g.location.token).sort();
   if(!currentTokens||JSON.stringify(currentTokens)!==JSON.stringify(submittedTokens)){
    throw new SubmissionInputError("The cleaning locations have changed. Reopen the QR page and try again.",409);
   }
   await db.batch(statements);
  }catch(e){
   await Promise.allSettled(stored.map(k=>env.BUCKET!.delete(k)));
   if(e instanceof SubmissionInputError)return json({error:e.message},e.status);
   throw e;
  }
  return json({ok:true,id:ids[0],ids,time,count,locations:groups.map(g=>({name:g.location.name,count:g.photos.length}))});
 }

 const body=await req.json() as any, action=body.action, {user,admin}=await identity(req),now=Date.now();
 if(action==="setup"){
  if(!isLoopback(req))return json({error:"Create the first account on this computer using localhost."},403);
  const email=typeof body.email==="string"?body.email.trim().toLowerCase():"", name=clean(body.name), password=body.password;
  if(!validEmail(email)||!name)return json({error:"Enter your name and a valid email address."},400);
  if(!validPassword(password))return json({error:"Use a password between 12 and 128 characters."},400);
  if(await db.prepare("SELECT id FROM local_accounts LIMIT 1").first())return json({error:"Account setup is already complete. Sign in instead."},409);
  const id=uuid(),passwordHash=await hashPassword(password);
  const result=await db.prepare("INSERT INTO local_accounts (id,email,name,role,password_hash,created_at) SELECT ?,?,?,'owner',?,? WHERE NOT EXISTS (SELECT 1 FROM local_accounts)").bind(id,email,name,passwordHash,now).run();
  if(!result.meta.changes)return json({error:"Account setup is already complete. Sign in instead."},409);
  return authResult(await startSession(req,db,id));
 }
 if(action==="login"){
  if(!canSignIn(req))return json({error:"Sign in on localhost or use HTTPS."},403);
  const email=typeof body.email==="string"?body.email.trim().toLowerCase():"",password=body.password;
  if(!validEmail(email)||!validPassword(password))return json({error:"Incorrect email or password."},401);
  if(!await reserveLoginAttempt(db,email))return json({error:"Too many sign-in attempts. Try again in 5 minutes."},429);
  const account=await db.prepare("SELECT id,password_hash FROM local_accounts WHERE email=?").bind(email).first<{id:string;password_hash:string}>();
  // Do the same password derivation for unknown accounts.
  const verified=await verifyPassword(password,account?.password_hash??("0".repeat(32)+":"+"0".repeat(128)));
  if(!account||!verified)return json({error:"Incorrect email or password."},401);
  await db.prepare("DELETE FROM local_login_attempts WHERE email=?").bind(email).run();
  return authResult(await startSession(req,db,account.id));
 }
 if(action==="logout")return authResult(await endSession(req,db));
 if(!admin)return json({error:"Admin access required."},403);
 const name=clean(body.name), id=clean(body.id);
 switch(action){
 case "add-site":
  if(!name)return json({error:"Site name is required."},400);
  const sid=uuid();await db.prepare("INSERT INTO sites (id,name,address,token,created_at) VALUES (?,?,?,?,?)").bind(sid,name,clean(body.address,250),token(),now).run();return json({ok:true,id:sid});
 case "edit-site":
  if(!name)return json({error:"Site name is required."},400);
  await db.prepare("UPDATE sites SET name=?,address=? WHERE id=? AND active=1").bind(name,clean(body.address,250),id).run();break;
 case "archive-site": case "restore-site":
  await db.prepare("UPDATE sites SET active=? WHERE id=?").bind(action==="restore-site"?1:0,id).run();break;
 case "add-location":
  if(!name)return json({error:"Location name is required."},400);
  const site=await db.prepare("SELECT id FROM sites WHERE id=? AND active=1").bind(clean(body.siteId)).first();
  if(!site)return json({error:"Choose an active site."},400);
  await db.prepare("INSERT INTO locations (id,site_id,name,token,created_at) VALUES (?,?,?,?,?)").bind(uuid(),clean(body.siteId),name,token(),now).run();break;
 case "edit-location":
  if(!name)return json({error:"Location name is required."},400);
  await db.prepare("UPDATE locations SET name=? WHERE id=? AND active=1").bind(name,id).run();break;
 case "archive-location":case "restore-location":
  await db.prepare("UPDATE locations SET active=? WHERE id=?").bind(action==="restore-location"?1:0,id).run();break;
 case "add-admin":{
  if(admin.role!=="owner")return json({error:"Only the owner can manage admins."},403);
  const email=typeof body.email==="string"?body.email.trim().toLowerCase():"";
  if(!validEmail(email)||!name)return json({error:"Enter the administrator's name and a valid email."},400);
  if(!validPassword(body.password))return json({error:"Use a password between 12 and 128 characters."},400);
  const hash=await hashPassword(body.password);
  const result=await db.prepare("INSERT OR IGNORE INTO local_accounts (id,email,name,role,password_hash,created_at) VALUES (?,?,?,'admin',?,?)").bind(uuid(),email,name,hash,now).run();
  if(!result.meta.changes)return json({error:"This admin already exists."},409);break;
 }
 case "remove-admin": {
  if(admin.role!=="owner")return json({error:"Only the owner can manage admins."},403);
  const email=clean(body.email,254).toLowerCase();
  await db.batch([
   db.prepare("DELETE FROM local_sessions WHERE account_id IN (SELECT id FROM local_accounts WHERE email=? AND role='admin')").bind(email),
   db.prepare("DELETE FROM local_accounts WHERE email=? AND role='admin'").bind(email)
  ]);break;
 }
 default:return json({error:"Unknown operation."},400);
 }
 return json({ok:true});
 }catch(e){console.error(e);return json({error:"Unable to save changes. Please try again."},500)}
}
