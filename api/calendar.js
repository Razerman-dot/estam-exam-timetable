// Calendar feed: /cal/<level>/<department>.ics  (rewritten here by vercel.json)
// Optional: ?extra=CSC-212,MAT-215 for carry-over courses, ?download=1 to save as a file.
// Google Calendar, Apple Calendar and Outlook can subscribe to this URL and re-check it,
// so a change to data.js reaches students' calendars without them doing anything.
const T = require("../data.js");
const C = require("../core.js");
C.useCourses(require("../courses.js"));

module.exports = (req, res) => {
  const url = new URL(req.url || "/", "http://localhost");
  const q = Object.assign({}, Object.fromEntries(url.searchParams), req.query || {});
  const m = /^\/cal\/([^/]+)\/([^/?]+?)(?:\.ics)?$/.exec(url.pathname);
  const level = String(q.level || (m && m[1]) || "");
  const dept = String(q.file || q.dept || (m && m[2]) || "").replace(/\.ics$/i, "");
  const extras = String(q.extra || "").split(",").map((c) => c.replace(/-/g, " ").trim()).filter(Boolean).slice(0, 20);

  const row = C.findDept(T, level, dept);
  if (!row) {
    res.statusCode = 404;
    res.setHeader("Content-Type", "text/plain; charset=utf-8");
    res.end(`No timetable for level "${level}" and department "${dept}".`);
    return;
  }

  const { papers } = C.papersFor(T, level, row[0], extras);
  const name = `ESTAM exams - ${level}L ${row[0]}`;
  const body = C.buildIcs(T, { name, papers });
  const file = `estam-exams-${level}-${C.slug(row[0])}.ics`;

  res.statusCode = 200;
  res.setHeader("Content-Type", "text/calendar; charset=utf-8");
  res.setHeader("Content-Disposition", `${"download" in q ? "attachment" : "inline"}; filename="${file}"`);
  res.setHeader("Cache-Control", "public, max-age=0, s-maxage=300, stale-while-revalidate=600");
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.end(body);
};
