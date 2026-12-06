import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { mkdir, rm, writeFile } from 'node:fs/promises';
import { dirname, join, resolve, sep } from 'node:path';
import type { VariaveisAmbiente } from '../config/variaveis-ambiente.js';
import { InstrucoesUpload, StorageService, validarChave } from './storage.service.js';

/** Pasta onde os arquivos são gravados (fora do Git). */
export const PASTA_UPLOADS = resolve(process.cwd(), 'uploads');
/** Prefixo da rota estática que serve os arquivos (fora do prefixo /api). */
export const ROTA_UPLOADS = '/uploads';
/** Rota (dentro de /api) que recebe o PUT do arquivo no driver local. Implementada na Fase 3. */
export const ROTA_ENVIO_LOCAL = '/uploads/local';

/**
 * Driver de desenvolvimento: grava em `uploads/` e serve por rota estática.
 * O envio passa pela API (PUT autenticado em /api/uploads/local/<chave>).
 */
@Injectable()
export class StorageLocalService extends StorageService {
  private readonly apiUrl: string;

  constructor(config: ConfigService<VariaveisAmbiente, true>) {
    super();
    this.apiUrl = config.get('API_URL', { infer: true }).replace(/\/+$/, '');
  }

  prepararUpload(chave: string, contentType: string): Promise<InstrucoesUpload> {
    validarChave(chave);
    return Promise.resolve({
      driver: 'local',
      chave,
      urlUpload: `${this.apiUrl}/api${ROTA_ENVIO_LOCAL}/${chave}`,
      metodo: 'PUT',
      headers: { 'Content-Type': contentType },
      incluirCredenciais: true,
      urlPublica: this.urlPublica(chave),
    });
  }

  async salvar(chave: string, conteudo: Buffer): Promise<void> {
    const caminho = this.caminhoSeguro(chave);
    await mkdir(dirname(caminho), { recursive: true });
    await writeFile(caminho, conteudo);
  }

  async remover(chave: string): Promise<void> {
    await rm(this.caminhoSeguro(chave), { force: true });
  }

  async removerPorPrefixo(prefixo: string): Promise<void> {
    await rm(this.caminhoSeguro(prefixo.replace(/\/+$/, '')), { recursive: true, force: true });
  }

  urlPublica(chave: string): string {
    return `${this.apiUrl}${ROTA_UPLOADS}/${chave}`;
  }

  chaveDaUrl(url: string): string | null {
    const base = `${this.apiUrl}${ROTA_UPLOADS}/`;
    return url.startsWith(base) ? url.slice(base.length) : null;
  }

  private caminhoSeguro(chave: string): string {
    validarChave(chave);
    const caminho = resolve(join(PASTA_UPLOADS, chave));
    if (!caminho.startsWith(PASTA_UPLOADS + sep)) {
      throw new Error(`Chave fora da pasta de uploads: ${chave}`);
    }
    return caminho;
  }
}
