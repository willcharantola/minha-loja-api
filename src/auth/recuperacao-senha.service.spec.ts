import { BadRequestException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { createHmac } from 'node:crypto';
import type { PrismaService } from '../prisma/prisma.service.js';
import { RecuperacaoSenhaService } from './recuperacao-senha.service.js';
import { SenhaService } from './senha.service.js';
import type { UsuariosRepositorio } from './usuarios.repositorio.js';

const SEGREDO = 'segredo-de-teste-com-mais-de-32-caracteres';
const hash = (codigo: string) => createHmac('sha256', SEGREDO).update(codigo).digest('hex');
const USUARIO = { id_usuario: 5, nome: 'Ana', email: 'ana@exemplo.com', senha_hash: 'x' };

function criarCenario() {
  const prisma = {
    recuperacao_senha: {
      updateMany: vi.fn().mockResolvedValue({ count: 1 }),
      create: vi.fn().mockResolvedValue({}),
      findFirst: vi.fn(),
    },
    usuario: { update: vi.fn() },
    $transaction: vi.fn(async (arg: unknown) =>
      typeof arg === 'function' ? (arg as (t: unknown) => unknown)(prisma) : arg,
    ),
  };
  const usuarios = { buscarPorEmail: vi.fn().mockResolvedValue(USUARIO) };
  const email = { enviarCodigoRecuperacao: vi.fn().mockResolvedValue(undefined) };
  const jwt = new JwtService({ secret: SEGREDO });
  const servico = new RecuperacaoSenhaService(
    new ConfigService({ JWT_SECRET: SEGREDO }) as never,
    prisma as unknown as PrismaService,
    jwt,
    new SenhaService(),
    usuarios as unknown as UsuariosRepositorio,
    email,
  );
  return { servico, prisma, usuarios, email, jwt };
}

describe('RecuperacaoSenhaService.solicitar', () => {
  it('gera código de 6 dígitos, guarda só o hash e envia por e-mail', async () => {
    const { servico, prisma, email } = criarCenario();
    await servico.solicitar(USUARIO.email);

    const { codigo } = email.enviarCodigoRecuperacao.mock.calls[0][0] as { codigo: string };
    expect(codigo).toMatch(/^\d{6}$/);
    const dados = prisma.recuperacao_senha.create.mock.calls[0][0].data as {
      codigo_hash: string;
      expira_em: Date;
    };
    expect(dados.codigo_hash).toBe(hash(codigo));
    expect(dados.codigo_hash).not.toContain(codigo);
    const minutos = (dados.expira_em.getTime() - Date.now()) / 60_000;
    expect(minutos).toBeGreaterThan(14.9);
    expect(minutos).toBeLessThanOrEqual(15);
  });

  it('não faz nada (nem erro) para e-mail inexistente', async () => {
    const { servico, usuarios, email, prisma } = criarCenario();
    usuarios.buscarPorEmail.mockResolvedValue(null);
    await expect(servico.solicitar('ninguem@exemplo.com')).resolves.toBeUndefined();
    expect(email.enviarCodigoRecuperacao).not.toHaveBeenCalled();
    expect(prisma.recuperacao_senha.create).not.toHaveBeenCalled();
  });
});

describe('RecuperacaoSenhaService.verificar', () => {
  const pendente = { id_recuperacao: 9, codigo_hash: hash('123456'), tentativas: 0 };

  it('devolve token quando o código confere', async () => {
    const { servico, prisma, jwt } = criarCenario();
    prisma.recuperacao_senha.findFirst.mockResolvedValue(pendente);
    const token = await servico.verificar(USUARIO.email, '123456');
    expect(await jwt.verifyAsync(token, { audience: 'redefinir-senha' })).toMatchObject({ sub: 5, rec: 9 });
  });

  it('informa as tentativas restantes quando erra', async () => {
    const { servico, prisma } = criarCenario();
    prisma.recuperacao_senha.findFirst.mockResolvedValue({ ...pendente, tentativas: 2 });
    await expect(servico.verificar(USUARIO.email, '000000')).rejects.toThrow('Restam 2 tentativas');
  });

  it('bloqueia depois de 5 tentativas', async () => {
    const { servico, prisma } = criarCenario();
    prisma.recuperacao_senha.findFirst.mockResolvedValue({ ...pendente, tentativas: 5 });
    prisma.recuperacao_senha.updateMany.mockResolvedValue({ count: 0 });
    await expect(servico.verificar(USUARIO.email, '123456')).rejects.toThrow(
      'excedeu o número de tentativas',
    );
  });

  it('recusa quando não há código válido (ou o e-mail não existe), com a mesma mensagem', async () => {
    const { servico, prisma, usuarios } = criarCenario();
    prisma.recuperacao_senha.findFirst.mockResolvedValue(null);
    const semCodigo = await servico.verificar(USUARIO.email, '123456').catch((e: Error) => e.message);
    usuarios.buscarPorEmail.mockResolvedValue(null);
    const semUsuario = await servico.verificar('x@y.com', '123456').catch((e: Error) => e.message);
    expect(semCodigo).toBe(semUsuario);
  });
});

describe('RecuperacaoSenhaService.redefinir', () => {
  it('troca a senha e marca o código como usado', async () => {
    const { servico, prisma, jwt } = criarCenario();
    const token = await jwt.signAsync({ sub: 5, rec: 9 }, { audience: 'redefinir-senha' });
    await servico.redefinir(token, 'novaSenha123');
    expect(prisma.recuperacao_senha.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({ data: { usado_em: expect.any(Date) as Date } }),
    );
    const { data } = prisma.usuario.update.mock.calls[0][0] as { data: { senha_hash: string } };
    expect(data.senha_hash).toMatch(/^\$argon2id\$/);
  });

  it('recusa token de outra finalidade (ex.: token de sessão)', async () => {
    const { servico, jwt } = criarCenario();
    const tokenSessao = await jwt.signAsync({ sub: 5 });
    await expect(servico.redefinir(tokenSessao, 'novaSenha123')).rejects.toBeInstanceOf(BadRequestException);
  });

  it('recusa código já usado', async () => {
    const { servico, prisma, jwt } = criarCenario();
    prisma.recuperacao_senha.updateMany.mockResolvedValue({ count: 0 });
    const token = await jwt.signAsync({ sub: 5, rec: 9 }, { audience: 'redefinir-senha' });
    await expect(servico.redefinir(token, 'novaSenha123')).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.usuario.update).not.toHaveBeenCalled();
  });
});
