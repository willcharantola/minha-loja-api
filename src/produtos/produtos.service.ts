import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { erroDeCampo } from '../comum/erros.js';
import { dinheiro } from '../comum/transformacoes.js';
import { CategoriasService, mesmoConjunto } from '../categorias/categorias.service.js';
import type { Prisma } from '../generated/prisma/client.js';
import { NegocioService } from '../negocio/negocio.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { FinalidadeArquivo } from '../uploads/arquivos.js';
import { ArquivosService } from '../uploads/arquivos.service.js';
import {
  type AtualizarProdutoDto,
  type CriarProdutoDto,
  MAXIMO_IMAGENS_POR_PRODUTO,
  type ProdutoDto,
  type ProdutoResumoDto,
} from './produtos.dto.js';

const MENSAGEM_NAO_ENCONTRADO = 'Produto não encontrado.';

const ORDEM_IMAGENS = [
  { ordem: 'asc' },
  { id_imagem: 'asc' },
] satisfies Prisma.imagem_produtoOrderByWithRelationInput[];

const SELECAO_PRODUTO = {
  id_produto: true,
  nome: true,
  preco: true,
  descricao: true,
  visivel: true,
  id_categoria: true,
  imagem_produto: {
    select: { id_imagem: true, url_imagem: true, principal: true, ordem: true },
    orderBy: ORDEM_IMAGENS,
  },
} satisfies Prisma.produtoSelect;

type ProdutoSelecionado = Prisma.produtoGetPayload<{ select: typeof SELECAO_PRODUTO }>;

export function produtoParaDto(p: ProdutoSelecionado): ProdutoDto {
  const imagens = p.imagem_produto;
  return {
    id_produto: p.id_produto,
    nome: p.nome,
    preco: dinheiro(p.preco)!,
    descricao: p.descricao,
    visivel: p.visivel,
    id_categoria: p.id_categoria,
    imagem_principal: (imagens.find((i) => i.principal) ?? imagens[0])?.url_imagem ?? null,
    imagens,
  };
}

@Injectable()
export class ProdutosService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly negocios: NegocioService,
    private readonly categorias: CategoriasService,
    private readonly arquivos: ArquivosService,
  ) {}

  async listar(id_usuario: number): Promise<ProdutoResumoDto[]> {
    const id_negocio = await this.negocios.idDoUsuario(id_usuario);
    const produtos = await this.prisma.produto.findMany({
      where: { id_negocio },
      orderBy: { id_produto: 'asc' },
      select: SELECAO_PRODUTO,
    });
    return produtos.map((p): ProdutoResumoDto => {
      const { id_produto, nome, preco, descricao, visivel, id_categoria, imagem_principal } =
        produtoParaDto(p);
      return { id_produto, nome, preco, descricao, visivel, id_categoria, imagem_principal };
    });
  }

  async obter(id_usuario: number, id_produto: number): Promise<ProdutoDto> {
    const id_negocio = await this.negocios.idDoUsuario(id_usuario);
    return produtoParaDto(await this.buscar(id_negocio, id_produto));
  }

  async criar(id_usuario: number, dto: CriarProdutoDto): Promise<ProdutoDto> {
    const id_negocio = await this.negocios.idDoUsuario(id_usuario);
    await this.garantirLimiteDoPlano(id_usuario, id_negocio);
    if (dto.id_categoria != null)
      await this.categorias.garantirDono(id_negocio, dto.id_categoria, 'id_categoria');

    const produto = await this.prisma.produto.create({
      data: {
        id_negocio,
        nome: dto.nome,
        preco: dto.preco,
        descricao: dto.descricao ?? null,
        id_categoria: dto.id_categoria ?? null,
        visivel: dto.visivel ?? true,
      },
      select: SELECAO_PRODUTO,
    });
    return produtoParaDto(produto);
  }

  async atualizar(id_usuario: number, id_produto: number, dto: AtualizarProdutoDto): Promise<ProdutoDto> {
    const id_negocio = await this.negocios.idDoUsuario(id_usuario);
    await this.buscar(id_negocio, id_produto);
    if (dto.id_categoria != null)
      await this.categorias.garantirDono(id_negocio, dto.id_categoria, 'id_categoria');

    const produto = await this.prisma.produto.update({
      where: { id_produto },
      data: {
        nome: dto.nome,
        preco: dto.preco,
        descricao: dto.descricao,
        id_categoria: dto.id_categoria,
        visivel: dto.visivel,
      },
      select: SELECAO_PRODUTO,
    });
    return produtoParaDto(produto);
  }

  async excluir(id_usuario: number, id_produto: number): Promise<void> {
    const id_negocio = await this.negocios.idDoUsuario(id_usuario);
    const produto = await this.buscar(id_negocio, id_produto);
    await this.prisma.produto.delete({ where: { id_produto } }); // imagens saem em cascata
    await this.arquivos.removerVarios(produto.imagem_produto.map((i) => i.url_imagem));
  }

  // ------------------------------------------------------------ imagens

  async adicionarImagem(id_usuario: number, id_produto: number, url_imagem: string): Promise<ProdutoDto> {
    const id_negocio = await this.negocios.idDoUsuario(id_usuario);
    const produto = await this.buscar(id_negocio, id_produto);
    this.arquivos.validarUrl(url_imagem, id_negocio, FinalidadeArquivo.Produto, 'url_imagem');

    const imagens = produto.imagem_produto;
    if (imagens.length >= MAXIMO_IMAGENS_POR_PRODUTO) {
      throw erroDeCampo(
        'url_imagem',
        `Cada produto pode ter no máximo ${MAXIMO_IMAGENS_POR_PRODUTO} imagens.`,
      );
    }
    if (imagens.some((i) => i.url_imagem === url_imagem)) {
      throw erroDeCampo('url_imagem', 'Esta imagem já está no produto.');
    }

    await this.prisma.imagem_produto.create({
      data: {
        id_produto,
        url_imagem,
        // A primeira imagem vira a principal automaticamente.
        principal: !imagens.some((i) => i.principal),
        ordem: Math.max(-1, ...imagens.map((i) => i.ordem)) + 1,
      },
    });
    return produtoParaDto(await this.buscar(id_negocio, id_produto));
  }

  async tornarPrincipal(id_usuario: number, id_produto: number, id_imagem: number): Promise<ProdutoDto> {
    const id_negocio = await this.negocios.idDoUsuario(id_usuario);
    await this.buscarImagem(id_negocio, id_produto, id_imagem);
    // Em sequência, na mesma transação: o banco só aceita uma principal por produto.
    await this.prisma.$transaction([
      this.prisma.imagem_produto.updateMany({
        where: { id_produto, principal: true },
        data: { principal: false },
      }),
      this.prisma.imagem_produto.update({ where: { id_imagem }, data: { principal: true } }),
    ]);
    return produtoParaDto(await this.buscar(id_negocio, id_produto));
  }

  async removerImagem(id_usuario: number, id_produto: number, id_imagem: number): Promise<ProdutoDto> {
    const id_negocio = await this.negocios.idDoUsuario(id_usuario);
    const imagem = await this.buscarImagem(id_negocio, id_produto, id_imagem);

    await this.prisma.$transaction(async (tx) => {
      await tx.imagem_produto.delete({ where: { id_imagem } });
      if (imagem.principal) {
        // A próxima da ordem passa a ser a principal.
        const proxima = await tx.imagem_produto.findFirst({ where: { id_produto }, orderBy: ORDEM_IMAGENS });
        if (proxima)
          await tx.imagem_produto.update({
            where: { id_imagem: proxima.id_imagem },
            data: { principal: true },
          });
      }
    });
    await this.arquivos.removerPorUrl(imagem.url_imagem);
    return produtoParaDto(await this.buscar(id_negocio, id_produto));
  }

  async reordenarImagens(id_usuario: number, id_produto: number, ids: number[]): Promise<ProdutoDto> {
    const id_negocio = await this.negocios.idDoUsuario(id_usuario);
    const produto = await this.buscar(id_negocio, id_produto);
    if (
      !mesmoConjunto(
        ids,
        produto.imagem_produto.map((i) => i.id_imagem),
      )
    ) {
      throw erroDeCampo('ids', 'Envie todas as imagens do produto, cada uma uma vez.');
    }
    await this.prisma.$transaction(
      ids.map((id_imagem, ordem) =>
        this.prisma.imagem_produto.update({ where: { id_imagem }, data: { ordem } }),
      ),
    );
    return produtoParaDto(await this.buscar(id_negocio, id_produto));
  }

  // ------------------------------------------------------------ apoio

  /** Produto do negócio; de outro negócio responde 404 (não revela que existe). */
  private async buscar(id_negocio: number, id_produto: number): Promise<ProdutoSelecionado> {
    const produto = await this.prisma.produto.findFirst({
      where: { id_produto, id_negocio },
      select: SELECAO_PRODUTO,
    });
    if (!produto) throw new NotFoundException(MENSAGEM_NAO_ENCONTRADO);
    return produto;
  }

  private async buscarImagem(id_negocio: number, id_produto: number, id_imagem: number) {
    const imagem = await this.prisma.imagem_produto.findFirst({
      where: { id_imagem, id_produto, produto: { id_negocio } },
    });
    if (!imagem) throw new NotFoundException('Imagem não encontrada.');
    return imagem;
  }

  /** plano.limite_produtos da assinatura mais recente (vazio = ilimitado). */
  private async garantirLimiteDoPlano(id_usuario: number, id_negocio: number): Promise<void> {
    const assinatura = await this.prisma.assinatura.findFirst({
      where: { id_usuario },
      orderBy: { id_assinatura: 'desc' },
      select: { plano: { select: { nome: true, limite_produtos: true } } },
    });
    const limite = assinatura?.plano.limite_produtos;
    if (limite == null) return;
    const total = await this.prisma.produto.count({ where: { id_negocio } });
    if (total >= limite) {
      throw new ForbiddenException(
        `Seu plano ${assinatura!.plano.nome} permite até ${limite} produtos. Exclua algum produto para cadastrar outro.`,
      );
    }
  }
}
