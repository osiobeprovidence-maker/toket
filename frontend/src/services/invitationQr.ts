/** QR Model 2, version 6-L, byte mode, mask 0. Supports short invitation URLs. */
export function invitationQr(text:string):boolean[][] {
  const bytes=[...new TextEncoder().encode(text)];
  if(bytes.length>134)throw new Error("Invitation link is too long for a QR code.");
  const bits:number[]=[];
  const put=(n:number,len:number)=>{for(let i=len-1;i>=0;i--)bits.push((n>>>i)&1)};
  put(4,4);put(bytes.length,8);for(const b of bytes)put(b,8);
  put(0,Math.min(4,1088-bits.length));while(bits.length%8)bits.push(0);
  const data:number[]=[];for(let i=0;i<bits.length;i+=8)data.push(bits.slice(i,i+8).reduce((a,b)=>(a<<1)|b,0));
  for(let i=0;data.length<136;i++)data.push(i%2?0x11:0xec);
  const mul=(x:number,y:number)=>{let z=0;for(let i=7;i>=0;i--){z=(z<<1)^((z>>>7)*0x11d);z^=((y>>>i)&1)*x;}return z;};
  const divisor=Array(18).fill(0) as number[];divisor[17]=1;
  let root=1;for(let i=0;i<18;i++){for(let j=0;j<18;j++){divisor[j]=mul(divisor[j],root);if(j+1<18)divisor[j]^=divisor[j+1];}root=mul(root,2);}
  const ecc=(block:number[])=>{const r=Array(18).fill(0) as number[];for(const b of block){const f=b^r.shift()!;r.push(0);for(let j=0;j<18;j++)r[j]^=mul(divisor[j],f);}return r;};
  const blocks=[data.slice(0,68),data.slice(68)],checks=blocks.map(ecc),words:number[]=[];
  for(let i=0;i<68;i++)for(const block of blocks)words.push(block[i]);
  for(let i=0;i<18;i++)for(const block of checks)words.push(block[i]);
  const n=41,m=Array.from({length:n},()=>Array<boolean>(n).fill(false)),used=Array.from({length:n},()=>Array<boolean>(n).fill(false));
  const set=(x:number,y:number,b:boolean)=>{if(x>=0&&y>=0&&x<n&&y<n){m[y][x]=b;used[y][x]=true;}};
  for(let i=0;i<n;i++){set(6,i,i%2===0);set(i,6,i%2===0);}
  for(const [cx,cy] of [[3,3],[n-4,3],[3,n-4]])for(let y=-4;y<=4;y++)for(let x=-4;x<=4;x++){
    const d=Math.max(Math.abs(x),Math.abs(y));set(cx+x,cy+y,d!==2&&d!==4);
  }
  for(let y=-2;y<=2;y++)for(let x=-2;x<=2;x++)set(34+x,34+y,Math.max(Math.abs(x),Math.abs(y))!==1);
  const f=(i:number)=>((0x77c4>>>i)&1)!==0;
  for(let i=0;i<=5;i++)set(8,i,f(i));set(8,7,f(6));set(8,8,f(7));set(7,8,f(8));
  for(let i=9;i<15;i++)set(14-i,8,f(i));
  for(let i=0;i<8;i++)set(n-1-i,8,f(i));
  for(let i=8;i<15;i++)set(8,n-15+i,f(i));set(8,n-8,true);
  let bit=0,up=true;
  for(let right=n-1;right>=1;right-=2){if(right===6)right=5;
    for(let vert=0;vert<n;vert++){const y=up?n-1-vert:vert;
      for(let j=0;j<2;j++){const x=right-j;if(used[y][x])continue;
        const value=bit<words.length*8?((words[bit>>>3]>>>(7-(bit&7)))&1)!==0:false;bit++;
        m[y][x]=value!==((x+y)%2===0);
      }
    }up=!up;
  }
  return m;
}
