import type { NestExpressApplication } from '@nestjs/platform-express';
import type { Server } from 'node:http';
import request from 'supertest';
import { cadastrarUsuario, criarApp, limparDadosDeTeste } from './utilitarios.js';

process.env.LIMITE_TENTATIVAS_DESATIVADO = 'true';

/** PNG 1x1 válido. */
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==',
  'base64',
);
const caminho = (url: string) => new URL(url).pathname;

/**
 * Negócio, categorias, produtos e imagens, com dois usuários (A e B) para conferir que um não
 * enxerga nem altera os dados do outro. Grava no banco de DATABASE_URL e em uploads/ (driver
 * local); tudo é apagado no final.
 */
describe('Negócio e produtos (e2e)', () => {
  let app: NestExpressApplication;
  let servidor: Server;
  let cookieA: string;
  let cookieB: string;

  const comoA = () => ({
    get: (url: string) => request(servidor).get(url).set('Cookie', cookieA),
    post: (url: string) => request(servidor).post(url).set('Cookie', cookieA),
    patch: (url: string) => request(servidor).patch(url).set('Cookie', cookieA),
    put: (url: string) => request(servidor).put(url).set('Cookie', cookieA),
    delete: (url: string) => request(servidor).delete(url).set('Cookie', cookieA),
  });
  const comoB = () => ({
    get: (url: string) => request(servidor).get(url).set('Cookie', cookieB),
    post: (url: string) => request(servidor).post(url).set('Cookie', cookieB),
    patch: (url: string) => request(servidor).patch(url).set('Cookie', cookieB),
    put: (url: string) => request(servidor).put(url).set('Cookie', cookieB),
    delete: (url: string) => request(servidor).delete(url).set('Cookie', cookieB),
  });

  /** Fluxo completo de envio no driver local: pede a URL e faz o PUT do arquivo. */
  async function enviarImagem(cookie: string, finalidade: string, conteudo = PNG): Promise<string> {
    const r = await request(servidor)
      .post('/api/uploads/url')
      .set('Cookie', cookie)
      .send({ finalidade, tipo_conteudo: 'image/png', tamanho: conteudo.length })
      .expect(200);
    expect(r.body).toMatchObject({ driver: 'local', metodo: 'PUT', incluirCredenciais: true });
    await request(servidor)
      .put(caminho(r.body.urlUpload as string))
      .set('Cookie', cookie)
      .set('Content-Type', 'image/png')
      .send(conteudo)
      .expect(204);
    return r.body.urlPublica as string;
  }

  beforeAll(async () => {
    ({ app } = await criarApp());
    servidor = app.getHttpServer();
    cookieA = await cadastrarUsuario(app, 'negocio-a');
    cookieB = await cadastrarUsuario(app, 'negocio-b');
  });

  afterAll(async () => {
    await limparDadosDeTeste(app);
    await app.close();
  });

  it('rotas exigem sessão', async () => {
    await request(servidor).get('/api/negocio').expect(401);
    await request(servidor).get('/api/produtos').expect(401);
    await request(servidor).post('/api/uploads/url').send({}).expect(401);
  });

  describe('negócio', () => {
    it('GET /negocio devolve os dados iniciais do cadastro', async () => {
      const r = await comoA().get('/api/negocio').expect(200);
      expect(r.body).toMatchObject({
        cor_base: null,
        url_logo: null,
        entrega: { faz_entrega: false, valor: null },
        formas_pagamento: [],
      });
      expect(r.body.slug).toMatch(/^loja-e2e-negocio-a-/);
    });

    it('PATCH /negocio grava nome, cor e links', async () => {
      const r = await comoA()
        .patch('/api/negocio')
        .send({
          nome: 'Loja A Editada',
          cor_base: '#1e3a8a',
          link_whatsapp: 'https://wa.me/5567992345567',
          link_instagram: 'https://www.instagram.com/loja.a',
        })
        .expect(200);
      expect(r.body).toMatchObject({ nome: 'Loja A Editada', cor_base: '#1E3A8A' });

      const invalido = await comoA()
        .patch('/api/negocio')
        .send({ link_whatsapp: 'https://wa.me/123', nome: null })
        .expect(400);
      const campos = (invalido.body.erros as { campo: string }[]).map((e) => e.campo).sort();
      expect(campos).toEqual(['link_whatsapp', 'nome']);
    });

    it('slug: reservado, em uso por outra loja, disponível e troca', async () => {
      const slugB = (await comoB().get('/api/negocio').expect(200)).body.slug as string;

      const reservado = await comoA().patch('/api/negocio').send({ slug: 'admin' }).expect(400);
      expect(reservado.body.erros[0]).toMatchObject({ campo: 'slug' });
      const emUso = await comoA().patch('/api/negocio').send({ slug: slugB }).expect(409);
      expect(emUso.body.message).toMatch(/já está em uso/);

      const consulta = await comoA().get(`/api/negocio/slug-disponivel?slug=${slugB}`).expect(200);
      expect(consulta.body).toMatchObject({ disponivel: false });

      const novo = `e2e-a-${Date.now()}`;
      const livre = await comoA().get(`/api/negocio/slug-disponivel?slug=${novo.toUpperCase()}`).expect(200);
      expect(livre.body).toEqual({ slug: novo, disponivel: true, mensagem: null });
      await comoA().patch('/api/negocio').send({ slug: novo }).expect(200);
    });

    it('entrega e formas de pagamento', async () => {
      const entrega = await comoA()
        .put('/api/negocio/entrega')
        .send({
          faz_entrega: true,
          valor: '5',
          horario_inicio: '13:00',
          horario_fim: '21:00',
          endereco: 'Rua A, 1',
        })
        .expect(200);
      expect(entrega.body).toEqual({
        faz_entrega: true,
        valor: '5.00',
        horario_inicio: '13:00',
        horario_fim: '21:00',
        endereco: 'Rua A, 1',
        observacoes: null,
      });
      await comoA()
        .put('/api/negocio/entrega')
        .send({ faz_entrega: true, horario_inicio: '25:00' })
        .expect(400);

      const formas = (await request(servidor).get('/api/formas-pagamento').expect(200)).body as {
        id_forma_pagamento: number;
      }[];
      const ids = formas.slice(0, 3).map((f) => f.id_forma_pagamento);
      await comoA().put('/api/negocio/formas-pagamento').send({ ids }).expect(200);
      expect((await comoA().get('/api/negocio')).body.formas_pagamento).toEqual(
        [...ids].sort((a, b) => a - b),
      );
      await comoA()
        .put('/api/negocio/formas-pagamento')
        .send({ ids: [999999] })
        .expect(400);
    });

    it('logo: envia, grava e serve o arquivo; não aceita logo de outra loja', async () => {
      const urlLogo = await enviarImagem(cookieA, 'logo');
      await comoA().patch('/api/negocio').send({ url_logo: urlLogo }).expect(200);
      const arquivo = await request(servidor).get(caminho(urlLogo)).expect(200);
      expect(arquivo.headers['content-type']).toBe('image/png');
      expect(arquivo.headers['x-content-type-options']).toBe('nosniff');

      await comoB().patch('/api/negocio').send({ url_logo: urlLogo }).expect(400);

      // Trocar a logo apaga o arquivo antigo.
      const nova = await enviarImagem(cookieA, 'logo');
      await comoA().patch('/api/negocio').send({ url_logo: nova }).expect(200);
      await request(servidor).get(caminho(urlLogo)).expect(404);
    });
  });

  describe('uploads', () => {
    it('recusa tipo, tamanho e conteúdo inválidos', async () => {
      await comoA()
        .post('/api/uploads/url')
        .send({ finalidade: 'produto', tipo_conteudo: 'image/gif', tamanho: 10 })
        .expect(400);
      const grande = await comoA()
        .post('/api/uploads/url')
        .send({ finalidade: 'produto', tipo_conteudo: 'image/png', tamanho: 5 * 1024 * 1024 + 1 })
        .expect(400);
      expect(grande.body.erros[0].mensagens).toContain('A imagem pode ter no máximo 5 MB.');

      const r = await comoA()
        .post('/api/uploads/url')
        .send({ finalidade: 'produto', tipo_conteudo: 'image/png', tamanho: 20 })
        .expect(200);
      const html = await comoA()
        .put(caminho(r.body.urlUpload as string))
        .set('Content-Type', 'image/png')
        .send(Buffer.from('<html>oi</html>'))
        .expect(415);
      expect(html.body.message).toBe('O arquivo não é uma imagem válida.');
    });

    it('usuário B não envia arquivo para a pasta de A', async () => {
      const r = await comoA()
        .post('/api/uploads/url')
        .send({ finalidade: 'produto', tipo_conteudo: 'image/png', tamanho: PNG.length })
        .expect(200);
      await comoB()
        .put(caminho(r.body.urlUpload as string))
        .set('Content-Type', 'image/png')
        .send(PNG)
        .expect(403);
    });
  });

  describe('categorias e produtos', () => {
    let idCategoria: number;
    let idProduto: number;

    it('CRUD de categorias, com nome único e reordenação', async () => {
      const casamentos = await comoA().post('/api/categorias').send({ nome: 'Casamentos' }).expect(201);
      const aniversarios = await comoA().post('/api/categorias').send({ nome: ' Aniversários ' }).expect(201);
      expect(aniversarios.body).toMatchObject({ nome: 'Aniversários', ordem: 1, total_produtos: 0 });
      idCategoria = casamentos.body.id_categoria as number;

      const repetida = await comoA().post('/api/categorias').send({ nome: 'Casamentos' }).expect(409);
      expect(repetida.body.erros[0]).toMatchObject({ campo: 'nome' });

      const idAniv = aniversarios.body.id_categoria as number;
      const ordem = await comoA()
        .put('/api/categorias/ordem')
        .send({ ids: [idAniv, idCategoria] })
        .expect(200);
      expect((ordem.body as { nome: string }[]).map((c) => c.nome)).toEqual(['Aniversários', 'Casamentos']);
      await comoA()
        .put('/api/categorias/ordem')
        .send({ ids: [idAniv] })
        .expect(400);

      await comoA().patch(`/api/categorias/${idAniv}`).send({ nome: 'Festas' }).expect(200);
      await comoA().delete(`/api/categorias/${idAniv}`).expect(204);
      expect((await comoA().get('/api/categorias')).body).toHaveLength(1);
    });

    it('cria, lista, edita produto (preço como texto)', async () => {
      const r = await comoA()
        .post('/api/produtos')
        .send({ nome: 'Forminha 1', preco: '18.9', descricao: '  ', id_categoria: idCategoria })
        .expect(201);
      expect(r.body).toMatchObject({
        nome: 'Forminha 1',
        preco: '18.90',
        descricao: null,
        visivel: true,
        id_categoria: idCategoria,
        imagens: [],
        imagem_principal: null,
      });
      idProduto = r.body.id_produto as number;

      await comoA().post('/api/produtos').send({ nome: 'Sem preço' }).expect(400);
      await comoA().post('/api/produtos').send({ nome: 'Preço errado', preco: '18,90' }).expect(400);

      const editado = await comoA()
        .patch(`/api/produtos/${idProduto}`)
        .send({ visivel: false, id_categoria: null })
        .expect(200);
      expect(editado.body).toMatchObject({ visivel: false, id_categoria: null, nome: 'Forminha 1' });
      await comoA().patch(`/api/produtos/${idProduto}`).send({ nome: null }).expect(400);

      const lista = await comoA().get('/api/produtos').expect(200);
      expect(lista.body).toHaveLength(1);
      expect(lista.body[0]).not.toHaveProperty('imagens');
    });

    it('imagens: primeira é principal, troca, reordena e remove', async () => {
      const url1 = await enviarImagem(cookieA, 'produto');
      const url2 = await enviarImagem(cookieA, 'produto');

      let p = (
        await comoA().post(`/api/produtos/${idProduto}/imagens`).send({ url_imagem: url1 }).expect(201)
      ).body;
      p = (await comoA().post(`/api/produtos/${idProduto}/imagens`).send({ url_imagem: url2 }).expect(201))
        .body;
      const [img1, img2] = p.imagens as { id_imagem: number; principal: boolean }[];
      expect([img1.principal, img2.principal]).toEqual([true, false]);
      expect(p.imagem_principal).toBe(url1);

      p = (
        await comoA().patch(`/api/produtos/${idProduto}/imagens/${img2.id_imagem}`).send({ principal: true })
      ).body;
      expect(p.imagem_principal).toBe(url2);

      p = (
        await comoA()
          .put(`/api/produtos/${idProduto}/imagens/ordem`)
          .send({ ids: [img2.id_imagem, img1.id_imagem] })
      ).body;
      expect((p.imagens as { id_imagem: number }[]).map((i) => i.id_imagem)).toEqual([
        img2.id_imagem,
        img1.id_imagem,
      ]);

      // Remover a principal promove a próxima e apaga o arquivo.
      p = (await comoA().delete(`/api/produtos/${idProduto}/imagens/${img2.id_imagem}`).expect(200)).body;
      expect(p.imagens).toHaveLength(1);
      expect(p.imagem_principal).toBe(url1);
      await request(servidor).get(caminho(url2)).expect(404);
    });

    it('usuário B não acessa nada do produto, das imagens ou das categorias de A', async () => {
      const b = comoB();
      await b.get(`/api/produtos/${idProduto}`).expect(404);
      await b.patch(`/api/produtos/${idProduto}`).send({ nome: 'Invadido' }).expect(404);
      await b.delete(`/api/produtos/${idProduto}`).expect(404);
      await b.post(`/api/produtos/${idProduto}/imagens`).send({ url_imagem: 'x' }).expect(404);
      await b.patch(`/api/categorias/${idCategoria}`).send({ nome: 'Invadida' }).expect(404);
      await b.delete(`/api/categorias/${idCategoria}`).expect(404);
      expect((await b.get('/api/produtos').expect(200)).body).toEqual([]);
      expect((await b.get('/api/categorias').expect(200)).body).toEqual([]);

      // B não pode usar a categoria de A nem uma imagem de A no próprio produto.
      await b.post('/api/produtos').send({ nome: 'P', preco: '1.00', id_categoria: idCategoria }).expect(400);
      const produtoB = (await b.post('/api/produtos').send({ nome: 'P', preco: '1.00' }).expect(201)).body;
      const imagemDeA =
        ((await comoA().get(`/api/produtos/${idProduto}`)).body.imagem_principal as string) ?? '';
      await b
        .post(`/api/produtos/${produtoB.id_produto}/imagens`)
        .send({ url_imagem: imagemDeA })
        .expect(400);

      await b.get('/api/produtos/abc').expect(404);
      expect((await comoA().get(`/api/produtos/${idProduto}`)).body.nome).toBe('Forminha 1');
    });

    it('no máximo 5 imagens por produto', async () => {
      for (let i = 0; i < 4; i++) {
        const url = await enviarImagem(cookieA, 'produto');
        await comoA().post(`/api/produtos/${idProduto}/imagens`).send({ url_imagem: url }).expect(201);
      }
      const sexta = await enviarImagem(cookieA, 'produto');
      const r = await comoA()
        .post(`/api/produtos/${idProduto}/imagens`)
        .send({ url_imagem: sexta })
        .expect(400);
      expect(r.body.message).toBe('Cada produto pode ter no máximo 5 imagens.');
    });

    it('excluir o produto apaga as imagens', async () => {
      const urls = (
        (await comoA().get(`/api/produtos/${idProduto}`)).body.imagens as { url_imagem: string }[]
      ).map((i) => i.url_imagem);
      await comoA().delete(`/api/produtos/${idProduto}`).expect(204);
      await comoA().get(`/api/produtos/${idProduto}`).expect(404);
      for (const url of urls) await request(servidor).get(caminho(url)).expect(404);
    });
  });
});
