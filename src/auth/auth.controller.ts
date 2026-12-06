import { Body, Controller, HttpCode, HttpStatus, Post, Res, UseGuards } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  ApiBadRequestResponse,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiTags,
  ApiTooManyRequestsResponse,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Throttle, ThrottlerGuard } from '@nestjs/throttler';
import type { Response } from 'express';
import type { VariaveisAmbiente } from '../config/variaveis-ambiente.js';
import { MeDto } from '../conta/conta.dto.js';
import { ContaService } from '../conta/conta.service.js';
import {
  CadastroDto,
  LoginDto,
  MensagemDto,
  RecuperarSenhaDto,
  RedefinirSenhaDto,
  TokenRedefinicaoDto,
  VerificarCodigoDto,
} from './auth.dto.js';
import { AuthService } from './auth.service.js';
import { Publico } from './decorators.js';
import { MENSAGEM_SOLICITACAO, RecuperacaoSenhaService } from './recuperacao-senha.service.js';
import { NOME_COOKIE_SESSAO, opcoesCookieSessao, opcoesLimparCookieSessao } from './sessao.js';

const UM_MINUTO = 60_000;

@ApiTags('Autenticação')
@ApiTooManyRequestsResponse({ description: 'Muitas tentativas a partir do mesmo IP.' })
@Publico()
@UseGuards(ThrottlerGuard)
@Controller('auth')
export class AuthController {
  private readonly dominioCookie: string | undefined;

  constructor(
    config: ConfigService<VariaveisAmbiente, true>,
    private readonly auth: AuthService,
    private readonly recuperacao: RecuperacaoSenhaService,
    private readonly contas: ContaService,
  ) {
    this.dominioCookie = config.get('COOKIE_DOMAIN', { infer: true });
  }

  @Post('cadastro')
  @Throttle({ default: { limit: 5, ttl: UM_MINUTO } })
  @ApiCreatedResponse({ type: MeDto, description: 'Conta criada; a sessão já fica aberta (cookie).' })
  @ApiBadRequestResponse({ description: 'Dados inválidos.' })
  @ApiConflictResponse({ description: 'E-mail já cadastrado.' })
  async cadastrar(@Body() dto: CadastroDto, @Res({ passthrough: true }) res: Response): Promise<MeDto> {
    const id = await this.auth.cadastrar(dto);
    await this.abrirSessao(res, id);
    return this.contas.obter(id);
  }

  @Post('login')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 10, ttl: UM_MINUTO } })
  @ApiOkResponse({ type: MeDto, description: 'Sessão aberta (cookie).' })
  @ApiUnauthorizedResponse({ description: 'E-mail ou senha incorretos.' })
  async entrar(@Body() dto: LoginDto, @Res({ passthrough: true }) res: Response): Promise<MeDto> {
    const id = await this.auth.entrar(dto);
    await this.abrirSessao(res, id);
    return this.contas.obter(id);
  }

  @Post('logout')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiNoContentResponse({ description: 'Sessão encerrada (cookie apagado).' })
  sair(@Res({ passthrough: true }) res: Response): void {
    res.clearCookie(NOME_COOKIE_SESSAO, opcoesLimparCookieSessao(this.dominioCookie));
  }

  @Post('recuperar-senha')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 3, ttl: UM_MINUTO } })
  @ApiOkResponse({ type: MensagemDto, description: 'Mesma resposta exista ou não o e-mail.' })
  async recuperarSenha(@Body() dto: RecuperarSenhaDto): Promise<MensagemDto> {
    await this.recuperacao.solicitar(dto.email);
    return { message: MENSAGEM_SOLICITACAO };
  }

  @Post('verificar-codigo')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 10, ttl: UM_MINUTO } })
  @ApiOkResponse({ type: TokenRedefinicaoDto })
  @ApiBadRequestResponse({ description: 'Código incorreto, expirado ou tentativas esgotadas.' })
  async verificarCodigo(@Body() dto: VerificarCodigoDto): Promise<TokenRedefinicaoDto> {
    return { token: await this.recuperacao.verificar(dto.email, dto.codigo) };
  }

  @Post('redefinir-senha')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 5, ttl: UM_MINUTO } })
  @ApiOkResponse({ type: MensagemDto })
  @ApiBadRequestResponse({ description: 'Solicitação expirada ou já usada.' })
  async redefinirSenha(@Body() dto: RedefinirSenhaDto): Promise<MensagemDto> {
    await this.recuperacao.redefinir(dto.token, dto.senha);
    return { message: 'Senha redefinida. Entre com a nova senha.' };
  }

  private async abrirSessao(res: Response, id_usuario: number): Promise<void> {
    const token = await this.auth.gerarTokenSessao(id_usuario);
    res.cookie(NOME_COOKIE_SESSAO, token, opcoesCookieSessao(this.dominioCookie));
  }
}
