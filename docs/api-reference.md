# API reference

The host-published services bind to loopback by default. Endpoints below are for local lab use.

## WAF service (`127.0.0.1:3000`)

| Method | Path | Request | Response / purpose |
|---|---|---|---|
| GET | `/health` | — | WAF health and timestamp |
| GET | `/metrics` | — | Prometheus exposition format |
| GET | `/admin/status` | — | Rate limit, window, behaviour toggle and list sizes |
| POST | `/admin/blacklist` | `{ "ip": "127.0.0.2" }` | Add IPv4/IPv6 address to Redis blocklist |
| POST | `/admin/whitelist` | `{ "ip": "127.0.0.2" }` | Add IPv4/IPv6 address to Redis allowlist and remove from blocklist |
| ANY | other paths | HTTP request | Policy evaluation and reverse proxy to the target service |

## Target service (`127.0.0.1:3001`)

| Method | Path | Request | Response / purpose |
|---|---|---|---|
| GET | `/` | — | Service information |
| GET | `/health` | — | Health and uptime |
| GET | `/api/data?delay=0` | Optional `delay` from 0 to 3000 ms | Small sample payload |
| POST | `/login` | JSON dummy username/password | Load-test stub; no real authentication is performed and password is not echoed |
| GET | `/heavy` | — | Bounded CPU-work endpoint for local latency experiments |
| GET | `/metrics` | — | Prometheus exposition format |

## HTTP outcomes

- `200` or other upstream success codes: the target service responded.
- `429`: WAF policy rejected the request.
- `502`: upstream target unavailable or proxy error.
- `504`: upstream request timed out.

The admin endpoints have no authentication in this lab. Keep them inaccessible outside loopback.
