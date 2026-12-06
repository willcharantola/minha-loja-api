import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from './app.module.js';
import { configurarApp } from './configurar-app.js';
import type { VariaveisAmbiente } from './config/variaveis-ambiente.js';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  configurarApp(app);
  app.enableShutdownHooks();

  const porta = app.get<ConfigService<VariaveisAmbiente, true>>(ConfigService).get('PORT', { infer: true });
  await app.listen(porta);
  Logger.log(`API em http://localhost:${porta}/api · documentação em /api/docs`, 'Bootstrap');
}
await bootstrap();
