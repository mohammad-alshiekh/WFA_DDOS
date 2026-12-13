import { BadRequestException, Body, Controller, Get, Post, Query } from '@nestjs/common';
import { TargetService } from './target.service';

@Controller()
export class TargetController {
  constructor(private readonly targetService: TargetService) {}

  @Get()
  home(): Record<string, unknown> {
    return {
      service: 'WAF test target',
      status: 'ok',
      endpoints: ['/', '/health', '/api/data', '/login', '/heavy'],
      timestamp: new Date().toISOString(),
    };
  }

  @Get('health')
  health(): Record<string, unknown> {
    return { status: 'healthy', service: 'target', uptimeSeconds: process.uptime(), timestamp: new Date().toISOString() };
  }

  @Get('api/data')
  async getData(@Query('delay') delay = '0'): Promise<Record<string, unknown>> {
    const delayMs = Number(delay);
    if (!Number.isFinite(delayMs) || delayMs < 0 || delayMs > 3000) {
      throw new BadRequestException('delay must be between 0 and 3000 milliseconds');
    }
    if (delayMs > 0) await this.targetService.sleep(delayMs);
    return {
      data: Array.from({ length: 8 }, (_, index) => ({ id: index + 1, sample: `record-${index + 1}` })),
      processed: true,
      timestamp: new Date().toISOString(),
    };
  }

  @Post('login')
  async login(@Body() body: { username?: string }): Promise<Record<string, unknown>> {
    // This is a load-test stub only. Never echo or log passwords.
    await this.targetService.sleep(50);
    return {
      success: true,
      message: 'Dummy login request received; no authentication is performed.',
      username: String(body?.username || 'anonymous').slice(0, 64),
      timestamp: new Date().toISOString(),
    };
  }

  @Get('heavy')
  heavy(): Record<string, unknown> {
    const result = this.targetService.cpuIntensive();
    return { result: result.toFixed(2), iterations: 500000, timestamp: new Date().toISOString() };
  }
}
