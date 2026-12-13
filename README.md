<div align="center">
  <img src="assets/waf-hero.svg" alt="WAF and DDoS Protection System" width="100%" />

  <h1>WAF &amp; DDoS Protection System</h1>
  <p><strong>A containerized Layer 7 security lab for request filtering, rate limiting, behavioural signals, and observability.</strong></p>
  <p>
    <img src="https://img.shields.io/badge/TypeScript-5.x-3178C6?logo=typescript&logoColor=white" alt="TypeScript" />
    <img src="https://img.shields.io/badge/NestJS-10-E0234E?logo=nestjs&logoColor=white" alt="NestJS" />
    <img src="https://img.shields.io/badge/Next.js-14-black?logo=next.js&logoColor=white" alt="Next.js" />
    <img src="https://img.shields.io/badge/Redis-7.2-DC382D?logo=redis&logoColor=white" alt="Redis" />
    <img src="https://img.shields.io/badge/Prometheus-2.50-E6522C?logo=prometheus&logoColor=white" alt="Prometheus" />
    <img src="https://img.shields.io/badge/Grafana-10.4-F46800?logo=grafana&logoColor=white" alt="Grafana" />
    <img src="https://img.shields.io/badge/Docker-Compose-2496ED?logo=docker&logoColor=white" alt="Docker Compose" />
  </p>
</div>

---

## Overview

This project is an educational Web Application Firewall (WAF) and Layer 7 traffic-protection environment. A NestJS reverse proxy evaluates incoming HTTP requests before forwarding accepted traffic to a separate target service. Redis stores rate-limit and IP access-control state, while Prometheus and Grafana provide visibility into request volume, blocking reasons, latency, and process health. A Next.js dashboard provides a local traffic simulator and analytics views.

The project is intended for **controlled testing on systems you own or are explicitly authorised to assess**. It demonstrates application-layer controls; it is not a substitute for upstream network-level DDoS mitigation, a CDN, a managed edge WAF, or a production security review.

## What is included

| Component | Responsibility | Local URL |
|---|---|---|
| Dashboard | Project overview, controlled simulator, and live charts | http://127.0.0.1:3002 |
| WAF reverse proxy | Request inspection, Redis sliding-window limiting, behavioural signals, IP lists | http://127.0.0.1:3000 |
| Target service | Deliberately simple protected test API and service metrics | http://127.0.0.1:3001 |
| Prometheus | Scrapes WAF and target metrics | http://127.0.0.1:9090 |
| Grafana | Provisioned monitoring dashboard | http://127.0.0.1:3003 |
| Redis | Shared limiter and access-list state | Internal Docker network |

All host-published ports bind to `127.0.0.1` by default. This is deliberate: the demo services and management endpoints are not designed to be exposed directly to the public internet.

## Architecture

```mermaid
flowchart LR
    U[Local browser / test client] --> D[Next.js dashboard]
    U --> W[NestJS WAF reverse proxy]
    D -->|same-origin API proxy| W
    D -->|Prometheus API| P[Prometheus]
    W --> R[(Redis)]
    W --> T[NestJS target API]
    T --> P
    W --> P
    P --> G[Grafana]
```

The detailed diagrams are available in [`docs/architecture.md`](docs/architecture.md) and `assets/`.

## Security controls represented

- **Redis-backed sliding-window rate limiting** using an atomic Lua operation.
- **Behavioural request signals** for suspicious or automation-like request characteristics.
- **IP allowlist and blocklist** management endpoints.
- **Reverse-proxy separation** between the WAF and the test target.
- **Prometheus instrumentation** for accepted/blocked requests, processing time, active requests, target latency, and runtime metrics.
- **Local-only Docker port bindings** and a generated Grafana password for the default startup flow.

> Scope note: the current implementation uses a Redis sorted-set sliding window. It does not implement a separate token-bucket algorithm. The browser and CLI simulators provide bounded local request-load scenarios; the `slow endpoint` scenario is not a wire-level Slowloris implementation.

## Quick start

### Requirements

- Docker Engine and Docker Compose plugin
- `curl` for the smoke-test script
- Optional: Node.js 20+ to run the CLI simulator outside Docker

### 1. Start the environment

```bash
unzip WFA_DDOS_Protection_System_Professional_V2.zip
cd WFA_DDOS_Professional_V2
chmod +x scripts/*.sh
./scripts/start.sh
```

The start script creates `.env` on first run and generates a non-default Grafana password. It then builds and starts the containers.

### 2. Open the services

| Service | URL |
|---|---|
| Dashboard | http://127.0.0.1:3002 |
| Traffic simulator | http://127.0.0.1:3002/simulator |
| Analytics | http://127.0.0.1:3002/dashboard |
| WAF health | http://127.0.0.1:3000/health |
| WAF metrics | http://127.0.0.1:3000/metrics |
| Target health | http://127.0.0.1:3001/health |
| Prometheus | http://127.0.0.1:9090 |
| Grafana | http://127.0.0.1:3003 |

Grafana credentials are stored in the generated local `.env` file. Do not publish that file or reuse its password elsewhere.

### 3. Check service health

```bash
./scripts/status.sh
./scripts/validate-package.sh
./scripts/smoke-test.sh
```

### 4. Stop the environment

```bash
./scripts/stop.sh
```

This stops containers but preserves named volumes. To intentionally delete local metrics and Redis data, use `docker compose down -v`.

## Controlled local test

The CLI generator is intentionally restricted to loopback targets and conservative limits. Example:

```bash
TARGET=http://127.0.0.1:3000 TYPE=get_flood INTENSITY=5 DURATION=5 node traffic-generator.js
```

Compare with the direct test target:

```bash
TARGET=http://127.0.0.1:3001 TYPE=get_flood INTENSITY=5 DURATION=5 node traffic-generator.js
```

Supported `TYPE` values:

| Type | Behaviour |
|---|---|
| `get_flood` | Bounded GET request load against `/api/data` |
| `post_flood` | Bounded POST request load against `/login` using dummy data only |
| `slow_endpoint` | Bounded requests to the target's CPU-work endpoint `/heavy` |

Limits: **1–20 requests/second** and **1–20 seconds**. The target must resolve to `localhost`, `127.0.0.1`, or `::1`. The `slow_endpoint` scenario is not a protocol-level Slowloris test.

For a repeatable test plan, see [`docs/testing.md`](docs/testing.md). Validation coverage and limitations are documented in [`docs/validation-notes.md`](docs/validation-notes.md). Only run tests against this local Compose lab.

## Configuration

Copy `.env.example` to `.env` if you want to configure values manually:

```bash
cp .env.example .env
```

| Variable | Default | Meaning |
|---|---:|---|
| `RATE_LIMIT` | `100` | Requests allowed per IP in the sliding window |
| `RATE_LIMIT_WINDOW` | `60` | Sliding window size, in seconds |
| `ENABLE_BEHAVIORAL` | `true` | Enable the heuristic request analyser |
| `TRUST_PROXY` | `false` | Trust proxy-provided client IP headers only when deployed behind a known trusted proxy |
| `GRAFANA_ADMIN_USER` | `admin` | Local Grafana account name |
| `GRAFANA_ADMIN_PASSWORD` | generated | Local Grafana password |

Do not set `TRUST_PROXY=true` unless the WAF is behind a reverse proxy that sanitises and replaces forwarding headers. Never expose the management endpoints to untrusted networks.

## API reference

### WAF

| Method | Path | Purpose |
|---|---|---|
| `GET` | `/health` | WAF health status |
| `GET` | `/metrics` | Prometheus metrics |
| `GET` | `/admin/status` | Current WAF policy values |
| `POST` | `/admin/blacklist` | Add an IP to the blocklist; body: `{ "ip": "127.0.0.2" }` |
| `POST` | `/admin/whitelist` | Add an IP to the allowlist; body: `{ "ip": "127.0.0.2" }` |

### Target service

| Method | Path | Purpose |
|---|---|---|
| `GET` | `/` | Target service information |
| `GET` | `/health` | Health status |
| `GET` | `/api/data?delay=0` | Test data endpoint; optional bounded delay |
| `POST` | `/login` | Dummy login simulation; never use real credentials |
| `GET` | `/heavy` | CPU-work endpoint for local testing |
| `GET` | `/metrics` | Prometheus metrics |

## Metrics

The dashboard and Grafana use the project's Prometheus metrics, including:

- `waf_requests_total` — WAF requests by status, method, and bounded route label
- `waf_blocked_by_reason` — requests blocked by policy reason
- `waf_processing_duration_seconds` — WAF processing duration
- `waf_active_connections` — currently active WAF requests
- `http_requests_total` — target HTTP responses
- `http_request_duration_seconds` — target request duration
- Default Node.js process/runtime metrics from `prom-client`

The dashboard uses Prometheus data only. It does not manufacture CPU, memory, or request-rate values when metrics are missing.

## Recorded test evidence

The source repository contains a local test record dated **16 November 2026**. That record reports one 10-second run at approximately 98 requests/second, with 990 requests sent through the WAF and 990 returned as HTTP 429. It also records 990 successful requests when sent directly to the unprotected target. These are historical, environment-specific observations—not a guarantee of 100% mitigation, not a benchmark across multiple environments, and not a production DDoS certification. See [`docs/recorded-test-run.md`](docs/recorded-test-run.md).

## Refactor details

See [`REFRACTOR-REPORT.md`](REFRACTOR-REPORT.md) for the source-aware change summary and [`docs/validation-notes.md`](docs/validation-notes.md) for checks completed and checks still required on a Docker-enabled machine.

## Project structure

```text
WFA_DDOS_Professional_V2/
├── assets/                 # Project banner and architecture SVGs
├── dashboard/              # Next.js dashboard and local API proxy routes
├── docs/                   # Architecture, security, API and test guides
├── grafana/provisioning/   # Datasource and dashboard provisioning
├── prometheus/             # Scrape configuration
├── scripts/                # Start, stop, status and smoke-test helpers
├── target/                 # NestJS test target service
├── waf/                    # NestJS reverse proxy and WAF controls
├── docker-compose.yml
├── traffic-generator.js    # Local-only bounded traffic simulator
└── README.md
```

## Known limitations

- This is a learning and demonstration project, not a managed production security product.
- It focuses on HTTP application-layer controls. It cannot absorb volumetric L3/L4 attacks that saturate an upstream link.
- IP allow/block lists are stored in Redis but are not a replacement for a full identity, authorisation, audit, and change-approval system.
- Behavioural checks are heuristics and can produce false positives or false negatives; they need tuning against representative legitimate traffic.
- The target API intentionally contains a CPU-work endpoint and dummy login simulation for local testing.
- The dashboard's simulator is bounded and local-only. It is not intended for third-party performance testing.
- Do not expose Redis, Prometheus, Grafana, the target service, or WAF admin routes directly to the public internet.

## Development commands

```bash
# Build services through Docker
./scripts/start.sh

# View logs
docker compose logs -f waf target dashboard

# Restart one service
docker compose restart waf

# Rebuild after source changes
docker compose up -d --build

# Stop without deleting volumes
./scripts/stop.sh
```

## Author

**Mohamad Alshiekh**  
Repository: [WFA_DDOS_protection_system](https://github.com/mohammad-alshiekh/WFA_DDOS_protection_system)

---

<p align="center"><strong>Defensive engineering · Controlled testing · Observable systems</strong></p>
