# Historical prototype

These files preserve earlier synthetic browser and certificate experiments. The network plan is canceled. Ignore setup actions and pending approvals in the old reports. No settings changes are needed.

The original test paths are relative to this archive directory. The isolated dependencies and lockfile live in poc/. For historical reproduction only, use Node 24 and Edge, run `npm.cmd ci --prefix poc --ignore-scripts` if dependencies are missing and run `node poc/test.mjs` or `node poc/https-test.mjs` from archive/. Neither script starts the current app.

See the [desktop README](../README.md) for the active instructions.
