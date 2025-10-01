// /lib/comfyDev.ts
import { spawn } from "child_process";
import path from "path";
import { comfyIsUp, COMFY_URL } from "./comfyHealth";

let proc: ReturnType<typeof spawn> | null = null;

export async function ensureComfyDevStarted(): Promise<void> {
  if (process.env.NODE_ENV !== "development") return;
  if (await comfyIsUp()) return;

  const cwd = path.join(process.cwd(), "ComfyUI");
  const python = process.env.COMFY_PY || "python3";
  const args = ["main.py", "--listen", "127.0.0.1", "--port", "8188", "--use-split-cross-attention", "--lowvram"];
  proc = spawn(python, args, { cwd, stdio: "inherit" });

  // Wait up to ~6s for it to come up
  for (let i = 0; i < 12; i++) {
    if (await comfyIsUp(500)) return;
    await new Promise(r => setTimeout(r, 500));
  }
  throw new Error(`Failed to auto-start ComfyUI at ${COMFY_URL}. Check terminal for errors.`);
}

export function stopComfyDev() {
  if (proc) { 
    proc.kill(); 
    proc = null; 
  }
}
