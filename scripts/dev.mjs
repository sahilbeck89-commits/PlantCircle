import { spawn, execSync } from "node:child_process";
import fs from "node:fs";
import net from "node:net";
import path from "node:path";
import process from "node:process";

const ROOT = process.cwd();
const API_DIR = path.join(ROOT, "apps", "api");
const WEB_DIR = path.join(ROOT, "apps", "web");
const API_ENV = path.join(API_DIR, ".env");
const WEB_ENV = path.join(WEB_DIR, ".env.local");
const WASM_SWC_DIR = path.join(WEB_DIR, "node_modules", "@next", "swc-wasm-nodejs");

const COLORS = {
  api: "\x1b[36m[api]\x1b[0m",
  web: "\x1b[32m[web]\x1b[0m",
  dev: "\x1b[33m[dev]\x1b[0m",
};

function logDev(msg) {
  console.log(`${COLORS.dev} ${msg}`);
}

function pipePrefixed(stream, prefix, target) {
  let buffer = "";
  stream.on("data", (chunk) => {
    buffer += chunk.toString();
    const lines = buffer.split(/\r?\n/);
    buffer = lines.pop() ?? "";
    for (const line of lines) {
      if (line.length > 0) {
        target.write(`${prefix} ${line}\n`);
      }
    }
  });
  stream.on("end", () => {
    if (buffer.length > 0) {
      target.write(`${prefix} ${buffer}\n`);
    }
  });
}

function isPortAvailable(port, host = "127.0.0.1") {
  return new Promise((resolve) => {
    const server = net.createServer();
    server.once("error", () => resolve(false));
    server.once("listening", () => {
      server.close(() => resolve(true));
    });
    server.listen(port, host);
  });
}

function killTree(child) {
  if (!child || !child.pid || child.killed) return;
  if (process.platform === "win32") {
    try {
      execSync(`taskkill /PID ${child.pid} /T /F`, { stdio: "ignore" });
    } catch {
      // Process already exited
    }
  } else {
    try {
      child.kill("SIGTERM");
    } catch {
      // Process already exited
    }
  }
}

async function preflight() {
  if (!fs.existsSync(API_DIR) || !fs.existsSync(WEB_DIR)) {
    console.error(`${COLORS.dev} Error: Run "npm run dev" from the PlantCircle repository root.`);
    process.exit(1);
  }

  if (!fs.existsSync(API_ENV)) {
    console.error(
      `${COLORS.dev} Missing apps/api/.env. Copy apps/api/.env.example to apps/api/.env and add your Supabase credentials.`
    );
    process.exit(1);
  }

  if (!fs.existsSync(WEB_ENV)) {
    console.error(
      `${COLORS.dev} Missing apps/web/.env.local. Configure NEXT_PUBLIC_API_URL, NEXT_PUBLIC_SUPABASE_URL, and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY.`
    );
    process.exit(1);
  }

  if (!fs.existsSync(path.join(WEB_DIR, "node_modules"))) {
    console.error(`${COLORS.dev} Missing apps/web/node_modules. Run: npm --prefix apps/web install`);
    process.exit(1);
  }

  const [apiFree, webFree] = await Promise.all([
    isPortAvailable(8000, "127.0.0.1"),
    isPortAvailable(3000, "127.0.0.1"),
  ]);

  if (!apiFree) {
    console.error(`${COLORS.dev} Port 8000 is already in use. Stop the existing backend server before running "npm run dev".`);
    process.exit(1);
  }

  if (!webFree) {
    console.error(`${COLORS.dev} Port 3000 is already in use. Stop the existing frontend server before running "npm run dev".`);
    process.exit(1);
  }
}

async function main() {
  await preflight();

  logDev("Starting PlantCircle FastAPI backend (http://127.0.0.1:8000) and Next.js frontend (http://localhost:3000)...");
  logDev("Press Ctrl+C to stop both services.");

  const apiEnv = {
    ...process.env,
    PYTHONPATH: API_DIR,
    PYTHONUNBUFFERED: "1",
  };

  const apiProc = spawn(
    "uv",
    [
      "run",
      "--no-project",
      "--with", "fastapi",
      "--with", "uvicorn",
      "--with", "pydantic-settings",
      "--with", "supabase",
      "--with", "python-multipart",
      "--with", "httpx",
      "python",
      "-m",
      "uvicorn",
      "app.main:app",
      "--host", "127.0.0.1",
      "--port", "8000",
      "--env-file", API_ENV,
    ],
    {
      cwd: ROOT,
      env: apiEnv,
      stdio: ["ignore", "pipe", "pipe"],
      shell: false,
    }
  );

  const webEnv = {
    ...process.env,
    ...(fs.existsSync(WASM_SWC_DIR) ? { NEXT_TEST_WASM_DIR: WASM_SWC_DIR } : {}),
  };

  const nextBin = path.join(WEB_DIR, "node_modules", "next", "dist", "bin", "next");
  const webProc = spawn(
    process.execPath,
    [nextBin, "dev", "--webpack", "-p", "3000"],
    {
      cwd: WEB_DIR,
      env: webEnv,
      stdio: ["ignore", "pipe", "pipe"],
      shell: false,
    }
  );

  pipePrefixed(apiProc.stdout, COLORS.api, process.stdout);
  pipePrefixed(apiProc.stderr, COLORS.api, process.stderr);
  pipePrefixed(webProc.stdout, COLORS.web, process.stdout);
  pipePrefixed(webProc.stderr, COLORS.web, process.stderr);

  let shuttingDown = false;
  function shutdown(reason, exitCode = 0) {
    if (shuttingDown) return;
    shuttingDown = true;
    logDev(reason);
    killTree(webProc);
    killTree(apiProc);
    setTimeout(() => process.exit(exitCode), 250);
  }

  process.on("SIGINT", () => shutdown("Received Ctrl+C. Stopping backend and frontend...", 0));
  process.on("SIGTERM", () => shutdown("Received SIGTERM. Stopping backend and frontend...", 0));

  apiProc.on("error", (err) => {
    console.error(`${COLORS.api} Failed to start: ${err.message}`);
    shutdown("Stopping remaining services...", 1);
  });

  webProc.on("error", (err) => {
    console.error(`${COLORS.web} Failed to start: ${err.message}`);
    shutdown("Stopping remaining services...", 1);
  });

  apiProc.on("exit", (code) => {
    if (!shuttingDown) {
      shutdown(`Backend exited unexpectedly (code ${code ?? "null"}). Stopping frontend...`, code ?? 1);
    }
  });

  webProc.on("exit", (code) => {
    if (!shuttingDown) {
      shutdown(`Frontend exited unexpectedly (code ${code ?? "null"}). Stopping backend...`, code ?? 1);
    }
  });
}

main();
