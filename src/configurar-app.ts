import { ConfigService } from '@nestjs/config';
import type { ServerResponse } from 'node:http';
import cookieParser from 'cookie-parser';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { NOME_COOKIE_SESSAO } from './auth/sessao.js';
import { FiltroExcecoes } from './comum/filtro-excecoes.filter.js';
import { criarValidacaoPipe } from './comum/validacao.pipe.js';
import { DriverStorage, type VariaveisAmbiente } from './config/variaveis-ambiente.js';
import { PASTA_UPLOADS, ROTA_UPLOADS } from './storage/storage-local.service.js';
import { TAMANHO_MAXIMO_ARQUIVO, TIPOS_IMAGEM } from './uploads/arquivos.js';

/**
 * Configuração comum da aplicação, usada pelo main.ts e pelos testes e2e,
 * para que os testes rodem com o mesmo prefixo, validação, filtros e CORS.
 */
export function configurarApp(app: NestExpressApplication): void {
  const config = app.get<ConfigService<VariaveisAmbiente, true>>(ConfigService);

  app.setGlobalPrefix('api');
  app.use(cookieParser());
  app.enableCors({ origin: config.get('WEB_URL', { infer: true }), credentials: true });
  // Corpo binário das imagens no envio local (PUT /api/uploads/local/...). Folga de 1 MB para a
  // API responder 413 com mensagem própria; acima disso o Express recusa antes.
  app.useBodyParser('raw', { type: Object.keys(TIPOS_IMAGEM), limit: TAMANHO_MAXIMO_ARQUIVO + 1024 * 1024 });
  app.useGlobalPipes(criarValidacaoPipe());
  app.useGlobalFilters(new FiltroExcecoes());
  app.disable('x-powered-by');

  if (config.get('STORAGE_DRIVER', { infer: true }) === DriverStorage.Local) {
    app.useStaticAssets(PASTA_UPLOADS, {
      prefix: `${ROTA_UPLOADS}/`,
      index: false,
      dotfiles: 'deny',
      fallthrough: true,
      // Impede o navegador de interpretar o arquivo como outro tipo (ex.: HTML).
      setHeaders: (res: ServerResponse) => res.setHeader('X-Content-Type-Options', 'nosniff'),
    });
  }

  const documento = SwaggerModule.createDocument(
    app,
    new DocumentBuilder()
      .setTitle('Minha Loja API')
      .setDescription('API do Minha Loja. Rotas autenticadas usam o cookie de sessão (JWT).')
      .setVersion('0.3.0')
      .addCookieAuth(NOME_COOKIE_SESSAO)
      .build(),
  );
  // Interface em /api/docs e JSON em /api/docs-json (usado pelo `npm run gerar-tipos-api` do front).
  SwaggerModule.setup('api/docs', app, documento);
}
