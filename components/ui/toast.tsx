"use client";

import { Toast } from "./use-toast";

export function ToastItem({ t, onClose }: { t: Toast; onClose: (id: string) => void }) {
  const color = t.variant === "destructive" ? "bg-red-600" :
                t.variant === "success" ? "bg-green-600" :
                t.variant === "warning" ? "bg-yellow-600" :
                t.variant === "info" ? "bg-blue-600" : "bg-gray-800";
  return (
    <div className={`pointer-events-auto w-80 text-white ${color} shadow-lg rounded-md p-3 flex items-start gap-2`}
      role="status" aria-live="polite">
      <div className="flex-1">
        {t.title && <div className="text-sm font-semibold">{t.title}</div>}
        {t.description && <div className="text-xs opacity-90 mt-0.5">{t.description}</div>}
      </div>
      <button
        className="text-white/80 hover:text-white text-sm"
        onClick={() => onClose(t.id)}
        aria-label="Dismiss"
      >
        ✕
      </button>
    </div>
  );
}

export function ToasterContainer({ children }: { children: React.ReactNode }) {
  return (
    <div className="fixed z-[100] inset-0 pointer-events-none">
      <div className="absolute bottom-4 right-4 flex flex-col gap-2 items-end">
        {children}
      </div>
    </div>
  );
}


