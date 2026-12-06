/**
 * Instruções que a API devolve ao front para ele enviar um arquivo.
 * O front sempre faz `fetch(urlUpload, { method: 'PUT', headers, body: arquivo })`
 * e, se `incluirCredenciais` for true, usa `credentials: 'include'` (envio pela própria API).
 */
export interface InstrucoesUpload {
  driver: 'local' | 's3';
  chave: string;
  urlUpload: string;
  metodo: 'PUT';
  headers: Record<string, string>;
  incluirCredenciais: boolean;
  /** URL pela qual o arquivo ficará acessível depois do envio. */
  urlPublica: string;
}

/**
 * Armazenamento de arquivos (imagens de produtos, logo e capa).
 * Implementações: StorageLocalService (desenvolvimento) e StorageS3Service (produção),
 * escolhidas pela variável STORAGE_DRIVER.
 *
 * Chaves seguem o padrão `negocios/<id_negocio>/<pasta>/<arquivo>`, para que seja possível
 * remover tudo de um negócio de uma vez (exclusão de conta).
 */
export abstract class StorageService {
  abstract prepararUpload(chave: string, contentType: string, tamanho: number): Promise<InstrucoesUpload>;

  /** Grava o conteúdo recebido pela API (usado apenas pelo driver local). */
  abstract salvar(chave: string, conteudo: Buffer, contentType: string): Promise<void>;

  abstract remover(chave: string): Promise<void>;

  abstract removerPorPrefixo(prefixo: string): Promise<void>;

  abstract urlPublica(chave: string): string;

  /** Extrai a chave a partir de uma URL pública gerada por este driver (ou null se não for dele). */
  abstract chaveDaUrl(url: string): string | null;
}

const CHAVE_VALIDA = /^[a-z0-9][a-z0-9_-]*(\/[a-z0-9][a-z0-9_.-]*)*$/i;

/** Impede chaves com `..`, barras invertidas, caminhos absolutos ou caracteres estranhos. */
export function validarChave(chave: string): void {
  if (!CHAVE_VALIDA.test(chave) || chave.includes('..') || chave.length > 300) {
    throw new Error(`Chave de armazenamento inválida: ${chave}`);
  }
}
