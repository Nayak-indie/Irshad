const { spawn, execSync } = require("child_process");
const http = require("http");
const path = require("path");

const root = process.cwd();
const PORT = Number(process.env.TAURI_STATIC_PORT || 4317);
const HEALTH_URL = `http://127.0.0.1:${PORT}/entry.html`;

function run(command, args) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, {
      cwd: root,
      stdio: "inherit",
      shell: true,
      env: process.env,
    });
    child.on("exit", (code) => (code === 0 ? resolve() : reject(new Error(`${command} exited ${code}`))));
  });
}

function killStaleDesktopProcess() {
  if (process.platform !== "win32") return;
  try {
    execSync("taskkill /F /IM irshad.exe /T 2>nul", { stdio: "ignore" });
  } catch {
    // not running
  }
}

function freeStaticPort() {
  if (process.platform !== "win32") return;
  try {
    execSync(
      `powershell -NoProfile -Command "Get-NetTCPConnection -LocalPort ${PORT} -ErrorAction SilentlyContinue | ForEach-Object { Stop-Process -Id $_.OwningProcess -Force -ErrorAction SilentlyContinue }"`,
      { stdio: "ignore" },
    );
  } catch {
    // ignore
  }
}

/** Old window-state cached frameless mode — removes it so native title bar returns. */
function clearCachedWindowState() {
  const appData = process.env.APPDATA;
  if (!appData) return;
  const stateDir = path.join(appData, "com.irshad.desktop");
  const stateFile = path.join(stateDir, ".window-state.json");
  try {
    if (require("fs").existsSync(stateFile)) {
      require("fs").unlinkSync(stateFile);
      console.log("Cleared cached window state (restores min/max/close buttons).");
    }
  } catch {
    // ignore
  }
}

function waitForHealth(timeoutMs = 90_000) {
  return new Promise((resolve, reject) => {
    const started = Date.now();

    const tick = () => {
      const req = http.get(HEALTH_URL, (res) => {
        res.resume();
        if (res.statusCode && res.statusCode >= 200 && res.statusCode < 400) {
          resolve();
          return;
        }
        retry();
      });
      req.on("error", retry);
      req.setTimeout(4000, () => {
        req.destroy();
        retry();
      });
    };

    const retry = () => {
      if (Date.now() - started > timeoutMs) {
        reject(new Error(`Desktop static server did not start at ${HEALTH_URL}`));
        return;
      }
      setTimeout(tick, 400);
    };

    tick();
  });
}

async function main() {
  killStaleDesktopProcess();
  freeStaticPort();
  clearCachedWindowState();

  console.log("Building desktop frontend (static export)…");
  execSync("node scripts/build-tauri-frontend.js", { cwd: root, stdio: "inherit" });

  console.log(`Launching Tauri — static UI at ${HEALTH_URL}`);
  console.log("(Uses native Windows min / max / close buttons.)");

  const tauri = spawn("npx", ["tauri", "dev"], {
    cwd: root,
    stdio: "inherit",
    shell: true,
    env: { ...process.env, TAURI_STATIC_PORT: String(PORT) },
  });

  // Give beforeDevCommand a moment to start the static server, then verify it.
  setTimeout(() => {
    waitForHealth().then(
      () => console.log("Desktop static server is ready."),
      (error) => console.error(error.message),
    );
  }, 1500);

  tauri.on("exit", (code) => process.exit(code ?? 0));
}

main().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
