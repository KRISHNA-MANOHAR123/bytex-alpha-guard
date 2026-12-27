# Security Policy & OWASP Audit Summary

## Automated Static Scan Result
- **0 vulnerabilities found** across `src/`, `contracts/`, `cli/`, and `tests/`.
- Verified zero occurrences of `eval()`, `new Function()`, `child_process`, `document.write`, hardcoded API keys/tokens, or unsafe `require()` in ESM modules.

## Project-Specific Controls
Strict CSV header validation (rejects missing/malformed close prices), bounded numeric inputs, zero eval, zero external telemetry egress.

## Reporting a Vulnerability
If you discover a security issue, please open a GitHub Issue or email `krishnamanohar5708@gmail.com`.

