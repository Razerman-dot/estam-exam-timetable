// Local preview without Vercel: node scripts/dev-server.js, then open http://localhost:3000
const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const calendar = require("../api/calendar.js");

const root = path.join(__dirname, "..");
const types = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".png": "image/png", ".pdf": "application/pdf", ".webmanifest": "application/manifest+json" };
const port = Number(process.env.PORT) || 3000;
// Same security headers as vercel.json, so local testing catches CSP problems.
const vercelHeaders = JSON.parse(fs.readFileSync(path.join(root, "vercel.json"), "utf8")).headers[0].headers;

http.createServer((req, res) => {
  vercelHeaders.forEach(({ key, value }) => res.setHeader(key, value));
  const { pathname } = new URL(req.url, "http://localhost");
  if (pathname.startsWith("/cal/") || pathname.startsWith("/api/calendar")) return calendar(req, res);
  // Mimic Vercel cleanUrls: /timetable -> timetable.html
  let rel = pathname === "/" ? "index.html" : decodeURIComponent(pathname);
  if (!path.extname(rel) && fs.existsSync(path.join(root, rel + ".html"))) rel += ".html";
  const file = path.join(root, rel);
  if (!file.startsWith(root) || /[\\/](\.git|node_modules|tests|scripts|api)[\\/]/.test(file)) { res.statusCode = 404; return res.end("Not found"); }
  fs.readFile(file, (err, data) => {
    if (err) { res.statusCode = 404; return res.end("Not found"); }
    res.setHeader("Content-Type", types[path.extname(file)] || "application/octet-stream");
    res.end(data);
  });
}).listen(port, () => console.log(`ESTAM exams running at http://localhost:${port}`));
