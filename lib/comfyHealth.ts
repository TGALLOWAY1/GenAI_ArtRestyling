// /lib/comfyHealth.ts
export const COMFY_URL = process.env.COMFY_URL || "http://127.0.0.1:8188";

const PROBES = ["/system_stats", "/queue/status", "/"];

export async function comfyIsUp(timeoutMs = 1500): Promise<boolean> {
  const ac = new AbortController();
  const t = setTimeout(() => ac.abort(), timeoutMs);
  try {
    for (const path of PROBES) {
      try {
        const res = await fetch(`${COMFY_URL}${path}`, { signal: ac.signal, cache: "no-store" });
        if (res.ok) return true;
      } catch {}
    }
    return false;
  } finally {
    clearTimeout(t);
  }
}

export async function assertComfyUp(): Promise<void> {
  const up = await comfyIsUp();
  if (!up) {
    throw new Error(
      `ComfyUI is not reachable at ${COMFY_URL}.` +
      `\n• Verify the server is running and listening on 127.0.0.1:8188` +
      `\n• Try: curl -s ${COMFY_URL} | head -c 80` +
      `\n• Or start it: npm run dev:comfy (see scripts below)` +
      `\n• If running on a different host/port, update COMFY_URL in .env.local`
    );
  }
}
