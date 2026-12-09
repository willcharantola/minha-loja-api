import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { ArrayMaxSize, IsArray, IsInt, IsString, Length } from 'class-validator';
import { aparar } from '../comum/transformacoes.js';

export class CategoriaDto {
  @ApiProperty({ example: 1 })
  id_categoria!: number;

  @ApiProperty({ example: 'Casamentos' })
  nome!: string;

  @ApiProperty({ example: 0 })
  ordem!: number;

  @ApiProperty({ example: 7, description: 'Quantidade de produtos nesta categoria.' })
  total_produtos!: number;
}

export class SalvarCategoriaDto {
  @ApiProperty({ example: 'Casamentos' })
  @aparar()
  @IsString({ message: 'Informe o nome da categoria.' })
  @Length(1, 50, { message: 'O nome da categoria deve ter entre 1 e 50 caracteres.' })
  nome!: string;
}

export class OrdemDto {
  @ApiProperty({ type: [Number], example: [3, 1, 2], description: 'Todos os IDs, na nova ordem.' })
  @IsArray({ message: 'Informe a lista de IDs.' })
  @ArrayMaxSize(500)
  @Type(() => Number)
  @IsInt({ each: true, message: 'ID inválido.' })
  ids!: number[];
}
