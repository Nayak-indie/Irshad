/**
 * Starts Next.js and waits until it responds before Tauri opens the webview.
 * Used as tauri.conf.json `beforeDevCommand` so "localhost not responding" is avoided.
 */
import { spawn } from "node:child_process";
import http from "node:http";
import { fileURLToPath } from "node:url";
import path from "node:path";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const devUrl = process.env.TAURI_DEV_URL || "http://127.0.0.1:3000";
const maxWaitMs = Number(process.env.TAURI_DEV_WAIT_MS || 120_000);
const pollMs = 500;

function ping(url) {
  return new Promise((resolve, reject) => {
    const req = http.get(url, (res) => {
      res.resume();
      resolve(res.statusCode ?? 0);
    });
    req.on("error", reject);
    req.setTimeout(4000, () => {
      req.destroy();
      reject(new Error("timeout"));
    });
  });
}

async function waitForServer() {
  const started = Date.now();
  while (Date.now() - started < maxWaitMs) {
    try {
      const code = await ping(devUrl);
      if (code > 0 && code < 500) {
        console.log(`[dev-for-tauri] Next.js is ready at ${devUrl} (HTTP ${code})`);
        return;
      }
    } catch {
      // keep polling
    }
    await new Promise((r) => setTimeout(r, pollMs));
  }
  console.error(`[dev-for-tauri] Timed out waiting for ${devUrl} after ${maxWaitMs}ms`);
  process.exit(1);
}

const npmCmd = process.platform === "win32" ? "npm.cmd" : "npm";
const child = spawn(npmCmd, ["run", "dev"], {
  cwd: root,
  stdio: "inherit",
  env: { ...process.env, PORT: "3000" },
});

child.on("error", (error) => {
  console.error("[dev-for-tauri] Failed to start Next.js:", error);
  process.exit(1);
});

child.on("exit", (code) => {
  process.exit(code ?? 0);
});

void waitForServer();
