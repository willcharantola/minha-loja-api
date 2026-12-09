import { Injectable, NotFoundException } from '@nestjs/common';
import { conflitoDeCampo, erroDeCampo } from '../comum/erros.js';
import { detalheViolacaoUnica } from '../comum/erros-prisma.js';
import { NegocioService } from '../negocio/negocio.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { CategoriaDto } from './categorias.dto.js';

export const MENSAGEM_CATEGORIA_REPETIDA = 'Já existe uma categoria com esse nome.';
const MENSAGEM_NAO_ENCONTRADA = 'Categoria não encontrada.';

/** Mesmo conjunto de IDs, sem repetição (usado para reordenar). */
export function mesmoConjunto(a: number[], b: number[]): boolean {
  const sa = new Set(a);
  return sa.size === a.length && a.length === b.length && b.every((x) => sa.has(x));
}

@Injectable()
export class CategoriasService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly negocios: NegocioService,
  ) {}

  async listar(id_usuario: number): Promise<CategoriaDto[]> {
    const id_negocio = await this.negocios.idDoUsuario(id_usuario);
    return this.listarDoNegocio(id_negocio);
  }

  async criar(id_usuario: number, nome: string): Promise<CategoriaDto> {
    const id_negocio = await this.negocios.idDoUsuario(id_usuario);
    const ultima = await this.prisma.categoria.aggregate({ where: { id_negocio }, _max: { ordem: true } });
    const categoria = await this.comNomeUnico(() =>
      this.prisma.categoria.create({
        data: { id_negocio, nome, ordem: (ultima._max.ordem ?? -1) + 1 },
      }),
    );
    return {
      id_categoria: categoria.id_categoria,
      nome: categoria.nome,
      ordem: categoria.ordem,
      total_produtos: 0,
    };
  }

  async renomear(id_usuario: number, id_categoria: number, nome: string): Promise<CategoriaDto> {
    const id_negocio = await this.negocios.idDoUsuario(id_usuario);
    await this.garantirDono(id_negocio, id_categoria);
    await this.comNomeUnico(() => this.prisma.categoria.update({ where: { id_categoria }, data: { nome } }));
    const lista = await this.listarDoNegocio(id_negocio);
    return lista.find((c) => c.id_categoria === id_categoria)!;
  }

  /** Os produtos da categoria ficam sem categoria (ON DELETE SET NULL no banco). */
  async excluir(id_usuario: number, id_categoria: number): Promise<void> {
    const id_negocio = await this.negocios.idDoUsuario(id_usuario);
    await this.garantirDono(id_negocio, id_categoria);
    await this.prisma.categoria.delete({ where: { id_categoria } });
  }

  async reordenar(id_usuario: number, ids: number[]): Promise<CategoriaDto[]> {
    const id_negocio = await this.negocios.idDoUsuario(id_usuario);
    const atuais = await this.prisma.categoria.findMany({
      where: { id_negocio },
      select: { id_categoria: true },
    });
    if (
      !mesmoConjunto(
        ids,
        atuais.map((c) => c.id_categoria),
      )
    ) {
      throw erroDeCampo('ids', 'Envie todas as categorias da loja, cada uma uma vez.');
    }
    await this.prisma.$transaction(
      ids.map((id_categoria, ordem) =>
        this.prisma.categoria.update({ where: { id_categoria }, data: { ordem } }),
      ),
    );
    return this.listarDoNegocio(id_negocio);
  }

  /** Confere que a categoria é do negócio (usado também pelos produtos). */
  async garantirDono(id_negocio: number, id_categoria: number, campo?: string): Promise<void> {
    const categoria = await this.prisma.categoria.findFirst({ where: { id_categoria, id_negocio } });
    if (!categoria) {
      throw campo
        ? erroDeCampo(campo, 'Escolha uma categoria da sua loja.')
        : new NotFoundException(MENSAGEM_NAO_ENCONTRADA);
    }
  }

  private async listarDoNegocio(id_negocio: number): Promise<CategoriaDto[]> {
    const categorias = await this.prisma.categoria.findMany({
      where: { id_negocio },
      orderBy: [{ ordem: 'asc' }, { id_categoria: 'asc' }],
      select: { id_categoria: true, nome: true, ordem: true, _count: { select: { produto: true } } },
    });
    return categorias.map(({ _count, ...c }) => ({ ...c, total_produtos: _count.produto }));
  }

  private async comNomeUnico<T>(operacao: () => Promise<T>): Promise<T> {
    try {
      return await operacao();
    } catch (erro) {
      if (detalheViolacaoUnica(erro)) throw conflitoDeCampo('nome', MENSAGEM_CATEGORIA_REPETIDA);
      throw erro;
    }
  }
}
