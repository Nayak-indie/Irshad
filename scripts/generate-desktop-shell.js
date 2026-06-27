const fs = require("fs");
const path = require("path");

const root = process.cwd();
const outDir = path.join(root, "desktop-dist");
const mode = process.argv.includes("--dev") ? "dev" : "prod";

function readEnvValue(name) {
  if (process.env[name]) return process.env[name].trim();
  const envPath = path.join(root, ".env");
  if (!fs.existsSync(envPath)) return "";
  const content = fs.readFileSync(envPath, "utf-8");
  const match = content.match(new RegExp(`^${name}=["']?([^"'\\r\\n]+)["']?`, "m"));
  return match ? match[1].trim() : "";
}

const DEFAULT_DESKTOP_APP_URL = "https://irshad-tau.vercel.app";

function isLocalUrl(url) {
  return /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(url) || url.includes("localhost");
}

function resolveAppUrl() {
  if (mode === "dev") {
    return (process.env.TAURI_DEV_URL || "http://127.0.0.1:3000").replace(/\/$/, "");
  }

  const desktopUrl =
    process.env.DESKTOP_APP_URL ||
    readEnvValue("DESKTOP_APP_URL") ||
    readEnvValue("NEXT_PUBLIC_DESKTOP_APP_URL") ||
    process.env.NEXT_PUBLIC_DESKTOP_APP_URL ||
    "";

  const webUrl = readEnvValue("NEXT_PUBLIC_APP_URL") || process.env.NEXT_PUBLIC_APP_URL || "";
  const candidate = (desktopUrl || webUrl || DEFAULT_DESKTOP_APP_URL).replace(/\/$/, "");

  if (isLocalUrl(candidate) && process.env.DESKTOP_ALLOW_LOCALHOST !== "1") {
    console.warn(
      [
        `Desktop shell: ignoring local URL (${candidate}) for production bundle.`,
        `Using ${DEFAULT_DESKTOP_APP_URL} instead.`,
        "Set DESKTOP_APP_URL for a custom production target, or npm run desktop:shell:dev for local.",
      ].join(" "),
    );
    return DEFAULT_DESKTOP_APP_URL;
  }

  return candidate;
}

function shellEntryUrl(baseUrl) {
  const url = new URL(baseUrl);
  if (url.pathname === "/" || url.pathname === "") {
    url.pathname = "/entry";
  }
  return url.toString().replace(/\/$/, "");
}

const appUrl = shellEntryUrl(resolveAppUrl());
fs.mkdirSync(outDir, { recursive: true });

const html = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>Irshad</title>
    <style>
      html, body {
        margin: 0;
        width: 100%;
        height: 100%;
        background: #090b10;
        color: rgba(255, 255, 255, 0.82);
        font-family: "Segoe UI", Inter, system-ui, sans-serif;
      }
      .screen {
        position: fixed;
        inset: 0;
        display: grid;
        place-items: center;
        padding: 24px;
        background:
          radial-gradient(circle at 20% 20%, rgba(88, 101, 242, 0.18), transparent 28%),
          radial-gradient(circle at 80% 25%, rgba(0, 194, 255, 0.12), transparent 22%),
          linear-gradient(180deg, #090b10 0%, #0b0d12 100%);
      }
      .card {
        width: min(560px, 100%);
        padding: 28px;
        border-radius: 24px;
        background: rgba(255, 255, 255, 0.04);
        border: 1px solid rgba(255, 255, 255, 0.08);
        box-shadow: 0 24px 80px rgba(0, 0, 0, 0.45);
        text-align: center;
      }
      h1 {
        margin: 0 0 10px;
        font-size: 24px;
        color: #fff;
      }
      p {
        margin: 0 0 12px;
        line-height: 1.6;
        color: rgba(255, 255, 255, 0.72);
      }
      code {
        color: #a5b4fc;
        word-break: break-all;
      }
      button {
        margin-top: 8px;
        border: 0;
        border-radius: 999px;
        padding: 10px 18px;
        background: linear-gradient(135deg, #5865f2, #00c2ff);
        color: white;
        font-weight: 600;
        cursor: pointer;
      }
      button:hover {
        filter: brightness(1.05);
      }
      .hidden {
        display: none;
      }
    </style>
  </head>
  <body>
    <div id="loading" class="screen">
      <div class="card">
        <h1>Launching Irshad</h1>
        <p>Connecting to <code>${appUrl}</code></p>
      </div>
    </div>
    <div id="error" class="screen hidden">
      <div class="card">
        <h1>Can't reach Irshad</h1>
        <p id="error-text">The app server did not respond.</p>
        <p><code>${appUrl}</code></p>
        <button type="button" id="retry">Try again</button>
      </div>
    </div>
    <script>
      const APP_URL = ${JSON.stringify(appUrl)};
      const loading = document.getElementById("loading");
      const error = document.getElementById("error");
      const errorText = document.getElementById("error-text");
      const retry = document.getElementById("retry");
      let navigated = false;

      function showError(message) {
        loading.classList.add("hidden");
        error.classList.remove("hidden");
        errorText.textContent = message;
      }

      function go() {
        navigated = true;
        window.location.replace(APP_URL);
      }

      retry.addEventListener("click", () => {
        error.classList.add("hidden");
        loading.classList.remove("hidden");
        navigated = false;
        go();
      });

      go();

      window.setTimeout(() => {
        if (!navigated) return;
        showError(
          ${JSON.stringify(
            mode === "dev"
              ? "Start the web app first: npm run dev (or npm run tauri:dev). Then click Try again."
              : "Check your internet connection and that the deployed app URL is online.",
          )}
        );
      }, 12000);
    </script>
  </body>
</html>`;

fs.writeFileSync(path.join(outDir, "index.html"), html);
console.log(`desktop shell (${mode}) -> ${appUrl}`);
console.log(`wrote ${path.join(outDir, "index.html")}`);
