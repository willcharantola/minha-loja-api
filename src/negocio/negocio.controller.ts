import { Body, Controller, Get, Patch, Put, Query } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiConflictResponse,
  ApiCookieAuth,
  ApiOkResponse,
  ApiTags,
} from '@nestjs/swagger';
import { UsuarioAtual } from '../auth/decorators.js';
import { NOME_COOKIE_SESSAO, type UsuarioAutenticado } from '../auth/sessao.js';
import {
  AtualizarNegocioDto,
  ConsultaSlugDto,
  EntregaDto,
  FormasPagamentoNegocioDto,
  NegocioDto,
  SalvarEntregaDto,
  SalvarFormasPagamentoDto,
  SlugDisponivelDto,
} from './negocio.dto.js';
import { NegocioService } from './negocio.service.js';

@ApiTags('Negócio')
@ApiCookieAuth(NOME_COOKIE_SESSAO)
@Controller('negocio')
export class NegocioController {
  constructor(private readonly negocios: NegocioService) {}

  @Get()
  @ApiOkResponse({ type: NegocioDto })
  obter(@UsuarioAtual() usuario: UsuarioAutenticado): Promise<NegocioDto> {
    return this.negocios.obter(usuario.id_usuario);
  }

  @Patch()
  @ApiOkResponse({ type: NegocioDto })
  @ApiBadRequestResponse({ description: 'Dados inválidos ou slug reservado.' })
  @ApiConflictResponse({ description: 'Slug já usado por outra loja.' })
  atualizar(
    @UsuarioAtual() usuario: UsuarioAutenticado,
    @Body() dto: AtualizarNegocioDto,
  ): Promise<NegocioDto> {
    return this.negocios.atualizar(usuario.id_usuario, dto);
  }

  @Get('slug-disponivel')
  @ApiOkResponse({
    type: SlugDisponivelDto,
    description: 'Consulta em tempo real enquanto o usuário digita.',
  })
  slugDisponivel(
    @UsuarioAtual() usuario: UsuarioAutenticado,
    @Query() consulta: ConsultaSlugDto,
  ): Promise<SlugDisponivelDto> {
    return this.negocios.slugDisponivel(usuario.id_usuario, consulta.slug);
  }

  @Put('entrega')
  @ApiOkResponse({ type: EntregaDto })
  salvarEntrega(
    @UsuarioAtual() usuario: UsuarioAutenticado,
    @Body() dto: SalvarEntregaDto,
  ): Promise<EntregaDto> {
    return this.negocios.salvarEntrega(usuario.id_usuario, dto);
  }

  @Put('formas-pagamento')
  @ApiOkResponse({ type: FormasPagamentoNegocioDto })
  async salvarFormasPagamento(
    @UsuarioAtual() usuario: UsuarioAutenticado,
    @Body() dto: SalvarFormasPagamentoDto,
  ): Promise<FormasPagamentoNegocioDto> {
    return { ids: await this.negocios.salvarFormasPagamento(usuario.id_usuario, dto.ids) };
  }
}
