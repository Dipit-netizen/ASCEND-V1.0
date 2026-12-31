# ASCEND

<img src="public/assets/ascend-v1.png" alt="ASCEND gold star and lavender summit" width="88">

**A local-first personal workspace for Windows 11.** Plan a study session, link it to a JEE chapter, and see the time appear in the dashboard and weekly review. Tasks, habits, workouts and books share the same calendar and local database. Everyday use works offline without accounts, subscriptions or hosted services.

![ASCEND dashboard with its mountain banner and six module summaries populated with synthetic records](preview.png)

## Features

| Workspace | What you can do |
|---|---|
| Dashboard and Calendar | Review today's schedule in a read-only hub. Open a monthly calendar or daily timetable and follow a scheduled item to its source. |
| JEE Command Center | Track editable chapters, log study manually or with a stopwatch or Pomodoro timer, schedule exams, record results, and manage backlogs and revisions. |
| Tasks and Habits | Prioritize deadlines, complete tasks, and track habits on their scheduled days. |
| Fitness and Reading | Plan weekly workouts, log activity and sleep, archive local health documents, and organize books, covers and personal reviews. |
| Analytics | Compare weekly, monthly or custom periods using saved activity across modules. |
| Customization and Settings | Arrange the dashboard, rename or hide modules, set display preferences, export records and manage verified local backups. |

![JEE Chapter Tracker with subject cards, filters and synthetic chapter progress](chapter-tracker-preview.png)

Both screenshots were captured from disposable test workspaces. A normal installation starts with syllabus definitions and an empty activity history.

## Installation

Use **Windows 11**, **Node.js 24** with npm, and **Microsoft Edge** for the app-style window and browser tests. Download or clone the source into a local folder. Open PowerShell in the folder containing `package.json` and run:

```powershell
npm.cmd ci
npm.cmd run build
npm.cmd run desktop:install
```

The initial dependency installation needs internet access. Double-click the new **ASCEND** desktop shortcut. For a foreground server, run `npm.cmd start` and open [ASCEND on this PC](http://127.0.0.1:4310). Run `npm.cmd run verify` in a second terminal to check the running build. Run `npm.cmd test` after building to exercise the application with disposable data.

## Technology and architecture

| Layer | Implementation |
|---|---|
| Frontend | React, TypeScript, locally bundled CSS and Lucide icons; Recharts loads for Analytics. Vite builds the production assets. |
| Local server | Node.js serves the compiled frontend and same-origin HTTP API on IPv4 loopback. |
| Storage | Node's SQLite interface persists module records, preferences, covers and uploaded documents in one local database. Calendar and Analytics derive their views from those records. |
| Desktop and verification | Windows Script Host installs the per-user shortcut. The launcher checks server health before opening Edge. Playwright and Node assertions exercise isolated workspaces. |

See the [architecture](ARCHITECTURE.md) for module boundaries and recovery behavior.

## Privacy and limitations

- Data lives in `%LOCALAPPDATA%\ASCEND`, outside the source tree. The app has no telemetry, cloud account or runtime API dependency.
- SQLite, attachments and backups are **unencrypted**. Use a private Windows account and backup folder. Loopback restricts network exposure; local users or processes with sufficient access can still read files.
- V1 targets one PC. Cross-device sync is deferred. Reminders require an open page; automatic backups require a running server.
- Portable archives support up to **255 MiB**. Larger backups use a verified SQLite file and require stopped-server recovery. Older records with missing dates limit historical comparisons; workout plans in past reports may be reconstructed.
- The production build and isolated restart tests pass. Physical Windows reboot and abrupt power-loss recovery remain manual release checks. See the [release audit](RELEASE_AUDIT.md).

## Development roadmap

V1 brings together the dashboard, JEE workflows and everyday modules. Current stabilization focuses on the Windows cold-start rehearsal, recovery verification and accessibility. Journal and Goals & Records are deferred to V2. Cross-device synchronization remains a future design decision. See the [roadmap](ROADMAP.md) and [changelog](CHANGELOG.md).

## License

A project license has not been selected. Third-party packages retain their own licenses. See [GitHub's licensing guide](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/licensing-a-repository).

## Launch

**Double-click ASCEND on the Windows desktop.** The North Star shortcut starts the built website if necessary, verifies the server, then opens an Edge app window. A repeat launch reuses the running server and may open another window. Closing the window leaves the server available on this PC. Each device boot requires only a new click.

To install or repair your own shortcut from the project folder, run `npm.cmd run desktop:install`. Keep the project folder in place afterward. The shortcut points to the project and uses its North Star icon. Installation writes to the current user's Windows Desktop, including a Desktop redirected by Windows. The database stays under LocalAppData.

To stop ASCEND, save any pending edits, close its windows and run **`npm.cmd run desktop:stop`** in the project folder. The local server drains requests and closes SQLite. This also works for an updated server started with `npm.cmd start`. If an older server occupies the port, stop it using its original terminal or the verified-process instructions below. The launcher leaves an unidentified listener alone.

The launcher requires Node 24, the built production files, and Windows Script Host for the shortcut. It never builds or downloads anything at launch. If Windows Script Host is unavailable, `npm.cmd run desktop` starts the same verified app from the terminal. If Edge is absent from its standard install locations, ASCEND opens in the default browser.

### Physical reboot rehearsal with synthetic data

1. In the project folder run `cscript.exe //nologo ASCEND.vbs /install /rehearsal`. This creates a separate **ASCEND Rehearsal** desktop shortcut. It uses port **14310**, a separate Edge profile, and **%LOCALAPPDATA%\ASCEND-Rehearsal** for its SQLite database and backups.
2. Double-click **ASCEND Rehearsal**. In Settings → Data management confirm the database path ends in **ASCEND-Rehearsal\ascend.sqlite**. Add a task named **Reboot check** and change one general preference. Run `node verify-production.mjs --rehearsal` from the project folder.
3. Save your work in all Windows apps. Close the rehearsal window and run `node desktop.mjs stop --rehearsal`. When convenient, restart Windows yourself.
4. After signing in, double-click **ASCEND Rehearsal**. Confirm the app window opens, the task and preference survived, and the verification command passes again. Close the rehearsal window and stop it with the same rehearsal stop command. The rehearsal workspace can remain on disk for later checks.

### Updating a running installation

1. Finish or pause any active study timer. Close ASCEND tabs and stop the foreground server with Ctrl+C. For a background instance, use the process identification instructions below.
2. In the project folder, run `npm.cmd run build` and wait for a successful exit. This builds the production site in `dist/current`. Run `npm.cmd test` to verify the build against disposable workspaces.
3. Start the new server with `npm.cmd start`. In a second terminal in the same folder, run `npm.cmd run verify`. It checks that the running server serves the exact built assets and the expected profile and Settings APIs. Reopen the local website after verification.

Each server process keeps the frontend bundle it loaded at startup. Building a newer frontend does not hot-update an older running process. After a Windows restart, start the server again and run the verification command.

### Restoring larger backups

Portable JSON downloads and local portable backups support up to **255 MiB inclusive**, measured as serialized UTF-8 bytes. If an export exceeds this limit, use **Settings → Backup and restore → Create local backup**. Large manual, automatic and pre-restore safety backups use a verified standalone SQLite file. Its filename and folder appear in Settings. This avoids requiring the browser to import very large embedded scans.

To recover a native backup, stop ASCEND and close its tabs. Preserve the current workspace by renaming its entire folder, including any SQLite sidecar files. Create an empty workspace folder at the original location and copy the chosen backup into it as `ascend.sqlite`. Keep the original backup and renamed folder. Start ASCEND, run `npm.cmd run verify`, and check the expected records and attachments. Use the Settings restore picker for portable JSON archives.

Use Node 24. From the project folder, run `npm.cmd ci` once if dependencies are missing. Initial downloads need internet. Build with `npm.cmd run build` after installation or source changes. Run `npm.cmd start` and open the link above. Leave the terminal running. Ctrl+C stops a foreground server.

If the preview is already running in the background, use the link directly. To stop that instance, locate the listening process with `Get-NetTCPConnection -LocalAddress 127.0.0.1 -LocalPort 4310 -State Listen`. Verify its owning process is the ASCEND Node server before ending that process in Task Manager. Restart after a reboot with `npm.cmd start`. Daily operation needs no internet.

## Try it

Log study sessions in JEE. Open Tasks to add a deadline or Habits to check off a scheduled day. The database in `%LOCALAPPDATA%\ASCEND\ascend.sqlite` keeps changes across browser and server restarts. The ordinary launcher does not seed demonstration activity.

In **Settings → Data management**, export a complete workspace archive, download a Study Log or Tasks CSV, or preview an import. Imports merge records and preserve current preferences. In **Backup and restore**, review an archive before typing RESTORE. A full archive restores saved module records, uploaded documents and workspace preferences. Older record-only archives preserve current preferences. Each restore creates a verified safety archive in the backup folder first.

Manual and optional daily backups use a private backups folder next to the database. To select another local folder, set the Windows environment variable `ASCEND_BACKUP_DIR` to its absolute path before starting ASCEND. Daily backups run while the server is running. Old backups remain until you remove them. Archives are unencrypted. Keep them outside Git and cloud folders. The optional `ASCEND_REPOSITORY_URL` environment variable enables a GitHub link in About.

General settings control the header date, Calendar week start and planner clock. The Reminders menu covers seven local calendar dates and pending exam results. Closing the page stops in-app notifications. Change the dashboard name, greeting or hourly quotes in Customization.

See [scope](PROJECT_SPEC.md), [architecture](ARCHITECTURE.md), [design](DESIGN_SYSTEM.md), [roadmap](ROADMAP.md), [tests](TESTING.md), [rules](AGENTS.md) and [changes](CHANGELOG.md).

In JEE Command Center → Revisions, select a chapter and date. On completion you can choose a follow-up date, link an existing chapter session, or record new study minutes. Chapter details show revision history.

## Clean Start and recovery

In **Settings → Data Management → Danger Zone**, choose a reset option and inspect the record-by-record preview. The experimental option includes tagged fixtures and lets you identify unmarked experimental entries. Names and dates alone cannot establish whether an old entry was experimental. Review linked deletions and changes before confirming.

**Reset user records** keeps your current syllabus and classifications, subjects, exam categories, weekly splits, habit definitions and preferences. Attendance projections and habit consistency restart from reset day. **Factory reset** also clears personalization, reinstates the original syllabus and categories, and removes custom definitions. Both full resets invalidate unconfirmed study timers.

Type **RESET** and choose **Back up and reset** to execute. A change since the preview requires a fresh review. The receipt identifies a complete, unencrypted SQLite recovery copy in `%LOCALAPPDATA%\ASCEND\reset-backups`. Old backup files are retained. Keep these files private.

To recover the whole workspace, stop ASCEND and close its tabs. In File Explorer, rename the current `%LOCALAPPDATA%\ASCEND` folder to an unused recovery name. Create a new empty `ASCEND` folder beside it. Copy the chosen safety database from the renamed folder into the empty folder as `ascend.sqlite`, then start ASCEND. This keeps the post-reset database and its sidecar files together in the renamed folder. Use the Settings restore picker for JSON `.ascend` archives.

## Workspace customization

Open **Customization** in the sidebar. Use **Modules** to hide destinations and their linked dashboard cards. **Dashboard** lets you rearrange cards by dragging or using the arrow buttons, hide individual cards, edit the greeting and change the hourly quote setting. **Restore default layout** resets card order and card visibility.

Use **Navigation** to rename and reorder destinations, collapse the sidebar or select a landing page. If the landing page is disabled, ASCEND opens Dashboard until that module is enabled again. In **Appearance**, preview the colors, density, motion and artwork, then choose **Apply appearance**. Each reset affects only its own section.

The existing SQLite database stores personalization. Full workspace archives include it.

## Analytics

Open **Analytics** under Insights for the read-only review center. The period filter and comparison switch apply across Overview, JEE, Fitness, Productivity and Reading. Use a custom range spanning multiple weeks or months for longer trends. Hover a chart to inspect a value or expand its data table. The monthly narrative covers the calendar month through the selected end date.

## Tasks and Habits

Task deadlines appear as all-day Calendar entries. New completions carry their actual local completion date for Analytics. Older tasks default to Medium priority, and unknown historical completion dates stay unknown.

Weekly habits repeat on the start date’s weekday. Selected-weekday habits use just the days you choose. Streaks count consecutive scheduled completions. Today stays open until the day ends. Use the monthly tracker to correct past check-ins and review completed versus scheduled counts. Archived habits remain available in the tracker selector. Schedule edits preserve past schedules and an already completed occurrence today. Earlier dated habit entries become daily habits; an existing completion is retained on its original date.

## Fitness & Gym

Set up your weekly split under Workout Planner. Open a day in Daily Tracker to record attendance, water, bedtime, waking time or a daily summary. Sleep belongs to the selected day and assumes the next morning when waking time is earlier than bedtime. Sunday activity appears weekly in Calendar. Running stores optional distance, duration and notes.

Health Records accepts PDFs, JPEGs, PNGs and WebP images up to 8 MB each. Check the suggested date from the filename or PDF creation metadata, or enter it yourself. Export an individual original from its archive entry. Settings backups include original files and notes in unencrypted form. Keep exports in a private folder outside the project.

## Reading Library

Choose a shelf and select **Add book**. Open a cover to read its personal note. **Edit book** lets you change shelves, revise the note or replace the cover. Search finds titles and authors across all three shelves. Uploaded images are resized locally and included in the SQLite database and exported backup.

## Calendar

Open Calendar in the sidebar and select a date to see its Daily Planner. Date-only entries appear under all-day events and deadlines. A start time alone appears as a marker. Add an end time for a duration block. Expand Day agenda for a keyboard-accessible list, including very short events.

Select a linked event to open its original record. Personal events can repeat daily, weekly, monthly or yearly. Editing or deleting one applies to the whole series. Monthly and yearly events skip dates that do not exist, such as February 30. Time ranges are within one local calendar day.
