import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, Put } from '@nestjs/common';
import {
  ApiConflictResponse,
  ApiCookieAuth,
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiTags,
} from '@nestjs/swagger';
import { IdPipe } from '../comum/id.pipe.js';
import { UsuarioAtual } from '../auth/decorators.js';
import { NOME_COOKIE_SESSAO, type UsuarioAutenticado } from '../auth/sessao.js';
import { CategoriaDto, OrdemDto, SalvarCategoriaDto } from './categorias.dto.js';
import { CategoriasService } from './categorias.service.js';

@ApiTags('Categorias')
@ApiCookieAuth(NOME_COOKIE_SESSAO)
@Controller('categorias')
export class CategoriasController {
  constructor(private readonly categorias: CategoriasService) {}

  @Get()
  @ApiOkResponse({ type: [CategoriaDto] })
  listar(@UsuarioAtual() usuario: UsuarioAutenticado): Promise<CategoriaDto[]> {
    return this.categorias.listar(usuario.id_usuario);
  }

  @Post()
  @ApiCreatedResponse({ type: CategoriaDto })
  @ApiConflictResponse({ description: 'Nome repetido.' })
  criar(@UsuarioAtual() usuario: UsuarioAutenticado, @Body() dto: SalvarCategoriaDto): Promise<CategoriaDto> {
    return this.categorias.criar(usuario.id_usuario, dto.nome);
  }

  // Declarada antes de ':id' para "ordem" não ser lido como ID.
  @Put('ordem')
  @ApiOkResponse({ type: [CategoriaDto] })
  reordenar(@UsuarioAtual() usuario: UsuarioAutenticado, @Body() dto: OrdemDto): Promise<CategoriaDto[]> {
    return this.categorias.reordenar(usuario.id_usuario, dto.ids);
  }

  @Patch(':id')
  @ApiOkResponse({ type: CategoriaDto })
  @ApiConflictResponse({ description: 'Nome repetido.' })
  renomear(
    @UsuarioAtual() usuario: UsuarioAutenticado,
    @Param('id', IdPipe) id: number,
    @Body() dto: SalvarCategoriaDto,
  ): Promise<CategoriaDto> {
    return this.categorias.renomear(usuario.id_usuario, id, dto.nome);
  }

  @Delete(':id')
  @HttpCode(204)
  @ApiNoContentResponse({ description: 'Excluída. Os produtos dela ficam sem categoria.' })
  excluir(@UsuarioAtual() usuario: UsuarioAutenticado, @Param('id', IdPipe) id: number): Promise<void> {
    return this.categorias.excluir(usuario.id_usuario, id);
  }
}
