import { Injectable, NotFoundException } from '@nestjs/common';
import { dinheiro } from '../comum/transformacoes.js';
import type { Prisma, status_assinatura } from '../generated/prisma/client.js';
import { FORMATO_SLUG, TAMANHO_MAXIMO_SLUG } from '../negocio/slug.js';
import { entregaParaDto } from '../negocio/negocio.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { LojaPublicaDto, PaginaPublicaDto } from './publico.dto.js';

export const MENSAGEM_LOJA_NAO_ENCONTRADA = 'Loja não encontrada.';

/** Com esses status a página pública fica no ar; com os outros, mostra "indisponível". */
const STATUS_NO_AR: readonly status_assinatura[] = ['trial', 'ativa'];

const SELECAO_LOJA = {
  id_usuario: true,
  nome: true,
  slug: true,
  cor_base: true,
  url_logo: true,
  url_capa: true,
  link_instagram: true,
  link_whatsapp: true,
  tipo_negocio: { select: { nome: true } },
  entrega: true,
  negocio_forma_pagamento: {
    select: { forma_pagamento: { select: { id_forma_pagamento: true, nome: true } } },
    orderBy: { id_forma_pagamento: 'asc' },
  },
  categoria: {
    select: { id_categoria: true, nome: true },
    where: { produto: { some: { visivel: true } } },
    orderBy: [{ ordem: 'asc' }, { id_categoria: 'asc' }],
  },
  produto: {
    select: {
      id_produto: true,
      nome: true,
      preco: true,
      descricao: true,
      id_categoria: true,
      imagem_produto: {
        select: { url_imagem: true, principal: true },
        orderBy: [{ ordem: 'asc' }, { id_imagem: 'asc' }],
      },
    },
    where: { visivel: true },
    orderBy: { id_produto: 'asc' },
  },
} satisfies Prisma.negocioSelect;

type LojaSelecionada = Prisma.negocioGetPayload<{ select: typeof SELECAO_LOJA }>;

/** A principal primeiro; as demais na ordem definida pelo lojista. */
export function imagensComPrincipalPrimeiro(imagens: { url_imagem: string; principal: boolean }[]) {
  const principal = imagens.find((i) => i.principal) ?? imagens[0];
  if (!principal) return [];
  return [principal, ...imagens.filter((i) => i !== principal)].map((i) => i.url_imagem);
}

/**
 * Página pública: a loja, só com o que o cliente final pode ver. Os produtos vêm na ordem das
 * categorias (sem categoria por último) e, dentro de cada uma, na ordem de cadastro.
 */
export function lojaParaDto(n: LojaSelecionada): LojaPublicaDto {
  const posicao = new Map(n.categoria.map((c, i) => [c.id_categoria, i]));
  const ordemDaCategoria = (id: number | null) =>
    id === null ? Number.MAX_SAFE_INTEGER : (posicao.get(id) ?? Number.MAX_SAFE_INTEGER);
  const produtos = [...n.produto].sort(
    (a, b) => ordemDaCategoria(a.id_categoria) - ordemDaCategoria(b.id_categoria),
  ); // sort estável: mantém a ordem de cadastro dentro da categoria

  return {
    nome: n.nome,
    slug: n.slug,
    tipo_negocio: n.tipo_negocio.nome,
    cor_base: n.cor_base,
    url_logo: n.url_logo,
    url_capa: n.url_capa,
    link_instagram: n.link_instagram,
    link_whatsapp: n.link_whatsapp,
    categorias: n.categoria,
    produtos: produtos.map((p) => ({
      id_produto: p.id_produto,
      nome: p.nome,
      preco: dinheiro(p.preco)!,
      descricao: p.descricao,
      id_categoria: p.id_categoria,
      imagens: imagensComPrincipalPrimeiro(p.imagem_produto),
    })),
    entrega: entregaParaDto(n.entrega),
    formas_pagamento: n.negocio_forma_pagamento.map((f) => f.forma_pagamento),
  };
}

@Injectable()
export class PublicoService {
  constructor(private readonly prisma: PrismaService) {}

  async obter(slugInformado: string): Promise<PaginaPublicaDto> {
    const slug = slugInformado.trim().toLowerCase();
    if (slug.length > TAMANHO_MAXIMO_SLUG || !FORMATO_SLUG.test(slug)) {
      throw new NotFoundException(MENSAGEM_LOJA_NAO_ENCONTRADA);
    }

    const loja = await this.prisma.negocio.findUnique({ where: { slug }, select: SELECAO_LOJA });
    if (!loja) throw new NotFoundException(MENSAGEM_LOJA_NAO_ENCONTRADA);

    // Vale a assinatura mais recente do dono (o histórico fica preservado na tabela).
    const assinatura = await this.prisma.assinatura.findFirst({
      where: { id_usuario: loja.id_usuario },
      orderBy: [{ created_at: 'desc' }, { id_assinatura: 'desc' }],
      select: { status: true },
    });
    if (!assinatura || !STATUS_NO_AR.includes(assinatura.status)) {
      return { disponivel: false, loja: null };
    }
    return { disponivel: true, loja: lojaParaDto(loja) };
  }
}
