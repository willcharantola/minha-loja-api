import { Controller, Get, Param } from '@nestjs/common';
import { ApiNotFoundResponse, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { Publico } from '../auth/decorators.js';
import { PaginaPublicaDto } from './publico.dto.js';
import { PublicoService } from './publico.service.js';

@ApiTags('Público')
@Publico()
@Controller('publico')
export class PublicoController {
  constructor(private readonly publico: PublicoService) {}

  @Get(':slug')
  @ApiOkResponse({ type: PaginaPublicaDto })
  @ApiNotFoundResponse({ description: 'Loja não encontrada.' })
  obter(@Param('slug') slug: string): Promise<PaginaPublicaDto> {
    return this.publico.obter(slug);
  }
}
