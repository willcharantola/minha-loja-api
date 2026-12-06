import { Controller, Get } from '@nestjs/common';
import { ApiCookieAuth, ApiOkResponse, ApiTags, ApiUnauthorizedResponse } from '@nestjs/swagger';
import { UsuarioAtual } from '../auth/decorators.js';
import { NOME_COOKIE_SESSAO, type UsuarioAutenticado } from '../auth/sessao.js';
import { MeDto } from './conta.dto.js';
import { ContaService } from './conta.service.js';

@ApiTags('Conta')
@ApiCookieAuth(NOME_COOKIE_SESSAO)
@Controller('me')
export class ContaController {
  constructor(private readonly contas: ContaService) {}

  @Get()
  @ApiOkResponse({ type: MeDto, description: 'Usuário da sessão atual.' })
  @ApiUnauthorizedResponse({ description: 'Sem sessão válida.' })
  obter(@UsuarioAtual() usuario: UsuarioAutenticado): Promise<MeDto> {
    return this.contas.obter(usuario.id_usuario);
  }
}
