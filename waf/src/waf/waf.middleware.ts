import { Injectable, NestMiddleware } from '@nestjs/common';
import { Request, Response, NextFunction } from 'express';
import { WafService } from './waf.service';
import { MetricsService } from './metrics.service';

const HOP_BY_HOP_HEADERS = new Set([
  'connection', 'keep-alive', 'proxy-authenticate', 'proxy-authorization',
  'te', 'trailer', 'transfer-encoding', 'upgrade', 'host', 'content-length',
]);

@Injectable()
export class WafMiddleware implements NestMiddleware {
  constructor(
    private readonly wafService: WafService,
    private readonly metrics: MetricsService,
  ) {}

  async use(req: Request, res: Response, next: NextFunction): Promise<void> {
    // These routes belong to the WAF service itself and must not be proxied.
    const requestPath = String(req.originalUrl || '/').split('?')[0];
    if (requestPath === '/health' || requestPath.startsWith('/metrics') || requestPath.startsWith('/admin')) {
      next();
      return;
    }

    const startedAt = Date.now();
    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
    let metricStatus = 'error';
    this.metrics.activeConnections.inc();

    try {
      const decision = await this.wafService.checkRequest(clientIp, req);
      if (!decision.allowed) {
        metricStatus = 'blocked';
        res.status(429).json({
          error: 'Request blocked by WAF',
          reason: decision.reason || 'policy',
          timestamp: new Date().toISOString(),
        });
        return;
      }

      const baseUrl = process.env.TARGET_URL || 'http://localhost:3001';
      const targetUrl = new URL(req.originalUrl, baseUrl);
      const headers: Record<string, string> = {};
      for (const [key, value] of Object.entries(req.headers)) {
        const normalized = key.toLowerCase();
        if (!HOP_BY_HOP_HEADERS.has(normalized) && value !== undefined) {
          headers[key] = Array.isArray(value) ? value.join(', ') : String(value);
        }
      }

      const method = req.method.toUpperCase();
      const body = ['GET', 'HEAD'].includes(method) ? undefined : JSON.stringify(req.body ?? {});
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 15000);
      try {
        const upstream = await fetch(targetUrl, {
          method,
          headers,
          body,
          signal: controller.signal,
          redirect: 'manual',
        });
        const responseBuffer = Buffer.from(await upstream.arrayBuffer());
        for (const [key, value] of upstream.headers.entries()) {
          const normalized = key.toLowerCase();
          if (!HOP_BY_HOP_HEADERS.has(normalized) && normalized !== 'content-encoding') {
            res.setHeader(key, value);
          }
        }
        metricStatus = upstream.ok ? 'allowed' : 'upstream_error';
        res.status(upstream.status).send(responseBuffer);
      } finally {
        clearTimeout(timeout);
      }
    } catch (error) {
      metricStatus = 'error';
      const isAbort = error instanceof Error && error.name === 'AbortError';
      console.error('WAF proxy error:', error instanceof Error ? error.message : 'unknown error');
      if (!res.headersSent) {
        res.status(isAbort ? 504 : 502).json({
          error: isAbort ? 'Upstream request timed out' : 'Upstream service unavailable',
          timestamp: new Date().toISOString(),
        });
      }
    } finally {
      this.metrics.activeConnections.dec();
      this.metrics.processingDuration.observe({ status: metricStatus }, (Date.now() - startedAt) / 1000);
    }
  }
}
