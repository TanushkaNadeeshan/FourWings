import { randomBytes, scrypt, timingSafeEqual, createHash } from "node:crypto";
import type { Database } from "../db";

const COOKIE = "four_wings_session";
export const SESSION_AGE = 7 * 24 * 60 * 60 * 1000;
const opts = { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 };

function derive(password:string,salt:string):Promise<Buffer>{
 return new Promise((resolve,reject)=>scrypt(password, salt, 64, opts, (err,key)=>err?reject(err):resolve(key)));
}
export function validEmail(v:unknown):v is string{
 return typeof v==="string"&&v.length<=254&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
}
export function validPassword(v:unknown):v is string{
 return typeof v==="string"&&v.length>=12&&v.length<=128;
}
export async function hashPassword(password:string){
 const salt=randomBytes(16).toString("hex");
 const hash=await derive(password,salt);
 return salt+":"+hash.toString("hex");
}
export async function verifyPassword(password:string,stored:string){
 if(!validPassword(password)||!/^([0-9a-f]{32}):([0-9a-f]{128})$/.test(stored))return false;
 const [salt,hash]=stored.split(":");
 const actual=await derive(password,salt);
 return timingSafeEqual(actual,Buffer.from(hash,"hex"));
}

export function isLoopback(req:Request){
 return ["localhost","127.0.0.1","[::1]"].includes(new URL(req.url).hostname);
}
export function canSignIn(req:Request){
 return isLoopback(req)||new URL(req.url).protocol==="https:";
}
function cookieToken(req:Request){
 const cookies=(req.headers.get("cookie")||"").split(";").map(s=>s.trim());
 const tokens=cookies.filter(s=>s.startsWith(COOKIE+"=")).map(s=>s.substring(COOKIE.length+1));
 return tokens.length===1&&/^[0-9a-f]{64}$/.test(tokens[0])?tokens[0]:null;
}
function tokenHash(token:string){return createHash("sha256").update(token).digest("hex")}
function setCookie(req:Request,value:string,maxAge:number){
 return COOKIE+"="+value+"; Path=/; HttpOnly; SameSite=Strict; Max-Age="+maxAge+(new URL(req.url).protocol==="https:"?"; Secure":"");
}

export type LocalAccount={id:string;email:string;name:string;role:"owner"|"admin"};
export async function sessionAccount(req:Request,db:Database):Promise<LocalAccount|null>{
 const token=cookieToken(req);
 if(!token||!canSignIn(req))return null;
 return db.prepare("SELECT a.id,a.email,a.name,a.role FROM local_accounts a JOIN local_sessions s ON s.account_id=a.id WHERE s.token_hash=? AND s.expires_at>?").bind(tokenHash(token),Date.now()).first<LocalAccount>();
}
export async function startSession(req:Request,db:Database,id:string){
 const token=randomBytes(32).toString("hex"),now=Date.now(),old=cookieToken(req);
 await db.batch([
  db.prepare("DELETE FROM local_sessions WHERE expires_at<=? OR token_hash=?").bind(now,old?tokenHash(old):""),
  db.prepare("INSERT INTO local_sessions (token_hash,account_id,expires_at) VALUES (?,?,?)").bind(tokenHash(token),id,now+SESSION_AGE)
 ]);
 return setCookie(req,token,SESSION_AGE/1000);
}
export async function endSession(req:Request,db:Database){
 const token=cookieToken(req);
 if(token)await db.prepare("DELETE FROM local_sessions WHERE token_hash=?").bind(tokenHash(token)).run();
 return setCookie(req,"",0);
}
// Allow five attempted sign-ins per account in a five-minute fixed window.
export async function reserveLoginAttempt(db:Database,email:string){
 const now=Date.now(),windowMs=5*60*1000;
 const row=await db.prepare("INSERT INTO local_login_attempts (email,attempts,window_start) VALUES (?,1,?) ON CONFLICT(email) DO UPDATE SET attempts=CASE WHEN local_login_attempts.window_start<=? THEN 1 ELSE LEAST(local_login_attempts.attempts+1,6) END,window_start=CASE WHEN local_login_attempts.window_start<=? THEN excluded.window_start ELSE local_login_attempts.window_start END RETURNING attempts").bind(email,now,now-windowMs,now-windowMs).first<number>("attempts");
 return row!==null&&row<=5;
}

// A deployment-specific secret prevents unknown visitors from claiming the first owner account.
export function setupAvailable(){return typeof process.env.OWNER_SETUP_TOKEN==="string"&&process.env.OWNER_SETUP_TOKEN.length>=32;}
export function verifySetupToken(value:unknown){
 if(!setupAvailable()||typeof value!=="string"||value.length>256)return false;
 return timingSafeEqual(createHash("sha256").update(value).digest(),createHash("sha256").update(process.env.OWNER_SETUP_TOKEN!).digest());
}
