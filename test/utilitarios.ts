import { Test } from '@nestjs/testing';
import type { NestExpressApplication } from '@nestjs/platform-express';
import request, { type Response } from 'supertest';
import { AppModule } from '../src/app.module.js';
import { configurarApp } from '../src/configurar-app.js';
import { DadosCodigoRecuperacao, EmailService } from '../src/email/email.service.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { StorageService } from '../src/storage/storage.service.js';

/** Guarda os e-mails "enviados" para os testes lerem o código de recuperação. */
export class EmailCapturado extends EmailService {
  readonly enviados: DadosCodigoRecuperacao[] = [];

  enviarCodigoRecuperacao(dados: DadosCodigoRecuperacao): Promise<void> {
    this.enviados.push(dados);
    return Promise.resolve();
  }

  ultimoCodigoPara(email: string): string {
    const envio = [...this.enviados].reverse().find((e) => e.para === email);
    if (!envio) throw new Error(`Nenhum código enviado para ${email}`);
    return envio.codigo;
  }
}

export async function criarApp(): Promise<{ app: NestExpressApplication; email: EmailCapturado }> {
  const email = new EmailCapturado();
  const modulo = await Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(EmailService)
    .useValue(email)
    .compile();
  const app = modulo.createNestApplication<NestExpressApplication>({ logger: ['error'] });
  configurarApp(app);
  await app.init();
  return { app, email };
}

/** Prefixo único por execução: os dados de teste ficam identificáveis e são apagados no final. */
export const PREFIXO_EMAIL_TESTE = `e2e-${Date.now()}-`;
export const DOMINIO_EMAIL_TESTE = '@teste.invalid';

export function emailDeTeste(nome: string): string {
  return `${PREFIXO_EMAIL_TESTE}${nome}${DOMINIO_EMAIL_TESTE}`;
}

/**
 * Apaga os usuários criados nesta execução. A assinatura não tem cascata, então sai primeiro;
 * o resto (negócio, entrega, produtos, recuperação de senha...) sai em cascata com o usuário.
 * Os arquivos enviados (pasta negocios/<id>/) também são removidos.
 */
export async function limparDadosDeTeste(app: NestExpressApplication): Promise<void> {
  const prisma = app.get(PrismaService);
  const filtro = { email: { startsWith: PREFIXO_EMAIL_TESTE, endsWith: DOMINIO_EMAIL_TESTE } };
  const usuarios = await prisma.usuario.findMany({
    where: filtro,
    select: { id_usuario: true, negocio: { select: { id_negocio: true } } },
  });
  const ids = usuarios.map((u) => u.id_usuario);
  if (ids.length === 0) return;
  const storage = app.get(StorageService);
  for (const u of usuarios) {
    if (u.negocio) await storage.removerPorPrefixo(`negocios/${u.negocio.id_negocio}`);
  }
  await prisma.$transaction([
    prisma.assinatura.deleteMany({ where: { id_usuario: { in: ids } } }),
    prisma.usuario.deleteMany({ where: { id_usuario: { in: ids } } }),
  ]);
}

/** Extrai o cookie de sessão do Set-Cookie (o supertest não reenvia cookie Secure em http). */
export function cookieSessao(resposta: Response): string {
  const setCookie = ([] as string[]).concat(resposta.headers['set-cookie'] ?? []);
  const sessao = setCookie.find((c) => c.startsWith('sessao='));
  if (!sessao) throw new Error('Resposta sem cookie de sessão');
  return sessao.split(';')[0];
}

/** Cadastra um usuário de teste (com loja) e devolve o cookie de sessão dele. */
export async function cadastrarUsuario(app: NestExpressApplication, nome: string): Promise<string> {
  const prisma = app.get(PrismaService);
  const tipo = await prisma.tipo_negocio.findFirstOrThrow({ select: { id_tipo_negocio: true } });
  const resposta = await request(app.getHttpServer())
    .post('/api/auth/cadastro')
    .send({
      email: emailDeTeste(nome),
      senha: 'senhaForte123',
      nome: `Pessoa ${nome}`,
      nome_empresa: `Loja E2E ${nome} ${Date.now()}`,
      id_tipo_negocio: tipo.id_tipo_negocio,
      aceite_termos: true,
    })
    .expect(201);
  return cookieSessao(resposta);
}
