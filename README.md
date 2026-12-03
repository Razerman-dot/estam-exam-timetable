# ESTAM Exam Timetable

A small website for the ESTAM Formation University **First Semester Examination Timetable, 2026/2027 session** (14–22 December 2026, Administrative Building).

## Features

- Choose your level and department to see your papers, day by day, with times
- Live countdown to your next paper and an "in progress" badge during an exam
- **Add to calendar**: downloads an `.ics` file with reminders 12 hours and 1 hour before each paper
- Share or copy your timetable (works well for WhatsApp)
- Printable view of your own timetable
- Course search: type a code such as `CSC 101` to see when it is written and which departments write it
- Full timetable grid for each level
- Your choice is kept in the browser, and the link holds it too (e.g. `?level=300&dept=computer-science-it`), so you can send a classmate a link to their own timetable
- Dark mode follows the phone's setting

## Project structure

```
index.html   page layout
styles.css   styles (light, dark, print)
app.js       app logic
data.js      the timetable: edit this file when the school changes the timetable
favicon.svg
```

It's a static site with no build step and no dependencies.

## Editing the timetable

Open `data.js`. Each department has three strings, one each for the 9–11, 12–2 and 2–4 sittings. Each string holds seven slots separated by `|`, one per exam day (Mon 14, Tue 15, Wed 16, Thu 17, Fri 18, Mon 21, Tue 22 Dec). Leave a slot empty when there is no paper.

## Run locally

Open `index.html` in a browser, or serve the folder:

```
npx serve .
```

## Deploy on Vercel

1. Go to [vercel.com/new](https://vercel.com/new) and import this repository.
2. Framework preset: **Other**. Leave build command and output directory empty.
3. Click **Deploy**.

Each push to `main` redeploys the site automatically.
