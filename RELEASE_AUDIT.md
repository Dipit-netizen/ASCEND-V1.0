# ASCEND V1.0 pre-release audit

## Windows desktop launcher addendum

**Verification passed on 31 December 2026.** The production build completed with the two previously recorded Lucide warnings. All 16 suites passed, including the new launcher suite. Verification used isolated workspaces. The personal server was not started, stopped or reset during testing.

The installed per-user North Star shortcut was read back to verify its target, arguments, working directory and icon. An end-to-end Windows Script Host run opened a real Edge app-mode window with the ASCEND title, a temporary rehearsal database and a separate profile. The rehearsal server stopped cleanly. Desktop launch checks the installed assets and profile and Settings APIs before handing off to the browser.

The desktop launcher suite exercised a cold launch, three simultaneous start requests, subsequent reuse, an independently running production server, stop and relaunch, a foreign listener, and missing build files. The simultaneous launches returned one server PID and instance. A 42-minute synthetic session and a local preference survived the restart; the closed SQLite copy passed its integrity check. Missing files and a foreign listener opened no window and created no workspace.

Physical power-cycle testing remains manual. Follow the [isolated reboot rehearsal](README.md#physical-reboot-rehearsal-with-synthetic-data) using the **ASCEND Rehearsal** shortcut. Closing an app window leaves the server running. Pre-launcher servers may need a one-time stop via their original terminal. The default-browser fallback is provided for installations without Edge; the native-window test used Edge.

## Stabilization review · 31 December 2026

**Final verification passed.** `npm.cmd run build` completed successfully, with two nonfatal Lucide bundling warnings. `npm.cmd test` ran the 13 original suites plus `archive-capacity-test.mjs` and `stabilization-test.mjs`. All 15 passed against the final production build.

**Release candidate, pending the physical Windows cold-start rehearsal.** The linked-chapter and portable-backup defects from the original audit have fixes and regression coverage. The stop/build/start procedure and local asset/API verification command are documented in the [README](README.md).

| Original finding | Stabilized behavior and evidence |
|---|---|
| Chapter integrity | SQLite rejects a subject change when sessions, revisions, backlogs or exam portions refer to the chapter. The editor disables the subject selector and explains why. Independent chapter fields remain editable. Already-inconsistent historical session links can retain their existing subject during a notes edit. No historical totals were rewritten. |
| Recovery capacity | Portable downloads and backups share the same serialized byte limit. Synthetic attachment serialization passed at exactly 255 MiB and was rejected one byte above. Using a reduced limit in a disposable database exercised native backup selection and restoration over a larger current workspace. The SQLite copy retained the original synthetic PDF bytes. Restore still requires a verified safety copy and rolls back on failure. |
| Startup | The production server reads and checks its built asset bundle before listening. It serves those bytes for the lifetime of the process. The verification command compares every served asset against the build and checks profile and Settings API compatibility. Tested against an isolated running server. |
| Historical review | New task changes save the dated deadline and completion state. Analytics uses the state at the selected period end and labels reconstruction from older data. Dated gym attendance and rest records are distinguished from plans reconstructed from the current split. |
| JEE | Named exam links select the specific exam even when two exams share a phase. Overview and Study Log use common calendar-period boundaries. The March 1 fixture counted 51 minutes today, 61 minutes in a Sunday-first week and 51 minutes in March, excluding a future session. |
| Presentation | Shared subject palette, preference-aware date and time displays, consistent weekday ordering, common preference switches and confirmation dialogs. Informational dashboard rows no longer show completion markers. Keyboard navigation across all ten destinations and the Settings switch were exercised in a temporary Edge profile at actual 200% zoom. No document-level horizontal overflow was observed on those landing pages. |
| Dependencies | The npm registry advisory check on the locked package tree returned zero known advisories at verification time. This covers npm packages and excludes the installed Windows, Edge and Node binaries. |

**Remaining limitations.** Large native backups require the documented stopped-server file recovery procedure. Portable JSON still uses memory proportional to archive size. The capacity suite tests the real serialization ceiling; restoration and failure injection use smaller synthetic archives. Older task history cannot establish every past reopening or deadline change. Historical weekly workout splits are reconstructed. Exhaustive screen-reader coverage, abrupt power-loss recovery and a physical Windows reboot remain manual checks. No deployment or reset was performed on the personal workspace.

## Original audit · 30 December 2026

The findings below record the pre-stabilization baseline. The review above gives their current disposition.

Audit completed 30 December 2026 on Windows with Node 24.15.0, SQLite and headless Microsoft Edge. All record operations, restores, resets and performance measurements used disposable databases. The live workspace was outside the test scope.

## Verification evidence

| Check | Result |
|---|---|
| Production build | TypeScript and Vite 7.3.8 passed. Vite emitted two nonfatal warnings for Lucide client directives. |
| Automated tests | All 13 root-level suites exited successfully. The default npm test command runs only one of them. |
| Navigation and controls | Opened all 10 sidebar destinations and 26 landing or tab views. An additional pass exercised 165 button clicks and 127 select-option changes. These counts include shared controls. Record creation, editing, deletion, uploads and destructive confirmations were exercised separately by the feature suites. |
| Offline behavior | A browser walkthrough blocked all non-loopback traffic. The app attempted no external browser requests and raised no uncaught page errors during the walkthrough. |
| Visual review | Inspected screenshots of all 10 landing pages. Across 26 views, the document fit both 1024- and 1440-pixel viewport widths. Internal table scrolling, dialog layout and keyboard focus require separate checks. |
| Restart persistence | After closing the store, a fresh Node process read the same 51-minute session, its chapter and the saved Sunday-first preference. Other suites checked reloads, SQLite reopen and backup round trips. |
| Database integrity | SQLite reported a successful integrity check and zero foreign-key violations on the walkthrough database. Clean Start tests separately reopened and verified recovery copies and exercised rollback. |
| Verification limits | A physical Windows reboot, abrupt power loss, a screen-reader pass, whole-app 200% zoom, and every individual control in every record state remain unverified. Repeated rows were sampled. Reachability alone does not prove a button produced the correct result. |

## Module-by-module results

| Module | Verified behavior | Findings |
|---|---|---|
| Dashboard | Six read-only cards, navigation, empty states, hourly quote rollover, study totals after saving from another tab, layout and visibility persistence. | Mathematics uses orange in the shell chart and champagne gold in Chapter Tracker. Schedule and reading items inherit pending/completed indicators even when that state has little meaning. |
| JEE Command Center | Six tabs. Chapter filters, details and editing; manual and timed study, editing, deletion and replay protection; exam scheduling, results and negative marks; backlog lifecycle; revisions, follow-ups, study links and history. | Chapter subject reassignment can break subsequent session edits. A chapter detail's named exam link opens the exam phase list without selecting that exam. Overview shows rolling study periods; explicit calendar-week and calendar-month totals are available in Study Log. |
| Tasks | Create, edit, delete, complete, reopen, priority/deadline sorting, all-day deadlines, dashboard and Analytics integration. | Legacy tasks without a known completion date cannot contribute to historical completion counts. No blocking defect found in the tested CRUD flows. |
| Calendar | Month/day navigation, Today, all-day deadlines, timed blocks, overlap, recurrence, series editing, source-record navigation, Sunday-first display and 12-hour labels. | Timed-block hover text still uses stored 24-hour strings when the visible block uses 12-hour time. Editing a recurring manual event applies to the series. |
| Habits | Creation, editing, archiving, historical check-ins, schedule changes, selected-weekday and weekly streaks, monthly consistency and archive recovery. | The habit month grid is fixed to Sunday-first even when Calendar uses Monday. Archiving is the supported removal operation. |
| Fitness & Gym | All five tabs, attendance and historical edits, overnight sleep, weekly splits, Sunday runs, Calendar and dashboard projections, synthetic PDF/image uploads, original-file export and recovery. | Editing a split overwrites the plan while retaining its original effective date. Historical planned-versus-attended figures can therefore change. Dated workouts offer completion and deletion but lack an edit control. |
| Reading Library | All three shelves, book CRUD, search, notes across shelf transitions, local covers, dashboard display and archive round-trip. | No blocking defect found in these flows. Earlier completed books without dates remain outside dated totals. |
| Analytics | Five tabs, date presets, custom ranges, comparison boundaries, leap months, exact fixture totals, deduplication, tooltips and tables. | Historical workout comparisons inherit the current split. Past-period overdue tasks use current completion status, so that count cannot establish how many tasks were overdue at period end. |
| Customization | Disable/re-enable modules, protected routes, landing fallback, rename and reorder navigation, drag cards, change appearance and restore defaults. Record snapshots matched after customization. | No blocking defect found. Switch styling differs between Customization and Settings. |
| Settings | Preference persistence, notification switch, CSV download, archive preview, manual and automatic backups, conflict/corruption rejection, restoration, safety-write failure and all three Clean Start modes. | Large export/restore mismatch described below. Automatic backups depend on the server running. In-app reminders require an open page. |

## Critical bugs and prioritized fixes

No unrecoverable data loss was observed. The following priorities distinguish reproduced behavior from limits identified by inspecting the implementation.

1. **High — preserve chapter and session consistency.** Reproduced on a disposable database. Save a 51-minute Physics session linked to a Physics chapter, change the chapter to Mathematics, then edit only the session notes. ASCEND rejects the edit with “Chapter and subject must match.” A fresh process confirmed the chapter still reported Mathematics and the session still reported Physics. Decide whether to prevent reassignment while links exist or offer a reviewed migration. Verify both subject totals and the ability to edit the session afterward. See [chapter editor](src/Tracker.tsx) and [storage validation](store.mjs).
2. **High — provide a recovery path for every successful workspace export.** The export endpoint serializes the full workspace without a size preflight. The restore picker rejects files above 255 MiB, and the safety-backup writer rejects an existing workspace above the same serialized size. Many scans can therefore produce a downloadable archive Settings cannot restore. A large current workspace can also block restoration of a smaller archive because its mandatory safety copy fails. This finding follows from the code; the audit did not stress-test hundreds of MiB. Align the limits and rehearse recovery immediately below and above the boundary. See [server](server.mjs), [backup writer](settings.mjs) and [restore picker](src/WorkspaceSettings.tsx).
3. **High — verify upgrade and cold-start recovery.** In the preceding rollout, the old server returned 404 for the new Settings endpoint. The server enumerates static assets at startup and reads the index from disk on request. A rebuild while that server is running can leave the index and served assets out of step. Verify a repeatable stop/build/start procedure, every asset referenced by the new index, and the Settings endpoint. Complete an actual Windows reboot rehearsal with synthetic records.
4. **Medium — clarify historical Analytics.** Preserve workout-plan effective dates or identify past planned attendance as a reconstruction. Define overdue tasks as either currently outstanding or outstanding at period end. Verify a retrospective review after a plan change and a late task completion. See [Fitness](src/Fitness.tsx) and [Analytics calculations](src/analytics-model.ts).
5. **Medium — close the JEE navigation and summary gaps.** Carry the exam ID from chapter detail into the exam view. Reuse Study Log's totals for today, calendar week and calendar month on Overview. Verify with two exams in the same phase and sessions spanning a week boundary. See [application shell](src/main.tsx) and [exam views](src/Exams.tsx).
6. **Medium — make release verification repeatable.** Add one command for all 13 suites. Complete keyboard, zoom, physical-restart, large-attachment and dependency checks before sign-off. Run screenshot-producing tests outside the project directory so routine verification leaves existing previews intact.
7. **Low — align visual and editing conventions.** Use the approved subject colors in the dashboard, apply weekday and time preferences consistently, and distinguish informational rows from completable items. Align Settings switches and native confirmation dialogs with the established design. Review the missing edit action for dated workouts.

## Performance and dependencies

The main JavaScript bundle was **376.09 kB** (118.71 kB gzip). Analytics loads separately at **497.40 kB** (142.75 kB gzip). The gzip numbers are build estimates; the local server serves the files directly.

With 10,000 synthetic study sessions, reading and serializing a workspace snapshot took **109 ms** and produced **2,493,604 bytes**. This single measurement excludes HTTP transfer, React rendering and file attachments. Ordinary record mutations return a workspace snapshot, so a small edit can incur work proportional to unrelated history. Full backup and restore serialize documents synchronously in the Node process. Measure edit latency and peak memory with an attachment-heavy workspace before setting a release performance target.

TypeScript, React type packages, Vite and Playwright are listed as runtime dependencies despite serving build or test purposes. Review dependency grouping when packaging a production installation, then verify a clean build and test run.

## Privacy and security

Tests verified IPv4 loopback binding, rejection of cross-origin writes and rejection of application-source requests. Source review found static serving restricted to the build's asset list, origin and content-type checks on writes, request-size limits and a same-origin content policy. Git ignore checks matched example SQLite databases and sidecars, workspace archives, CSVs, local keys, uploads and environment files. The audit did not inspect personal records or repeat the earlier full Git-history review.

Database files, backups and exported documents are unencrypted. The local Windows account and backup-folder permissions remain consequential. Archive checksums detect accidental changes. Legacy import/restore handlers still exist alongside the new reviewed transfer flow; review their callers and confirmation requirements before release.

ASCEND uses its Node server for production. The Vite development-server advisory reviewed requires a network-exposed development server, outside the tested production launch configuration. A full advisory comparison for the locked dependency tree and installed Node release remains open. [Vite maintainer advisory](https://github.com/vitejs/vite/security/advisories/GHSA-p4f5-76q4-ffq7)

## Release gate and test inventory

Retain **release candidate** status until the chapter-link policy is implemented and tested, full-export recoverability has a verified boundary, and the updated app has passed a physical Windows cold start. Core CRUD, offline use and ordinary-size recovery passed the present tests.

Passing suites: test.mjs, study-test.mjs, exam-test.mjs, backlog-test.mjs, revision-test.mjs, calendar-test.mjs, routines-test.mjs, fitness-test.mjs, reading-test.mjs, analytics-test.mjs, customization-test.mjs, settings-test.mjs and clean-start-test.mjs.
