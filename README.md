# ESTAM Exam Timetable

Website for the ESTAM Formation University **First Semester Examination Timetable, 2026/2027 session**.
**Live site:** https://estam-exam-timetable.vercel.app

Exams run **Monday 14 to Tuesday 22 December 2026**, in three sittings (9 AM – 11 AM, 12 PM – 2 PM, 2 PM – 4 PM), at the **Administrative Building**.

## What students can do

- Choose their level and department to see every paper, by day, with times
- See a live countdown to their next paper, an "in progress" badge during exams, and papers marked done afterwards
- **Sync to calendar**: subscribe in Google Calendar, Apple Calendar or Outlook, or with any app that accepts a calendar link. The calendar updates itself if the timetable changes. Every paper has reminders the evening before and one hour before.
- Add **carry-over courses** to their list. These also go into their calendar, and any clashes are flagged.
- See each paper's course title and lecturer, and search by code, course name or lecturer
- Share their timetable (WhatsApp-friendly), print it, or send a link that opens straight to their department
- Use it offline after the first visit, and install it to their home screen
- See the full timetable grid for each level
- Switch between light, dark and auto (follows the device) with the button in the header. The choice is remembered.

## Project structure

```
index.html            welcome page (/)
timetable.html        the timetable (/timetable)
landing.js            welcome page logic: quick picker, countdown
redirect.js           sends old /?level=… links to /timetable
theme.js              light / dark / auto switch
styles.css            styles (light, dark, print)
app.js                timetable page logic
core.js               shared logic: lookups, clash detection, data checks, .ics builder
courses.js            course title + lecturer for each code (from the departmental timetables)
data.js               THE TIMETABLE: the only file to edit when the school changes something
api/calendar.js       calendar feed served at /cal/<level>/<department>.ics
sw.js                 offline support
tests/                npm test checks the data against the PDF and tests the calendar feed
scripts/dev-server.js local preview with working calendar feeds
timetable-2026-2027-first-semester.pdf   the official source
```

There are no dependencies and no build step.

## Changing the timetable

1. Edit `data.js`. Each department has three strings (9 AM – 11 AM, 12 PM – 2 PM, 2 PM – 4 PM), and each string has seven slots separated by `|`, one per exam day: Mon 14, Tue 15, Wed 16, Thu 17, Fri 18, Mon 21, Tue 22. Leave a slot empty when there's no paper.
2. Set `updated` to today's date and add 1 to `version`. Subscribed calendars use `version` to replace old events with the new ones.
3. Run `npm test`. If you moved a paper on purpose, update the spot check in `tests/timetable.test.js` too.
4. Push. Vercel redeploys within about a minute, and subscribed calendars pick up the change on their next refresh (Google can take a few hours).

The site checks the data every time it loads. If a row has the wrong number of slots, or a code is badly formed, it shows a red notice instead of quietly displaying wrong days.

## Known issue in the official PDF

**ACC 303** (300 Level) is scheduled for **Thursday 17 Dec, 2 PM – 4 PM** for Accounting but **Friday 18 Dec, 2 PM – 4 PM** for Business Administration. The site shows both exactly as printed and flags the paper so students can confirm with the exams office.

## Safety checks on GitHub

`.github/workflows/test.yml` runs the tests on every push and pull request to `main`. To stop a broken timetable from going live:

1. On GitHub, open **Settings → Branches → Add branch ruleset** (or **Add rule**) for `main`.
2. Turn on **Require a pull request before merging** and **Require status checks to pass**, then add the **npm test** check.
3. Make changes on a branch and open a pull request. It can only be merged once the check is green. Vercel builds a preview link for each pull request, so you can look at it before merging.

Turn on two-factor sign-in for both your GitHub and Vercel accounts.

## Run locally

```
npm start        # http://localhost:3000, with working calendar feeds
npm test
```

Add `?now=2026-12-15T10:00%2B01:00` to the URL to preview the page as it will look at that moment.

## Deploy on Vercel

1. Go to [vercel.com/new](https://vercel.com/new) and import this repository.
2. Framework preset: **Other**. Leave the build command and output directory empty.
3. Click **Deploy**.

Every push to `main` redeploys. `vercel.json` sets the calendar URLs, security headers and caching.
