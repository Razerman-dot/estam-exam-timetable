(() => {
  "use strict";
  const T = window.TIMETABLE;
  const LEVELS = Object.keys(T.levels);
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const slug = (s) => s.toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  const norm = (s) => s.toUpperCase().replace(/\s+/g, "");

  const at = (date, hhmm) => new Date(`${date}T${hhmm}:00${T.tzOffset}`);

  // Build a flat list of every paper for search and lookups
  const ALL = [];
  LEVELS.forEach((lvl) => T.levels[lvl].forEach(([dept, ...slots]) => {
    slots.forEach((row, s) => row.split("|").forEach((code, d) => {
      if (code) ALL.push({ lvl, dept, code, d, s });
    }));
  }));

  // ---------- State ----------
  const state = { lvl: "100", dept: T.levels["100"][0][0], fullLvl: null };
  const params = new URLSearchParams(location.search);
  let saved = null;
  try { saved = JSON.parse(localStorage.getItem("estam-exams") || "null"); } catch (e) { /* ignore */ }
  const fromUrl = params.get("level") && T.levels[params.get("level")];
  if (fromUrl) {
    state.lvl = params.get("level");
    const d = T.levels[state.lvl].find((r) => slug(r[0]) === params.get("dept"));
    state.dept = d ? d[0] : T.levels[state.lvl][0][0];
  } else if (saved && T.levels[saved.lvl]) {
    state.lvl = saved.lvl;
    state.dept = saved.dept;
  }

  function myPapers() {
    const row = T.levels[state.lvl].find((r) => r[0] === state.dept) || T.levels[state.lvl][0];
    state.dept = row[0];
    const out = [];
    T.days.forEach((day, d) => T.slots.forEach((slot, s) => {
      const code = row[s + 1].split("|")[d];
      if (code) out.push({ code, day, slot, start: at(day.date, slot.start), end: at(day.date, slot.end) });
    }));
    return out;
  }

  function persist() {
    try { localStorage.setItem("estam-exams", JSON.stringify({ lvl: state.lvl, dept: state.dept })); } catch (e) { /* ignore */ }
    const url = new URL(location.href);
    url.searchParams.set("level", state.lvl);
    url.searchParams.set("dept", slug(state.dept));
    history.replaceState(null, "", url.pathname + url.search + url.hash);
  }

  // ---------- Pickers ----------
  function renderPickers() {
    $("levels").innerHTML = LEVELS.map((l) => `<button type="button" data-l="${l}" aria-pressed="${l === state.lvl}">${l} Level</button>`).join("");
    $("dept").innerHTML = T.levels[state.lvl].map(([n]) => `<option${n === state.dept ? " selected" : ""}>${esc(n)}</option>`).join("");
  }

  // ---------- My exams ----------
  const todayKey = () => {
    const now = new Date(Date.now() + 60 * 60 * 1000); // shift to WAT, then read as UTC
    return now.toISOString().slice(0, 10);
  };

  function renderMine() {
    const papers = myPapers();
    const now = new Date();
    const tk = todayKey();
    $("myTitle").textContent = `${state.lvl} Level · ${state.dept}`;
    $("mySub").textContent = `${papers.length} paper${papers.length === 1 ? "" : "s"} · ${T.venue}`;
    $("myList").innerHTML = T.days.map((day) => {
      const list = papers.filter((p) => p.day === day);
      const past = at(day.date, "16:00") < now;
      const cls = ["day", past ? "past" : "", day.date === tk ? "today" : ""].join(" ");
      const body = list.length
        ? list.map((p) => {
            const live = p.start <= now && now < p.end;
            return `<div class="paper"><span class="time">${p.slot.label}</span><span class="pcode">${esc(p.code)}</span>${live ? '<span class="tag">In progress</span>' : ""}</div>`;
          }).join("")
        : `<span class="free">No exam</span>`;
      return `<li class="${cls}"><div class="dname">${day.day}<small>${day.label}${day.date === tk ? " · Today" : ""}</small></div><div class="papers">${body}</div></li>`;
    }).join("");
    renderNext(papers);
  }

  // ---------- Next up / countdown ----------
  let tick = null;
  function renderNext(papers) {
    clearInterval(tick);
    const box = $("next");
    const draw = () => {
      const now = new Date();
      const live = papers.find((p) => p.start <= now && now < p.end);
      const next = papers.find((p) => p.start > now);
      if (live) {
        const mins = Math.ceil((live.end - now) / 60000);
        box.innerHTML = `<div class="next-card live"><div><p class="lbl">Happening now</p><div class="code">${esc(live.code)}</div><p class="when">${live.slot.label} · ends in ${mins} min · ${T.venue}</p></div></div>`;
        return;
      }
      if (!next) {
        box.innerHTML = papers.length
          ? `<div class="next-card over"><div><p class="lbl">All done</p><p class="when">Your ${papers.length} papers for this semester are finished. Well done.</p></div></div>`
          : "";
        return;
      }
      const ms = next.start - now;
      const d = Math.floor(ms / 864e5), h = Math.floor(ms / 36e5) % 24, m = Math.floor(ms / 6e4) % 60, s = Math.floor(ms / 1e3) % 60;
      const idx = papers.indexOf(next);
      box.innerHTML = `<div class="next-card"><div><p class="lbl">${idx === 0 ? "Your first paper" : "Next paper"}</p><div class="code">${esc(next.code)}</div><p class="when">${next.day.day} ${next.day.label} · ${next.slot.label} · ${T.venue}</p></div>
        <div class="count" aria-label="Time left">
          <div><b>${d}</b><span>days</span></div><div><b>${h}</b><span>hrs</span></div><div><b>${m}</b><span>min</span></div><div><b>${s}</b><span>sec</span></div>
        </div></div>`;
    };
    draw();
    tick = setInterval(draw, 1000);
  }

  // ---------- Full table ----------
  function renderFull() {
    const lvl = state.fullLvl || state.lvl;
    $("fullLevels").innerHTML = LEVELS.map((l) => `<button type="button" data-l="${l}" aria-pressed="${l === lvl}">${l}</button>`).join("");
    $("fullTitle").textContent = `Full timetable · ${lvl} Level`;
    const head = `<thead><tr><th>Department</th>${T.days.map((d) => `<th>${d.short} ${d.label.split(" ")[0]}<small>${d.label.split(" ")[1]}</small></th>`).join("")}</tr></thead>`;
    const body = T.levels[lvl].map(([dept, ...slots]) => {
      const cells = T.days.map((_, d) => slots.map((row, s) => {
        const c = row.split("|")[d];
        return c ? `<span><i>${T.slots[s].short}</i>${esc(c)}</span>` : "";
      }).join("")).map((c) => `<td>${c}</td>`).join("");
      return `<tr class="${lvl === state.lvl && dept === state.dept ? "me" : ""}"><th scope="row">${esc(dept)}</th>${cells}</tr>`;
    }).join("");
    $("table").innerHTML = head + `<tbody>${body}</tbody>`;
  }

  // ---------- Search ----------
  function renderSearch() {
    const raw = $("q").value.trim();
    const out = $("results");
    if (raw.length < 2) { out.innerHTML = ""; return; }
    const q = norm(raw);
    const hits = ALL.filter((p) => norm(p.code).includes(q));
    if (!hits.length) { out.innerHTML = `<p class="empty">No course matches “${esc(raw)}”. Check the code and try again.</p>`; return; }
    const groups = new Map();
    hits.forEach((h) => {
      const k = `${h.code}|${h.d}|${h.s}`;
      if (!groups.has(k)) groups.set(k, { ...h, who: [] });
      groups.get(k).who.push(`${h.lvl}L ${h.dept}`);
    });
    const list = [...groups.values()].sort((a, b) => a.code.localeCompare(b.code) || a.d - b.d || a.s - b.s).slice(0, 40);
    out.innerHTML = `<div class="results">${list.map((g) => {
      const day = T.days[g.d], slot = T.slots[g.s];
      return `<div class="res"><div class="rc">${esc(g.code)}</div><div><div class="rw">${day.day} ${day.label} · ${slot.label}</div><div class="rd">${esc(g.who.join(", "))}</div></div></div>`;
    }).join("")}</div>`;
  }

  // ---------- Actions ----------
  function toast(msg) {
    const t = $("toast");
    t.textContent = msg;
    t.classList.add("show");
    clearTimeout(toast.t);
    toast.t = setTimeout(() => t.classList.remove("show"), 2200);
  }

  const icsDate = (d) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  function downloadIcs() {
    const papers = myPapers();
    if (!papers.length) { toast("No exams to add"); return; }
    const stamp = icsDate(new Date());
    const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//ESTAM//Exam Timetable//EN", "CALSCALE:GREGORIAN", "METHOD:PUBLISH", `X-WR-CALNAME:ESTAM exams ${state.lvl}L`];
    papers.forEach((p) => {
      lines.push("BEGIN:VEVENT",
        `UID:${p.day.date}-${p.slot.id}-${p.code.replace(/\s/g, "")}-${state.lvl}@estam-exams`,
        `DTSTAMP:${stamp}`, `DTSTART:${icsDate(p.start)}`, `DTEND:${icsDate(p.end)}`,
        `SUMMARY:${p.code} exam`, `LOCATION:${T.venue}\\, ESTAM Formation University`,
        `DESCRIPTION:${state.lvl} Level ${state.dept.replace(/,/g, "\\,")} · ${T.title}`,
        "BEGIN:VALARM", "TRIGGER:-PT12H", "ACTION:DISPLAY", `DESCRIPTION:${p.code} exam tomorrow`, "END:VALARM",
        "BEGIN:VALARM", "TRIGGER:-PT1H", "ACTION:DISPLAY", `DESCRIPTION:${p.code} exam in 1 hour`, "END:VALARM",
        "END:VEVENT");
    });
    lines.push("END:VCALENDAR");
    const blob = new Blob([lines.join("\r\n")], { type: "text/calendar;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `estam-exams-${state.lvl}-${slug(state.dept)}.ics`;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
    toast("Calendar file downloaded — open it to add your exams");
  }

  function shareText() {
    const lines = [`ESTAM exams — ${state.lvl} Level ${state.dept}`, `Venue: ${T.venue}`, ""];
    myPapers().forEach((p) => lines.push(`${p.day.short} ${p.day.label}, ${p.slot.label}: ${p.code}`));
    return lines.join("\n");
  }
  async function share() {
    const text = shareText();
    const url = location.href;
    if (navigator.share) {
      try { await navigator.share({ title: "My ESTAM exam timetable", text, url }); return; } catch (e) { if (e.name === "AbortError") return; }
    }
    try { await navigator.clipboard.writeText(`${text}\n\n${url}`); toast("Timetable copied — paste it anywhere"); }
    catch (e) { toast("Could not copy on this browser"); }
  }

  // ---------- Wire up ----------
  function renderAll() { renderPickers(); renderMine(); renderFull(); persist(); }

  $("levels").addEventListener("click", (e) => {
    const b = e.target.closest("button"); if (!b) return;
    state.lvl = b.dataset.l; state.dept = (T.levels[state.lvl].find((r) => r[0] === state.dept) || T.levels[state.lvl][0])[0];
    state.fullLvl = null; renderAll();
  });
  $("dept").addEventListener("change", (e) => { state.dept = e.target.value; renderAll(); });
  $("fullLevels").addEventListener("click", (e) => { const b = e.target.closest("button"); if (!b) return; state.fullLvl = b.dataset.l; renderFull(); });
  $("q").addEventListener("input", renderSearch);
  $("ics").addEventListener("click", downloadIcs);
  $("share").addEventListener("click", share);
  $("print").addEventListener("click", () => window.print());

  renderAll();
  // Refresh past/today styling every minute
  setInterval(renderMine, 60000);
})();
