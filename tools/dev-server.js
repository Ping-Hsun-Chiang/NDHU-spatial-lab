#!/usr/bin/env node
/*
 * Local preview server with live reload.
 * Serves the site from the repository root and refreshes the browser
 * whenever a file changes. No dependencies required.
 *
 * Usage: node tools/dev-server.js [port]
 */
"use strict";

const http = require("http");
const fs = require("fs");
const path = require("path");

const ROOT = path.resolve(__dirname, "..");
const PORT = Number(process.argv[2] || process.env.PORT || 8000);
const HOST = "127.0.0.1";
const IGNORED = [".git", "node_modules", "tools"];

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".ico": "image/x-icon",
  ".pdf": "application/pdf",
  ".txt": "text/plain; charset=utf-8",
  ".md": "text/plain; charset=utf-8"
};

const RELOAD_SNIPPET =
  "<script>(function(){var es=new EventSource('/__livereload');" +
  "es.onmessage=function(e){if(e.data==='reload')location.reload();};})();</script>";

const clients = new Set();

function timestamp() {
  return new Date().toLocaleTimeString("en-GB");
}

function send(res, status, body, type) {
  res.writeHead(status, { "Content-Type": type || "text/plain; charset=utf-8", "Cache-Control": "no-store" });
  res.end(body);
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);

  if (url.pathname === "/__livereload") {
    res.writeHead(200, { "Content-Type": "text/event-stream", "Cache-Control": "no-store", Connection: "keep-alive" });
    res.write("retry: 1000\n\n");
    clients.add(res);
    req.on("close", () => clients.delete(res));
    return;
  }

  let filePath = path.join(ROOT, decodeURIComponent(url.pathname));
  if (!filePath.startsWith(ROOT)) return send(res, 403, "Forbidden");
  if (fs.existsSync(filePath) && fs.statSync(filePath).isDirectory()) filePath = path.join(filePath, "index.html");

  fs.readFile(filePath, (err, data) => {
    if (err) return send(res, 404, "Not found: " + url.pathname);
    const ext = path.extname(filePath).toLowerCase();
    if (ext === ".html") {
      const html = data.toString("utf8").replace(/<\/body>/i, RELOAD_SNIPPET + "</body>");
      return send(res, 200, html, MIME[".html"]);
    }
    send(res, 200, data, MIME[ext] || "application/octet-stream");
  });
});

function checkJson(file) {
  try {
    JSON.parse(fs.readFileSync(file, "utf8"));
    return null;
  } catch (e) {
    return e.message;
  }
}

let timer = null;
const pending = new Set();

fs.watch(ROOT, { recursive: true }, (event, filename) => {
  if (!filename) return;
  const first = filename.split(/[\/]/)[0];
  if (IGNORED.includes(first)) return;
  pending.add(filename);
  clearTimeout(timer);
  timer = setTimeout(() => {
    for (const f of pending) {
      console.log(`[${timestamp()}] changed: ${f}`);
      if (f.endsWith(".json")) {
        const error = checkJson(path.join(ROOT, f));
        if (error) console.log(`  !! JSON error in ${f}: ${error}`);
        else console.log(`  JSON OK`);
      }
    }
    pending.clear();
    for (const res of clients) res.write("data: reload\n\n");
  }, 150);
});

server.listen(PORT, HOST, () => {
  console.log("Spatial Lab preview server");
  console.log(`  Local:   http://localhost:${PORT}/`);
  console.log("  Edit any file and the browser reloads automatically.");
  console.log("  Press Ctrl+C to stop.\n");
  const err = checkJson(path.join(ROOT, "data", "members.json"));
  console.log(err ? `  !! JSON error in data/members.json: ${err}\n` : "  data/members.json: OK\n");
});
