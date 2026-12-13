import Link from 'next/link';

const modules = [
  { number: '01', title: 'WAF reverse proxy', description: 'Inspect HTTP requests before they reach the target API. Apply allow/block lists, request-rate controls and behavioural signals.', accent: 'lime' },
  { number: '02', title: 'Traffic simulator', description: 'Run bounded request scenarios against the local WAF or the direct target and compare the returned status codes.', accent: 'cyan' },
  { number: '03', title: 'Observability', description: 'Explore Prometheus metrics and Grafana dashboards for request rate, block reasons, latency and active work.', accent: 'violet' },
];

export default function Home() {
  return (
    <main className="app-shell">
      <header className="topbar container">
        <Link className="brand" href="/" aria-label="Sentinel WAF home">
          <span className="brand-mark">S</span>
          <span><strong>SENTINEL</strong><small>WAF LAB</small></span>
        </Link>
        <nav className="nav-links" aria-label="Main navigation">
          <Link href="/">Overview</Link><Link href="/simulator">Simulator</Link><Link href="/dashboard">Analytics</Link>
        </nav>
        <span className="local-pill"><i /> LOCAL LAB</span>
      </header>

      <section className="hero container">
        <div className="hero-copy">
          <p className="eyebrow"><span className="eyebrow-line" /> APPLICATION SECURITY ENGINEERING</p>
          <h1>Observe the traffic.<br /><span>Control the edge.</span></h1>
          <p className="hero-lead">A hands-on Layer 7 protection lab combining a NestJS reverse proxy, Redis-backed request controls, and an observable test environment.</p>
          <div className="hero-actions">
            <Link className="button button-primary" href="/simulator">Open traffic simulator <span>↗</span></Link>
            <Link className="button button-secondary" href="/dashboard">View analytics</Link>
          </div>
          <div className="hero-meta"><span><b /> Redis-backed sliding window</span><span><b /> Behavioural signals</span><span><b /> Prometheus metrics</span></div>
        </div>
        <div className="hero-visual" aria-label="Diagram of client traffic passing through a WAF to a protected target">
          <div className="visual-grid" />
          <div className="visual-orbit orbit-one" /><div className="visual-orbit orbit-two" />
          <div className="flow-node node-client"><small>01 / SOURCE</small><strong>CLIENT</strong><span>HTTP REQUEST</span></div>
          <div className="flow-link link-a"><i /></div>
          <div className="flow-node node-waf"><div className="shield-icon">◇</div><small>02 / INSPECTION</small><strong>WAF ENGINE</strong><span>RATE · SIGNALS · POLICY</span></div>
          <div className="flow-link link-b"><i /></div>
          <div className="flow-node node-target"><small>03 / UPSTREAM</small><strong>TARGET API</strong><span>PROTECTED SERVICE</span></div>
          <div className="visual-footer"><span>REQUEST PATH</span><span className="visual-live"><i /> POLICY ACTIVE</span></div>
        </div>
      </section>

      <section className="container metric-strip">
        <div><span className="metric-label">ARCHITECTURE</span><strong>Reverse proxy</strong><small>Dedicated WAF service</small></div>
        <div><span className="metric-label">STATE STORE</span><strong>Redis</strong><small>Atomic sliding-window script</small></div>
        <div><span className="metric-label">OBSERVABILITY</span><strong>Prometheus + Grafana</strong><small>Metrics and dashboards</small></div>
        <div><span className="metric-label">DEPLOYMENT</span><strong>Docker Compose</strong><small>Local-first environment</small></div>
      </section>

      <section className="container section-block">
        <div className="section-head"><div><p className="eyebrow">THE PLATFORM</p><h2>One lab. Three workflows.</h2></div><p>Move from request inspection to controlled validation and measurable outcomes without leaving the local environment.</p></div>
        <div className="module-grid">
          {modules.map((module) => <article className={`module-card ${module.accent}`} key={module.number}><span className="module-number">{module.number}</span><div className="module-accent" /><h3>{module.title}</h3><p>{module.description}</p></article>)}
        </div>
      </section>

      <section className="container section-block lower-grid">
        <div className="note-panel"><p className="eyebrow">ENGINEERING SCOPE</p><h2>Designed for controlled evaluation.</h2><p>This project demonstrates HTTP application-layer controls. It does not replace upstream network DDoS mitigation, and its heuristics require tuning before any production use.</p><Link href="/dashboard" className="text-link">Inspect collected metrics →</Link></div>
        <div className="stack-panel"><p className="eyebrow">TECHNOLOGY STACK</p><div className="stack-list"><span>NESTJS</span><span>NEXT.JS</span><span>TYPESCRIPT</span><span>REDIS</span><span>PROMETHEUS</span><span>GRAFANA</span><span>DOCKER</span></div><div className="stack-foot">Built as a modular, containerised demonstration environment.</div></div>
      </section>

      <footer className="container footer"><span>WAF &amp; DDoS PROTECTION LAB</span><span>Defensive engineering · Controlled testing · Observability</span><span>MOHAMAD ALSHIEKH</span></footer>
    </main>
  );
}
