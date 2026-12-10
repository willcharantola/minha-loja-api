import { Injectable, Logger } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { erroDeCampo } from '../comum/erros.js';
import { StorageService } from '../storage/storage.service.js';
import {
  FinalidadeArquivo,
  PASTA_DA_FINALIDADE,
  prefixoDoNegocio,
  TIPOS_IMAGEM,
  type TipoImagem,
} from './arquivos.js';

/**
 * Regras de posse dos arquivos: cada negócio só usa arquivos da própria pasta
 * (negocios/<id_negocio>/<pasta>/...), e arquivos trocados ou apagados saem do armazenamento.
 */
@Injectable()
export class ArquivosService {
  private readonly logger = new Logger(ArquivosService.name);

  constructor(private readonly storage: StorageService) {}

  novaChave(id_negocio: number, finalidade: FinalidadeArquivo, tipo: TipoImagem): string {
    return `${prefixoDoNegocio(id_negocio)}${PASTA_DA_FINALIDADE[finalidade]}/${randomUUID()}.${TIPOS_IMAGEM[tipo]}`;
  }

  /**
   * Garante que a URL é de um arquivo nosso, na pasta certa do negócio. Devolve a própria URL.
   * Lança erro de validação no campo informado se não for.
   */
  validarUrl(url: string, id_negocio: number, finalidade: FinalidadeArquivo, campo: string): string {
    const chave = this.storage.chaveDaUrl(url);
    const prefixo = `${prefixoDoNegocio(id_negocio)}${PASTA_DA_FINALIDADE[finalidade]}/`;
    if (!chave || !chave.startsWith(prefixo) || chave.slice(prefixo.length).includes('/')) {
      throw erroDeCampo(campo, 'Imagem inválida. Envie o arquivo novamente.');
    }
    return url;
  }

  /** Remove o arquivo de uma URL nossa. Falhas só vão para o log (não impedem a operação principal). */
  async removerPorUrl(url: string | null | undefined): Promise<void> {
    if (!url) return;
    const chave = this.storage.chaveDaUrl(url);
    if (!chave) return;
    try {
      await this.storage.remover(chave);
    } catch (erro) {
      this.logger.warn(`Não foi possível remover ${chave}: ${String(erro)}`);
    }
  }

  async removerVarios(urls: (string | null | undefined)[]): Promise<void> {
    await Promise.all(urls.map((u) => this.removerPorUrl(u)));
  }
}
