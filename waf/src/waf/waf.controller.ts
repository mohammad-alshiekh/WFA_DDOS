import { BadRequestException, Body, Controller, Get, Post, Res } from '@nestjs/common';
import { isIP } from 'node:net';
import { Response } from 'express';
import { RateLimiterService } from './rate-limiter.service';
import { MetricsService } from './metrics.service';

@Controller()
export class WafController {
  constructor(
    private readonly rateLimiter: RateLimiterService,
    private readonly metrics: MetricsService,
  ) {}

  @Get('metrics')
  async metricsEndpoint(@Res() res: Response): Promise<void> {
    res.setHeader('Content-Type', this.metrics.getContentType());
    res.end(await this.metrics.getMetrics());
  }

  @Get('admin/status')
  async status(): Promise<Record<string, unknown>> {
    const lists = await this.rateLimiter.getLists();
    return {
      rateLimit: Number(process.env.RATE_LIMIT || 100),
      rateLimitWindow: Number(process.env.RATE_LIMIT_WINDOW || 60),
      behavioralEnabled: process.env.ENABLE_BEHAVIORAL === 'true',
      accessLists: lists,
      timestamp: new Date().toISOString(),
    };
  }

  @Post('admin/blacklist')
  async blacklist(@Body('ip') ip: string): Promise<Record<string, unknown>> {
    this.validateIp(ip);
    await this.rateLimiter.blacklistIp(ip);
    return { success: true, ip, action: 'blacklisted' };
  }

  @Post('admin/whitelist')
  async whitelist(@Body('ip') ip: string): Promise<Record<string, unknown>> {
    this.validateIp(ip);
    await this.rateLimiter.whitelistIp(ip);
    return { success: true, ip, action: 'whitelisted' };
  }

  private validateIp(ip: string): void {
    if (!ip || isIP(ip) === 0) {
      throw new BadRequestException('A valid IPv4 or IPv6 address is required.');
    }
  }
}
