import { BadRequestException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { Prisma } from '../generated/prisma/client.js';
import type { CategoriasService } from '../categorias/categorias.service.js';
import type { NegocioService } from '../negocio/negocio.service.js';
import type { PrismaService } from '../prisma/prisma.service.js';
import type { ArquivosService } from '../uploads/arquivos.service.js';
import { ProdutosService } from './produtos.service.js';

const URL = (n: number) => `http://api/uploads/negocios/5/produtos/${n}.jpg`;

function imagem(id: number, principal = false, ordem = id) {
  return { id_imagem: id, url_imagem: URL(id), principal, ordem };
}

function produto(imagens: ReturnType<typeof imagem>[] = []) {
  return {
    id_produto: 1,
    nome: 'Forminha',
    preco: new Prisma.Decimal('18.9'),
    descricao: null,
    visivel: true,
    id_categoria: null,
    imagem_produto: imagens,
  };
}

function criarCenario(
  opcoes: { limite?: number | null; total?: number; imagens?: ReturnType<typeof imagem>[] } = {},
) {
  const prisma = {
    assinatura: {
      findFirst: vi
        .fn()
        .mockResolvedValue({ plano: { nome: 'Básico', limite_produtos: opcoes.limite ?? null } }),
    },
    produto: {
      count: vi.fn().mockResolvedValue(opcoes.total ?? 0),
      create: vi.fn().mockResolvedValue(produto()),
      findFirst: vi.fn().mockResolvedValue(produto(opcoes.imagens)),
      findMany: vi.fn().mockResolvedValue([produto(opcoes.imagens)]),
      delete: vi.fn(),
    },
    imagem_produto: {
      create: vi.fn(),
      findFirst: vi.fn(),
      updateMany: vi.fn(),
      update: vi.fn(),
    },
    $transaction: vi.fn().mockResolvedValue([]),
  };
  const negocios = { idDoUsuario: vi.fn().mockResolvedValue(5) };
  const categorias = {
    garantirDono: vi
      .fn()
      .mockRejectedValue(new BadRequestException({ erros: [{ campo: 'id_categoria', mensagens: ['x'] }] })),
  };
  const arquivos = { validarUrl: vi.fn((u: string) => u), removerVarios: vi.fn(), removerPorUrl: vi.fn() };
  const servico = new ProdutosService(
    prisma as unknown as PrismaService,
    negocios as unknown as NegocioService,
    categorias as unknown as CategoriasService,
    arquivos as unknown as ArquivosService,
  );
  return { servico, prisma, categorias, arquivos };
}

describe('ProdutosService.criar', () => {
  const dto = { nome: 'Forminha', preco: '18.90' };

  it('cria visível por padrão e devolve o preço com 2 casas', async () => {
    const { servico, prisma } = criarCenario({ limite: 30, total: 29 });
    const r = await servico.criar(1, dto);
    expect(prisma.produto.create.mock.calls[0][0].data).toMatchObject({
      id_negocio: 5,
      visivel: true,
      id_categoria: null,
    });
    expect(r.preco).toBe('18.90');
  });

  it('respeita o limite de produtos do plano', async () => {
    const { servico, prisma } = criarCenario({ limite: 30, total: 30 });
    await expect(servico.criar(1, dto)).rejects.toThrow(ForbiddenException);
    await expect(servico.criar(1, dto)).rejects.toThrow(/até 30 produtos/);
    expect(prisma.produto.create).not.toHaveBeenCalled();
  });

  it('plano sem limite (Pro) não conta produtos', async () => {
    const { servico, prisma } = criarCenario({ limite: null, total: 1000 });
    await servico.criar(1, dto);
    expect(prisma.produto.count).not.toHaveBeenCalled();
  });

  it('recusa categoria de outra loja', async () => {
    const { servico, prisma } = criarCenario();
    await expect(servico.criar(1, { ...dto, id_categoria: 99 })).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.produto.create).not.toHaveBeenCalled();
  });
});

describe('ProdutosService — imagens', () => {
  it('a primeira imagem vira a principal', async () => {
    const { servico, prisma } = criarCenario({ imagens: [] });
    await servico.adicionarImagem(1, 1, URL(1));
    expect(prisma.imagem_produto.create).toHaveBeenCalledWith({
      data: { id_produto: 1, url_imagem: URL(1), principal: true, ordem: 0 },
    });
  });

  it('as seguintes entram no fim, sem ser principal', async () => {
    const { servico, prisma } = criarCenario({ imagens: [imagem(1, true, 0), imagem(2, false, 4)] });
    await servico.adicionarImagem(1, 1, URL(3));
    expect(prisma.imagem_produto.create.mock.calls[0][0].data).toMatchObject({ principal: false, ordem: 5 });
  });

  it('no máximo 5 imagens por produto', async () => {
    const cinco = [1, 2, 3, 4, 5].map((n) => imagem(n, n === 1));
    const { servico } = criarCenario({ imagens: cinco });
    await expect(servico.adicionarImagem(1, 1, URL(6))).rejects.toThrow(/no máximo 5 imagens/);
  });

  it('a imagem principal do resumo é a marcada como principal', async () => {
    const { servico } = criarCenario({ imagens: [imagem(1, false), imagem(2, true)] });
    const [resumo] = await servico.listar(1);
    expect(resumo.imagem_principal).toBe(URL(2));
    expect(resumo).not.toHaveProperty('imagens');
  });

  it('reordenar exige todas as imagens, sem repetição', async () => {
    const { servico } = criarCenario({ imagens: [imagem(1, true), imagem(2)] });
    await expect(servico.reordenarImagens(1, 1, [2])).rejects.toBeInstanceOf(BadRequestException);
    await expect(servico.reordenarImagens(1, 1, [2, 2])).rejects.toBeInstanceOf(BadRequestException);
    await expect(servico.reordenarImagens(1, 1, [2, 1])).resolves.toBeDefined();
  });

  it('imagem de outro produto/loja responde 404', async () => {
    const { servico, prisma } = criarCenario();
    prisma.imagem_produto.findFirst.mockResolvedValue(null);
    await expect(servico.tornarPrincipal(1, 1, 77)).rejects.toBeInstanceOf(NotFoundException);
  });
});

describe('ProdutosService.excluir', () => {
  it('apaga o produto e os arquivos das imagens', async () => {
    const { servico, prisma, arquivos } = criarCenario({ imagens: [imagem(1, true), imagem(2)] });
    await servico.excluir(1, 1);
    expect(prisma.produto.delete).toHaveBeenCalledWith({ where: { id_produto: 1 } });
    expect(arquivos.removerVarios).toHaveBeenCalledWith([URL(1), URL(2)]);
  });

  it('produto de outra loja responde 404', async () => {
    const { servico, prisma } = criarCenario();
    prisma.produto.findFirst.mockResolvedValue(null);
    await expect(servico.excluir(1, 1)).rejects.toBeInstanceOf(NotFoundException);
  });
});
