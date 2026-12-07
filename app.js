(() => {
  "use strict";
  const T = window.TIMETABLE;
  const C = window.ExamCore;
  const LEVELS = Object.keys(T.levels);
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const STORE = "estam-exams-v2";
  const params = new URLSearchParams(location.search);

  // ?now=2026-12-15T10:00+01:00 lets you preview how the page looks on a given day.
  const nowParam = params.get("now") ? new Date(params.get("now")) : null;
  const shift = nowParam && !isNaN(nowParam) ? nowParam.getTime() - Date.now() : 0;
  const now = () => new Date(Date.now() + shift);

  // ---------- Data checks ----------
  const check = C.validate(T);
  if (check.errors.length) {
    $("dataError").hidden = false;
    $("dataError").textContent = `Part of this timetable failed its checks, so some papers may be missing. Please confirm with the exams office or the official PDF. (${check.errors[0]})`;
    console.error("Timetable data errors:", check.errors);
  }
  if (check.warnings.length) {
    $("warnings").textContent = `Inconsistencies in the official PDF: ${check.warnings.join(" · ")}. Confirm with the exams office.`;
    console.warn("Timetable warnings:", check.warnings);
  }
  $("updated").textContent = new Date(`${T.updated}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

  // ---------- State ----------
  const state = { lvl: LEVELS[0], dept: T.levels[LEVELS[0]][0][0], extras: [], fullLvl: null };
  let saved = null;
  try { saved = JSON.parse(localStorage.getItem(STORE) || "null"); } catch (e) { /* storage unavailable */ }
  if (params.get("level") && T.levels[params.get("level")]) {
    state.lvl = params.get("level");
    const row = C.findDept(T, state.lvl, params.get("dept") || "");
    state.dept = row ? row[0] : T.levels[state.lvl][0][0];
    state.extras = (params.get("extra") || "").split(",").map((c) => c.replace(/-/g, " ").trim()).filter((c) => C.lookup(T, c)).map((c) => C.lookup(T, c).code);
  } else if (saved && T.levels[saved.lvl]) {
    state.lvl = saved.lvl;
    const row = C.findDept(T, saved.lvl, saved.dept);
    state.dept = row ? row[0] : T.levels[state.lvl][0][0];
    state.extras = (saved.extras || []).filter((c) => C.lookup(T, c));
  }

  const mine = () => C.papersFor(T, state.lvl, state.dept, state.extras);
  const extraParam = () => state.extras.map((c) => c.replace(/\s+/g, "-")).join(",");

  function persist() {
    try { localStorage.setItem(STORE, JSON.stringify({ lvl: state.lvl, dept: state.dept, extras: state.extras })); } catch (e) { /* ignore */ }
    const url = new URL(location.href);
    url.searchParams.set("level", state.lvl);
    url.searchParams.set("dept", C.slug(state.dept));
    if (state.extras.length) url.searchParams.set("extra", extraParam()); else url.searchParams.delete("extra");
    try { history.replaceState(null, "", url.pathname + url.search + url.hash); } catch (e) { /* ignore */ }
  }

  const when = (p) => `${p.day.day} ${p.day.label}, ${p.slot.label}`;
  const whenHtml = (p) => `${p.day.day} ${p.day.label}, <span class="nw">${p.slot.label}</span>`;
  // "Introduction to Computer · Engr Raymond" (either part may be missing)
  const meta = (c) => { const i = C.info(c); return [i.title, i.lecturer].filter(Boolean).join(" · "); };
  // Subject behind each code prefix, used only for search ("french" finds FRN papers titled in French).
  const SUBJECT = { ACC: "accounting", BCH: "biochemistry", BFN: "banking finance", BIO: "biology", BUD: "building", BUS: "business administration management",
    CHM: "chemistry", CNG: "computer engineering software", CRM: "criminology", CSC: "computer science programming", CSS: "social science sociology",
    ECN: "economics", ECO: "economics", ENT: "entrepreneurship", ESM: "estate management", FIN: "finance", FRN: "french francais", GNS: "general studies",
    HRM: "human resource management", INR: "international relations", LAW: "law", MAT: "mathematics maths", MCB: "microbiology", MCM: "mass communication",
    MEC: "economics", MTH: "mathematics maths", PHY: "physics", POL: "political science", SOC: "sociology", TLM: "transport logistics", URP: "urban planning", ZOO: "zoology" };
  const haystack = (c) => `${meta(c)} ${SUBJECT[c.slice(0, 3)] || ""}`.toLowerCase();
  const infoHtml = (c, cls) => {
    const i = C.info(c);
    if (!i.title && !i.lecturer) return "";
    return `<span class="${cls}">${i.title ? `<span class="ptitle">${esc(i.title)}</span>` : ""}${i.lecturer ? `<span class="plec">${esc(i.lecturer)}</span>` : ""}</span>`;
  };
  const timeOf = (t) => `${T.days[t.d].short} ${T.days[t.d].label} ${T.slots[t.s].short}`;

  // ---------- Pickers ----------
  function renderPickers() {
    $("levels").innerHTML = LEVELS.map((l) => `<button type="button" data-l="${l}" aria-pressed="${l === state.lvl}">${l} Level</button>`).join("");
    $("dept").innerHTML = T.levels[state.lvl].map(([n]) => `<option${n === state.dept ? " selected" : ""}>${esc(n)}</option>`).join("");
  }

  // ---------- My exams ----------
  function renderMine() {
    const { papers, clashes } = mine();
    const t = now();
    const today = C.dateKey(T, t);
    const extraCount = papers.filter((p) => p.extra).length;
    $("myTitle").textContent = `${state.lvl} Level · ${state.dept}`;
    $("mySub").textContent = `${papers.length} paper${papers.length === 1 ? "" : "s"}${extraCount ? ` (incl. ${extraCount} carry-over)` : ""} · ${T.venue}`;

    const clash = $("clash");
    clash.hidden = !clashes.length;
    clash.textContent = clashes.map((g) => `Clash: ${g.map((p) => p.code).join(" and ")} are both on ${when(g[0])}.`).join(" ") + (clashes.length ? " Speak to the exams office about this." : "");

    $("myList").innerHTML = T.days.map((day, d) => {
      const list = papers.filter((p) => p.d === d);
      const past = C.at(T, day.date, T.slots[T.slots.length - 1].end) < t;
      const isToday = day.date === today;
      const body = list.length
        ? list.map((p) => {
            const live = p.start <= t && t < p.end;
            const done = p.end <= t;
            const tags = [
              live ? '<span class="tag live">In progress</span>' : "",
              done && !past ? '<span class="tag done">Done</span>' : "",
              p.extra ? '<span class="tag">Carry-over</span>' : "",
              p.clash ? '<span class="tag bad">Clash</span>' : ""
            ].join("");
            const note = p.others.length ? `<span class="pnote">Also scheduled ${esc(p.others.map(timeOf).join(", "))} for another department. Confirm with the exams office.</span>` : "";
            return `<div class="paper${done ? " is-done" : ""}"><span class="time">${p.slot.label}</span><span class="pcode">${esc(p.code)}</span>${tags}${infoHtml(p.code, "pinfo")}${note}</div>`;
          }).join("")
        : `<span class="free">No exam</span>`;
      return `<li class="day${past ? " past" : ""}${isToday ? " today" : ""}"><div class="dname">${day.day}<small>${day.label}${isToday ? " · Today" : ""}</small></div><div class="papers">${body}</div></li>`;
    }).join("");

    $("chips").innerHTML = state.extras.map((c) => `<li><span>${esc(c)}</span><button type="button" data-remove="${esc(c)}" aria-label="Remove ${esc(c)}">×</button></li>`).join("");
    startCountdown(papers);
    renderSync();
  }

  // ---------- Next paper / countdown ----------
  // The ticking numbers are not announced; only the paper changes are (see #announce).
  // The ticket is built only when what it shows changes (a different paper, or the paper
  // starting/ending). Each second only the numbers are updated, so the card doesn't flash
  // or replay its entrance animation.
  let tick = null;
  let shownKey = "";
  function startCountdown(papers) {
    clearInterval(tick);
    const box = $("next");
    const set = (sel, v) => { const el = box.querySelector(sel); if (el && el.textContent !== String(v)) el.textContent = v; };
    const draw = () => {
      const t = now();
      const live = papers.find((p) => p.start <= t && t < p.end);
      const next = papers.find((p) => p.start > t);
      let key = "", html = "", say = "";
      if (live) {
        key = `live|${live.code}|${live.start.getTime()}|${next ? next.code : ""}`;
        html = `<div class="next-card live"><div><p class="lbl">Happening now</p><div class="code">${esc(live.code)}</div>${infoHtml(live.code, "tinfo")}<p class="when"><span class="nw">${live.slot.label}</span> · ends in <span data-c="left"></span> min · ${T.venue}</p></div>${next ? `<p class="after">After this: <strong>${esc(next.code)}</strong>, ${whenHtml(next)}</p>` : ""}</div>`;
        say = `${live.code} is in progress.`;
      } else if (next) {
        const first = papers.indexOf(next) === 0;
        key = `next|${next.code}|${next.start.getTime()}|${first}`;
        html = `<div class="next-card"><div><p class="lbl">${first ? "Your first paper" : "Next paper"}</p><div class="code">${esc(next.code)}</div>${infoHtml(next.code, "tinfo")}<p class="when">${whenHtml(next)} · ${T.venue}</p></div>
          <div class="count" aria-hidden="true"><div><b data-c="d"></b><span>days</span></div><div><b data-c="h"></b><span>hrs</span></div><div><b data-c="m"></b><span>min</span></div><div><b data-c="s"></b><span>sec</span></div></div></div>`;
        say = `${first ? "Your first paper" : "Next paper"}: ${next.code}${C.info(next.code).title ? `, ${C.info(next.code).title}` : ""}, ${when(next)}.`;
      } else if (papers.length) {
        key = `over|${papers.length}`;
        html = `<div class="next-card over"><div><p class="lbl">All done</p><p class="when">All ${papers.length} of your papers this semester are finished. Well done.</p></div></div>`;
        say = "All your papers are finished.";
      }
      if (key !== shownKey || !box.firstElementChild !== !html) {
        box.innerHTML = html;
        shownKey = key;
      }
      if (live) {
        set('[data-c="left"]', Math.max(1, Math.ceil((live.end - t) / 60000)));
      } else if (next) {
        const ms = next.start - t;
        set('[data-c="d"]', Math.floor(ms / 864e5));
        set('[data-c="h"]', Math.floor(ms / 36e5) % 24);
        set('[data-c="m"]', Math.floor(ms / 6e4) % 60);
        set('[data-c="s"]', Math.floor(ms / 1e3) % 60);
      }
      if ($("announce").textContent !== say) $("announce").textContent = say;
    };
    draw();
    tick = setInterval(draw, 1000);
  }

  // ---------- Calendar sync ----------
  const online = /^https?:$/.test(location.protocol) && location.hostname !== "";
  function feedUrl() {
    const base = `${location.origin}/cal/${state.lvl}/${C.slug(state.dept)}.ics`;
    return state.extras.length ? `${base}?extra=${encodeURIComponent(extraParam())}` : base;
  }
  // Which device/browser? Calendar links behave differently on each.
  const UA = navigator.userAgent || "";
  const DEV = {
    ios: /iPhone|iPad|iPod/.test(UA) || (/Macintosh/.test(UA) && navigator.maxTouchPoints > 1),
    android: /Android/.test(UA),
    inApp: /FBAN|FBAV|FB_IAB|Instagram|WhatsApp|Snapchat|TikTok|musical_ly|Line\/|Twitter|LinkedInApp|; wv\)/.test(UA)
  };
  DEV.mac = /Macintosh/.test(UA) && !DEV.ios;
  DEV.apple = DEV.ios || DEV.mac;

  function renderSync() {
    if (!online) { $("syncLinks").innerHTML = '<p class="sub">Calendar sync works once the site is online.</p>'; $("syncTips").innerHTML = ""; $("syncWarn").innerHTML = ""; return; }
    const https = feedUrl();
    const webcal = https.replace(/^https?:/, "webcal:");
    const name = `ESTAM exams - ${state.lvl}L ${state.dept}`;
    const opt = {
      google: ["Google Calendar", DEV.android ? "Adds to your Google account, then shows in the app" : "Gmail / Android users", `https://calendar.google.com/calendar/u/0/r?cid=${encodeURIComponent(webcal)}`, true],
      apple: ["Apple Calendar", DEV.apple ? "This iPhone, iPad or Mac" : "Only works on iPhone, iPad or Mac", webcal, false],
      outlook: ["Outlook", "Outlook.com, Hotmail, Microsoft 365", `https://outlook.live.com/calendar/0/addfromweb?url=${encodeURIComponent(https)}&name=${encodeURIComponent(name)}`, true],
      file: ["Download .ics file", "One-time import into any calendar, won't update", `${https}${https.includes("?") ? "&" : "?"}download=1`, false]
    };
    // Best option first for this device; hide the one that cannot work here.
    const order = DEV.apple ? ["apple", "google", "outlook", "file"]
      : DEV.android ? ["google", "outlook", "file"]
      : ["google", "outlook", "file", "apple"];
    $("syncLinks").innerHTML = order.map((k) => {
      const [t, sub, href, ext] = opt[k];
      return `<a class="sync-opt" data-k="${k}" href="${esc(href)}"${ext ? ' target="_blank" rel="noopener"' : ""}><strong>${t}</strong><span>${sub}</span></a>`;
    }).join("") + `<button class="sync-opt" type="button" id="copyFeed"><strong>Copy calendar link</strong><span>For any other app that accepts a subscription link</span></button>`;

    const tips = [];
    $("syncWarn").innerHTML = "";
    if (DEV.inApp) {
      $("syncWarn").innerHTML = (`<div class="tip bad"><strong>Open this page in ${DEV.apple ? "Safari" : "Chrome"} first.</strong> You're in an app's built-in browser (like WhatsApp or Instagram), which blocks calendar links. Tap the <b>⋮</b> or <b>…</b> menu and choose <b>Open in ${DEV.apple ? "Safari" : "Chrome"}</b>, or <button type="button" class="linkbtn" id="copyPage">copy this page's link</button> and paste it in your browser.</div>`);
    }
    if (DEV.android) {
      tips.push(`<div class="tip"><strong>Android: after tapping Google Calendar</strong>
        <ol><li>A page asks <b>“Add calendar?”</b>: tap <b>Add</b>. If the Google Calendar <i>app</i> opens instead and nothing happens, go back, press and hold the button, choose <b>Open in new tab</b>, and tap <b>Add</b>.</li>
        <li>Open the Google Calendar app → <b>☰ menu → Settings</b> → tap <b>${esc(name)}</b> → turn <b>Sync</b> on. Android hides new calendars until you do this.</li>
        <li>Exams can take a few minutes to appear.</li></ol></div>`);
    } else if (DEV.ios) {
      tips.push(`<div class="tip"><strong>iPhone:</strong> tap <b>Apple Calendar</b>, then <b>Subscribe</b>, then <b>Add</b>. If you use the Google Calendar app instead, add it with Google Calendar, then visit <b>calendar.google.com/calendar/syncselect</b> in Safari and tick <b>${esc(name)}</b>.</div>`);
    } else {
      tips.push(`<div class="tip"><strong>Tip:</strong> after adding with Google Calendar here, the exams also appear on your Android phone. If they don't, open the Google Calendar app → <b>Settings</b> → <b>${esc(name)}</b> → turn <b>Sync</b> on.</div>`);
    }
    $("syncTips").innerHTML = tips.join("");
  }

  // ---------- Full table ----------
  function renderFull() {
    const lvl = state.fullLvl || state.lvl;
    $("fullLevels").innerHTML = LEVELS.map((l) => `<button type="button" data-l="${l}" aria-pressed="${l === lvl}">${l}</button>`).join("");
    $("fullTitle").textContent = `Full timetable · ${lvl} Level`;
    const head = `<thead><tr><th scope="col">Department</th>${T.days.map((d) => `<th scope="col">${d.short} ${d.label.split(" ")[0]}<small>${d.label.split(" ")[1]}</small></th>`).join("")}</tr></thead>`;
    const body = T.levels[lvl].map(([dept, ...rows]) => {
      const tds = T.days.map((_, d) => `<td>${rows.map((row, s) => {
        const c = row.split("|")[d];
        return c ? `<span title="${esc(meta(c))}"><i>${T.slots[s].short}</i>${esc(c)}</span>` : "";
      }).join("")}</td>`).join("");
      return `<tr class="${lvl === state.lvl && dept === state.dept ? "me" : ""}"><th scope="row">${esc(dept)}</th>${tds}</tr>`;
    }).join("");
    $("table").innerHTML = head + `<tbody>${body}</tbody>`;
  }

  // ---------- Search ----------
  function renderSearch() {
    const raw = $("q").value.trim();
    const out = $("results");
    if (raw.replace(/\s/g, "").length < 2) { out.innerHTML = ""; return; }
    const q = C.codeKey(raw);
    const words = raw.toLowerCase().split(/\s+/).filter(Boolean);
    const matches = (code) => {
      if (C.codeKey(code).includes(q)) return true;
      const hay = haystack(code);
      return words.every((w) => hay.includes(w));
    };
    const hits = C.allPapers(T).filter((p) => matches(p.code));
    if (!hits.length) { out.innerHTML = `<p class="empty">Nothing matches “${esc(raw)}”. Try a course code, part of the course name, or a lecturer's name.</p>`; return; }
    const groups = new Map();
    hits.forEach((h) => {
      const k = `${h.code}|${h.d}|${h.s}`;
      if (!groups.has(k)) groups.set(k, { ...h, who: [] });
      groups.get(k).who.push(h);
    });
    // "All 100 Level departments" instead of listing all 13 names
    const whoText = (who) => {
      const out = [];
      [...new Set(who.map((w) => w.lvl))].forEach((lvl) => {
        const here = who.filter((w) => w.lvl === lvl).map((w) => w.dept);
        out.push(here.length === T.levels[lvl].length && here.length > 2 ? `All ${lvl} Level departments` : here.map((d) => `${lvl}L ${d}`).join(", "));
      });
      return out.join(" · ");
    };
    const have = new Set(mine().papers.map((p) => C.codeKey(p.code)));
    const list = [...groups.values()].sort((a, b) => a.code.localeCompare(b.code) || a.d - b.d || a.s - b.s).slice(0, 40);
    out.innerHTML = `<div class="results">${list.map((g) => {
      const day = T.days[g.d], slot = T.slots[g.s];
      const inList = have.has(C.codeKey(g.code));
      const i = C.info(g.code);
      return `<div class="res"><div class="rc">${esc(g.code)}</div><div>${i.title ? `<div class="rt">${esc(i.title)}</div>` : ""}${i.lecturer ? `<div class="rl">${esc(i.lecturer)}</div>` : ""}<div class="rw">${day.day} ${day.label} · ${slot.label}</div><div class="rd">${esc(whoText(g.who))}</div></div>
        <div class="ra">${inList ? '<span class="muted">In your list</span>' : `<button class="btn small" type="button" data-add="${esc(g.code)}">Add to my exams</button>`}</div></div>`;
    }).join("")}</div>`;
  }

  // ---------- Extras ----------
  function addExtra(code) {
    let hit = C.lookup(T, code);
    if (!hit) {
      // Typed a course name instead of a code? Accept it if it points to exactly one course.
      const v = code.toLowerCase().trim();
      const byName = C.allCodes(T).filter((c) => C.info(c).title.toLowerCase() === v);
      const loose = byName.length ? byName : C.allCodes(T).filter((c) => C.info(c).title.toLowerCase().includes(v));
      if (loose.length === 1) hit = C.lookup(T, loose[0]);
      else if (loose.length > 1) { toast(`“${code}” matches ${loose.length} courses. Pick one from the list.`); return false; }
    }
    if (!hit) { toast(`“${code}” isn't on this timetable`); return false; }
    if (mine().papers.some((p) => C.codeKey(p.code) === C.codeKey(hit.code))) { toast(`${hit.code} is already in your timetable`); return false; }
    state.extras.push(hit.code);
    persist(); renderMine(); renderSearch();
    toast(`${hit.code} added to your exams`);
    return true;
  }

  // ---------- Misc ----------
  function toast(msg) {
    const el = $("toast");
    el.textContent = msg;
    el.classList.add("show");
    clearTimeout(toast.t);
    toast.t = setTimeout(() => el.classList.remove("show"), 2600);
  }
  async function copy(text, ok) {
    try { await navigator.clipboard.writeText(text); toast(ok); }
    catch (e) { window.prompt("Copy this:", text); }
  }
  function shareText() {
    const lines = [`ESTAM exams: ${state.lvl} Level ${state.dept}`, `Venue: ${T.venue}`, ""];
    mine().papers.forEach((p) => lines.push(`${p.day.short} ${p.day.label}, ${p.slot.label}: ${p.code}${p.title ? ` (${p.title})` : ""}${p.extra ? " [carry-over]" : ""}`));
    return lines.join("\n");
  }
  async function share() {
    const text = shareText();
    if (navigator.share) {
      try { await navigator.share({ title: "My ESTAM exam timetable", text, url: location.href }); return; }
      catch (e) { if (e && e.name === "AbortError") return; }
    }
    copy(`${text}\n\n${location.href}`, "Timetable copied. Paste it anywhere.");
  }

  function renderAll() { renderPickers(); renderMine(); renderFull(); renderSearch(); persist(); }

  // ---------- Events ----------
  $("levels").addEventListener("click", (e) => {
    const b = e.target.closest("button[data-l]"); if (!b) return;
    state.lvl = b.dataset.l;
    const row = T.levels[state.lvl].find((r) => r[0] === state.dept);
    state.dept = (row || T.levels[state.lvl][0])[0];
    state.fullLvl = null;
    renderAll();
  });
  $("dept").addEventListener("change", (e) => { state.dept = e.target.value; renderAll(); });
  $("fullLevels").addEventListener("click", (e) => { const b = e.target.closest("button[data-l]"); if (b) { state.fullLvl = b.dataset.l; renderFull(); } });
  $("q").addEventListener("input", renderSearch);
  $("results").addEventListener("click", (e) => { const b = e.target.closest("button[data-add]"); if (b) addExtra(b.dataset.add); });
  $("extraForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const v = $("extraInput").value.trim();
    if (v && addExtra(v)) $("extraInput").value = "";
  });
  $("chips").addEventListener("click", (e) => {
    const b = e.target.closest("button[data-remove]"); if (!b) return;
    state.extras = state.extras.filter((c) => c !== b.dataset.remove);
    persist(); renderMine(); renderSearch();
  });
  $("syncBtn").addEventListener("click", () => {
    const open = $("sync").hidden;
    $("sync").hidden = !open;
    $("syncBtn").setAttribute("aria-expanded", String(open));
  });
  $("syncLinks").addEventListener("click", (e) => { if (e.target.closest("#copyFeed")) copy(feedUrl(), "Calendar link copied"); });
  $("syncWarn").addEventListener("click", (e) => { if (e.target.closest("#copyPage")) copy(location.href, "Page link copied. Paste it in your browser."); });
  $("share").addEventListener("click", share);
  $("print").addEventListener("click", () => window.print());

  const setOffline = () => { $("offline").hidden = navigator.onLine !== false; };
  window.addEventListener("online", setOffline);
  window.addEventListener("offline", setOffline);
  setOffline();

  $("codes").innerHTML = C.allCodes(T).map((c) => `<option value="${esc(c)}">${esc(meta(c))}</option>`).join("");

  renderAll();
  setInterval(renderMine, 60000); // keeps "today", "done" and "past" current

  if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost")) {
    navigator.serviceWorker.register("/sw.js").catch(() => { /* offline support is optional */ });
  }
})();
