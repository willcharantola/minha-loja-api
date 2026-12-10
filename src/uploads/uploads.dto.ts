import { ApiProperty } from '@nestjs/swagger';
import { IsEnum, IsIn, IsInt, Max, Min } from 'class-validator';
import { FinalidadeArquivo, TAMANHO_MAXIMO_ARQUIVO, TIPOS_IMAGEM, type TipoImagem } from './arquivos.js';

const TIPOS = Object.keys(TIPOS_IMAGEM);

export class PedirUploadDto {
  @ApiProperty({ enum: FinalidadeArquivo, example: FinalidadeArquivo.Produto })
  @IsEnum(FinalidadeArquivo, { message: 'Finalidade inválida.' })
  finalidade!: FinalidadeArquivo;

  @ApiProperty({ enum: TIPOS, example: 'image/jpeg' })
  @IsIn(TIPOS, { message: 'Envie uma imagem JPG, PNG ou WEBP.' })
  tipo_conteudo!: TipoImagem;

  @ApiProperty({ example: 245760, description: 'Tamanho do arquivo em bytes (até 5 MB).' })
  @IsInt({ message: 'Tamanho inválido.' })
  @Min(1, { message: 'O arquivo está vazio.' })
  @Max(TAMANHO_MAXIMO_ARQUIVO, { message: 'A imagem pode ter no máximo 5 MB.' })
  tamanho!: number;
}

/** Como enviar o arquivo. O front faz PUT em urlUpload com os headers indicados. */
export class InstrucoesUploadDto {
  @ApiProperty({ enum: ['local', 's3'] })
  driver!: 'local' | 's3';

  @ApiProperty({ example: 'negocios/1/produtos/3f1c...e2.jpg' })
  chave!: string;

  @ApiProperty({ description: 'Endereço para o PUT do arquivo.' })
  urlUpload!: string;

  @ApiProperty({ enum: ['PUT'] })
  metodo!: 'PUT';

  @ApiProperty({ type: 'object', additionalProperties: { type: 'string' }, example: { 'Content-Type': 'image/jpeg' } })
  headers!: Record<string, string>;

  @ApiProperty({ description: 'Se true, o PUT deve ir com credentials: "include" (envio pela própria API).' })
  incluirCredenciais!: boolean;

  @ApiProperty({ description: 'URL do arquivo depois de enviado; é ela que se grava no produto/negócio.' })
  urlPublica!: string;
}
