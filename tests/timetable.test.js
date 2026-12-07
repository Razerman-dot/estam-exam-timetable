// Run with: npm test
const test = require("node:test");
const assert = require("node:assert/strict");
const T = require("../data.js");
const C = require("../core.js");
const handler = require("../api/calendar.js");

test("data has no structural errors", () => {
  assert.deepEqual(C.validate(T).errors, []);
});

test("only the known inconsistency from the official PDF is reported", () => {
  const w = C.validate(T).warnings;
  assert.equal(w.length, 1);
  assert.match(w[0], /^ACC 303 /);
});

test("exam days are 14-18 and 21-22 December 2026, Monday to Friday then Monday and Tuesday", () => {
  assert.deepEqual(T.days.map((d) => d.date), ["2026-12-14", "2026-12-15", "2026-12-16", "2026-12-17", "2026-12-18", "2026-12-21", "2026-12-22"]);
  const names = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  T.days.forEach((d) => assert.equal(names[new Date(`${d.date}T12:00:00Z`).getUTCDay()], d.day, d.date));
});

// Spot checks copied by hand from the PDF: [level, department, day index 0-6, sitting 0-2, code]
const FROM_PDF = [
  ["100", "Business Administration", 0, 0, "BUS 105"],
  ["100", "Computer Science / IT", 1, 0, "MTH 115"],
  ["100", "Microbiology", 2, 0, "BIO 121"],
  ["100", "Sociology / Criminology", 0, 1, "SOC 103"],
  ["100", "Biochemistry", 2, 1, "ZOO 101"],
  ["100", "Mass Communication", 6, 1, "FRN 111"],
  ["200", "Accounting", 4, 0, "ACC 207"],
  ["200", "Estate Management", 1, 0, "URP 201"],
  ["200", "Transport & Logistics", 4, 0, "TLM 211"],
  ["200", "Microbiology", 4, 1, "BCH 212"],
  ["200", "Transport & Logistics", 2, 1, "BUS 207"],
  ["300", "Computer Science / IT", 4, 1, "CSC 315"],
  ["300", "Microbiology", 1, 1, "BCH 314"],
  ["300", "Accounting", 4, 2, "ACC 311"],
  ["300", "Sociology / Criminology", 2, 2, "INR 303"],
  ["300", "Estate Management", 5, 1, "GNS 314"],
  ["300", "Estate Management", 6, 2, "FRN 301"],
  // Changes in the 7 Dec 2026 revision of the PDF
  ["200", "Accounting", 2, 0, "LAW 205"],
  ["200", "Accounting", 2, 1, "ACC 203"],
  ["300", "Estate Management", 0, 1, "BUD 301"],
  ["300", "Estate Management", 0, 2, "ESM 301"],
  ["300", "Estate Management", 4, 2, "ESM 341"]
];
test("spot checks match the PDF", () => {
  FROM_PDF.forEach(([lvl, dept, d, s, code]) => {
    const row = C.findDept(T, lvl, dept);
    assert.ok(row, `${lvl} ${dept} exists`);
    assert.equal(row[s + 1].split("|")[d], code, `${lvl}L ${dept} day ${d} sitting ${s}`);
  });
});

test("blank cells in the PDF stay blank", () => {
  assert.equal(C.findDept(T, "200", "Economics")[1].split("|")[0], "", "200L Economics has no Monday 9-11 paper");
  assert.equal(C.findDept(T, "300", "Economics")[3].split("|")[4], "", "300L Economics has no Friday 2-4 paper");
  Object.values(T.levels["300"]).forEach((r) => assert.equal(r[1], "||||||", `300L ${r[0]} has no 9-11 papers`));
});

test("paper counts per department", () => {
  const n = (lvl, dept) => C.papersFor(T, lvl, dept, []).papers.length;
  assert.equal(n("100", "Business Administration"), 11);
  assert.equal(n("200", "Microbiology"), 13);
  assert.equal(n("300", "Computer Science / IT"), 9);
  assert.equal(n("300", "Estate Management"), 9);
  assert.equal(n("200", "Accounting"), 11);
});

test("carry-over courses are added once and clashes are detected", () => {
  const r = C.papersFor(T, "300", "computer-science-it", ["CSC 212", "csc212", "CSC 303", "NOPE 999"]);
  assert.equal(r.papers.filter((p) => p.extra).length, 1);
  const clash = C.papersFor(T, "100", "business-administration", ["SOC 111"]);
  assert.equal(clash.clashes.length, 1, "SOC 111 and BUS 105 are both Monday 9-11");
});

function call(url) {
  return new Promise((resolve) => {
    const headers = {};
    const res = { statusCode: 200, setHeader: (k, v) => { headers[k.toLowerCase()] = v; }, end: (body) => resolve({ status: res.statusCode, headers, body }) };
    handler({ url, query: undefined }, res);
  });
}

test("calendar feed returns a valid calendar", async () => {
  const r = await call("/cal/300/computer-science-it.ics");
  assert.equal(r.status, 200);
  assert.match(r.headers["content-type"], /text\/calendar/);
  assert.equal((r.body.match(/BEGIN:VEVENT/g) || []).length, 9);
  assert.ok(r.body.startsWith("BEGIN:VCALENDAR\r\n"));
  r.body.split("\r\n").forEach((line) => assert.ok(Buffer.byteLength(line) <= 75, `line too long: ${line}`));
  assert.match(r.body, /DTSTART:20261218T110000Z/, "CSC 315 Fri 18 Dec 12:00 WAT = 11:00 UTC");
});

test("calendar feed works through the rewrite query too, with extras and download", async () => {
  const r = await call("/api/calendar?level=300&file=computer-science-it.ics&extra=CSC-212&download=1");
  assert.equal(r.status, 200);
  assert.equal((r.body.match(/BEGIN:VEVENT/g) || []).length, 10);
  assert.match(r.body, /CSC 212 - Data Structure and Algorithms exam \(carry-over\)/);
  assert.match(r.headers["content-disposition"], /^attachment/);
});

test("unknown department gives 404", async () => {
  const r = await call("/cal/300/basket-weaving.ics");
  assert.equal(r.status, 404);
});

// ---------- Course titles and lecturers ----------
const COURSES = require("../courses.js");
C.useCourses(COURSES);

test("every exam paper has a course title and lecturer", () => {
  const missing = [...new Set(C.allPapers(T).map((p) => p.code))].filter((c) => !C.info(c).title || !C.info(c).lecturer);
  assert.deepEqual(missing, []);
});

test("course titles and lecturers match the departmental timetables", () => {
  assert.deepEqual(C.info("CSC 101"), { title: "Introduction to Computer", lecturer: "Engr Raymond" });
  assert.deepEqual(C.info("ACC 101"), { title: "Principles of Accounting", lecturer: "Mr Quazeem" });
  assert.deepEqual(C.info("GNS 101"), { title: "Use of English", lecturer: "Mrs Archibong" });
  assert.deepEqual(C.info("BUD 301"), { title: "Building Economics", lecturer: "Mrs Kate" });
  assert.deepEqual(C.info("mcb317"), { title: "Pathogenic Bacteriology", lecturer: "Mr Osazuwa" }, "lookups ignore case/spacing");
  assert.deepEqual(C.info("XYZ 999"), { title: "", lecturer: "" }, "unknown code gives empty info");
});

test("courses.js only holds title and lecturer", () => {
  Object.entries(COURSES).forEach(([code, v]) => {
    assert.match(code, /^[A-Z]{3} \d{3}$/);
    assert.ok(Array.isArray(v) && v.length === 2 && v.every((x) => typeof x === "string" && x.trim()), code);
  });
});

test("calendar events include the course title and lecturer", async () => {
  const r = await call("/cal/100/computer-science-it.ics");
  assert.match(r.body, /SUMMARY:CSC 112 - Introduction to Basic Programming exam/);
  assert.match(r.body.replace(/\r\n /g, ""), /Lecturer: Mr Joseph/);
  r.body.split("\r\n").forEach((line) => assert.ok(Buffer.byteLength(line) <= 75, `line too long: ${line}`));
});
