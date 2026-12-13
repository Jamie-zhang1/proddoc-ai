"use client";

import { useSyncExternalStore } from "react";
import { WifiOff } from "lucide-react";

function subscribe(notify:()=>void) {
  window.addEventListener("online",notify);
  window.addEventListener("offline",notify);
  return ()=>{
    window.removeEventListener("online",notify);
    window.removeEventListener("offline",notify);
  };
}

export function OfflineIndicator() {
  const isOffline=useSyncExternalStore(subscribe,()=>!navigator.onLine,()=>false);
  if (!isOffline) return null;

  return (
    <div role="status" className="pointer-events-none fixed top-2 left-1/2 z-50 -translate-x-1/2 rounded-full border border-amber-200 bg-amber-50 px-4 py-2 text-sm font-medium text-amber-800 shadow-lg dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300">
      <div className="flex items-center gap-2">
        <WifiOff className="size-4" />
        <span>离线中，在线生成暂不可用</span>
      </div>
    </div>
  );
}
