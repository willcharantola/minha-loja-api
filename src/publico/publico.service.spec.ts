import { NotFoundException } from '@nestjs/common';
import { Prisma } from '../generated/prisma/client.js';
import type { PrismaService } from '../prisma/prisma.service.js';
import { imagensComPrincipalPrimeiro, PublicoService } from './publico.service.js';

const produto = (id_produto: number, id_categoria: number | null) => ({
  id_produto,
  nome: `Produto ${id_produto}`,
  preco: new Prisma.Decimal('18.9'),
  descricao: null,
  id_categoria,
  imagem_produto: [],
});

const LOJA = {
  id_usuario: 7,
  nome: 'Thethê Forminhas',
  slug: 'thethe',
  cor_base: '#22C55E',
  url_logo: null,
  url_capa: null,
  link_instagram: null,
  link_whatsapp: 'https://wa.me/5567992345567',
  tipo_negocio: { nome: 'Confeitaria' },
  entrega: null,
  negocio_forma_pagamento: [{ forma_pagamento: { id_forma_pagamento: 1, nome: 'Pix' } }],
  // Ordem do lojista: categoria 20 antes da 10.
  categoria: [
    { id_categoria: 20, nome: 'Bolos' },
    { id_categoria: 10, nome: 'Forminhas' },
  ],
  produto: [produto(1, 10), produto(2, null), produto(3, 20), produto(4, 10)],
};

function criarServico(loja: object | null, status: string | null) {
  const prisma = {
    negocio: { findUnique: vi.fn().mockResolvedValue(loja) },
    assinatura: { findFirst: vi.fn().mockResolvedValue(status ? { status } : null) },
  };
  return { servico: new PublicoService(prisma as unknown as PrismaService), prisma };
}

describe('PublicoService', () => {
  it('devolve a loja com produtos na ordem das categorias e preço em string', async () => {
    const { servico, prisma } = criarServico(LOJA, 'trial');
    const r = await servico.obter('  THETHE ');

    expect(prisma.negocio.findUnique).toHaveBeenCalledWith(
      expect.objectContaining({ where: { slug: 'thethe' } }),
    );
    expect(r.disponivel).toBe(true);
    expect(r.loja?.produtos.map((p) => p.id_produto)).toEqual([3, 1, 4, 2]);
    expect(r.loja?.produtos[0].preco).toBe('18.90');
    expect(r.loja).toMatchObject({
      tipo_negocio: 'Confeitaria',
      formas_pagamento: [{ id_forma_pagamento: 1, nome: 'Pix' }],
      entrega: { faz_entrega: false, valor: null },
    });
    expect(r.loja).not.toHaveProperty('id_usuario');
  });

  it('assinatura ativa também deixa a loja no ar', async () => {
    const { servico } = criarServico(LOJA, 'ativa');
    expect((await servico.obter('thethe')).disponivel).toBe(true);
  });

  it.each(['inadimplente', 'cancelada', null])(
    'assinatura %s deixa a loja indisponível, sem dados',
    async (status) => {
      const { servico } = criarServico(LOJA, status);
      expect(await servico.obter('thethe')).toEqual({ disponivel: false, loja: null });
    },
  );

  it('slug inexistente responde 404', async () => {
    const { servico } = criarServico(null, 'trial');
    await expect(servico.obter('nao-existe')).rejects.toThrow(NotFoundException);
  });

  it('slug com formato inválido responde 404 sem consultar o banco', async () => {
    const { servico, prisma } = criarServico(LOJA, 'trial');
    await expect(servico.obter('robots.txt')).rejects.toThrow(NotFoundException);
    await expect(servico.obter('a'.repeat(51))).rejects.toThrow(NotFoundException);
    expect(prisma.negocio.findUnique).not.toHaveBeenCalled();
  });
});

describe('imagensComPrincipalPrimeiro', () => {
  it('coloca a principal na frente e mantém a ordem das demais', () => {
    const img = (url_imagem: string, principal = false) => ({ url_imagem, principal });
    expect(imagensComPrincipalPrimeiro([img('a'), img('b'), img('c', true)])).toEqual(['c', 'a', 'b']);
    expect(imagensComPrincipalPrimeiro([img('a'), img('b')])).toEqual(['a', 'b']);
    expect(imagensComPrincipalPrimeiro([])).toEqual([]);
  });
});
