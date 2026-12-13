# Validation notes

## Checks completed while preparing this package

- Parsed every JSON file.
- Parsed all SVG assets as XML.
- Checked JavaScript syntax for the CLI traffic generator.
- Checked Bash syntax for the helper scripts.
- Transpiled the TypeScript and TSX source files with the TypeScript compiler to catch syntax-level errors.
- Parsed Docker Compose, Prometheus, and Grafana YAML files with a YAML parser.
- Checked the ZIP archive after packaging.

## Checks not completed in this environment

Docker Engine / Docker Compose was not installed in the packaging environment, and dependency installation did not complete. Therefore, the full container build, Next.js production build, NestJS build, and live end-to-end smoke test were not run here.

Run the following on a machine with Docker Engine and the Compose plugin:

```bash
./scripts/validate-package.sh
./scripts/start.sh
./scripts/smoke-test.sh
```

For source-only type checking without Docker, install dependencies in `dashboard/`, `waf/`, and `target/`, then run each package's `npm run typecheck` and `npm run build` scripts.

A passing syntax check is not a substitute for a successful production build or security review.
