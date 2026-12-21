# SPECTRA Remediate review example

**Local demonstration only. Do not deploy this repository.**

[Pull request #1](https://github.com/Jayesh049/spectra-demo/pull/1) shows the changes proposed by [SPECTRA Remediate](https://github.com/Jayesh049/spectra-remediate) for a deliberately flawed example. It was merged on 2 December 2026. The default branch includes those changes. The comparison in the pull request preserves the starting point.

## What to inspect

1. In **Files changed**, compare the Express and Mongoose handler in [server.js](server.js) and the React rendering code in [src/Comment.jsx](src/Comment.jsx).
2. In **Checks**, distinguish the ordinary test job from the stricter pull request job. The [workflow](.github/workflows/ci.yml) enables both on pull requests.
3. Read [the tests](test/server.test.js) to see which server behaviors the in-memory database substitute covers. This example does not establish correctness for every application or every proposed fix.

## Local checks

Use Node.js and npm. Run these commands from the repository root in a local test environment.

```sh
npm ci
npm test
```

The default run marks two regression assertions as TODO so the initial demonstration remains reproducible. To enforce those assertions, set the environment variable **STRICT_SECURITY_TESTS** to **1** before running the tests. An ordinary green test job alone does not confirm the stricter check.

This repository is a test fixture. [The main project](https://github.com/Jayesh049/spectra-remediate) maintains the product documentation and evaluation results.
