# Security review and operational boundaries

## Threats the lab illustrates

- HTTP request bursts against a single origin.
- Excessive per-client request volume.
- Simple automation and malformed-browser-signal heuristics.
- Manual IP deny/allow decisions.
- The value of isolating an upstream service behind a reverse proxy.
- Instrumentation and post-test analysis.

## Important limitations

1. **Volumetric attacks:** An application process cannot protect an uplink that is already saturated. Use upstream providers, CDN/edge services, network filtering and capacity planning for L3/L4 DDoS resilience.
2. **Heuristic false positives:** User-Agent and header patterns are weak indicators. Legitimate tools and privacy-focused browsers can look unusual; validate policy changes against normal traffic.
3. **Admin API:** `/admin/blacklist`, `/admin/whitelist` and `/admin/status` do not provide end-user authentication. They are safe for the loopback-only demonstration, not for direct internet exposure.
4. **IP attribution:** Incorrect trusted-proxy configuration can allow address spoofing or rate-limit evasion. Keep `TRUST_PROXY=false` unless a trusted proxy sanitises forwarding headers.
5. **Redis availability:** The WAF relies on Redis for policy state. In this package, a Redis error prevents a normal allow decision and the proxy returns an upstream-style error (fail-closed behaviour). A production deployment should define and test its failure policy explicitly.
6. **Request bodies:** The WAF parses JSON and URL-encoded bodies with a 1 MB parser limit. This demo is not a general-purpose streaming proxy for arbitrary multipart or large file uploads.
7. **No TLS termination:** The Compose environment is local HTTP. A real deployment requires a reviewed TLS and reverse-proxy design.

## Deployment checklist before any non-local use

- Add authenticated and authorised admin operations, audit logging and CSRF protections where relevant.
- Put the WAF behind a trusted edge proxy or CDN and configure proxy trust precisely.
- Restrict network access to Redis, Prometheus and Grafana.
- Enable TLS and secure secret management.
- Configure explicit request/body/time limits and upstream connection pools.
- Add tests for concurrency, rate-limit boundaries, Redis outages and proxy failures.
- Tune thresholds against legitimate traffic and measure false positives.
- Run an independent security review and controlled capacity test.
