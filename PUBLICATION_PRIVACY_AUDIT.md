# Publication privacy audit

**Decision:** Suitable for owner review as a fresh source snapshot. Publication requires separate approval.

## Inventory and evidence

The manifest lists every file, including hidden files, with a SHA-256 digest for every entry except the manifest itself. The snapshot contains the desktop source, package manifests and locks, tests, project documentation, archived synthetic prototype, local artwork and six synthetic screenshots. Historical design studies and the internal history audit were omitted. A historical changelog reference was converted to plain text because the concept sheet is omitted.

All 110 copied file contents initially matched the reviewed working files byte for byte. The changelog adjustment, this report and the manifest were made in the publication workspace. Copies were written from file contents without copying source alternate streams or file ownership metadata.

The review covered filenames, signatures, text, known private identifiers, secret patterns, screenshots and image metadata. The archived network reports contain generic instructions and synthetic test evidence. Localhost addresses, dependency registry URLs and runtime-generated test credentials occur intentionally. The six preview PNGs contain only image header, pixel data and end chunks. The four branding images and icons contain image data and rendering metadata. The images match the previously visually reviewed synthetic captures and branding.

No personal database, private health document, user attachment, backup, exported workspace, personalized screenshot, private credential or owner-specific network identifier was detected. No original Git metadata, dependency tree, compiled build or temporary log is included.

## Verification

The production TypeScript and Vite build passed in a disposable standalone copy using the already available dependencies. No download or package installation was performed. Vite emitted two Lucide module-directive warnings. The main integration suite passed with a fresh synthetic SQLite database, covering desktop rendering, local assets, loopback access, tasks, JEE, export, import, restoration, safety backup and persistence after reopening SQLite. The initial sandbox blocked loopback connections. The same test passed with local loopback access enabled.

The earlier reviewed source passed all 16 suites. Only the main integration suite was rerun for this snapshot. A new dependency installation and physical reboot were outside this verification. Privacy scanning cannot guarantee detection of every possible secret. Confirm artwork redistribution rights, licensing and public Git author identity before creating the first commit. Recheck the manifest and staged contents if anything changes.