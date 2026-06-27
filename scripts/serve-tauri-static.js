const http = require("http");
const fs = require("fs");
const path = require("path");

const HOST = "127.0.0.1";
const PORT = Number(process.env.TAURI_STATIC_PORT || 4317);
const outDir = path.join(process.cwd(), "out");

const mime = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2",
  ".woff": "font/woff",
  ".txt": "text/plain; charset=utf-8",
};

function send(res, status, body, type = "text/plain; charset=utf-8") {
  res.writeHead(status, { "Content-Type": type, "Cache-Control": "no-cache" });
  res.end(body);
}

function resolveFile(urlPath) {
  const safe = decodeURIComponent(urlPath.split("?")[0]).replace(/\\/g, "/");
  let relative = safe;
  if (relative === "/" || relative === "") relative = "/entry.html";
  if (relative.endsWith("/")) relative += "index.html";
  if (!path.extname(relative)) {
    const asHtml = `${relative}.html`;
    const asIndex = path.join(relative, "index.html").replace(/\\/g, "/");
    if (fs.existsSync(path.join(outDir, asHtml.slice(1)))) relative = asHtml;
    else if (fs.existsSync(path.join(outDir, asIndex.slice(1)))) relative = asIndex;
    else relative = `${relative}.html`;
  }

  const filePath = path.normalize(path.join(outDir, relative.replace(/^\//, "")));
  if (!filePath.startsWith(outDir)) return null;
  return filePath;
}

if (!fs.existsSync(outDir)) {
  console.error("Missing out/ folder. Run: node scripts/build-tauri-frontend.js");
  process.exit(1);
}

const server = http.createServer((req, res) => {
  const filePath = resolveFile(req.url || "/");
  if (!filePath || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    const fallback = path.join(outDir, "entry.html");
    if (fs.existsSync(fallback)) {
      return send(res, 200, fs.readFileSync(fallback), mime[".html"]);
    }
    return send(res, 404, "Not found");
  }

  const ext = path.extname(filePath).toLowerCase();
  send(res, 200, fs.readFileSync(filePath), mime[ext] || "application/octet-stream");
});

server.listen(PORT, HOST, () => {
  console.log(`Serving ${outDir} at http://${HOST}:${PORT}`);
});
