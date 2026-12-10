import type { NestExpressApplication } from '@nestjs/platform-express';
import type { Server } from 'node:http';
import request from 'supertest';
import type { PaginaPublicaDto } from '../src/publico/publico.dto.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { cadastrarUsuario, criarApp, limparDadosDeTeste } from './utilitarios.js';

process.env.LIMITE_TENTATIVAS_DESATIVADO = 'true';

/** Página pública: sem sessão, só produtos visíveis e loja fora do ar sem assinatura em dia. */
describe('Página pública (e2e)', () => {
  let app: NestExpressApplication;
  let servidor: Server;
  let cookie: string;
  let slug: string;
  let id_usuario: number;

  const comSessao = {
    post: (url: string) => request(servidor).post(url).set('Cookie', cookie),
    patch: (url: string) => request(servidor).patch(url).set('Cookie', cookie),
    put: (url: string) => request(servidor).put(url).set('Cookie', cookie),
  };

  beforeAll(async () => {
    ({ app } = await criarApp());
    servidor = app.getHttpServer();
    cookie = await cadastrarUsuario(app, 'publico');

    const negocio = await comSessao
      .patch('/api/negocio')
      .send({ cor_base: '#1e3a8a', link_whatsapp: 'https://wa.me/5567992345567' })
      .expect(200);
    slug = negocio.body.slug as string;
    const prisma = app.get(PrismaService);
    ({ id_usuario } = await prisma.negocio.findUniqueOrThrow({
      where: { slug },
      select: { id_usuario: true },
    }));

    const bolos = await comSessao.post('/api/categorias').send({ nome: 'Bolos' }).expect(201);
    const vazia = await comSessao.post('/api/categorias').send({ nome: 'Só ocultos' }).expect(201);
    await comSessao
      .post('/api/produtos')
      .send({ nome: 'Bolo de cenoura', preco: '45.5', id_categoria: bolos.body.id_categoria })
      .expect(201);
    await comSessao.post('/api/produtos').send({ nome: 'Avulso', preco: '3' }).expect(201);
    await comSessao
      .post('/api/produtos')
      .send({ nome: 'Rascunho', preco: '10', visivel: false, id_categoria: vazia.body.id_categoria })
      .expect(201);
    await comSessao
      .put('/api/negocio/formas-pagamento')
      .send({ ids: [1] })
      .expect(200);
    await comSessao
      .put('/api/negocio/entrega')
      .send({ faz_entrega: true, valor: '5', horario_inicio: '13:00', horario_fim: '21:00' })
      .expect(200);
  });

  afterAll(async () => {
    await limparDadosDeTeste(app);
    await app.close();
  });

  it('responde sem sessão, só com os dados públicos e os produtos visíveis', async () => {
    const r = await request(servidor).get(`/api/publico/${slug}`).expect(200);
    const { disponivel, loja } = r.body as PaginaPublicaDto;
    expect(disponivel).toBe(true);
    expect(loja).toMatchObject({
      slug,
      cor_base: '#1E3A8A',
      link_whatsapp: 'https://wa.me/5567992345567',
      categorias: [{ nome: 'Bolos' }],
      entrega: { faz_entrega: true, valor: '5.00', horario_inicio: '13:00', horario_fim: '21:00' },
      formas_pagamento: [{ id_forma_pagamento: 1 }],
    });
    expect(typeof loja?.tipo_negocio).toBe('string');
    expect(loja?.produtos.map((p) => p.nome)).toEqual(['Bolo de cenoura', 'Avulso']);
    expect(loja?.produtos[0]).toMatchObject({ preco: '45.50', imagens: [] });
    expect(loja).not.toHaveProperty('id_negocio');
    expect(loja).not.toHaveProperty('id_usuario');
  });

  it('aceita o slug com maiúsculas', async () => {
    await request(servidor).get(`/api/publico/${slug.toUpperCase()}`).expect(200);
  });

  it('slug inexistente ou inválido responde 404', async () => {
    const r = await request(servidor).get('/api/publico/loja-que-nao-existe-e2e').expect(404);
    expect(r.body.message).toBe('Loja não encontrada.');
    await request(servidor).get('/api/publico/robots.txt').expect(404);
  });

  it.each(['inadimplente', 'cancelada'] as const)(
    'assinatura %s deixa a loja indisponível, sem expor dados',
    async (status) => {
      const prisma = app.get(PrismaService);
      await prisma.assinatura.updateMany({ where: { id_usuario }, data: { status } });
      try {
        const r = await request(servidor).get(`/api/publico/${slug}`).expect(200);
        expect(r.body).toEqual({ disponivel: false, loja: null });
      } finally {
        await prisma.assinatura.updateMany({ where: { id_usuario }, data: { status: 'trial' } });
      }
    },
  );
});
