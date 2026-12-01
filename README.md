Intentionally vulnerable demo for SPECTRA Remediate. Do not deploy.

This repository holds a small Express + Mongoose + React demo containing deliberate security vulnerabilities for demonstrating [SPECTRA Remediate](https://github.com/Jayesh049/AISecurity) pull-request generation:

- `server.js`: NoSQL operator injection (`find(req.query)`) and `$where` JavaScript execution.
- `src/Comment.jsx`: React XSS (`dangerouslySetInnerHTML`).

## Tests

```bash
npm ci
npm test
```

- Functional endpoint checks pass against both the unpatched baseline and remediated code using an in-memory MongoDB mock.
- Security regression tests for `?password[$ne]=x` and `$where` injection are marked `{ todo }` (`expected-to-fail`) on the intentionally vulnerable baseline so CI stays green while demonstrating the real vulnerability. Once SPECTRA opens a remediation PR for `server.js`, those assertions pass (and running `STRICT_SECURITY_TESTS=1 npm test` enforces them strictly).
