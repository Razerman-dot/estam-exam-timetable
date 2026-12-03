(() => {
  "use strict";
  const T = window.TIMETABLE;
  const C = window.ExamCore;
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const LEVELS = Object.keys(T.levels);
  const params = new URLSearchParams(location.search);
  const nowParam = params.get("now") ? new Date(params.get("now")) : null;
  const shift = nowParam && !isNaN(nowParam) ? nowParam.getTime() - Date.now() : 0;
  const now = () => new Date(Date.now() + shift);

  // ---------- Quick picker (remembers the timetable page's last choice) ----------
  let saved = null;
  try { saved = JSON.parse(localStorage.getItem("estam-exams-v2") || "null"); } catch (e) { /* ignore */ }
  const state = { lvl: LEVELS[0], dept: T.levels[LEVELS[0]][0][0] };
  if (saved && T.levels[saved.lvl]) {
    state.lvl = saved.lvl;
    const row = C.findDept(T, saved.lvl, saved.dept);
    if (row) state.dept = row[0];
  }

  function render() {
    $("qLevels").innerHTML = LEVELS.map((l) => `<button type="button" data-l="${l}" aria-pressed="${l === state.lvl}">${l} Level</button>`).join("");
    $("qDept").innerHTML = T.levels[state.lvl].map(([n]) => `<option value="${esc(C.slug(n))}"${n === state.dept ? " selected" : ""}>${esc(n)}</option>`).join("");
    $("qLevel").value = state.lvl;
    const href = `/timetable?level=${state.lvl}&dept=${C.slug(state.dept)}`;
    $("ctaGo").href = href;
  }
  $("qLevels").addEventListener("click", (e) => {
    const b = e.target.closest("button[data-l]"); if (!b) return;
    state.lvl = b.dataset.l;
    const row = T.levels[state.lvl].find((r) => r[0] === state.dept);
    state.dept = (row || T.levels[state.lvl][0])[0];
    render();
  });
  $("qDept").addEventListener("change", (e) => {
    const row = C.findDept(T, state.lvl, e.target.value);
    if (row) state.dept = row[0];
    render();
  });
  render();

  if (saved && C.findDept(T, saved.lvl, saved.dept)) {
    const row = C.findDept(T, saved.lvl, saved.dept);
    const r = $("resume");
    r.hidden = false;
    r.innerHTML = `Welcome back. <a href="/timetable?level=${esc(saved.lvl)}&dept=${esc(C.slug(row[0]))}">Continue to ${esc(saved.lvl)} Level · ${esc(row[0])} →</a>`;
  }

  // ---------- Countdown strip ----------
  const first = C.at(T, T.days[0].date, T.slots[0].start);
  const last = C.at(T, T.days[T.days.length - 1].date, T.slots[T.slots.length - 1].end);
  function draw() {
    const t = now();
    const box = $("stripCount");
    if (t < first) {
      const ms = first - t;
      const d = Math.floor(ms / 864e5), h = Math.floor(ms / 36e5) % 24, m = Math.floor(ms / 6e4) % 60;
      box.innerHTML = `<span class="sc-lbl">Exams begin in</span><span class="sc-num"><b>${d}</b><small>days</small><b>${h}</b><small>hrs</small><b>${m}</b><small>min</small></span>`;
    } else if (t < last) {
      const today = C.dateKey(T, t);
      const idx = T.days.findIndex((d) => d.date === today);
      box.innerHTML = idx >= 0
        ? `<span class="sc-lbl">Exams in progress</span><span class="sc-num"><b>Day ${idx + 1}</b><small>of ${T.days.length}</small></span>`
        : `<span class="sc-lbl">Exams in progress</span><span class="sc-num"><b>Weekend</b><small>break</small></span>`;
    } else {
      box.innerHTML = `<span class="sc-lbl">First semester exams</span><span class="sc-num"><b>Done</b><small>well done!</small></span>`;
    }
  }
  draw();
  setInterval(draw, 30000);

  if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost")) {
    navigator.serviceWorker.register("/sw.js").catch(() => {});
  }
})();
