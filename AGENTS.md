# Working on ASCEND

The owner approved a Windows 11 desktop website. The pending network change is canceled. Do not modify networking, router, firewall or certificate trust settings. Keep archive/ isolated.

- Read README.md, PROJECT_SPEC.md, ARCHITECTURE.md, DESIGN_SYSTEM.md and ROADMAP.md before changes. Prioritize Dashboard and JEE.
- Listen only on 127.0.0.1. Bundle assets locally. No runtime internet, paid services, telemetry or public hosting.
- Keep one SQLite database outside Git. Never commit records, screenshots of real data, credentials or backups. Inspect staged content before committing.
- Use synthetic fixtures until privacy and recovery reviews pass. Test migrations against disposable copies. Never overwrite personal data without explicit permission.
- Keep feature UI separate from storage and HTTP controls. Run TESTING.md checks before advancing. Document blocked checks honestly and update CHANGELOG.md. Explain changes in plain language.
