import { Injectable } from '@nestjs/common';
import { RateLimiterService } from './rate-limiter.service';
import { BehavioralAnalyzerService } from './behavioral-analyzer.service';
import { MetricsService } from './metrics.service';

function metricRoute(path: string): string {
  if (path === '/') return '/';
  if (path.startsWith('/api/data')) return '/api/data';
  if (path.startsWith('/login')) return '/login';
  if (path.startsWith('/heavy')) return '/heavy';
  return '/other';
}

@Injectable()
export class WafService {
  constructor(
    private readonly rateLimiter: RateLimiterService,
    private readonly behaviouralAnalyzer: BehavioralAnalyzerService,
    private readonly metrics: MetricsService,
  ) {}

  async checkRequest(ip: string, req: any): Promise<{ allowed: boolean; reason?: string }> {
    const method = String(req.method || 'GET').toUpperCase();
    const route = metricRoute(String(req.originalUrl || req.path || '/').split('?')[0]);

    if (await this.rateLimiter.isWhitelisted(ip)) {
      this.metrics.requestsTotal.inc({ status: 'allowed', method, route });
      return { allowed: true };
    }

    if (await this.rateLimiter.isBlacklisted(ip)) {
      this.metrics.blockedByReason.inc({ reason: 'ip_blocklist' });
      this.metrics.requestsTotal.inc({ status: 'blocked', method, route });
      return { allowed: false, reason: 'ip_blocklist' };
    }

    const limit = Number(process.env.RATE_LIMIT || 100);
    const windowSeconds = Number(process.env.RATE_LIMIT_WINDOW || 60);
    const rate = await this.rateLimiter.isAllowed(ip, limit, windowSeconds);
    if (!rate.allowed) {
      this.metrics.blockedByReason.inc({ reason: 'rate_limit' });
      this.metrics.requestsTotal.inc({ status: 'blocked', method, route });
      return { allowed: false, reason: `rate_limit (${limit}/${windowSeconds}s)` };
    }

    if (process.env.ENABLE_BEHAVIORAL === 'true') {
      const behaviour = await this.behaviouralAnalyzer.analyze(ip, req);
      if (behaviour.suspicious) {
        this.metrics.blockedByReason.inc({ reason: 'behavioural' });
        this.metrics.requestsTotal.inc({ status: 'blocked', method, route });
        return { allowed: false, reason: `behavioural (${behaviour.score}): ${behaviour.reasons.join(', ')}` };
      }
    }

    this.metrics.requestsTotal.inc({ status: 'allowed', method, route });
    return { allowed: true };
  }
}
