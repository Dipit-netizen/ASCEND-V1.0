# Desktop architecture

Windows 11 Edge opens http://127.0.0.1:4310. Node 24 binds IPv4 loopback explicitly. React and TypeScript compile through Vite. Local CSS, Lucide icons and SVG artwork avoid runtime downloads. No development server is needed for everyday use.

- src/main.tsx provides navigation, dashboard summaries, study logs, tasks and file controls. src/Alpine.tsx draws the decorative landscape.
- server.mjs serves the built index and bundled assets only. Require the expected Host, reject cross-site requests and require same-origin JSON writes. Keep private files outside the static tree.
- store.mjs uses parameterized statements in one SQLite file under the current user's LocalAppData. Browser state is a temporary view. Use local calendar dates and integer study minutes. Generate stable IDs and derive totals from saved entries.
- Add new modules through validated models, versioned schema migrations and feature components. Back up before migration. Test upgrades on disposable copies. Split out feature components as the preview grows.

## Module registration and local preferences

`module-registry.mjs` defines permanent module IDs, default labels and groups, required destinations, Calendar source ownership and dashboard card IDs. Sidebar routing, landing-page resolution and card visibility use those IDs. A custom name is a display label. To register another module, add its metadata, mount its component by ID in the application shell and optionally register an icon, Calendar source or dashboard card. New IDs are appended to older saved orders.

The existing SQLite preferences table stores the versioned customization object. Display name and hourly quotes continue to use their original preference keys. Same-origin writes validate protected destinations and check the previous values of changed fields before saving. Open tabs refresh through the existing local broadcast channel. Record-only archives keep their existing format.

## Ownership and recovery

The portable format remains bounded JSON so older archives continue to work. Large scans expand in base64; streaming the HTTP download alone would still leave the browser importer and its safety-copy step processing a full JSON document. The local backup writer therefore uses a standalone SQLite copy for workspaces above the portable limit. A scan-byte preflight avoids base64 conversion when the original document sizes already establish that limit. Native copies are flushed, reopened, integrity-checked and compared with the source before the final filename is published. Portable recovery runs in Settings. Native recovery runs with the server stopped.

Settings stores general preferences alongside customization in SQLite. A versioned full-workspace envelope carries the logical record archive, its embedded documents and the preferences table. A SHA-256 checksum detects accidental changes. Preview runs the same module validators and database writes inside a rolled-back transaction. Apply checks the reviewed archive and current workspace again. Restore verifies a safety file before replacing records and preferences in one transaction. Legacy record-only archives remain supported. Automatic backups use the same local writer and a server timer.

Clean Start plans changes from the current SQLite state, including Calendar and Analytics source links. A preview signature binds the selected mode, selected records, local date, schema and contents. Confirmation writes a standalone SQLite copy with `VACUUM INTO`, flushes it, runs integrity and foreign-key checks, and compares its logical contents with the live database under a write lock. Reset writes and final checks share one transaction. Fixture provenance is recorded at seed time and travels with tagged records in exports. Legacy records require explicit selection.

Analytics receives the existing workspace state. Its local aggregation functions use calendar dates and stable source IDs. The review component loads its bundled Recharts code on first use. Archive version 10 preserves automatic task creation dates, backlog creation and resolution dates, and dated book shelf transitions. Older archives keep unknown dates. Reading a review does not write to SQLite.

A versioned JSON snapshot holds every record. Import is transactional and compares records by ID. Identical copies are ignored. Differing copies abort the merge. Restore validates rows, requires confirmation, creates a safety file and replaces the records transactionally. A safety file on the same drive cannot protect against disk failure. Save a separate copy on private removable storage.

Loopback limits network reach. Other software or users on the same machine may access the running site or unencrypted files. This is a single-user preview. Review local access and encrypted backups before sensitive use. Keep records and files synthetic for now.

The [historical report](archive/TESTING.md) and prototype in archive/ are excluded from the desktop build and server.
