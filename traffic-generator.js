#!/usr/bin/env node
'use strict';

// Bounded request-load helper for the local Docker Compose lab only.
// It refuses public/non-loopback destinations and caps duration and rate.
const { URL } = require('node:url');

const MAX_RPS = 20;
const MAX_DURATION = 20;
const target = process.env.TARGET || 'http://127.0.0.1:3000';
const type = process.env.TYPE || 'get_flood';
const intensity = Number(process.env.INTENSITY || 5);
const duration = Number(process.env.DURATION || 5);

function validateTarget(raw) {
  let url;
  try { url = new URL(raw); } catch { throw new Error('TARGET must be a valid URL.'); }
  const host = url.hostname.toLowerCase().replace(/^\[|\]$/g, '');
  const loopback = host === 'localhost' || host === '127.0.0.1' || host === '::1';
  if (!loopback) throw new Error('Safety guard: TARGET must use localhost, 127.0.0.1, or ::1.');
  if (!['http:', 'https:'].includes(url.protocol)) throw new Error('TARGET must use HTTP or HTTPS.');
  return url;
}

let base;
try { base = validateTarget(target); } catch (error) { console.error(error.message); process.exit(2); }
if (!Number.isInteger(intensity) || intensity < 1 || intensity > MAX_RPS) {
  console.error(`INTENSITY must be an integer from 1 to ${MAX_RPS} requests/second.`); process.exit(2);
}
if (!Number.isInteger(duration) || duration < 1 || duration > MAX_DURATION) {
  console.error(`DURATION must be an integer from 1 to ${MAX_DURATION} seconds.`); process.exit(2);
}
if (!['get_flood', 'post_flood', 'slow_endpoint', 'slowloris'].includes(type)) {
  console.error('TYPE must be get_flood, post_flood, or slow_endpoint.'); process.exit(2);
}
if (type === 'slowloris') console.warn('Note: legacy TYPE=slowloris maps to slow_endpoint; this is not a wire-level Slowloris implementation.');

const scenario = type === 'slowloris' ? 'slow_endpoint' : type;
const stats = { sent: 0, success: 0, blocked: 0, errors: 0, latency: 0 };
let stopped = false;
let activeRequests = 0;
const MAX_IN_FLIGHT = 8;
const started = Date.now();

function requestPath() {
  if (scenario === 'post_flood') return { path: '/login', method: 'POST', body: JSON.stringify({ username: 'lab-user', password: 'dummy-only' }), headers: { 'content-type': 'application/json' } };
  if (scenario === 'slow_endpoint') return { path: '/heavy', method: 'GET' };
  return { path: '/api/data?delay=0', method: 'GET' };
}

async function sendOne() {
  if (stopped || activeRequests >= MAX_IN_FLIGHT) return;
  activeRequests += 1;
  const spec = requestPath();
  const url = new URL(spec.path, base);
  const start = performance.now();
  try {
    const response = await fetch(url, { method: spec.method, body: spec.body, headers: spec.headers, signal: AbortSignal.timeout(6000) });
    const elapsed = performance.now() - start;
    stats.sent += 1; stats.latency += elapsed;
    if (response.status === 429) stats.blocked += 1;
    else if (response.ok) stats.success += 1;
    else stats.errors += 1;
    await response.arrayBuffer();
  } catch {
    stats.sent += 1; stats.errors += 1; stats.latency += performance.now() - start;
  } finally {
    activeRequests = Math.max(0, activeRequests - 1);
  }
}

function report() {
  const elapsed = Math.max(0.001, (Date.now() - started) / 1000);
  const avg = stats.sent ? stats.latency / stats.sent : 0;
  const rate = stats.sent / elapsed;
  const mitigation = stats.sent ? stats.blocked / stats.sent * 100 : 0;
  console.log('\n\nLOCAL TEST SUMMARY');
  console.log('------------------');
  console.log(`Target:          ${base.origin}`);
  console.log(`Scenario:        ${scenario}`);
  console.log(`Duration:        ${elapsed.toFixed(1)}s`);
  console.log(`Requests:        ${stats.sent}`);
  console.log(`Successful:      ${stats.success}`);
  console.log(`Blocked (429):   ${stats.blocked}`);
  console.log(`Errors:          ${stats.errors}`);
  console.log(`Observed rate:   ${rate.toFixed(1)} req/s`);
  console.log(`Average latency: ${avg.toFixed(1)} ms`);
  console.log(`Blocked share:   ${mitigation.toFixed(1)}%`);
  console.log('\nInterpret the blocked share only for this local run; it is not a general mitigation score.');
}

async function run() {
  console.log(`Starting bounded local test: ${scenario} · ${intensity} req/s · ${duration}s`);
  console.log(`Target: ${base.origin}`);
  const timer = setInterval(() => {
    if (!stopped) void sendOne();
  }, Math.max(50, Math.floor(1000 / intensity)));
  const stopTimer = setTimeout(() => {
    stopped = true;
    clearInterval(timer);
    setTimeout(report, 6500);
  }, duration * 1000);
  process.on('SIGINT', () => {
    if (stopped) return;
    stopped = true; clearInterval(timer); clearTimeout(stopTimer);
    setTimeout(report, 6500);
  });
}

run().catch((error) => { console.error(error); process.exit(1); });
