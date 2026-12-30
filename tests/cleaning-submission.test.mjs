import test from "node:test";
import assert from "node:assert/strict";
import {validateEvidence} from "../lib/cleaning-submission.ts";
const areas = [
  {id:"1",name:"Reception",token:"reception"},
  {id:"2",name:"Bathrooms",token:"bathrooms"},
  {id:"3",name:"Kitchen",token:"kitchen"},
];
const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+YF6sAAAAASUVORK5CYII=", "base64");
const picture = () => new File([png], "evidence.png", {type:"image/png"});
function form(scope="site", tokens=areas.map(a=>a.token)){
  const data = new FormData();data.append("scope",scope);
  if(scope==="location")data.append("locationToken",tokens[0]);
  for (const token of tokens)data.append("photos:"+token,picture());
  return data;
}

test("site checklist groups one or more photos for every active area",async()=>{
  const data = form();data.append("photos:kitchen",picture());
  const result = await validateEvidence(data,areas);
  assert.deepEqual(result.map(g=>[g.location.name,g.photos.length]),[["Reception",1],["Bathrooms",1],["Kitchen",2]]);
});
test("cannot submit a site checklist without each area's evidence",async()=>{
  await assert.rejects(validateEvidence(form("site",["reception","kitchen"]),areas),/Bathrooms/);
});
test("rejects photos for locations that are no longer active",async()=>{
  await assert.rejects(validateEvidence(form(),areas.slice(0,2)),/locations have changed/);
});
test("location-specific QR still accepts just its own active area",async()=>{
  const result = await validateEvidence(form("location",["bathrooms"]),areas);
  assert.equal(result.length,1);assert.equal(result[0].location.name,"Bathrooms");
});
test("location-specific QR cannot mix evidence from another location",async()=>{
  const data=form("location",["bathrooms"]);data.append("photos:reception",picture());
  await assert.rejects(validateEvidence(data,areas),/locations have changed/);
});
test("archived location-specific QR cannot submit",async()=>{
  await assert.rejects(validateEvidence(form("location",["kitchen"]),areas.slice(0,2)),/No active cleaning locations/);
});
test("per-area limit of five is enforced",async()=>{
  const data=form();for(let i=0;i<5;i++)data.append("photos:reception",picture());
  await assert.rejects(validateEvidence(data,areas),/no more than 5 photos/);
});
test("invalid image content is rejected",async()=>{
  const data=form();data.set("photos:kitchen",new File(["not an image"],"invalid.png",{type:"image/png"}));
  await assert.rejects(validateEvidence(data,areas),/JPG, PNG or WebP/);
});
test("empty or unrecognized scope is not accepted",async()=>{
  const data=form();data.delete("scope");
  await assert.rejects(validateEvidence(data,areas),/updated photo form/);
});

test("individual staged photos enforce image signatures and the per-request size limit",async()=>{
 const {validatePhoto,MAX_PHOTO_BYTES}=await import("../lib/cleaning-submission.ts");
 await validatePhoto(picture(),"Reception");
 await assert.rejects(validatePhoto(new File(["invalid"],"photo.png",{type:"image/png"}),"Reception"),/JPG, PNG or WebP/);
 await assert.rejects(validatePhoto(new File([new Uint8Array(MAX_PHOTO_BYTES+1)],"photo.png",{type:"image/png"}),"Reception"),/3 MB/);
});
