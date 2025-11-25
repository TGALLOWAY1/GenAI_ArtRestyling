"use client";

import { ToasterContainer, ToastItem } from "./toast";
import { useToast } from "./use-toast";

export default function Toaster() {
  const { toasts, dismiss } = useToast();
  if (!toasts || toasts.length === 0) return null;
  return (
    <ToasterContainer>
      {toasts.map((t) => (
        <ToastItem key={t.id} t={t} onClose={dismiss} />
      ))}
    </ToasterContainer>
  );
}


