# Security Policy and Lab Scope

## Intended use

This repository is a defensive application-layer security lab. Run it only on a machine and network you own or are explicitly authorised to test. The bundled CLI and browser simulators are constrained to local Compose services.

## Do not expose the lab publicly

The WAF admin endpoints, target service, Redis, Prometheus and Grafana are intended for local development. Docker Compose binds host ports to `127.0.0.1`. Do not change those bindings or put the services on a public interface without implementing authentication, authorisation, TLS, network controls, audit logging, and a reviewed deployment model.

## Secrets

- Keep `.env` out of version control.
- Use a unique Grafana password.
- Never use real credentials with the target `/login` simulation.
- Do not place credentials or tokens in source code, screenshots, logs, or test reports.

## Client IP handling

`TRUST_PROXY` defaults to `false`. Enable it only behind a known reverse proxy that removes untrusted incoming forwarding headers and writes its own trusted client address header. Misconfigured forwarded-IP trust can let clients spoof their rate-limit identity.

## Reporting

For a security issue in your own deployment, capture the affected component, the exact configuration, a minimal reproduction, and the expected/observed behaviour. Do not include live secrets or personal data in public issues.
