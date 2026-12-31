# Verification

Run `npm.cmd run build` and `npm.cmd test` with Node 24 and Edge installed. Tests use a disposable SQLite directory, a temporary loopback server and synthetic records. The test writes preview.png from those fixtures. Never capture real records.

## Results

Run `node desktop-launcher-test.mjs` on Windows with Edge installed to test the launcher on a disposable workspace and ephemeral loopback port. The full suite includes this check. For a physical cold start, use the separate rehearsal shortcut described in README.

For V1 stabilization, run `npm.cmd run build` and then `npm.cmd test`. The runner discovers every root feature suite, executes them sequentially and reports any failures. Browser screenshots from these runs stay in the temporary test directory. `stabilization-test.mjs` checks linked chapters, portable and SQLite recovery, as-of overdue counts, built assets, keyboard navigation, real Edge 200% zoom and JEE navigation and period totals. `archive-capacity-test.mjs` checks serialization at 255 MiB and one byte above.

Run `node settings-test.mjs` for a disposable backup and recovery rehearsal. It checks SQLite preference persistence, daily backup deduplication, archive integrity and version checks, preview rollback, stale confirmations, blocked backup writes, restoration, safety copy contents and import conflicts.

Run `node clean-start-test.mjs` after building. It uses isolated SQLite directories for each reset mode, reopens all three recovery copies, checks configuration and linked records, verifies fixture suppression after restart, rejects stale previews, and injects backup and transaction failures. An Edge check uses a disposable loopback server for confirmation, the backup receipt and empty dashboard and Analytics views.

Run `node customization-test.mjs` after building. The test opens an existing synthetic profile, changes visibility, drags a card, reorders and renames navigation, checks landing fallback, applies and restores appearance, reopens SQLite and compares all source records with the original snapshot.

Run `node analytics-test.mjs` after the production build. It verifies all five tabs with a disposable SQLite database, including Monday and leap-month boundaries, a custom range, comparisons, negative mock scores, overnight sleep, attendance deduplication, dated book history, tooltip interaction and archive round-trip. It checks for writes and external network requests while browsing Analytics.

Run `node study-test.mjs` after building to exercise manual sessions, history edits, date and subject filters, study totals, stopwatch pause and refresh recovery, Pomodoro break exclusion, confirmation, duplicate replay and deletion. The screenshot uses a disposable test database.

Reproduced a stale dashboard in a second Edge tab before the fix. The regression now passes. Saving a 45-minute session in JEE updates the other tab from 3h 45m to 4h 30m without reload. Checked the save notice, subject and seven-day totals, reload and database reopen on synthetic data.

Gate A passed on Windows on 2026-12-26. TypeScript and Vite built successfully. Headless Edge loaded the local dashboard with no external page requests at 1440 px. Layout width checks passed at 1024, 1280 and 1440 px. A task toggle and 45-minute JEE entry updated the view. Closing and reopening the SQLite database preserved the snapshot. Cross-origin writes and a request for source code were rejected. The running preview returned HTTP 200 and Windows reported only 127.0.0.1 for its listening socket.

Early recovery tests passed for download, duplicate import, conflict rejection, malformed restore, valid restore and safety copy contents. The complete privacy and recovery gate remains open.

## Remaining checks

| Gate | Pass condition |
| --- | --- |
| B | Move a chapter through backlog, practice and revision. Check subject totals after edits. |
| C | Test timer saves, revision history and backlog completion. Schedule one exam with a chapter portion, verify Calendar and due reminder, then enter subject scores and reflection against the same ID. |
| D | Rehearse recovery from a clean profile, interrupted writes, insufficient disk space, oversized archives, privacy and local access review. |
| E | Reschedule tasks, reopen completions and detect overlapping calendar blocks. |
| F | Run `node routines-test.mjs` after building. Verify task priority ordering, legacy all-day deadlines, selected-weekday and weekly streaks, historical check-ins, frequency edits, archive recovery and dashboard navigation. |
| G | Run `node fitness-test.mjs` after building. Verify historical edits, overnight sleep, linked workout occurrences, Sunday activities, synthetic uploads, exact-byte exports and archive recovery. |
| H | Create and edit a book, change shelves, verify its note and cover survive, then delete it. Run `node reading-test.mjs` after building. |
| I | Verify inclusive custom ranges, Monday boundaries, leap days, month changes and year transitions against dated fixtures. |
| J | Reconcile graphs and tables with source totals. Verify comparison labels, partial periods and deduplication of Calendar links. |
| K | Recalculate monthly summaries after source edits and deletions. Check missing history and a zero comparison baseline. |
| L | Reorder Home, change accent, restart and reset. |
| M | Rehearse upgrades, recovery, cold start without internet, keyboard navigation, scaling and performance on target hardware. |

Every module must persist across restart and round-trip through backup. Record failures and retest before advancement. [Previous experiment](archive/TESTING.md) is historical only.

Run node exam-test.mjs after building to test scheduling, due reminders, negative scores, filters, stable exam IDs and archive recovery with disposable data.

Run node backlog-test.mjs after building to check backlog creation, editing, deadline boundaries, filters, completion, active uniqueness, chapter independence, deletion and recovery on disposable records.

Run node revision-test.mjs after building to check revision scheduling, filters, due dates, cross-module integrations, duplicate rejection, transactional completion, session linking, deletion and recovery.

Run `node calendar-test.mjs` after building. It opens a disposable workspace in Edge and checks month/day navigation, timed and date-only records, event overlap, manual recurrence, archive recovery, original-module links and the dashboard schedule. Exam, backlog and revision suites also exercise their specific planner links.
