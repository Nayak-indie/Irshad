const { spawn } = require("child_process");
const path = require("path");

const root = process.cwd();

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

async function main() {
  await run("node", ["scripts/build-tauri-frontend.js"]);
  await run("node", ["scripts/serve-tauri-static.js"]);
}

main().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
