import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, Put } from '@nestjs/common';
import {
  ApiCookieAuth,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiTags,
} from '@nestjs/swagger';
import { UsuarioAtual } from '../auth/decorators.js';
import { NOME_COOKIE_SESSAO, type UsuarioAutenticado } from '../auth/sessao.js';
import { OrdemDto } from '../categorias/categorias.dto.js';
import { IdPipe } from '../comum/id.pipe.js';
import {
  AdicionarImagemDto,
  AtualizarImagemDto,
  AtualizarProdutoDto,
  CriarProdutoDto,
  ProdutoDto,
  ProdutoResumoDto,
} from './produtos.dto.js';
import { ProdutosService } from './produtos.service.js';

@ApiTags('Produtos')
@ApiCookieAuth(NOME_COOKIE_SESSAO)
@ApiNotFoundResponse({ description: 'Produto (ou imagem) não existe ou não é da sua loja.' })
@Controller('produtos')
export class ProdutosController {
  constructor(private readonly produtos: ProdutosService) {}

  @Get()
  @ApiOkResponse({ type: [ProdutoResumoDto], description: 'Todos os produtos da loja, inclusive ocultos.' })
  listar(@UsuarioAtual() usuario: UsuarioAutenticado): Promise<ProdutoResumoDto[]> {
    return this.produtos.listar(usuario.id_usuario);
  }

  @Post()
  @ApiCreatedResponse({ type: ProdutoDto })
  @ApiForbiddenResponse({ description: 'Limite de produtos do plano atingido.' })
  criar(@UsuarioAtual() usuario: UsuarioAutenticado, @Body() dto: CriarProdutoDto): Promise<ProdutoDto> {
    return this.produtos.criar(usuario.id_usuario, dto);
  }

  @Get(':id')
  @ApiOkResponse({ type: ProdutoDto })
  obter(@UsuarioAtual() usuario: UsuarioAutenticado, @Param('id', IdPipe) id: number): Promise<ProdutoDto> {
    return this.produtos.obter(usuario.id_usuario, id);
  }

  @Patch(':id')
  @ApiOkResponse({ type: ProdutoDto })
  atualizar(
    @UsuarioAtual() usuario: UsuarioAutenticado,
    @Param('id', IdPipe) id: number,
    @Body() dto: AtualizarProdutoDto,
  ): Promise<ProdutoDto> {
    return this.produtos.atualizar(usuario.id_usuario, id, dto);
  }

  @Delete(':id')
  @HttpCode(204)
  @ApiNoContentResponse({ description: 'Produto e imagens excluídos.' })
  excluir(@UsuarioAtual() usuario: UsuarioAutenticado, @Param('id', IdPipe) id: number): Promise<void> {
    return this.produtos.excluir(usuario.id_usuario, id);
  }

  @Post(':id/imagens')
  @ApiCreatedResponse({ type: ProdutoDto, description: 'Até 5 imagens; a primeira vira a principal.' })
  adicionarImagem(
    @UsuarioAtual() usuario: UsuarioAutenticado,
    @Param('id', IdPipe) id: number,
    @Body() dto: AdicionarImagemDto,
  ): Promise<ProdutoDto> {
    return this.produtos.adicionarImagem(usuario.id_usuario, id, dto.url_imagem);
  }

  // Declarada antes de ':idImagem' para "ordem" não ser lido como ID.
  @Put(':id/imagens/ordem')
  @ApiOkResponse({ type: ProdutoDto })
  reordenarImagens(
    @UsuarioAtual() usuario: UsuarioAutenticado,
    @Param('id', IdPipe) id: number,
    @Body() dto: OrdemDto,
  ): Promise<ProdutoDto> {
    return this.produtos.reordenarImagens(usuario.id_usuario, id, dto.ids);
  }

  @Patch(':id/imagens/:idImagem')
  @ApiOkResponse({ type: ProdutoDto, description: 'Torna a imagem a principal.' })
  tornarPrincipal(
    @UsuarioAtual() usuario: UsuarioAutenticado,
    @Param('id', IdPipe) id: number,
    @Param('idImagem', IdPipe) idImagem: number,
    @Body() _dto: AtualizarImagemDto,
  ): Promise<ProdutoDto> {
    return this.produtos.tornarPrincipal(usuario.id_usuario, id, idImagem);
  }

  @Delete(':id/imagens/:idImagem')
  @ApiOkResponse({ type: ProdutoDto, description: 'Remove a imagem; se era a principal, a próxima assume.' })
  removerImagem(
    @UsuarioAtual() usuario: UsuarioAutenticado,
    @Param('id', IdPipe) id: number,
    @Param('idImagem', IdPipe) idImagem: number,
  ): Promise<ProdutoDto> {
    return this.produtos.removerImagem(usuario.id_usuario, id, idImagem);
  }
}
