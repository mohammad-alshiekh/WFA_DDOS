# Historical local test run (16 November 2026)

This document reformats the test measurements recorded in the source repository's `TEST_RESULTS.md`. The figures below are a historical, single-environment record from Docker Compose on Linux. They were not independently rerun when preparing this refactor package.

## Recorded configuration

- WAF rate limit: 100 requests per 60-second window
- Behavioural analysis: enabled
- Test duration: approximately 10 seconds

## Recorded results

| Scenario | Requests | HTTP 200 | HTTP 429 | Errors | Average latency | Observed rate |
|---|---:|---:|---:|---:|---:|---:|
| Direct to target | 990 | 990 | 0 | 0 | 2.7 ms | 98.0 req/s |
| Through WAF | 990 | 0 | 990 | 0 | 4.3 ms | 98.0 req/s |

The repository recorded a 100% HTTP 429 share for that one protected request-load run. This does not prove that all attack traffic will be blocked or that legitimate traffic will always be preserved under all conditions.

## Recorded monitoring observations

- Target request count sample: 7,559
- Target mean latency estimate: approximately 0.9 ms, with reported p99 below 5 ms
- WAF process CPU time: 84.28 seconds cumulative at capture time
- WAF resident memory: approximately 70 MB
- WAF and target Prometheus jobs: UP
- Dashboard scrape job: DOWN because the dashboard did not expose a `/metrics` endpoint

## Interpretation

The direct-target and protected-WAF tests demonstrate the basic comparison workflow. A more rigorous evaluation should include multiple rates, durations, concurrency levels, warm-up intervals, repeated runs, legitimate mixed traffic, p95/p99 latency and target health. Keep raw output and environment details with any future report.
