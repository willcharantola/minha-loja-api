import type { NestExpressApplication } from '@nestjs/platform-express';
import type { Server } from 'node:http';
import request from 'supertest';
import { criarApp, emailDeTeste } from './utilitarios.js';

/** Limite de tentativas (@nestjs/throttler). Não grava nada no banco (e-mail inexistente). */
describe('Limite de tentativas (e2e)', () => {
  let app: NestExpressApplication;
  let servidor: Server;

  beforeAll(async () => {
    delete process.env.LIMITE_TENTATIVAS_DESATIVADO;
    ({ app } = await criarApp());
    servidor = app.getHttpServer();
  });

  afterAll(async () => {
    await app.close();
  });

  it('POST /api/auth/recuperar-senha aceita 3 pedidos por minuto e recusa o 4º em português', async () => {
    const pedir = () =>
      request(servidor)
        .post('/api/auth/recuperar-senha')
        .send({ email: emailDeTeste('limite') });
    for (let i = 0; i < 3; i++) await pedir().expect(200);
    const r = await pedir().expect(429);
    expect(r.body).toEqual({
      statusCode: 429,
      message: 'Muitas tentativas. Aguarde um pouco e tente novamente.',
    });
  });

  it('rotas fora da autenticação não têm esse limite', async () => {
    for (let i = 0; i < 15; i++) await request(servidor).get('/api/saude').expect(200);
  });
});
