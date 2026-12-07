// Shared timetable logic. Runs in the browser (window.ExamCore),
// in the Vercel function (api/calendar.js) and in the tests.
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.ExamCore = api;
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  const CODE_RE = /^[A-Z]{2,4} \d{3}$/;
  const slug = (s) => String(s).toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  const codeKey = (c) => String(c).toUpperCase().replace(/[^A-Z0-9]/g, "");
  const cells = (row) => row.split("|");

  // ---------- Course titles and lecturers (courses.js) ----------
  // Browser: courses.js sets self.COURSES before this file runs. Node: call useCourses(require("./courses.js")).
  let COURSES = (typeof self !== "undefined" && self.COURSES) || null;
  const useCourses = (map) => { COURSES = map || null; };
  /** { title, lecturer } for a course code; empty strings when unknown. */
  function info(code) {
    const hit = COURSES && COURSES[String(code).toUpperCase().replace(/\s+/g, " ").replace(/^([A-Z]+)\s*(\d)/, "$1 $2")];
    return { title: (hit && hit[0]) || "", lecturer: (hit && hit[1]) || "" };
  }

  /** Exam start/end as a real Date in West Africa Time. */
  const at = (T, date, hhmm) => new Date(`${date}T${hhmm}:00${T.tzOffset}`);

  /** "YYYY-MM-DD" of a moment, as seen in the exam's time zone. */
  function dateKey(T, when) {
    const m = /^([+-])(\d{2}):(\d{2})$/.exec(T.tzOffset);
    const mins = m ? (m[1] === "-" ? -1 : 1) * (Number(m[2]) * 60 + Number(m[3])) : 0;
    return new Date(when.getTime() + mins * 60000).toISOString().slice(0, 10);
  }

  /** Every paper in the timetable, one entry per department that writes it. */
  const indexCache = new WeakMap();
  function allPapers(T) {
    if (indexCache.has(T)) return indexCache.get(T);
    const out = [];
    Object.keys(T.levels).forEach((lvl) => T.levels[lvl].forEach(([dept, ...rows]) => {
      rows.forEach((row, s) => cells(row).forEach((code, d) => { if (code) out.push({ lvl, dept, code, d, s }); }));
    }));
    indexCache.set(T, out);
    return out;
  }

  /** code key -> { code, d, s, times: [{ d, s }] }. d/s is the first time it appears. */
  const timeCache = new WeakMap();
  function courseTimes(T) {
    if (timeCache.has(T)) return timeCache.get(T);
    const map = new Map();
    allPapers(T).forEach((p) => {
      const k = codeKey(p.code);
      if (!map.has(k)) map.set(k, { code: p.code, d: p.d, s: p.s, times: [] });
      const e = map.get(k);
      if (!e.times.some((t) => t.d === p.d && t.s === p.s)) e.times.push({ d: p.d, s: p.s });
    });
    map.forEach((e) => e.times.sort((a, b) => a.d - b.d || a.s - b.s));
    timeCache.set(T, map);
    return map;
  }
  const lookup = (T, code) => courseTimes(T).get(codeKey(code)) || null;
  /** Other times the same course code is scheduled for other departments. */
  const otherTimes = (T, code, d, s) => ((lookup(T, code) || { times: [] }).times).filter((t) => t.d !== d || t.s !== s);
  const allCodes = (T) => [...courseTimes(T).values()].map((c) => c.code).sort();

  /** Find a department row by its name or slug. */
  function findDept(T, lvl, dept) {
    const rows = T.levels[lvl];
    if (!rows) return null;
    return rows.find((r) => r[0] === dept || slug(r[0]) === dept) || null;
  }

  /**
   * A student's papers: their department's papers plus any extra (carry-over) codes.
   * Returns { dept, papers, clashes } with papers sorted by day then sitting.
   */
  function papersFor(T, lvl, dept, extras) {
    const row = findDept(T, lvl, dept) || (T.levels[lvl] || T.levels[Object.keys(T.levels)[0]])[0];
    const seen = new Set();
    const papers = [];
    const make = (code, d, s, extra) => ({
      code, d, s, extra, clash: false, others: otherTimes(T, code, d, s), ...info(code),
      day: T.days[d], slot: T.slots[s],
      start: at(T, T.days[d].date, T.slots[s].start),
      end: at(T, T.days[d].date, T.slots[s].end)
    });
    T.days.forEach((_, d) => T.slots.forEach((__, s) => {
      const code = cells(row[s + 1])[d];
      if (code) { papers.push(make(code, d, s, false)); seen.add(codeKey(code)); }
    }));
    (extras || []).forEach((c) => {
      const hit = lookup(T, c);
      if (hit && !seen.has(codeKey(hit.code))) { papers.push(make(hit.code, hit.d, hit.s, true)); seen.add(codeKey(hit.code)); }
    });
    papers.sort((a, b) => a.d - b.d || a.s - b.s);
    const bySlot = new Map();
    papers.forEach((p) => { const k = `${p.d}-${p.s}`; bySlot.set(k, [...(bySlot.get(k) || []), p]); });
    const clashes = [...bySlot.values()].filter((g) => g.length > 1);
    clashes.forEach((g) => g.forEach((p) => { p.clash = true; }));
    return { dept: row[0], papers, clashes };
  }

  /**
   * Checks the data. errors = broken data (wrong number of slots, bad codes, bad dates).
   * warnings = the source timetable itself disagrees with itself (same course, different times).
   */
  function validate(T) {
    const errs = [];
    if (!Array.isArray(T.days) || T.days.length === 0) errs.push("No exam days defined");
    if (!Array.isArray(T.slots) || T.slots.length === 0) errs.push("No sittings defined");
    (T.days || []).forEach((d, i) => { if (!/^\d{4}-\d{2}-\d{2}$/.test(d.date) || isNaN(at(T, d.date, "09:00"))) errs.push(`Day ${i + 1} has a bad date: ${d.date}`); });
    const n = (T.days || []).length;
    Object.keys(T.levels || {}).forEach((lvl) => T.levels[lvl].forEach((r) => {
      if (r.length !== T.slots.length + 1) { errs.push(`${lvl}L ${r[0]}: expected ${T.slots.length} sittings, found ${r.length - 1}`); return; }
      r.slice(1).forEach((row, s) => {
        const c = cells(row);
        if (c.length !== n) errs.push(`${lvl}L ${r[0]}, ${T.slots[s].short} sitting: ${c.length} day slots, expected ${n}`);
        c.forEach((code) => { if (code && !CODE_RE.test(code)) errs.push(`${lvl}L ${r[0]}: "${code}" is not a valid course code`); });
      });
    }));
    const warnings = [];
    if (!errs.length) {
      courseTimes(T).forEach((e) => {
        if (e.times.length < 2) return;
        const where = e.times.map((t) => {
          const who = allPapers(T).filter((p) => p.code === e.code && p.d === t.d && p.s === t.s).map((p) => `${p.lvl}L ${p.dept}`);
          return `${T.days[t.d].short} ${T.days[t.d].label} ${T.slots[t.s].short} (${who.join(", ")})`;
        });
        warnings.push(`${e.code} is scheduled at ${e.times.length} different times: ${where.join("; ")}`);
      });
    }
    if (!errs.length && COURSES) {
      const noInfo = [...courseTimes(T).values()].map((e) => e.code).filter((c) => !info(c).title);
      if (noInfo.length) warnings.push(`No course title yet for: ${noInfo.join(", ")}`);
    }
    return { errors: [...new Set(errs)], warnings };
  }

  // ---------- iCalendar ----------
  const icsText = (s) => String(s).replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
  const icsTime = (d) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  function fold(line) {
    if (line.length <= 74) return line;
    const out = [line.slice(0, 74)];
    for (let i = 74; i < line.length; i += 73) out.push(" " + line.slice(i, i + 73));
    return out.join("\r\n");
  }

  /** Build an .ics calendar. Stable UIDs + SEQUENCE let subscribed calendars update in place. */
  function buildIcs(T, { name, papers }) {
    const stamp = icsTime(new Date(`${T.updated}T00:00:00Z`));
    const lines = [
      "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//ESTAM Exams//Exam Timetable//EN",
      "CALSCALE:GREGORIAN", "METHOD:PUBLISH",
      `X-WR-CALNAME:${icsText(name)}`, "X-WR-TIMEZONE:Africa/Lagos",
      "REFRESH-INTERVAL;VALUE=DURATION:PT1H", "X-PUBLISHED-TTL:PT1H"
    ];
    papers.forEach((p) => {
      lines.push(
        "BEGIN:VEVENT",
        `UID:${p.day.date}-${p.slot.id}-${codeKey(p.code)}@estam-exams`,
        `DTSTAMP:${stamp}`, `LAST-MODIFIED:${stamp}`, `SEQUENCE:${T.version || 0}`,
        `DTSTART:${icsTime(p.start)}`, `DTEND:${icsTime(p.end)}`,
        `SUMMARY:${icsText(`${p.code}${p.title ? ` - ${p.title}` : ""} exam${p.extra ? " (carry-over)" : ""}`)}`,
        `LOCATION:${icsText(`${T.venue}, ESTAM Formation University`)}`,
        `DESCRIPTION:${icsText(`${p.title ? `${p.code}: ${p.title}. ` : ""}${p.lecturer ? `Lecturer: ${p.lecturer}. ` : ""}${T.title}, ${T.session.replace(/[^\x20-\x7E]/g, "-")}. Sitting ${p.slot.start}-${p.slot.end}. Venue: ${T.venue}. Bring your student ID and examination card.`)}`,
        "STATUS:CONFIRMED", "TRANSP:OPAQUE",
        "BEGIN:VALARM", "TRIGGER:-PT12H", "ACTION:DISPLAY", `DESCRIPTION:${icsText(`${p.code} exam tomorrow`)}`, "END:VALARM",
        "BEGIN:VALARM", "TRIGGER:-PT1H", "ACTION:DISPLAY", `DESCRIPTION:${icsText(`${p.code} exam in 1 hour`)}`, "END:VALARM",
        "END:VEVENT"
      );
    });
    lines.push("END:VCALENDAR");
    return lines.map(fold).join("\r\n") + "\r\n";
  }

  return { useCourses, info, slug, codeKey, at, dateKey, allPapers, courseTimes, lookup, otherTimes, allCodes, findDept, papersFor, validate, buildIcs };
});
