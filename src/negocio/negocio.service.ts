import { Injectable, NotFoundException } from '@nestjs/common';
import { conflitoDeCampo, erroDeCampo } from '../comum/erros.js';
import { detalheViolacaoUnica } from '../comum/erros-prisma.js';
import { dinheiro } from '../comum/transformacoes.js';
import type { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { FinalidadeArquivo } from '../uploads/arquivos.js';
import { ArquivosService } from '../uploads/arquivos.service.js';
import {
  type AtualizarNegocioDto,
  type EntregaDto,
  type NegocioDto,
  type SalvarEntregaDto,
  type SlugDisponivelDto,
  TAMANHO_MINIMO_SLUG,
} from './negocio.dto.js';
import { FORMATO_SLUG, TAMANHO_MAXIMO_SLUG } from './slug.js';
import { ehSlugReservado } from './slugs-reservados.js';

export const MENSAGEM_SLUG_RESERVADO = 'Este link é reservado pelo sistema. Escolha outro.';
export const MENSAGEM_SLUG_EM_USO = 'Este link já está em uso por outra loja. Escolha outro.';

const SELECAO_NEGOCIO = {
  id_negocio: true,
  id_tipo_negocio: true,
  nome: true,
  slug: true,
  cor_base: true,
  url_logo: true,
  url_capa: true,
  link_instagram: true,
  link_whatsapp: true,
  entrega: true,
  negocio_forma_pagamento: { select: { id_forma_pagamento: true }, orderBy: { id_forma_pagamento: 'asc' } },
} satisfies Prisma.negocioSelect;

type NegocioSelecionado = Prisma.negocioGetPayload<{ select: typeof SELECAO_NEGOCIO }>;
type EntregaBanco = NonNullable<NegocioSelecionado['entrega']>;

/** "13:00" <-> coluna `time` (o Prisma usa Date no dia 1970-01-01, em UTC). */
export const horarioParaBanco = (h: string | null | undefined) =>
  h ? new Date(`1970-01-01T${h}:00.000Z`) : null;
export const horarioDoBanco = (d: Date | null) => (d ? d.toISOString().slice(11, 16) : null);

export function entregaParaDto(e: EntregaBanco | null): EntregaDto {
  return {
    faz_entrega: e?.faz_entrega ?? false,
    valor: dinheiro(e?.valor ?? null),
    horario_inicio: horarioDoBanco(e?.horario_inicio ?? null),
    horario_fim: horarioDoBanco(e?.horario_fim ?? null),
    endereco: e?.endereco ?? null,
    observacoes: e?.observacoes ?? null,
  };
}

@Injectable()
export class NegocioService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly arquivos: ArquivosService,
  ) {}

  /** id do negócio do usuário logado (todo recurso do usuário pertence a ele). */
  async idDoUsuario(id_usuario: number): Promise<number> {
    const negocio = await this.prisma.negocio.findUnique({
      where: { id_usuario },
      select: { id_negocio: true },
    });
    if (!negocio) throw new NotFoundException('Você ainda não tem uma loja cadastrada.');
    return negocio.id_negocio;
  }

  async obter(id_usuario: number): Promise<NegocioDto> {
    const negocio = await this.prisma.negocio.findUnique({ where: { id_usuario }, select: SELECAO_NEGOCIO });
    if (!negocio) throw new NotFoundException('Você ainda não tem uma loja cadastrada.');
    return this.paraDto(negocio);
  }

  async atualizar(id_usuario: number, dto: AtualizarNegocioDto): Promise<NegocioDto> {
    const atual = await this.prisma.negocio.findUnique({ where: { id_usuario }, select: SELECAO_NEGOCIO });
    if (!atual) throw new NotFoundException('Você ainda não tem uma loja cadastrada.');
    const { id_negocio } = atual;

    if (dto.slug !== undefined && dto.slug !== atual.slug) {
      await this.garantirSlugLivre(dto.slug, id_negocio);
    }
    if (dto.id_tipo_negocio !== undefined) {
      const tipo = await this.prisma.tipo_negocio.findUnique({
        where: { id_tipo_negocio: dto.id_tipo_negocio },
      });
      if (!tipo) throw erroDeCampo('id_tipo_negocio', 'Escolha um tipo de negócio da lista.');
    }
    if (dto.url_logo) this.arquivos.validarUrl(dto.url_logo, id_negocio, FinalidadeArquivo.Logo, 'url_logo');
    if (dto.url_capa) this.arquivos.validarUrl(dto.url_capa, id_negocio, FinalidadeArquivo.Capa, 'url_capa');

    let atualizado: NegocioSelecionado;
    try {
      atualizado = await this.prisma.negocio.update({
        where: { id_negocio },
        data: {
          nome: dto.nome,
          slug: dto.slug,
          id_tipo_negocio: dto.id_tipo_negocio,
          cor_base: dto.cor_base === undefined ? undefined : (dto.cor_base?.toUpperCase() ?? null),
          url_logo: dto.url_logo,
          url_capa: dto.url_capa,
          link_instagram: dto.link_instagram,
          link_whatsapp: dto.link_whatsapp,
        },
        select: SELECAO_NEGOCIO,
      });
    } catch (erro) {
      // Outra loja pegou o mesmo slug entre a checagem e a gravação.
      if (detalheViolacaoUnica(erro)?.includes('slug')) throw conflitoDeCampo('slug', MENSAGEM_SLUG_EM_USO);
      throw erro;
    }

    // Arquivos trocados ou removidos saem do armazenamento.
    const antigos = [
      dto.url_logo !== undefined && dto.url_logo !== atual.url_logo ? atual.url_logo : null,
      dto.url_capa !== undefined && dto.url_capa !== atual.url_capa ? atual.url_capa : null,
    ];
    await this.arquivos.removerVarios(antigos);

    return this.paraDto(atualizado);
  }

  async slugDisponivel(id_usuario: number, slugInformado: string): Promise<SlugDisponivelDto> {
    const slug = slugInformado.trim().toLowerCase();
    const indisponivel = (mensagem: string) => ({ slug, disponivel: false, mensagem });

    if (slug.length < TAMANHO_MINIMO_SLUG || slug.length > TAMANHO_MAXIMO_SLUG) {
      return indisponivel(
        `O link deve ter entre ${TAMANHO_MINIMO_SLUG} e ${TAMANHO_MAXIMO_SLUG} caracteres.`,
      );
    }
    if (!FORMATO_SLUG.test(slug)) {
      return indisponivel('Use só letras minúsculas, números e hífen (sem hífen no começo ou no fim).');
    }
    if (ehSlugReservado(slug)) return indisponivel(MENSAGEM_SLUG_RESERVADO);

    const dono = await this.prisma.negocio.findUnique({ where: { slug }, select: { id_usuario: true } });
    if (dono && dono.id_usuario !== id_usuario) return indisponivel(MENSAGEM_SLUG_EM_USO);
    return { slug, disponivel: true, mensagem: null };
  }

  async salvarEntrega(id_usuario: number, dto: SalvarEntregaDto): Promise<EntregaDto> {
    const id_negocio = await this.idDoUsuario(id_usuario);
    const dados = {
      faz_entrega: dto.faz_entrega,
      valor: dto.valor ?? null,
      horario_inicio: horarioParaBanco(dto.horario_inicio),
      horario_fim: horarioParaBanco(dto.horario_fim),
      endereco: dto.endereco ?? null,
      observacoes: dto.observacoes ?? null,
      updated_at: new Date(), // entrega não tem gatilho de updated_at no banco
    };
    const entrega = await this.prisma.entrega.upsert({
      where: { id_negocio },
      create: { id_negocio, ...dados },
      update: dados,
    });
    return entregaParaDto(entrega);
  }

  async salvarFormasPagamento(id_usuario: number, ids: number[]): Promise<number[]> {
    const id_negocio = await this.idDoUsuario(id_usuario);
    const unicos = [...new Set(ids)].sort((a, b) => a - b);
    const existentes = await this.prisma.forma_pagamento.count({
      where: { id_forma_pagamento: { in: unicos } },
    });
    if (existentes !== unicos.length) throw erroDeCampo('ids', 'Escolha formas de pagamento da lista.');

    await this.prisma.$transaction([
      this.prisma.negocio_forma_pagamento.deleteMany({ where: { id_negocio } }),
      this.prisma.negocio_forma_pagamento.createMany({
        data: unicos.map((id_forma_pagamento) => ({ id_negocio, id_forma_pagamento })),
      }),
    ]);
    return unicos;
  }

  private async garantirSlugLivre(slug: string, id_negocio: number): Promise<void> {
    if (ehSlugReservado(slug)) throw erroDeCampo('slug', MENSAGEM_SLUG_RESERVADO);
    const dono = await this.prisma.negocio.findUnique({ where: { slug }, select: { id_negocio: true } });
    if (dono && dono.id_negocio !== id_negocio) throw conflitoDeCampo('slug', MENSAGEM_SLUG_EM_USO);
  }

  private paraDto(n: NegocioSelecionado): NegocioDto {
    return {
      id_negocio: n.id_negocio,
      id_tipo_negocio: n.id_tipo_negocio,
      nome: n.nome,
      slug: n.slug,
      cor_base: n.cor_base,
      url_logo: n.url_logo,
      url_capa: n.url_capa,
      link_instagram: n.link_instagram,
      link_whatsapp: n.link_whatsapp,
      entrega: entregaParaDto(n.entrega),
      formas_pagamento: n.negocio_forma_pagamento.map((f) => f.id_forma_pagamento),
    };
  }
}
