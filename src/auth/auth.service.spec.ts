import { BadRequestException, ConflictException, UnauthorizedException } from '@nestjs/common';
import type { JwtService } from '@nestjs/jwt';
import type { PrismaService } from '../prisma/prisma.service.js';
import type { CadastroDto } from './auth.dto.js';
import { AuthService } from './auth.service.js';
import { SenhaService } from './senha.service.js';
import type { UsuariosRepositorio } from './usuarios.repositorio.js';

const DTO: CadastroDto = {
  email: 'joao@exemplo.com',
  senha: 'senhaForte123',
  nome: 'João',
  nome_empresa: 'Thethê Forminhas',
  id_tipo_negocio: 2,
  aceite_termos: true,
};

function criarCenario(opcoes: { usuarioExistente?: object | null; erroTransacao?: unknown[] } = {}) {
  const tx = {
    usuario: { create: vi.fn().mockResolvedValue({ id_usuario: 10 }) },
    negocio: { create: vi.fn().mockResolvedValue({ id_negocio: 20 }) },
    entrega: { create: vi.fn().mockResolvedValue({}) },
    assinatura: { create: vi.fn().mockResolvedValue({}) },
  };
  const errosTransacao = [...(opcoes.erroTransacao ?? [])];
  const prisma = {
    tipo_negocio: { findUnique: vi.fn().mockResolvedValue({ id_tipo_negocio: 2 }) },
    plano: { findFirst: vi.fn().mockResolvedValue({ id_plano: 1 }) },
    configuracao: { findUnique: vi.fn().mockResolvedValue({ valor: '14' }) },
    negocio: { findMany: vi.fn().mockResolvedValue([]) },
    $transaction: vi.fn(async (fn: (t: typeof tx) => Promise<number>) => {
      const erro = errosTransacao.shift();
      if (erro) throw erro;
      return fn(tx);
    }),
  };
  const usuarios = { buscarPorEmail: vi.fn().mockResolvedValue(opcoes.usuarioExistente ?? null) };
  const senhas = new SenhaService();
  const servico = new AuthService(
    prisma as unknown as PrismaService,
    { signAsync: vi.fn() } as unknown as JwtService,
    senhas,
    usuarios as unknown as UsuariosRepositorio,
  );
  return { servico, prisma, tx, usuarios, senhas };
}

describe('AuthService.cadastrar', () => {
  it('cria usuário, negócio, entrega e assinatura trial no plano ativo mais barato', async () => {
    const { servico, prisma, tx } = criarCenario();

    await expect(servico.cadastrar(DTO)).resolves.toBe(10);

    expect(prisma.plano.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { ativo: true },
        orderBy: [{ preco_mensal: 'asc' }, { id_plano: 'asc' }],
      }),
    );
    const dadosUsuario = tx.usuario.create.mock.calls[0][0].data as { senha_hash: string };
    expect(dadosUsuario.senha_hash).toMatch(/^\$argon2id\$/);
    expect(tx.negocio.create.mock.calls[0][0].data).toMatchObject({
      slug: 'thethe-forminhas',
      nome: 'Thethê Forminhas',
    });
    expect(tx.entrega.create.mock.calls[0][0].data).toEqual({ id_negocio: 20, faz_entrega: false });

    const assinatura = tx.assinatura.create.mock.calls[0][0].data as { status: string; fim_trial: Date };
    expect(assinatura.status).toBe('trial');
    const dias = (assinatura.fim_trial.getTime() - Date.now()) / 86_400_000;
    expect(dias).toBeGreaterThan(13.9);
    expect(dias).toBeLessThanOrEqual(14);
  });

  it('recusa e-mail já cadastrado', async () => {
    const { servico } = criarCenario({ usuarioExistente: { id_usuario: 1 } });
    await expect(servico.cadastrar(DTO)).rejects.toBeInstanceOf(ConflictException);
  });

  it('recusa tipo de negócio inexistente', async () => {
    const { servico, prisma } = criarCenario();
    prisma.tipo_negocio.findUnique.mockResolvedValue(null);
    await expect(servico.cadastrar(DTO)).rejects.toBeInstanceOf(BadRequestException);
  });

  it('tenta outro slug se outro cadastro pegou o mesmo ao mesmo tempo', async () => {
    const violacaoSlug = { code: 'P2002', meta: { target: ['slug'] } };
    const { servico, prisma } = criarCenario({ erroTransacao: [violacaoSlug] });
    prisma.negocio.findMany.mockResolvedValueOnce([]).mockResolvedValueOnce([{ slug: 'thethe-forminhas' }]);

    await expect(servico.cadastrar(DTO)).resolves.toBe(10);
    expect(prisma.$transaction).toHaveBeenCalledTimes(2);
  });

  it('converte violação de e-mail único (corrida) em 409', async () => {
    const violacaoEmail = { code: 'P2002', meta: { constraint: 'uq_usuario_email' } };
    const { servico } = criarCenario({ erroTransacao: [violacaoEmail] });
    await expect(servico.cadastrar(DTO)).rejects.toBeInstanceOf(ConflictException);
  });
});

describe('AuthService.entrar', () => {
  it('aceita a senha correta', async () => {
    const { servico, usuarios, senhas } = criarCenario();
    usuarios.buscarPorEmail.mockResolvedValue({
      id_usuario: 7,
      senha_hash: await senhas.gerarHash('certa123'),
    });
    await expect(servico.entrar({ email: 'a@b.com', senha: 'certa123' })).resolves.toBe(7);
  });

  it('recusa senha errada com mensagem genérica', async () => {
    const { servico, usuarios, senhas } = criarCenario();
    usuarios.buscarPorEmail.mockResolvedValue({
      id_usuario: 7,
      senha_hash: await senhas.gerarHash('certa123'),
    });
    await expect(servico.entrar({ email: 'a@b.com', senha: 'errada123' })).rejects.toThrow(
      new UnauthorizedException('E-mail ou senha incorretos.'),
    );
  });

  it('recusa e-mail inexistente com a mesma mensagem, gastando o mesmo tempo', async () => {
    const { servico, senhas } = criarCenario();
    const falso = vi.spyOn(senhas, 'conferirFalso');
    await expect(servico.entrar({ email: 'x@b.com', senha: 'qualquer1' })).rejects.toThrow(
      'E-mail ou senha incorretos.',
    );
    expect(falso).toHaveBeenCalled();
  });

  it('recusa quem só tem login social (sem senha)', async () => {
    const { servico, usuarios } = criarCenario();
    usuarios.buscarPorEmail.mockResolvedValue({ id_usuario: 7, senha_hash: null });
    await expect(servico.entrar({ email: 'a@b.com', senha: 'qualquer1' })).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });
});
