import { useEffect, useRef, useState } from 'react';
import { MapPin, Minus, Plus } from 'lucide-react';

type Pin={id:string;name:string;lat:number;lon:number;stale?:boolean};
const size=256;
function project(lat:number,lon:number,z:number){
  const scale=size*2**z,s=Math.sin(Math.max(-85,Math.min(85,lat))*Math.PI/180);
  return {x:(lon+180)/360*scale,y:(0.5-Math.log((1+s)/(1-s))/(4*Math.PI))*scale};
}
export function GroupMap({pins,center,onSelect}:{pins:Pin[];center:{lat:number;lon:number};onSelect:(p:Pin)=>void}){
  const [zoom,setZoom]=useState(14),[origin,setOrigin]=useState(()=>project(center.lat,center.lon,14));
  const [dimensions,setDimensions]=useState({width:320,height:256});
  const box=useRef<HTMLDivElement>(null),drag=useRef<{x:number;y:number;ox:number;oy:number}|null>(null);
  useEffect(()=>{setOrigin(project(center.lat,center.lon,zoom))},[center.lat,center.lon,zoom]);
  useEffect(()=>{if(!box.current)return;const observer=new ResizeObserver(([entry])=>setDimensions({width:entry.contentRect.width,height:entry.contentRect.height}));observer.observe(box.current);return()=>observer.disconnect()},[]);
  function changeZoom(delta:number){const next=Math.max(3,Math.min(18,zoom+delta));setOrigin(p=>({x:p.x*2**(next-zoom),y:p.y*2**(next-zoom)}));setZoom(next)}
  const left=origin.x-dimensions.width/2,top=origin.y-dimensions.height/2;
  const tiles=[];
  for(let x=Math.floor(left/size);x<=Math.floor((left+dimensions.width)/size);x++)
    for(let y=Math.floor(top/size);y<=Math.floor((top+dimensions.height)/size);y++){
      if(y<0||y>=2**zoom)continue;
      const wrapped=((x%2**zoom)+2**zoom)%2**zoom;
      tiles.push(<img key={x+':'+y} draggable={false} alt="" src={`https://tile.openstreetmap.org/${zoom}/${wrapped}/${y}.png`} className="pointer-events-none absolute h-64 w-64 max-w-none select-none" style={{left:x*size-left,top:y*size-top}}/>);
    }
  return <div ref={box} className="relative h-72 w-full touch-none overflow-hidden rounded-xl bg-slate-200" aria-label="Group map"
    onPointerDown={e=>{if((e.target as HTMLElement).closest('button,a'))return;drag.current={x:e.clientX,y:e.clientY,ox:origin.x,oy:origin.y};e.currentTarget.setPointerCapture(e.pointerId)}}
    onPointerMove={e=>{const d=drag.current;if(d)setOrigin({x:d.ox+d.x-e.clientX,y:d.oy+d.y-e.clientY})}}
    onPointerUp={()=>{drag.current=null}} onPointerCancel={()=>{drag.current=null}}>
    {tiles}
    {pins.map(p=>{const pos=project(p.lat,p.lon,zoom);return <button key={p.id} title={p.name+(p.stale?' · Last shared':'')} aria-label={p.name} onClick={()=>onSelect(p)} className={'absolute -translate-x-1/2 -translate-y-full rounded-full p-1.5 text-white shadow '+(p.stale?'bg-slate-500':'bg-blue-600')} style={{left:pos.x-left,top:pos.y-top}}><MapPin size={18}/></button>})}
    <div className="absolute right-2 top-2 flex flex-col rounded-lg bg-white text-slate-800 shadow"><button aria-label="Zoom in" onClick={()=>changeZoom(1)} className="p-2"><Plus size={16}/></button><button aria-label="Zoom out" onClick={()=>changeZoom(-1)} className="p-2"><Minus size={16}/></button></div>
    <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer" className="absolute bottom-0 right-0 bg-white/90 px-1 text-[10px] text-slate-700">© OpenStreetMap contributors</a>
  </div>;
}
