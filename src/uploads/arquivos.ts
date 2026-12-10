/** Regras dos arquivos enviados (imagens de produto, logo e capa). */

export const TAMANHO_MAXIMO_ARQUIVO = 5 * 1024 * 1024; // 5 MB

export const TIPOS_IMAGEM = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
} as const;

export type TipoImagem = keyof typeof TIPOS_IMAGEM;

export function ehTipoImagem(tipo: string): tipo is TipoImagem {
  return Object.hasOwn(TIPOS_IMAGEM, tipo);
}

/** Para que serve o arquivo; define a pasta dentro de negocios/<id_negocio>/. */
export enum FinalidadeArquivo {
  Produto = 'produto',
  Logo = 'logo',
  Capa = 'capa',
}

export const PASTA_DA_FINALIDADE: Record<FinalidadeArquivo, string> = {
  [FinalidadeArquivo.Produto]: 'produtos',
  [FinalidadeArquivo.Logo]: 'logo',
  [FinalidadeArquivo.Capa]: 'capa',
};

export const prefixoDoNegocio = (id_negocio: number) => `negocios/${id_negocio}/`;

/**
 * Confere os primeiros bytes do arquivo: impede, por exemplo, um HTML enviado como "image/png"
 * (o driver local serve o arquivo do próprio domínio da API).
 */
export function conteudoConfereComTipo(conteudo: Buffer, tipo: TipoImagem): boolean {
  switch (tipo) {
    case 'image/jpeg':
      return conteudo.length > 3 && conteudo[0] === 0xff && conteudo[1] === 0xd8 && conteudo[2] === 0xff;
    case 'image/png':
      return conteudo.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
    case 'image/webp':
      return (
        conteudo.length > 12 &&
        conteudo.subarray(0, 4).toString('latin1') === 'RIFF' &&
        conteudo.subarray(8, 12).toString('latin1') === 'WEBP'
      );
  }
}
