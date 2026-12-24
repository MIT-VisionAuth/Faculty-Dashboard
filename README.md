# VisionAuth – Faculty Portal
Static HTML, CSS and JavaScript (ES modules), sharing the Student Portal theme. Demo mode only.

## Run
- VS Code: open this folder, right-click `index.html` → **Open with Live Server**.
- Or `python -m http.server 5500`, then open http://localhost:5500
Opening `index.html` directly from disk does not work.

## Pages
Overview, Take Attendance, Attendance Records, Students, Timetable, Student Requests, Face Datasets,
Reports (CSV, PDF, print), Announcements, Profile, Settings with activity log.

## Not connected yet
- No backend, authentication or role checks. All names and records are fictional.
- Face recognition is simulated. Import a CSV (`prn`, optional `status`) for real results.
- Changes are saved in this browser only and are not shared with the Student Portal.
- To connect a backend, replace the functions in `js/data.js` with API calls.
