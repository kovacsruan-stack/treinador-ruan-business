import { NestFactory } from '@nestjs/core';
import { ConfigService } from '@nestjs/config';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from './app.module';
import {
  configureApplication,
  resolveHttpBootstrapOptions,
} from './bootstrap/configure-application';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    bufferLogs: true,
    rawBody: true,
    bodyParser: true,
  });
  const config = app.get(ConfigService);
  configureApplication(app, resolveHttpBootstrapOptions(config));
  app.enableShutdownHooks();

  const port = Number(config.get<string>('PORT') ?? 3000);
  const host = config.get<string>('HOST') ?? '127.0.0.1';
  await app.listen(port, host);
}

void bootstrap();
