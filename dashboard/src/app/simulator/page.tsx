'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';

type Scenario = 'get_flood' | 'post_flood' | 'slow_endpoint';
type Destination = 'waf' | 'direct';
type LogType = 'success' | 'blocked' | 'error' | 'info';
type LogEntry = { id: number; time: string; type: LogType; message: string; details?: string };
type Stats = { sent: number; success: number; blocked: number; errors: number; totalLatency: number };
const EMPTY: Stats = { sent: 0, success: 0, blocked: 0, errors: 0, totalLatency: 0 };

const scenarios: { value: Scenario; title: string; subtitle: string }[] = [
  { value: 'get_flood', title: 'GET request load', subtitle: 'Repeated read-only requests to /api/data.' },
  { value: 'post_flood', title: 'POST request load', subtitle: 'Dummy payloads sent to the /login simulation endpoint.' },
  { value: 'slow_endpoint', title: 'Slow endpoint load', subtitle: 'Requests to the CPU-work endpoint. This is not a protocol-level Slowloris test.' },
];

export default function Simulator() {
  const [scenario, setScenario] = useState<Scenario>('get_flood');
  const [destination, setDestination] = useState<Destination>('waf');
  const [intensity, setIntensity] = useState(5);
  const [duration, setDuration] = useState(5);
  const [running, setRunning] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [stats, setStats] = useState<Stats>(EMPTY);
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const deadlineRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const runningRef = useRef(false);
  const inFlightRef = useRef(0);
  const controllersRef = useRef<Set<AbortController>>(new Set());
  const startRef = useRef(0);
  const idRef = useRef(0);
  const statsRef = useRef<Stats>(EMPTY);

  const appendLog = useCallback((type: LogType, message: string, details?: string) => {
    setLogs((current) => [{ id: ++idRef.current, time: new Date().toLocaleTimeString(), type, message, details }, ...current].slice(0, 100));
  }, []);

  const updateStats = useCallback((mutate: (current: Stats) => Stats) => {
    const next = mutate(statsRef.current);
    statsRef.current = next;
    setStats(next);
  }, []);

  const sendOne = useCallback(async () => {
    if (!runningRef.current || inFlightRef.current >= 8) return;
    inFlightRef.current += 1;
    const controller = new AbortController();
    controllersRef.current.add(controller);
    const timeout = setTimeout(() => controller.abort(), 6000);
    const base = destination === 'waf' ? '/api/waf' : '/api/target';
    const endpoint = scenario === 'get_flood' ? `${base}/api/data?delay=0` : scenario === 'post_flood' ? `${base}/login` : `${base}/heavy`;
    const options: RequestInit = scenario === 'post_flood'
      ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username: 'lab-user', password: 'dummy-only' }), signal: controller.signal }
      : { method: 'GET', signal: controller.signal };
    const start = performance.now();
    try {
      const response = await fetch(endpoint, options);
      const latency = performance.now() - start;
      updateStats((current) => ({
        ...current, sent: current.sent + 1,
        success: current.success + (response.ok ? 1 : 0),
        blocked: current.blocked + (response.status === 429 ? 1 : 0),
        errors: current.errors + (!response.ok && response.status !== 429 ? 1 : 0),
        totalLatency: current.totalLatency + latency,
      }));
      if (response.status === 429) appendLog('blocked', 'Request rejected by WAF', `${scenario} · ${Math.round(latency)} ms`);
      else if (!response.ok) appendLog('error', `Upstream returned ${response.status}`, `${scenario} · ${Math.round(latency)} ms`);
      else appendLog('success', 'Request completed', `${scenario} · ${Math.round(latency)} ms`);
    } catch (error) {
      updateStats((current) => ({ ...current, sent: current.sent + 1, errors: current.errors + 1 }));
      appendLog('error', error instanceof Error ? error.name : 'Request error', 'Local request did not complete');
    } finally {
      clearTimeout(timeout);
      controllersRef.current.delete(controller);
      inFlightRef.current = Math.max(0, inFlightRef.current - 1);
    }
  }, [appendLog, destination, scenario, updateStats]);

  const stop = useCallback((reason = 'Simulation stopped') => {
    if (!runningRef.current) return;
    runningRef.current = false;
    setRunning(false);
    if (intervalRef.current) clearInterval(intervalRef.current);
    if (deadlineRef.current) clearTimeout(deadlineRef.current);
    intervalRef.current = null;
    deadlineRef.current = null;
    controllersRef.current.forEach((controller) => controller.abort());
    controllersRef.current.clear();
    appendLog('info', reason, `${statsRef.current.sent} requests issued`);
  }, [appendLog]);

  const start = useCallback(() => {
    if (runningRef.current) return;
    statsRef.current = { ...EMPTY };
    setStats({ ...EMPTY });
    setLogs([]);
    setElapsed(0);
    startRef.current = Date.now();
    runningRef.current = true;
    setRunning(true);
    appendLog('info', 'Local simulation started', `${scenario} · ${destination} · ${intensity} req/s · ${duration}s`);
    const intervalMs = Math.max(50, Math.floor(1000 / intensity));
    intervalRef.current = setInterval(() => {
      if (!runningRef.current) return;
      setElapsed((Date.now() - startRef.current) / 1000);
      void sendOne();
    }, intervalMs);
    deadlineRef.current = setTimeout(() => stop('Configured test duration completed'), duration * 1000);
  }, [appendLog, destination, duration, intensity, scenario, sendOne, stop]);

  useEffect(() => () => {
    runningRef.current = false;
    if (intervalRef.current) clearInterval(intervalRef.current);
    if (deadlineRef.current) clearTimeout(deadlineRef.current);
    controllersRef.current.forEach((controller) => controller.abort());
  }, []);

  const averageLatency = stats.sent ? stats.totalLatency / stats.sent : 0;
  const blockedRate = stats.sent ? (stats.blocked / stats.sent) * 100 : 0;
  const progress = running ? Math.min(100, (elapsed / duration) * 100) : 0;

  return (
    <main className="app-shell">
      <header className="topbar container"><Link className="brand" href="/"><span className="brand-mark">S</span><span><strong>SENTINEL</strong><small>WAF LAB</small></span></Link><nav className="nav-links"><Link href="/">Overview</Link><Link className="active" href="/simulator">Simulator</Link><Link href="/dashboard">Analytics</Link></nav><span className="local-pill"><i /> LOOPBACK ONLY</span></header>
      <section className="container page-heading"><div><p className="eyebrow">VALIDATION / 02</p><h1>Controlled traffic simulator</h1><p>Generate bounded HTTP request load against the local WAF or the direct test target.</p></div></section>
      <section className="container safety-banner"><span className="safety-icon">!</span><div><strong>Local lab only</strong><p>This interface sends requests only to the project's local API routes. Maximum 20 requests/second and 20 seconds per run. Do not expose this simulator or use it against third-party systems.</p></div></section>

      <section className="container simulator-grid">
        <article className="panel-card"><div className="panel-heading"><div><span>TEST CONFIGURATION</span><h2>Scenario setup</h2></div><span className="panel-index">01</span></div>
          <label className="field-label">Request pattern</label>
          <div className="choice-list">{scenarios.map((item) => <button key={item.value} type="button" className={`choice-card ${scenario === item.value ? 'selected' : ''}`} onClick={() => setScenario(item.value)} disabled={running}><span className="choice-radio"/><span className="choice-copy"><strong>{item.title}</strong><small>{item.subtitle}</small></span></button>)}</div>
          <label className="field-label">Destination</label>
          <div className="segmented"><button type="button" className={destination === 'waf' ? 'selected' : ''} onClick={() => setDestination('waf')} disabled={running}>Through WAF</button><button type="button" className={destination === 'direct' ? 'selected' : ''} onClick={() => setDestination('direct')} disabled={running}>Direct target</button></div>
          <div className="range-field"><div><label className="field-label">Request rate</label><strong>{intensity} <small>req/s</small></strong></div><input type="range" min="1" max="20" value={intensity} onChange={(event) => setIntensity(Number(event.target.value))} disabled={running}/><div className="range-limits"><span>1 req/s</span><span>20 req/s max</span></div></div>
          <div className="range-field"><div><label className="field-label">Duration</label><strong>{duration} <small>seconds</small></strong></div><input type="range" min="1" max="20" value={duration} onChange={(event) => setDuration(Number(event.target.value))} disabled={running}/><div className="range-limits"><span>1 second</span><span>20 seconds max</span></div></div>
          <div className="sim-actions"><button className="button button-primary" onClick={running ? () => stop() : start}>{running ? 'Stop simulation' : 'Start local test'} <span>{running ? 'Ⅱ' : '▶'}</span></button><small>Requests are capped and cancelled when the test stops.</small></div>
        </article>

        <article className="panel-card results-card"><div className="panel-heading"><div><span>LIVE RESULT</span><h2>Request telemetry</h2></div><span className={`run-state ${running ? 'running' : ''}`}><i/>{running ? 'RUNNING' : 'IDLE'}</span></div>
          <div className="result-grid"><div className="result-tile"><span>TOTAL</span><strong>{stats.sent.toLocaleString()}</strong></div><div className="result-tile"><span>SUCCESS</span><strong className="text-lime">{stats.success.toLocaleString()}</strong></div><div className="result-tile"><span>BLOCKED</span><strong className="text-rose">{stats.blocked.toLocaleString()}</strong></div><div className="result-tile"><span>ERRORS</span><strong>{stats.errors.toLocaleString()}</strong></div></div>
          <div className="result-highlight"><div><span>BLOCKED SHARE</span><strong>{blockedRate.toFixed(1)}%</strong></div><div><span>AVERAGE CLIENT LATENCY</span><strong>{averageLatency.toFixed(1)} <small>ms</small></strong></div><div><span>ELAPSED</span><strong>{Math.min(elapsed, duration).toFixed(1)} <small>s</small></strong></div></div>
          {running && <div className="progress-wrap"><div><span>Test progress</span><b>{progress.toFixed(0)}%</b></div><div className="progress-track"><i style={{ width: `${progress}%` }}/></div></div>}
          <p className="result-disclaimer">The blocked share is the observed HTTP 429 proportion from this run. It is not a general mitigation effectiveness score.</p>
        </article>
      </section>

      <section className="container panel-card log-panel"><div className="panel-heading"><div><span>EVENT STREAM</span><h2>Simulation log</h2></div><button className="button button-secondary button-small" onClick={() => setLogs([])} disabled={running}>Clear log</button></div><div className="log-list">{logs.length === 0 ? <div className="log-empty">No events yet. Start a local test to record responses here.</div> : logs.map((entry) => <div className={`log-row log-${entry.type}`} key={entry.id}><time>{entry.time}</time><b>{entry.type.toUpperCase()}</b><span>{entry.message}</span><small>{entry.details}</small></div>)}</div></section>
      <footer className="container footer"><span>WAF &amp; DDoS PROTECTION LAB</span><span>Controlled requests only.</span><span>MOHAMAD ALSHIEKH</span></footer>
    </main>
  );
}
