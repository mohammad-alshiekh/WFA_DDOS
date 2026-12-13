import { Injectable, OnModuleInit } from '@nestjs/common';
import * as client from 'prom-client';

@Injectable()
export class MetricsService implements OnModuleInit {
  private register!: client.Registry;
  public requestsTotal!: client.Counter<'status' | 'method' | 'route'>;
  public blockedByReason!: client.Counter<'reason'>;
  public processingDuration!: client.Histogram<'status'>;
  public activeConnections!: client.Gauge<string>;

  onModuleInit(): void {
    this.register = new client.Registry();
    client.collectDefaultMetrics({ register: this.register, prefix: 'waf_' });

    this.requestsTotal = new client.Counter({
      name: 'waf_requests_total',
      help: 'Total requests processed by the WAF',
      labelNames: ['status', 'method', 'route'],
      registers: [this.register],
    });
    this.blockedByReason = new client.Counter({
      name: 'waf_blocked_by_reason',
      help: 'Requests blocked by WAF policy reason',
      labelNames: ['reason'],
      registers: [this.register],
    });
    this.processingDuration = new client.Histogram({
      name: 'waf_processing_duration_seconds',
      help: 'Time spent evaluating and proxying WAF requests',
      labelNames: ['status'],
      buckets: [0.001, 0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5],
      registers: [this.register],
    });
    this.activeConnections = new client.Gauge({
      name: 'waf_active_connections',
      help: 'Requests currently being processed by the WAF',
      registers: [this.register],
    });
  }

  getMetrics(): Promise<string> {
    return this.register.metrics();
  }

  getContentType(): string {
    return this.register.contentType;
  }
}
