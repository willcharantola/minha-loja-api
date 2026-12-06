import { Test } from '@nestjs/testing';
import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import type { Server } from 'node:http';
import { AppModule } from '../src/app.module.js';
import { configurarApp } from '../src/configurar-app.js';

/**
 * Testes e2e: usam o banco de DATABASE_URL (que precisa ter sido criado com `npm run db:init`).
 */
describe('API (e2e)', () => {
  let app: NestExpressApplication;
  let servidor: Server;

  beforeAll(async () => {
    const modulo = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = modulo.createNestApplication<NestExpressApplication>();
    configurarApp(app);
    await app.init();
    servidor = app.getHttpServer();
  });

  afterAll(async () => {
    await app.close();
  });

  it('GET /api/saude responde e confirma o banco', async () => {
    const r = await request(servidor).get('/api/saude').expect(200);
    expect(r.body).toEqual({ status: 'ok', banco: 'ok' });
  });

  it('GET /api/tipos-negocio devolve os tipos cadastrados', async () => {
    const r = await request(servidor).get('/api/tipos-negocio').expect(200);
    const nomes = (r.body as { nome: string }[]).map((t) => t.nome);
    expect(nomes).toContain('Confeitaria');
  });

  it('GET /api/formas-pagamento inclui Cheque e Escambo (03_ajustes_mvp.sql)', async () => {
    const r = await request(servidor).get('/api/formas-pagamento').expect(200);
    const nomes = (r.body as { nome: string }[]).map((f) => f.nome);
    expect(nomes).toEqual(expect.arrayContaining(['Pix', 'Crédito', 'Cheque', 'Escambo']));
  });

  it('rota inexistente devolve erro no formato padrão, em português', async () => {
    const r = await request(servidor).get('/api/nao-existe').expect(404);
    expect(r.body).toEqual({ statusCode: 404, message: 'Não encontrado.' });
  });

  it('CORS libera apenas a origem do front, com credenciais', async () => {
    const permitido = await request(servidor).get('/api/saude').set('Origin', 'http://localhost:3000');
    expect(permitido.headers['access-control-allow-origin']).toBe('http://localhost:3000');
    expect(permitido.headers['access-control-allow-credentials']).toBe('true');

    const negado = await request(servidor).get('/api/saude').set('Origin', 'https://site-malicioso.com');
    // A origem liberada é sempre a do front; o navegador bloqueia a resposta para outras origens.
    expect(negado.headers['access-control-allow-origin']).not.toBe('https://site-malicioso.com');
  });

  it('documentação OpenAPI disponível em /api/docs-json', async () => {
    const r = await request(servidor).get('/api/docs-json').expect(200);
    expect((r.body as { paths: object }).paths).toHaveProperty('/api/tipos-negocio');
  });
});
