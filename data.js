// ESTAM Formation University — First Semester Examination Timetable, 2026/2027 session.
// Source: FIRST_SEMESTER_EXAMINATION_TIMETABLE_2026_2027.pdf (14th – 22nd December 2026).
// Each department row is three strings (9 AM – 11 AM, 12 PM – 2 PM, 2 PM – 4 PM). Each string has 7 slots
// separated by "|", one per exam day in DAYS order. An empty slot means no paper.
//
// WHEN YOU CHANGE ANYTHING: update `updated` and add 1 to `version`.
// Subscribed calendars use `version` to replace old events with the new ones.
// Then run `npm test` before pushing.

(function (root) {
const TIMETABLE = {
  title: "First Semester Examination Timetable",
  session: "2026/2027 Academic Session",
  range: "14th – 22nd December 2026",
  venue: "Administrative Building",
  updated: "2026-12-07",
  version: 2,
  tzOffset: "+01:00", // West Africa Time (Cotonou / Lagos)

  days: [
    { date: "2026-12-14", day: "Monday",    short: "Mon", label: "14 Dec" },
    { date: "2026-12-15", day: "Tuesday",   short: "Tue", label: "15 Dec" },
    { date: "2026-12-16", day: "Wednesday", short: "Wed", label: "16 Dec" },
    { date: "2026-12-17", day: "Thursday",  short: "Thu", label: "17 Dec" },
    { date: "2026-12-18", day: "Friday",    short: "Fri", label: "18 Dec" },
    { date: "2026-12-21", day: "Monday",    short: "Mon", label: "21 Dec" },
    { date: "2026-12-22", day: "Tuesday",   short: "Tue", label: "22 Dec" }
  ],

  slots: [
    { id: "am",  label: "9:00 AM – 11:00 AM", short: "9 AM – 11 AM", start: "09:00", end: "11:00" },
    { id: "mid", label: "12:00 PM – 2:00 PM", short: "12 PM – 2 PM", start: "12:00", end: "14:00" },
    { id: "pm",  label: "2:00 PM – 4:00 PM",  short: "2 PM – 4 PM",  start: "14:00", end: "16:00" }
  ],

  levels: (() => {
    const E = "||||||";
    // 100 level
    const L1_BIZ = "BUS 105|HRM 102|CSS 121|GNS 101|GNS 111|CSC 101|FRN 101";
    const L1_INR = "INR 111|POL 112|CSS 121|GNS 101|GNS 111|CSC 101|FRN 101";
    const L1_BIO = "BIO 104|BIO 112|BIO 121|GNS 101|GNS 111|CSC 101|FRN 101";
    const L1_BIZ_MID = "MTH 104|ECO 121|ACC 101||||FRN 111";
    const L1_SOC_MID = "|ECO 121|||||FRN 111";
    const L1_BIO_MID = "BIO 122|CHM 101|ZOO 101||||FRN 111";
    // 200 level
    const L2_INR = "POL 215|INR 221|POL 212|INR 222|INR 225|GNS 212|FRN 211";
    const L2_BIO = "BIO 224|BIO 211|BCH 201|BCH 211|BIO 221|GNS 212|FRN 211";
    const L2_INR_MID = "INR 227|INR 223|||||FRN 201";
    const L2_BIO_MID = "BCH 213|BCH 222|BIO 217|MCB 215|BCH 212||FRN 201";
    // 300 level
    const L3_GNS = "|||||GNS 314|";
    const L3_INR_MID = "||||INR 301|GNS 314|";
    const L3_BIO_MID = "|BCH 314|MCB 318|MCB 317|BIO 309|GNS 314|";
    const L3_INR_PM = "INR 321|INR 307|INR 303|INR 322|INR 332|ENT 311|FRN 301";
    const L3_BIO_PM = "BIO 301|BIO 302|BCH 311|MCB 312|MCB 313|ENT 311|FRN 301";

    return {
      "100": [
        ["Business Administration", L1_BIZ, L1_BIZ_MID, E],
        ["Human Resource Management", L1_BIZ, L1_BIZ_MID, E],
        ["Economics", L1_BIZ, L1_BIZ_MID, E],
        ["Accounting", L1_BIZ, L1_BIZ_MID, E],
        ["Digital Marketing", L1_BIZ, L1_BIZ_MID, E],
        ["International Relations", L1_INR, L1_SOC_MID, E],
        ["Political Science", L1_INR, L1_SOC_MID, E],
        ["Public Administration", L1_INR, L1_SOC_MID, E],
        ["Sociology / Criminology", "SOC 111|POL 112|CSS 121|GNS 101|GNS 111|CSC 101|FRN 101", "SOC 103|CRM 101|||||FRN 111", E],
        ["Mass Communication", "MCM 102|MCM 112|CSS 121|GNS 101|GNS 111|CSC 101|FRN 101", "MCM 122|MCM 121|||||FRN 111", E],
        ["Computer Science / IT", "CSC 112|MTH 115|CSS 121|GNS 101|GNS 111|CSC 101|FRN 101", "PHY 111|CHM 101|||||FRN 111", E],
        ["Microbiology", L1_BIO, L1_BIO_MID, E],
        ["Biochemistry", L1_BIO, L1_BIO_MID, E]
      ],
      "200": [
        ["Business Administration", "BUS 211|BFN 215|LAW 205|BUS 212|ECN 203|GNS 212|FRN 211", "MEC 207|BUS 202|BUS 207|ECN 207|||FRN 201", E],
        ["Human Resource Management", "HRM 207|BFN 215|LAW 205|BUS 212|ECN 203|GNS 212|FRN 211", "|HRM 205||ECN 207|||FRN 201", E],
        ["Economics", "|BFN 215|LAW 205|BUS 212|ECN 203|GNS 212|FRN 211", "MEC 207|LAW 213||ECN 207|||FRN 201", E],
        ["Accounting", "ACC 201|BFN 215|LAW 205|ACC 205|ACC 207|GNS 212|FRN 211", "MEC 207||ACC 203|ECN 207|||FRN 201", E],
        ["International Relations", L2_INR, L2_INR_MID, E],
        ["Political Science", L2_INR, L2_INR_MID, E],
        ["Public Administration", L2_INR, L2_INR_MID, E],
        ["Mass Communication", "MCM 242|MCM 223|MCM 214|MCM 233|MCM 215|GNS 212|FRN 211", "MCM 201|MCM 202|||||FRN 201", E],
        ["Computer Science / IT", "CSC 203|CSC 202|CSC 201|CSC 205|CSC 206|GNS 212|FRN 211", "MAT 215|CSC 212|||||FRN 201", E],
        ["Microbiology", L2_BIO, L2_BIO_MID, E],
        ["Biochemistry", L2_BIO, L2_BIO_MID, E],
        ["Estate Management", "ACC 201|URP 201|ESM 205|ESM 207|ESM 203|GNS 212|FRN 211", "MEC 207||||||", E],
        ["Transport & Logistics", "TLM 201|BFN 215|LAW 205|BUS 212|TLM 211|GNS 212|FRN 211", "MEC 207||BUS 207||||", E]
      ],
      "300": [
        ["Business Administration", E, L3_GNS, "FIN 301|FIN 305|HRM 301|BUS 319|ACC 303|ENT 311|FRN 301"],
        ["Human Resource Management", E, L3_GNS, "FIN 301|FIN 305|HRM 301|BUS 319|FIN 302|ENT 311|FRN 301"],
        ["Economics", E, L3_GNS, "FIN 301|FIN 305|ECN 301|ECN 302||ENT 311|FRN 301"],
        ["Accounting", E, L3_GNS, "FIN 301|FIN 305|ACC 301|ACC 303|ACC 311|ENT 311|FRN 301"],
        ["International Relations", E, L3_INR_MID, L3_INR_PM],
        ["Political Science", E, L3_INR_MID, L3_INR_PM],
        ["Public Administration", E, L3_INR_MID, L3_INR_PM],
        ["Sociology / Criminology", E, "||||CRM 311|GNS 314|", "SOC 301|CRM 301|INR 303|SOC 311|SOC 321|ENT 311|FRN 301"],
        ["Mass Communication", E, L3_GNS, "MCM 301|MCM 303|MCM 305|MCM 309|MCM 313|ENT 311|FRN 301"],
        ["Computer Science / IT", E, "||||CSC 315|GNS 314|", "CNG 307|CSC 303|CSC 304|CSC 305|CSC 312|ENT 311|FRN 301"],
        ["Microbiology", E, L3_BIO_MID, L3_BIO_PM],
        ["Biochemistry", E, L3_BIO_MID, L3_BIO_PM],
        ["Estate Management", E, "BUD 301|||||GNS 314|", "ESM 301|ESM 311|ESM 321|ESM 331|ESM 341|ENT 311|FRN 301"]
      ]
    };
  })()
};
if (typeof module === "object" && module.exports) module.exports = TIMETABLE;
else root.TIMETABLE = TIMETABLE;
})(typeof self !== "undefined" ? self : this);
