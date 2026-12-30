import {neon} from "@neondatabase/serverless";
type Value=string|number|boolean|null;
export interface QueryResult {rows: Record<string,any>[];rowCount:number}
type QueryRunner=(sql:string, params:Value[])=>Promise<QueryResult>;
export class PreparedStatement {
 constructor(public sql:string,public params:Value[],private query:QueryRunner){}
 bind(...params:Value[]){return new PreparedStatement(this.sql,params,this.query)}
 async first<T=Record<string,any>>(column?:string):Promise<T|null>{
  const row=(await this.query(this.sql,this.params)).rows[0];
  return row?(column?row[column]:row) as T:null;
 }
 async all<T=Record<string,any>>(){return {results:(await this.query(this.sql,this.params)).rows as T[]}}
 async run(){return {meta:{changes:(await this.query(this.sql,this.params)).rowCount}}}
}
export type Database= {
 prepare:(sql:string)=>PreparedStatement;
 batch:(statements:PreparedStatement[])=>Promise<unknown>;
};
function numbered(sql:string){let next=0;return sql.replace(/\?/g,()=>"$"+(++next))}
export function getDb():Database {
 if(!process.env.DATABASE_URL)throw new Error("DATABASE_URL is not configured.");
 const sql=neon(process.env.DATABASE_URL,{fullResults:true});
 const execute:QueryRunner=async(text,params)=>await sql.query(numbered(text),params) as unknown as QueryResult;
 return {
  prepare(text){return new PreparedStatement(text,[],execute)},
  async batch(statements){
   if(!statements.length)return [];
   return sql.transaction(statements.map(s=>sql.query(numbered(s.sql),s.params)));
  },
 };
}
