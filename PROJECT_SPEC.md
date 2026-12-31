# Product specification

One Windows 11 PC, one owner, one persistent SQLite database. The free desktop website runs on loopback without internet during normal use. The owner controls local backups, restore, import and export. No account or external server is required.

## Core modules and acceptance examples

| Module | What the owner can do |
| --- | --- |
| Home Dashboard | See today's tasks, scheduled blocks, study minutes and habits. Open the underlying records from each summary. |
| JEE Command Center | Manage syllabus, study time, exams, backlogs and revisions through the six sections below. |
| Fitness and Gym | Plan a weekly split and dated workouts, record attendance, rest, hydration, bedtime and waking time, and keep optional food and wellbeing notes. Log Sunday activities and keep a private chronological archive of scans and clinician notes. |
| Reading Library | Organize books on Currently Reading, Wishlist and Completed shelves. Search by title or author, upload a local cover and keep a personal note on any shelf. |
| Tasks and To-do | Create and edit a name, High/Medium/Low priority, deadline and optional note. Complete, reopen or delete tasks. Sort pending and completed lists by priority or deadline. Show all-day deadlines in Calendar. |
| Calendar | Place and move manual time blocks, link tasks and flag overlapping blocks without silently moving them. |
| Habits | Create and edit a name, start date and daily, selected-weekday or weekly frequency. Check off scheduled dates, review monthly consistency and current/longest streaks, and archive while retaining history. |
| Analytics | Open a standalone weekly, monthly, yearly or custom-period review. Explore cross-module graphs, historical trends, period comparisons and factual monthly summaries. |
| Customization Studio | Manage module visibility, arrange dashboard cards, personalize the banner, rename and reorder navigation, select a landing page, and preview or restore appearance settings. Dashboard, Customization and Settings are always accessible. |
| Settings and data | Export records, merge compatible archives, restore backups and use Clean Start to remove experimental activity, preserve configuration while resetting records, or return to factory defaults. Each reset requires an exact preview, typed confirmation and a verified full-database safety copy. |

## Shared behavior

### Settings in V1

General preferences control calendar display and the first weekday for Calendar, Study Log and Analytics. In-app reminders can be switched independently for exams, pending results, revisions, task deadlines and manual calendar events. The header lists reminders while the page is open.

Data management provides workspace export, reviewed import, Study Log and Tasks CSV downloads and Clean Start. Backup and restore shows the local destination and latest successful backup. Users can enable daily backups while the local server runs. Full workspace restore includes records, files and personalization. Privacy and About identify local storage, the installed version, changelog and an optionally configured repository link.

### Analytics in V1

The review center has Overview, JEE, Fitness, Productivity and Reading tabs. Presets cover this week, last week, this month and last month. Custom ranges support longer reviews, including whole years. The monthly narrative describes the month through the selected end date. Reading also shows the current year's dated completions.

Study totals sum session minutes. Syllabus percentages use the Chapter Tracker calculation. Mock scores use the stored subject maxima and allow negative marks. Revisions use their actual completion dates. Task timeliness compares a dated completion with its stored deadline; general habit rates use scheduled occurrences. Gym attendance counts unique dates, combining dated workouts and daily tracker entries. Sleep uses the recorded bedtime and wake-up time.

Current shelf and syllabus views are snapshots. Historical workout plans use the current weekly split from its saved start date. Book shelf transitions are dated automatically going forward. Earlier completed books without recorded completion dates stay outside period totals. Task creation and backlog creation/resolution dates follow the same rule.

Use local dates for calendar weeks (Monday by default), calendar months, calendar years and inclusive custom ranges. Label both ranges in every comparison. Compare completed periods with their predecessors, custom ranges with the preceding equal-length range, and ongoing periods with the corresponding elapsed part of the preceding period.

Build graphs and accessible tables from existing dated SQLite records. For example, align study hours, completed revisions and gym attendance on a common time axis with separate units. Count each source record once even when Calendar also displays it. A current shelf status cannot establish when a book was finished. Label current snapshots separately from historical trends.

Generate factual monthly summaries locally from the same totals and differences. Identify missing history and undefined percentage changes. The review center is read-only and requires no duplicate tracking, combined life score or external AI service.

### Deferred scope

Goals & Records and Personal Journal move to V2. Running records and notes within existing modules remain in V1. Cross-device synchronization is an optional future proposal.

### JEE Command Center

1. **Overview** shows today's study duration, calendar week and month totals, subject distribution, overall and class-wise completion, upcoming revisions and exams, priority backlogs and the latest mock result.
2. **Chapter Tracker** preloads 54 editable Paper 1 units from the [official NTA JEE Main 2027 syllabus](https://jeemain.nta.nic.in/document/syllabus-2027/). Class 11 and 12 assignments are editable planning defaults, including for cross-class units. Every imported unit starts as JEE only. The owner may add Board chapters or select JEE + Board. Track theory and class notes completion, NCERT, Aakash and PYQ percentages, chapter test status and date, linked revision history and summed linked study minutes. Automatic completion averages the six activity scores equally, with completed tests worth 100. An optional manual percentage supersedes the average until cleared.
3. **Study Log** records date, subject, duration, optional chapter, activity type and session notes. Manual entry, stopwatch and Pomodoro save through the same log.
4. **Exams & Mock Tests** schedule a name, category, date and portion linked by chapter ID. Show countdown and average portion completion. Surface the exam in Calendar. From exam day onwards remind the owner in-app to enter results. Save marks and maximum marks per subject, derive totals and store a reflection about what went well or poorly. Complete the existing exam ID in place.
5. **Backlogs** store only subject, chapter, priority, target completion date and completion status.
6. **Revisions** support manual scheduling, scheduled and completed dates, status, revision notes and per-chapter history.

These requirements apply to the Windows loopback app and its local SQLite database. New syllabus records begin with zero progress. Earlier sessions remain unlinked until explicitly associated.

Save locally and acknowledge only after a successful write. Use local calendar dates. Sum study minutes before rounding. Calculate chapter completion from active chapters and show an empty state when no chapters exist. Use accessible keyboard controls and maintain the premium dark desktop sidebar.

The table describes product targets. [README](README.md) lists implemented workflows. The [roadmap](ROADMAP.md) prioritizes Home and JEE, then expands each module.

Pending revisions are due throughout their scheduled local day and become overdue the following day. History filters use completion dates. SQLite enforces one revision per chapter, date and time slot. Completion, optional study logging and an explicitly chosen follow-up are saved together.
