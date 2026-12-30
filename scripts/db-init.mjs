import {readFile} from "node:fs/promises";
import {neon} from "@neondatabase/serverless";
if(!process.env.DATABASE_URL)throw new Error("Set DATABASE_URL in the environment. For a local .env.local file run: node --env-file=.env.local scripts/db-init.mjs");
const sql=neon(process.env.DATABASE_URL);
const schema=await readFile(new URL("../db/schema.sql",import.meta.url),"utf8");
const statements=schema.split(";").map(s=>s.trim()).filter(Boolean);
await sql.transaction(statements.map(s=>sql.query(s,[])));
console.log("Four Wings database is ready.");
