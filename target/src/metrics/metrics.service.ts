import { Injectable, OnModuleInit } from '@nestjs/common';
import * as client from 'prom-client';

function routeLabel(path: string): string {
  if (path === '/') return '/';
  if (path.startsWith('/health')) return '/health';
  if (path.startsWith('/api/data')) return '/api/data';
  if (path.startsWith('/login')) return '/login';
  if (path.startsWith('/heavy')) return '/heavy';
  if (path.startsWith('/metrics')) return '/metrics';
  return '/other';
}

@Injectable()
export class MetricsService implements OnModuleInit {
  private register!: client.Registry;
  public httpRequestsTotal!: client.Counter<'method' | 'status' | 'route'>;
  public httpRequestDuration!: client.Histogram<'method' | 'route'>;

  onModuleInit(): void {
    this.register = new client.Registry();
    client.collectDefaultMetrics({ register: this.register, prefix: 'target_' });
    this.httpRequestsTotal = new client.Counter({
      name: 'http_requests_total', help: 'Total HTTP responses from the target service',
      labelNames: ['method', 'status', 'route'], registers: [this.register],
    });
    this.httpRequestDuration = new client.Histogram({
      name: 'http_request_duration_seconds', help: 'Target HTTP request duration in seconds',
      labelNames: ['method', 'route'], buckets: [0.001, 0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5], registers: [this.register],
    });
  }

  observe(method: string, path: string, status: number, seconds: number): void {
    const route = routeLabel(path);
    this.httpRequestsTotal.inc({ method, status: String(status), route });
    this.httpRequestDuration.observe({ method, route }, seconds);
  }

  getMetrics(): Promise<string> { return this.register.metrics(); }
  getContentType(): string { return this.register.contentType; }
}
