import { Controller, Get } from '@nestjs/common';
import { ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { Publico } from '../auth/decorators.js';
import { FormaPagamentoDto, TipoNegocioDto } from './listas.dto.js';
import { ListasService } from './listas.service.js';

@ApiTags('Listas')
@Publico()
@Controller()
export class ListasController {
  constructor(private readonly listas: ListasService) {}

  @Get('tipos-negocio')
  @ApiOkResponse({ type: [TipoNegocioDto] })
  listarTiposNegocio(): Promise<TipoNegocioDto[]> {
    return this.listas.listarTiposNegocio();
  }

  @Get('formas-pagamento')
  @ApiOkResponse({ type: [FormaPagamentoDto] })
  listarFormasPagamento(): Promise<FormaPagamentoDto[]> {
    return this.listas.listarFormasPagamento();
  }
}
