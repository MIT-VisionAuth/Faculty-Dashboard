=====================================================
        VisionAuth - Faculty Dashboard
        Smart Attendance Using Face Recognition
        MIT Academy of Engineering, Alandi, Pune
=====================================================

1. ABOUT THE PROJECT
--------------------
VisionAuth is a smart attendance system that uses face recognition
to reduce manual roll calls and proxy attendance.

The Faculty Dashboard is the teacher's side of the system. A faculty
member can record attendance, check results, follow student
performance, handle requests and create reports. It uses the same
theme as the VisionAuth Student Portal.


2. TECHNOLOGY USED
------------------
- HTML5                 : page structure
- CSS3                  : design, dark mode, mobile layout
- JavaScript (ES modules): features and logic
- Chart.js              : attendance charts
- Lucide                : icons
- jsPDF                 : PDF reports
- Browser localStorage  : saving demo data


3. FEATURES
-----------
Overview
  Class attendance percentage, today's classes, weekly trend,
  students below 75% and pending work.

Take Attendance
  Select date, subject and time. Preview a class photo, run demo
  recognition or import a CSV file. Correct marks by hand, save a
  draft or finalise. The same session is not created twice.

Attendance Records
  View past sessions, filter by subject and correct mistakes.
  A reason is required to change a finalised session.

Students
  Search by name or PRN, filter by attendance, view subject-wise
  percentage and add private mentoring notes.

My Timetable
  Weekly teaching schedule.

Student Requests
  Approve or reject attendance correction and leave requests.

Face Datasets
  Approve a student's face dataset or ask for a retake.

Reports
  Attendance register, summary and defaulter list in CSV, PDF
  or printed form.

Announcements, Profile and Settings
  Post class notices, view faculty details, change theme and
  attendance rules, and see the activity log.


4. HOW TO RUN
-------------
Method A: VS Code
  1. Extract the zip file.
  2. Open the Faculty-Dashboard folder in VS Code.
  3. Install the "Live Server" extension.
  4. Right-click index.html and select "Open with Live Server".

Method B: Python
  1. Extract the zip file.
  2. Open a terminal inside the Faculty-Dashboard folder.
  3. Run:  python -m http.server 5500
  4. Open: http://localhost:5500

Note: Double-clicking index.html will not work.


5. HOW TO USE
-------------
1. Open the dashboard and check the Overview page.
2. Click "Take attendance".
3. Choose the date, subject and start time.
4. Click "Run recognition (demo)" or import a CSV file.
5. Check each student and correct any wrong mark.
6. Click "Finalise attendance".
7. Open Reports to download the register or defaulter list.

CSV format for import:
    prn,status
    DEMO-2025-001,Present
    DEMO-2025-002,Absent


6. FOLDER STRUCTURE
-------------------
Faculty-Dashboard/
  index.html      Main page
  login.html      Signed-out page
  config.js       Basic settings
  css/            Theme and layout files
  js/             One file for each feature area
  assets/         Fonts, icons and libraries
