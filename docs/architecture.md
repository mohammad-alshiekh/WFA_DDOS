# Architecture and request lifecycle

## Service topology

```mermaid
flowchart TB
  C[Local test client / browser]
  D[Next.js dashboard]
  W[NestJS WAF reverse proxy]
  R[(Redis)]
  T[NestJS target API]
  P[Prometheus]
  G[Grafana]
  C --> D
  C --> W
  D -->|server-side local proxy| W
  W --> R
  W --> T
  W --> P
  T --> P
  P --> G
```

## Request decision path

```mermaid
flowchart TD
  A[HTTP request] --> B{WAF internal route?}
  B -- yes --> C[Health / metrics / admin controller]
  B -- no --> D[Resolve client IP]
  D --> E{Allowlisted?}
  E -- yes --> J[Proxy to target]
  E -- no --> F{Blocklisted?}
  F -- yes --> K[Return 429]
  F -- no --> G[Atomic Redis sliding-window check]
  G --> H{Within configured limit?}
  H -- no --> K
  H -- yes --> I{Behavioural score >= threshold?}
  I -- yes --> K
  I -- no --> J
  J --> L[Return upstream response]
```

## Component responsibilities

| Component | Responsibility | State |
|---|---|---|
| WAF middleware | Excludes internal routes, evaluates policy, proxies accepted HTTP requests | Request-local |
| WAF service | Applies allow/block list, rate limit, behavioural decision | Stateless orchestration |
| Rate limiter | Executes an atomic sorted-set sliding-window operation | Redis |
| Behavioural analyser | Scores request headers, request timing and path variation | Redis |
| WAF metrics | Counts WAF requests, blocks, duration and active work | Prometheus scrape endpoint |
| Target service | Provides controlled endpoints and HTTP instrumentation | In-memory demo data |
| Dashboard | Local simulator, charts and WAF status | Browser state; telemetry in Prometheus |

## Design notes

- The client IP comes from Express `req.ip`. Proxy forwarding is not trusted unless `TRUST_PROXY=true` is deliberately enabled behind a trusted edge proxy.
- Rate-limit keys use a SHA-256 digest of the address to avoid storing raw IP values in Redis key names.
- Prometheus route labels are normalised to a small set of route names; avoid request IDs or arbitrary URL paths as metric labels.
- Allow/block lists persist in Redis and survive container restarts while the Redis volume is retained.
- `/health`, `/metrics` and `/admin/*` are service-local routes and are not passed to the upstream target. The deployment is bound to loopback; the admin API does not implement user authentication and must not be publicly exposed.
