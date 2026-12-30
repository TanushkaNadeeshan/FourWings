// QR Model 2, version 8-L, byte mode, mask 0. Encodes up to 192 UTF-8 bytes.
export function qrMatrix(value:string):boolean[][] {
 const bytes=new TextEncoder().encode(value); if(bytes.length>192)throw Error("QR link is too long.");
 const bits:number[]=[];const append=(n:number,w:number)=>{for(let i=w-1;i>=0;i--)bits.push((n>>>i)&1)};
 append(4,4);append(bytes.length,8);for(const b of bytes)append(b,8);
 for(let i=0;i<Math.min(4,194*8-bits.length);i++)bits.push(0);
 while(bits.length%8)bits.push(0);
 let pad=0;while(bits.length<194*8)append(pad++%2===0?236:17,8);
 const data:number[]=[];for(let i=0;i<bits.length;i+=8)data.push(bits.slice(i,i+8).reduce((a,b)=>a*2+b,0));
 const mul=(a:number,b:number)=>{let z=0;for(let i=7;i>=0;i--){z=(z<<1)^((z>>>7)*0x11d);z^=((b>>>i)&1)*a}return z};
 const divisor=new Array(24).fill(0);divisor[23]=1;let root=1;
 for(let i=0;i<24;i++){for(let j=0;j<24;j++){divisor[j]=mul(divisor[j],root);if(j+1<24)divisor[j]^=divisor[j+1]}root=mul(root,2)}
 const blocks=[data.slice(0,97),data.slice(97)],ecc=blocks.map(block=>{const r=new Array(24).fill(0);for(const b of block){const factor=b^r.shift()!;r.push(0);for(let i=0;i<24;i++)r[i]^=mul(divisor[i],factor)}return r});
 const cw:number[]=[];for(let i=0;i<97;i++)for(const b of blocks)cw.push(b[i]);for(let i=0;i<24;i++)for(const b of ecc)cw.push(b[i]);
 const n=49,m=Array.from({length:n},()=>Array(n).fill(false)),fixed=Array.from({length:n},()=>Array(n).fill(false));
 const set=(x:number,y:number,on:boolean)=>{if(x>=0&&x<n&&y>=0&&y<n){m[y][x]=on;fixed[y][x]=true}};
 for(let i=0;i<n;i++){set(6,i,i%2===0);set(i,6,i%2===0)}
 for(const [x,y] of [[3,3],[n-4,3],[3,n-4]])for(let dy=-4;dy<=4;dy++)for(let dx=-4;dx<=4;dx++){const d=Math.max(Math.abs(dx),Math.abs(dy));set(x+dx,y+dy,d!==2&&d!==4)}
 for(const x of [6,24,42])for(const y of [6,24,42]){if((x===6&&y===6)||(x===6&&y===42)||(x===42&&y===6))continue;for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++)set(x+dx,y+dy,Math.max(Math.abs(dx),Math.abs(dy))!==1)}
 const format=0x77c4,bit=(v:number,i:number)=>((v>>>i)&1)!==0;
 for(let i=0;i<6;i++)set(8,i,bit(format,i));set(8,7,bit(format,6));set(8,8,bit(format,7));set(7,8,bit(format,8));for(let i=9;i<15;i++)set(14-i,8,bit(format,i));
 for(let i=0;i<8;i++)set(n-1-i,8,bit(format,i));for(let i=8;i<15;i++)set(8,n-15+i,bit(format,i));set(8,n-8,true);
 let rem=8;for(let i=0;i<12;i++)rem=(rem<<1)^((rem>>>11)*0x1f25);const version=(8<<12)|rem;
 for(let i=0;i<18;i++){const a=n-11+i%3,b=Math.floor(i/3);set(a,b,bit(version,i));set(b,a,bit(version,i))}
 let k=0;for(let right=n-1;right>=1;right-=2){if(right===6)right=5;for(let v=0;v<n;v++){const up=((right+1)&2)===0,y=up?n-1-v:v;for(let j=0;j<2;j++){const x=right-j;if(!fixed[y][x]){let on=k<cw.length*8?bit(cw[k>>>3],7-(k&7)):false;k++;if((x+y)%2===0)on=!on;m[y][x]=on}}}}
 return m;
}
export function qrSvg(value:string){const m=qrMatrix(value);const paths=m.flatMap((row,y)=>row.map((on,x)=>on?`M${x+4},${y+4}h1v1h-1z`:"")).join("");return `<svg xmlns="http://www.w3.org/2000/svg" width="570" height="570" viewBox="0 0 57 57" shape-rendering="crispEdges"><rect width="57" height="57" fill="white"/><path d="${paths}" fill="#000"/></svg>`;}
