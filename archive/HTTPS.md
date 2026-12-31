# Home HTTPS readiness

Desktop and mobile browser acceptance remained pending when the prototype was archived.

## Local checks

Run `node poc/https-test.mjs` after the [test setup](README.md). On 2026-12-26 a Node client validated a matching IP certificate with a temporary CA supplied only to that request. Unknown issuer and wrong hostname failed. Edge refused the untrusted chain before HTTP. Keys stayed in memory. These checks do not establish browser trust on either device.

The separate offline regression uses [the browser loopback secure context](https://developer.mozilla.org/en-US/docs/Web/Security/Defenses/Secure_Contexts). Never use HTTP for LAN testing.

## Remaining checkpoints

Handle one step at a time. Never click through a certificate error.

1. Confirm a private network scope. Changing the Windows network profile may activate existing Private rules. Obtain separate approval before changing it. Keep the LAN listener off while Public.
2. Verify a stable address. DHCP alone does not establish whether the router already reserves it. Request separate approval if router changes are required.
3. Prepare a dedicated CA and server certificate outside Git. Verify identity and expiry. Obtain separate approval for each trust store before installing the verified public CA. Keep the signing key offline.
4. Inspect existing firewall scope. Ask before any change. Limit the synthetic test endpoint to the home interface, private profile and local network. No public exposure.
5. Check desktop and mobile browser acceptance, secure context and service worker availability on the same HTTPS origin. Record only sanitized results.
