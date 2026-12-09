import { BadRequestException, ConflictException } from '@nestjs/common';
import type { PrismaService } from '../prisma/prisma.service.js';
import type { ArquivosService } from '../uploads/arquivos.service.js';
import {
  horarioDoBanco,
  horarioParaBanco,
  MENSAGEM_SLUG_EM_USO,
  MENSAGEM_SLUG_RESERVADO,
  NegocioService,
} from './negocio.service.js';

const NEGOCIO = {
  id_negocio: 5,
  id_usuario: 1,
  id_tipo_negocio: 2,
  nome: 'Loja',
  slug: 'loja',
  cor_base: null,
  url_logo: 'http://api/uploads/negocios/5/logo/velho.png',
  url_capa: null,
  link_instagram: null,
  link_whatsapp: null,
  entrega: null,
  negocio_forma_pagamento: [],
};

function criarCenario(donoDoSlug: { id_usuario: number; id_negocio: number } | null = null) {
  const prisma = {
    negocio: {
      findUnique: vi.fn((args: { where: { slug?: string } }) =>
        Promise.resolve(args.where.slug ? donoDoSlug : NEGOCIO),
      ),
      update: vi.fn((args: { data: object }) => Promise.resolve({ ...NEGOCIO, ...args.data })),
    },
    forma_pagamento: { count: vi.fn().mockResolvedValue(2) },
    negocio_forma_pagamento: { deleteMany: vi.fn(), createMany: vi.fn() },
    $transaction: vi.fn().mockResolvedValue([]),
  };
  const arquivos = {
    validarUrl: vi.fn((url: string) => url),
    removerVarios: vi.fn().mockResolvedValue(undefined),
  };
  const servico = new NegocioService(
    prisma as unknown as PrismaService,
    arquivos as unknown as ArquivosService,
  );
  return { servico, prisma, arquivos };
}

describe('NegocioService.slugDisponivel', () => {
  it('normaliza e informa disponível', async () => {
    const { servico } = criarCenario();
    await expect(servico.slugDisponivel(1, '  Minha-Loja ')).resolves.toEqual({
      slug: 'minha-loja',
      disponivel: true,
      mensagem: null,
    });
  });

  it.each([
    ['ab', /entre 3 e 50/],
    ['loja_legal', /letras minúsculas/],
    ['-loja', /letras minúsculas/],
    ['admin', /reservado/],
    ['recuperar-senha', /reservado/],
  ])('recusa "%s"', async (slug, mensagem) => {
    const { servico } = criarCenario();
    const r = await servico.slugDisponivel(1, slug);
    expect(r.disponivel).toBe(false);
    expect(r.mensagem).toMatch(mensagem);
  });

  it('o próprio slug conta como disponível; o de outra loja, não', async () => {
    expect(
      (await criarCenario({ id_usuario: 1, id_negocio: 5 }).servico.slugDisponivel(1, 'loja')).disponivel,
    ).toBe(true);
    const outro = await criarCenario({ id_usuario: 2, id_negocio: 9 }).servico.slugDisponivel(1, 'loja');
    expect(outro).toMatchObject({ disponivel: false, mensagem: MENSAGEM_SLUG_EM_USO });
  });
});

describe('NegocioService.atualizar', () => {
  it('recusa slug reservado (400) e em uso (409) com erro no campo', async () => {
    await expect(criarCenario().servico.atualizar(1, { slug: 'api' })).rejects.toMatchObject({
      constructor: BadRequestException,
      response: { erros: [{ campo: 'slug', mensagens: [MENSAGEM_SLUG_RESERVADO] }] },
    });
    await expect(
      criarCenario({ id_usuario: 2, id_negocio: 9 }).servico.atualizar(1, { slug: 'nova' }),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('valida a nova logo, grava a cor em maiúsculas e apaga a logo antiga', async () => {
    const { servico, prisma, arquivos } = criarCenario();
    const nova = 'http://api/uploads/negocios/5/logo/nova.png';
    const r = await servico.atualizar(1, { url_logo: nova, cor_base: '#22c55e' });

    expect(arquivos.validarUrl).toHaveBeenCalledWith(nova, 5, 'logo', 'url_logo');
    expect(prisma.negocio.update.mock.calls[0][0].data).toMatchObject({
      url_logo: nova,
      cor_base: '#22C55E',
    });
    expect(arquivos.removerVarios).toHaveBeenCalledWith([NEGOCIO.url_logo, null]);
    expect(r.url_logo).toBe(nova);
  });

  it('não apaga arquivos quando a imagem não muda', async () => {
    const { servico, arquivos } = criarCenario();
    await servico.atualizar(1, { nome: 'Outro nome' });
    expect(arquivos.removerVarios).toHaveBeenCalledWith([null, null]);
  });
});

describe('NegocioService.salvarFormasPagamento', () => {
  it('remove repetidos e recusa IDs que não existem', async () => {
    const { servico, prisma } = criarCenario();
    await expect(servico.salvarFormasPagamento(1, [3, 1, 3])).resolves.toEqual([1, 3]);

    prisma.forma_pagamento.count.mockResolvedValueOnce(1);
    await expect(servico.salvarFormasPagamento(1, [1, 999])).rejects.toBeInstanceOf(BadRequestException);
  });
});

describe('horários', () => {
  it('converte HH:MM para a coluna time e de volta', () => {
    expect(horarioDoBanco(horarioParaBanco('13:05'))).toBe('13:05');
    expect(horarioParaBanco(null)).toBeNull();
  });
});
