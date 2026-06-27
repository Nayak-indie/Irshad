const fs = require("fs");
const path = require("path");
const { execSync } = require("child_process");

const root = process.cwd();
const appDir = path.join(root, "src", "app");
const apiDir = path.join(appDir, "api");
const apiBackup = path.join(root, ".tauri-build-backup", "api");
const middlewareFile = path.join(root, "src", "middleware.ts");
const middlewareBackup = path.join(root, ".tauri-build-backup", "middleware.ts");

function rimraf(target) {
  if (!fs.existsSync(target)) return;
  fs.rmSync(target, { recursive: true, force: true, maxRetries: 3, retryDelay: 200 });
}

function stashForStaticExport() {
  rimraf(path.join(root, ".tauri-build-backup"));
  fs.mkdirSync(path.join(root, ".tauri-build-backup"), { recursive: true });

  if (fs.existsSync(apiDir)) {
    fs.cpSync(apiDir, apiBackup, { recursive: true });
    rimraf(apiDir);
  }

  if (fs.existsSync(middlewareFile)) {
    fs.cpSync(middlewareFile, middlewareBackup);
    rimraf(middlewareFile);
  }
}

function restoreStash() {
  if (fs.existsSync(apiBackup)) {
    rimraf(apiDir);
    fs.cpSync(apiBackup, apiDir, { recursive: true });
  }

  if (fs.existsSync(middlewareBackup)) {
    fs.cpSync(middlewareBackup, middlewareFile);
  }

  rimraf(path.join(root, ".tauri-build-backup"));
}

function main() {
  stashForStaticExport();
  try {
    execSync("npx next build", {
      cwd: root,
      stdio: "inherit",
      env: {
        ...process.env,
        TAURI_BUILD: "1",
        NODE_ENV: "production",
      },
    });
    console.log("Tauri frontend written to out/");
  } finally {
    restoreStash();
  }
}

main();
