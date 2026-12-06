import { ConfigService } from '@nestjs/config';
import cookieParser from 'cookie-parser';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { NOME_COOKIE_SESSAO } from './auth/sessao.js';
import { FiltroExcecoes } from './comum/filtro-excecoes.filter.js';
import { criarValidacaoPipe } from './comum/validacao.pipe.js';
import { DriverStorage, type VariaveisAmbiente } from './config/variaveis-ambiente.js';
import { PASTA_UPLOADS, ROTA_UPLOADS } from './storage/storage-local.service.js';

/**
 * Configuração comum da aplicação, usada pelo main.ts e pelos testes e2e,
 * para que os testes rodem com o mesmo prefixo, validação, filtros e CORS.
 */
export function configurarApp(app: NestExpressApplication): void {
  const config = app.get<ConfigService<VariaveisAmbiente, true>>(ConfigService);

  app.setGlobalPrefix('api');
  app.use(cookieParser());
  app.enableCors({ origin: config.get('WEB_URL', { infer: true }), credentials: true });
  app.useGlobalPipes(criarValidacaoPipe());
  app.useGlobalFilters(new FiltroExcecoes());
  app.disable('x-powered-by');

  if (config.get('STORAGE_DRIVER', { infer: true }) === DriverStorage.Local) {
    app.useStaticAssets(PASTA_UPLOADS, {
      prefix: `${ROTA_UPLOADS}/`,
      index: false,
      dotfiles: 'deny',
      fallthrough: true,
    });
  }

  const documento = SwaggerModule.createDocument(
    app,
    new DocumentBuilder()
      .setTitle('Minha Loja API')
      .setDescription('API do Minha Loja. Rotas autenticadas usam o cookie de sessão (JWT).')
      .setVersion('0.2.0')
      .addCookieAuth(NOME_COOKIE_SESSAO)
      .build(),
  );
  // Interface em /api/docs e JSON em /api/docs-json (usado pelo `npm run gerar-tipos-api` do front).
  SwaggerModule.setup('api/docs', app, documento);
}
