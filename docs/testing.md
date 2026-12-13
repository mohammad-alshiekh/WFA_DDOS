# Local validation playbook

## Safety boundary

Use only the Docker Compose lab on the same machine. The provided CLI generator accepts only loopback destinations and limits each run to 20 requests/second for up to 20 seconds. Do not remove those checks to test third-party services.

## 1. Baseline health

```bash
./scripts/smoke-test.sh
```

## 2. Compare the proxy path and direct target

Through WAF:

```bash
TARGET=http://127.0.0.1:3000 TYPE=get_flood INTENSITY=5 DURATION=5 node traffic-generator.js
```

Direct to the lab target:

```bash
TARGET=http://127.0.0.1:3001 TYPE=get_flood INTENSITY=5 DURATION=5 node traffic-generator.js
```

Repeat with `TYPE=post_flood` and `TYPE=slow_endpoint` to exercise the other test endpoints. The latter makes ordinary requests to a CPU-work route; it is not an implementation of the Slowloris protocol technique.

## 3. Observe metrics

- WAF metrics: `http://127.0.0.1:3000/metrics`
- Target metrics: `http://127.0.0.1:3001/metrics`
- Prometheus targets: `http://127.0.0.1:9090/targets`
- Grafana: `http://127.0.0.1:3003`
- Dashboard charts: `http://127.0.0.1:3002/dashboard`

## 4. Record meaningful results

For each run, record the commit, machine resources, Docker versions, WAF rate/window configuration, scenario, destination, configured rate and duration, total requests, response status counts, average/p95/p99 latency if available, target availability, and any observed errors.

Do not report the blocked proportion as a universal mitigation rate. Distinguish blocked requests from successful legitimate requests, and test both protected and direct-target baselines.

## Historical record

`recorded-test-run.md` preserves the single run described in the original repository's `TEST_RESULTS.md`. It is included as historical project evidence; it was not re-executed by the refactor packaging step.
