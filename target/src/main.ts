import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule);
  const port = Number(process.env.PORT || 3001);
  await app.listen(port, '0.0.0.0');
  console.log(`Target test service listening on ${port}`);
}

bootstrap().catch((error: unknown) => {
  console.error('Target service failed to start', error);
  process.exit(1);
});
