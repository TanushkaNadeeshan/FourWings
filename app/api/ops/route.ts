import {getDb, type Database, type PreparedStatement} from "../../../db";
import {storePhoto,readPhoto,deletePhoto} from "../../../lib/photo-storage";
import { canSignIn, setupAvailable, verifySetupToken, sessionAccount, startSession, endSession, validEmail, validPassword, hashPassword, verifyPassword, reserveLoginAttempt } from "../../../lib/local-accounts";
import { validatePhoto, SubmissionInputError, MAX_SUBMISSION_BYTES, MAX_PHOTO_BYTES, MAX_PHOTOS_PER_AREA, type CleaningArea } from "../../../lib/cleaning-submission";
export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 60;
const json=(data:any,status=200)=>Response.json(data,{status,headers:{"Cache-Control":"no-store"}});
const uuid=()=>crypto.randomUUID();
const token=()=>uuid().replace(/-/g,"");
const clean=(v:unknown,max=120)=>typeof v==="string"?v.trim().slice(0,max):"";
const authResult=(cookie:string)=>Response.json({ok:true},{headers:{"Cache-Control":"no-store","Set-Cookie":cookie}});
async function identity(req:Request) {
 const account=await sessionAccount(req,getDb());
 return account?{user:{displayName:account.name,email:account.email},admin:{role:account.role,id:account.id}}:{user:null,admin:null};
}
async function getSite(t:string){
 const site=await getDb().prepare("SELECT id,name,address,token FROM sites WHERE token=? AND active=1").bind(t).first<any>();
 if(!site)return null;
 const locs=await getDb().prepare("SELECT id,name,token FROM locations WHERE site_id=? AND active=1 ORDER BY name").bind(site.id).all();
 return {site,locations:locs.results};
}
const validBatch=(v:string)=>/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
function expectedAreas(areas:CleaningArea[],scope:unknown,locationToken:unknown){
 if(scope!=="site"&&scope!=="location")throw new SubmissionInputError("Please reopen the QR link.");
 if(scope==="site"&&locationToken)throw new SubmissionInputError("Invalid site submission.");
 const result=scope==="location"?areas.filter(a=>a.token===locationToken):areas;
 if(!result.length)throw new SubmissionInputError("No active cleaning locations are available.",404);
 return result;
}
export async function GET(req:Request){
 try{
 const p=new URL(req.url).searchParams, action=p.get("action"),db=getDb();
 if(action==="site"){
  const data=await getSite(p.get("token")||""); if(!data)return json({error:"This QR link is no longer active."},404);
  const loc=p.get("location"); if(loc&&!data.locations.some((l:any)=>l.token===loc))return json({error:"This cleaning area is no longer active."},404);
  return json({...data,locations:loc?data.locations.filter((l:any)=>l.token===loc):data.locations});
 }
 const {user,admin}=await identity(req);
 if(action==="session"){
  const any=await db.prepare("SELECT COUNT(*)::int AS count FROM local_accounts").first<number>("count");
  return json({user:user?{name:user.displayName,email:user.email}:null,admin:admin?{role:admin.role}:null,setup:!any && canSignIn(req) && setupAvailable(),setupRequired:!any, signInAllowed:canSignIn(req)});
 }
 if(!admin)return json({error:"Admin access required."},403);
 if(action==="photo"){
  const photo=await db.prepare("SELECT key,mime FROM photos WHERE id=?").bind(p.get("id")||"").first<any>();
  if(!photo)return json({error:"Photo not found."},404);
  const file=await readPhoto(photo.key);
  if(!file)return json({error:"Photo not found."},404);
  return new Response(file,{headers:{"Content-Type":photo.mime,"Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff"}});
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
 const db=getDb();
 // Only accept browser mutations from the application's own origin.
 const origin=req.headers.get("origin");
 if((origin&&origin!==new URL(req.url).origin)||req.headers.get("sec-fetch-site")==="cross-site")return json({error:"Invalid origin."},403);
 if(req.headers.get("content-type")?.includes("multipart/form-data")){
  if(Number(req.headers.get("content-length")||0)>MAX_PHOTO_BYTES+65536)return json({error:"Each photo must be under 3 MB."},413);
  const form=await req.formData();
  if(form.get("action")!=="stage-photo")return json({error:"Unsupported upload."},400);
  const data=await getSite(clean(form.get("siteToken")));
  if(!data)return json({error:"This site is no longer active."},404);
  const batchId=clean(form.get("batchId")),scope=form.get("scope"),locationToken=form.get("locationToken");
  if(!validBatch(batchId))return json({error:"Invalid upload batch."},400);
  const areas=expectedAreas(data.locations as CleaningArea[],scope,locationToken);
  const area=areas.find(a=>a.token===form.get("areaToken"));
  if(!area)return json({error:"This cleaning area is no longer active. Reopen the QR link."},409);
  const file=form.get("photo");
  await validatePhoto(file,area.name);
  const photo=file as File;
  if(await db.prepare("SELECT id FROM completed_batches WHERE id=?").bind(batchId).first())return json({error:"This batch is already submitted."},409);
  // Remove abandoned uploads; preserve any already committed evidence.
  const expired=await db.prepare("DELETE FROM staged_photos WHERE id IN (SELECT id FROM staged_photos WHERE expires_at<? LIMIT 20) RETURNING blob_url").bind(Date.now()).all<{blob_url:string}>();
  await Promise.allSettled(expired.results.map(p=>deletePhoto(p.blob_url)));
  const pending=await db.prepare("SELECT location_id,size FROM staged_photos WHERE batch_id=? AND site_id=?").bind(batchId,data.site.id).all<{location_id:string,size:number}>();
  if(pending.results.filter(p=>p.location_id===area.id).length>=MAX_PHOTOS_PER_AREA)return json({error:"Maximum 5 photos per location."},400);
  if(pending.results.reduce((sum,p)=>sum+p.size,photo.size)>MAX_SUBMISSION_BYTES)return json({error:"Maximum 40 MB per submission."},413);
  const id=uuid(),url=await storePhoto("evidence/"+batchId+"/"+id,photo);
  try{
   await db.prepare("INSERT INTO staged_photos (id,batch_id,site_id,location_id,blob_url,mime,size,filename,expires_at) VALUES (?,?,?,?,?,?,?,?,?)").bind(id,batchId,data.site.id,area.id,url,photo.type,photo.size,clean(photo.name)||"Photo",Date.now()+3600000).run();
  }catch(e){await deletePhoto(url).catch(()=>{});throw e;}
  return json({id});
 }
 const body=await req.json() as any, action=body.action,now=Date.now();
 if(action==="submit-evidence"){
  const batchId=clean(body.batchId),cleaner=clean(body.cleaner),notes=clean(body.notes,1000);
  if(!validBatch(batchId)||!cleaner)return json({error:"Enter your name and try again."},400);
  const data=await getSite(clean(body.siteToken));
  if(!data)return json({error:"This site is no longer active."},404);
  const recorded=await db.prepare("SELECT receipt FROM completed_batches WHERE id=? AND site_id=?").bind(batchId,data.site.id).first("receipt");
  if(recorded)return json(recorded);
  const areas=expectedAreas(data.locations as CleaningArea[],body.scope,body.locationToken);
  const uploads=body.uploads;
  if(!Array.isArray(uploads)||!uploads.length||uploads.length>areas.length*MAX_PHOTOS_PER_AREA||uploads.some(x=>typeof x!=="string"||!validBatch(x))||new Set(uploads).size!==uploads.length)return json({error:"Invalid photo selection."},400);
  const staged=await db.prepare("SELECT * FROM staged_photos WHERE batch_id=? AND site_id=? AND expires_at>?").bind(batchId,data.site.id,now+60000).all<any>();
  const selected=staged.results.filter(p=>uploads.includes(p.id));
  if(selected.length!==uploads.length||selected.length!==staged.results.length)return json({error:"Uploads are incomplete or expired. Please try again."},409);
  if(selected.reduce((n,p)=>n+p.size,0)>MAX_SUBMISSION_BYTES)return json({error:"Maximum 40 MB per submission."},413);
  if(selected.some(p=>!areas.some(a=>a.id===p.location_id)))return json({error:"Cleaning locations have changed. Reopen the QR link."},409);
  const ids:string[]=[],statements:PreparedStatement[]=[],locations:{name:string,count:number}[]=[];
  for(const area of areas){
   const photos=selected.filter(p=>p.location_id===area.id);
   if(!photos.length||photos.length>MAX_PHOTOS_PER_AREA)return json({error:"Add 1–5 photos for "+area.name+". Reopen the QR link if necessary."},400);
   const id=uuid();ids.push(id);locations.push({name:area.name,count:photos.length});
   statements.push(db.prepare("INSERT INTO submissions (id,site_id,location_id,site_name,location_name,cleaner,notes,created_at) VALUES (?,?,?,?,?,?,?,?)").bind(id,data.site.id,area.id,data.site.name,area.name,cleaner,notes,now));
   for(const p of photos)statements.push(db.prepare("INSERT INTO photos (id,submission_id,key,mime,size,filename) VALUES (?,?,?,?,?,?)").bind(p.id,id,p.blob_url,p.mime,p.size,p.filename));
  }
  const receipt={ok:true,id:ids[0],ids,time:now,count:selected.length,locations};
  statements.unshift(db.prepare("INSERT INTO completed_batches (id,site_id,receipt,created_at) VALUES (?,?,?::jsonb,?)").bind(batchId,data.site.id,JSON.stringify(receipt),now));
  statements.push(db.prepare("DELETE FROM staged_photos WHERE batch_id=? AND site_id=?").bind(batchId,data.site.id));
  try{await db.batch(statements)}catch(e){
   const retry=await db.prepare("SELECT receipt FROM completed_batches WHERE id=? AND site_id=?").bind(batchId,data.site.id).first("receipt");
   if(retry)return json(retry);
   throw e;
  }
  return json(receipt);
 }
 const {user,admin}=await identity(req);
 if(action==="setup"){
  if(!canSignIn(req)||!verifySetupToken(body.setupToken))return json({error:"Invalid owner setup key. Check OWNER_SETUP_TOKEN in your Vercel settings."},403);
  const email=typeof body.email==="string"?body.email.trim().toLowerCase():"", name=clean(body.name), password=body.password;
  if(!validEmail(email)||!name)return json({error:"Enter your name and a valid email address."},400);
  if(!validPassword(password))return json({error:"Use a password between 12 and 128 characters."},400);
  if(await db.prepare("SELECT id FROM local_accounts LIMIT 1").first())return json({error:"Account setup is already complete. Sign in instead."},409);
  const id=uuid(),passwordHash=await hashPassword(password);
  const result=await db.prepare("INSERT INTO local_accounts (id,email,name,role,password_hash,created_at) SELECT ?,?,?,'owner',?,? WHERE NOT EXISTS (SELECT 1 FROM local_accounts) ON CONFLICT DO NOTHING").bind(id,email,name,passwordHash,now).run();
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
  const result=await db.prepare("INSERT INTO local_accounts (id,email,name,role,password_hash,created_at) VALUES (?,?,?,'admin',?,?) ON CONFLICT DO NOTHING").bind(uuid(),email,name,hash,now).run();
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
 }catch(e){if(e instanceof SubmissionInputError)return json({error:e.message},e.status);console.error(e);return json({error:"Unable to save changes. Please try again."},500)}
}
