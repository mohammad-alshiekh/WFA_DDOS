# Changelog

## Professional refactor package

- Reorganised the project documentation around the actual Next.js, NestJS, Redis, Prometheus and Grafana services.
- Replaced the misleading browser "Slowloris" label with a bounded slow-endpoint scenario.
- Restricted the CLI traffic generator to loopback targets and conservative request/time limits.
- Replaced simulated random resource values in the analytics dashboard with Prometheus-backed metrics.
- Added an atomic Redis sliding-window limiter using Lua.
- Corrected WAF active-request metric accounting and removed client IP from Prometheus labels.
- Changed the target login demo so it does not echo the submitted password.
- Bound Docker-published ports to loopback and removed the hard-coded Grafana admin password.
- Added health, smoke-test, operational, architecture, API and security documentation.
