import { useEffect, useRef, type ReactNode } from 'react';
import { X } from 'lucide-react';

const secondary='rounded-xl border border-black/15 px-3 py-2 text-sm font-semibold dark:border-white/15 disabled:opacity-40';
export function ChallengeDialog({number,title,status,children,onClose,onPrevious,onNext,onSurprise,busy,suspended=false}:{
  number:number;title:string;status:string;children:ReactNode;onClose:()=>void;
  onPrevious?:()=>void;onNext?:()=>void;onSurprise?:()=>void;busy:boolean;suspended?:boolean;
}){
  const panel=useRef<HTMLElement>(null),close=useRef<HTMLButtonElement>(null);
  const callbacks=useRef({onClose,suspended});callbacks.current={onClose,suspended};
  useEffect(()=>{
    const previous=document.activeElement as HTMLElement|null;
    close.current?.focus();
    const key=(e:KeyboardEvent)=>{
      if(callbacks.current.suspended)return;
      if(e.key==='Escape'){e.preventDefault();callbacks.current.onClose();return;}
      if(e.key!=='Tab')return;
      const items=Array.from(panel.current?.querySelectorAll<HTMLElement>('button:not(:disabled),input:not(:disabled),textarea:not(:disabled),select:not(:disabled),a[href]')||[]);
      if(!items.length)return;
      if(e.shiftKey&&document.activeElement===items[0]){e.preventDefault();items[items.length-1].focus();}
      else if(!e.shiftKey&&document.activeElement===items[items.length-1]){e.preventDefault();items[0].focus();}
    };
    document.addEventListener('keydown',key);
    return()=>{document.removeEventListener('keydown',key);previous?.focus();};
  },[]);
  return <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-3 sm:p-6" onClick={onClose}>
    <section ref={panel} role="dialog" aria-modal="true" aria-labelledby="challenge-dialog-title" onClick={e=>e.stopPropagation()}
      className="flex max-h-[90dvh] w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-black/10 bg-white text-[#101319] shadow-xl dark:border-white/10 dark:bg-[#14171e] dark:text-white">
      <header className="flex items-start justify-between gap-3 border-b border-black/10 p-4 dark:border-white/10 sm:p-5">
        <div><p className="text-xs font-semibold text-blue-600 dark:text-blue-400">Challenge #{number}</p>
          <h2 id="challenge-dialog-title" className="mt-1 text-xl font-bold">{title}</h2>
          <p className="mt-1 text-sm opacity-70">{status}</p></div>
        <button ref={close} type="button" aria-label="Close challenge" onClick={onClose} className="rounded-lg p-2 hover:bg-black/5 dark:hover:bg-white/10"><X size={20}/></button>
      </header>
      <div className="min-h-0 space-y-3 overflow-y-auto p-4 sm:p-5">{children}</div>
      <footer className="flex flex-wrap gap-2 border-t border-black/10 p-4 dark:border-white/10 sm:p-5">
        <button type="button" disabled={busy||!onPrevious} className={secondary} onClick={onPrevious}>Previous</button>
        <button type="button" disabled={busy||!onNext} className={secondary} onClick={onNext}>Next challenge</button>
        <button type="button" disabled={busy||!onSurprise} className="rounded-xl bg-blue-600 px-3 py-2 text-sm font-semibold text-white disabled:opacity-40" onClick={onSurprise}>Surprise me</button>
        <button type="button" className={secondary} onClick={onClose}>Close</button>
      </footer>
    </section>
  </div>;
}
