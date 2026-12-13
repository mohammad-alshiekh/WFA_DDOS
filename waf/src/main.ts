import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import * as bodyParser from 'body-parser';
import { AppModule } from './app.module';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, { logger: ['error', 'warn', 'log'] });
  app.set('trust proxy', process.env.TRUST_PROXY === 'true');
  app.use(bodyParser.json({ limit: '1mb' }));
  app.use(bodyParser.urlencoded({ extended: true, limit: '1mb' }));

  const port = Number(process.env.PORT || 3000);
  await app.listen(port, '0.0.0.0');
  console.log(`WAF reverse proxy listening on ${port}`);
  console.log(`Target: ${process.env.TARGET_URL || 'http://localhost:3001'}`);
}

bootstrap().catch((error: unknown) => {
  console.error('WAF failed to start', error);
  process.exit(1);
});
