import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  Equals,
  IsBoolean,
  IsInt,
  IsOptional,
  IsString,
  Length,
  Matches,
  MaxLength,
  ValidateIf,
} from 'class-validator';
import { aparar, apararOuNulo, FORMATO_DINHEIRO } from '../comum/transformacoes.js';

export const MAXIMO_IMAGENS_POR_PRODUTO = 5;

export class ImagemProdutoDto {
  @ApiProperty({ example: 10 })
  id_imagem!: number;

  @ApiProperty()
  url_imagem!: string;

  @ApiProperty({ example: true })
  principal!: boolean;

  @ApiProperty({ example: 0 })
  ordem!: number;
}

export class ProdutoResumoDto {
  @ApiProperty({ example: 1 })
  id_produto!: number;

  @ApiProperty({ example: 'Forminha 1' })
  nome!: string;

  @ApiProperty({ example: '18.90', description: 'Preço em reais, como texto.' })
  preco!: string;

  @ApiProperty({ type: String, nullable: true })
  descricao!: string | null;

  @ApiProperty({ example: true })
  visivel!: boolean;

  @ApiProperty({ type: Number, nullable: true, example: 1 })
  id_categoria!: number | null;

  @ApiProperty({ type: String, nullable: true, description: 'URL da imagem principal.' })
  imagem_principal!: string | null;
}

export class ProdutoDto extends ProdutoResumoDto {
  @ApiProperty({ type: [ImagemProdutoDto] })
  imagens!: ImagemProdutoDto[];
}

/** Campo que pode ser omitido (no PATCH), mas não pode ser null. */
const presenteSeInformado = (campo: string) =>
  ValidateIf((o: Record<string, unknown>) => o[campo] !== undefined);

const validarNome = () => [
  IsString({ message: 'Informe o nome do produto.' }),
  Length(1, 100, { message: 'O nome deve ter entre 1 e 100 caracteres.' }),
];
const validarPreco = () => [
  IsString({ message: 'Informe o preço.' }),
  Matches(FORMATO_DINHEIRO, { message: 'Informe um preço válido, ex.: 18.90.' }),
];
const aplicar =
  (...decoradores: PropertyDecorator[][]): PropertyDecorator =>
  (alvo, propriedade) => {
    for (const d of decoradores.flat()) d(alvo, propriedade);
  };

export class CriarProdutoDto {
  @ApiProperty({ example: 'Forminha 1' })
  @aparar()
  @aplicar(validarNome())
  nome!: string;

  @ApiProperty({ example: '18.90', description: 'Texto com ponto decimal, até 2 casas.' })
  @aparar()
  @aplicar(validarPreco())
  preco!: string;

  @ApiPropertyOptional({ type: String, nullable: true })
  @apararOuNulo()
  @IsOptional()
  @IsString()
  @MaxLength(1000, { message: 'A descrição pode ter no máximo 1000 caracteres.' })
  descricao?: string | null;

  @ApiPropertyOptional({ type: Number, nullable: true, example: 1, description: 'Vazio = sem categoria.' })
  @IsOptional()
  @IsInt({ message: 'Escolha uma categoria da lista.' })
  id_categoria?: number | null;

  @ApiPropertyOptional({ example: true, default: true })
  @presenteSeInformado('visivel')
  @IsBoolean({ message: 'Informe se o produto está visível.' })
  visivel?: boolean;
}

export class AtualizarProdutoDto {
  @ApiPropertyOptional({ example: 'Forminha 1' })
  @aparar()
  @presenteSeInformado('nome')
  @aplicar(validarNome())
  nome?: string;

  @ApiPropertyOptional({ example: '18.90' })
  @aparar()
  @presenteSeInformado('preco')
  @aplicar(validarPreco())
  preco?: string;

  @ApiPropertyOptional({ type: String, nullable: true })
  @apararOuNulo()
  @IsOptional()
  @IsString()
  @MaxLength(1000, { message: 'A descrição pode ter no máximo 1000 caracteres.' })
  descricao?: string | null;

  @ApiPropertyOptional({ type: Number, nullable: true, example: 1 })
  @IsOptional()
  @IsInt({ message: 'Escolha uma categoria da lista.' })
  id_categoria?: number | null;

  @ApiPropertyOptional({ example: true })
  @presenteSeInformado('visivel')
  @IsBoolean({ message: 'Informe se o produto está visível.' })
  visivel?: boolean;
}

export class AdicionarImagemDto {
  @ApiProperty({ description: 'urlPublica devolvida por POST /uploads/url, depois do envio do arquivo.' })
  @aparar()
  @IsString({ message: 'Envie a imagem.' })
  @MaxLength(500)
  url_imagem!: string;
}

export class AtualizarImagemDto {
  @ApiProperty({ example: true, description: 'Só aceita true: marca esta imagem como a principal.' })
  @Equals(true, { message: 'Use principal: true para escolher a imagem principal.' })
  principal!: true;
}
