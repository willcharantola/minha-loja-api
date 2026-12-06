import type { NestExpressApplication } from '@nestjs/platform-express';
import type { Server } from 'node:http';
import request from 'supertest';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { cookieSessao, criarApp, EmailCapturado, emailDeTeste, limparDadosDeTeste } from './utilitarios.js';

// Os limites de tentativa têm teste próprio (limite.e2e-spec.ts); aqui atrapalhariam.
process.env.LIMITE_TENTATIVAS_DESATIVADO = 'true';

/**
 * Testes e2e de autenticação. Gravam no banco de DATABASE_URL usuários com e-mail
 * "e2e-<timestamp>-...@teste.invalid" e apagam tudo no final.
 */
describe('Autenticação (e2e)', () => {
  let app: NestExpressApplication;
  let servidor: Server;
  let email: EmailCapturado;
  let prisma: PrismaService;
  let idTipoNegocio: number;

  const cadastro = (dados: Record<string, unknown>) =>
    request(servidor).post('/api/auth/cadastro').send(dados);
  const dadosCadastro = (nomeEmail: string, extra: Record<string, unknown> = {}) => ({
    email: emailDeTeste(nomeEmail),
    senha: 'senhaForte123',
    nome: 'Pessoa de Teste',
    nome_empresa: `Loja E2E ${Date.now()}`,
    id_tipo_negocio: idTipoNegocio,
    aceite_termos: true,
    ...extra,
  });

  beforeAll(async () => {
    ({ app, email } = await criarApp());
    servidor = app.getHttpServer();
    prisma = app.get(PrismaService);
    idTipoNegocio = (await prisma.tipo_negocio.findFirstOrThrow({ where: { nome: 'Confeitaria' } }))
      .id_tipo_negocio;
  });

  afterAll(async () => {
    await limparDadosDeTeste(app);
    await app.close();
  });

  describe('POST /api/auth/cadastro', () => {
    it('cria usuário, negócio, entrega e assinatura trial, e já abre a sessão', async () => {
      const dados = dadosCadastro('cadastro', { email: emailDeTeste('Cadastro').toUpperCase() });
      const r = await cadastro(dados).expect(201);

      const emailNormalizado = emailDeTeste('cadastro').toLowerCase();
      expect(r.body).toMatchObject({ nome: 'Pessoa de Teste', email: emailNormalizado, telefone: null });
      const setCookie = String(r.headers['set-cookie']);
      expect(setCookie).toMatch(/sessao=.+; Max-Age=604800;/);
      expect(setCookie).toContain('HttpOnly');
      expect(setCookie).toContain('Secure');
      expect(setCookie).toContain('SameSite=Lax');

      const usuario = await prisma.usuario.findFirstOrThrow({
        where: { email: emailNormalizado },
        include: { negocio: { include: { entrega: true } }, assinatura: { include: { plano: true } } },
      });
      expect(usuario.senha_hash).toMatch(/^\$argon2id\$/);
      expect(usuario.negocio?.nome).toBe(dados.nome_empresa);
      expect(usuario.negocio?.slug).toBe(String(dados.nome_empresa).toLowerCase().replace(/ /g, '-'));
      expect(usuario.negocio?.entrega?.faz_entrega).toBe(false);
      expect(usuario.assinatura).toHaveLength(1);
      expect(usuario.assinatura[0].status).toBe('trial');
      expect(usuario.assinatura[0].plano.nome).toBe('Básico');
      const dias = (usuario.assinatura[0].fim_trial!.getTime() - Date.now()) / 86_400_000;
      expect(Math.round(dias)).toBe(14);
    });

    it('recusa e-mail já cadastrado, sem diferenciar maiúsculas', async () => {
      await cadastro(dadosCadastro('duplicado')).expect(201);
      const r = await cadastro(dadosCadastro('DUPLICADO')).expect(409);
      expect(r.body.message).toBe('Este e-mail já está cadastrado. Tente entrar na sua conta.');
      expect(r.body.erros).toEqual([{ campo: 'email', mensagens: [r.body.message] }]);
    });

    it('gera slug único com sufixo quando o nome da empresa se repete', async () => {
      const nomeEmpresa = `Doces Iguais ${Date.now()}`;
      const a = await cadastro(dadosCadastro('slug-a', { nome_empresa: nomeEmpresa })).expect(201);
      const b = await cadastro(dadosCadastro('slug-b', { nome_empresa: nomeEmpresa })).expect(201);
      expect(b.body.negocio.slug).toBe(`${a.body.negocio.slug}-2`);
    });

    it('valida os campos com mensagens em português', async () => {
      const r = await cadastro({ email: 'invalido', senha: '123', nome: 'A', aceite_termos: false }).expect(
        400,
      );
      const campos = (r.body.erros as { campo: string }[]).map((e) => e.campo);
      expect(campos).toEqual(
        expect.arrayContaining([
          'email',
          'senha',
          'nome',
          'nome_empresa',
          'id_tipo_negocio',
          'aceite_termos',
        ]),
      );
      expect(JSON.stringify(r.body)).toContain('A senha deve ter pelo menos 8 caracteres.');
    });

    it('recusa campos desconhecidos', async () => {
      const r = await cadastro(dadosCadastro('extra', { id_usuario: 1 })).expect(400);
      expect(r.body.erros).toEqual([{ campo: 'id_usuario', mensagens: ['Campo não permitido.'] }]);
    });
  });

  describe('sessão: /api/auth/login, /api/me e /api/auth/logout', () => {
    const emailLogin = emailDeTeste('login');

    beforeAll(async () => {
      await cadastro(dadosCadastro('login')).expect(201);
    });

    it('GET /api/me sem sessão devolve 401 em português', async () => {
      const r = await request(servidor).get('/api/me').expect(401);
      expect(r.body).toEqual({ statusCode: 401, message: 'Sua sessão expirou. Entre novamente.' });
    });

    it('GET /api/me com cookie adulterado devolve 401', async () => {
      await request(servidor).get('/api/me').set('Cookie', 'sessao=abc.def.ghi').expect(401);
    });

    it('recusa senha errada e e-mail inexistente com a mesma mensagem', async () => {
      const errada = await request(servidor)
        .post('/api/auth/login')
        .send({ email: emailLogin, senha: 'senhaErrada1' })
        .expect(401);
      const inexistente = await request(servidor)
        .post('/api/auth/login')
        .send({ email: emailDeTeste('ninguem'), senha: 'senhaForte123' })
        .expect(401);
      expect(errada.body.message).toBe('E-mail ou senha incorretos.');
      expect(inexistente.body).toEqual(errada.body);
      expect(errada.headers['set-cookie']).toBeUndefined();
    });

    it('entra (e-mail em maiúsculas), acessa /api/me e sai', async () => {
      const login = await request(servidor)
        .post('/api/auth/login')
        .send({ email: emailLogin.toUpperCase(), senha: 'senhaForte123' })
        .expect(200);
      expect(login.body.email).toBe(emailLogin);
      const cookie = cookieSessao(login);

      const me = await request(servidor).get('/api/me').set('Cookie', cookie).expect(200);
      expect(me.body).toMatchObject({ email: emailLogin, negocio: { slug: expect.any(String) as string } });

      const logout = await request(servidor).post('/api/auth/logout').set('Cookie', cookie).expect(204);
      expect(String(logout.headers['set-cookie'])).toMatch(/sessao=; .*Expires=Thu, 01 Jan 1970/);
    });
  });

  describe('recuperação de senha', () => {
    const emailRec = emailDeTeste('recuperacao');
    const recuperar = (e: string) => request(servidor).post('/api/auth/recuperar-senha').send({ email: e });
    const verificar = (e: string, codigo: string) =>
      request(servidor).post('/api/auth/verificar-codigo').send({ email: e, codigo });
    const redefinir = (token: string, senha: string) =>
      request(servidor).post('/api/auth/redefinir-senha').send({ token, senha });
    const codigoErrado = (certo: string) => (certo === '000000' ? '111111' : '000000');

    beforeAll(async () => {
      await cadastro(dadosCadastro('recuperacao')).expect(201);
    });

    it('responde igual exista ou não o e-mail, e só envia para quem existe', async () => {
      const existe = await recuperar(emailRec).expect(200);
      const naoExiste = await recuperar(emailDeTeste('fantasma')).expect(200);
      expect(existe.body).toEqual(naoExiste.body);
      expect(email.enviados.filter((e) => e.para === emailDeTeste('fantasma'))).toHaveLength(0);
      expect(email.ultimoCodigoPara(emailRec)).toMatch(/^\d{6}$/);
    });

    it('guarda só o hash do código, válido por 15 minutos', async () => {
      await recuperar(emailRec).expect(200);
      const codigo = email.ultimoCodigoPara(emailRec);
      const usuario = await prisma.usuario.findFirstOrThrow({ where: { email: emailRec } });
      const registro = await prisma.recuperacao_senha.findFirstOrThrow({
        where: { id_usuario: usuario.id_usuario },
        orderBy: { created_at: 'desc' },
      });
      expect(registro.codigo_hash).not.toContain(codigo);
      expect(Math.round((registro.expira_em.getTime() - registro.created_at.getTime()) / 60_000)).toBe(15);
    });

    it('fluxo completo: código errado, código certo, nova senha, login', async () => {
      await recuperar(emailRec).expect(200);
      const codigo = email.ultimoCodigoPara(emailRec);

      const errado = await verificar(emailRec, codigoErrado(codigo)).expect(400);
      expect(errado.body.message).toBe('Código incorreto. Restam 4 tentativas.');

      const certo = await verificar(emailRec, codigo).expect(200);
      const token = (certo.body as { token: string }).token;

      // O token de redefinição não serve como sessão.
      await request(servidor).get('/api/me').set('Cookie', `sessao=${token}`).expect(401);

      await redefinir(token, 'novaSenha456').expect(200);
      await redefinir(token, 'outraSenha789').expect(400); // código já usado
      await verificar(emailRec, codigo).expect(400); // código já usado

      await request(servidor)
        .post('/api/auth/login')
        .send({ email: emailRec, senha: 'senhaForte123' })
        .expect(401);
      await request(servidor)
        .post('/api/auth/login')
        .send({ email: emailRec, senha: 'novaSenha456' })
        .expect(200);
    });

    it('um código novo invalida o anterior', async () => {
      await recuperar(emailRec).expect(200);
      const primeiro = email.ultimoCodigoPara(emailRec);
      await recuperar(emailRec).expect(200);
      const segundo = email.ultimoCodigoPara(emailRec);
      if (primeiro !== segundo) await verificar(emailRec, primeiro).expect(400);
      await verificar(emailRec, segundo).expect(200);
    });

    it('bloqueia o código depois de 5 tentativas, mesmo acertando depois', async () => {
      await recuperar(emailRec).expect(200);
      const codigo = email.ultimoCodigoPara(emailRec);
      for (let i = 0; i < 4; i++) await verificar(emailRec, codigoErrado(codigo)).expect(400);
      const quinta = await verificar(emailRec, codigoErrado(codigo)).expect(400);
      expect(quinta.body.message).toBe('Você excedeu o número de tentativas. Solicite um novo código.');
      const depois = await verificar(emailRec, codigo).expect(400);
      expect(depois.body.message).toBe('Você excedeu o número de tentativas. Solicite um novo código.');
    });

    it('recusa token inválido na redefinição', async () => {
      const r = await redefinir('token.invalido.qualquer', 'novaSenha456').expect(400);
      expect(r.body.message).toBe('Sua solicitação expirou. Solicite um novo código.');
    });
  });
});
