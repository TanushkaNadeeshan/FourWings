"use client";
import {useEffect,useMemo,useState,useRef} from "react";
import {Building2,MapPin,Camera,LayoutDashboard,Images,QrCode,Users,Plus,ChevronRight,Search,ArrowUpRight,MoreHorizontal,Check,Copy,Download,Printer,X,ImagePlus,Upload,Trash2,Pencil,RotateCcw,Menu,ShieldCheck,CalendarDays,Clock,LogOut,AlertCircle,ClipboardCheck,RefreshCw} from "lucide-react";
import {qrSvg} from "../lib/qr";
import {MAX_PHOTOS_PER_AREA,MAX_PHOTO_BYTES,MAX_SUBMISSION_BYTES,PHOTO_TYPES,type CleaningArea} from "../lib/cleaning-submission";
type Site={id:string,name:string,address:string,token:string,active:number,created_at:number};
type Location={id:string,site_id:string,name:string,token:string,active:number};
type Submission={id:string,site_id:string,location_id:string,site_name:string,location_name:string,cleaner:string,notes:string,created_at:number};
type Photo={id:string,submission_id:string,filename:string,size:number};
type Team={email:string,role:string};
type Data={sites:Site[],locations:Location[],submissions:Submission[],photos:Photo[],team:Team[]};
const empty:Data={sites:[],locations:[],submissions:[],photos:[],team:[]};
const api="/api/ops";
const fmt=(n:number)=>new Intl.DateTimeFormat("en-AU",{dateStyle:"medium",timeStyle:"short"}).format(n);
const photoUrl=(id:string)=>api+"?action=photo&id="+encodeURIComponent(id);
async function request(url:string,init?:RequestInit){const res=await fetch(url,init);const data:any=await res.json().catch(()=>({error:res.status===413?"Photo upload is too large. Choose a smaller image.":"The server could not complete the request. Please try again."}));if(!res.ok)throw Error(data.error||"Something went wrong.");return data}
const Logo=()=> <a className="brand" href="/" aria-label="Four Wings homepage"><span className="brandmark"><img src="/logo.png" alt=""/></span><div><strong>four<span> wings</span></strong><small>CLEANING SERVICES</small></div></a>;
export default function Page(){const [params,setParams]=useState<URLSearchParams|null>(null);useEffect(()=>setParams(new URLSearchParams(window.location.search)),[]);if(!params)return <div className="loading"><Logo/> Loading…</div>;return params.get("s")?<SubmitPage token={params.get("s")!} location={params.get("l")||""}/>:<Admin/>}
function Admin(){
 const [session,setSession]=useState<any>(null),[data,setData]=useState<Data>(empty),[loading,setLoading]=useState(true),[err,setErr]=useState(""),[toast,setToast]=useState(""),[tab,setTab]=useState("Overview"),[siteId,setSiteId]=useState(""),[search,setSearch]=useState(""),[filter,setFilter]=useState("all"),[locFilter,setLocFilter]=useState("all"),[archived,setArchived]=useState(false),[modal,setModal]=useState<any>(null),[name,setName]=useState(""),[address,setAddress]=useState(""),[busy,setBusy]=useState(false),[mobile,setMobile]=useState(false);
 const [accountName,setAccountName]=useState(""),[accountEmail,setAccountEmail]=useState(""),[accountPassword,setAccountPassword]=useState(""),[showPassword,setShowPassword]=useState(false),[setupToken,setSetupToken]=useState("");
 const [adminName,setAdminName]=useState(""),[adminPassword,setAdminPassword]=useState("");
 const refresh=async()=>{setErr("");try{const s=await request(api+"?action=session");setSession(s);if(s.admin)setData(await request(api+"?action=admin"));else setData(empty)}catch(e:any){setErr(e.message)}finally{setLoading(false)}};
 useEffect(()=>{refresh()},[]);
 useEffect(()=>{if(toast){const t=setTimeout(()=>setToast(""),3500);return()=>clearTimeout(t)}},[toast]);
 const act=async(body:any,message="Saved")=>{setBusy(true);setErr("");try{const result=await request(api,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});setModal(null);setToast(message);await refresh();return result}catch(e:any){setErr(e.message)}finally{setBusy(false)}};
 const open=(m:any)=>{setErr("");setModal(m);setName(m.item?.name||"");setAddress(m.item?.address||"");setAdminName("");setAdminPassword("")};
 const go=(t:string)=>{setTab(t);setSiteId("");setSearch("");setFilter("all");setLocFilter("all");setMobile(false)};
 const site=data.sites.find(s=>s.id===siteId);
 const activeSites=data.sites.filter(s=>s.active),activeLocs=data.locations.filter(l=>l.active&&activeSites.some(s=>s.id===l.site_id));
 const today=data.submissions.filter(s=>new Date(s.created_at).toDateString()===new Date().toDateString()).length;
 const filtered=data.submissions.filter(s=>(filter==="all"||s.site_id===filter)&&(locFilter==="all"||s.location_id===locFilter)&&[s.site_name,s.location_name,s.cleaner,s.notes].join(" ").toLowerCase().includes(search.toLowerCase()));
 const qrUrl=(s:Site,l?:Location)=>typeof window!=="undefined"?window.location.origin+"/?s="+s.token+(l?"&l="+l.token:""):"";
 const qr=(s:Site,l?:Location)=>open({type:"qr",site:s,location:l,url:qrUrl(s,l)});
 const copy=async(v:string)=>{try{await navigator.clipboard.writeText(v);setToast("QR link copied")}catch{setToast("Copy the link from the field below.")}};
 const download=(v:string,label:string)=>{const url=URL.createObjectURL(new Blob([qrSvg(v)],{type:"image/svg+xml"}));const a=document.createElement("a");a.href=url;a.download=label.replace(/[^a-z0-9]+/gi,"-")+"-QR.svg";a.click();URL.revokeObjectURL(url)};
 const printQr=()=>window.print();
 const navigateSite=(s:Site)=>{setTab("Sites");setSiteId(s.id);setSearch("")};
 const submitModal=async(e:React.FormEvent)=>{e.preventDefault();if(modal.type==="add-site"){const r=await act({action:"add-site",name,address},"Site created");if(r?.id){setTab("Sites");setSiteId(r.id)}}else if(modal.type==="edit-site")await act({action:"edit-site",id:modal.item.id,name,address},"Site updated");else if(modal.type==="add-location")await act({action:"add-location",siteId:site?.id,name},"Location added");else if(modal.type==="edit-location")await act({action:"edit-location",id:modal.item.id,name},"Location updated");else if(modal.type==="add-admin"){const r=await act({action:"add-admin",email:name,name:adminName,password:adminPassword},"Admin added");if(r)setAdminPassword("")};};
 if(loading)return <div className="loading"><Logo/><div className="spinner"/>Loading workspace…</div>;
 const submitAccount=async(e:React.FormEvent)=>{
  e.preventDefault();
  const r=await act({action:session?.setup?"setup":"login",name:accountName,email:accountEmail,password:accountPassword,setupToken},session?.setup?"Account created":"Signed in");
  if(r){setAccountPassword("");setSetupToken("");setShowPassword(false)}
 };
 const signOut=async()=>{
  const r=await act({action:"logout"},"Signed out");
  if(r){setData(empty);setAccountPassword("");setAccountEmail("");setAccountName("");setTab("Overview");setSiteId("");setShowPassword(false)}
 };
 if(!session?.admin)return <div className="gate"><div className="gatecard account-gate"><Logo/><div className="gateicon"><ShieldCheck size={36}/></div><h1>{session?.setup?"Create your owner account":"Admin sign in"}</h1><p>{session?.setup?"Set up your Four Wings workspace with your own email and password.":"Sign in to your Four Wings account to manage sites and cleaning evidence."}</p>
 {session?.signInAllowed===false?<div className="error">Use the secure HTTPS address to sign in.</div>:session?.setupRequired&&!session?.setup?<div className="error">The first owner has not been created. Set OWNER_SETUP_TOKEN in your hosting environment and redeploy.</div>:session?<form className="account-form" onSubmit={submitAccount}>
 {session.setup&&<label>Full name<input required autoComplete="name" value={accountName} onChange={e=>setAccountName(e.target.value)} placeholder="Your name" maxLength={120}/></label>}
 {session.setup&&<label>Owner setup key<input required type="password" autoComplete="off" value={setupToken} onChange={e=>setSetupToken(e.target.value)} placeholder="Your private setup key"/></label>}
 <label>Email address<input required autoComplete="username" type="email" value={accountEmail} onChange={e=>setAccountEmail(e.target.value)} placeholder="you@example.com" maxLength={254}/></label>
 <label>Password<input required autoComplete={session.setup?"new-password":"current-password"} type={showPassword?"text":"password"} value={accountPassword} onChange={e=>setAccountPassword(e.target.value)} minLength={session.setup?12:undefined} maxLength={128} placeholder={session.setup?"At least 12 characters":"Your password"}/></label>
 <label className="show-password"><input type="checkbox" checked={showPassword} onChange={e=>setShowPassword(e.target.checked)}/> Show password</label>
 {err&&<div className="error" role="alert">{err}</div>}
 <button className="primary full" disabled={busy} type="submit">{busy?"Please wait…":session.setup?"Create account":"Sign in"}</button>
 </form>:<><div className="error">{err||"Could not connect to the workspace."}</div><button className="outline full" onClick={refresh}>Try again</button></>}
 <small>Cleaning staff should scan a site’s QR code to submit photos. No account is required for photo submissions.</small></div></div>;
 const navigation=[["Overview",LayoutDashboard],["Sites",Building2],["Submissions",Images],["QR codes",QrCode],...(session.admin.role==="owner"?[["Admins",Users]]:[])] as [string,any][];
 function SiteCard({s}:{s:Site}){const locs=data.locations.filter(l=>l.site_id===s.id&&l.active);const n=data.submissions.filter(x=>x.site_id===s.id).length;return <article className="sitecard" key={s.id}><div className="sitecardtop"><div className="tileicon"><Building2 size={24}/></div><span className={s.active?"status":"status archived"}><i/>{s.active?"Active":"Archived"}</span></div><h3>{s.name}</h3><p className="siteaddress"><MapPin size={15}/>{s.address||"No address added"}</p><div className="sitemeta"><span><MapPin size={16}/>{locs.length} locations</span><span><Images size={16}/>{n} submissions</span></div><div className="siteactions"><button className="outline" onClick={()=>navigateSite(s)}>Manage site <ChevronRight size={16}/></button>{s.active?<button className="iconbtn" title="Site QR code" onClick={()=>qr(s)}><QrCode size={20}/></button>:<button className="iconbtn" title="Restore site" onClick={()=>act({action:"restore-site",id:s.id},"Site restored")}><RotateCcw size={19}/></button>}</div></article>}
 function Evidence({rows}:{rows:Submission[]}){return rows.length?<div className="tablewrap"><table><thead><tr><th>Site / location</th><th>Submitted by</th><th>Date & time</th><th>Photos</th><th/></tr></thead><tbody>{rows.map(s=>{const ps=data.photos.filter(p=>p.submission_id===s.id);return <tr key={s.id} onClick={()=>open({type:"evidence",item:s})}><td><strong>{s.site_name}</strong><span className="table-sub">{s.location_name}</span></td><td>{s.cleaner}</td><td>{fmt(s.created_at)}</td><td><div className="photo-stack">{ps.slice(0,3).map(p=><img key={p.id} src={photoUrl(p.id)} alt="Cleaning evidence" loading="lazy"/>)}<span>{ps.length}</span></div></td><td><button className="iconbtn plain" aria-label="View submission"><ChevronRight size={19}/></button></td></tr>})}</tbody></table></div>:<div className="empty"><div className="emptyicon"><Images size={30}/></div><h3>No submissions yet</h3><p>Photos submitted by cleaners will appear here.</p></div>}
 return <div className="shell"><aside className={"sidebar "+(mobile?"visible":"")}><Logo/><div className="workspace"><div className="workspace-avatar">FW</div><div><b>Four Wings</b><small>Operations workspace</small></div></div><div className="navlabel">WORKSPACE</div><nav>{navigation.map(([label,Icon])=><button key={label} onClick={()=>go(label)} className={tab===label?"navactive":""}><Icon size={20}/>{label}{tab===label&&<i/>}</button>)}</nav><div className="sidebottom"><div className="helpbox"><QrCode size={22}/><b>Ready for the field</b><p>Create QR codes and place them at your cleaning sites.</p><button onClick={()=>go("QR codes")}>Manage QR codes <ChevronRight size={15}/></button></div><div className="profile"><div className="avatar">{session.user.name.substring(0,1).toUpperCase()}</div><div><b>{session.user.name.split("@")[0]}</b><small>{session.admin.role==="owner"?"Workspace owner":"Administrator"}</small></div><button className="signout" title="Sign out" aria-label="Sign out" disabled={busy} onClick={signOut}><LogOut size={18}/></button></div></div></aside>{mobile&&<div className="mobileoverlay" onClick={()=>setMobile(false)}/>}
 <main className="main"><header className="topbar"><div className="crumb"><button className="mobilemenu iconbtn" onClick={()=>setMobile(true)} aria-label="Menu"><Menu/></button><span>Workspace</span><ChevronRight size={16}/><b>{tab}</b>{site&&<><ChevronRight size={16}/><b>{site.name}</b></>}</div><button className="iconbtn refresh" onClick={()=>{refresh();setToast("Workspace refreshed")}} title="Refresh"><RefreshCw size={18}/></button></header><div className="content">
 {err&&!modal&&<div className="error"><AlertCircle size={18}/>{err} <button onClick={refresh}>Retry</button></div>}
 {tab==="Overview"&&<><div className="heading"><div><p className="eyebrow"><span className="greendot"/> CLEANING OPERATIONS</p><h1>Overview</h1><p>Monitor cleaning activity across all your sites.</p></div><button className="primary" onClick={()=>open({type:"add-site"})}><Plus size={19}/> Add site</button></div><div className="stats">{[["Active sites",activeSites.length,Building2,"All operational sites"],["Cleaning locations",activeLocs.length,MapPin,"Across active sites"],["Today's submissions",today,Camera,"Photo evidence received today"],["Total submissions",data.submissions.length,ClipboardCheck,"Recent cleaning records"]].map(([label,n,Icon,sub]:any)=><div className="stat" key={label}><div className="statlabel"><span>{label}</span><span className="stat-icon"><Icon size={19}/></span></div><b>{n}</b><small>{sub}</small></div>)}</div><section className="section"><div className="sectiontitle"><div><h2>Your sites</h2><p>Manage locations and QR access for each site.</p></div><button className="textbtn" onClick={()=>go("Sites")}>View all sites <ChevronRight size={17}/></button></div>{activeSites.length?<div className="sitegrid">{activeSites.slice(0,6).map(s=><SiteCard s={s} key={s.id}/>)}</div>:<div className="startsite"><div className="startillustration"><Building2 size={37}/><span><Plus size={17}/></span></div><div><h3>Add your first cleaning site</h3><p>Create a site, add its cleaning areas, and print a QR code for staff.</p></div><button className="primary" onClick={()=>open({type:"add-site"})}><Plus size={18}/> Add site</button></div>}</section><section className="section"><div className="sectiontitle"><div><h2>Recent submissions</h2><p>Latest photo evidence from your team.</p></div><button className="textbtn" onClick={()=>go("Submissions")}>View submissions <ChevronRight size={17}/></button></div><div className="panel"><Evidence rows={data.submissions.slice(0,5)}/></div></section></>}
 {tab==="Sites"&&!site&&<><div className="heading"><div><h1>Sites</h1><p>Manage your cleaning sites and their locations.</p></div><button className="primary" onClick={()=>open({type:"add-site"})}><Plus size={19}/> Add site</button></div><div className="filters"><div className="search"><Search size={19}/><input placeholder="Search sites" value={search} onChange={e=>setSearch(e.target.value)}/></div><label className="checklabel"><input type="checkbox" checked={archived} onChange={e=>setArchived(e.target.checked)}/> Show archived</label></div><div className="sitegrid">{data.sites.filter(s=>(archived||s.active)&&(s.name+" "+s.address).toLowerCase().includes(search.toLowerCase())).map(s=><SiteCard s={s} key={s.id}/>)}</div>{!data.sites.filter(s=>(archived||s.active)&&(s.name+" "+s.address).toLowerCase().includes(search.toLowerCase())).length&&<div className="panel empty"><Building2 size={32}/><h3>No sites found</h3><p>Add a site to begin collecting photo evidence.</p></div>}</>}
 {tab==="Sites"&&site&&<><button className="textbtn back" onClick={()=>setSiteId("")}>‹ All sites</button><div className="heading"><div><p className="eyebrow">SITE DETAILS</p><h1>{site.name}</h1><p><MapPin size={16}/> {site.address||"No address added"}</p></div><div className="inline-actions">{site.active?<><button className="outline" onClick={()=>open({type:"edit-site",item:site})}><Pencil size={17}/> Edit</button><button className="primary" onClick={()=>qr(site)}><QrCode size={19}/> Site QR code</button></>:<button className="primary" onClick={()=>act({action:"restore-site",id:site.id},"Site restored")}>Restore site</button>}</div></div><div className="panel section"><div className="panelhead"><div><h2>Cleaning locations</h2><p>Set up individual areas within this site.</p></div>{site.active===1&&<button className="primary" onClick={()=>open({type:"add-location"})}><Plus size={18}/> Add location</button>}</div>{data.locations.filter(l=>l.site_id===site.id).length?<div className="locationlist">{data.locations.filter(l=>l.site_id===site.id).map(l=><div className="locationrow" key={l.id}><div className="tileicon"><MapPin size={21}/></div><div className="locname"><b>{l.name}</b><small>{data.submissions.filter(s=>s.location_id===l.id).length} submissions · {l.active?"Active":"Archived"}</small></div>{site.active===1&&(l.active?<><button className="outline" onClick={()=>qr(site,l)}><QrCode size={18}/> QR code</button><button className="iconbtn" aria-label="Edit location" onClick={()=>open({type:"edit-location",item:l})}><Pencil size={18}/></button><button className="iconbtn danger" aria-label="Archive location" onClick={()=>open({type:"confirm",action:"archive-location",item:l})}><Trash2 size={18}/></button></>:<button className="outline" onClick={()=>act({action:"restore-location",id:l.id},"Location restored")}><RotateCcw size={16}/> Restore</button>)}</div>)}</div>:<div className="empty"><MapPin size={30}/><h3>No cleaning locations yet</h3><p>Add areas such as bathrooms, kitchens, and reception.</p></div>}</div><section className="section"><div className="sectiontitle"><h2>Site submissions</h2></div><div className="panel"><Evidence rows={data.submissions.filter(s=>s.site_id===site.id)}/></div></section>{site.active===1&&<button className="danger textbtn" onClick={()=>open({type:"confirm",action:"archive-site",item:site})}><Trash2 size={18}/> Archive site</button>}</>}
 {tab==="Submissions"&&<><div className="heading"><div><h1>Photo submissions</h1><p>Review cleaning evidence, organised by site and location.</p></div></div><div className="filters"><div className="search"><Search size={19}/><input placeholder="Search submissions" value={search} onChange={e=>setSearch(e.target.value)}/></div><select value={filter} onChange={e=>{setFilter(e.target.value);setLocFilter("all")}}><option value="all">All sites</option>{data.sites.map(s=><option value={s.id} key={s.id}>{s.name}</option>)}</select><select value={locFilter} onChange={e=>setLocFilter(e.target.value)}><option value="all">All locations</option>{data.locations.filter(l=>filter==="all"||l.site_id===filter).map(l=><option value={l.id} key={l.id}>{l.name}</option>)}</select></div><div className="panel"><div className="panelhead"><h2>{filtered.length} submissions</h2></div><Evidence rows={filtered}/></div></>}
 {tab==="QR codes"&&<><div className="heading"><div><h1>QR codes</h1><p>Print and display QR codes at sites or specific cleaning locations.</p></div></div><div className="infobox"><QrCode size={24}/><div><b>How it works</b><p>Staff scan a site QR code to upload photos for every active cleaning location in one submission. Location-specific QR codes open just that area.</p></div></div>{activeSites.length?activeSites.map(s=><section key={s.id} className="panel qrs"><div className="panelhead"><div><h2>{s.name}</h2><p>{s.address||"Site QR code"}</p></div><button className="primary" onClick={()=>qr(s)}><QrCode size={18}/> Site QR code</button></div>{activeLocs.filter(l=>l.site_id===s.id).map(l=><div className="locationrow" key={l.id}><MapPin size={19}/><div className="locname"><b>{l.name}</b></div><button className="outline" onClick={()=>qr(s,l)}><QrCode size={18}/> View QR code</button></div>)}</section>):<div className="panel empty"><QrCode size={34}/><h3>No QR codes yet</h3><p>Create a site to generate its QR code.</p><button className="primary" onClick={()=>open({type:"add-site"})}><Plus size={18}/> Add site</button></div>}</>}
 {tab==="Admins"&&<><div className="heading"><div><h1>Administrators</h1><p>Manage accounts authorised to administer Four Wings.</p></div><button className="primary" onClick={()=>open({type:"add-admin"})}><Plus size={18}/> Add admin</button></div><div className="panel"><div className="panelhead"><h2>Workspace admins</h2></div>{data.team.map(t=><div className="locationrow" key={t.email}><div className="avatar">{t.email[0].toUpperCase()}</div><div className="locname"><b>{t.email}</b><small>{t.role==="owner"?"Owner":"Administrator"}</small></div>{t.role!=="owner"&&<button className="iconbtn danger" title="Remove admin" onClick={()=>open({type:"confirm",action:"remove-admin",item:{name:t.email,email:t.email}})}><Trash2 size={18}/></button>}</div>)}</div><p className="muted">Administrators sign in with the email and password you create for them.</p></>}
 </div><footer>Four Wings Cleaning Services <span>Operations portal</span></footer></main>
 {toast&&<div className="toast"><Check size={19}/>{toast}</div>}
 {modal&&<div className="modalback" onClick={()=>{if(!busy)setModal(null)}}><div className={"modal "+(modal.type==="evidence"?"wide":"")+(modal.type==="qr"?" qrmodal":"")} onClick={e=>e.stopPropagation()}><button className="close iconbtn" aria-label="Close" onClick={()=>setModal(null)}><X size={22}/></button>
 {["add-site","edit-site","add-location","edit-location","add-admin"].includes(modal.type)&&<form onSubmit={submitModal}><h2>{modal.type.replace("-"," ").replace(/^./,(s:string)=>s.toUpperCase())}</h2><p>{modal.type.includes("site")?"Create or update a cleaning site.":modal.type.includes("location")?"Choose a name staff can easily recognise.":"Create an administrator account and share its sign-in details securely."}</p><label>{modal.type==="add-admin"?"Admin email":modal.type.includes("location")?"Location name":"Site name"}<input autoFocus required type={modal.type==="add-admin"?"email":"text"} value={name} onChange={e=>setName(e.target.value)} placeholder={modal.type==="add-admin"?"admin@example.com":modal.type.includes("location")?"e.g. Level 1 bathrooms":"e.g. Melbourne Office"}/></label>{modal.type==="add-admin"&&<><label>Full name<input required autoComplete="off" value={adminName} onChange={e=>setAdminName(e.target.value)} maxLength={120} placeholder="Administrator name"/></label><label>Password<input required type="password" autoComplete="new-password" value={adminPassword} onChange={e=>setAdminPassword(e.target.value)} minLength={12} maxLength={128} placeholder="At least 12 characters"/></label></>}{modal.type.includes("site")&&<label>Site address <span className="muted">(optional)</span><input value={address} onChange={e=>setAddress(e.target.value)} placeholder="Street address"/></label>}{err&&<div className="error">{err}</div>}<div className="modalactions"><button type="button" className="outline" onClick={()=>setModal(null)}>Cancel</button><button type="submit" className="primary" disabled={busy}>{busy?"Saving…":"Save"}</button></div></form>}
 {modal.type==="confirm"&&<><h2>{modal.action==="remove-admin"?"Remove admin":"Archive "+(modal.action.includes("site")?"site":"location")}</h2><p>{modal.item.name}: {modal.action==="remove-admin"?"this account will lose admin access.":"QR links will stop accepting submissions, but previous photos and records will be preserved. You can restore it later."}</p>{err&&<div className="error">{err}</div>}<div className="modalactions"><button className="outline" onClick={()=>setModal(null)}>Cancel</button><button className="dangerbtn" disabled={busy} onClick={()=>act({action:modal.action,id:modal.item.id,email:modal.item.email},modal.action==="remove-admin"?"Admin removed":"Archived")}>{busy?"Working…":"Confirm"}</button></div></>}
 {modal.type==="qr"&&<><h2>Cleaning QR code</h2><p>Scan to submit cleaning photos.</p><div className="printcard"><Logo/><h3>{modal.site.name}</h3><p>{modal.location?.name||"All cleaning locations"}</p><div className="qrimage" dangerouslySetInnerHTML={{__html:qrSvg(modal.url)}}/><b>Scan to submit photos</b><small>Open your phone camera and point it at the code.</small></div><div className="copyfield"><input readOnly value={modal.url} onFocus={e=>e.target.select()}/><button className="iconbtn" title="Copy link" onClick={()=>copy(modal.url)}><Copy size={18}/></button></div><div className="qr-buttons"><button className="outline" onClick={()=>download(modal.url,modal.site.name+"-"+(modal.location?.name||"site"))}><Download size={18}/> Download</button><button className="outline" onClick={printQr}><Printer size={18}/> Print</button><a className="primary" href={modal.url} target="_blank" rel="noreferrer">Open page <ArrowUpRight size={17}/></a></div></>}
 {modal.type==="evidence"&&<><h2>{modal.item.site_name}</h2><p>{modal.item.location_name}</p><div className="evidenceinfo"><div><b>Submitted by</b><span>{modal.item.cleaner}</span></div><div><b>Date & time</b><span>{fmt(modal.item.created_at)}</span></div></div>{modal.item.notes&&<div className="note"><b>Notes</b><p>{modal.item.notes}</p></div>}<div className="evidencegrid">{data.photos.filter(p=>p.submission_id===modal.item.id).map(p=><div key={p.id}><a href={photoUrl(p.id)} target="_blank" rel="noreferrer"><img src={photoUrl(p.id)} alt={p.filename}/></a><a className="textbtn" href={photoUrl(p.id)} download={p.filename}><Download size={16}/> Download photo</a></div>)}</div></>}
 </div></div>}
 </div>
}
type SelectedPhoto = {file:File;url:string};
type SubmittedReceipt = {time:number;count:number;locations:{name:string;count:number}[]};

function AreaEvidence({area,photos,disabled,onChange,onProcessing}:{
 area:CleaningArea;photos:SelectedPhoto[];disabled:boolean;
 onChange:(photos:SelectedPhoto[])=>void;onProcessing:(processing:boolean)=>void;
}){
 const library=useRef<HTMLInputElement>(null),camera=useRef<HTMLInputElement>(null),working=useRef(false);
 const [processing,setProcessing]=useState(false),[error,setError]=useState("");
 const add=async(list:FileList|null)=>{
  if(!list||working.current||disabled)return;
  const files=Array.from(list),accepted:SelectedPhoto[]=[];
  working.current=true;setProcessing(true);onProcessing(true);setError("");
  try{
   for(const file of files){
    if(photos.length+accepted.length>=MAX_PHOTOS_PER_AREA){setError("Maximum 5 photos per location.");break}
    if(!file.type.startsWith("image/")){setError("Select image files only.");continue}
    let final=file;
    try{
     const image=await createImageBitmap(file);
     const scale=Math.min(1,1600/Math.max(image.width,image.height));
     const canvas=document.createElement("canvas");
     canvas.width=Math.max(1,Math.round(image.width*scale));
     canvas.height=Math.max(1,Math.round(image.height*scale));
     canvas.getContext("2d")!.drawImage(image,0,0,canvas.width,canvas.height);
     image.close();
     const blob=await new Promise<Blob|null>(resolve=>canvas.toBlob(resolve,"image/jpeg",0.82));
     if(blob&&blob.size<file.size)final=new File([blob],file.name.replace(/\.[^.]+$/,"")+".jpg",{type:"image/jpeg"});
     else if(blob&&!PHOTO_TYPES.includes(file.type))final=new File([blob],file.name.replace(/\.[^.]+$/,"")+".jpg",{type:"image/jpeg"});
    }catch{}
    if(!final.size||final.size>MAX_PHOTO_BYTES||!PHOTO_TYPES.includes(final.type)){setError("Use JPG, PNG or WebP photos under 3 MB.");continue}
    accepted.push({file:final,url:URL.createObjectURL(final)});
   }
   onChange([...photos,...accepted]);
  }finally{working.current=false;setProcessing(false);onProcessing(false)}
 };
 const blocked=disabled||processing;
 return <section className={"area-evidence "+(photos.length?"area-ready":"")} aria-label={area.name+" photos"}>
  <div className="area-heading">
   <div className="area-heading-title">
    <span className="area-pin"><MapPin size={18}/></span>
    <div><h3>{area.name}</h3><span>{photos.length} / 5 photos</span></div>
   </div>
   <span className={"area-status "+(photos.length?"is-ready":"")}>{photos.length?<><Check size={15}/> Ready</>:"Required"}</span>
  </div>
  {photos.length>0&&<div className="selectedphotos area-photo-grid">
   {photos.map((photo,index)=><div key={photo.url}><img src={photo.url} alt={area.name+" photo "+(index+1)}/><button type="button" disabled={blocked} aria-label={"Remove photo "+(index+1)+" from "+area.name} onClick={()=>{URL.revokeObjectURL(photo.url);onChange(photos.filter(p=>p.url!==photo.url));setError("")}}><X size={16}/></button></div>)}
  </div>}
  <div className={"uploadbox area-uploadbox "+(photos.length?"compact-upload":"")}>
   {!photos.length&&<><Camera size={28}/><b>Add cleaning evidence</b><span>Take or choose 1–5 photos of this area.</span></>}
   <div className="uploadbuttons">
    <button type="button" className="primary" disabled={blocked||photos.length>=MAX_PHOTOS_PER_AREA} onClick={()=>camera.current?.click()}><Camera size={18}/> Take photo</button>
    <button type="button" className="outline" disabled={blocked||photos.length>=MAX_PHOTOS_PER_AREA} onClick={()=>library.current?.click()}><ImagePlus size={18}/> Choose photos</button>
   </div>
   <input ref={library} type="file" accept="image/*" multiple hidden aria-label={"Choose photos for "+area.name} onChange={e=>{void add(e.target.files);e.target.value=""}}/>
   <input ref={camera} type="file" accept="image/*" capture="environment" hidden aria-label={"Take photo of "+area.name} onChange={e=>{void add(e.target.files);e.target.value=""}}/>
   {processing&&<span role="status">Preparing photos…</span>}
  </div>
  {error&&<div className="area-error" role="alert"><AlertCircle size={16}/>{error}</div>}
 </section>
}

function SubmitPage({token,location}:{token:string,location:string}){
 const [data,setData]=useState<{site:Site;locations:CleaningArea[]}|null>(null),[err,setErr]=useState(""),[loading,setLoading]=useState(true),[cleaner,setCleaner]=useState(""),[notes,setNotes]=useState(""),[photosByArea,setPhotosByArea]=useState<Record<string,SelectedPhoto[]>>({}),[processingByArea,setProcessingByArea]=useState<Record<string,boolean>>({}),[busy,setBusy]=useState(false),[done,setDone]=useState<SubmittedReceipt|null>(null);
 useEffect(()=>{
  let cancelled=false;
  request(api+"?action=site&token="+encodeURIComponent(token)+"&location="+encodeURIComponent(location))
    .then(d=>{if(!cancelled)setData(d)})
    .catch(e=>{if(!cancelled)setErr(e.message)})
    .finally(()=>{if(!cancelled)setLoading(false)});
  return()=>{cancelled=true};
 },[token,location]);
 const areas=data?.locations??[];
 const ready=areas.filter(area=>(photosByArea[area.token]??[]).length>0).length;
 const photoCount=areas.reduce((n,area)=>n+(photosByArea[area.token]??[]).length,0);
 const totalBytes=areas.reduce((n,area)=>n+(photosByArea[area.token]??[]).reduce((sum,p)=>sum+p.file.size,0),0);
 const isProcessing=areas.some(area=>processingByArea[area.token]);
 const complete=areas.length>0&&ready===areas.length;
 const canSubmit=complete&&cleaner.trim().length>0&&!isProcessing&&!busy&&totalBytes<=MAX_SUBMISSION_BYTES;
 const [uploaded,setUploaded]=useState(0);
 const pendingFinal=useRef<{signature:string,body:any}|null>(null);
 const submit=async(e:React.FormEvent)=>{
  e.preventDefault();
  if(!canSubmit){setErr("Enter your name and add at least one photo for every cleaning location.");return}
  setBusy(true);setErr("");
  try{
   const signature=JSON.stringify([cleaner,notes,areas.map(a=>[a.token,(photosByArea[a.token]??[]).map(p=>p.url)])]);
   let body=pendingFinal.current?.signature===signature?pendingFinal.current.body:null;
   if(!body){
    setUploaded(0);
    const batchId=crypto.randomUUID(),uploads:string[]=[];
    for(const area of areas)for(const photo of photosByArea[area.token]??[]){
     const form=new FormData();form.append("action","stage-photo");form.append("siteToken",token);
     form.append("scope",location?"location":"site");if(location)form.append("locationToken",location);
     form.append("areaToken",area.token);form.append("batchId",batchId);form.append("photo",photo.file);
     const result=await request(api,{method:"POST",body:form});uploads.push(result.id);setUploaded(uploads.length);
    }
    body={action:"submit-evidence",siteToken:token,scope:location?"location":"site",locationToken:location,cleaner,notes,batchId,uploads};
    pendingFinal.current={signature,body};
   }
   const receipt=await request(api,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});
   pendingFinal.current=null;
   setDone(receipt);
   Object.values(photosByArea).flat().forEach(p=>URL.revokeObjectURL(p.url));
   setPhotosByArea({});setProcessingByArea({});
  }catch(e:any){if(e.message?.includes("expired")||e.message?.includes("incomplete"))pendingFinal.current=null;setErr(e.message)}
  finally{setBusy(false)}
 };
 return <div className="submit-shell">
  <header className="submit-header"><Logo/><span className="field-badge"><Camera size={17}/> Staff portal</span></header>
  <main className="submit-main">
   {loading?<div className="empty"><div className="spinner"/>Loading site…</div>:!data?<div className="submit-card empty"><AlertCircle size={38}/><h2>QR code unavailable</h2><p>{err}</p><p>Contact your Four Wings supervisor for a new code.</p></div>
   :done?<div className="submit-card success">
    <div className="successicon"><Check size={38}/></div><h1>Photos submitted!</h1><p>Your cleaning evidence has been saved successfully.</p>
    <div className="receipt"><b>{data.site.name}</b><span>{done.locations.length} {done.locations.length===1?"location":"locations"} · {done.count} {done.count===1?"photo":"photos"}</span>
     <div className="receipt-areas">{done.locations.map((area,index)=><div className="receipt-area" key={index}><span><Check size={16}/>{area.name}</span><b>{area.count} {area.count===1?"photo":"photos"}</b></div>)}</div>
     <span>{fmt(done.time)}</span>
    </div>
    <button className="primary full" onClick={()=>{setDone(null);setNotes("");setErr("")}}>Submit more photos</button>
   </div>
   :<>
    <div className="submit-title"><div className="tileicon"><Building2 size={26}/></div><div><small>CLEANING SITE</small><h1>{data.site.name}</h1><p>{data.site.address}</p></div></div>
    <div className="submit-card"><h2>Submit cleaning photos</h2><p>{location?"Record the completed cleaning work at this location.":"Add cleaning evidence for every location at this site."}</p>
     {!areas.length?<div className="error">No cleaning locations are currently set up. Contact your supervisor.</div>
     :<form onSubmit={submit}>
      <label>Your name <span className="required">*</span><input required value={cleaner} disabled={busy} onChange={e=>setCleaner(e.target.value)} placeholder="Enter your full name" maxLength={120}/></label>
      <div className="area-progress">
       <div><h3>{location?"Location evidence":"Cleaning locations"}</h3><span className="area-progress-count" aria-live="polite">{ready} of {areas.length} ready</span></div>
       <div className="area-progress-track" role="progressbar" aria-label="Completed cleaning locations" aria-valuemin={0} aria-valuemax={areas.length} aria-valuenow={ready}><div style={{width:(ready/areas.length*100)+"%"}}/></div>
       <p>At least one photo is required for each location.</p>
      </div>
      <div className="area-checklist">{areas.map(area=><AreaEvidence key={area.token} area={area} photos={photosByArea[area.token]??[]} disabled={busy} onChange={photos=>{setPhotosByArea(prev=>({...prev,[area.token]:photos}));setErr("")}} onProcessing={processing=>setProcessingByArea(prev=>({...prev,[area.token]:processing}))}/>)}</div>
      <label>Notes <span className="muted">(optional)</span><textarea rows={3} value={notes} disabled={busy} onChange={e=>setNotes(e.target.value)} maxLength={1000} placeholder="Anything your supervisor should know? These notes apply to this submission."/></label>
      {totalBytes>MAX_SUBMISSION_BYTES&&<div className="error" role="alert">The photos total more than 40 MB. Remove some photos or choose smaller images.</div>}
      {err&&<div className="error" role="alert">{err}</div>}
      <div className="submission-summary"><span>{photoCount} {photoCount===1?"photo":"photos"} selected</span><span>{complete?<><Check size={15}/> All locations ready</>:areas.length-ready+" "+(areas.length-ready===1?"location":"locations")+" remaining"}</span></div>
      <button className="primary full" type="submit" disabled={!canSubmit}><Upload size={20}/>{busy?("Uploading "+uploaded+" of "+photoCount+" photos…"):location?"Submit photos":"Submit all photos"}</button>
     </form>}
    </div>
    <div className="privacy"><ShieldCheck size={17}/> Your photos are only available to authorised administrators.</div>
   </>}
  </main><footer>Four Wings Cleaning Services</footer>
 </div>
}
