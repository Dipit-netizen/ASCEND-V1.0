# Verification

## Executed proof — 2026-12-26

Run `node poc/test.mjs` as described in [README](README.md). Node 24.15.0 and Edge 159 used two isolated temporary contexts, Dexie and SQLite in memory on the relay. Repeated with normal browser security on HTTP loopback. See [separate TLS results](HTTPS.md).

| Check | Observation |
| --- | --- |
| Service worker and offline storage | Passed. Simulated offline reloads served the shell, isolated edits survived and offline sync reported failure. |
| Automatic exchange | Zero POSTs before manual online exchange, including the short reconnect observation. |
| Access control | Wrong synthetic bearer token rejected without a write. Real pairing remains untested. |
| Two-way exchange | Passed. A, B, A clicks produced exactly both tasks in both sessions. |
| Interrupted reply and duplicate replay | Passed. Dropped response after commit followed by manual retry left six unique events before resolution. |
| Conflict handling | Passed. Concurrent edits and deletion versus edit retained four heads. Synthetic resolution and repeat sync left eight events and two heads including a deletion. |
| Persistent storage | Browser returned false in the temporary profile. Durable storage across restarts is unverified. |

The harness supplies edits and choices programmatically. Only Sync Now is a clickable test control. No production validation, manifest, persistent server, backup, real pairing or Android test is included. Never bind this harness to a LAN address.

## Pending MVP gates

Use fictional records and disposable profiles. Record date, build, browser, device, expected and observed results. Do not include secrets or personal screenshots. A blocked check is not a pass.

| Gate | Required evidence |
| --- | --- |
| A | Edge and mobile Chrome accept the stable HTTPS URL without exceptions. Verify certificate name, expiry, secure context, LAN permissions and private firewall scope. Check invalid trust fails closed. |
| B | Install both PWAs. Stop Node, disconnect Wi-Fi, close browsers and reboot. Launch standalone, create and edit offline, reopen and verify exact records. Test Android with PC off. Check denied persistence, quota failure and interrupted shell upgrade. |
| C | Reject expired, reused and incorrect pairing secrets, revoked sessions and foreign origins. Restart Node and verify durable state. Inspect traffic at launch, save, idle, reconnect and backgrounding. No record requests until Sync Now. |
| D | Repeat the proof on both physical devices with home Wi-Fi and internet disconnected. Test cancellation, network loss, server restart, skewed clocks, simultaneous edits, duplicate IDs with changed content, malformed events and incompatible versions. Confirm retries converge without loss. |
| E | Export offline, restore into a clean profile and compare records, conflicts and IDs. Reject wrong passphrase, tampering, low space or interrupted replacement without losing originals. Confirm restored copies cannot silently overwrite peers. |
| F | Test sidebar and bottom navigation, keyboard, TalkBack, 200% text, contrast, phone keyboard, offline states and chart performance on integrated graphics. |
| G | JEE must total 25 and 35 Physics minutes plus 15 Chemistry minutes as 75. Complete backlog, set revision and link a mistake to a mock. |
| H | Reopen a task and move a calendar block. Verify Home dates. |
| J | Change habit weekdays and correct a check-in without losing history. |
| K | Plan and complete a workout. Reopen food and wellbeing notes. |
| L | Move a wishlist book to reading and update page and note. |
| M | Record two results with units. Verify best value and target progress. |
| N | Find and edit a journal entry. Check Home hides excerpts. |
| O | Verify week and month boundaries, edits and deleted entries against hand totals. |
| P | Repeat all gates after clean install and upgrade. Review privacy, cache, logs, renewal and recovery. |

For every module repeat offline reload, manual exchange, conflict and backup tests on Windows and the test phone.

