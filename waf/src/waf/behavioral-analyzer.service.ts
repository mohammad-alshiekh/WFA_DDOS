import { Injectable, OnModuleDestroy } from '@nestjs/common';
import Redis from 'ioredis';
import { createHash } from 'node:crypto';

@Injectable()
export class BehavioralAnalyzerService implements OnModuleDestroy {
  private readonly redis: Redis;

  constructor() {
    this.redis = new Redis(process.env.REDIS_URL || 'redis://localhost:6379', { maxRetriesPerRequest: 2 });
    this.redis.on('error', (error) => console.error('Redis behavioural store error:', error.message));
  }

  async analyze(ip: string, req: any): Promise<{ suspicious: boolean; score: number; reasons: string[] }> {
    const reasons: string[] = [];
    let score = 0;
    const headers = req.headers || {};
    const userAgent = String(headers['user-agent'] || '').toLowerCase();

    if (!userAgent) {
      score += 25;
      reasons.push('missing_user_agent');
    } else if (/(sqlmap|nikto|masscan|zgrab|nmap|headlesschrome)/i.test(userAgent)) {
      score += 35;
      reasons.push('known_automation_fingerprint');
    }

    if (!headers['accept']) {
      score += 10;
      reasons.push('missing_accept_header');
    }
    if (!headers['accept-language'] && !headers['accept-encoding']) {
      score += 5;
      reasons.push('limited_browser_headers');
    }

    const subject = createHash('sha256').update(ip || 'unknown').digest('hex').slice(0, 32);
    const timingKey = `waf:behaviour:last:${subject}`;
    const previous = await this.redis.get(timingKey);
    const now = Date.now();
    if (previous && now - Number(previous) < 15) {
      score += 15;
      reasons.push('very_short_inter_request_interval');
    }
    await this.redis.set(timingKey, String(now), 'EX', 300);

    const pathKey = `waf:behaviour:paths:${subject}`;
    await this.redis.lpush(pathKey, String(req.originalUrl || req.path || '/').split('?')[0].slice(0, 160));
    await this.redis.ltrim(pathKey, 0, 39);
    await this.redis.expire(pathKey, 300);
    const recent = await this.redis.lrange(pathKey, 0, 19);
    const uniqueRatio = recent.length ? new Set(recent).size / recent.length : 0;
    if (recent.length >= 12 && uniqueRatio > 0.9) {
      score += 15;
      reasons.push('rapid_unique_path_changes');
    }

    return { suspicious: score >= 50, score, reasons };
  }

  async onModuleDestroy(): Promise<void> {
    await this.redis.quit();
  }
}
