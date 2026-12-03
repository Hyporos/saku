// Talk to the Sparked Host panel from the PC (its Pterodactyl client API).
// Needs SPARKED_API_KEY (panel, API Credentials) and SPARKED_SERVER_ID in the repo root .env (git-ignored).
//
//   node scripts/panel.mjs servers                 list servers the key can see, with their ids
//   node scripts/panel.mjs status                  state, memory, cpu, uptime
//   node scripts/panel.mjs power restart           start | stop | restart | kill
//   node scripts/panel.mjs logs [seconds]          recent console, then live lines for N seconds (default 20)
//   node scripts/panel.mjs cmd "<text>"            send a line to the console
//   node scripts/panel.mjs vars                    startup variables (secret-looking values hidden)
//   node scripts/panel.mjs setvar KEY VALUE        change a startup variable
//   node scripts/panel.mjs ls [dir]                list files
//   node scripts/panel.mjs cat <file>              print a file (never an .env)
//   node scripts/panel.mjs reinstall               run the install again (pulls from GitHub on this panel)

import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

const PANEL_URL = "https://control.sparkedhost.us";
const SECRET_NAME = /KEY|TOKEN|SECRET|PASS|URI|AUTH/i;

function loadEnv() {
  const path = fileURLToPath(new URL("../.env", import.meta.url));
  let text = "";
  try {
    text = readFileSync(path, "utf8");
  } catch {
    return;
  }
  for (const line of text.split(/\r?\n/)) {
    const match = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (match && !process.env[match[1]]) process.env[match[1]] = match[2].replace(/^["']|["']$/g, "");
  }
}

loadEnv();
const KEY = process.env.SPARKED_API_KEY;
const SERVER = process.env.SPARKED_SERVER_ID;

async function api(method, path, body) {
  const res = await fetch(`${PANEL_URL}/api/client${path}`, {
    method,
    headers: { Authorization: `Bearer ${KEY}`, Accept: "application/json", "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (res.status === 204) return null;
  const text = await res.text();
  if (!res.ok) throw new Error(`${method} ${path}: ${res.status} ${text.slice(0, 300)}`);
  return text ? JSON.parse(text) : null;
}

const server = (path = "") => {
  if (!SERVER) throw new Error("Set SPARKED_SERVER_ID in the root .env (run `servers` to find it).");
  return `/servers/${SERVER}${path}`;
};

const strip = (line) => line.replace(/\u001b\[[0-9;?]*[A-Za-z]/g, "");

// ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯ //

async function logs(seconds) {
  const { data } = await api("GET", server("/websocket"));
  const socket = new WebSocket(data.socket, { headers: { Origin: PANEL_URL } });
  await new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      socket.close();
      resolve();
    }, seconds * 1000);
    socket.addEventListener("open", () => socket.send(JSON.stringify({ event: "auth", args: [data.token] })));
    socket.addEventListener("message", (msg) => {
      const { event, args } = JSON.parse(msg.data);
      if (event === "auth success") socket.send(JSON.stringify({ event: "send logs", args: [null] }));
      else if (event === "console output" || event === "install output") console.log(strip(args[0]));
      else if (event === "status") console.log(`[status] ${args[0]}`);
      else if (event === "jwt error" || event === "daemon error") console.log(`[${event}] ${args?.[0] ?? ""}`);
    });
    socket.addEventListener("error", (err) => {
      clearTimeout(timer);
      reject(new Error(`console socket: ${err.message ?? "error"}`));
    });
  });
}

const commands = {
  async servers() {
    const { data } = await api("GET", "");
    for (const { attributes: s } of data) console.log(`${s.identifier}  ${s.name}`);
  },
  async address() {
    const { attributes: s } = await api("GET", server());
    for (const { attributes: a } of s.relationships?.allocations?.data ?? []) {
      console.log(`${a.ip}${a.ip_alias ? ` (alias ${a.ip_alias})` : ""}:${a.port}${a.is_default ? "  (primary)" : ""}`);
    }
  },
  async status() {
    const { attributes: a } = await api("GET", server("/resources"));
    const r = a.resources;
    console.log(`state ${a.current_state}, memory ${(r.memory_bytes / 2 ** 20).toFixed(0)} MB, cpu ${r.cpu_absolute.toFixed(1)}%, up ${(r.uptime / 60000).toFixed(0)} min`);
  },
  async power(signal) {
    if (!["start", "stop", "restart", "kill"].includes(signal)) throw new Error("power takes start, stop, restart or kill");
    await api("POST", server("/power"), { signal });
    console.log(`sent ${signal}`);
  },
  logs: (seconds = "20") => logs(Number(seconds)),
  async cmd(...words) {
    await api("POST", server("/command"), { command: words.join(" ") });
    console.log("sent");
  },
  async vars() {
    const { data } = await api("GET", server("/startup"));
    for (const { attributes: v } of data) {
      const value = SECRET_NAME.test(v.env_variable) && v.server_value ? "(set, hidden)" : JSON.stringify(v.server_value);
      console.log(`${v.env_variable} = ${value}${v.is_editable ? "" : "  (read-only)"}  ${v.name}`);
    }
  },
  async setvar(key, ...value) {
    await api("PUT", server("/startup/variable"), { key, value: value.join(" ") });
    console.log(`${key} updated`);
  },
  async ls(dir = "/") {
    const { data } = await api("GET", server(`/files/list?directory=${encodeURIComponent(dir)}`));
    for (const { attributes: f } of data) console.log(`${f.is_file ? " " : "d"} ${f.name}`);
  },
  async cat(file) {
    if (/(^|\/)\.env/.test(file)) throw new Error("env files are not printed");
    const res = await fetch(`${PANEL_URL}/api/client${server(`/files/contents?file=${encodeURIComponent(file)}`)}`, {
      headers: { Authorization: `Bearer ${KEY}`, Accept: "application/json" },
    });
    if (!res.ok) throw new Error(`${file}: ${res.status}`);
    console.log(await res.text());
  },
  async reinstall() {
    await api("POST", server("/settings/reinstall"));
    console.log("reinstall started; watch it with `logs 120`");
  },
};

const [name, ...args] = process.argv.slice(2);
if (!commands[name]) {
  console.log(`Commands: ${Object.keys(commands).join(", ")}`);
  process.exit(1);
}
if (!KEY) {
  console.error("Set SPARKED_API_KEY in the repo root .env (panel, API Credentials).");
  process.exit(1);
}
try {
  await commands[name](...args);
} catch (err) {
  console.error(`Error - ${err.message}`);
  process.exit(1);
}
