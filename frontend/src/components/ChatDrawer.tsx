import { useEffect, type ReactNode } from 'react';

export function ChatDrawer({onClose,labelledBy,animated=false,children}:{onClose:()=>void;labelledBy:string;animated?:boolean;children:ReactNode}) {
  useEffect(()=>{
    if(!animated)return;
    const key=(e:KeyboardEvent)=>{if(e.key==='Escape')onClose();};
    document.addEventListener('keydown',key);
    return()=>document.removeEventListener('keydown',key);
  },[animated,onClose]);
  return <div className="fixed inset-0 z-50 bg-black/45 md:flex md:justify-end" onClick={onClose}>
    <section role="dialog" aria-modal="true" aria-labelledby={labelledBy} onClick={e=>e.stopPropagation()}
      className={'absolute inset-x-0 bottom-0 top-0 flex h-full flex-col overflow-hidden bg-white p-4 dark:bg-[#111318] sm:p-5 md:static md:w-[min(100%,440px)] md:border-l md:border-black/10 md:p-6 md:shadow-2xl md:dark:border-white/10'+(animated?' chat-drawer-enter':'')}>
      {children}
    </section>
  </div>;
}
