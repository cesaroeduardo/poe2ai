// Starts Electron against the Vite dev server so the window runs the current
// source (HMR) instead of the stale, gitignored dist-renderer build.
const { spawn } = require("node:child_process");
const electron = require("electron");

const child = spawn(electron, ["."], {
  stdio: "inherit",
  env: { ...process.env, VITE_DEV_SERVER_URL: process.env.VITE_DEV_SERVER_URL || "http://localhost:5175" }
});
child.on("exit", (code) => process.exit(code ?? 0));
