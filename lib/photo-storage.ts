import {put,get,del} from "@vercel/blob";
export async function storePhoto(path:string,file:File){
 const blob=await put(path,file,{access:"private",contentType:file.type,addRandomSuffix:false});
 return blob.url;
}
export async function readPhoto(url:string){
 const file=await get(url,{access:"private",useCache:false});
 return file?.statusCode===200?file.stream:null;
}
export const deletePhoto=(url:string)=>del(url);
