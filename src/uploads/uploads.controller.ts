import {
  BadRequestException,
  Body,
  Controller,
  ForbiddenException,
  HttpCode,
  NotFoundException,
  Param,
  PayloadTooLargeException,
  Post,
  Put,
  Req,
  UnsupportedMediaTypeException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ApiCookieAuth, ApiExcludeEndpoint, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import { UsuarioAtual } from '../auth/decorators.js';
import { NOME_COOKIE_SESSAO, type UsuarioAutenticado } from '../auth/sessao.js';
import { DriverStorage, type VariaveisAmbiente } from '../config/variaveis-ambiente.js';
import { NegocioService } from '../negocio/negocio.service.js';
import { StorageService, validarChave } from '../storage/storage.service.js';
import {
  conteudoConfereComTipo,
  ehTipoImagem,
  prefixoDoNegocio,
  TAMANHO_MAXIMO_ARQUIVO,
  TIPOS_IMAGEM,
} from './arquivos.js';
import { ArquivosService } from './arquivos.service.js';
import { InstrucoesUploadDto, PedirUploadDto } from './uploads.dto.js';

@ApiTags('Uploads')
@ApiCookieAuth(NOME_COOKIE_SESSAO)
@Controller('uploads')
export class UploadsController {
  private readonly driverLocal: boolean;

  constructor(
    private readonly negocios: NegocioService,
    private readonly arquivos: ArquivosService,
    private readonly storage: StorageService,
    config: ConfigService<VariaveisAmbiente, true>,
  ) {
    this.driverLocal = config.get('STORAGE_DRIVER', { infer: true }) === DriverStorage.Local;
  }

  /**
   * Passo 1 do envio de imagem: a API escolhe a chave (na pasta do negócio) e diz como enviar.
   * Depois do PUT, o front grava a `urlPublica` no produto (POST /produtos/:id/imagens) ou no
   * negócio (PATCH /negocio: url_logo / url_capa).
   */
  @Post('url')
  @HttpCode(200)
  @ApiOkResponse({ type: InstrucoesUploadDto })
  async pedirUrl(
    @UsuarioAtual() usuario: UsuarioAutenticado,
    @Body() dto: PedirUploadDto,
  ): Promise<InstrucoesUploadDto> {
    const id_negocio = await this.negocios.idDoUsuario(usuario.id_usuario);
    const chave = this.arquivos.novaChave(id_negocio, dto.finalidade, dto.tipo_conteudo);
    return this.storage.prepararUpload(chave, dto.tipo_conteudo, dto.tamanho);
  }

  /** Recebe o arquivo no driver local (em produção o navegador envia direto ao S3). */
  @Put('local/*chave')
  @HttpCode(204)
  @ApiExcludeEndpoint()
  async receberLocal(
    @UsuarioAtual() usuario: UsuarioAutenticado,
    @Param('chave') partes: string | string[],
    @Req() req: Request,
  ): Promise<void> {
    if (!this.driverLocal) throw new NotFoundException();
    const chave = Array.isArray(partes) ? partes.join('/') : partes;

    const id_negocio = await this.negocios.idDoUsuario(usuario.id_usuario);
    try {
      validarChave(chave);
    } catch {
      throw new BadRequestException('Endereço de envio inválido.');
    }
    if (!chave.startsWith(prefixoDoNegocio(id_negocio))) {
      throw new ForbiddenException('Você não pode enviar arquivos para esta pasta.');
    }

    const tipo = (req.headers['content-type'] ?? '').split(';')[0].trim();
    if (!ehTipoImagem(tipo)) throw new UnsupportedMediaTypeException('Envie uma imagem JPG, PNG ou WEBP.');
    const conteudo: unknown = req.body;
    if (!Buffer.isBuffer(conteudo) || conteudo.length === 0) {
      throw new BadRequestException('Nenhum arquivo recebido.');
    }
    if (conteudo.length > TAMANHO_MAXIMO_ARQUIVO) {
      throw new PayloadTooLargeException('A imagem pode ter no máximo 5 MB.');
    }
    if (!chave.endsWith(`.${TIPOS_IMAGEM[tipo]}`)) {
      throw new UnsupportedMediaTypeException('O tipo do arquivo não confere com o pedido de envio.');
    }
    if (!conteudoConfereComTipo(conteudo, tipo)) {
      throw new UnsupportedMediaTypeException('O arquivo não é uma imagem válida.');
    }
    await this.storage.salvar(chave, conteudo, tipo);
  }
}
