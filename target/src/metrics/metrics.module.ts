import { Module } from '@nestjs/common';
import { MetricsController } from './metrics.controller';
import { MetricsService } from './metrics.service';
import { MetricsMiddleware } from './metrics.middleware';

@Module({ controllers: [MetricsController], providers: [MetricsService, MetricsMiddleware], exports: [MetricsService] })
export class MetricsModule {}
