// Links shared before the welcome page existed looked like /?level=300&dept=...
// Send those straight to the timetable so they keep working.
(function () {
  if (/[?&]level=/.test(location.search)) location.replace("/timetable" + location.search + location.hash);
})();
