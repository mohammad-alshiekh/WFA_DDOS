'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Area, AreaChart, Bar, BarChart, CartesianGrid, Legend, Line, LineChart,
  ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts';

type Point = { time: string; wafRps: number; blockedRps: number; targetRps: number; latencyMs: number; memoryMb: number; cpuPercent: number };
type WafStatus = { rateLimit: number; rateLimitWindow: number; behavioralEnabled: boolean; accessLists?: { blocked: number; allowed: number } };
type PromValue = [number | string, string];

const queryRange = async (query: string, minutes: number): Promise<PromValue[]> => {
  const end = Date.now() / 1000;
  const params = new URLSearchParams({ query, start: String(end - minutes * 60), end: String(end), step: '15' });
  const response = await fetch(`/api/prometheus/api/v1/query_range?${params.toString()}`, { cache: 'no-store' });
  if (!response.ok) throw new Error(`Prometheus returned HTTP ${response.status}`);
  const payload = await response.json();
  if (payload.status !== 'success') throw new Error(payload.error || 'Prometheus query failed');
  return payload.data?.result?.[0]?.values || [];
};

const valueAt = (series: PromValue[], timestamp: number): number => {
  const row = series.find((item) => Number(item[0]) === timestamp);
  return row ? Number(row[1]) || 0 : 0;
};
const number = (value: number, digits = 1) => Number.isFinite(value) ? value.toFixed(digits) : '—';

export default function Dashboard() {
  const [minutes, setMinutes] = useState(5);
  const [points, setPoints] = useState<Point[]>([]);
  const [status, setStatus] = useState<WafStatus | null>(null);
  const [updatedAt, setUpdatedAt] = useState('Not yet updated');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setError(null);
    try {
      const [waf, blocked, target, latency, memory, cpu] = await Promise.all([
        queryRange('sum(rate(waf_requests_total[1m]))', minutes),
        queryRange('sum(rate(waf_blocked_by_reason[1m]))', minutes),
        queryRange('sum(rate(http_requests_total[1m]))', minutes),
        queryRange('sum(rate(http_request_duration_seconds_sum[1m])) / clamp_min(sum(rate(http_request_duration_seconds_count[1m])), 0.0001) * 1000', minutes),
        queryRange('waf_process_resident_memory_bytes{job="waf"} / 1024 / 1024', minutes),
        queryRange('(rate(waf_process_cpu_user_seconds_total{job="waf"}[1m]) + rate(waf_process_cpu_system_seconds_total{job="waf"}[1m])) * 100', minutes),
      ]);
      const timestamps = Array.from(new Set(waf.map((row) => Number(row[0])))).sort((a, b) => a - b);
      const next = timestamps.map((timestamp) => ({
        time: new Date(timestamp * 1000).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
        wafRps: valueAt(waf, timestamp), blockedRps: valueAt(blocked, timestamp), targetRps: valueAt(target, timestamp),
        latencyMs: valueAt(latency, timestamp), memoryMb: valueAt(memory, timestamp), cpuPercent: valueAt(cpu, timestamp),
      }));
      setPoints(next);
      setUpdatedAt(new Date().toLocaleTimeString());
      const statusResponse = await fetch('/api/waf/admin/status', { cache: 'no-store' });
      if (statusResponse.ok) setStatus(await statusResponse.json());
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to read monitoring data');
    } finally {
      setLoading(false);
    }
  }, [minutes]);

  useEffect(() => {
    void refresh();
    const timer = window.setInterval(() => void refresh(), 10000);
    return () => window.clearInterval(timer);
  }, [refresh]);

  const latest = points[points.length - 1];
  const blockedShare = useMemo(() => latest && latest.wafRps > 0 ? (latest.blockedRps / latest.wafRps) * 100 : 0, [latest]);

  return (
    <main className="app-shell">
      <header className="topbar container"><Link className="brand" href="/"><span className="brand-mark">S</span><span><strong>SENTINEL</strong><small>WAF LAB</small></span></Link><nav className="nav-links"><Link href="/">Overview</Link><Link href="/simulator">Simulator</Link><Link className="active" href="/dashboard">Analytics</Link></nav><span className="local-pill"><i /> LOCAL LAB</span></header>
      <section className="container page-heading"><div><p className="eyebrow">OBSERVABILITY / 03</p><h1>Security telemetry</h1><p>Metrics collected from the WAF and target services through Prometheus.</p></div><div className="heading-tools"><select value={minutes} onChange={(event) => setMinutes(Number(event.target.value))}><option value={1}>Last minute</option><option value={5}>Last 5 minutes</option><option value={15}>Last 15 minutes</option><option value={30}>Last 30 minutes</option></select><button className="button button-secondary" onClick={() => void refresh()} disabled={loading}>↻ Refresh</button></div></section>

      {error && <section className="container alert-panel"><strong>Metrics unavailable</strong><span>{error}</span><small>Check that Docker services are running and Prometheus targets are healthy.</small></section>}

      <section className="container status-row">
        <div className="status-tile"><span>WAF POLICY</span><strong>{status ? `${status.rateLimit} requests / ${status.rateLimitWindow}s` : 'Waiting for WAF'}</strong><small>Redis sliding-window policy</small></div>
        <div className="status-tile"><span>BEHAVIOURAL ANALYSIS</span><strong className={status?.behavioralEnabled ? 'text-lime' : 'text-muted'}>{status ? (status.behavioralEnabled ? 'Enabled' : 'Disabled') : 'Unknown'}</strong><small>Heuristic request signals</small></div>
        <div className="status-tile"><span>IP ACCESS LISTS</span><strong>{status ? `${status.accessLists?.blocked ?? 0} blocked · ${status.accessLists?.allowed ?? 0} allowed` : 'Waiting for WAF'}</strong><small>Stored in Redis</small></div>
        <div className="status-tile"><span>LAST REFRESH</span><strong>{updatedAt}</strong><small>Auto-refresh every 10 seconds</small></div>
      </section>

      <section className="container kpi-grid">
        <article className="kpi-card"><span>WAF REQUEST RATE</span><strong>{latest ? number(latest.wafRps, 2) : '—'}</strong><small>requests / second</small></article>
        <article className="kpi-card"><span>BLOCKED RATE</span><strong className="text-rose">{latest ? number(latest.blockedRps, 2) : '—'}</strong><small>requests / second</small></article>
        <article className="kpi-card"><span>TARGET AVERAGE LATENCY</span><strong>{latest ? number(latest.latencyMs, 1) : '—'}<em> ms</em></strong><small>Prometheus histogram</small></article>
        <article className="kpi-card"><span>WAF PROCESS MEMORY</span><strong>{latest ? number(latest.memoryMb, 1) : '—'}<em> MB</em></strong><small>process resident set</small></article>
        <article className="kpi-card"><span>WAF CPU RATE</span><strong>{latest ? number(latest.cpuPercent, 1) : '—'}<em> %</em></strong><small>process CPU time rate</small></article>
      </section>

      {loading && points.length === 0 ? <section className="container empty-panel"><div className="loader" /><strong>Loading monitoring data</strong><span>Waiting for Prometheus samples…</span></section> : points.length === 0 ? <section className="container empty-panel"><strong>No time-series samples yet</strong><span>Send a few requests through the local WAF, then refresh this page.</span></section> : <section className="container chart-grid">
        <article className="chart-card chart-wide"><div className="chart-heading"><div><span>TRAFFIC FLOW</span><h2>Requests per second</h2></div><span className="chart-unit">req/s</span></div><ResponsiveContainer width="100%" height={280}><AreaChart data={points}><defs><linearGradient id="wafFill" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="#a3e635" stopOpacity={0.3}/><stop offset="95%" stopColor="#a3e635" stopOpacity={0}/></linearGradient><linearGradient id="targetFill" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="#38bdf8" stopOpacity={0.22}/><stop offset="95%" stopColor="#38bdf8" stopOpacity={0}/></linearGradient></defs><CartesianGrid stroke="#223149" strokeDasharray="3 5" vertical={false}/><XAxis dataKey="time" tick={{fill:'#8191a8',fontSize:11}} axisLine={false} tickLine={false}/><YAxis tick={{fill:'#8191a8',fontSize:11}} axisLine={false} tickLine={false}/><Tooltip contentStyle={{background:'#101b2b',border:'1px solid #2b3d56',borderRadius:12}}/><Legend/><Area type="monotone" dataKey="wafRps" name="WAF" stroke="#a3e635" fill="url(#wafFill)" strokeWidth={2} dot={false}/><Area type="monotone" dataKey="targetRps" name="Target" stroke="#38bdf8" fill="url(#targetFill)" strokeWidth={2} dot={false}/></AreaChart></ResponsiveContainer></article>
        <article className="chart-card"><div className="chart-heading"><div><span>MITIGATION</span><h2>Blocked request rate</h2></div><span className="chart-unit">req/s</span></div><ResponsiveContainer width="100%" height={280}><BarChart data={points}><CartesianGrid stroke="#223149" strokeDasharray="3 5" vertical={false}/><XAxis dataKey="time" tick={{fill:'#8191a8',fontSize:10}} axisLine={false} tickLine={false}/><YAxis tick={{fill:'#8191a8',fontSize:11}} axisLine={false} tickLine={false}/><Tooltip contentStyle={{background:'#101b2b',border:'1px solid #2b3d56',borderRadius:12}}/><Bar dataKey="blockedRps" name="Blocked" fill="#fb7185" radius={[5,5,0,0]}/></BarChart></ResponsiveContainer></article>
        <article className="chart-card"><div className="chart-heading"><div><span>UPSTREAM PERFORMANCE</span><h2>Average response latency</h2></div><span className="chart-unit">ms</span></div><ResponsiveContainer width="100%" height={250}><LineChart data={points}><CartesianGrid stroke="#223149" strokeDasharray="3 5" vertical={false}/><XAxis dataKey="time" tick={{fill:'#8191a8',fontSize:10}} axisLine={false} tickLine={false}/><YAxis tick={{fill:'#8191a8',fontSize:11}} axisLine={false} tickLine={false}/><Tooltip contentStyle={{background:'#101b2b',border:'1px solid #2b3d56',borderRadius:12}}/><Line type="monotone" dataKey="latencyMs" name="Latency" stroke="#c4b5fd" strokeWidth={2} dot={false}/></LineChart></ResponsiveContainer></article>
        <article className="chart-card"><div className="chart-heading"><div><span>PROCESS HEALTH</span><h2>WAF memory footprint</h2></div><span className="chart-unit">MB</span></div><ResponsiveContainer width="100%" height={250}><AreaChart data={points}><CartesianGrid stroke="#223149" strokeDasharray="3 5" vertical={false}/><XAxis dataKey="time" tick={{fill:'#8191a8',fontSize:10}} axisLine={false} tickLine={false}/><YAxis tick={{fill:'#8191a8',fontSize:11}} axisLine={false} tickLine={false}/><Tooltip contentStyle={{background:'#101b2b',border:'1px solid #2b3d56',borderRadius:12}}/><Area type="monotone" dataKey="memoryMb" name="RSS memory" stroke="#38bdf8" fill="#38bdf8" fillOpacity={0.12} strokeWidth={2}/></AreaChart></ResponsiveContainer></article>
      </section>}

      <section className="container footnote-panel"><strong>How to read these charts</strong><p>The request and latency charts are computed from Prometheus counters and histograms. Missing samples are left blank rather than replaced with fabricated values. The blocked share for the latest interval is {latest ? `${number(blockedShare, 1)}%` : 'not available'}; interpret this only in the context of the traffic you generated during the selected time range.</p></section>
      <footer className="container footer"><span>WAF &amp; DDoS PROTECTION LAB</span><span>Telemetry is collected locally.</span><span>MOHAMAD ALSHIEKH</span></footer>
    </main>
  );
}
